import {nativeByteDataView} from '../shared/native-runtime-memory.js';

// 24-bit DIB spans shared by the circle and line rasterizers. Callers pass the
// byte views they acquired through checked access for the current primitive;
// span loops make no calls, so that storage cannot move or be freed mid-span.
// Every pixel reads palette[index*4..+2] and writes blue, green, red in order.
// A span that leaves any view, or shares a buffer with the destination, uses
// the per-byte DataView path, so it fails at the same byte after the same
// partial writes.
// A view's buffer never changes, so each check reuses its last view pair.
const bufferCheck=()=>{let last=null,other=null,apart=false;return (pixels,source)=>{if(pixels!==last||source!==other){last=pixels;other=source;apart=pixels.buffer!==source.buffer;}return apart;};};
const paletteApart=bufferCheck(),textureApart=bufferCheck();

// One private BGR edge after the caller has checked both surfaces, the
// inclusive address range and its native Bresenham arithmetic.
export function drawNativeBgrEdge(pixels,first,rowStep,xStep,dx,dy,blue,green,red){
 const shallow=dx>dy,major=shallow?dx:dy,minor=shallow?dy:dx;
 const majorStep=shallow?xStep:rowStep,minorStep=shallow?rowStep:xStep;
 let at=first,error=minor-major/2;
 for(let remaining=major/2;;remaining--){
  pixels[at]=blue;pixels[at+1]=green;pixels[at+2]=red;
  if(remaining===0)break;
  if(error>=0){at+=minorStep;error-=major;}
  at+=majorStep;error+=minor;
 }
}

export function fillNativePaletteSpan(pixels,palette,at,count,index){
 if(count<=0)return;
 const color=(index&255)*4,end=at+count*3;
 if(at>=0&&end<=pixels.length&&color+3<=palette.length&&paletteApart(pixels,palette)){
  const blue=palette[color],green=palette[color+1],red=palette[color+2];
  // A grey BGR scanline is one contiguous run of identical bytes.
  if(count>=8&&blue===green&&blue===red&&typeof blue==='number'&&Number.isInteger(at)&&Number.isInteger(count)
   &&ArrayBuffer.isView(pixels)&&pixels instanceof Uint8Array&&pixels.buffer instanceof ArrayBuffer){
   Uint8Array.prototype.fill.call(pixels,blue,at,end);return;
  }
  if(count>=8&&Number.isInteger(at)&&Number.isInteger(count)
   &&ArrayBuffer.isView(pixels)&&pixels instanceof Uint8Array&&pixels.buffer instanceof ArrayBuffer&&!pixels.buffer.resizable
   &&ArrayBuffer.isView(palette)&&palette instanceof Uint8Array){
   // Four BGR pixels span three little-endian words, even at an unaligned start.
   const bgrb=blue|(green<<8)|(red<<16)|(blue<<24);
   const grbg=green|(red<<8)|(blue<<16)|(green<<24);
   const rbgr=red|(blue<<8)|(green<<16)|(red<<24);
   const out=nativeByteDataView(pixels);
   let p=at;
   for(;p+12<=end;p+=12){
    out.setUint32(p,bgrb,true);out.setUint32(p+4,grbg,true);out.setUint32(p+8,rbgr,true);
   }
   for(;p<end;p+=3){pixels[p]=blue;pixels[p+1]=green;pixels[p+2]=red;}
   return;
  }
  for(let p=at;p<end;p+=3){pixels[p]=blue;pixels[p+1]=green;pixels[p+2]=red;}
  return;
 }
 const out=nativeByteDataView(pixels),colors=nativeByteDataView(palette);
 for(let i=0;i<count;i++)for(let c=0;c<3;c++)out.setUint8(at+i*3+c,colors.getUint8(color+c));
}

// Indexed texture span: indices below 10 are shifted only in selective mode,
// otherwise every index is shifted when the shift is nonzero.
export function copyNativeTextureSpan(pixels,palette,at,texture,source,count,selective,shift){
 if(count<=0)return;
 const end=at+count*3;
 if(at>=0&&end<=pixels.length&&source>=0&&source+count<=texture.length&&palette.length>=1024&&paletteApart(pixels,palette)&&textureApart(pixels,texture)){
  // One loop per shift mode: selective, every index shifted, or none.
  if(selective)for(let p=at,s=source;p<end;p+=3,s++){
   let index=texture[s];if(index<10)index=(index+shift)&255;
   const color=index*4;pixels[p]=palette[color];pixels[p+1]=palette[color+1];pixels[p+2]=palette[color+2];
  }
  else if(shift!==0)for(let p=at,s=source;p<end;p+=3,s++){
   const color=((texture[s]+shift)&255)*4;pixels[p]=palette[color];pixels[p+1]=palette[color+1];pixels[p+2]=palette[color+2];
  }
  else for(let p=at,s=source;p<end;p+=3,s++){
   const color=texture[s]*4;pixels[p]=palette[color];pixels[p+1]=palette[color+1];pixels[p+2]=palette[color+2];
  }
  return;
 }
 const out=nativeByteDataView(pixels),colors=nativeByteDataView(palette),input=nativeByteDataView(texture);
 for(let i=0;i<count;i++){
  let index=input.getUint8(source+i);if(selective?index<10:shift!==0)index=(index+shift)&255;
  for(let c=0;c<3;c++)out.setUint8(at+i*3+c,colors.getUint8((index&255)*4+c));
 }
}

// copyNativeTextureSpan over the size bytes of texture from base (the view
// texture.subarray(base,base+size)), without making that view unless the
// span takes the per-byte path.
export function copyNativeTextureSpanAt(pixels,palette,at,texture,base,size,source,count,selective,shift){
 if(count<=0)return;
 const end=at+count*3;
 if(at>=0&&end<=pixels.length&&source>=0&&source+count<=size&&palette.length>=1024&&paletteApart(pixels,palette)&&textureApart(pixels,texture)){
  const first=base+source;
  if(selective)for(let p=at,s=first;p<end;p+=3,s++){
   let index=texture[s];if(index<10)index=(index+shift)&255;
   const color=index*4;pixels[p]=palette[color];pixels[p+1]=palette[color+1];pixels[p+2]=palette[color+2];
  }
  else if(shift!==0)for(let p=at,s=first;p<end;p+=3,s++){
   const color=((texture[s]+shift)&255)*4;pixels[p]=palette[color];pixels[p+1]=palette[color+1];pixels[p+2]=palette[color+2];
  }
  else for(let p=at,s=first;p<end;p+=3,s++){
   const color=texture[s]*4;pixels[p]=palette[color];pixels[p+1]=palette[color+1];pixels[p+2]=palette[color+2];
  }
  return;
 }
 copyNativeTextureSpan(pixels,palette,at,base===0&&size===texture.length?texture:texture.subarray(base,base+size),source,count,selective,shift);
}
