import {nativeKitchenPropKind} from './native-kitchen-prop-tables.js';
import {nativeWasmKernels} from './native-wasm-kernels.js';

const scenery=new Set(['snowtree','snowsmoke','snowgeesens','snowgeeseew','snowlights','bhcloud','bhplane','ssship','yardprop']);
const plainByteView=view=>ArrayBuffer.isView(view)&&Object.getPrototypeOf(view)===Uint8Array.prototype&&
 !Object.hasOwn(view,'subarray')&&!Object.hasOwn(view,'set')&&!view.buffer.resizable;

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
export function rareWeatherShader(surface,destination,mode,night,light,wind=0,bounds=null,cache=null){
 const store=cache??{};
 store.fixtureBusy=false;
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
 const roomRows=Math.max(0,maxY-minY);
 const roomBaseGrid=minX&~31,roomCols=fog&&maxX>minX?((((maxX-1)&~31)+32-roomBaseGrid)>>5)+1:0;
 let fogState=null;
 if(fog){
  const cached=store.fog;
  if(cached&&cached.minX===minX&&cached.maxX===maxX&&cached.minY===minY&&cached.maxY===maxY&&cached.wind===wind){
   fogState=cached;
  }else{
   const sameBox=cached&&cached.minX===minX&&cached.maxX===maxX&&cached.minY===minY&&cached.maxY===maxY?cached:null;
   const trigByGrid=sameBox?sameBox.trigByGrid:new Map();
   if(sameBox)trigByGrid.clear();
   fogState={
    minX,maxX,minY,maxY,wind,trigByGrid,
    table:sameBox?.table??null,
    rowReady:sameBox?.rowReady??null,
    colTrigs:sameBox?.colTrigs??null,
    readyInitialized:false,
   };
   store.fog=fogState;
  }
 }
 const trigByGrid=fogState?fogState.trigByGrid:null;
 const trigAt=grid=>{
  let t=trigByGrid.get(grid);
  if(t===undefined){t=gridTrig(grid,wind);trigByGrid.set(grid,t);}
  return t;
 };
 let stormTable=null;
 function ensureStormTable(){
  if(stormTable)return stormTable;
  const cached=store.storm;
  if(cached&&cached.minY===minY&&cached.maxY===maxY&&cached.red===red&&cached.green===green&&cached.blue===blue){
   return stormTable=cached.table;
  }
  const len=roomRows*4;
  const table=cached&&cached.table.length===len?cached.table:new Int32Array(len);
  for(let r=0;r<roomRows;r++){
   const y=minY+r,storm=.14+.34*Math.max(0,1-y/780),alpha=Math.round(storm*256),keep=256-alpha,t=r*4;
   table[t]=keep;table[t+1]=Math.floor(blue*alpha)+128;table[t+2]=Math.floor(green*alpha)+128;table[t+3]=Math.floor(red*alpha)+128;
  }
  store.storm={minY,maxY,red,green,blue,table};
  return stormTable=table;
 }
 function ensureFogRow(ry){
  if(!fogState.readyInitialized){
   const len=roomRows*roomCols;
   if(!fogState.table||fogState.table.length!==len)fogState.table=new Int32Array(len);
   if(!fogState.rowReady||fogState.rowReady.length!==roomRows)fogState.rowReady=new Uint8Array(roomRows);
   else fogState.rowReady.fill(0);
   if(!fogState.colTrigs||fogState.colTrigs.length!==roomCols)fogState.colTrigs=new Array(roomCols);
   for(let c=0;c<roomCols;c++)fogState.colTrigs[c]=trigAt(roomBaseGrid+(c<<5));
   fogState.readyInitialized=true;
  }
  if(fogState.rowReady[ry])return;
  fogState.rowReady[ry]=1;
  const y=minY+ry,baseTerm=.07+.57*Math.max(0,1-y/690),rowOff=ry*roomCols;
  const table=fogState.table,colTrigs=fogState.colTrigs;
  for(let c=0;c<roomCols;c++){
   const t=colTrigs[c],far=(y-232-t[0]-t[1])/147,near=(y-414-t[2]-t[3])/56;
   table[rowOff+c]=Math.round((baseTerm+.28/(1+far*far)+.21/(1+near*near))*256);
  }
 }
 function shadePixels(pixels,left,top,right,bottom,isCopy,before,pInfo=info,pOrigin=origin){
  if(left>=right||top>=bottom)return;
  const pRowStart=y=>(pInfo.topDown?y+pOrigin.y:pInfo.height-1-(y+pOrigin.y))*pInfo.stride;
  const width=right-left,rows=bottom-top,rowBytes=width*3;
  const wasm=nativeWasmKernels;
  if(wasm.ready&&width*rows>=64&&(fog?Boolean(wasm.shadeWeatherFogRect):Boolean(wasm.shadeWeatherStormRect)&&blue>=0&&green>=0&&red>=0)&&
     ArrayBuffer.isView(pixels)&&Object.getPrototypeOf(pixels)===Uint8Array.prototype&&
     !Object.hasOwn(pixels,'subarray')&&!Object.hasOwn(pixels,'set')&&
     (!before||(ArrayBuffer.isView(before)&&Object.getPrototypeOf(before)===Uint8Array.prototype&&before.length===rowBytes*rows))){
   const firstOff=isCopy?0:pRowStart(top)+(left+pOrigin.x)*3;
   const lastOff=isCopy?(rows-1)*rowBytes:pRowStart(bottom-1)+(left+pOrigin.x)*3;
   const lowOff=Math.min(firstOff,lastOff),highEnd=Math.max(firstOff,lastOff)+rowBytes,spanBytes=highEnd-lowOff;
   const pixelBytes=rows*rowBytes;
   const contiguous=(isCopy||rowBytes===pInfo.stride)&&lowOff>=0&&highEnd<=pixels.length&&spanBytes===pixelBytes;
   const spanInPlace=!contiguous&&!isCopy&&!before&&lowOff>=0&&highEnd<=pixels.length&&spanBytes<=pixelBytes*4&&spanBytes<=8388608;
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
    pitch=isCopy?rowBytes:(pInfo.topDown?pInfo.stride:-pInfo.stride);
   }else if(rowBytes<=96){
    const step=isCopy?rowBytes:(pInfo.topDown?pInfo.stride:-pInfo.stride);
    for(let r=0,src=firstOff,dst=0;r<rows;r++,src+=step){
     for(let k=0;k<rowBytes;k++)u8[dst++]=pixels[src+k];
    }
   }else{
    for(let r=0;r<rows;r++){
     const src=isCopy?r*rowBytes:pRowStart(top+r)+(left+pOrigin.x)*3;
     u8.set(pixels.subarray(src,src+rowBytes),r*rowBytes);
    }
   }
   if(before)u8.set(before,beforeAt);
   if(fog){
    if(!isCopy&&top>=minY&&bottom<=maxY&&baseGrid>=roomBaseGrid&&((baseGrid-roomBaseGrid)>>5)+cols<=roomCols){
     const colStart=(baseGrid-roomBaseGrid)>>5,startRy=top-minY;
     ensureFogRow(startRy);
     const table=fogState.table;
     for(let r=0;r<rows;r++){
      const ry=startRy+r;
      if(r>0)ensureFogRow(ry);
      const srcOff=ry*roomCols+colStart,dstOff=metaWord+r*cols;
      for(let c=0;c<cols;c++)i32[dstOff+c]=table[srcOff+c];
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
    if(!isCopy&&top>=minY&&bottom<=maxY){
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
    const step=isCopy?rowBytes:(pInfo.topDown?pInfo.stride:-pInfo.stride);
    for(let r=0,dst=firstOff,src=0;r<rows;r++,dst+=step){
     for(let k=0;k<rowBytes;k++)pixels[dst+k]=u8[src++];
    }
   }else{
    for(let r=0;r<rows;r++){
     const dst=isCopy?r*rowBytes:pRowStart(top+r)+(left+pOrigin.x)*3;
     pixels.set(u8.subarray(r*rowBytes,(r+1)*rowBytes),dst);
    }
   }
   return;
  }
  for(let y=top;y<bottom;y++){
   let i=isCopy?(y-top)*(right-left)*3:pRowStart(y)+(left+pOrigin.x)*3;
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
 function shade(rect,copy=null,before=null){
  // Wave interpolation uses private top-down BGR copies of the entire water strip.
  const isCopy=copy!==null,pixels=isCopy?copy:bitmap;
  const left=isCopy?rect.field0:Math.max(minX,rect.field0),right=isCopy?rect.field8:Math.min(maxX,rect.field8);
  const top=isCopy?rect.field4:Math.max(minY,rect.field4),bottom=isCopy?rect.fieldc:Math.min(maxY,rect.fieldc);
  shadePixels(pixels,left,top,right,bottom,isCopy,before);
 }
 // Copy a dirty rectangle from a private pre-shaded copy of the backdrop
 // without modifying the source surface. Returns false when layouts diverge.
 let copySourceSurface=null,copySourceInfo=null,copySourceOrigin=null,copySourcePixels=null,copySourceValid=false;
 const dMinX=-origin.x,dMaxX=info.width-origin.x,dMinY=-origin.y,dMaxY=info.height-origin.y;
 const destPlain=info.bitsPerPixel===24&&plainByteView(bitmap)&&bitmap.length>=info.height*info.stride;
 shade.copyBackdrop=(sourceSurface,destinationSurface,rect,backdropGeneration)=>{
  if(light!==0||!destPlain||destinationSurface!==destination||!sourceSurface||sourceSurface===destinationSurface||!rect)return false;
  const r0=rect.field0,r4=rect.field4,r8=rect.field8,rc=rect.fieldc;
  if(!Number.isInteger(r0)||!Number.isInteger(r4)||!Number.isInteger(r8)||!Number.isInteger(rc)||
     Math.abs(r0)>0x3fffffff||Math.abs(r4)>0x3fffffff||Math.abs(r8)>0x3fffffff||Math.abs(rc)>0x3fffffff)return false;
  if(sourceSurface!==copySourceSurface){
   copySourceSurface=sourceSurface;copySourceValid=false;
   const sHandle=surface.bitmapForSurface(sourceSurface);
   if(sHandle&&sHandle!==handle){
    const sInfo=surface.describeBitmap(sHandle);
    if(sInfo.bitsPerPixel===24){
     const sPixels=surface.bitmapPixels(sHandle),sTotal=sInfo.height*sInfo.stride;
     if(sPixels!==bitmap&&plainByteView(sPixels)&&sPixels.buffer!==bitmap.buffer&&sPixels.length>=sTotal){
      copySourceInfo=sInfo;
      copySourceOrigin=surface.bitmapOriginForSurface(sourceSurface);
      copySourcePixels=sPixels;
      copySourceValid=true;
     }
    }
   }
  }
  if(!copySourceValid)return false;
  const sInfo=copySourceInfo,sOrigin=copySourceOrigin,sPixels=copySourcePixels;
  const sTotalBytes=sInfo.height*sInfo.stride;
  const sMinX=-sOrigin.x,sMaxX=sInfo.width-sOrigin.x,sMinY=-sOrigin.y,sMaxY=sInfo.height-sOrigin.y;
  // Fall back if rect extends outside the backdrop while still inside shaded destination bounds.
  if((r0<sMinX&&Math.max(minX,dMinX)<sMinX)||(r8>sMaxX&&Math.min(maxX,dMaxX)>sMaxX)||
     (r4<sMinY&&Math.max(minY,dMinY)<sMinY)||(rc>sMaxY&&Math.min(maxY,dMaxY)>sMaxY))return false;
  const copyLeft=Math.max(sMinX,dMinX,r0),copyRight=Math.min(sMaxX,dMaxX,r8);
  const copyTop=Math.max(sMinY,dMinY,r4),copyBottom=Math.min(sMaxY,dMaxY,rc);
  if(copyLeft>=copyRight||copyTop>=copyBottom)return true;
  const shadeLeft=Math.max(minX,sMinX),shadeRight=Math.min(maxX,sMaxX);
  const shadeTop=Math.max(minY,sMinY),shadeBottom=Math.min(maxY,sMaxY);
  const nightFlag=Boolean(night);
  let b=store.backdrop;
  if(!b||b.sourcePixels!==sPixels||b.width!==sInfo.width||b.height!==sInfo.height||
     b.stride!==sInfo.stride||b.topDown!==sInfo.topDown||b.originX!==sOrigin.x||b.originY!==sOrigin.y||
     b.shadeLeft!==shadeLeft||b.shadeTop!==shadeTop||b.shadeRight!==shadeRight||b.shadeBottom!==shadeBottom||
     b.mode!==mode||b.night!==nightFlag||b.light!==light||b.wind!==wind||
     b.generation!==backdropGeneration){
   const pixels=b&&b.pixels.length===sTotalBytes?b.pixels:new Uint8Array(sTotalBytes);
   pixels.set(sPixels.subarray(0,sTotalBytes),0);
   if(shadeLeft<shadeRight&&shadeTop<shadeBottom)shadePixels(pixels,shadeLeft,shadeTop,shadeRight,shadeBottom,false,null,sInfo,sOrigin);
   b=store.backdrop={
    sourcePixels:sPixels,width:sInfo.width,height:sInfo.height,stride:sInfo.stride,topDown:sInfo.topDown,
    originX:sOrigin.x,originY:sOrigin.y,shadeLeft,shadeTop,shadeRight,shadeBottom,
    mode,night:nightFlag,light,wind,generation:backdropGeneration,pixels,
   };
  }
  const rows=copyBottom-copyTop,rowBytes=(copyRight-copyLeft)*3,src=b.pixels;
  const sRowStart=y=>(sInfo.topDown?y+sOrigin.y:sInfo.height-1-(y+sOrigin.y))*sInfo.stride;
  if(rows>1&&rowBytes===sInfo.stride&&rowBytes===info.stride&&sInfo.topDown===info.topDown){
   const firstY=info.topDown?copyTop:copyBottom-1;
   bitmap.set(src.subarray(sRowStart(firstY),sRowStart(firstY)+rows*rowBytes),rowStart(firstY));
   return true;
  }
  const sStep=sInfo.topDown?sInfo.stride:-sInfo.stride,dStep=info.topDown?info.stride:-info.stride;
  let sAt=sRowStart(copyTop)+(copyLeft+sOrigin.x)*3,dAt=rowStart(copyTop)+(copyLeft+origin.x)*3;
  if(rowBytes<=96){
   for(let r=0;r<rows;r++,sAt+=sStep,dAt+=dStep){
    for(let k=0;k<rowBytes;k++)bitmap[dAt+k]=src[sAt+k];
   }
  }else{
   for(let r=0;r<rows;r++,sAt+=sStep,dAt+=dStep)bitmap.set(src.subarray(sAt,sAt+rowBytes),dAt);
  }
  return true;
 };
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
  const stride=(right-left)*3,len=stride*(bottom-top);
  let before,borrowed=false;
  if(!store.fixtureBusy){
   store.fixtureBusy=true;borrowed=true;
   if(!store.fixtureBuf||store.fixtureBuf.length<len)store.fixtureBuf=new Uint8Array(len);
   before=store.fixtureBuf.length===len?store.fixtureBuf:store.fixtureBuf.subarray(0,len);
  }else before=new Uint8Array(len);
  for(let y=top;y<bottom;y++){
   const i=rowStart(y)+(left+origin.x)*3;
   before.set(bitmap.subarray(i,i+stride),(y-top)*stride);
  }
  return ()=>{
   try{shade(clipped,null,before);}
   finally{if(borrowed){borrowed=false;store.fixtureBusy=false;}}
  };
 };
 return shade;
}
