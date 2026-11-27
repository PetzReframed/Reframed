// Automatic .pet headshots are opaque 24-bit DIBs. CreateHeadShot fills
// their backdrop with game palette entry 4 (RGB 0,0,128). Follow that ink
// from the border so an enclosed detail of the same colour stays visible.
export function clearPetPortraitBackdrop({width,height,data:pixels}){
 const area=width*height,Indices=area<=0x10000?Uint16Array:Uint32Array;
 let pending=null,head=0,tail=0,queued=0;
 function visit(index){
  const p=index*4;
  if(pixels[p]===0&&pixels[p+1]===0&&pixels[p+2]===128&&pixels[p+3]===255){
   pixels[p+3]=0;
   // Only the frontier is still needed. A rectangular backdrop usually fits
   // its perimeter; a branching region can outgrow it.
   if(!pending)pending=new Indices(Math.min(area,2*(width+height),256));
   else if(queued===pending.length){
    const larger=new Indices(Math.min(area,2*pending.length));
    if(head===0)larger.set(pending);
    else{
     larger.set(pending.subarray(head));
     larger.set(pending.subarray(0,head),pending.length-head);
    }
    tail=queued;head=0;pending=larger;
   }
   pending[tail++]=index;
   if(tail===pending.length)tail=0;
   queued++;
  }
 }
 // Complete one connected region before starting the next edge pixel. A
 // solid backdrop then needs only one wavefront across the image.
 function clearFrom(seed){
  visit(seed);
  while(queued){
   const i=pending[head++],x=i%width;
   if(head===pending.length)head=0;
   queued--;
   if(x>0)visit(i-1);
   if(x+1<width)visit(i+1);
   if(i>=width)visit(i-width);
   if(i+width<area)visit(i+width);
  }
 }
 for(let x=0;x<width;x++){clearFrom(x);clearFrom((height-1)*width+x);}
 for(let y=1;y<height-1;y++){clearFrom(y*width);clearFrom((y+1)*width-1);}
 return pending!==null;
}

// Picker thumbnails share the readback with plain bitmap rows.
export function transparentPetPortrait({width,height,data}){
 const picture={width,height,data:new Uint8ClampedArray(data)};
 clearPetPortraitBackdrop(picture);
 return picture;
}
