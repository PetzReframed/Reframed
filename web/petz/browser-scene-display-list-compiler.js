// Zero-GC Ballz scene primitive compiler for WebGL2 instanced LUT-exact
// rendering and CPU reference rasterization. Preserves exact integer rules of
// Ballz::Draw (459140), Ballz::SortBalls (458310), XDrawPort circle routines
// (467500/4657c0/465a70/466000/466920/467360/4651e0), PaintBall placement
// (474640/4748d0), Iris/Eyelid (459ba0), Connecting lines (45a570/4684a0) and
// Whiskers (458f00/467e50/467bf0).

import {nativeByteDataView} from '../shared/native-runtime-memory.js';
import {rotateNativeAddedOffsetInPlace,rotateHeadPointInPlace,rotateNativeActorPointInPlace} from '../shared/texture-orientation.js';
import {nativeSignedRound} from './color-state.js';
import {normalizePetzAngle} from './motion.js';
import {NativeRandom} from './goal-selection.js';
import {nativeWhiskerChoice} from './native-ballz-whiskers.js';
import {nativeColorTableByte} from './native-palette-spans.js';
import {BALLZ_POSE_SIZES} from './browser-ballz-pose-interpolation.js';

const {MAX_BALLS}=BALLZ_POSE_SIZES;

export const SCENE_PRIM_CIRCLE=0;
export const SCENE_PRIM_SPAN=1;
export const SCENE_INSTANCE_STRIDE=20; // 5 x ivec4 per primitive instance

const HIGHLIGHT_LAYERS=[27,20,19,17,14,12,10];
const DELTA_VECTOR_COUNT=[0xc1,0x20,0,0];
const LITTLE_ENDIAN=new Uint8Array(new Uint32Array([1]).buffer)[0]===1;

const halfDown=n=>((n-(n>>31))|0)>>1;
const triangle=n=>{const p=Math.imul((n-1)|0,n);return ((p-(p>>31))|0)>>1;};
const round87=n=>{
 if(Number.isNaN(n))return -2147483648;
 if(n===0)return 0;
 const t=Math.trunc(n),i=Number.isFinite(t)&&t>=-2147483648&&t<=2147483647?t:-2147483648;
 return n>0?(i+Number(!(n-i<0.5)))|0:(i-Number(!(i-n<0.5)))|0;
};
const roundSort=v=>{
 const t=Math.trunc(v);
 return (t+(v>0&&v-t>=0.5?1:v<0&&t-v>=0.5?-1:0))|0;
};
function wrapAngle128(n){
 n|=0;
 if(n<-128)n=(n+((((127-n)|0)>>>8)<<8))|0;
 if(n>128)n=(n+(-(((n+127)|0)>>>8)<<8))|0;
 return n;
}
function divideHighlight(n,magic,shift){
 const high=Number((BigInt(n|0)*BigInt(magic|0))>>32n),value=high>>shift;
 return (value+(value>>>31))|0;
}

const readI8=(u,o)=>(u[o]<<24)>>24;
const readI16=(u,o)=>((u[o]|(u[o+1]<<8))<<16)>>16;
const readI32=(u,o)=>(u[o]|(u[o+1]<<8)|(u[o+2]<<16)|(u[o+3]<<24))|0;

function mapColorFast(colorMap,c){
 const idx=c===255?244:c===0?245:c===8?7:c===9?248:c;
 if(idx>=0&&idx<256){
  if(idx<colorMap.length)return colorMap[idx];
  return nativeColorTableByte(nativeByteDataView(colorMap),idx);
 }
 if(idx>=-96&&idx<0){
  const at=(idx+96)%12;
  if(at>=4)return DELTA_VECTOR_COUNT[at&3];
 }
 return 0;
}

function shadeColor(c,delta){
 if(c<10||c>=150)return c;
 const band=Math.trunc((c-10)/10);
 const v=(c+delta)|0;
 const lo=band*10+10,hi=lo+9;
 return v<lo?lo:v>hi?hi:v;
}

export function createBallzCompileScratch(){
 const orientBuf=new ArrayBuffer(MAX_BALLS*52);
 return {
  radii:new Int16Array(MAX_BALLS),
  posX:new Int16Array(MAX_BALLS),
  posY:new Int16Array(MAX_BALLS),
  posZ:new Int16Array(MAX_BALLS),
  r0:new Int8Array(MAX_BALLS),
  r1:new Int8Array(MAX_BALLS),
  r2:new Int8Array(MAX_BALLS),
  order:new Int32Array(MAX_BALLS),
  shades:new Int32Array(MAX_BALLS),
  prevDepths:new Int32Array(MAX_BALLS),
  orientU8:new Uint8Array(orientBuf),
  orientI32:new Int32Array(orientBuf),
  paintAngles:new Int32Array(256),
  ballPaintAngleOffsets:new Int32Array(MAX_BALLS),
  drawnFlags:new Uint8Array(MAX_BALLS),
  lineFlags:new Uint8Array(256),
  fuzzCounts:new Int32Array(8),
  lineFuzz:new Array(8).fill(null),
  lineFuzzScratch:Array.from({length:8},(_,f)=>f>0?new Int32Array(128):null),
  scanCapacity:128,
  rngCursor:0,
  fallbackRng:null,
  inv:new Int32Array(MAX_BALLS),
  rowStart:new Int32Array(512),
  rowEnd:new Int32Array(512),
  bresenhamMins:new Int16Array(512),
  bresenhamMaxs:new Int16Array(512),
  eyelidCuts:new Int32Array(128),
  basis:new Int32Array(9),
  defaultBasisBody:new Int32Array(9),
  defaultBasisHead:new Int32Array(9),
  hasDefaultBasisBody:false,
  hasDefaultBasisHead:false,
  xyz:new Int32Array(3),
  eyeUp:new Int32Array(3),
  eyeUpOther:new Int32Array(3),
  eyeAcross:new Int32Array(3),
  eyeAcrossOther:new Int32Array(3),
  instances:new Int32Array(512*SCENE_INSTANCE_STRIDE),
  instanceCount:0,
  spans:new Int16Array(4096),
  spanCount:0,
  furMap:new Map(),
  // Scalar return slots for zero-allocation helpers.
  furVariantId:-1,
  furStride:0,
  furShift:0,
  furSelective:0,
  furOrigin:0,
  segX0:0,
  segY0:0,
  segW:0,
  segH:0,
  segSpanBase:0,
  outLeft:0,
  outTop:0,
  outRight:0,
  outBottom:0,
  outFuzz:0,
  pLeft:0,
  pTop:0,
  pRight:0,
  pBottom:0,
  pFuzz:0,
  pMode:0,
  result:{
   left:0,top:0,width:0,height:0,
   primCount:0,
   instances:null,
   spans:null,
   spanCount:0,
   palette:null,
   transparent253:false,
   luts:null,
   furs:null
  }
 };
}

function ensureInstances(scratch,neededPrims){
 const neededWords=neededPrims*SCENE_INSTANCE_STRIDE;
 if(scratch.instances.length>=neededWords)return scratch.instances;
 let cap=scratch.instances.length;
 while(cap<neededWords)cap*=2;
 const grown=new Int32Array(cap);
 grown.set(scratch.instances.subarray(0,scratch.instanceCount*SCENE_INSTANCE_STRIDE));
 scratch.instances=grown;
 return grown;
}

function ensureSpans(scratch,neededPairs){
 const neededWords=neededPairs*2;
 if(scratch.spans.length>=neededWords)return scratch.spans;
 let cap=scratch.spans.length;
 while(cap<neededWords)cap*=2;
 const grown=new Int16Array(cap);
 grown.set(scratch.spans.subarray(0,scratch.spanCount*2));
 scratch.spans=grown;
 return grown;
}

function pushInstance(scratch,v0,v1,v2,v3,v4,v5,v6,v7,v8,v9,v10,v11,v12,v13,v14,v15,v16,v17,v18,v19){
 const idx=scratch.instanceCount;
 const out=ensureInstances(scratch,idx+1);
 const o=idx*SCENE_INSTANCE_STRIDE;
 out[o]=v0;out[o+1]=v1;out[o+2]=v2;out[o+3]=v3;
 out[o+4]=v4;out[o+5]=v5;out[o+6]=v6;out[o+7]=v7;
 out[o+8]=v8;out[o+9]=v9;out[o+10]=v10;out[o+11]=v11;
 out[o+12]=v12;out[o+13]=v13;out[o+14]=v14;out[o+15]=v15;
 out[o+16]=v16;out[o+17]=v17;out[o+18]=v18;out[o+19]=v19;
 scratch.instanceCount=idx+1;
}

