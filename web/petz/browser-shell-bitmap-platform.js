// LoadBitmap/CreateBitmap for native shell menu media. Every returned HBITMAP
// belongs to the supplied surface platform; no parallel pixel/handle registry.
// moduleResources answers LoadBitmapA for any other module, such as a special
// breed's own module in PetzIcons 4d6950 (bitmap 0x41a): its RT_BITMAP rows or NULL.
// A page may already have installed a writer when this module is loaded.
// Only a recognizable native TypedArray.set consumes the triple privately.
const typedWriter=Object.getOwnPropertyDescriptor(Object.getPrototypeOf(Uint8Array.prototype),'set')?.value;
const setBitmapBytes=typeof typedWriter==='function'&&/^function\s+set\s*\(\s*\)\s*\{\s*\[native code\]\s*\}$/.test(Function.prototype.toString.call(typedWriter))?typedWriter:null;
const writeBitmapBytes=setBitmapBytes&&Function.prototype.call.bind(setBitmapBytes);
export function createBrowserShellBitmapPlatform(memory,surface,resources,moduleResources){
 const h=surface.hostServices,exe=resources.hostServices,selected=new Map(),fail=n=>{throw Error(`Browser shell bitmap requires ${n}.`);};
 function createBitmap(width,height,planes,bits,pixels){if(planes!==1||bits!==24||pixels!==null&&pixels!==0)fail('empty display24-bit bitmap');const dc=h.getDC(null);if(!dc)return null;try{return h.createCompatibleBitmap(dc,width,height);}finally{h.releaseDC(null,dc);}}
 function loadBitmapA(module,id){
  const r=moduleResources&&module!==resources.module?moduleResources:exe,resource=r.findResource(module,id,2);
  if(resource===null||resource===0)return null;
  const lease=r.loadResource(module,resource);
  try{
   const bytes=r.lockResource(lease),v=new DataView(bytes.buffer,bytes.byteOffset,bytes.length);
   if(bytes.length<40||v.getUint32(0,true)!==40||v.getInt32(4,true)<=0||v.getInt32(8,true)===0||
      v.getUint16(12,true)!==1||![4,8].includes(v.getUint16(14,true))||v.getUint32(16,true)!==0)fail('BI_RGB4 or BI_RGB8 original resource');
   const bits=v.getUint16(14,true),width=v.getInt32(4,true),signedHeight=v.getInt32(8,true),height=Math.abs(signedHeight);
   const fullCount=1<<bits,count=v.getUint32(32,true)||fullCount,start=40+count*4,stride=Math.ceil(width*bits/32)*4;
   if(count>fullCount||start+stride*height>bytes.length)fail('complete resource pixels');
   const pixel=(row,x)=>{
    const value=bytes[row+(bits===8?x:x>>1)];
    return bits===8?value:x&1?value&15:value>>4;
   };
   // Every possible byte or nibble names a colour in a full palette.
   if(count<fullCount||!ArrayBuffer.isView(bytes)||!(bytes instanceof Uint8Array)){
    for(let row=start;row<start+stride*height;row+=stride)for(let x=0;x<width;x++)if(pixel(row,x)>=count)fail('defined palette index');
   }
   const bitmap=createBitmap(width,height,1,24,null);
   if(!bitmap)return null;
   const target=surface.bitmapPixels(bitmap),info=surface.describeBitmap(bitmap);
   for(let y=0;y<height;y++){
    const row=start+(signedHeight<0?y:height-1-y)*stride;
    let offset=(height-1-y)*info.stride;
    for(let x=0;x<width;x++,offset+=3){
     const palette=40+pixel(row,x)*4;
     target.set(bytes.subarray(palette,palette+3),offset);
    }
   }
   return bitmap;
  }finally{r.freeResource(lease);}
 }
 function selectObject(dc,object){const previous=h.selectObject(dc,object);if(previous!==null&&previous!==0)selected.set(dc,object);return previous;}
 function stretchBlt(dc,x,y,width,height,sourceDC,sx,sy,sw,sh,operation){
  if(width===sw&&height===sh)return h.stretchBlt(dc,x,y,width,height,sourceDC,sx,sy,sw,sh,operation);
  if(operation!==0xcc0020||![x,y,width,height,sx,sy,sw,sh].every(Number.isInteger)||Math.min(width,height,sw,sh)<=0)fail('positive integer SRCCOPY scaling');
  if(!selected.has(dc)&&selected.has(sourceDC))return windowStretch(dc,x,y,width,height,sourceDC,sx,sy,sw,sh,operation);
  const source=selected.get(sourceDC),destination=selected.get(dc),a=surface.describeBitmap(source),b=surface.describeBitmap(destination);
  if(a.bitsPerPixel!==24||b.bitsPerPixel!==24||sx<0||sy<0||sx+sw>a.width||sy+sh>a.height)fail('owned24-bit source bounds');
  const input=surface.bitmapPixels(source).slice(),output=surface.bitmapPixels(destination);
  const interval=(p,sourceSize,size)=>size>=sourceSize?
   [Math.floor((p+.5)*sourceSize/size),Math.floor((p+.5)*sourceSize/size)+1]:
   [p===0?0:Math.floor((p-.5)*sourceSize/size)+1,Math.floor((p+.5)*sourceSize/size)+1];
  const firstCol=Math.max(0,-x),lastCol=Math.min(width,b.width-x);
  if(firstCol>=lastCol)return true;
  let color=null;
  for(let row=Math.max(0,-y);row<Math.min(height,b.height-y);row++){
   const [top,bottom]=interval(row,sh,height);
   for(let col=firstCol;col<lastCol;col++){
    const [left,right]=interval(col,sw,width);
    if(color===null)color=[255,255,255];else color[0]=color[1]=color[2]=255;
    for(let yy=top;yy<bottom;yy++)for(let xx=left;xx<right;xx++){
     const offset=(a.topDown?sy+yy:a.height-1-sy-yy)*a.stride+(sx+xx)*3;
     for(let c=0;c<3;c++)color[c]&=input[offset+c];
    }
    const offset=(b.topDown?y+row:b.height-1-y-row)*b.stride+(x+col)*3;
    const write=output.set;
    if(writeBitmapBytes&&write===setBitmapBytes)writeBitmapBytes(output,color,offset);
    else{
     // A delegated writer can retain or change its argument. Never lend
     // that triple to a later pixel, even if the writer changes mid-blit.
     Reflect.apply(write,output,[color,offset]);color=null;
    }
   }
  }
  return true;
 }
 // A scaled copy to a window DC (the General Options preview, 41a390 mode 2) is
 // scaled into a display-compatible bitmap first, then copied unscaled.
 function windowStretch(dc,x,y,width,height,sourceDC,sx,sy,sw,sh,operation){const temp=createBitmap(width,height,1,24,null);if(!temp)return false;const memoryDC=h.createCompatibleDC(dc);if(!memoryDC){h.deleteObject(temp);return false;}const previous=selectObject(memoryDC,temp);try{return stretchBlt(memoryDC,0,0,width,height,sourceDC,sx,sy,sw,sh,operation)&&h.stretchBlt(dc,x,y,width,height,memoryDC,0,0,width,height,operation,true);}finally{h.selectObject(memoryDC,previous);selected.delete(memoryDC);h.deleteDC(memoryDC);h.deleteObject(temp);}}
 return {hostServices:{loadBitmapA,createBitmap,selectObject,stretchBlt,deleteDC(dc){const result=h.deleteDC(dc);if(result)selected.delete(dc);return result;}}};
}
