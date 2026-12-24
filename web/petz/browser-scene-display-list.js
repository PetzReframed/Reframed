// Structured Petz 5 Ballz display-list capture, pose primitive compiler and
// reference integer rasterizer for WebGL2 instanced LUT-exact rendering.
// Preserves the exact rules of Ballz::Draw (459140), Ballz::SortBalls (458310),
// XDrawPort circle routines (467500/4657c0/465a70/466000/466920/467360/4651e0),
// PaintBall placement (474640/4748d0), Iris/Eyelid (459ba0), Connecting lines
// (45a570/4684a0) and Whiskers (458f00/467e50/467bf0).

import {nativeByteDataView,nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {NATIVE_HEAD_FLAGS} from './native-base-ball-sizes.js';
import {rotateNativeAddedOffsetInPlace,rotateHeadPointInPlace,rotateNativeActorPointInPlace} from '../shared/texture-orientation.js';
import {nativeSignedRound} from './color-state.js';
import {normalizePetzAngle} from './motion.js';
import {NativeRandom} from './goal-selection.js';
import {nativeWhiskerChoice} from './native-ballz-whiskers.js';
import {writeNativePaintOffsets} from './native-ballz-paint.js';
import {nativeColorTableByte} from './native-palette-spans.js';
import {NATIVE_TEXTURE_REMAP,NATIVE_TEXTURE_BAND_REMAP} from './native-texture-images.js';
import {BALLZ_POSE_SIZES,interpolateBallzPose} from './browser-ballz-pose-interpolation.js';

const {FRAME_BYTES,STATE_BYTES,POINT_BYTES,MAX_BALLS}=BALLZ_POSE_SIZES;

export const SCENE_PRIM_CIRCLE=0;
export const SCENE_PRIM_SPAN=1;
export const SCENE_INSTANCE_STRIDE=20; // 5 x ivec4 per primitive instance

const STOCK_DRAW_HOOKS=[
 'drawNativeSurfaceCircle467500','drawNativeFilledCircle4657c0','drawNativeThinCircle465a70',
 'drawNativeThickCircle466000','drawNativeClippedCircle466920','drawNativeRotatedCircle4651e0',
 'drawNativeHighlightCircle467360','prepareNativeFilledCircleTexture4643d0',
 'drawNativeSurfaceLine4684a0','drawNativeBallzLines458e30','recolorNativeBallzLineTexture492360',
 'drawNativeBallzPen458740','prepareNativeBallzPen458740','drawNativeBallzPaint458b70',
 'drawNativeBallzIris459ba0','drawNativeBallzWhiskers458f00','drawNativeWhiskerLine467e50',
 'drawNativeWhiskerRaster467bf0','invokeNativeTextureSurfaceVirtual','invokeNativeSurfaceCircleVirtual',
 'invokeNativeSurfaceLineVirtual','getNativeBallzDrawingCartesian'
];

const nil=v=>v===null||v===0||v===undefined;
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

const lutCache=new WeakMap();
let nextLutId=1,nextTopologyId=1,nextFurId=1;

function sharedCopy(ViewType,source){
 if(typeof SharedArrayBuffer!=='function'){
  return source instanceof ViewType?source.slice():ViewType.from(source);
 }
 const src=source instanceof ViewType?source:ViewType.from(source);
 const sab=new SharedArrayBuffer(src.byteLength);
 const out=new ViewType(sab);
 out.set(src);
 return out;
}
function resolveBytes(heap,value){
 if(!value)return null;
 const ownerHeap=nativeRuntimeMemoryFor(value);
 if(ownerHeap)return ownerHeap.bytes(value);
 if(value instanceof Uint8Array)return value;
 return heap?heap.bytes(value):null;
}

export function canCaptureBallzScenePose(world,heap,ballz,destination,stateBytes){
 if(!world||!heap||!ballz||!destination||!(stateBytes instanceof Uint8Array)||stateBytes.length<STATE_BYTES)return false;
 if(stateBytes[0xe8]!==0||world.nativePetPalettes?.parts)return false;
 for(let i=0;i<STOCK_DRAW_HOOKS.length;i++)if(world[STOCK_DRAW_HOOKS[i]]!==undefined)return false;
 if(!(world.global663530 instanceof Uint8Array)||world.global663530.length<8385)return false;
 if(!world.global663328||!world.global663388||!world.global662cd8||!world.global6634a0)return false;
 const destTable=heap.readPointer(destination,0);
 if(destTable?.address!==0x5aa34c)return false;
 const destBytes=heap.bytes(destination);
 if(!(destBytes instanceof Uint8Array)||destBytes.length<0x9c)return false;
 const destView=nativeByteDataView(destBytes);
 if(destView.getInt32(8,true)!==24)return false;
 const model=ballz.field184;
 if(!model)return false;
 const modelBytes=heap.bytes(model);
 if(!(modelBytes instanceof Uint8Array)||modelBytes.length<0x1ea70)return false;
 const md=nativeByteDataView(modelBytes);
 if(md.getInt32(0x3224,true)!==0||md.getInt32(0x3228,true)!==0)return false;
 const baseCount=ballz.field150|0,addCount=ballz.field10c0|0,total=(baseCount+addCount)|0;
 if(baseCount<0||addCount<0||total<=0||total>MAX_BALLS)return false;
 // Reject draws with active stacked AlpoSprite attachments (slot 0x70) so held toys use full actor draw.
 const statePtrOwner=heap.owner(stateBytes);
 if(statePtrOwner){
  const stateOffset=stateBytes.byteOffset-statePtrOwner.byteOffset;
  const retained=heap.readPointer(statePtrOwner,stateOffset+0xe4);
  if(!nil(retained)){
   if(!nil(heap.readPointer(retained,0x18)))return false;
   const rb=heap.bytes(retained);
   const rCount=nativeByteDataView(rb).getInt32(4,true);
   const rows=heap.readPointer(retained,0);
   if(!nil(rows)&&rCount>0){
    const rOwner=heap.owner(rows),rBase=heap.bytes(rows).byteOffset-rOwner.byteOffset;
    const lim=Math.min(total,rCount);
    for(let i=0;i<lim;i++){
     if(!nil(heap.readPointer(rOwner,rBase+i*16+12)))return false;
    }
   }
  }
 }
 return true;
}

export function captureBallzScenePoseBefore(world,heap,ballz,state){
 try{
  const stateBytes=heap.bytes(state);
  if(!canCaptureBallzScenePose(world,heap,ballz,nullForPrecheck,stateBytes)){
   // Destination is checked explicitly below when provided by caller.
  }
 }catch{/* handled below */}
 return null;
}
const nullForPrecheck=null;

export function snapshotBallzSceneBeforeDraw(world,heap,ballz,destination,state){
 let stateBytes,ballzBytes;
 try{
  stateBytes=heap.bytes(state);
  ballzBytes=heap.bytes(ballz);
 }catch{return null;}
 if(!canCaptureBallzScenePose(world,heap,ballz,destination,stateBytes))return null;
 if(!(ballzBytes instanceof Uint8Array)||ballzBytes.length<0xaa20+MAX_BALLS*4)return null;
 const baseCount=ballz.field150|0,addCount=ballz.field10c0|0,count=(baseCount+addCount)|0;
 const bd=nativeByteDataView(ballzBytes);
 const sortTolerance=ballzBytes[0x78e8]?0:4;
 const omitLines=ballzBytes[0x9c8]!==0;
 const orderBefore=new Int32Array(count);
 const shadesBefore=new Int32Array(count);
 const prevDepthsBefore=new Int32Array(count);
 for(let i=0;i<count;i++){
  orderBefore[i]=bd.getInt32(0x9a20+i*4,true);
  shadesBefore[i]=bd.getInt32(0xa220+i*4,true);
  prevDepthsBefore[i]=bd.getInt32(0xaa20+i*4,true);
 }
 const orientationsBefore=ballzBytes.slice(0x10e8,0x10e8+count*52);
 const lineColorFlags=ballzBytes.slice(0x78e9,0x78e9+count);
 const activeAddballs=new Int32Array(addCount);
 if(addCount>0&&ballz.field9cc){
  for(let i=0;i<addCount;i++)activeAddballs[i]=ballz.field9cc[i]|0;
 }
 const model=ballz.field184,modelBytes=heap.bytes(model),md=nativeByteDataView(modelBytes);
 const paintAngles=[];
 let maxOverride=-1;
 for(let i=0;i<count;i++){
  const pCount=md.getInt32(0x8e8+i*20,true);
  if(pCount<=0)continue;
  const storage=heap.readPointer(model,0x8e4+i*20);
  if(nil(storage))continue;
  const sb=heap.bytes(storage),sd=nativeByteDataView(sb);
  for(let r=0;r<pCount;r++){
   const base=r*0x90;
   paintAngles.push(sd.getInt32(base+0x3c,true),sd.getInt32(base+0x40,true));
   const ov=sd.getInt32(base+0x48,true);
   if(ov>maxOverride)maxOverride=ov;
  }
 }
 const colorOverrides=maxOverride>=0?new Int32Array(maxOverride+1):null;
 if(colorOverrides){
  for(let i=0;i<=maxOverride;i++)colorOverrides[i]=bd.getInt32(0x7aec+i*4,true);
 }
 const fuzzCountsBefore=new Int32Array(8);
 const fuzzStorage=resolveBytes(heap,world.global6634a0),fd=nativeByteDataView(fuzzStorage);
 for(let f=1;f<8;f++)fuzzCountsBefore[f]=fd.getInt32(f*12+4,true);
 return {
  count,baseCount,addCount,sortTolerance,omitLines,
  orderBefore,shadesBefore,prevDepthsBefore,orientationsBefore,
  lineColorFlags,activeAddballs,
  paintAnglesBefore:new Int32Array(paintAngles),
  colorOverrides,fuzzCountsBefore
 };
}

function extractCircleLuts(world,heap){
 const widthsSrc=resolveBytes(heap,world.global663530);
 if(!(widthsSrc instanceof Uint8Array)||widthsSrc.length<8385)return null;
 let cached=lutCache.get(widthsSrc);
 const offsetsMem=nativeRuntimeMemoryFor(world.global663328)??heap;
 const offsetsStorage=resolveBytes(heap,world.global663328);
 const v0=offsetsMem.readPointer(world.global663328,0);
 const v0Bytes=v0?resolveBytes(offsetsMem,v0):null;
 if(cached&&cached.v0Bytes===v0Bytes&&cached.offsetsStorage===offsetsStorage)return cached.luts;
 const widths=sharedCopy(Uint8Array,widthsSrc.subarray(0,8385));
 const offsetsTmp=new Int8Array(8*8385);
 for(let f=0;f<8;f++){
  const vecPtr=offsetsMem.readPointer(world.global663328,f*12);
  if(!vecPtr)return null;
  const b=resolveBytes(offsetsMem,vecPtr);
  if(!(b instanceof Uint8Array)||b.length<8385)return null;
  offsetsTmp.set(new Int8Array(b.buffer,b.byteOffset,8385),f*8385);
 }
 const offsets=sharedCopy(Int8Array,offsetsTmp);
 const luts={id:nextLutId++,widths,offsets};
 lutCache.set(widthsSrc,{v0Bytes,offsetsStorage,luts});
 return luts;
}

const topologyCache=new WeakMap();
function extractModelTopology(heap,model,baseCount,addCount){
 const modelBytes=heap.bytes(model);
 let byCounts=topologyCache.get(modelBytes);
 const key=`${baseCount}:${addCount}`;
 if(byCounts?.has(key))return byCounts.get(key);
 const md=nativeByteDataView(modelBytes),count=(baseCount+addCount)|0;
 const categories=new Int16Array(count);
 const headFlags=new Uint8Array(count);
 const omitted=new Uint8Array(count);
 const outlines=new Int32Array(count);
 const colors=new Int32Array(count);
 const edgeColors=new Int32Array(count);
 const fuzzes=new Int32Array(count);
 const irisFuzzes=new Int32Array(count);
 const orientFlags=new Uint8Array(count);
 const linesAfter=new Uint8Array(count);
 const ballLineStarts=new Int32Array(count);
 const ballLineCounts=new Int16Array(count);
 const ballLineIds=[];
 const referencedLines=new Set();
 const ballPaintStarts=new Int32Array(count);
 const ballPaintCounts=new Int16Array(count);
 const paints=[];
 const ballWhiskerStarts=new Int32Array(count);
 const ballWhiskerCounts=new Int16Array(count);
 const whiskers=[];

 for(let i=0;i<count;i++){
  const cat=md.getInt32(0x74+i*4,true);
  if(NATIVE_HEAD_FLAGS[cat]===undefined)return null;
  categories[i]=cat;
  headFlags[i]=NATIVE_HEAD_FLAGS[cat]?1:0;
  omitted[i]=md.getUint8(0x35cc+i);
  outlines[i]=md.getInt32(0xefd4+i*4,true);
  colors[i]=md.getInt32(0xd7d4+i*4,true);
  edgeColors[i]=md.getInt32(0xe7d4+i*4,true);
  const fBase=md.getInt32(0x1ca70+i*4,true);
  irisFuzzes[i]=fBase;
  fuzzes[i]=(md.getInt32(0x1da70+i*4,true)+fBase)|0;
  orientFlags[i]=md.getUint8(0x8e0+i*20);

  const lBase=0x87d4+i*40,lCount=md.getInt32(lBase,true);
  linesAfter[i]=md.getUint8(0x87f8+i*40);
  ballLineStarts[i]=ballLineIds.length;
  ballLineCounts[i]=Math.max(0,lCount);
  for(let c=lCount-1;c>=0;c--){
   const id=md.getUint8(lBase+4+c);
   ballLineIds.push(id);
   referencedLines.add(id);
  }

  const pCount=md.getInt32(0x8e8+i*20,true);
  ballPaintStarts[i]=paints.length;
  ballPaintCounts[i]=Math.max(0,pCount);
  if(pCount>0){
   const storage=heap.readPointer(model,0x8e4+i*20);
   if(nil(storage))return null;
   const sb=heap.bytes(storage),sd=nativeByteDataView(sb);
   for(let r=0;r<pCount;r++){
    const b=r*0x90;
    paints.push({
     nx:sd.getFloat64(b,true),ny:sd.getFloat64(b+8,true),nz:sd.getFloat64(b+16,true),
     sizePct:sd.getInt32(b+0x18,true),texIndex:sd.getInt32(b+0x34,true),
     color:sd.getInt32(b+0x38,true),projected:sd.getUint8(b+0x44)!==0,
     overrideSlot:sd.getInt32(b+0x48,true),edgeColor:sd.getInt32(b+0x54,true),
     fuzz:sd.getInt32(b+0x58,true),outline:sd.getInt32(b+0x68,true)
    });
   }
  }

  const wBase=0x100d4+i*12,wCount=md.getInt32(wBase,true);
  ballWhiskerStarts[i]=whiskers.length;
  ballWhiskerCounts[i]=Math.max(0,wCount);
  for(let c=wCount-1;c>=0;c--){
   const id=md.getUint8(0x100d8+i*12+c),row=0x10014+id*12;
   whiskers.push({target:md.getInt32(row+4,true),color:md.getInt32(row+8,true)});
  }
 }

 let maxLineId=-1;
 for(const id of referencedLines)if(id>maxLineId)maxLineId=id;
 const lines=new Array(maxLineId+1).fill(null);
 for(const id of referencedLines){
  const row=id*40+0x37d4;
  lines[id]={
   first:md.getInt32(row,true),second:md.getInt32(row+4,true),
   fuzz:md.getInt32(row+8,true),pct1:md.getInt32(row+0xc,true),pct2:md.getInt32(row+0x10,true),
   color:md.getInt32(row+0x14,true),leftColor:md.getInt32(row+0x18,true),
   rightColor:md.getInt32(row+0x1c,true),mode:md.getInt32(row+0x20,true),
   groundedOnly:md.getUint8(row+0x24)!==0
  };
 }

 const topology={
  id:nextTopologyId++,baseCount,addCount,count,
  headBallTotal:md.getInt32(0x70,true),
  headBall:md.getInt32(0x874,true),
  shadeFirst:md.getInt32(0x878,true),shadeSecond:md.getInt32(0x894,true),
  shadeScale:md.getInt32(0x3230,true),
  leftEye:md.getInt32(0x8a0,true),rightEye:md.getInt32(0x8a4,true),
  leftIris:md.getInt32(0x8a8,true),rightIris:md.getInt32(0x8ac,true),
  eyelidColor:md.getInt32(0x35c0,true),
  feetActive:(md.getUint8(0x89d)!==0)&&(md.getUint8(0x89e)!==0),
  feetBalls:[md.getInt32(0x880,true),md.getInt32(0x88c,true),md.getInt32(0x884,true),md.getInt32(0x888,true)],
  categories:sharedCopy(Int16Array,categories),
  headFlags:sharedCopy(Uint8Array,headFlags),
  omitted:sharedCopy(Uint8Array,omitted),
  outlines:sharedCopy(Int32Array,outlines),
  colors:sharedCopy(Int32Array,colors),
  edgeColors:sharedCopy(Int32Array,edgeColors),
  fuzzes:sharedCopy(Int32Array,fuzzes),
  irisFuzzes:sharedCopy(Int32Array,irisFuzzes),
  orientFlags:sharedCopy(Uint8Array,orientFlags),
  linesAfter:sharedCopy(Uint8Array,linesAfter),
  ballLineStarts:sharedCopy(Int32Array,ballLineStarts),
  ballLineCounts:sharedCopy(Int16Array,ballLineCounts),
  ballLineIds:sharedCopy(Uint16Array,ballLineIds),
  lines,
  ballPaintStarts:sharedCopy(Int32Array,ballPaintStarts),
  ballPaintCounts:sharedCopy(Int16Array,ballPaintCounts),
  paints,
  ballWhiskerStarts:sharedCopy(Int32Array,ballWhiskerStarts),
  ballWhiskerCounts:sharedCopy(Int16Array,ballWhiskerCounts),
  whiskers
 };
 if(!byCounts){byCounts=new Map();topologyCache.set(modelBytes,byCounts);}
 byCounts.set(key,topology);
 return topology;
}

const furPixelIds=new WeakMap();
const synthesizedFurVariants=new WeakMap();
function getSharedFurVariant(pix,byteLen){
 let entry=furPixelIds.get(pix);
 if(!entry||entry.byteLen!==byteLen){
  entry={id:nextFurId++,byteLen,pixels:sharedCopy(Uint8Array,pix.subarray(0,byteLen))};
  furPixelIds.set(pix,entry);
 }
 return {id:entry.id,pixels:entry.pixels};
}
function getSynthesizedFurVariant(rawPix,needBytes,collapseFlag,ownBand,row){
 let byShape=synthesizedFurVariants.get(rawPix);
 if(!byShape){byShape=new Map();synthesizedFurVariants.set(rawPix,byShape);}
 const key=`${needBytes}:${collapseFlag?1:0}:${ownBand}:${row}`;
 let cached=byShape.get(key);
 if(cached)return cached;
 const collapsed=collapseFlag!==0&&ownBand<0;
 const rowTable=(collapsed?NATIVE_TEXTURE_REMAP:NATIVE_TEXTURE_BAND_REMAP)[row];
 const out=new Uint8Array(needBytes);
 for(let i=0;i<needBytes;i++){
  let value=rawPix[i];
  if(value>=10&&value<150){
   const shade=(value-10)%10;
   const remapped=rowTable[shade];
   if(collapsed)value=remapped+10;
   else{
    const band=Math.trunc((value-10)/10);
    value=band===ownBand?remapped:remapped+(band+1)*10;
   }
  }
  out[i]=value;
 }
 cached={id:nextFurId++,pixels:sharedCopy(Uint8Array,out)};
 byShape.set(key,cached);
 return cached;
}
function readMemoryPixels(heap,mem){
 if(nil(mem))return null;
 const mHeap=nativeRuntimeMemoryFor(mem);
 if(mHeap)return resolveBytes(mHeap,mHeap.readPointer(mem,4));
 if(mem instanceof Uint8Array)return heap?resolveBytes(heap,heap.readPointer(mem,4)):null;
 return mem?.field4 instanceof Uint8Array?mem.field4:null;
}
function extractTextureRecord(heap,texturePtr,furMap){
 if(nil(texturePtr))return -1;
 const tb=heap.bytes(texturePtr);
 if(!(tb instanceof Uint8Array)||tb.length<0x144)return null;
 const td=nativeByteDataView(tb);
 const table=heap.readPointer(texturePtr,0);
 if(table?.address!==0x5ab550)return null;
 const width=(td.getInt32(12,true)-td.getInt32(4,true))|0;
 const height=(td.getInt32(16,true)-td.getInt32(8,true))|0;
 const stride=td.getInt32(20,true);
 if(width<=0||height<=0||stride<width)return null;
 const collapseFlag=td.getUint8(0x11c);
 const ownBand=td.getInt32(0x120,true);
 const dataPtr=heap.readPointer(texturePtr,0x134);
 if(nil(dataPtr))return null;
 const db=heap.bytes(dataPtr);
 if(!(db instanceof Uint8Array)||db.length<0x184)return null;
 const dd=nativeByteDataView(db);
 const periodX=dd.getInt32(0x17c,true),periodY=dd.getInt32(0x180,true);
 let texMeta=furPixelIds.get(tb);
 if(!texMeta){texMeta={id:nextFurId++};furPixelIds.set(tb,texMeta);}
 const texMetaId=texMeta.id,needBytes=stride*height;
 // XTextureData embeds its raw source XMemory at +0x134..0x154 (pixels pointer at +0x138),
 // while +0x154..0x17c holds 10 pointers to heap-allocated variant XMemory structs.
 const rawPix=heap.readPointer(dataPtr,0x138)??dataPtr.field134?.field4;
 const validRaw=rawPix instanceof Uint8Array&&rawPix.length>=needBytes?rawPix:null;
 if(!furMap.has(texMetaId)){
  const variants=new Array(11).fill(null);
  if(validRaw)variants[10]=getSharedFurVariant(validRaw,needBytes);
  for(let v=0;v<10;v++){
   const mem=heap.readPointer(dataPtr,0x154+v*4);
   const pix=readMemoryPixels(heap,mem);
   if(pix instanceof Uint8Array&&pix.length>=needBytes)variants[v]=getSharedFurVariant(pix,needBytes);
   else if(validRaw)variants[v]=getSynthesizedFurVariant(validRaw,needBytes,collapseFlag,ownBand,v);
  }
  furMap.set(texMetaId,{id:texMetaId,width,height,stride,periodX,periodY,collapseFlag,ownBand,variants});
 }else{
  const entry=furMap.get(texMetaId);
  if(!entry.variants[10]&&validRaw)entry.variants[10]=getSharedFurVariant(validRaw,needBytes);
  for(let v=0;v<10;v++){
   if(entry.variants[v])continue;
   const mem=heap.readPointer(dataPtr,0x154+v*4);
   const pix=readMemoryPixels(heap,mem);
   if(pix instanceof Uint8Array&&pix.length>=needBytes)entry.variants[v]=getSharedFurVariant(pix,needBytes);
   else if(validRaw)entry.variants[v]=getSynthesizedFurVariant(validRaw,needBytes,collapseFlag,ownBand,v);
  }
 }
 return texMetaId;
}

export function finalizeBallzScenePose(world,heap,actor,ballz,previous,current,before){
 if(!before||!previous||!current)return null;
 try{
  const luts=extractCircleLuts(world,heap);
  if(!luts)return null;
  const model=ballz.field184;
  const topology=extractModelTopology(heap,model,before.baseCount,before.addCount);
  if(!topology)return null;

  const furMap=new Map();
  const ballFurIds=new Int32Array(before.count).fill(-1);
  const texList=ballz.field10dc;
  if(!nil(texList)){
   for(let i=0;i<before.count;i++){
    const tPtr=heap.readPointer(texList,i*4);
    if(nil(tPtr))continue;
    const id=extractTextureRecord(heap,tPtr,furMap);
    if(id===null)return null;
    ballFurIds[i]=id;
   }
  }
  const paintFurIds=[];
  const modelTexList=heap.readPointer(model,0x8cc);
  if(!nil(modelTexList)&&topology.paints.length>0){
   let maxTexIdx=-1;
   for(const p of topology.paints)if(p.texIndex>maxTexIdx)maxTexIdx=p.texIndex;
   for(let t=0;t<=maxTexIdx;t++){
    const tPtr=heap.readPointer(modelTexList,t*4);
    if(nil(tPtr)){paintFurIds.push(-1);continue;}
    const id=extractTextureRecord(heap,tPtr,furMap);
    if(id===null)return null;
    paintFurIds.push(id);
   }
  }

  // Verify every shade variant needed by ball/line/paint colors is resident in furMap.
  for(const fur of furMap.values()){
   const anyVariant=fur.variants.some(Boolean);
   if(!anyVariant)return null;
  }

  const lineFuzz=new Array(8).fill(null);
  const fuzzMem=nativeRuntimeMemoryFor(world.global6634a0)??heap;
  const fuzzBytes=resolveBytes(heap,world.global6634a0);
  if(!fuzzBytes)return null;
  for(let f=1;f<8;f++){
   const ptr=fuzzMem.readPointer(world.global6634a0,f*12);
   const cnt=nativeByteDataView(fuzzBytes).getInt32(f*12+4,true);
   if(!nil(ptr)&&cnt>0){
    const b=resolveBytes(fuzzMem,ptr),n=Math.min(cnt,b.byteLength>>2),arr=new Int32Array(n),dv=nativeByteDataView(b);
    for(let k=0;k<n;k++)arr[k]=dv.getInt32(k*4,true);
    lineFuzz[f]=arr;
   }
  }

  const shellObj=typeof world.getShlGlobals==='function'?world.getShlGlobals():(typeof world.getShell==='function'?world.getShell():null);
  const shellHeap=shellObj?nativeRuntimeMemoryFor(shellObj):null;
  const shellBytes=shellHeap?shellHeap.bytes(shellObj):null;
  const paletteSrc=resolveBytes(heap,world.global662cd8);
  const colorMapSrc=resolveBytes(heap,world.global663388);
  if(!paletteSrc||paletteSrc.length<1024||!colorMapSrc||colorMapSrc.length<256)return null;
  const palette=paletteSrc.slice(0,1024);
  const colorMap=colorMapSrc.slice(0,256);
  const hex=world.nativeHexForPet?.(actor)??world.nativeHexOptions;
  const transparent253=Boolean(hex?.enableTransparency);
  const destView=new DataView(current.surfaceBefore.buffer,current.surfaceBefore.byteOffset,current.surfaceBefore.byteLength);
  const surfWidth=destView.getInt32(0x14,true),surfHeight=destView.getInt32(0x18,true),surfStride=destView.getInt32(0x1c,true);

  return {
   luts,topology,
   furs:Array.from(furMap.values()),
   ballFurIds,
   paintFurIds:new Int32Array(paintFurIds),
   before,
   lineFuzz,
   palette,colorMap,transparent253,
   texturedIrises:Boolean(hex?.texturedIrises),
   shellNoFur:shellBytes?shellBytes[4]!==0:false,
   shellNoLines:shellBytes?shellBytes[5]!==0:false,
   tau:world.global6631a0??6.283185307179586,
   radScale:world.global6631a8??0.02454369260617026,
   rotTau:world.global6655f8??6.283185307179586,
   surface:{ox:current.ox,oy:current.oy,width:surfWidth,height:surfHeight,stridePixels:Math.trunc(surfStride/3)},
   a:{bounds:{...previous.bounds},frame:previous.frame,points:previous.points,count:previous.count},
   b:{bounds:{...current.bounds},frame:current.frame,points:current.points,state:current.state,count:current.count,draws:Int16Array.from(current.draws)},
  };
 }catch{
  return null;
 }
}

// Worker -> Page deduplicating serializer so immutable LUTs, breed topologies
// and fur variant pixels are sent at most once across the worker message port.
export function createBallzScenePoseSender(){
 const sentLuts=new Set(),sentTopologies=new Set(),sentVariants=new Set();
 return function packScenePose(scenePose){
  if(!scenePose)return null;
  let teach=null;
  if(!sentLuts.has(scenePose.luts.id)){
   sentLuts.add(scenePose.luts.id);
   (teach??={}).luts=scenePose.luts;
  }
  if(!sentTopologies.has(scenePose.topology.id)){
   sentTopologies.add(scenePose.topology.id);
   (teach??={}).topology=scenePose.topology;
  }
  const furRefs=[];
  for(const fur of scenePose.furs){
   const variantIds=new Int32Array(11);
   for(let v=0;v<11;v++){
    const slot=fur.variants[v];
    if(!slot){variantIds[v]=0;continue;}
    variantIds[v]=slot.id;
    if(!sentVariants.has(slot.id)){
     sentVariants.add(slot.id);
     const shared=typeof SharedArrayBuffer==='function'&&slot.pixels.buffer instanceof SharedArrayBuffer;
     ((teach??={}).variants??=[]).push({id:slot.id,pixels:shared?slot.pixels:slot.pixels.slice()});
    }
   }
   furRefs.push({id:fur.id,width:fur.width,height:fur.height,stride:fur.stride,periodX:fur.periodX,periodY:fur.periodY,collapseFlag:fur.collapseFlag,ownBand:fur.ownBand,variantIds});
  }
  return {
   teach,
   lutId:scenePose.luts.id,
   topologyId:scenePose.topology.id,
   furRefs,
   ballFurIds:scenePose.ballFurIds,
   paintFurIds:scenePose.paintFurIds,
   before:scenePose.before,
   lineFuzz:scenePose.lineFuzz,
   palette:scenePose.palette,
   colorMap:scenePose.colorMap,
   transparent253:scenePose.transparent253,
   texturedIrises:scenePose.texturedIrises,
   shellNoFur:scenePose.shellNoFur,
   shellNoLines:scenePose.shellNoLines,
   tau:scenePose.tau,radScale:scenePose.radScale,rotTau:scenePose.rotTau,
   surface:scenePose.surface,
   a:scenePose.a,b:scenePose.b,
  };
 };
}

export function createBallzScenePoseReceiver(){
 const lutsById=new Map(),topologiesById=new Map(),variantsById=new Map();
 return function unpackScenePose(packed){
  if(!packed)return null;
  if(packed.luts&&packed.topology)return packed; // Already an in-process scenePose
  if(packed.teach){
   if(packed.teach.luts)lutsById.set(packed.teach.luts.id,packed.teach.luts);
   if(packed.teach.topology)topologiesById.set(packed.teach.topology.id,packed.teach.topology);
   if(packed.teach.variants){
    for(const v of packed.teach.variants)variantsById.set(v.id,v);
   }
  }
  const luts=lutsById.get(packed.lutId),topology=topologiesById.get(packed.topologyId);
  if(!luts||!topology)return null;
  const furs=packed.furRefs.map(ref=>{
   const variants=new Array(11).fill(null);
   for(let v=0;v<11;v++){
    const vid=ref.variantIds[v];
    if(vid){
     const found=variantsById.get(vid);
     if(!found)return null;
     variants[v]=found;
    }
   }
   return {...ref,variants};
  });
  if(furs.some(f=>f===null))return null;
  return {
   luts,topology,furs,
   ballFurIds:packed.ballFurIds,
   paintFurIds:packed.paintFurIds,
   before:packed.before,
   lineFuzz:packed.lineFuzz,
   palette:packed.palette,
   colorMap:packed.colorMap,
   transparent253:packed.transparent253,
   texturedIrises:packed.texturedIrises,
   shellNoFur:packed.shellNoFur,
   shellNoLines:packed.shellNoLines,
   tau:packed.tau,radScale:packed.radScale,rotTau:packed.rotTau,
   surface:packed.surface,
   a:packed.a,b:packed.b,
  };
 };
}

// Reusable scratch for pose interpolation & primitive compilation (single-threaded per caller).
const interpTarget={
 frameBytes:new Uint8Array(FRAME_BYTES),
 points:new Uint8Array(MAX_BALLS*POINT_BYTES),
 state:new Uint8Array(STATE_BYTES),
 frame:null,
};
interpTarget.frame={bytes:interpTarget.frameBytes,field544:interpTarget.points};
const scratchXYZ=new Int32Array(3);
const scratchPaintRecord=new DataView(new ArrayBuffer(0x90));

function appendBresenhamSpans(x0,y0,x1,y1,surfHeight,spanList){
 // Exact integer walk in bottom-up DIB coordinates (x0, y0) -> (x1, y1),
 // emitting contiguous [xMin, xMax] intervals per top-down screenY.
 const dx=(x1-x0)|0,dy=(y1-y0)|0,ax=(Math.abs(dx)*2)|0,ay=(Math.abs(dy)*2)|0;
 const sx=dx>=0?1:-1,sy=dy>=0?1:-1;
 const minScreenY=surfHeight-1-Math.max(y0,y1),maxScreenY=surfHeight-1-Math.min(y0,y1);
 const rows=(maxScreenY-minScreenY+1)|0;
 if(rows<=0)return null;
 const mins=new Int16Array(rows).fill(32767),maxs=new Int16Array(rows).fill(-32768);
 let x=x0,y=y0;
 const visit=(px,py)=>{
  const syScreen=(surfHeight-1-py)|0,idx=(syScreen-minScreenY)|0;
  if(px<mins[idx])mins[idx]=px;
  if(px>maxs[idx])maxs[idx]=px;
 };
 if(ax>ay){
  let err=(ay-(ax>>1))|0;
  for(;;){
   visit(x,y);
   if(x===x1)break;
   if(err>=0){y=(y+sy)|0;err=(err-ax)|0;}
   x=(x+sx)|0;err=(err+ay)|0;
  }
 }else{
  let err=(ax-(ay>>1))|0;
  for(;;){
   visit(x,y);
   if(y===y1)break;
   if(err>=0){x=(x+sx)|0;err=(err-ay)|0;}
   y=(y+sy)|0;err=(err+ax)|0;
  }
 }
 let minX=32767,maxX=-32768;
 for(let r=0;r<rows;r++){
  if(mins[r]<minX)minX=mins[r];
  if(maxs[r]>maxX)maxX=maxs[r];
 }
 if(minX>maxX)return null;
 const spanBase=spanList.length>>1;
 for(let r=0;r<rows;r++)spanList.push((mins[r]-minX)|0,(maxs[r]-minX)|0);
 return {x0:minX,y0:minScreenY,w:(maxX-minX+1)|0,h:rows,spanBase};
}

export function compileBallzScenePrimitives(scenePose,t){
 if(!scenePose)return null;
 const {luts,topology,furs,ballFurIds,paintFurIds,before,palette,colorMap,surface,a,b}=scenePose;
 const {ox,oy,width:surfW,height:surfH}=surface;
 const count=topology.count,baseCount=topology.baseCount;

 const furById=new Map();
 for(const fur of furs)furById.set(fur.id,fur);

 // 1. Interpolate pose coordinates and bounds at t.
 interpolateBallzPose(t<1?a:b,b,t<1?t:1,interpTarget,true);
 const fd=new DataView(interpTarget.frameBytes.buffer),pd=new DataView(interpTarget.points.buffer),sd=new DataView(interpTarget.state.buffer);
 const lerp=(u,v)=>Math.round(u+(v-u)*(t<1?t:1));
 const bounds0=lerp((t<1?a:b).bounds.field0,b.bounds.field0);
 const bounds4=lerp((t<1?a:b).bounds.field4,b.bounds.field4);
 const bounds8=lerp((t<1?a:b).bounds.field8,b.bounds.field8);
 const boundsc=lerp((t<1?a:b).bounds.fieldc,b.bounds.fieldc);
 if(bounds0>=bounds8||bounds4>=boundsc)return null;

 const offsetX=(bounds0-fd.getInt16(0,true))|0;
 const offsetY=(bounds4-fd.getInt16(2,true))|0;

 // Clone mutable per-draw working buffers from pre-draw snapshot.
 const order=before.orderBefore.slice();
 const shades=before.shadesBefore.slice();
 const prevDepths=before.prevDepthsBefore.slice();
 const orientBytes=before.orientationsBefore.slice();
 const orientView=new DataView(orientBytes.buffer);
 const paintAngles=before.paintAnglesBefore.slice();
 const active=before.activeAddballs;
 const drawnFlags=new Uint8Array(count);
 const lineFlags=new Uint8Array(topology.lines.length);

 let rngCursor=0,fallbackRng=null;
 const nextRandom=()=>rngCursor<b.draws.length?b.draws[rngCursor++]:(fallbackRng??=new NativeRandom(0x5eed1234)).next();

 // Working fuzz vectors for connecting lines (cloning counts so mid-phase growth uses exact replay RNG).
 const fuzzCounts=before.fuzzCountsBefore.slice();
 const lineFuzz=scenePose.lineFuzz.map(arr=>arr?arr.slice():null);
 let scanCapacity=128;
 for(let f=1;f<8;f++)if(lineFuzz[f]&&lineFuzz[f].length>scanCapacity)scanCapacity=lineFuzz[f].length;

 // 2. Ballz::SortBalls (458310): bubble/insertion depth sort + shading hysteresis + iris/feet constraints.
 const tol=before.sortTolerance;
 for(let start=0,end=count-1;start<end;){
  let firstEx=-1,lastEx=-1,curDepth=0;
  for(let i=start;i<end;i++){
   const next=order[i+1],cur=order[i];
   const nextDepth=pd.getInt16(next*10+4,true);
   if(i===start)curDepth=pd.getInt16(cur*10+4,true);
   if(((nextDepth-curDepth)|0)>tol){
    if(lastEx<0)firstEx=i;
    order[i+1]=cur;order[i]=next;lastEx=i;
   }else curDepth=nextDepth;
  }
  if(lastEx<0)break;
  start=Math.max(0,firstEx-1);
  if(tol===0)end=lastEx;
 }
 const denominator=fd.getInt32(0x12c,true);
 if(topology.shadeFirst>=0&&topology.shadeSecond>=0&&denominator!==0){
  const midpoint=Math.trunc((pd.getInt16(topology.shadeSecond*10+4,true)+pd.getInt16(topology.shadeFirst*10+4,true))/2);
  const factor=topology.shadeScale*0.02+2.2;
  for(let i=0;i<count;i++){
   if(i>=baseCount&&active[i-baseCount]<=0)continue;
   const cur=(pd.getInt16(i*10+4,true)-midpoint)|0;
   let diff=(cur-prevDepths[i])|0;if(diff<0)diff=-diff|0;
   if(diff<=10)continue;
   let val=roundSort(Math.imul(cur,6)*factor/denominator);
   if(val>6)val=6;if(val<-6)val=-6;
   shades[i]=val;prevDepths[i]=cur;
  }
 }
 if(topology.headBall>=0&&topology.leftEye>=0&&topology.rightEye>=0&&topology.feetBalls[0]>=0){
  const inv=new Int32Array(count);
  for(let i=0;i<count;i++)inv[order[i]]=i;
  const swapOrder=(u,v)=>{const iu=inv[u],iv=inv[v];order[iu]=v;order[iv]=u;inv[u]=iv;inv[v]=iu;};
  for(const eye of [topology.rightEye,topology.leftEye]){
   if(pd.getInt16(eye*10+4,true)<pd.getInt16(topology.headBall*10+4,true)&&inv[eye]<inv[topology.headBall]){
    swapOrder(eye,topology.headBall);
   }
  }
  if(topology.feetActive){
   const seq=topology.feetBalls;
   for(let pass=0;pass<4;pass++)for(let j=0;j<pass;j++){
    const u=seq[j],v=seq[j+1];
    if(inv[u]>inv[v])swapOrder(u,v);
   }
  }
 }

 const colorMapView=nativeByteDataView(colorMap);
 const mapColor=c=>{
  const idx=c===255?244:c===0?245:c===8?7:c===9?248:c;
  return nativeColorTableByte(colorMapView,idx);
 };
 const shadeColor=(c,delta)=>{
  if(c<10||c>=150)return c;
  const band=Math.trunc((c-10)/10);
  return Math.max(band*10+10,Math.min(band*10+19,(c+delta)|0));
 };

 const instances=[];
 const spanList=[];

 // Resolve fur texture variant & UV origin for a circle (4643d0).
 function resolveCircleFur(furId,color,fuzz,size,angleObj){
  if(furId<0||scenePose.shellNoFur||color<10||color>=150)return null;
  const fur=furById.get(furId);
  if(!fur)return null;
  const slot=(color-10)%10;
  const bandVal=fur.collapseFlag?Math.trunc((color-10)/10):0;
  let shift=Math.imul((bandVal+1)|0,10);
  if(fur.ownBand<0)shift=(shift-10)|0;
  const selective=fur.ownBand>=0?1:0;
  const variant=fur.variants[slot]??fur.variants[10];
  if(!variant)return null;
  const extent=(fuzz+size)|0;
  let x=halfDown((fur.width-extent)|0),y=halfDown((fur.height-extent)|0);
  if(angleObj&&(angleObj.ax!==0||angleObj.ay!==0)){
   const cx=x,cy=y;
   const dx=Math.trunc(Math.imul(angleObj.ax,extent)/128),dy=Math.trunc(Math.imul(angleObj.ay,extent)/128);
   x=(x+dx)|0;y=(y+dy)|0;
   if(x<0&&fur.periodX>0){do{x=(x+fur.periodX)|0;}while(x<0);}
   while(((x+extent)|0)>fur.width&&fur.periodX>0)x=(x-fur.periodX)|0;
   if(y<0&&fur.periodY>0){do{y=(y+fur.periodY)|0;}while(y<0);}
   while(((y+extent)|0)>fur.periodY&&((y+extent)|0)>fur.height&&fur.periodY>0)y=(y-fur.periodY)|0;
   while(((y+extent)|0)>fur.height&&fur.periodY>0)y=(y-fur.periodY)|0;
   if(x!==((cx+dx)|0)||y!==((cy+dy)|0)){
    angleObj.ax=Math.trunc((((x-cx)|0)<<7)/extent)|0;
    angleObj.ay=Math.trunc((((y-cy)|0)<<7)/extent)|0;
   }
  }
  if(x<0||y<0||x+extent>fur.width||y+extent>fur.height)return null;
  return {variant,stride:fur.stride,shift,selective,originOffset:(Math.imul(fur.stride,y)+x)|0};
 }

 function prepareBallOrientation(index){
  if(!topology.orientFlags[index])return null;
  const basis=new Int32Array(9);
  basis[0]=256;basis[4]=256;basis[8]=256;
  const pOff=index*10;
  const r0=pd.getInt8(pOff+6),r1=pd.getInt8(pOff+7),r2=pd.getInt8(pOff+8);
  const isHead=topology.headFlags[index]&&(index<baseCount||active[index-baseCount]>0);
  const h0=sd.getInt32(0x54,true),h1=sd.getInt32(0x58,true),h2=sd.getInt32(0x5c,true);
  const yaw=sd.getInt32(0x40,true),pitch=sd.getInt32(0x48,true),roll=sd.getInt32(0x44,true),tilt=sd.getInt32(0x4c,true);
  for(let row=0;row<3;row++){
   scratchXYZ[0]=basis[row*3];scratchXYZ[1]=basis[row*3+1];scratchXYZ[2]=basis[row*3+2];
   if(r0!==0||r1!==0||r2!==0)rotateNativeAddedOffsetInPlace(scratchXYZ,r0,r1,r2);
   if(isHead&&(h0!==0||h1!==0||h2!==0))rotateHeadPointInPlace(scratchXYZ,h0,h1,h2);
   if(yaw!==0||pitch!==0||roll!==0||tilt!==0)rotateNativeActorPointInPlace(scratchXYZ,yaw,pitch,roll,tilt);
   basis[row*3]=scratchXYZ[0];basis[row*3+1]=scratchXYZ[1];basis[row*3+2]=scratchXYZ[2];
  }
  const base=index*52,old=base+16;
  // Row 2 of transpose(previous) * current gives (x, y, z) at stack +0x20/+0x24/+0x28.
  const col=old+8;
  const a0=orientView.getInt32(col,true),b0=orientView.getInt32(col+12,true),c0=orientView.getInt32(col+24,true);
  const dot=(x,y,z)=>Math.trunc(((Math.imul(a0,x)+Math.imul(b0,y)+Math.imul(c0,z))|0)/256);
  const rx=dot(basis[0],basis[3],basis[6]),ry=dot(basis[1],basis[4],basis[7]),rz=dot(basis[2],basis[5],basis[8]);
  const ang=(u,v)=>u===0&&v===0?0:nativeSignedRound(Math.atan2(u,v)*256/scenePose.tau);
  const dx=ang(rx,rz),dy=ang(ry,rz);
  orientView.setInt32(base,dx,true);
  orientView.setInt32(base+4,dy,true);
  const ax=(orientView.getInt32(base+8,true)+dx)|0;
  const ay=(orientView.getInt32(base+12,true)+dy)|0;
  orientView.setInt32(base+8,ax,true);
  orientView.setInt32(base+12,ay,true);
  for(let j=0;j<9;j++)orientView.setInt32(old+j*4,basis[j],true);
  return {
   get ax(){return orientView.getInt32(base+8,true);},
   set ax(v){orientView.setInt32(base+8,v,true);},
   get ay(){return orientView.getInt32(base+12,true);},
   set ay(v){orientView.setInt32(base+12,v,true);},
   dx,dy
  };
 }

 function emitCircle(pen,parentPen){
  let width=(pen.right-pen.left)|0;
  if(width<=1)return false;
  pen.fuzz=Math.max(0,Math.min(7,pen.fuzz|0));
  if(((width+pen.fuzz-1)|0)>127){
   const extent=(128-pen.fuzz)|0;
   const dx=(halfDown((pen.right+pen.left)|0)-halfDown(extent))|0;
   const dy=(halfDown((pen.bottom+pen.top)|0)-halfDown(extent))|0;
   pen.left=dx;pen.right=(extent+dx)|0;pen.top=dy;pen.bottom=(extent+dy)|0;
  }
  if(!parentPen){
   if(pen.left<(-ox|0)||pen.right>((surfW-ox)|0))return false;
   if(pen.top<(-oy|0)||pen.bottom>((surfH-oy)|0))return false;
  }
  const size=((pen.right-pen.left)-1)|0;
  if(size<=0)return false;

  if(!parentPen&&pen.mode===-3){
   // Highlight circle (467360): expands to 8 concentric untextured filled circles.
   const layers=[27,20,19,17,14,12,10];
   let l=pen.left,t0=pen.top,r=pen.right,b0=pen.bottom;
   emitCircle({left:l,top:t0,right:r,bottom:b0,fuzz:0,color:244,edge:244,mode:-1,furId:-1,angleObj:null},null);
   let amt=divideHighlight((r-l)|0,0x99999999,2);l=(l+amt)|0;t0=(t0+amt)|0;r=(r+amt)|0;b0=(b0+amt)|0;
   amt=divideHighlight((r-l)|0,0x99999999,1);l=(l-amt)|0;t0=(t0-amt)|0;r=(r+amt)|0;b0=(b0+amt)|0;
   for(let idx=0;idx<7;idx++){
    amt=divideHighlight((r-l)|0,0xd5555555,1);l=(l+amt)|0;t0=(t0+amt)|0;r=(r+amt)|0;b0=(b0+amt)|0;
    amt=divideHighlight((r-l)|0,0xd5555555,0);l=(l-amt)|0;t0=(t0-amt)|0;r=(r+amt)|0;b0=(b0+amt)|0;
    if(((b0-t0)|0)>1){
     const sub={left:l,top:t0,right:r,bottom:b0,fuzz:0,color:layers[idx],edge:layers[idx],mode:-1,furId:-1,angleObj:null};
     emitCircle(sub,null);
     l=sub.left;t0=sub.top;r=sub.right;b0=sub.bottom;
    }
   }
   return true;
  }

  const colorIdx=mapColor(pen.color);
  const edgeIdx=parentPen?(pen.edge<0?colorIdx:mapColor(pen.edge)):mapColor(pen.edge);
  const x0=(pen.left+ox)|0,y0=(pen.top+oy)|0;

  if(parentPen){
   const pSize=((parentPen.right-parentPen.left)-1)|0;
   const inset=Math.max(0,(parentPen.mode-1)|0);
   const pLeft=(parentPen.left+inset)|0,pTop=(parentPen.top+inset)|0;
   const pRight=(parentPen.right-inset)|0,pBottom=(parentPen.bottom-inset)|0;
   const skip=Math.max(0,(pTop-pen.top)|0),end=(size-Math.max(0,(pen.bottom-pBottom)|0))|0;
   if(end<=skip||pen.left>=pRight||pen.top>=pBottom||pen.right<=pLeft||pen.bottom<=pTop)return false;
   const fur=resolveCircleFur(pen.furId,pen.color,pen.fuzz,size,pen.angleObj);
   const thickness=(pen.mode-1)|0;
   // Bounding quad width expands by fuzz margin so fuzz-shifted rows never clip prematurely.
   const quadX=(x0-8)|0,quadW=(size+18)|0;
   instances.push(
    quadX,y0,quadW,size,
    SCENE_PRIM_CIRCLE|(pen.mode<<8),colorIdx,edgeIdx,thickness,
    pen.fuzz|(x0<<8),fur?fur.variant.id:-1,fur?(fur.shift|(fur.selective<<16)):0,fur?fur.originOffset:0,
    1,(parentPen.left+ox)|0,(parentPen.top+oy)|0,(pSize&255)|((parentPen.fuzz&7)<<8)|((inset&255)<<16),
    fur?fur.stride:0,0,0,0
   );
   return true;
  }

  if(pen.mode===-4){
   // Rotated circle / eyelid (4651e0): precompute exact per-row horizontal cut interval in spanList.
   const height=(pen.rotHeight-1)|0;
   if(height<1)return false;
   const rot=wrapAngle128((128-pen.rotation)|0),mag=Math.abs(rot);
   const tIdx=triangle(size);
   const spanBase=spanList.length>>1;
   let anyRow=false;
   if(mag<3||height>=size){
    const lim=Math.min(height,size);
    for(let screenRow=0;screenRow<size;screenRow++){
     const dibRow=(size-1-screenRow)|0;
     if(dibRow<lim){
      const sx=luts.offsets[pen.fuzz*8385+tIdx+dibRow],sw=luts.widths[tIdx+dibRow];
      if(sw>0){spanList.push(sx,(sx+sw-1)|0);anyRow=true;}else spanList.push(1,0);
     }else spanList.push(1,0);
    }
   }else if(mag>125){
    const startRow=Math.max(0,(size-height)|0);
    for(let screenRow=0;screenRow<size;screenRow++){
     const dibRow=(size-1-screenRow)|0;
     if(dibRow>=startRow){
      const sx=luts.offsets[pen.fuzz*8385+tIdx+dibRow],sw=luts.widths[tIdx+dibRow];
      if(sw>0){spanList.push(sx,(sx+sw-1)|0);anyRow=true;}else spanList.push(1,0);
     }else spanList.push(1,0);
    }
   }else{
    const radians=wrapAngle128((rot+64)|0)*scenePose.rotTau*0.00390625;
    const slope=-Math.tan(radians),center=size*0.5,dist=center-height;
    let inter=center-Math.cos(radians)*dist+(Math.sin(radians)*dist-center)*slope;
    const cuts=new Int32Array(size);
    for(let dibRow=0;dibRow<size;dibRow++){
     cuts[dibRow]=inter<0?-Math.floor(-inter+0.5):Math.floor(inter+0.5);
     inter+=slope;
    }
    for(let screenRow=0;screenRow<size;screenRow++){
     const dibRow=(size-1-screenRow)|0,cut=cuts[dibRow];
     const sx=luts.offsets[pen.fuzz*8385+tIdx+dibRow],sw=luts.widths[tIdx+dibRow];
     let s0=1,s1=0;
     if(rot>0&&rot<=128){
      if(cut<=size){
       if(cut<0){s0=sx;s1=(sx+sw-1)|0;}
       else if(cut>sx){const cnt=(sw-(cut-sx))|0;if(cnt>0){s0=cut;s1=(cut+cnt-1)|0;}}
       else{s0=sx;s1=(sx+sw-1)|0;}
      }
     }else if(cut>=0){
      if(cut>size){s0=sx;s1=(sx+sw-1)|0;}
      else{const cnt=Math.min(sw,(cut-sx)|0);if(cnt>0){s0=sx;s1=(sx+cnt-1)|0;}}
     }
     if(s0<=s1)anyRow=true;
     spanList.push(s0,s1);
    }
   }
   if(anyRow){
    const quadX=(x0-8)|0,quadW=(size+18)|0;
    instances.push(
     quadX,y0,quadW,size,
     SCENE_PRIM_SPAN,colorIdx,colorIdx,colorIdx,
     spanBase,-1,((-1+2)<<20),0,
     x0,0,0,0,
     0,0,0,0
    );
   }
   return true;
  }

  const thickness=(pen.mode-1)|0;
  const solidThick=pen.mode>=1&&size<=(thickness*2);
  const fur=solidThick?null:resolveCircleFur(pen.furId,pen.color,pen.fuzz,size,pen.angleObj);
  const quadX=(x0-8)|0,quadW=(size+19)|0;
  instances.push(
   quadX,y0,quadW,size,
   SCENE_PRIM_CIRCLE|(pen.mode<<8),colorIdx,edgeIdx,thickness,
   pen.fuzz|(x0<<8),fur?fur.variant.id:-1,fur?(fur.shift|(fur.selective<<16)):0,fur?fur.originOffset:0,
   0,0,0,0,
   fur?fur.stride:0,0,0,0
  );
  return true;
 }

 function emitConnectingLines(ballIndex){
  if(scenePose.shellNoLines||before.omitLines)return;
  const lStart=topology.ballLineStarts[ballIndex],lCount=topology.ballLineCounts[ballIndex];
  for(let k=0;k<lCount;k++){
   const id=topology.ballLineIds[lStart+k];
   if(lineFlags[id])continue;
   const L=topology.lines[id];
   if(!L)continue;
   if(L.groundedOnly&&(!drawnFlags[L.first]||!drawnFlags[L.second]))continue;
   lineFlags[id]=1;
   const first=L.first,second=L.second;
   if((first>=baseCount&&active[first-baseCount]<=0)||(second>=baseCount&&active[second-baseCount]<=0))continue;
   const r1=fd.getInt16(0x144+first*2,true),r2=fd.getInt16(0x144+second*2,true);
   if(topology.omitted[first]||topology.omitted[second]||r1<=0||r2<=0)continue;
   const x1=(offsetX+pd.getInt16(first*10,true)-1)|0,y1=(offsetY+pd.getInt16(first*10+2,true)-1)|0;
   const x2=(offsetX+pd.getInt16(second*10,true)-1)|0,y2=(offsetY+pd.getInt16(second*10+2,true)-1)|0;
   if(x1===x2&&y1===y2)continue;
   const d1=Math.min(r1*2-1,127),d2=Math.min(r2*2-1,127);
   const w1=Math.trunc(Math.imul(L.pct1,d1)/100),w2=Math.trunc(Math.imul(L.pct2,d2)/100);
   if(w1<1&&w2<1)continue;
   const pw1=Math.max(w1,1),pw2=Math.max(w2,1);
   let lineColor=L.color;
   const avgShade=Math.trunc(((shades[second]+shades[first])|0)/2);
   let furId=-1;
   if(lineColor>=0&&!before.lineColorFlags[first]&&!before.lineColorFlags[second]){
    lineColor=shadeColor(lineColor,avgShade);
   }else{
    const sel=lineColor===-1?first:second;
    lineColor=shadeColor(topology.colors[sel],avgShade);
    if(!scenePose.shellNoFur&&lineColor>=10&&lineColor<150)furId=ballFurIds[sel];
   }
   const fuzz=Math.max(0,Math.min(7,L.fuzz|0));
   const dx=(x1-x2)|0,dy=(y2-y1)|0,len=2*Math.sqrt((Math.imul(dx,dx)+Math.imul(dy,dy))|0);
   const ax=nativeSignedRound(Math.imul((pw1-1)|0,dx)/len),ay=nativeSignedRound(Math.imul((pw1-1)|0,dy)/len);
   const bx=nativeSignedRound(Math.imul((pw2-1)|0,dx)/len),by=nativeSignedRound(Math.imul((pw2-1)|0,dy)/len);
   const cx=[(x1-ay)|0,(x1+ay)|0,(x2+by)|0,(x2-by)|0];
   const cy=[(y1-ax)|0,(y1+ax)|0,(y2+bx)|0,(y2-bx)|0];
   const surfSpanW=(surfW-ox)|0,clampL=(Math.trunc(fuzz/2)-ox)|0;
   const clampR=(Math.trunc(fuzz/2)-fuzz+surfSpanW-1)|0,clampT=(-oy)|0,clampB=(surfH-oy-1)|0;
   for(let j=0;j<4;j++){
    cx[j]=Math.max(clampL,Math.min(clampR,cx[j]));
    cy[j]=Math.max(clampT,Math.min(clampB,cy[j]));
   }
   let minX=cx[0],maxX=cx[0],minY=cy[0],maxY=cy[0];
   for(let j=1;j<4;j++){
    if(cx[j]<minX)minX=cx[j];if(cx[j]>maxX)maxX=cx[j];
    if(cy[j]<minY)minY=cy[j];if(cy[j]>maxY)maxY=cy[j];
   }
   if(maxX-minX<=0&&maxY-minY<=0)continue;
   const polyX0=(minX-Math.trunc(fuzz/2))|0,polyY0=minY;
   const polyW=(maxX-minX+fuzz+1)|0,polyH=(maxY-minY+1)|0;
   for(let j=0;j<4;j++){cx[j]=(cx[j]-polyX0)|0;cy[j]=(cy[j]-polyY0)|0;}

   let fur=null,furShift=0,furSelective=0,furOrigin=0,furVariantId=-1,furStride=0;
   if(furId>=0){
    fur=furById.get(furId);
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

   if(scanCapacity<polyH)scanCapacity=Math.max(polyH,scanCapacity*2);
   const rowStart=new Int32Array(polyH).fill(32767),rowEnd=new Int32Array(polyH).fill(-32768);
   const visit=(px,py)=>{if(px<rowStart[py])rowStart[py]=px;if(px>rowEnd[py])rowEnd[py]=px;};
   for(let j=3;j>=0;j--){
    const other=j>0?j-1:3;
    let px=cx[j],py=cy[j];const tx=cx[other],ty=cy[other];
    const edx=Math.abs(tx-px)*2,edy=Math.abs(ty-py)*2,sx=tx>=px?1:-1,sy=ty>=py?1:-1;
    visit(px,py);
    if(py===ty&&edx>2){visit(tx,py);continue;}
    if(edx>edy){
     let err=edy-edx/2;
     while(px!==tx){if(err>=0){py+=sy;err-=edx;}px+=sx;err+=edy;visit(px,py);}
    }else{
     let err=edx-edy/2;
     while(py!==ty){if(err>=0){px+=sx;err-=edy;}py+=sy;err+=edx;visit(px,py);}
    }
   }
   if(fuzz>0){
    const oldCnt=fuzzCounts[fuzz];
    if(oldCnt<polyH){
     const wanted=scanCapacity;
     const grown=new Int32Array(wanted);
     if(lineFuzz[fuzz])grown.set(lineFuzz[fuzz].subarray(0,Math.min(oldCnt,lineFuzz[fuzz].length)));
     for(let j=oldCnt;j<wanted;j++){
      const sample=nextRandom();
      grown[j]=(sample>>2)%(fuzz+1)-Math.trunc(fuzz/2);
     }
     lineFuzz[fuzz]=grown;
     fuzzCounts[fuzz]=wanted;
    }
    const fArr=lineFuzz[fuzz];
    for(let y=polyH-1;y>=0;y--){
     const sh=fArr[y]|0;
     rowStart[y]=(rowStart[y]+sh)|0;
     rowEnd[y]=(rowEnd[y]+sh)|0;
    }
   }

   const fillIdx=mapColor(lineColor);
   const leftIdx=L.leftColor<0?fillIdx:mapColor(L.leftColor);
   const rightIdx=L.rightColor<0?fillIdx:mapColor(L.rightColor);
   const mode=L.mode;
   if(mode===-1||mode===0||mode===1){
    const spanBase=spanList.length>>1;
    let minSpan=32767,maxSpan=-32768;
    for(let r=0;r<polyH;r++){
     spanList.push(rowStart[r],rowEnd[r]);
     if(rowStart[r]<=rowEnd[r]){
      if(rowStart[r]<minSpan)minSpan=rowStart[r];
      if(rowEnd[r]>maxSpan)maxSpan=rowEnd[r];
     }
    }
    if(minSpan<=maxSpan){
     const baseScreenX=(polyX0+ox)|0,baseScreenY=(polyY0+oy)|0;
     const qx=(baseScreenX+minSpan)|0,qw=(maxSpan-minSpan+1)|0;
     instances.push(
      qx,baseScreenY,qw,polyH,
      SCENE_PRIM_SPAN,fillIdx,leftIdx,rightIdx,
      spanBase,furVariantId,(furShift&0xffff)|(furSelective<<16)|(((mode+2)&7)<<20),furOrigin,
      baseScreenX,polyH,0,0,
      furStride,0,0,0
     );
    }
   }
   if(mode===1){
    for(const [aIdx,bIdx,colIdx] of [[0,3,leftIdx],[1,2,rightIdx]]){
     const dx0=(cx[aIdx]+ox+polyX0)|0,dy0=(surfH-((cy[aIdx]+oy+polyY0)|0)-1)|0;
     const dx1=(cx[bIdx]+ox+polyX0)|0,dy1=(surfH-((cy[bIdx]+oy+polyY0)|0)-1)|0;
     const seg=appendBresenhamSpans(dx0,dy0,dx1,dy1,surfH,spanList);
     if(seg){
      instances.push(
       seg.x0,seg.y0,seg.w,seg.h,
       SCENE_PRIM_SPAN,colIdx,colIdx,colIdx,
       seg.spanBase,-1,((-1+2)<<20),0,
       seg.x0,0,0,0,
       0,0,0,0
      );
     }
    }
   }
  }
 }

 // 3. Main Ballz back-to-front draw traversal (459140).
 let paintAngleCursor=0;
 // Pre-index paintAngle offsets per ball so skipped balls advance paintAngleCursor accurately.
 const ballPaintAngleOffsets=new Int32Array(count);
 for(let i=0;i<count;i++){
  ballPaintAngleOffsets[i]=paintAngleCursor;
  paintAngleCursor+=topology.ballPaintCounts[i]*2;
 }

 let penHasAnglePtr=false;
 for(let pos=0;pos<count;pos++){
  const index=order[pos];
  if(index>=baseCount&&active[index-baseCount]<=0)continue;
  const isEye=index===topology.leftEye||index===topology.rightEye;
  if(index===topology.leftIris||index===topology.rightIris)continue;
  if(topology.omitted[index])continue;
  const radius=fd.getInt16(0x144+index*2,true);
  if(radius<=0||topology.categories[index]===14)continue;

  const px=(offsetX+pd.getInt16(index*10,true))|0,py=(offsetY+pd.getInt16(index*10+2,true))|0;
  if(topology.ballLineCounts[index]>0)emitConnectingLines(index);

  const exp=isEye?sd.getInt32(0x78,true):0;
  let color=topology.colors[index];
  if(!isEye)color=shadeColor(color,shades[index]);
  const ballFur=ballFurIds[index];
  let angleObj=null;
  // 458740: pen.field30 is cleared when a valid fur ball has orientFlag == 0,
  // set when orientFlag != 0, and left untouched when texture is absent or out of range.
  if(ballFur>=0&&color>=10&&color<150){
   if(topology.orientFlags[index]){
    angleObj=prepareBallOrientation(index);
    penHasAnglePtr=true;
   }else{
    penHasAnglePtr=false;
   }
  }
  if(scenePose.shellNoFur)angleObj=null;

  const parentPen={
   left:(px-radius-exp)|0,top:(py-radius-exp)|0,
   right:(px+radius+exp)|0,bottom:(py+radius+exp)|0,
   fuzz:topology.fuzzes[index],color,edge:topology.edgeColors[index],
   mode:topology.outlines[index],furId:ballFur,angleObj
  };
  const rendered=emitCircle(parentPen,null);
  if(rendered){
   // PaintBalls (458b70): traverse backwards count - 1 .. 0.
   const pCount=topology.ballPaintCounts[index],pSize=((parentPen.right-parentPen.left)-1)|0;
   if(pCount>0&&pSize>=4){
    const pStart=topology.ballPaintStarts[index],angBase=ballPaintAngleOffsets[index];
    const pOff=index*10,r0=pd.getInt8(pOff+6),r1=pd.getInt8(pOff+7),r2=pd.getInt8(pOff+8);
    const isHead=topology.headFlags[index]&&(index<baseCount||active[index-baseCount]>0);
    const h0=sd.getInt32(0x54,true),h1=sd.getInt32(0x58,true),h2=sd.getInt32(0x5c,true);
    const yaw=sd.getInt32(0x40,true),pitch=sd.getInt32(0x48,true),roll=sd.getInt32(0x44,true),tilt=sd.getInt32(0x4c,true);
    const centerX=halfDown((parentPen.right+parentPen.left)|0),centerY=halfDown((parentPen.bottom+parentPen.top)|0);
    for(let r=pCount-1;r>=0;r--){
     const P=topology.paints[pStart+r];
     const diameter=Math.trunc(Math.imul(P.sizePct,pSize)/100)|0;
     scratchPaintRecord.setFloat64(0,P.nx,true);
     scratchPaintRecord.setFloat64(8,P.ny,true);
     scratchPaintRecord.setFloat64(16,P.nz,true);
     writeNativePaintOffsets(scratchPaintRecord,halfDown(pSize),round87);
     scratchXYZ[0]=scratchPaintRecord.getInt32(0x28,true);
     scratchXYZ[1]=scratchPaintRecord.getInt32(0x2c,true);
     scratchXYZ[2]=scratchPaintRecord.getInt32(0x30,true);
     rotateNativeAddedOffsetInPlace(scratchXYZ,r0,r1,r2);
     if(isHead)rotateHeadPointInPlace(scratchXYZ,h0,h1,h2);
     rotateNativeActorPointInPlace(scratchXYZ,yaw,pitch,roll,tilt);
     let pColor=P.color;
     if(P.overrideSlot>=0&&before.colorOverrides&&P.overrideSlot<before.colorOverrides.length){
      const ov=before.colorOverrides[P.overrideSlot];
      if(ov>=0)pColor=ov;
     }
     pColor=shadeColor(pColor,shades[index]);
     let pFurId=-1,pAngleObj=null;
     if(P.texIndex>=0&&P.texIndex<paintFurIds.length){
      pFurId=paintFurIds[P.texIndex];
      if(pFurId>=0&&pColor>=10&&pColor<150){
       const idxAng=angBase+r*2;
       if(penHasAnglePtr){
        paintAngles[idxAng]=(paintAngles[idxAng]+orientView.getInt32(index*52,true))|0;
        paintAngles[idxAng+1]=(paintAngles[idxAng+1]+orientView.getInt32(index*52+4,true))|0;
       }
       pAngleObj={
        get ax(){return paintAngles[idxAng];},set ax(v){paintAngles[idxAng]=v;},
        get ay(){return paintAngles[idxAng+1];},set ay(v){paintAngles[idxAng+1]=v;}
       };
      }
     }
     let extent=(diameter+1)|0;
     const halfRad=scratchPaintRecord.getInt32(0x20,true);
     if(P.projected){
      if(scratchXYZ[2]>=0)continue;
      if(halfRad===0)continue;
      const dist=Math.min(halfRad,(-scratchXYZ[2])|0);
      const projDiam=Math.trunc(Math.imul(diameter,dist)/halfRad)|0;
      if(projDiam<=1)continue;
      extent=(projDiam+1)|0;
     }
     const ownHalf=halfDown(extent);
     let left=(centerX-ownHalf)|0,top=(centerY-ownHalf)|0,right=(extent+left)|0,bottom=(extent+top)|0;
     let mx=scratchXYZ[0],my=scratchXYZ[1];
     if(scratchXYZ[2]>0){
      if(mx===0&&my===0)continue;
      const len=Math.sqrt((Math.imul(mx,mx)+Math.imul(my,my))|0),rad=(halfRad+scratchXYZ[2])|0;
      my=round87(Math.imul(my,rad)/len);mx=round87(Math.imul(mx,rad)/len);
     }
     left=(left+mx)|0;right=(right+mx)|0;top=(top+my)|0;bottom=(bottom+my)|0;
     emitCircle({left,top,right,bottom,fuzz:P.fuzz,color:pColor,edge:P.edgeColor,mode:P.outline,furId:pFurId,angleObj:pAngleObj},parentPen);
    }
   }

   // Iris & Eyelid (459ba0).
   if(isEye){
    const isRight=index===topology.rightEye,irisIdx=isRight?topology.rightIris:topology.leftIris;
    if(irisIdx>=0&&irisIdx<count){
     let closure=Math.max(0,Math.min(100,sd.getInt32(isRight?0x74:0x70,true)));
     let idxDx=(pd.getInt16(irisIdx*10,true)-pd.getInt16(index*10,true))|0;
     let idxDy=(pd.getInt16(irisIdx*10+2,true)-pd.getInt16(index*10+2,true))|0;
     const pupilMode=sd.getInt32(0x88,true);
     if(pupilMode===2){idxDx=0;idxDy=0;}
     else{
      if(pupilMode===1){idxDx=(idxDx+sd.getInt32(0x80,true))|0;idxDy=(idxDy+sd.getInt32(0x84,true))|0;}
      if(idxDx||idxDy){
       const len=Math.sqrt((Math.imul(idxDx,idxDx)+Math.imul(idxDy,idxDy))|0);
       if(len>radius){idxDx=Math.trunc(idxDx*radius/len)|0;idxDy=Math.trunc(idxDy*radius/len)|0;}
      }
     }
     const irisRad=fd.getInt16(0x144+irisIdx*2,true);
     const irisColor=topology.colors[irisIdx];
     const irisFur=scenePose.texturedIrises?ballFurIds[irisIdx]:-1;
     const irisAngle=(irisFur>=0&&!scenePose.shellNoFur&&irisColor>=10&&irisColor<150)?prepareBallOrientation(irisIdx):null;
     let placeX=idxDx,placeY=idxDy;
     let lidHeight=0,lidRot=0;
     if(closure>0){
      const eyeBasis=(bi,vec)=>{
       const o=bi*10;
       rotateNativeAddedOffsetInPlace(vec,pd.getInt8(o+6),pd.getInt8(o+7),pd.getInt8(o+8));
       if(topology.headFlags[bi]&&(bi<baseCount||active[bi-baseCount]>0)){
        rotateHeadPointInPlace(vec,sd.getInt32(0x54,true),sd.getInt32(0x58,true),sd.getInt32(0x5c,true));
       }
       rotateNativeActorPointInPlace(vec,sd.getInt32(0x40,true),sd.getInt32(0x48,true),sd.getInt32(0x44,true),sd.getInt32(0x4c,true));
      };
      const avgVec=v=>{
       const o=[v[0],v[1],v[2]];
       eyeBasis(topology.rightEye,v);eyeBasis(topology.leftEye,o);
       for(let a2=0;a2<3;a2++){const s2=(v[a2]+o[a2])|0;v[a2]=((s2-(s2>>31))|0)>>1;}
      };
      const up=[0,256,0],across=[256,0,0];
      avgVec(up);avgVec(across);
      const ang=(u,v)=>u===0&&v===0?0:nativeSignedRound(Math.atan2(u,v)*256/scenePose.tau);
      const vlen=v=>nativeSignedRound(Math.sqrt((Math.imul(v[0],v[0])+Math.imul(v[1],v[1]))|0));
      const tilt=ang(up[2],vlen(up))<<2,mag=Math.abs(tilt);
      let rot;
      if(mag<=64)rot=-ang(up[0],up[1]);
      else if(mag>=192)rot=ang(across[1],across[0]);
      else rot=Math.trunc(((Math.imul(ang(across[1],across[0]),mag)-Math.imul(ang(up[0],up[1]),256-mag))|0)/256);
      const rem=100-closure;
      const slant=Math.trunc(Math.imul(isRight?sd.getInt32(0x60,true):(-sd.getInt32(0x64,true))|0,rem)/100);
      if(Math.abs(slant)>9)rot=(rot+slant)|0;
      else{
       const incl=ang(across[2],vlen(across));
       const corr=(Math.trunc(Math.imul(((slant>0?incl:-incl)+27)|0,slant)/27)-Math.trunc(incl/3))|0;
       rot=(rot+corr)|0;
       if(corr>0)closure=nativeSignedRound((Math.imul(Math.imul(Math.abs(Math.imul(corr,3)),rem),rem)*Math.fround(0.0000015625)+1)*closure);
      }
      closure=Math.max(1,Math.min(100,(closure+Math.trunc(Math.imul(100-closure,tilt)/256))|0));
      lidRot=normalizePetzAngle(rot);
      lidHeight=Math.trunc(Math.imul((parentPen.bottom-parentPen.top)|0,closure)/100);
      const rads=lidRot*scenePose.radScale,s=Math.sin(rads),nc=-Math.cos(rads);
      const sh=-(lidHeight-radius+idxDy*nc+idxDx*s);
      if(sh<0){placeX=(idxDx+nativeSignedRound(sh*s))|0;placeY=(idxDy+nativeSignedRound(sh*nc))|0;}
     }
     emitCircle({
      left:(px+placeX-irisRad)|0,top:(py+placeY-irisRad)|0,
      right:(px+placeX+irisRad)|0,bottom:(py+placeY+irisRad)|0,
      fuzz:topology.irisFuzzes[irisIdx],color:irisColor,edge:topology.edgeColors[irisIdx],
      mode:topology.outlines[irisIdx],furId:irisFur,angleObj:irisAngle
     },parentPen);
     if(closure>0){
      emitCircle({
       left:parentPen.left,top:parentPen.top,right:parentPen.right,bottom:parentPen.bottom,
       fuzz:0,color:topology.eyelidColor,edge:244,mode:-4,furId:-1,angleObj:null,
       rotHeight:lidHeight,rotation:lidRot
      },null);
     }
    }
   }

   // Whiskers (458f00 / 467e50 / 467bf0).
   const wCount=topology.ballWhiskerCounts[index];
   if(wCount>0){
    const wStart=topology.ballWhiskerStarts[index];
    const tickField=sd.getInt32(4,true);
    const x0=px,y0=py;
    const minWX=(-ox)|0,maxWX=(surfW-ox)|0,minWY=(-oy)|0,maxWY=(surfH-oy)|0;
    for(let w=0;w<wCount;w++){
     const W=topology.whiskers[wStart+w];
     let x1=(offsetX+pd.getInt16(W.target*10,true))|0,y1=(offsetY+pd.getInt16(W.target*10+2,true))|0;
     if(x0===x1&&y0===y1)continue;
     if(tickField%6===0){
      const jitter=nativeWhiskerChoice(nextRandom())-3;
      const wdx=(x0-x1)|0,wdy=(y1-y0)|0,denom=2*Math.sqrt((Math.imul(wdx,wdx)+Math.imul(wdy,wdy))|0);
      const offY=nativeSignedRound(Math.imul(wdx,jitter)/denom),offX=nativeSignedRound(Math.imul(wdy,jitter)/denom);
      x1=(x1+offX)|0;y1=(y1+offY)|0;
     }
     if(x0<minWX||x0>=maxWX||y0<minWY||y0>=maxWY||x1<minWX||x1>=maxWX||y1<minWY||y1>=maxWY)continue;
     const wCol=W.color&255;
     if(scenePose.transparent253&&wCol===253)continue;
     const seg=appendBresenhamSpans((x0+ox)|0,(surfH-((y0+oy)|0)-1)|0,(x1+ox)|0,(surfH-((y1+oy)|0)-1)|0,surfH,spanList);
     if(seg){
      instances.push(
       seg.x0,seg.y0,seg.w,seg.h,
       SCENE_PRIM_SPAN,wCol,wCol,wCol,
       seg.spanBase,-1,((-1+2)<<20),0,
       seg.x0,0,0,0,
       0,0,0,0
      );
     }
    }
   }
  }

  drawnFlags[index]=1;
  if(topology.linesAfter[index]&&topology.ballLineCounts[index]>0)emitConnectingLines(index);
 }

 const primCount=(instances.length/SCENE_INSTANCE_STRIDE)|0;
 if(primCount===0)return null;
 let minX=surfW,minY=surfH,maxX=0,maxY=0;
 for(let i=0;i<instances.length;i+=SCENE_INSTANCE_STRIDE){
  const ix=instances[i],iy=instances[i+1],iw=instances[i+2],ih=instances[i+3];
  if(ix<minX)minX=ix;if(iy<minY)minY=iy;
  if(ix+iw>maxX)maxX=ix+iw;if(iy+ih>maxY)maxY=iy+ih;
 }
 minX=Math.max(0,minX);minY=Math.max(0,minY);
 maxX=Math.min(surfW,maxX);maxY=Math.min(surfH,maxY);
 if(minX>=maxX||minY>=maxY)return null;

 return {
  left:minX,top:minY,width:(maxX-minX)|0,height:(maxY-minY)|0,
  primCount,
  instances:new Int32Array(instances),
  spans:new Int16Array(spanList),
  palette,transparent253:scenePose.transparent253,
  luts,furs
 };
}

// Pure-integer CPU reference evaluator over compiled primitives, matching the
// GLSL ES 3.00 fragment shader pixel for pixel. Used for startup/live checks
// and Canvas2D fallback when WebGL2 is unavailable or context-lost.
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
  const qx=instances[b],qy=instances[b+1],qw=instances[b+2],qh=instances[b+3];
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
 const compiled=compileBallzScenePrimitives(scenePose,t);
 if(!compiled)return null;
 const out=rasterizeCompiledBallzSceneCpu(compiled,displayDx,displayDy);
 if(out)out.t=t;
 return out;
}
