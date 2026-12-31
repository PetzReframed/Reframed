import {nativeWasmKernels} from './native-wasm-kernels.js';
import {shadeSandstormRgba} from './native-sandstorm-drawing.js';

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
function bankTerms(t,y){
 const far=(y-232-t[0]-t[1])/147;
 const near=(y-414-t[2]-t[3])/56;
 return .28/(1+far*far)+.21/(1+near*near);
}
function densityFromTrig(t,y){
 return .07+.57*Math.max(0,1-y/690)+bankTerms(t,y);
}

// Shade an RGBA presentation buffer in display coordinates using the exact
// integer fixed-point fog and storm math of the 24-bit composition pass.
export function shadeWeatherRgba(rgba,x,y,width,height,weather,desktop=false){
 if(!weather||width<=0||height<=0)return rgba;
 if(weather.mode==='sandstorm')return shadeSandstormRgba(rgba,x,y,width,height,weather,desktop);
 const {mode,night,light,wind=0,dx=0,dy=0,minX,minY,maxX,maxY}=weather;
 const left=Math.max(minX,x-dx),right=Math.min(maxX,x+width-dx);
 const top=Math.max(minY,y-dy),bottom=Math.min(maxY,y+height-dy);
 if(left>=right||top>=bottom)return rgba;
 const fog=mode==='fog';
 const red=fog?(night?108:210):24+light*165;
 const green=fog?(night?133:223):39+light*170;
 const blue=fog?(night?161:229):71+light*180;
 const baseGrid=left&~31,cols=fog?((((right-1)&~31)+32-baseGrid)>>5)+1:0;
 const colTrigs=fog?new Array(cols):null;
 if(fog)for(let c=0;c<cols;c++)colTrigs[c]=gridTrig(baseGrid+(c<<5),wind);
 for(let wy=top;wy<bottom;wy++){
  const ry=wy+dy-y,rx0=left+dx-x;
  let i=(ry*width+rx0)*4;
  const stormAlpha=fog?0:Math.round((.14+.34*Math.max(0,1-wy/780))*256);
  const baseTerm=fog?.07+.57*Math.max(0,1-wy/690):0;
  let prevDensity=fog?Math.round((baseTerm+bankTerms(colTrigs[0],wy))*256):0;
  for(let wx=left;wx<right;){
   const grid=wx&~31,col=(grid-baseGrid)>>5;
   const end=fog?Math.min(grid+32,right):right;
   let a=stormAlpha,delta=0;
   if(fog){
    const nextDensity=Math.round((baseTerm+bankTerms(colTrigs[col+1],wy))*256);
    a=prevDensity;
    delta=nextDensity-a;
    prevDensity=nextDensity;
   }
   for(;wx<end;wx++,i+=4){
    if(desktop&&rgba[i+3]===0)continue;
    const alpha=fog?a+((delta*(wx-grid)+16)>>5):a,keep=256-alpha;
    rgba[i]=(rgba[i]*keep+red*alpha+128)>>8;
    rgba[i+1]=(rgba[i+1]*keep+green*alpha+128)>>8;
    rgba[i+2]=(rgba[i+2]*keep+blue*alpha+128)>>8;
   }
  }
 }
 return rgba;
}

