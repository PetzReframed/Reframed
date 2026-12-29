import {nativeWasmKernels} from './native-wasm-kernels.js';

const plainByteView=view=>ArrayBuffer.isView(view)&&Object.getPrototypeOf(view)===Uint8Array.prototype&&
 !Object.hasOwn(view,'subarray')&&!Object.hasOwn(view,'set')&&!view.buffer.resizable;

// Evaluate the 32-pixel horizontal grid of airborne sandstorm veil + wind-stretched
// gusts in world coordinates so full-room, split dirty-rect and sub-rect RGBA passes
// produce identical integer opacities at every world grid point.
function fillSandstormVeilGrid(spec,left,top,right,bottom,scratch){
 const rows=bottom-top,baseGrid=left&~31,cols=((((right-1)&~31)+32-baseGrid)>>5)+1,totalGrid=rows*cols;
 if(scratch.grid.length<totalGrid)scratch.grid=new Int32Array(totalGrid);
 if(scratch.colTrig.length<cols*4)scratch.colTrig=new Float64Array(cols*4);
 const grid=scratch.grid,colTrig=scratch.colTrig;
 const scale256=spec.fade*(spec.night?.74:1)*256;
 const wind=-spec.direction*spec.elapsed*18,k1=.072*scale256,k2=.045*scale256;
 for(let c=0;c<cols;c++){
  const gx=baseGrid+(c<<5),a1=(gx+wind)*.0058,a2=(gx+wind*1.45)*.0115,o=c*4;
  colTrig[o]=Math.sin(a1)*k1;colTrig[o+1]=Math.cos(a1)*k1;
  colTrig[o+2]=Math.sin(a2)*k2;colTrig[o+3]=Math.cos(a2)*k2;
 }
 const surge=.92+.08*Math.sin(spec.elapsed/14),waveOffset=k1+k2,invRoomH=1/Math.max(1,spec.roomHeight);
 for(let ry=0;ry<rows;ry++){
  const wy=top+ry;
  let yNorm=(wy-spec.roomTop)*invRoomH;
  if(yNorm<0)yNorm=0;else if(yNorm>1)yNorm=1;
  const sinA=Math.sin(wy*.0085),cosA=Math.cos(wy*.0085);
  const sinB=Math.sin(wy*-.006),cosB=Math.cos(wy*-.006);
  const rowBase=(.52-.27*yNorm)*surge*scale256+waveOffset+.5,rowOff=ry*cols;
  for(let c=0,o=0;c<cols;c++,o+=4){
   grid[rowOff+c]=(rowBase+colTrig[o]*cosA+colTrig[o+1]*sinA+colTrig[o+2]*cosB+colTrig[o+3]*sinB)|0;
  }
 }
 if(scratch.gustNx2.length<cols)scratch.gustNx2=new Float64Array(cols);
 const gustNx2=scratch.gustNx2,gusts=spec.gusts;
 for(let k=0;k<gusts.length;k+=5){
  const gLeft=gusts[k],gTop=gusts[k+1],gLen=gusts[k+2],gHeight=gusts[k+3],gAlpha=gusts[k+4];
  const gy0=Math.max(top,gTop),gy1=Math.min(bottom,gTop+gHeight);
  if(gy0>=gy1)continue;
  const c0=Math.max(0,(Math.max(baseGrid,gLeft-31)-baseGrid)>>5);
  const c1=Math.min(cols-1,(Math.min(baseGrid+((cols-1)<<5),gLeft+gLen+31)-baseGrid)>>5);
  if(c0>c1)continue;
  const invLen=2/gLen,invH=2/gHeight,gA=gAlpha*scale256;
  for(let c=c0;c<=c1;c++){
   const nx=(baseGrid+(c<<5)-gLeft)*invLen-1;
   gustNx2[c]=nx*nx;
  }
  for(let ry=gy0-top,rEnd=gy1-top;ry<rEnd;ry++){
   const ny=(top+ry+.5-gTop)*invH-1,rem=1-ny*ny;
   if(rem<=0)continue;
   const rowOff=ry*cols;
   for(let c=c0;c<=c1;c++){
    const inside=rem-gustNx2[c];
    if(inside<=0)continue;
    grid[rowOff+c]+=(gA*inside*(1.4-.4*inside)+.5)|0;
   }
  }
 }
 for(let i=0;i<totalGrid;i++){
  const v=grid[i];
  if(v<0)grid[i]=0;else if(v>224)grid[i]=224;
 }
 return{grid,baseGrid,cols,totalGrid};
}