function walkQuadEdge(rowStart,rowEnd,px,py,tx,ty){
 const dx=tx-px,dy=ty-py;
 const edx=(dx<0?-dx:dx)<<1,edy=(dy<0?-dy:dy)<<1;
 const sx=dx>=0?1:-1,sy=dy>=0?1:-1;
 if(px<rowStart[py])rowStart[py]=px;
 if(px>rowEnd[py])rowEnd[py]=px;
 if(py===ty&&edx>2){
  if(tx<rowStart[py])rowStart[py]=tx;
  if(tx>rowEnd[py])rowEnd[py]=tx;
  return;
 }
 if(edx>edy){
  let err=edy-(edx>>1);
  while(px!==tx){
   if(err>=0){py+=sy;err-=edx;}
   px+=sx;err+=edy;
   if(px<rowStart[py])rowStart[py]=px;
   if(px>rowEnd[py])rowEnd[py]=px;
  }
 }else{
  let err=edx-(edy>>1);
  while(py!==ty){
   if(err>=0){px+=sx;err-=edy;}
   py+=sy;err+=edx;
   if(px<rowStart[py])rowStart[py]=px;
   if(px>rowEnd[py])rowEnd[py]=px;
  }
 }
}

function appendBresenhamSpansInto(scratch,x0,y0,x1,y1,surfHeight){
 // Exact integer walk in bottom-up DIB coordinates (x0, y0) -> (x1, y1),
 // emitting contiguous [xMin, xMax] intervals per top-down screenY.
 const dx=(x1-x0)|0,dy=(y1-y0)|0;
 const ax=((dx<0?-dx:dx)<<1)|0,ay=((dy<0?-dy:dy)<<1)|0;
 const sx=dx>=0?1:-1,sy=dy>=0?1:-1;
 const maxY=y0>y1?y0:y1,minY=y0<y1?y0:y1;
 const minScreenY=(surfHeight-1-maxY)|0,maxScreenY=(surfHeight-1-minY)|0;
 const rows=(maxScreenY-minScreenY+1)|0;
 if(rows<=0)return false;
 if(scratch.bresenhamMins.length<rows){
  let cap=scratch.bresenhamMins.length;
  while(cap<rows)cap*=2;
  scratch.bresenhamMins=new Int16Array(cap);
  scratch.bresenhamMaxs=new Int16Array(cap);
 }
 const mins=scratch.bresenhamMins,maxs=scratch.bresenhamMaxs;
 mins.fill(32767,0,rows);
 maxs.fill(-32768,0,rows);
 let x=x0,y=y0;
 if(ax>ay){
  let err=(ay-(ax>>1))|0;
  for(;;){
   const idx=((surfHeight-1-y)-minScreenY)|0;
   if(x<mins[idx])mins[idx]=x;
   if(x>maxs[idx])maxs[idx]=x;
   if(x===x1)break;
   if(err>=0){y=(y+sy)|0;err=(err-ax)|0;}
   x=(x+sx)|0;err=(err+ay)|0;
  }
 }else{
  let err=(ax-(ay>>1))|0;
  for(;;){
   const idx=((surfHeight-1-y)-minScreenY)|0;
   if(x<mins[idx])mins[idx]=x;
   if(x>maxs[idx])maxs[idx]=x;
   if(y===y1)break;
   if(err>=0){x=(x+sx)|0;err=(err-ay)|0;}
   y=(y+sy)|0;err=(err+ax)|0;
  }
 }
 let minX=32767,maxX=-32768;
 for(let r=0;r<rows;r++){
  const lo=mins[r],hi=maxs[r];
  if(lo<minX)minX=lo;
  if(hi>maxX)maxX=hi;
 }
 if(minX>maxX)return false;
 const spanBase=scratch.spanCount;
 const spans=ensureSpans(scratch,spanBase+rows);
 let out=spanBase*2;
 for(let r=0;r<rows;r++){
  spans[out++]=(mins[r]-minX)|0;
  spans[out++]=(maxs[r]-minX)|0;
 }
 scratch.spanCount=spanBase+rows;
 scratch.segX0=minX;
 scratch.segY0=minScreenY;
 scratch.segW=(maxX-minX+1)|0;
 scratch.segH=rows;
 scratch.segSpanBase=spanBase;
 return true;
}

function computeRotatedBasis(dst,xyz,r0,r1,r2,isHead,h0,h1,h2,hasHeadRot,yaw,pitch,roll,tilt,hasActorRot){
 const hasOffset=r0!==0||r1!==0||r2!==0;
 for(let row=0;row<3;row++){
  xyz[0]=row===0?256:0;
  xyz[1]=row===1?256:0;
  xyz[2]=row===2?256:0;
  if(hasOffset)rotateNativeAddedOffsetInPlace(xyz,r0,r1,r2);
  if(isHead&&hasHeadRot)rotateHeadPointInPlace(xyz,h0,h1,h2);
  if(hasActorRot)rotateNativeActorPointInPlace(xyz,yaw,pitch,roll,tilt);
  const o=row*3;
  dst[o]=xyz[0];dst[o+1]=xyz[1];dst[o+2]=xyz[2];
 }
}

function prepareBallOrientation(scratch,index,topology,baseCount,active,h0,h1,h2,hasHeadRot,yaw,pitch,roll,tilt,hasActorRot,tau){
 if(!topology.orientFlags[index])return false;
 const r0=scratch.r0[index],r1=scratch.r1[index],r2=scratch.r2[index];
 const isHead=topology.headFlags[index]!==0&&(index<baseCount||active[index-baseCount]>0);
 let basis;
 if(r0===0&&r1===0&&r2===0){
  if(isHead){
   basis=scratch.defaultBasisHead;
   if(!scratch.hasDefaultBasisHead){
    computeRotatedBasis(basis,scratch.xyz,0,0,0,true,h0,h1,h2,hasHeadRot,yaw,pitch,roll,tilt,hasActorRot);
    scratch.hasDefaultBasisHead=true;
   }
  }else{
   basis=scratch.defaultBasisBody;
   if(!scratch.hasDefaultBasisBody){
    computeRotatedBasis(basis,scratch.xyz,0,0,0,false,h0,h1,h2,hasHeadRot,yaw,pitch,roll,tilt,hasActorRot);
    scratch.hasDefaultBasisBody=true;
   }
  }
 }else{
  basis=scratch.basis;
  computeRotatedBasis(basis,scratch.xyz,r0,r1,r2,isHead,h0,h1,h2,hasHeadRot,yaw,pitch,roll,tilt,hasActorRot);
 }
 const orientI32=scratch.orientI32;
 const base13=index*13;
 // Row 2 of transpose(previous) * current gives (x, y, z) at stack +0x20/+0x24/+0x28.
 const a0=orientI32[base13+6],b0=orientI32[base13+9],c0=orientI32[base13+12];
 const rx=Math.trunc(((Math.imul(a0,basis[0])+Math.imul(b0,basis[3])+Math.imul(c0,basis[6]))|0)/256);
 const ry=Math.trunc(((Math.imul(a0,basis[1])+Math.imul(b0,basis[4])+Math.imul(c0,basis[7]))|0)/256);
 const rz=Math.trunc(((Math.imul(a0,basis[2])+Math.imul(b0,basis[5])+Math.imul(c0,basis[8]))|0)/256);
 const dx=rx===0&&rz===0?0:nativeSignedRound(Math.atan2(rx,rz)*256/tau);
 const dy=ry===0&&rz===0?0:nativeSignedRound(Math.atan2(ry,rz)*256/tau);
 orientI32[base13]=dx;
 orientI32[base13+1]=dy;
 orientI32[base13+2]=(orientI32[base13+2]+dx)|0;
 orientI32[base13+3]=(orientI32[base13+3]+dy)|0;
 orientI32[base13+4]=basis[0];orientI32[base13+5]=basis[1];orientI32[base13+6]=basis[2];
 orientI32[base13+7]=basis[3];orientI32[base13+8]=basis[4];orientI32[base13+9]=basis[5];
 orientI32[base13+10]=basis[6];orientI32[base13+11]=basis[7];orientI32[base13+12]=basis[8];
 return true;
}

// Resolve fur texture variant & UV origin for a circle (4643d0) into scratch scalar slots.
function resolveCircleFur(scratch,furTable,furMap,shellNoFur,furId,color,fuzz,size,angleArr,angleOff){
 if(furId<0||shellNoFur||color<10||color>=150)return false;
 const fur=furTable!==null?furTable[furId]:furMap.get(furId);
 if(!fur)return false;
 const slot=(color-10)%10;
 const bandVal=fur.collapseFlag?Math.trunc((color-10)/10):0;
 let shift=Math.imul((bandVal+1)|0,10);
 if(fur.ownBand<0)shift=(shift-10)|0;
 const selective=fur.ownBand>=0?1:0;
 const variant=fur.variants[slot]??fur.variants[10];
 if(!variant)return false;
 const extent=(fuzz+size)|0;
 let x=halfDown((fur.width-extent)|0),y=halfDown((fur.height-extent)|0);
 if(angleArr!==null){
  const ax=angleArr[angleOff],ay=angleArr[angleOff+1];
  if(ax!==0||ay!==0){
   const cx=x,cy=y;
   const dx=Math.trunc(Math.imul(ax,extent)/128),dy=Math.trunc(Math.imul(ay,extent)/128);
   x=(x+dx)|0;y=(y+dy)|0;
   if(x<0&&fur.periodX>0){do{x=(x+fur.periodX)|0;}while(x<0);}
   while(((x+extent)|0)>fur.width&&fur.periodX>0)x=(x-fur.periodX)|0;
   if(y<0&&fur.periodY>0){do{y=(y+fur.periodY)|0;}while(y<0);}
   while(((y+extent)|0)>fur.periodY&&((y+extent)|0)>fur.height&&fur.periodY>0)y=(y-fur.periodY)|0;
   while(((y+extent)|0)>fur.height&&fur.periodY>0)y=(y-fur.periodY)|0;
   if(x!==((cx+dx)|0)||y!==((cy+dy)|0)){
    angleArr[angleOff]=Math.trunc((((x-cx)|0)<<7)/extent)|0;
    angleArr[angleOff+1]=Math.trunc((((y-cy)|0)<<7)/extent)|0;
   }
  }
 }
 if(x<0||y<0||x+extent>fur.width||y+extent>fur.height)return false;
 scratch.furVariantId=variant.id;
 scratch.furStride=fur.stride;
 scratch.furShift=shift;
 scratch.furSelective=selective;
 scratch.furOrigin=(Math.imul(fur.stride,y)+x)|0;
 return true;
}

