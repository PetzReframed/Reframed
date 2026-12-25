// Pure-integer CPU reference rasterizer over compiled Ballz display-list
// primitives, matching the GLSL ES 3.00 fragment shader pixel for pixel.
// Used for startup/live verification checks and Canvas2D fallback when WebGL2
// is unavailable or context-lost.

import {SCENE_PRIM_SPAN,SCENE_INSTANCE_STRIDE,createBallzCompileScratch,compileBallzScenePrimitivesInto} from './browser-scene-display-list-compiler.js';

const triangle=n=>{const p=Math.imul((n-1)|0,n);return ((p-(p>>31))|0)>>1;};
const cpuCompileScratch=createBallzCompileScratch();

export function rasterizeCompiledBallzSceneCpu(compiled,dx=0,dy=0){
 if(!compiled)return null;
 const {left,top,width,height,primCount,instances,spans,palette,transparent253,luts,furs}=compiled;
 const pixels=new Uint8Array(width*height*3);
 const mask=new Uint8Array(width*height);
 const furByVariant=new Map();
 for(const fur of furs){
  for(const v of fur.variants)if(v)furByVariant.set(v.id,v.pixels);
 }
 const writePixel=(sx,sy,palIdx)=>{
  const idx=palIdx&255;
  if(transparent253&&idx===253)return;
  if(sx<left||sx>=left+width||sy<top||sy>=top+height)return;
  const p=((sy-top)*width+(sx-left))|0,p3=p*3,c4=idx*4;
  pixels[p3]=palette[c4];
  pixels[p3+1]=palette[c4+1];
  pixels[p3+2]=palette[c4+2];
  mask[p]=1;
 };
 const sampleFur=(furPix,at,selective,shift)=>{
  const raw=furPix[at];
  return (!selective||raw<10)?((raw+shift)&255):raw;
 };

 for(let p=0;p<primCount;p++){
  const b=p*SCENE_INSTANCE_STRIDE;
  const qy=instances[b+1],qh=instances[b+3];
  const typeAndMode=instances[b+4],primType=typeAndMode&255,mode=typeAndMode>>8;
  const colorIdx=instances[b+5],edgeIdx=instances[b+6],rightOrThick=instances[b+7];
  const fuzzOrSpan=instances[b+8],furId=instances[b+9],shiftFlags=instances[b+10],texOrigin=instances[b+11];
  const pHas=instances[b+12],pX0=instances[b+13],pY0=instances[b+14],pPacked=instances[b+15];
  const furStride=instances[b+16];
  const furPix=furId>=0?furByVariant.get(furId):null;
  const shift=(shiftFlags<<16)>>16,selective=(shiftFlags>>>16)&1;

  if(primType===SCENE_PRIM_SPAN){
   const lineMode=((shiftFlags>>>20)&7)-2;
   const baseScreenX=pHas,polyH=pX0;
   for(let r=0;r<qh;r++){
    const sy=(qy+r)|0;
    if(sy<top||sy>=top+height)continue;
    const s0=spans[(fuzzOrSpan+r)*2],s1=spans[(fuzzOrSpan+r)*2+1];
    if(s0>s1)continue;
    const count=(s1-s0+1)|0;
    let first=s0,last=s1;
    if(lineMode===0){
     if(count<=2){
      for(let k=s0;k<=s1;k++)writePixel(baseScreenX+k,sy,edgeIdx);
      continue;
     }
     writePixel(baseScreenX+s0,sy,edgeIdx);
     first=s0+1;last=s1-1;
    }
    if(furPix){
     const texRow=(polyH-1-r)|0,rowBase=(texOrigin+Math.imul(texRow,furStride))|0;
     for(let k=first;k<=last;k++)writePixel(baseScreenX+k,sy,sampleFur(furPix,rowBase+k,selective,shift));
    }else{
     for(let k=first;k<=last;k++)writePixel(baseScreenX+k,sy,colorIdx);
    }
    if(lineMode===0&&count>2)writePixel(baseScreenX+s1,sy,rightOrThick);
   }
   continue;
  }

  // SCENE_PRIM_CIRCLE
  const fuzz=fuzzOrSpan&255,x0=fuzzOrSpan>>8,size=qh;
  const tIdx=triangle(size);
  const hasParent=pHas===1;
  let pSize=0,pFuzz=0,pInset=0,pTIdx=0;
  if(hasParent){
   pSize=pPacked&255;pFuzz=(pPacked>>>8)&7;pInset=(pPacked>>>16)&255;
   pTIdx=triangle(pSize);
  }

  for(let screenRow=0;screenRow<size;screenRow++){
   const sy=(qy+screenRow)|0;
   if(sy<top||sy>=top+height)continue;
   const dibRow=(size-1-screenRow)|0;
   const xOff=luts.offsets[fuzz*8385+tIdx+dibRow];
   const spanW=luts.widths[tIdx+dibRow];
   const spanX0=(x0+xOff)|0;
   let clipStart=0,clipCount=spanW;

   if(hasParent){
    if(sy<pY0+pInset||sy>=pY0+pSize-pInset)continue;
    const pDibRow=(pY0+pSize-1-sy)|0;
    const pXOff=luts.offsets[pFuzz*8385+pTIdx+pDibRow];
    const pSpanX0=(pX0+pXOff)|0;
    const pWidth=(luts.widths[pTIdx+pDibRow]-pInset*2)|0;
    const off=(pSpanX0-spanX0+pInset)|0;
    clipStart=off>0?off:0;
    clipCount=off>0?Math.min((spanW-off)|0,pWidth):Math.min(spanW,(pWidth+off)|0);
    if(clipCount<=0)continue;
    if(furPix){
     const rowSrc=(texOrigin+Math.imul(dibRow,furStride)+xOff)|0;
     for(let k=clipStart;k<clipStart+clipCount;k++){
      writePixel(spanX0+k,sy,sampleFur(furPix,rowSrc+k,selective,shift));
     }
    }else{
     const outlined=size>rightOrThick*2&&mode!==-1;
     const innerRow=dibRow>=rightOrThick&&dibRow<(size-rightOrThick);
     if(!outlined){
      const c=mode===-1?colorIdx:edgeIdx;
      for(let k=clipStart;k<clipStart+clipCount;k++)writePixel(spanX0+k,sy,c);
     }else if(!innerRow){
      for(let k=clipStart;k<clipStart+clipCount;k++)writePixel(spanX0+k,sy,edgeIdx);
     }else{
      const inIdx=triangle(size-rightOrThick*2)+(dibRow-rightOrThick);
      const inW=luts.widths[inIdx],diff=(spanW-inW)|0;
      const cand=(luts.offsets[fuzz*8385+inIdx]-xOff+rightOrThick)|0;
      const lEdge=cand<1?1:cand>diff?diff:cand,rEdge=(diff-lEdge)|0;
      for(let k=clipStart;k<clipStart+clipCount;k++){
       const c=(k<lEdge||k>=spanW-rEdge)?edgeIdx:colorIdx;
       writePixel(spanX0+k,sy,c);
      }
     }
    }
    continue;
   }

   if(spanW<=0&&!(mode===1&&furPix))continue;
   const rowSrc=furPix?(texOrigin+Math.imul(dibRow,furStride)+xOff)|0:0;
   if(mode===-1){
    if(furPix){
     for(let k=0;k<spanW;k++)writePixel(spanX0+k,sy,sampleFur(furPix,rowSrc+k,selective,shift));
    }else{
     for(let k=0;k<spanW;k++)writePixel(spanX0+k,sy,colorIdx);
    }
   }else if(mode===0||mode===-2){
    const isLeft=mode===0;
    if(isLeft)writePixel(spanX0,sy,edgeIdx);
    const cnt=(spanW-1)|0;
    if(furPix){
     const dstOff=isLeft?1:0;
     for(let k=0;k<cnt;k++)writePixel(spanX0+dstOff+k,sy,sampleFur(furPix,rowSrc+k,selective,shift));
     if(!isLeft)writePixel(spanX0+Math.max(cnt,0),sy,edgeIdx);
    }else{
     const dstOff=isLeft?1:0;
     for(let k=0;k<cnt;k++)writePixel(spanX0+dstOff+k,sy,colorIdx);
     if(!isLeft&&spanW>=1)writePixel(spanX0+spanW-1,sy,edgeIdx);
    }
   }else{
    // Thick circle (mode >= 1): thickness = rightOrThick = mode - 1.
    const thick=rightOrThick;
    if(size<=thick*2){
     for(let k=0;k<spanW;k++)writePixel(spanX0+k,sy,edgeIdx);
    }else if(thick<=0){
     writePixel(spanX0,sy,edgeIdx);
     const cnt=Math.max(0,(spanW-2)|0);
     if(furPix){
      for(let k=0;k<cnt;k++)writePixel(spanX0+1+k,sy,sampleFur(furPix,rowSrc+1+k,selective,shift));
      writePixel(spanX0+1+cnt,sy,edgeIdx);
     }else{
      for(let k=0;k<cnt;k++)writePixel(spanX0+1+k,sy,colorIdx);
      if(spanW>=1)writePixel(spanX0+spanW-1,sy,edgeIdx);
     }
    }else if(dibRow<thick||dibRow>=size-thick){
     for(let k=0;k<spanW;k++)writePixel(spanX0+k,sy,edgeIdx);
    }else{
     const inIdx=triangle(size-thick*2)+(dibRow-thick);
     const inW=luts.widths[inIdx],diff=(spanW-inW)|0;
     const cand=(luts.offsets[fuzz*8385+inIdx]-xOff+thick)|0;
     const lEdge=cand<1?1:cand>diff?diff:cand,rEdge=(diff-lEdge)|0;
     for(let k=0;k<lEdge;k++)writePixel(spanX0+k,sy,edgeIdx);
     if(furPix){
      for(let k=0;k<inW;k++)writePixel(spanX0+lEdge+k,sy,sampleFur(furPix,rowSrc+lEdge+k,selective,shift));
     }else{
      for(let k=0;k<inW;k++)writePixel(spanX0+lEdge+k,sy,colorIdx);
     }
     for(let k=0;k<rEdge;k++)writePixel(spanX0+spanW-rEdge+k,sy,edgeIdx);
    }
   }
  }
 }

 return {x:(left+dx)|0,y:(top+dy)|0,left,top,width,height,pixels,mask,t:0};
}

export function evaluateBallzScenePoseCpu(scenePose,t,displayDx=0,displayDy=0){
 const compiled=compileBallzScenePrimitivesInto(scenePose,t,cpuCompileScratch);
 if(!compiled)return null;
 try{
  const out=rasterizeCompiledBallzSceneCpu(compiled,displayDx,displayDy);
  if(out)out.t=t;
  return out;
 }finally{
  compiled.palette=compiled.luts=compiled.furs=null;
 }
}