const sharedScratch={grid:new Int32Array(0),colTrig:new Float64Array(0),gustNx2:new Float64Array(128),taper:new Int32Array(320)};

function sandstormVeilColor(night){
 return night?[86,116,144]:[94,166,222];
}

function blendParticlesBgr(pixels,pRowStart,pOrigin,left,top,right,bottom,spec,scratch){
 const geom=spec.particleGeom,pAlphas=spec.particleAlpha,count=pAlphas.length;
 for(let idx=0;idx<count;idx++){
  const o=idx*8,b0=geom[o],b4=geom[o+1],len=geom[o+2],pHeight=geom[o+3],slant=geom[o+4];
  const b8=b0+len,bc=b4+pHeight+slant;
  const pLeft=Math.max(b0,left),pRight=Math.min(b8,right);
  if(pLeft>=pRight||bc<=top||b4>=bottom)continue;
  const bCol=geom[o+5],gCol=geom[o+6],rCol=geom[o+7],baseA=pAlphas[idx];
  const spanW=pRight-pLeft,denom=Math.max(1,len*.34);
  if(scratch.taper.length<spanW)scratch.taper=new Int32Array(spanW);
  const alphas=scratch.taper;
  for(let i=0;i<spanW;i++){
   const wx=pLeft+i;
   const taper=len<=4?1:Math.min(1,Math.min(wx-b0+1,b8-wx)/denom);
   alphas[i]=(baseA*taper*256+.5)|0;
  }
  const effLen=Math.max(1,len),feather=pHeight>=3,midRow=(pHeight-1)*.5,invMid=feather?.55/Math.max(1,midRow):0;
  for(let row=0;row<pHeight;row++){
   const rowW256=feather?((1-Math.abs(row-midRow)*invMid)*256+.5)|0:256;
   if(!slant){
    const wy=b4+row;
    if(wy<top||wy>=bottom)continue;
    let offset=pRowStart(wy)+(pLeft+pOrigin.x)*3;
    for(let i=0;i<spanW;i++,offset+=3){
     const a=(alphas[i]*rowW256)>>8;
     if(a<=0)continue;
     const keep=256-a;
     pixels[offset]=(pixels[offset]*keep+bCol*a+128)>>8;
     pixels[offset+1]=(pixels[offset+1]*keep+gCol*a+128)>>8;
     pixels[offset+2]=(pixels[offset+2]*keep+rCol*a+128)>>8;
    }
    continue;
   }
   const steps=slant+1;
   for(let s=0;s<steps;s++){
    const wy=b4+row+s;
    if(wy<top||wy>=bottom)continue;
    const w0=Math.floor(s*effLen/steps),w1=Math.floor((s+1)*effLen/steps);
    const sx0=spec.direction>0?b0+w0:b8-w1,sx1=spec.direction>0?b0+w1:b8-w0;
    const x0=Math.max(pLeft,sx0),x1=Math.min(pRight,sx1);
    if(x0>=x1)continue;
    let offset=pRowStart(wy)+(x0+pOrigin.x)*3;
    for(let i=x0-pLeft,iEnd=x1-pLeft;i<iEnd;i++,offset+=3){
     const a=(alphas[i]*rowW256)>>8;
     if(a<=0)continue;
     const keep=256-a;
     pixels[offset]=(pixels[offset]*keep+bCol*a+128)>>8;
     pixels[offset+1]=(pixels[offset+1]*keep+gCol*a+128)>>8;
     pixels[offset+2]=(pixels[offset+2]*keep+rCol*a+128)>>8;
    }
   }
  }
 }
}