function emitCircle(scratch,luts,colorMap,furTable,furMap,shellNoFur,rotTau,ox,oy,surfW,surfH,left,top,right,bottom,fuzz,color,edge,mode,furId,angleArr,angleOff,hasParent,rotHeight,rotation){
 const width=(right-left)|0;
 if(width<=1)return false;
 fuzz=fuzz|0;
 if(fuzz<0)fuzz=0;
 else if(fuzz>7)fuzz=7;
 if(((width+fuzz-1)|0)>127){
  const extent=(128-fuzz)|0;
  const dx=(halfDown((right+left)|0)-halfDown(extent))|0;
  const dy=(halfDown((bottom+top)|0)-halfDown(extent))|0;
  left=dx;right=(extent+dx)|0;top=dy;bottom=(extent+dy)|0;
 }
 scratch.outLeft=left;scratch.outTop=top;scratch.outRight=right;scratch.outBottom=bottom;scratch.outFuzz=fuzz;
 if(!hasParent){
  if(left<(-ox|0)||right>((surfW-ox)|0))return false;
  if(top<(-oy|0)||bottom>((surfH-oy)|0))return false;
 }
 const size=((right-left)-1)|0;
 if(size<=0)return false;

 if(!hasParent&&mode===-3){
  // Highlight circle (467360): expands to 8 concentric untextured filled circles.
  const outerLeft=left,outerTop=top,outerRight=right,outerBottom=bottom,outerFuzz=fuzz;
  let l=left,t0=top,r=right,b0=bottom;
  emitCircle(scratch,luts,colorMap,furTable,furMap,shellNoFur,rotTau,ox,oy,surfW,surfH,l,t0,r,b0,0,244,244,-1,-1,null,0,false,0,0);
  let amt=divideHighlight((r-l)|0,0x99999999,2);l=(l+amt)|0;t0=(t0+amt)|0;r=(r+amt)|0;b0=(b0+amt)|0;
  amt=divideHighlight((r-l)|0,0x99999999,1);l=(l-amt)|0;t0=(t0-amt)|0;r=(r+amt)|0;b0=(b0+amt)|0;
  for(let idx=0;idx<7;idx++){
   amt=divideHighlight((r-l)|0,0xd5555555,1);l=(l+amt)|0;t0=(t0+amt)|0;r=(r+amt)|0;b0=(b0+amt)|0;
   amt=divideHighlight((r-l)|0,0xd5555555,0);l=(l-amt)|0;t0=(t0-amt)|0;r=(r+amt)|0;b0=(b0+amt)|0;
   if(((b0-t0)|0)>1){
    const c=HIGHLIGHT_LAYERS[idx];
    emitCircle(scratch,luts,colorMap,furTable,furMap,shellNoFur,rotTau,ox,oy,surfW,surfH,l,t0,r,b0,0,c,c,-1,-1,null,0,false,0,0);
    l=scratch.outLeft;t0=scratch.outTop;r=scratch.outRight;b0=scratch.outBottom;
   }
  }
  scratch.outLeft=outerLeft;scratch.outTop=outerTop;scratch.outRight=outerRight;scratch.outBottom=outerBottom;scratch.outFuzz=outerFuzz;
  return true;
 }

 const colorIdx=mapColorFast(colorMap,color);
 const edgeIdx=hasParent?(edge<0?colorIdx:mapColorFast(colorMap,edge)):mapColorFast(colorMap,edge);
 const x0=(left+ox)|0,y0=(top+oy)|0;

 if(hasParent){
  const pLeft0=scratch.pLeft,pTop0=scratch.pTop,pRight0=scratch.pRight,pBottom0=scratch.pBottom,pFuzz=scratch.pFuzz,pMode=scratch.pMode;
  const pSize=((pRight0-pLeft0)-1)|0;
  const inset=(pMode-1)>0?(pMode-1)|0:0;
  const pLeft=(pLeft0+inset)|0,pTop=(pTop0+inset)|0;
  const pRight=(pRight0-inset)|0,pBottom=(pBottom0-inset)|0;
  const skip=pTop>top?(pTop-top)|0:0;
  const trim=bottom>pBottom?(bottom-pBottom)|0:0;
  const end=(size-trim)|0;
  if(end<=skip||left>=pRight||top>=pBottom||right<=pLeft||bottom<=pTop)return false;
  const hasFur=resolveCircleFur(scratch,furTable,furMap,shellNoFur,furId,color,fuzz,size,angleArr,angleOff);
  const thickness=(mode-1)|0;
  // Bounding quad width expands by fuzz margin so fuzz-shifted rows never clip prematurely.
  const quadX=(x0-8)|0,quadW=(size+18)|0;
  pushInstance(scratch,
   quadX,y0,quadW,size,
   SCENE_PRIM_CIRCLE|(mode<<8),colorIdx,edgeIdx,thickness,
   fuzz|(x0<<8),hasFur?scratch.furVariantId:-1,hasFur?(scratch.furShift|(scratch.furSelective<<16)):0,hasFur?scratch.furOrigin:0,
   1,(pLeft0+ox)|0,(pTop0+oy)|0,(pSize&255)|((pFuzz&7)<<8)|((inset&255)<<16),
   hasFur?scratch.furStride:0,0,0,0
  );
  return true;
 }

 if(mode===-4){
  // Rotated circle / eyelid (4651e0): precompute exact per-row horizontal cut interval in spans.
  const height=(rotHeight-1)|0;
  if(height<1)return false;
  const rot=wrapAngle128((128-rotation)|0),mag=rot<0?-rot:rot;
  const tIdx=triangle(size);
  const spanBase=scratch.spanCount;
  const spans=ensureSpans(scratch,spanBase+size);
  let out=spanBase*2;
  let anyRow=false;
  const offsets=luts.offsets,widths=luts.widths,fuzzBase=fuzz*8385+tIdx;
  if(mag<3||height>=size){
   const lim=height<size?height:size;
   for(let screenRow=0;screenRow<size;screenRow++){
    const dibRow=(size-1-screenRow)|0;
    if(dibRow<lim){
     const sx=offsets[fuzzBase+dibRow],sw=widths[tIdx+dibRow];
     if(sw>0){spans[out++]=sx;spans[out++]=(sx+sw-1)|0;anyRow=true;}
     else{spans[out++]=1;spans[out++]=0;}
    }else{spans[out++]=1;spans[out++]=0;}
   }
  }else if(mag>125){
   const startRow=size>height?(size-height)|0:0;
   for(let screenRow=0;screenRow<size;screenRow++){
    const dibRow=(size-1-screenRow)|0;
    if(dibRow>=startRow){
     const sx=offsets[fuzzBase+dibRow],sw=widths[tIdx+dibRow];
     if(sw>0){spans[out++]=sx;spans[out++]=(sx+sw-1)|0;anyRow=true;}
     else{spans[out++]=1;spans[out++]=0;}
    }else{spans[out++]=1;spans[out++]=0;}
   }
  }else{
   const radians=wrapAngle128((rot+64)|0)*rotTau*0.00390625;
   const slope=-Math.tan(radians),center=size*0.5,dist=center-height;
   let inter=center-Math.cos(radians)*dist+(Math.sin(radians)*dist-center)*slope;
   const cuts=scratch.eyelidCuts;
   for(let dibRow=0;dibRow<size;dibRow++){
    cuts[dibRow]=inter<0?-Math.floor(-inter+0.5):Math.floor(inter+0.5);
    inter+=slope;
   }
   for(let screenRow=0;screenRow<size;screenRow++){
    const dibRow=(size-1-screenRow)|0,cut=cuts[dibRow];
    const sx=offsets[fuzzBase+dibRow],sw=widths[tIdx+dibRow];
    let s0=1,s1=0;
    if(rot>0&&rot<=128){
     if(cut<=size){
      if(cut<0){s0=sx;s1=(sx+sw-1)|0;}
      else if(cut>sx){const cnt=(sw-(cut-sx))|0;if(cnt>0){s0=cut;s1=(cut+cnt-1)|0;}}
      else{s0=sx;s1=(sx+sw-1)|0;}
     }
    }else if(cut>=0){
     if(cut>size){s0=sx;s1=(sx+sw-1)|0;}
     else{const cnt=sw<((cut-sx)|0)?sw:((cut-sx)|0);if(cnt>0){s0=sx;s1=(sx+cnt-1)|0;}}
    }
    if(s0<=s1)anyRow=true;
    spans[out++]=s0;spans[out++]=s1;
   }
  }
  if(anyRow){
   scratch.spanCount=spanBase+size;
   const quadX=(x0-8)|0,quadW=(size+18)|0;
   pushInstance(scratch,
    quadX,y0,quadW,size,
    SCENE_PRIM_SPAN,colorIdx,colorIdx,colorIdx,
    spanBase,-1,((-1+2)<<20),0,
    x0,0,0,0,
    0,0,0,0
   );
  }
  return true;
 }

 const thickness=(mode-1)|0;
 const solidThick=mode>=1&&size<=(thickness*2);
 const hasFur=!solidThick&&resolveCircleFur(scratch,furTable,furMap,shellNoFur,furId,color,fuzz,size,angleArr,angleOff);
 const quadX=(x0-8)|0,quadW=(size+19)|0;
 pushInstance(scratch,
  quadX,y0,quadW,size,
  SCENE_PRIM_CIRCLE|(mode<<8),colorIdx,edgeIdx,thickness,
  fuzz|(x0<<8),hasFur?scratch.furVariantId:-1,hasFur?(scratch.furShift|(scratch.furSelective<<16)):0,hasFur?scratch.furOrigin:0,
  0,0,0,0,
  hasFur?scratch.furStride:0,0,0,0
 );
 return true;
}

