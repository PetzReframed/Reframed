// Original UI resource507 is a monochrome DIB. Return a real one-bit DDB
// owned by the shared surface platform, retaining GDI GetObject depth.
// The Postcards pictures 227..230 (417010 WM_INITDIALOG) are BI_RGB 24-bit
// DIBs: LoadBitmapA makes a display-compatible bitmap of the same pixels.
export function createBrowserApplicationUiBitmapPlatform(memory,surface,resources){
 function loadBitmapA(module,id){const raw=resources.resourceBytes(module,2,id);if(raw===null)return null;const d=new DataView(raw.buffer,raw.byteOffset,raw.length);if(raw.length>=40&&d.getUint32(0,true)===40&&d.getUint16(14,true)===24)return loadTruecolor(raw,d);const fail=()=>{throw Error('Browser Application bitmap requires complete original BI_RGB1 resource.');};if(raw.length<48||d.getUint32(0,true)!==40||d.getUint16(12,true)!==1||d.getUint16(14,true)!==1||d.getUint32(16,true)!==0)fail();const width=d.getInt32(4,true),signedHeight=d.getInt32(8,true),height=Math.abs(signedHeight),count=d.getUint32(32,true)||2,sourceStride=Math.ceil(width/32)*4,stride=Math.ceil(width/16)*2;if(width<=0||!height||count!==2||raw.length<48+sourceStride*height||!raw.subarray(40,48).every((n,i)=>n===([0,0,0,0,255,255,255,0][i])))fail();const pixels=memory.hostServices.allocateNativePetConstruction(stride*height);if(pixels===null||pixels===0)return null;try{const out=memory.bytes(pixels);for(let y=0;y<height;y++){const source=48+(signedHeight<0?y:height-1-y)*sourceStride;out.set(raw.subarray(source,source+stride),y*stride);}return surface.hostServices.createBitmap(width,height,1,1,pixels);}finally{memory.hostServices.freeNativePetConstruction(pixels);}}
 function loadTruecolor(raw,d){
  const width=d.getInt32(4,true),signedHeight=d.getInt32(8,true),height=Math.abs(signedHeight),start=40+(d.getUint32(32,true)*4),stride=Math.ceil(width*24/32)*4;
  if(d.getUint16(12,true)!==1||d.getUint32(16,true)!==0||width<=0||!height||raw.length<start+stride*height)throw Error('Browser Application bitmap requires complete original BI_RGB24 resource.');
  const dc=surface.hostServices.getDC(null);if(!dc)return null;let bitmap;try{bitmap=surface.hostServices.createCompatibleBitmap(dc,width,height);}finally{surface.hostServices.releaseDC(null,dc);}if(!bitmap)return null;
  const target=surface.bitmapPixels(bitmap),info=surface.describeBitmap(bitmap);if(info.bitsPerPixel!==24)throw Error('Browser Application bitmap requires a 24-bit display-compatible bitmap.');
  for(let y=0;y<height;y++){const source=start+(signedHeight<0?y:height-1-y)*stride,row=info.topDown?y:height-1-y;target.set(raw.subarray(source,source+width*3),row*info.stride);}
  return bitmap;
 }
 return{hostServices:{createBitmap:surface.hostServices.createBitmap,loadBitmapA}};
}