// Shade an RGBA presentation buffer in display coordinates with the exact
// fixed-point sandstorm veil and particle blend of the 24-bit front pass.
export function shadeSandstormRgba(rgba,x,y,width,height,weather,desktop=false){
 if(!weather||width<=0||height<=0)return rgba;
 const {dx=0,dy=0,minX,minY,maxX,maxY}=weather;
 const left=Math.max(minX,x-dx),right=Math.min(maxX,x+width-dx);
 const top=Math.max(minY,y-dy),bottom=Math.min(maxY,y+height-dy);
 if(left>=right||top>=bottom)return rgba;
 const [blue,green,red]=sandstormVeilColor(weather.night);
 const {grid,baseGrid,cols}=fillSandstormVeilGrid(weather,left,top,right,bottom,sharedScratch);
 const rows=bottom-top;
 for(let ry=0;ry<rows;ry++){
  const wy=top+ry,outY=wy+dy-y,rx0=left+dx-x,rowOff=ry*cols;
  let i=(outY*width+rx0)*4;
  for(let wx=left;wx<right;){
   const g=wx&~31,end=Math.min(g+32,right),col=(g-baseGrid)>>5;
   const a=grid[rowOff+col],delta=grid[rowOff+col+1]-a;
   for(;wx<end;wx++,i+=4){
    if(desktop&&rgba[i+3]===0)continue;
    const alpha=a+((delta*(wx-g)+16)>>5),keep=256-alpha;
    rgba[i]=(rgba[i]*keep+red*alpha+128)>>8;
    rgba[i+1]=(rgba[i+1]*keep+green*alpha+128)>>8;
    rgba[i+2]=(rgba[i+2]*keep+blue*alpha+128)>>8;
   }
  }
 }
 const geom=weather.particleGeom,pAlphas=weather.particleAlpha,count=pAlphas.length;
 for(let idx=0;idx<count;idx++){
  const o=idx*8,b0=geom[o],b4=geom[o+1],len=geom[o+2],pHeight=geom[o+3],slant=geom[o+4];
  const b8=b0+len,bc=b4+pHeight+slant;
  const pLeft=Math.max(b0,left),pRight=Math.min(b8,right);
  if(pLeft>=pRight||bc<=top||b4>=bottom)continue;
  const bCol=geom[o+5],gCol=geom[o+6],rCol=geom[o+7],baseA=pAlphas[idx];
  const spanW=pRight-pLeft,denom=Math.max(1,len*.34);
  if(sharedScratch.taper.length<spanW)sharedScratch.taper=new Int32Array(spanW);
  const alphas=sharedScratch.taper;
  for(let k=0;k<spanW;k++){
   const wx=pLeft+k;
   const taper=len<=4?1:Math.min(1,Math.min(wx-b0+1,b8-wx)/denom);
   alphas[k]=(baseA*taper*256+.5)|0;
  }
  const effLen=Math.max(1,len),feather=pHeight>=3,midRow=(pHeight-1)*.5,invMid=feather?.55/Math.max(1,midRow):0;
  for(let row=0;row<pHeight;row++){
   const rowW256=feather?((1-Math.abs(row-midRow)*invMid)*256+.5)|0:256;
   const steps=slant?slant+1:1;
   for(let s=0;s<steps;s++){
    const wy=b4+row+s;
    if(wy<top||wy>=bottom)continue;
    let x0=pLeft,x1=pRight;
    if(slant){
     const w0=Math.floor(s*effLen/steps),w1=Math.floor((s+1)*effLen/steps);
     const sx0=weather.direction>0?b0+w0:b8-w1,sx1=weather.direction>0?b0+w1:b8-w0;
     x0=Math.max(pLeft,sx0);x1=Math.min(pRight,sx1);
     if(x0>=x1)continue;
    }
    let out=((wy+dy-y)*width+(x0+dx-x))*4;
    for(let k=x0-pLeft,kEnd=x1-pLeft;k<kEnd;k++,out+=4){
     if(desktop&&rgba[out+3]===0)continue;
     const a=(alphas[k]*rowW256)>>8;
     if(a<=0)continue;
     const keep=256-a;
     rgba[out]=(rgba[out]*keep+rCol*a+128)>>8;
     rgba[out+1]=(rgba[out+1]*keep+gCol*a+128)>>8;
     rgba[out+2]=(rgba[out+2]*keep+bCol*a+128)>>8;
    }
   }
  }
 }
 return rgba;
}