function rotateEyeBasis(vec,bi,scratch,topology,baseCount,active,h0,h1,h2,yaw,pitch,roll,tilt){
 rotateNativeAddedOffsetInPlace(vec,scratch.r0[bi],scratch.r1[bi],scratch.r2[bi]);
 if(topology.headFlags[bi]&&(bi<baseCount||active[bi-baseCount]>0)){
  rotateHeadPointInPlace(vec,h0,h1,h2);
 }
 rotateNativeActorPointInPlace(vec,yaw,pitch,roll,tilt);
}

function emitConnectingLines(scratch,ballIndex,topology,baseCount,active,offsetX,offsetY,ox,oy,surfW,surfH,shellNoFur,ballFurIds,furTable,furMap,lineColorFlags,colorMap,bDraws){
 const lStart=topology.ballLineStarts[ballIndex],lCount=topology.ballLineCounts[ballIndex];
 const ballLineIds=topology.ballLineIds,lines=topology.lines;
 const omitted=topology.omitted,colors=topology.colors;
 const lineFlags=scratch.lineFlags,drawnFlags=scratch.drawnFlags;
 const radii=scratch.radii,posX=scratch.posX,posY=scratch.posY,shades=scratch.shades;
 const fuzzCounts=scratch.fuzzCounts,lineFuzz=scratch.lineFuzz,lineFuzzScratch=scratch.lineFuzzScratch;
 const surfSpanW=(surfW-ox)|0,clampT=(-oy)|0,clampB=(surfH-oy-1)|0;
 for(let k=0;k<lCount;k++){
  const id=ballLineIds[lStart+k];
  if(lineFlags[id])continue;
  const L=lines[id];
  if(!L)continue;
  if(L.groundedOnly&&(!drawnFlags[L.first]||!drawnFlags[L.second]))continue;
  lineFlags[id]=1;
  const first=L.first,second=L.second;
  if((first>=baseCount&&active[first-baseCount]<=0)||(second>=baseCount&&active[second-baseCount]<=0))continue;
  const r1=radii[first],r2=radii[second];
  if(omitted[first]||omitted[second]||r1<=0||r2<=0)continue;
  const x1=(offsetX+posX[first]-1)|0,y1=(offsetY+posY[first]-1)|0;
  const x2=(offsetX+posX[second]-1)|0,y2=(offsetY+posY[second]-1)|0;
  if(x1===x2&&y1===y2)continue;
  const d1=r1*2-1<127?r1*2-1:127,d2=r2*2-1<127?r2*2-1:127;
  const w1=Math.trunc(Math.imul(L.pct1,d1)/100),w2=Math.trunc(Math.imul(L.pct2,d2)/100);
  if(w1<1&&w2<1)continue;
  const pw1=w1>1?w1:1,pw2=w2>1?w2:1;
  let lineColor=L.color;
  const avgShade=Math.trunc(((shades[second]+shades[first])|0)/2);
  let furId=-1;
  if(lineColor>=0&&!lineColorFlags[first]&&!lineColorFlags[second]){
   lineColor=shadeColor(lineColor,avgShade);
  }else{
   const sel=lineColor===-1?first:second;
   lineColor=shadeColor(colors[sel],avgShade);
   if(!shellNoFur&&lineColor>=10&&lineColor<150)furId=ballFurIds[sel];
  }
  let fuzz=L.fuzz|0;
  if(fuzz<0)fuzz=0;else if(fuzz>7)fuzz=7;
  const dx=(x1-x2)|0,dy=(y2-y1)|0,len=2*Math.sqrt((Math.imul(dx,dx)+Math.imul(dy,dy))|0);
  const ax=nativeSignedRound(Math.imul((pw1-1)|0,dx)/len),ay=nativeSignedRound(Math.imul((pw1-1)|0,dy)/len);
  const bx=nativeSignedRound(Math.imul((pw2-1)|0,dx)/len),by=nativeSignedRound(Math.imul((pw2-1)|0,dy)/len);
  const halfFuzz=fuzz>>1;
  const clampL=(halfFuzz-ox)|0,clampR=(halfFuzz-fuzz+surfSpanW-1)|0;
  let cx0=(x1-ay)|0,cx1=(x1+ay)|0,cx2=(x2+by)|0,cx3=(x2-by)|0;
  let cy0=(y1-ax)|0,cy1=(y1+ax)|0,cy2=(y2+bx)|0,cy3=(y2-bx)|0;
  if(cx0<clampL)cx0=clampL;else if(cx0>clampR)cx0=clampR;
  if(cx1<clampL)cx1=clampL;else if(cx1>clampR)cx1=clampR;
  if(cx2<clampL)cx2=clampL;else if(cx2>clampR)cx2=clampR;
  if(cx3<clampL)cx3=clampL;else if(cx3>clampR)cx3=clampR;
  if(cy0<clampT)cy0=clampT;else if(cy0>clampB)cy0=clampB;
  if(cy1<clampT)cy1=clampT;else if(cy1>clampB)cy1=clampB;
  if(cy2<clampT)cy2=clampT;else if(cy2>clampB)cy2=clampB;
  if(cy3<clampT)cy3=clampT;else if(cy3>clampB)cy3=clampB;

  let minX=cx0,maxX=cx0,minY=cy0,maxY=cy0;
  if(cx1<minX)minX=cx1;else if(cx1>maxX)maxX=cx1;
  if(cx2<minX)minX=cx2;else if(cx2>maxX)maxX=cx2;
  if(cx3<minX)minX=cx3;else if(cx3>maxX)maxX=cx3;
  if(cy1<minY)minY=cy1;else if(cy1>maxY)maxY=cy1;
  if(cy2<minY)minY=cy2;else if(cy2>maxY)maxY=cy2;
  if(cy3<minY)minY=cy3;else if(cy3>maxY)maxY=cy3;
  if(maxX-minX<=0&&maxY-minY<=0)continue;

  const polyX0=(minX-halfFuzz)|0,polyY0=minY;
  const polyW=(maxX-minX+fuzz+1)|0,polyH=(maxY-minY+1)|0;
  cx0=(cx0-polyX0)|0;cx1=(cx1-polyX0)|0;cx2=(cx2-polyX0)|0;cx3=(cx3-polyX0)|0;
  cy0=(cy0-polyY0)|0;cy1=(cy1-polyY0)|0;cy2=(cy2-polyY0)|0;cy3=(cy3-polyY0)|0;

  let furShift=0,furSelective=0,furOrigin=0,furVariantId=-1,furStride=0;
  if(furId>=0){
   const fur=furTable!==null?furTable[furId]:furMap.get(furId);
   if(!fur||polyW>fur.width||polyH>fur.height)continue;
   const slot=(lineColor-10)%10;
   const variant=fur.variants[slot]??fur.variants[10];
   if(!variant)continue;
   const bandVal=fur.collapseFlag?Math.trunc((lineColor-10)/10):0;
   furShift=Math.imul((bandVal+1)|0,10);
   if(fur.ownBand<0)furShift=(furShift-10)|0;
   furSelective=fur.ownBand>=0?1:0;
   const tx=Math.trunc((fur.width-polyW)/2),ty=Math.trunc((fur.height-polyH)/2);
   furOrigin=(Math.imul(fur.stride,ty)+tx)|0;
   furVariantId=variant.id;
   furStride=fur.stride;
  }

  if(scratch.scanCapacity<polyH)scratch.scanCapacity=Math.max(polyH,scratch.scanCapacity*2);
  if(scratch.rowStart.length<polyH){
   let cap=scratch.rowStart.length;
   while(cap<polyH)cap*=2;
   scratch.rowStart=new Int32Array(cap);
   scratch.rowEnd=new Int32Array(cap);
  }
  const rowStart=scratch.rowStart,rowEnd=scratch.rowEnd;
  rowStart.fill(32767,0,polyH);
  rowEnd.fill(-32768,0,polyH);
  walkQuadEdge(rowStart,rowEnd,cx3,cy3,cx2,cy2);
  walkQuadEdge(rowStart,rowEnd,cx2,cy2,cx1,cy1);
  walkQuadEdge(rowStart,rowEnd,cx1,cy1,cx0,cy0);
  walkQuadEdge(rowStart,rowEnd,cx0,cy0,cx3,cy3);

  if(fuzz>0){
   const oldCnt=fuzzCounts[fuzz];
   if(oldCnt<polyH){
    const wanted=scratch.scanCapacity,prev=lineFuzz[fuzz];
    const copyLen=prev?Math.min(oldCnt,prev.length):0;
    let buf=lineFuzzScratch[fuzz];
    if(!buf||buf.length<wanted){
     let cap=buf?buf.length:128;
     while(cap<wanted)cap*=2;
     buf=new Int32Array(cap);
     if(copyLen>0)buf.set(prev.subarray(0,copyLen));
     lineFuzzScratch[fuzz]=buf;
    }else{
     if(prev!==buf&&copyLen>0){for(let j=0;j<copyLen;j++)buf[j]=prev[j];}
     if(copyLen<oldCnt)buf.fill(0,copyLen,oldCnt);
    }
    for(let j=oldCnt;j<wanted;j++){
     const sample=scratch.rngCursor<bDraws.length?bDraws[scratch.rngCursor++]:(scratch.fallbackRng??=new NativeRandom(0x5eed1234)).next();
     buf[j]=(sample>>2)%(fuzz+1)-halfFuzz;
    }
    lineFuzz[fuzz]=buf;
    fuzzCounts[fuzz]=wanted;
   }
   const fArr=lineFuzz[fuzz];
   for(let y=polyH-1;y>=0;y--){
    const sh=fArr[y]|0;
    rowStart[y]=(rowStart[y]+sh)|0;
    rowEnd[y]=(rowEnd[y]+sh)|0;
   }
  }

  const fillIdx=mapColorFast(colorMap,lineColor);
  const leftIdx=L.leftColor<0?fillIdx:mapColorFast(colorMap,L.leftColor);
  const rightIdx=L.rightColor<0?fillIdx:mapColorFast(colorMap,L.rightColor);
  const mode=L.mode;
  if(mode===-1||mode===0||mode===1){
   const spanBase=scratch.spanCount;
   const spans=ensureSpans(scratch,spanBase+polyH);
   let out=spanBase*2;
   let minSpan=32767,maxSpan=-32768;
   for(let r=0;r<polyH;r++){
    const rs=rowStart[r],re=rowEnd[r];
    spans[out++]=rs;spans[out++]=re;
    if(rs<=re){
     if(rs<minSpan)minSpan=rs;
     if(re>maxSpan)maxSpan=re;
    }
   }
   if(minSpan<=maxSpan){
    scratch.spanCount=spanBase+polyH;
    const baseScreenX=(polyX0+ox)|0,baseScreenY=(polyY0+oy)|0;
    const qx=(baseScreenX+minSpan)|0,qw=(maxSpan-minSpan+1)|0;
    pushInstance(scratch,
     qx,baseScreenY,qw,polyH,
     SCENE_PRIM_SPAN,fillIdx,leftIdx,rightIdx,
     spanBase,furVariantId,(furShift&0xffff)|(furSelective<<16)|(((mode+2)&7)<<20),furOrigin,
     baseScreenX,polyH,0,0,
     furStride,0,0,0
    );
   }
  }
  if(mode===1){
   const oxPoly=(ox+polyX0)|0,oyPoly=(oy+polyY0)|0;
   if(appendBresenhamSpansInto(scratch,(cx0+oxPoly)|0,(surfH-((cy0+oyPoly)|0)-1)|0,(cx3+oxPoly)|0,(surfH-((cy3+oyPoly)|0)-1)|0,surfH)){
    pushInstance(scratch,
     scratch.segX0,scratch.segY0,scratch.segW,scratch.segH,
     SCENE_PRIM_SPAN,leftIdx,leftIdx,leftIdx,
     scratch.segSpanBase,-1,((-1+2)<<20),0,
     scratch.segX0,0,0,0,
     0,0,0,0
    );
   }
   if(appendBresenhamSpansInto(scratch,(cx1+oxPoly)|0,(surfH-((cy1+oyPoly)|0)-1)|0,(cx2+oxPoly)|0,(surfH-((cy2+oyPoly)|0)-1)|0,surfH)){
    pushInstance(scratch,
     scratch.segX0,scratch.segY0,scratch.segW,scratch.segH,
     SCENE_PRIM_SPAN,rightIdx,rightIdx,rightIdx,
     scratch.segSpanBase,-1,((-1+2)<<20),0,
     scratch.segX0,0,0,0,
     0,0,0,0
    );
   }
  }
 }
}

