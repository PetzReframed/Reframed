// The display writes of a worker canvas between two published frames (port addition, worker runtime only).
// A frame used to travel to the page as a snapshot of the whole canvas (createImageBitmap). The browser shares the
// canvas's pixels with such a snapshot, so the first write of the next update copied the whole canvas inside the
// update: 5.9 MB in a wide room, for writes of about a fifth of a screen with eight pets out. With a record the frame
// travels as the pixels the game wrote (putImageData calls, copied when made), and the page repeats those writes on a
// canvas of its own that the frame presenter then shows (applyBrowserFrameWrites, browser-native-application-host.js).
// The page's canvas holds the worker canvas's pixels exactly while every change of the worker canvas is a recorded
// write. Anything else makes the next frame a snapshot again: a drawing call that is not putImageData, a new canvas
// size, an image that cannot be copied as it is (not 8-bit sRGB, coordinates that are not integers), or a snapshot
// that is still on its way (a later frame may not overtake it).
//
// Writes pay only while a frame writes a small part of the canvas: the worker copies them and the page repeats
// them, where a snapshot costs the worker one copy of the canvas. Rain and snow rewrite most of the screen in every
// update. A frame whose writes pass half the canvas's bytes therefore ends the record: from it on each frame is a
// snapshot the page only shows, as without a record, and the writes are counted, not copied. After CALM frames in a
// row under that bound the next frame is a snapshot the page keeps, and the frames after it are writes again.

// putImageData's own rule for its dirty rectangle: a negative size turns the rectangle around, then it is cut to the
// image. Returns the written pixels as a copy placed on the canvas, undefined when nothing is written, and null for
// an image this transport does not carry.
export function copyBrowserFrameWrite(image,x,y,sx=0,sy=0,sw=image?.width,sh=image?.height,count=false){
 const data=image?.data,width=image?.width,height=image?.height;
 if(!(data instanceof Uint8ClampedArray)||(image.colorSpace??'srgb')!=='srgb'||
    ![x,y,sx,sy,sw,sh,width,height].every(Number.isInteger)||data.length!==width*height*4)return null;
 if(sw<0){sx+=sw;sw=-sw;}if(sh<0){sy+=sh;sh=-sh;}
 if(sx<0){sw+=sx;sx=0;}if(sy<0){sh+=sy;sy=0;}
 if(sx+sw>width)sw=width-sx;if(sy+sh>height)sh=height-sy;
 if(sw<=0||sh<=0)return undefined;
 // count: only the bytes this write would hold.
 if(count)return sw*sh*4;
 let pixels;
 if(sw===width&&sh===height)pixels=data.slice();
 else{
  pixels=new Uint8ClampedArray(sw*sh*4);
  for(let row=0;row<sh;row++){const from=((sy+row)*width+sx)*4;pixels.set(data.subarray(from,from+sw*4),row*sw*4);}
 }
 return {x:x+sx,y:y+sy,width:sw,height:sh,pixels};
}

// Frames in a row that must write no more than half the canvas before frames travel as their writes again: one
// second of updates, so a room that is busy now and then does not pay a kept snapshot each time.
const CALM=20;
// canvas: the worker canvas (half its bytes bound a frame's writes). known: every change of the canvas since the
// last frame is in writes. snapshots: kept snapshots not yet settled. busy: frames are snapshots the page only shows,
// bytes counts what the frame wrote and calm the frames in a row under the bound.
export function createBrowserFrameWriteRecord(canvas){
 let writes=[],bytes=0,known=false,snapshots=0,busy=false,calm=0;
 const forget=()=>{known=false;writes=[];bytes=0;};
 const bound=()=>canvas.width*canvas.height*2;
 return Object.freeze({
  isBusy(){return busy;},
  wroteBytes(byteCount){if(busy)bytes+=byteCount;},
  wrote(image,x,y,sx,sy,sw,sh){
   if(busy){bytes+=copyBrowserFrameWrite(image,x,y,sx,sy,sw,sh,true)??0;return;}
   if(!known)return;
   const write=copyBrowserFrameWrite(image,x,y,sx,sy,sw,sh);
   if(write===undefined)return;
   if(write===null)forget();
   else if((bytes+=write.pixels.length)>bound()){const written=bytes;forget();busy=true;calm=0;bytes=written;}
   else writes.push(write);
  },
  drew(){if(!busy)forget();},
  // This frame's writes, null when the frame has to be a snapshot the page keeps, or undefined when it is a
  // snapshot the page only shows.
  take(){
   if(busy){
    calm=bytes>bound()?0:calm+1;bytes=0;
    if(calm<CALM)return undefined;
    busy=false;calm=0;
   }
   if(!known||snapshots)return null;const taken=writes;writes=[];bytes=0;return taken;
  },
  // A kept snapshot holds everything drawn so far. Writes after it are kept for the frame that follows its delivery.
  snapshot(){snapshots++;known=true;writes=[];bytes=0;},
  settled(failed=false){snapshots--;if(failed)forget();},
 });
}

// The buffers of a frame's writes, for the message's transfer list.
export function browserFrameWriteTransfers(writes){
 const transfers=[];for(const write of writes)transfers.push(write.pixels.buffer);return transfers;
}

// Page side: repeats a frame's writes on the 2D context of the page's copy of the worker canvas.
export function applyBrowserFrameWrites(context,writes,Image=globalThis.ImageData){
 for(const write of writes)context.putImageData(new Image(write.pixels,write.width,write.height),write.x,write.y);
}