// Shade each freshly composed dirty rectangle as a front layer above room
// fixtures, toys and pets. Disjoint rectangles ensure regions never compound.
export function rareWeatherShader(surface,destination,mode,night,light,wind=0,bounds=null,cache=null,fullRepaint=false){
 const store=cache??{};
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
   table[rowOff+c]=Math.round((baseTerm+bankTerms(colTrigs[c],y))*256);
  }
 }
 function shadePixels(pixels,left,top,right,bottom,isCopy,pInfo=info,pOrigin=origin){
  if(left>=right||top>=bottom)return;
  const pRowStart=y=>(pInfo.topDown?y+pOrigin.y:pInfo.height-1-(y+pOrigin.y))*pInfo.stride;
  const width=right-left,rows=bottom-top,rowBytes=width*3;
  const wasm=nativeWasmKernels;
  if(wasm.ready&&width*rows>=64&&(fog?Boolean(wasm.shadeWeatherFogRect):Boolean(wasm.shadeWeatherStormRect)&&blue>=0&&green>=0&&red>=0)&&
     ArrayBuffer.isView(pixels)&&Object.getPrototypeOf(pixels)===Uint8Array.prototype&&
     !Object.hasOwn(pixels,'subarray')&&!Object.hasOwn(pixels,'set')){
   const firstOff=isCopy?0:pRowStart(top)+(left+pOrigin.x)*3;
   const lastOff=isCopy?(rows-1)*rowBytes:pRowStart(bottom-1)+(left+pOrigin.x)*3;
   const lowOff=Math.min(firstOff,lastOff),highEnd=Math.max(firstOff,lastOff)+rowBytes,spanBytes=highEnd-lowOff;
   const pixelBytes=rows*rowBytes;
   const contiguous=(isCopy||rowBytes===pInfo.stride)&&lowOff>=0&&highEnd<=pixels.length&&spanBytes===pixelBytes;
   const spanInPlace=!contiguous&&!isCopy&&lowOff>=0&&highEnd<=pixels.length&&spanBytes<=pixelBytes*4&&spanBytes<=8388608;
   const bufBytes=spanInPlace?spanBytes:pixelBytes;
   const metaAt=(bufBytes+15)&~15,metaWord=metaAt>>2;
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
       i32[rowOff+c]=Math.round((baseTerm+bankTerms(colTrigs[c],y))*256);
      }
     }
    }
    wasm.shadeWeatherFogRect(relStart,0,0,left,right,rows,pitch,metaAt,cols,blue,green,red);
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
    wasm.shadeWeatherStormRect(relStart,0,0,width,rows,pitch,metaAt);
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
     const alpha=a+((delta*(x-grid)+16)>>5),keep=256-alpha;
     pixels[i]=(pixels[i]*keep+blue*alpha+128)>>8;
     pixels[i+1]=(pixels[i+1]*keep+green*alpha+128)>>8;
     pixels[i+2]=(pixels[i+2]*keep+red*alpha+128)>>8;
    }
   }
  }
 }
 function shade(rect,copy=null){
  const isCopy=copy!==null,pixels=isCopy?copy:bitmap;
  const left=isCopy?rect.field0:Math.max(minX,rect.field0),right=isCopy?rect.field8:Math.min(maxX,rect.field8);
  const top=isCopy?rect.field4:Math.max(minY,rect.field4),bottom=isCopy?rect.fieldc:Math.min(maxY,rect.fieldc);
  shadePixels(pixels,left,top,right,bottom,isCopy);
 }
 shade.shadeRects=rects=>{
  if(!rects||!rects.length)return;
  if(rects.length===1){shade(rects[0]);return;}
  const clipped=[];
  for(let i=0;i<rects.length;i++){
   const r=rects[i];
   const l=Math.max(minX,r.field0),t=Math.max(minY,r.field4),ri=Math.min(maxX,r.field8),b=Math.min(maxY,r.fieldc);
   if(l<ri&&t<b)clipped.push({l,t,r:ri,b});
  }
  if(clipped.length<=1){
   if(clipped.length===1)shadePixels(bitmap,clipped[0].l,clipped[0].t,clipped[0].r,clipped[0].b,false);
   return;
  }
  let overlaps=false;
  for(let i=0;i<clipped.length&&!overlaps;i++){
   const a=clipped[i];
   for(let j=i+1;j<clipped.length;j++){
    const b=clipped[j];
    if(a.l<b.r&&a.t<b.b&&a.r>b.l&&a.b>b.t){overlaps=true;break;}
   }
  }
  if(!overlaps){
   for(let i=0;i<clipped.length;i++){
    const c=clipped[i];
    shadePixels(bitmap,c.l,c.t,c.r,c.b,false);
   }
   return;
  }
  const ysSet=new Set();
  for(let i=0;i<clipped.length;i++){ysSet.add(clipped[i].t);ysSet.add(clipped[i].b);}
  const ys=Array.from(ysSet).sort((a,b)=>a-b);
  for(let yi=0;yi<ys.length-1;yi++){
   const y0=ys[yi],y1=ys[yi+1];
   const spans=[];
   for(let i=0;i<clipped.length;i++){
    const c=clipped[i];
    if(c.t<=y0&&c.b>=y1)spans.push(c);
   }
   if(!spans.length)continue;
   spans.sort((a,b)=>a.l-b.l||a.r-b.r);
   let curL=spans[0].l,curR=spans[0].r;
   for(let i=1;i<spans.length;i++){
    const s=spans[i];
    if(s.l<=curR){if(s.r>curR)curR=s.r;}
    else{shadePixels(bitmap,curL,y0,curR,y1,false);curL=s.l;curR=s.r;}
   }
   shadePixels(bitmap,curL,y0,curR,y1,false);
  }
 };
 shade.captureUnshaded=(rects,motion)=>{
  if(!motion?.weather){return;}
  if(!motion.beforeClip||!plainByteView(bitmap)||bitmap.length<info.height*info.stride){
   motion.weather(destination,null);
   return;
  }
  const totalBytes=info.height*info.stride;
  let u=store.unshaded;
  if(!u||u.handle!==handle||u.width!==info.width||u.height!==info.height||u.stride!==info.stride||u.topDown!==info.topDown||u.pixels.length!==totalBytes){
   const pixels=u&&u.pixels.length===totalBytes?u.pixels:new Uint8Array(totalBytes);
   u=store.unshaded={handle,width:info.width,height:info.height,stride:info.stride,topDown:info.topDown,pixels,valid:false};
  }
  const coversRoom=rects.some(r=>r.field0<=minX&&r.field4<=minY&&r.field8>=maxX&&r.fieldc>=maxY);
  if(fullRepaint||coversRoom){
   u.pixels.set(bitmap.subarray(0,totalBytes),0);
   u.valid=true;
  }else if(u.valid){
   const dst=u.pixels;
   for(let i=0;i<rects.length;i++){
    const r=rects[i];
    const left=Math.max(-origin.x,r.field0),right=Math.min(info.width-origin.x,r.field8);
    const top=Math.max(-origin.y,r.field4),bottom=Math.min(info.height-origin.y,r.fieldc);
    if(left>=right||top>=bottom)continue;
    const rows=bottom-top,rowBytes=(right-left)*3;
    if(rows>1&&left===-origin.x&&right===info.width-origin.x&&rowBytes===info.stride){
     const firstY=info.topDown?top:bottom-1,startOff=rowStart(firstY);
     dst.set(bitmap.subarray(startOff,startOff+rows*info.stride),startOff);
     continue;
    }
    const step=info.topDown?info.stride:-info.stride;
    let off=rowStart(top)+(left+origin.x)*3;
    for(let row=0;row<rows;row++,off+=step)dst.set(bitmap.subarray(off,off+rowBytes),off);
   }
  }
  if(!u.valid){
   motion.weather(destination,null);
   return;
  }
  motion.weather(destination,{
   handle,info,origin,pixels:u.pixels,
   spec:{mode,night:Boolean(night),light,wind,minX,minY,maxX,maxY},
  });
 };
 return shade;
}