export function compileBallzScenePrimitivesInto(scenePose,t,scratch){
 if(!scenePose)return null;
 const {luts,topology,furs,ballFurIds,paintFurIds,before,palette,colorMap,surface,a,b}=scenePose;
 const {ox,oy,width:surfW,height:surfH}=surface;
 const count=topology.count,baseCount=topology.baseCount;

 // 1. Direct typed-array pose interpolation & unpacking at t.
 const useLerp=t<1;
 const srcA=useLerp?a:b;
 const tt=useLerp?t:1;
 const aBounds=srcA.bounds,bBounds=b.bounds;
 const bounds0=useLerp?Math.round(aBounds.field0+(bBounds.field0-aBounds.field0)*tt):Math.round(bBounds.field0);
 const bounds4=useLerp?Math.round(aBounds.field4+(bBounds.field4-aBounds.field4)*tt):Math.round(bBounds.field4);
 const bounds8=useLerp?Math.round(aBounds.field8+(bBounds.field8-aBounds.field8)*tt):Math.round(bBounds.field8);
 const boundsc=useLerp?Math.round(aBounds.fieldc+(bBounds.fieldc-aBounds.fieldc)*tt):Math.round(bBounds.fieldc);
 if(bounds0>=bounds8||bounds4>=boundsc)return null;

 const aFrame=srcA.frame,bFrame=b.frame;
 let originX,originY;
 if(useLerp){
  const ax=readI16(aFrame,0),bx=readI16(bFrame,0);
  const ay=readI16(aFrame,2),by=readI16(bFrame,2);
  originX=((ax===bx?bx:Math.round(ax+(bx-ax)*tt))<<16)>>16;
  originY=((ay===by?by:Math.round(ay+(by-ay)*tt))<<16)>>16;
 }else{
  originX=readI16(bFrame,0);
  originY=readI16(bFrame,2);
 }
 const offsetX=(bounds0-originX)|0;
 const offsetY=(bounds4-originY)|0;
 const denominator=readI32(bFrame,0x12c);

 const aPts=srcA.points,bPts=b.points;
 const bCount=b.count;
 const interpCount=count<bCount?count:bCount;
 const radii=scratch.radii,posX=scratch.posX,posY=scratch.posY,posZ=scratch.posZ;
 const r0Arr=scratch.r0,r1Arr=scratch.r1,r2Arr=scratch.r2;
 if(useLerp){
  for(let i=0;i<interpCount;i++){
   const ro=0x144+(i<<1);
   const ar=readI16(aFrame,ro),br=readI16(bFrame,ro);
   radii[i]=ar===br?br:Math.round(ar+(br-ar)*tt);
   const po=i*10;
   const ax=readI16(aPts,po),bx=readI16(bPts,po);
   posX[i]=ax===bx?bx:Math.round(ax+(bx-ax)*tt);
   const ay=readI16(aPts,po+2),by=readI16(bPts,po+2);
   posY[i]=ay===by?by:Math.round(ay+(by-ay)*tt);
   const az=readI16(aPts,po+4),bz=readI16(bPts,po+4);
   posZ[i]=az===bz?bz:Math.round(az+(bz-az)*tt);
   r0Arr[i]=readI8(bPts,po+6);
   r1Arr[i]=readI8(bPts,po+7);
   r2Arr[i]=readI8(bPts,po+8);
  }
 }else{
  for(let i=0;i<interpCount;i++){
   const ro=0x144+(i<<1);
   radii[i]=readI16(bFrame,ro);
   const po=i*10;
   posX[i]=readI16(bPts,po);
   posY[i]=readI16(bPts,po+2);
   posZ[i]=readI16(bPts,po+4);
   r0Arr[i]=readI8(bPts,po+6);
   r1Arr[i]=readI8(bPts,po+7);
   r2Arr[i]=readI8(bPts,po+8);
  }
 }
 for(let i=interpCount;i<count;i++){
  radii[i]=readI16(bFrame,0x144+(i<<1));
  const po=i*10;
  if(po+9<bPts.length){
   posX[i]=readI16(bPts,po);
   posY[i]=readI16(bPts,po+2);
   posZ[i]=readI16(bPts,po+4);
   r0Arr[i]=readI8(bPts,po+6);
   r1Arr[i]=readI8(bPts,po+7);
   r2Arr[i]=readI8(bPts,po+8);
  }else{
   posX[i]=0;posY[i]=0;posZ[i]=0;
   r0Arr[i]=0;r1Arr[i]=0;r2Arr[i]=0;
  }
 }

 // Read pet-constant BallState fields once per pet.
 const bState=b.state;
 const tickField=readI32(bState,4);
 const yaw=readI32(bState,0x40),roll=readI32(bState,0x44),pitch=readI32(bState,0x48),tilt=readI32(bState,0x4c);
 const h0=readI32(bState,0x54),h1=readI32(bState,0x58),h2=readI32(bState,0x5c);
 const rightEyeSlant=readI32(bState,0x60),leftEyeSlant=readI32(bState,0x64);
 const leftEyeClosure=readI32(bState,0x70),rightEyeClosure=readI32(bState,0x74);
 const eyeExpand=readI32(bState,0x78);
 const pupilOffX=readI32(bState,0x80),pupilOffY=readI32(bState,0x84),pupilMode=readI32(bState,0x88);
 const hasHeadRot=h0!==0||h1!==0||h2!==0;
 const hasActorRot=yaw!==0||pitch!==0||roll!==0||tilt!==0;

 // Resolve pre-built fur lookup table (zero allocation when provided by capture/receiver).
 let furTable=null,furMap=null;
 const providedFur=scenePose.furById;
 if(Array.isArray(providedFur))furTable=providedFur;
 else if(providedFur instanceof Map)furMap=providedFur;
 else{
  furMap=scratch.furMap;
  furMap.clear();
  for(let i=0;i<furs.length;i++)furMap.set(furs[i].id,furs[i]);
 }

 // Reset reusable working buffers from pre-draw snapshot.
 const order=scratch.order,shades=scratch.shades,prevDepths=scratch.prevDepths;
 order.set(before.orderBefore);
 shades.set(before.shadesBefore);
 prevDepths.set(before.prevDepthsBefore);

 const orientI32=scratch.orientI32;
 if(LITTLE_ENDIAN){
  scratch.orientU8.set(before.orientationsBefore);
 }else{
  const ob=before.orientationsBefore,words=count*13;
  for(let i=0;i<words;i++)orientI32[i]=readI32(ob,i*4);
 }

 const paBefore=before.paintAnglesBefore;
 const paLen=paBefore?paBefore.length:0;
 if(paLen>0){
  if(scratch.paintAngles.length<paLen)scratch.paintAngles=new Int32Array(Math.max(paLen,scratch.paintAngles.length*2));
  scratch.paintAngles.set(paBefore);
 }
 const paintAngles=scratch.paintAngles;
 const active=before.activeAddballs;
 const drawnFlags=scratch.drawnFlags;
 drawnFlags.fill(0,0,count);

 const lineCount=topology.lines?topology.lines.length:0;
 if(scratch.lineFlags.length<lineCount)scratch.lineFlags=new Uint8Array(Math.max(lineCount,scratch.lineFlags.length*2));
 const lineFlags=scratch.lineFlags;
 lineFlags.fill(0,0,lineCount);

 scratch.instanceCount=0;
 scratch.spanCount=0;
 scratch.hasDefaultBasisBody=false;
 scratch.hasDefaultBasisHead=false;

 // Copy-on-write lineFuzz buckets: read directly unless mid-phase growth mutates a bucket.
 const fuzzCounts=scratch.fuzzCounts;
 if(before.fuzzCountsBefore)fuzzCounts.set(before.fuzzCountsBefore);
 else fuzzCounts.fill(0);
 const srcLineFuzz=scenePose.lineFuzz;
 const lineFuzz=scratch.lineFuzz;
 let scanCapacity=128;
 for(let f=0;f<8;f++){
  const arr=srcLineFuzz[f];
  lineFuzz[f]=arr;
  if(f>0&&arr&&arr.length>scanCapacity)scanCapacity=arr.length;
 }

 const bDraws=b.draws;
 scratch.scanCapacity=scanCapacity;
 scratch.rngCursor=0;
 scratch.fallbackRng=null;

 // 2. Ballz::SortBalls (458310): bubble/insertion depth sort + shading hysteresis + iris/feet constraints.
 const tol=before.sortTolerance;
 for(let start=0,end=count-1;start<end;){
  let firstEx=-1,lastEx=-1,curDepth=0;
  for(let i=start;i<end;i++){
   const next=order[i+1],cur=order[i];
   const nextDepth=posZ[next];
   if(i===start)curDepth=posZ[cur];
   if(((nextDepth-curDepth)|0)>tol){
    if(lastEx<0)firstEx=i;
    order[i+1]=cur;order[i]=next;lastEx=i;
   }else curDepth=nextDepth;
  }
  if(lastEx<0)break;
  start=firstEx>1?firstEx-1:0;
  if(tol===0)end=lastEx;
 }
 if(topology.shadeFirst>=0&&topology.shadeSecond>=0&&denominator!==0){
  const midpoint=Math.trunc((posZ[topology.shadeSecond]+posZ[topology.shadeFirst])/2);
  const factor=topology.shadeScale*0.02+2.2;
  for(let i=0;i<count;i++){
   if(i>=baseCount&&active[i-baseCount]<=0)continue;
   const cur=(posZ[i]-midpoint)|0;
   let diff=(cur-prevDepths[i])|0;if(diff<0)diff=-diff|0;
   if(diff<=10)continue;
   let val=roundSort(Math.imul(cur,6)*factor/denominator);
   if(val>6)val=6;if(val<-6)val=-6;
   shades[i]=val;prevDepths[i]=cur;
  }
 }
 if(topology.headBall>=0&&topology.leftEye>=0&&topology.rightEye>=0&&topology.feetBalls[0]>=0){
  const inv=scratch.inv;
  for(let i=0;i<count;i++)inv[order[i]]=i;
  const headBall=topology.headBall,headZ=posZ[headBall];
  const rightEye=topology.rightEye;
  if(posZ[rightEye]<headZ&&inv[rightEye]<inv[headBall]){
   const iu=inv[rightEye],iv=inv[headBall];
   order[iu]=headBall;order[iv]=rightEye;inv[rightEye]=iv;inv[headBall]=iu;
  }
  const leftEye=topology.leftEye;
  if(posZ[leftEye]<headZ&&inv[leftEye]<inv[headBall]){
   const iu=inv[leftEye],iv=inv[headBall];
   order[iu]=headBall;order[iv]=leftEye;inv[leftEye]=iv;inv[headBall]=iu;
  }
  if(topology.feetActive){
   const seq=topology.feetBalls;
   for(let pass=0;pass<4;pass++)for(let j=0;j<pass;j++){
    const u=seq[j],v=seq[j+1];
    if(inv[u]>inv[v]){
     const iu=inv[u],iv=inv[v];
     order[iu]=v;order[iv]=u;inv[u]=iv;inv[v]=iu;
    }
   }
  }
 }

 const shellNoFur=scenePose.shellNoFur;
 const shellNoLines=scenePose.shellNoLines;
 const omitLines=before.omitLines;
 const tau=scenePose.tau,radScale=scenePose.radScale,rotTau=scenePose.rotTau;
 const transparent253=scenePose.transparent253;
 const texturedIrises=scenePose.texturedIrises;
 const lineColorFlags=before.lineColorFlags;
 const colorOverrides=before.colorOverrides;
 const xyz=scratch.xyz;
 const canEmitLines=!shellNoLines&&!omitLines;

 // 3. Main Ballz back-to-front draw traversal (459140).
 let ballPaintAngleOffsets=topology.ballPaintAngleOffsets;
 if(!ballPaintAngleOffsets){
  ballPaintAngleOffsets=scratch.ballPaintAngleOffsets;
  let paintAngleCursor=0;
  for(let i=0;i<count;i++){
   ballPaintAngleOffsets[i]=paintAngleCursor;
   paintAngleCursor+=topology.ballPaintCounts[i]*2;
  }
 }

 const leftEye=topology.leftEye,rightEye=topology.rightEye;
 const leftIris=topology.leftIris,rightIris=topology.rightIris;
 const omitted=topology.omitted,categories=topology.categories;
 const ballLineCounts=topology.ballLineCounts,linesAfter=topology.linesAfter;
 const colors=topology.colors,edgeColors=topology.edgeColors;
 const fuzzes=topology.fuzzes,irisFuzzes=topology.irisFuzzes,outlines=topology.outlines;
 const orientFlags=topology.orientFlags,headFlags=topology.headFlags;
 const ballPaintCounts=topology.ballPaintCounts,ballPaintStarts=topology.ballPaintStarts,paints=topology.paints;
 const ballWhiskerCounts=topology.ballWhiskerCounts,ballWhiskerStarts=topology.ballWhiskerStarts,whiskers=topology.whiskers;
 const minWX=(-ox)|0,maxWX=(surfW-ox)|0,minWY=(-oy)|0,maxWY=(surfH-oy)|0;

 let penHasAnglePtr=false;
 for(let pos=0;pos<count;pos++){
  const index=order[pos];
  if(index>=baseCount&&active[index-baseCount]<=0)continue;
  const isEye=index===leftEye||index===rightEye;
  if(index===leftIris||index===rightIris)continue;
  if(omitted[index])continue;
  const radius=radii[index];
  if(radius<=0||categories[index]===14)continue;

  const px=(offsetX+posX[index])|0,py=(offsetY+posY[index])|0;
  if(canEmitLines&&ballLineCounts[index]>0){
   emitConnectingLines(scratch,index,topology,baseCount,active,offsetX,offsetY,ox,oy,surfW,surfH,shellNoFur,ballFurIds,furTable,furMap,lineColorFlags,colorMap,bDraws);
  }

  const exp=isEye?eyeExpand:0;
  let color=colors[index];
  if(!isEye)color=shadeColor(color,shades[index]);
  const ballFur=ballFurIds[index];
  let angleArr=null,angleOff=0;
  // 458740: pen.field30 is cleared when a valid fur ball has orientFlag == 0,
  // set when orientFlag != 0, and left untouched when texture is absent or out of range.
  if(ballFur>=0&&color>=10&&color<150){
   if(orientFlags[index]){
    if(prepareBallOrientation(scratch,index,topology,baseCount,active,h0,h1,h2,hasHeadRot,yaw,pitch,roll,tilt,hasActorRot,tau)){
     angleArr=orientI32;angleOff=index*13+2;
    }
    penHasAnglePtr=true;
   }else{
    penHasAnglePtr=false;
   }
  }
  if(shellNoFur)angleArr=null;

  const pMode=outlines[index];
  const rendered=emitCircle(
   scratch,luts,colorMap,furTable,furMap,shellNoFur,rotTau,ox,oy,surfW,surfH,
   (px-radius-exp)|0,(py-radius-exp)|0,(px+radius+exp)|0,(py+radius+exp)|0,
   fuzzes[index],color,edgeColors[index],pMode,ballFur,angleArr,angleOff,false,0,0
  );
  if(rendered){
   const pLeft=scratch.outLeft,pTop=scratch.outTop,pRight=scratch.outRight,pBottom=scratch.outBottom,pFuzz=scratch.outFuzz;
   scratch.pLeft=pLeft;scratch.pTop=pTop;scratch.pRight=pRight;scratch.pBottom=pBottom;scratch.pFuzz=pFuzz;scratch.pMode=pMode;

   // PaintBalls (458b70): traverse backwards count - 1 .. 0.
   const pCount=ballPaintCounts[index],pSize=((pRight-pLeft)-1)|0;
   if(pCount>0&&pSize>=4){
    const pStart=ballPaintStarts[index],angBase=ballPaintAngleOffsets[index];
    const br0=r0Arr[index],br1=r1Arr[index],br2=r2Arr[index];
    const isHead=headFlags[index]!==0&&(index<baseCount||active[index-baseCount]>0);
    const centerX=halfDown((pRight+pLeft)|0),centerY=halfDown((pBottom+pTop)|0);
    const halfRad=halfDown(pSize);
    const ballDx=orientI32[index*13],ballDy=orientI32[index*13+1];
    for(let r=pCount-1;r>=0;r--){
     const P=paints[pStart+r];
     const diameter=Math.trunc(Math.imul(P.sizePct,pSize)/100)|0;
     if(P.nx===0&&P.ny===0&&P.nz===0){
      xyz[0]=0;xyz[1]=0;xyz[2]=0;
     }else{
      const norm=P.norm??Math.sqrt(P.nx*P.nx+P.ny*P.ny+P.nz*P.nz);
      const scale=halfRad/norm;
      xyz[0]=round87(P.nx*scale);
      xyz[1]=round87(P.ny*scale);
      xyz[2]=round87(P.nz*scale);
     }
     rotateNativeAddedOffsetInPlace(xyz,br0,br1,br2);
     if(isHead)rotateHeadPointInPlace(xyz,h0,h1,h2);
     rotateNativeActorPointInPlace(xyz,yaw,pitch,roll,tilt);
     let pColor=P.color;
     if(P.overrideSlot>=0&&colorOverrides&&P.overrideSlot<colorOverrides.length){
      const ov=colorOverrides[P.overrideSlot];
      if(ov>=0)pColor=ov;
     }
     pColor=shadeColor(pColor,shades[index]);
     let pFurId=-1,pAngleArr=null,pAngleOff=0;
     if(P.texIndex>=0&&P.texIndex<paintFurIds.length){
      pFurId=paintFurIds[P.texIndex];
      if(pFurId>=0&&pColor>=10&&pColor<150){
       const idxAng=angBase+r*2;
       if(penHasAnglePtr){
        paintAngles[idxAng]=(paintAngles[idxAng]+ballDx)|0;
        paintAngles[idxAng+1]=(paintAngles[idxAng+1]+ballDy)|0;
       }
       pAngleArr=paintAngles;pAngleOff=idxAng;
      }
     }
     let extent=(diameter+1)|0;
     if(P.projected){
      if(xyz[2]>=0)continue;
      if(halfRad===0)continue;
      const negZ=(-xyz[2])|0;
      const dist=halfRad<negZ?halfRad:negZ;
      const projDiam=Math.trunc(Math.imul(diameter,dist)/halfRad)|0;
      if(projDiam<=1)continue;
      extent=(projDiam+1)|0;
     }
     const ownHalf=halfDown(extent);
     let left=(centerX-ownHalf)|0,top=(centerY-ownHalf)|0,right=(extent+left)|0,bottom=(extent+top)|0;
     let mx=xyz[0],my=xyz[1];
     if(xyz[2]>0){
      if(mx===0&&my===0)continue;
      const len=Math.sqrt((Math.imul(mx,mx)+Math.imul(my,my))|0),rad=(halfRad+xyz[2])|0;
      my=round87(Math.imul(my,rad)/len);mx=round87(Math.imul(mx,rad)/len);
     }
     left=(left+mx)|0;right=(right+mx)|0;top=(top+my)|0;bottom=(bottom+my)|0;
     emitCircle(
      scratch,luts,colorMap,furTable,furMap,shellNoFur,rotTau,ox,oy,surfW,surfH,
      left,top,right,bottom,P.fuzz,pColor,P.edgeColor,P.outline,pFurId,pAngleArr,pAngleOff,true,0,0
     );
    }
   }

   // Iris & Eyelid (459ba0).
   if(isEye){
    const isRight=index===rightEye,irisIdx=isRight?rightIris:leftIris;
    if(irisIdx>=0&&irisIdx<count){
     let closure=isRight?rightEyeClosure:leftEyeClosure;
     if(closure<0)closure=0;else if(closure>100)closure=100;
     let idxDx=(posX[irisIdx]-posX[index])|0;
     let idxDy=(posY[irisIdx]-posY[index])|0;
     if(pupilMode===2){idxDx=0;idxDy=0;}
     else{
      if(pupilMode===1){idxDx=(idxDx+pupilOffX)|0;idxDy=(idxDy+pupilOffY)|0;}
      if(idxDx||idxDy){
       const len=Math.sqrt((Math.imul(idxDx,idxDx)+Math.imul(idxDy,idxDy))|0);
       if(len>radius){idxDx=Math.trunc(idxDx*radius/len)|0;idxDy=Math.trunc(idxDy*radius/len)|0;}
      }
     }
     const irisRad=radii[irisIdx];
     const irisColor=colors[irisIdx];
     const irisFur=texturedIrises?ballFurIds[irisIdx]:-1;
     let irisAngleArr=null,irisAngleOff=0;
     if(irisFur>=0&&!shellNoFur&&irisColor>=10&&irisColor<150){
      if(prepareBallOrientation(scratch,irisIdx,topology,baseCount,active,h0,h1,h2,hasHeadRot,yaw,pitch,roll,tilt,hasActorRot,tau)){
       irisAngleArr=orientI32;irisAngleOff=irisIdx*13+2;
      }
     }
     let placeX=idxDx,placeY=idxDy;
     let lidHeight=0,lidRot=0;
     if(closure>0){
      const up=scratch.eyeUp,upOther=scratch.eyeUpOther;
      const across=scratch.eyeAcross,acrossOther=scratch.eyeAcrossOther;
      up[0]=0;up[1]=256;up[2]=0;
      upOther[0]=0;upOther[1]=256;upOther[2]=0;
      rotateEyeBasis(up,rightEye,scratch,topology,baseCount,active,h0,h1,h2,yaw,pitch,roll,tilt);
      rotateEyeBasis(upOther,leftEye,scratch,topology,baseCount,active,h0,h1,h2,yaw,pitch,roll,tilt);
      for(let a2=0;a2<3;a2++){const s2=(up[a2]+upOther[a2])|0;up[a2]=((s2-(s2>>31))|0)>>1;}

      across[0]=256;across[1]=0;across[2]=0;
      acrossOther[0]=256;acrossOther[1]=0;acrossOther[2]=0;
      rotateEyeBasis(across,rightEye,scratch,topology,baseCount,active,h0,h1,h2,yaw,pitch,roll,tilt);
      rotateEyeBasis(acrossOther,leftEye,scratch,topology,baseCount,active,h0,h1,h2,yaw,pitch,roll,tilt);
      for(let a2=0;a2<3;a2++){const s2=(across[a2]+acrossOther[a2])|0;across[a2]=((s2-(s2>>31))|0)>>1;}

      const upLen=nativeSignedRound(Math.sqrt((Math.imul(up[0],up[0])+Math.imul(up[1],up[1]))|0));
      const eyeTilt=(up[2]===0&&upLen===0?0:nativeSignedRound(Math.atan2(up[2],upLen)*256/tau))<<2;
      const mag=eyeTilt<0?-eyeTilt:eyeTilt;
      const upAng=up[0]===0&&up[1]===0?0:nativeSignedRound(Math.atan2(up[0],up[1])*256/tau);
      const acrossAng=across[1]===0&&across[0]===0?0:nativeSignedRound(Math.atan2(across[1],across[0])*256/tau);
      let rot;
      if(mag<=64)rot=-upAng;
      else if(mag>=192)rot=acrossAng;
      else rot=Math.trunc(((Math.imul(acrossAng,mag)-Math.imul(upAng,256-mag))|0)/256);
      const rem=100-closure;
      const slant=Math.trunc(Math.imul(isRight?rightEyeSlant:(-leftEyeSlant)|0,rem)/100);
      if((slant<0?-slant:slant)>9)rot=(rot+slant)|0;
      else{
       const acrossLen=nativeSignedRound(Math.sqrt((Math.imul(across[0],across[0])+Math.imul(across[1],across[1]))|0));
       const incl=across[2]===0&&acrossLen===0?0:nativeSignedRound(Math.atan2(across[2],acrossLen)*256/tau);
       const corr=(Math.trunc(Math.imul(((slant>0?incl:-incl)+27)|0,slant)/27)-Math.trunc(incl/3))|0;
       rot=(rot+corr)|0;
       if(corr>0)closure=nativeSignedRound((Math.imul(Math.imul(Math.abs(Math.imul(corr,3)),rem),rem)*Math.fround(0.0000015625)+1)*closure);
      }
      closure=(closure+Math.trunc(Math.imul(100-closure,eyeTilt)/256))|0;
      if(closure<1)closure=1;else if(closure>100)closure=100;
      lidRot=normalizePetzAngle(rot);
      lidHeight=Math.trunc(Math.imul((pBottom-pTop)|0,closure)/100);
      const rads=lidRot*radScale,s=Math.sin(rads),nc=-Math.cos(rads);
      const sh=-(lidHeight-radius+idxDy*nc+idxDx*s);
      if(sh<0){placeX=(idxDx+nativeSignedRound(sh*s))|0;placeY=(idxDy+nativeSignedRound(sh*nc))|0;}
     }
     emitCircle(
      scratch,luts,colorMap,furTable,furMap,shellNoFur,rotTau,ox,oy,surfW,surfH,
      (px+placeX-irisRad)|0,(py+placeY-irisRad)|0,(px+placeX+irisRad)|0,(py+placeY+irisRad)|0,
      irisFuzzes[irisIdx],irisColor,edgeColors[irisIdx],outlines[irisIdx],irisFur,irisAngleArr,irisAngleOff,true,0,0
     );
     if(closure>0){
      emitCircle(
       scratch,luts,colorMap,furTable,furMap,shellNoFur,rotTau,ox,oy,surfW,surfH,
       pLeft,pTop,pRight,pBottom,0,topology.eyelidColor,244,-4,-1,null,0,false,lidHeight,lidRot
      );
     }
    }
   }

   // Whiskers (458f00 / 467e50 / 467bf0).
   const wCount=ballWhiskerCounts[index];
   if(wCount>0){
    const wStart=ballWhiskerStarts[index];
    const x0=px,y0=py;
    const jitterActive=tickField%6===0;
    for(let w=0;w<wCount;w++){
     const W=whiskers[wStart+w];
     let x1=(offsetX+posX[W.target])|0,y1=(offsetY+posY[W.target])|0;
     if(x0===x1&&y0===y1)continue;
     if(jitterActive){
      const sample=scratch.rngCursor<bDraws.length?bDraws[scratch.rngCursor++]:(scratch.fallbackRng??=new NativeRandom(0x5eed1234)).next();
      const jitter=nativeWhiskerChoice(sample)-3;
      const wdx=(x0-x1)|0,wdy=(y1-y0)|0,denom=2*Math.sqrt((Math.imul(wdx,wdx)+Math.imul(wdy,wdy))|0);
      const offY=nativeSignedRound(Math.imul(wdx,jitter)/denom),offX=nativeSignedRound(Math.imul(wdy,jitter)/denom);
      x1=(x1+offX)|0;y1=(y1+offY)|0;
     }
     if(x0<minWX||x0>=maxWX||y0<minWY||y0>=maxWY||x1<minWX||x1>=maxWX||y1<minWY||y1>=maxWY)continue;
     const wCol=W.color&255;
     if(transparent253&&wCol===253)continue;
     if(appendBresenhamSpansInto(scratch,(x0+ox)|0,(surfH-((y0+oy)|0)-1)|0,(x1+ox)|0,(surfH-((y1+oy)|0)-1)|0,surfH)){
      pushInstance(scratch,
       scratch.segX0,scratch.segY0,scratch.segW,scratch.segH,
       SCENE_PRIM_SPAN,wCol,wCol,wCol,
       scratch.segSpanBase,-1,((-1+2)<<20),0,
       scratch.segX0,0,0,0,
       0,0,0,0
      );
     }
    }
   }
  }

  drawnFlags[index]=1;
  if(canEmitLines&&linesAfter[index]&&ballLineCounts[index]>0){
   emitConnectingLines(scratch,index,topology,baseCount,active,offsetX,offsetY,ox,oy,surfW,surfH,shellNoFur,ballFurIds,furTable,furMap,lineColorFlags,colorMap,bDraws);
  }
 }

 // Clear transient references so scratch retains no external arrays.
 lineFuzz.fill(null);
 scratch.fallbackRng=null;
 if(furMap===scratch.furMap)furMap.clear();

 const primCount=scratch.instanceCount;
 if(primCount===0)return null;
 const instances=scratch.instances,totalWords=primCount*SCENE_INSTANCE_STRIDE;
 let minX=surfW,minY=surfH,maxX=0,maxY=0;
 for(let i=0;i<totalWords;i+=SCENE_INSTANCE_STRIDE){
  const ix=instances[i],iy=instances[i+1],iw=instances[i+2],ih=instances[i+3];
  if(ix<minX)minX=ix;if(iy<minY)minY=iy;
  if(ix+iw>maxX)maxX=ix+iw;if(iy+ih>maxY)maxY=iy+ih;
 }
 if(minX<0)minX=0;if(minY<0)minY=0;
 if(maxX>surfW)maxX=surfW;if(maxY>surfH)maxY=surfH;
 if(minX>=maxX||minY>=maxY)return null;

 const res=scratch.result;
 res.left=minX;
 res.top=minY;
 res.width=(maxX-minX)|0;
 res.height=(maxY-minY)|0;
 res.primCount=primCount;
 res.instances=instances;
 res.spans=scratch.spans;
 res.spanCount=scratch.spanCount;
 res.palette=palette;
 res.transparent253=transparent253;
 res.luts=luts;
 res.furs=furs;
 return res;
}

const defaultCompileScratch=createBallzCompileScratch();

export function compileBallzScenePrimitives(scenePose,t){
 const compiled=compileBallzScenePrimitivesInto(scenePose,t,defaultCompileScratch);
 if(!compiled)return null;
 const out={
  left:compiled.left,
  top:compiled.top,
  width:compiled.width,
  height:compiled.height,
  primCount:compiled.primCount,
  instances:compiled.instances.slice(0,compiled.primCount*SCENE_INSTANCE_STRIDE),
  spans:compiled.spans.slice(0,compiled.spanCount*2),
  palette:compiled.palette,
  transparent253:compiled.transparent253,
  luts:compiled.luts,
  furs:compiled.furs
 };
 compiled.palette=compiled.luts=compiled.furs=null;
 return out;
}