export function shadeSandstormPixelsBgr(pixels,info,origin,left,top,right,bottom,spec,scratch=sharedScratch){
 const l=Math.max(spec.minX,left),ri=Math.min(spec.maxX,right);
 const t=Math.max(spec.minY,top),b=Math.min(spec.maxY,bottom);
 if(l>=ri||t>=b)return;
 const width=ri-l,rows=b-t,rowBytes=width*3;
 const pRowStart=y=>(info.topDown?y+origin.y:info.height-1-(y+origin.y))*info.stride;
 const [blue,green,red]=sandstormVeilColor(spec.night);
 const {grid,baseGrid,cols,totalGrid}=fillSandstormVeilGrid(spec,l,t,ri,b,scratch);
 const wasm=nativeWasmKernels;
 if(wasm.ready&&wasm.shadeWeatherFogRect&&width*rows>=64&&plainByteView(pixels)){
  const firstOff=pRowStart(t)+(l+origin.x)*3,lastOff=pRowStart(b-1)+(l+origin.x)*3;
  const lowOff=Math.min(firstOff,lastOff),highEnd=Math.max(firstOff,lastOff)+rowBytes,spanBytes=highEnd-lowOff;
  const pixelBytes=rows*rowBytes;
  const contiguous=rowBytes===info.stride&&lowOff>=0&&highEnd<=pixels.length&&spanBytes===pixelBytes;
  const spanInPlace=!contiguous&&lowOff>=0&&highEnd<=pixels.length&&spanBytes<=pixelBytes*4&&spanBytes<=8388608;
  const bufBytes=spanInPlace?spanBytes:pixelBytes,metaAt=(bufBytes+15)&~15,metaWord=metaAt>>2;
  const {u8,i32}=wasm.reserve(metaAt+totalGrid*4+16);
  let relStart=0,pitch=rowBytes;
  if(contiguous||spanInPlace){
   u8.set(pixels.subarray(lowOff,highEnd),0);
   relStart=firstOff-lowOff;
   pitch=info.topDown?info.stride:-info.stride;
  }else{
   for(let rr=0;rr<rows;rr++){
    const src=pRowStart(t+rr)+(l+origin.x)*3;
    u8.set(pixels.subarray(src,src+rowBytes),rr*rowBytes);
   }
  }
  i32.set(grid.subarray(0,totalGrid),metaWord);
  wasm.shadeWeatherFogRect(relStart,0,0,l,ri,rows,pitch,metaAt,cols,blue,green,red);
  if(contiguous||spanInPlace){
   pixels.set(u8.subarray(0,bufBytes),lowOff);
  }else{
   for(let rr=0;rr<rows;rr++){
    const dst=pRowStart(t+rr)+(l+origin.x)*3;
    pixels.set(u8.subarray(rr*rowBytes,(rr+1)*rowBytes),dst);
   }
  }
 }else{
  for(let ry=0;ry<rows;ry++){
   let idx=pRowStart(t+ry)+(l+origin.x)*3;
   const rowOff=ry*cols;
   for(let wx=l;wx<ri;){
    const g=wx&~31,end=Math.min(g+32,ri),col=(g-baseGrid)>>5;
    const a=grid[rowOff+col],delta=grid[rowOff+col+1]-a;
    for(;wx<end;wx++,idx+=3){
     const alpha=a+((delta*(wx-g)+16)>>5),keep=256-alpha;
     pixels[idx]=(pixels[idx]*keep+blue*alpha+128)>>8;
     pixels[idx+1]=(pixels[idx+1]*keep+green*alpha+128)>>8;
     pixels[idx+2]=(pixels[idx+2]*keep+red*alpha+128)>>8;
    }
   }
  }
 }
 blendParticlesBgr(pixels,pRowStart,origin,l,t,ri,b,spec,scratch);
}

// Front-layer sandstorm shader matching rareWeatherShader's disjoint dirty-rect
// and unshaded composition mirror contract.
export function sandstormWeatherShader(surface,destination,spec,cache=null,fullRepaint=false){
 const store=cache??{};
 const handle=surface.bitmapForSurface(destination),info=surface.describeBitmap(handle);
 if(info.bitsPerPixel!==24)throw Error('Sandstorm requires the native 24-bit composition surface.');
 const bitmap=surface.bitmapPixels(handle),origin=surface.bitmapOriginForSurface(destination);
 const {minX,minY,maxX,maxY}=spec;
 const rowStart=y=>(info.topDown?y+origin.y:info.height-1-y-origin.y)*info.stride;
 function shade(rect){
  shadeSandstormPixelsBgr(bitmap,info,origin,rect.field0,rect.field4,rect.field8,rect.fieldc,spec);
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
   if(clipped.length===1)shadeSandstormPixelsBgr(bitmap,info,origin,clipped[0].l,clipped[0].t,clipped[0].r,clipped[0].b,spec);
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
    shadeSandstormPixelsBgr(bitmap,info,origin,c.l,c.t,c.r,c.b,spec);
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
    else{shadeSandstormPixelsBgr(bitmap,info,origin,curL,y0,curR,y1,spec);curL=s.l;curR=s.r;}
   }
   shadeSandstormPixelsBgr(bitmap,info,origin,curL,y0,curR,y1,spec);
  }
 };
 shade.captureUnshaded=(rects,motion)=>{
  if(!motion?.weather)return;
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
  motion.weather(destination,{handle,info,origin,pixels:u.pixels,spec});
 };
 return shade;
}
