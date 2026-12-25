import {nativeKitchenPropKind} from './native-kitchen-prop-tables.js';
import {nativeWasmKernels} from './native-wasm-kernels.js';

const scenery=new Set(['snowtree','snowsmoke','snowgeesens','snowgeeseew','snowlights','bhcloud','bhplane','ssship','yardprop']);

// Soft banks at different distances drift across the floor. The horizon
// stays at the same height when widescreen adds more foreground.
function gridTrig(x,wind){
 return [
  38*Math.sin((x+wind)/152),
  14*Math.sin((x+wind)/67),
  36*Math.cos((x+wind*1.6)/121),
  19*Math.sin((x+wind*1.6)/77),
 ];
}
function densityFromTrig(t,y){
 const far=(y-232-t[0]-t[1])/147;
 const near=(y-414-t[2]-t[3])/56;
 return .07+.57*Math.max(0,1-y/690)+.28/(1+far*far)+.21/(1+near*near);
}

// Shade each freshly restored rectangle before foreground actors. The
// cached backdrop stays untouched, so overlapping rectangles never compound.
export function rareWeatherShader(surface,destination,mode,night,light,wind=0,bounds=null){
 const handle=surface.bitmapForSurface(destination),info=surface.describeBitmap(handle);
 const bitmap=surface.bitmapPixels(handle),origin=surface.bitmapOriginForSurface(destination);
 if(info.bitsPerPixel!==24)throw Error('Outdoor weather requires a 24-bit room surface.');
 const fog=mode==='fog';
 const red=fog?(night?108:210):24+light*165;
 const green=fog?(night?133:223):39+light*170;
 const blue=fog?(night?161:229):71+light*180;
 const minX=Math.max(-origin.x,bounds?.field0??-origin.x),minY=Math.max(-origin.y,bounds?.field4??-origin.y);
 const maxX=Math.min(info.width-origin.x,bounds?.field8??info.width),maxY=Math.min(info.height-origin.y,bounds?.fieldc??info.height);
 const rowStart=y=>(info.topDown?y+origin.y:info.height-1-y-origin.y)*info.stride;
 const trigByGrid=fog?new Map():null;
 const trigAt=grid=>{
  let t=trigByGrid.get(grid);
  if(t===undefined){t=gridTrig(grid,wind);trigByGrid.set(grid,t);}
  return t;
 };
 const roomRows=Math.max(0,maxY-minY);
 const roomBaseGrid=minX&~31,roomCols=fog&&maxX>minX?((((maxX-1)&~31)+32-roomBaseGrid)>>5)+1:0;
 let stormTable=null,fogTable=null,fogRowReady=null,fogColTrigs=null;
 function ensureStormTable(){
  if(stormTable)return stormTable;
  stormTable=new Int32Array(roomRows*4);
  for(let r=0;r<roomRows;r++){
   const y=minY+r,storm=.14+.34*Math.max(0,1-y/780),alpha=Math.round(storm*256),keep=256-alpha,t=r*4;
   stormTable[t]=keep;stormTable[t+1]=Math.floor(blue*alpha)+128;stormTable[t+2]=Math.floor(green*alpha)+128;stormTable[t+3]=Math.floor(red*alpha)+128;
  }
  return stormTable;
 }
 function ensureFogRow(ry){
  if(!fogTable){
   fogTable=new Int32Array(roomRows*roomCols);
   fogRowReady=new Uint8Array(roomRows);
   fogColTrigs=new Array(roomCols);
   for(let c=0;c<roomCols;c++)fogColTrigs[c]=trigAt(roomBaseGrid+(c<<5));
  }
  if(fogRowReady[ry])return;
  fogRowReady[ry]=1;
  const y=minY+ry,baseTerm=.07+.57*Math.max(0,1-y/690),rowOff=ry*roomCols;
  for(let c=0;c<roomCols;c++){
   const t=fogColTrigs[c],far=(y-232-t[0]-t[1])/147,near=(y-414-t[2]-t[3])/56;
   fogTable[rowOff+c]=Math.round((baseTerm+.28/(1+far*far)+.21/(1+near*near))*256);
  }
 }
 function shade(rect,copy=null,before=null){
  // Wave interpolation uses private top-down BGR copies of the entire water strip.
  const pixels=copy??bitmap;
  const left=copy?rect.field0:Math.max(minX,rect.field0),right=copy?rect.field8:Math.min(maxX,rect.field8);
  const top=copy?rect.field4:Math.max(minY,rect.field4),bottom=copy?rect.fieldc:Math.min(maxY,rect.fieldc);
  if(left>=right||top>=bottom)return;
  const width=right-left,rows=bottom-top,rowBytes=width*3;
  const wasm=nativeWasmKernels;
  if(wasm.ready&&width*rows>=64&&(fog?Boolean(wasm.shadeWeatherFogRect):Boolean(wasm.shadeWeatherStormRect)&&blue>=0&&green>=0&&red>=0)&&
     ArrayBuffer.isView(pixels)&&Object.getPrototypeOf(pixels)===Uint8Array.prototype&&
     !Object.hasOwn(pixels,'subarray')&&!Object.hasOwn(pixels,'set')&&
     (!before||(ArrayBuffer.isView(before)&&Object.getPrototypeOf(before)===Uint8Array.prototype&&before.length===rowBytes*rows))){
   const firstOff=copy?0:rowStart(top)+(left+origin.x)*3;
   const lastOff=copy?(rows-1)*rowBytes:rowStart(bottom-1)+(left+origin.x)*3;
   const lowOff=Math.min(firstOff,lastOff),highEnd=Math.max(firstOff,lastOff)+rowBytes,spanBytes=highEnd-lowOff;
   const pixelBytes=rows*rowBytes;
   const contiguous=(copy!==null||rowBytes===info.stride)&&lowOff>=0&&highEnd<=pixels.length&&spanBytes===pixelBytes;
   const spanInPlace=!contiguous&&!copy&&!before&&lowOff>=0&&highEnd<=pixels.length&&spanBytes<=pixelBytes*4&&spanBytes<=8388608;
   const bufBytes=spanInPlace?spanBytes:pixelBytes;
   const beforeAt=(bufBytes+15)&~15;
   const metaAt=(beforeAt+(before?before.length:0)+15)&~15,metaWord=metaAt>>2;
   const baseGrid=left&~31,cols=fog?((((right-1)&~31)+32-baseGrid)>>5)+1:0;
   const metaBytes=fog?rows*cols*4:rows*16;
   const {u8,i32}=wasm.reserve(metaAt+metaBytes+16);
   let relStart=0,pitch=rowBytes;
   if(contiguous||spanInPlace){
    u8.set(pixels.subarray(lowOff,highEnd),0);
    relStart=firstOff-lowOff;
    pitch=copy?rowBytes:(info.topDown?info.stride:-info.stride);
   }else if(rowBytes<=96){
    const step=copy?rowBytes:(info.topDown?info.stride:-info.stride);
    for(let r=0,src=firstOff,dst=0;r<rows;r++,src+=step){
     for(let k=0;k<rowBytes;k++)u8[dst++]=pixels[src+k];
    }
   }else{
    for(let r=0;r<rows;r++){
     const src=copy?r*rowBytes:rowStart(top+r)+(left+origin.x)*3;
     u8.set(pixels.subarray(src,src+rowBytes),r*rowBytes);
    }
   }
   if(before)u8.set(before,beforeAt);
   if(fog){
    if(!copy&&top>=minY&&bottom<=maxY&&baseGrid>=roomBaseGrid&&((baseGrid-roomBaseGrid)>>5)+cols<=roomCols){
     const colStart=(baseGrid-roomBaseGrid)>>5,startRy=top-minY;
     for(let r=0;r<rows;r++){
      const ry=startRy+r;
      ensureFogRow(ry);
      const srcOff=ry*roomCols+colStart,dstOff=metaWord+r*cols;
      for(let c=0;c<cols;c++)i32[dstOff+c]=fogTable[srcOff+c];
     }
    }else{
     const colTrigs=new Array(cols);
     for(let c=0;c<cols;c++)colTrigs[c]=trigAt(baseGrid+(c<<5));
     for(let r=0;r<rows;r++){
      const y=top+r,baseTerm=.07+.57*Math.max(0,1-y/690),rowOff=metaWord+r*cols;
      for(let c=0;c<cols;c++){
       const t=colTrigs[c],far=(y-232-t[0]-t[1])/147,near=(y-414-t[2]-t[3])/56;
       i32[rowOff+c]=Math.round((baseTerm+.28/(1+far*far)+.21/(1+near*near))*256);
      }
     }
    }
    wasm.shadeWeatherFogRect(relStart,beforeAt,before?1:0,left,right,rows,pitch,metaAt,cols,blue,green,red);
   }else{
    if(!copy&&top>=minY&&bottom<=maxY){
     const table=ensureStormTable();
     i32.set(table.subarray((top-minY)*4,(bottom-minY)*4),metaWord);
    }else{
     for(let r=0;r<rows;r++){
      const y=top+r,storm=.14+.34*Math.max(0,1-y/780),alpha=Math.round(storm*256),keep=256-alpha,t=metaWord+r*4;
      i32[t]=keep;i32[t+1]=Math.floor(blue*alpha)+128;i32[t+2]=Math.floor(green*alpha)+128;i32[t+3]=Math.floor(red*alpha)+128;
     }
    }
    wasm.shadeWeatherStormRect(relStart,beforeAt,before?1:0,width,rows,pitch,metaAt);
   }
   if(contiguous||spanInPlace){
    pixels.set(u8.subarray(0,bufBytes),lowOff);
   }else if(rowBytes<=96){
    const step=copy?rowBytes:(info.topDown?info.stride:-info.stride);
    for(let r=0,dst=firstOff,src=0;r<rows;r++,dst+=step){
     for(let k=0;k<rowBytes;k++)pixels[dst+k]=u8[src++];
    }
   }else{
    for(let r=0;r<rows;r++){
     const dst=copy?r*rowBytes:rowStart(top+r)+(left+origin.x)*3;
     pixels.set(u8.subarray(r*rowBytes,(r+1)*rowBytes),dst);
    }
   }
   return;
  }
  for(let y=top;y<bottom;y++){
   let i=copy?(y-top)*(right-left)*3:rowStart(y)+(left+origin.x)*3;
   const storm=.14+.34*Math.max(0,1-y/780);
   // Interpolate fog opacity on a fixed grid so adjacent dirty rectangles
   // agree exactly without evaluating the waves for every pixel.
   for(let x=left;x<right;){
    const grid=x&~31,end=fog?Math.min(grid+32,right):right;
    const a=fog?Math.round(densityFromTrig(trigAt(grid),y)*256):Math.round(storm*256);
    const delta=fog?Math.round(densityFromTrig(trigAt(grid+32),y)*256)-a:0;
    for(;x<end;x++,i+=3){
     if(before){
      const j=((y-top)*(right-left)+x-left)*3;
      if(pixels[i]===before[j]&&pixels[i+1]===before[j+1]&&pixels[i+2]===before[j+2])continue;
     }
     const alpha=a+((delta*(x-grid)+16)>>5),keep=256-alpha;
     pixels[i]=(pixels[i]*keep+blue*alpha+128)>>8;
     pixels[i+1]=(pixels[i+1]*keep+green*alpha+128)>>8;
     pixels[i+2]=(pixels[i+2]*keep+red*alpha+128)>>8;
    }
   }
  }
 }
 // Tree tips and other scenery can be separate foreground masks. Only
 // shade pixels the sprite paints, leaving transparent holes untouched.
 shade.beforeFixture=(table,rect,spriteBounds=null)=>{
  if(!scenery.has(nativeKitchenPropKind(table)))return null;
  let r0=rect.field0,r4=rect.field4,r8=rect.field8,rc=rect.fieldc;
  if(spriteBounds&&Number.isInteger(spriteBounds.field0)&&Number.isInteger(spriteBounds.field4)&&
     Number.isInteger(spriteBounds.field8)&&Number.isInteger(spriteBounds.fieldc)){
   r0=Math.max(r0,spriteBounds.field0);r4=Math.max(r4,spriteBounds.field4);
   r8=Math.min(r8,spriteBounds.field8);rc=Math.min(rc,spriteBounds.fieldc);
  }
  const left=Math.max(minX,r0),right=Math.min(maxX,r8);
  const top=Math.max(minY,r4),bottom=Math.min(maxY,rc);
  if(left>=right||top>=bottom)return null;
  const clipped={field0:left,field4:top,field8:right,fieldc:bottom};
  const stride=(right-left)*3,before=new Uint8Array(stride*(bottom-top));
  for(let y=top;y<bottom;y++){
   const i=rowStart(y)+(left+origin.x)*3;
   before.set(bitmap.subarray(i,i+stride),(y-top)*stride);
  }
  return ()=>shade(clipped,null,before);
 };
 return shade;
}
