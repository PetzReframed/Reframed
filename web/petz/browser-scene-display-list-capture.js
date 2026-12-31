// Worker-side Ballz scene display-list capture and static table extraction.
// Captures pre-draw Ballz state, immutable circle LUTs, breed topology, fur
// variant textures and versioned palette/fuzz/binding tables without heap copies.

import {nativeByteDataView,nativeRuntimeMemoryFor,nativeRuntimeSpan} from '../shared/native-runtime-memory.js';
import {NATIVE_HEAD_FLAGS} from './native-base-ball-sizes.js';
import {NATIVE_TEXTURE_REMAP,NATIVE_TEXTURE_BAND_REMAP} from './native-texture-images.js';
import {BALLZ_POSE_SIZES} from './browser-ballz-pose-interpolation.js';

const {STATE_BYTES,MAX_BALLS}=BALLZ_POSE_SIZES;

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
const EMPTY_FUR_TABLE=Object.freeze([]);

const lutCache=new WeakMap();
const topologyCache=new WeakMap();
const furPixelIds=new WeakMap();
const synthesizedFurVariants=new WeakMap();
const textureRecordCache=new WeakMap();
const textureDataRecordCache=new WeakMap();
const paletteCache=new WeakMap();
const colorMapCache=new WeakMap();
const lineFuzzCache=new WeakMap();
const furBindingsCache=new WeakMap();
const actorIds=new WeakMap();

let nextLutId=1,nextTopologyId=1,nextFurId=1;
let nextPaletteId=1,nextColorMapId=1,nextLineFuzzId=1,nextFurBindingsId=1,nextActorId=1;

const scratchBallFurIds=new Int32Array(MAX_BALLS);
const scratchPaintFurIds=[];
const scratchFuzzBytes=new Array(8).fill(null);
const scratchFuzzCounts=new Int32Array(8);
const scratchFurMap=new Map();
const scratchSeenTextures=new Map();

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

function directSpanFor(mem,value){
 if(!value||typeof value!=='object')return null;
 const s=nativeRuntimeSpan(value);
 if(!s||s.life.freed||s.memory!==mem||!s.direct()||(s.bytes.byteOffset&3)!==0)return null;
 return s;
}

function readSpanPointer(span,mem,value,offset){
 if(span!==null&&!span.life.freed&&span.direct()){
  const at=span.offset+offset;
  if(offset>=0&&offset+4<=span.length&&(at&3)===0){
   const word=span.data.getUint32(at,true);
   return span.resolveWord?span.resolveWord(word):span.resolvePointer(word);
  }
 }
 return mem.readPointer(value,offset);
}

export function buildFurLookup(furs){
 if(!furs||furs.length===0)return EMPTY_FUR_TABLE;
 let maxId=-1;
 for(let i=0;i<furs.length;i++){
  const id=furs[i].id;
  if(id>maxId)maxId=id;
 }
 if(maxId>=0&&maxId<4096){
  const table=new Array(maxId+1);
  for(let i=0;i<furs.length;i++)table[furs[i].id]=furs[i];
  return table;
 }
 const map=new Map();
 for(let i=0;i<furs.length;i++)map.set(furs[i].id,furs[i]);
 return map;
}

export function canCaptureBallzScenePose(world,heap,ballz,destination,stateBytes){
 if(!world||!heap||!ballz||!destination||!(stateBytes instanceof Uint8Array)||stateBytes.length<STATE_BYTES)return false;
 if(stateBytes[0xe8]!==0||world.nativePetPalettes?.parts)return false;
 for(let i=0;i<STOCK_DRAW_HOOKS.length;i++)if(world[STOCK_DRAW_HOOKS[i]]!==undefined)return false;
 if(!(world.global663530 instanceof Uint8Array)||world.global663530.length<8385)return false;
 if(!world.global663328||!world.global663388||!world.global662cd8||!world.global6634a0)return false;
 const destSpan=directSpanFor(heap,destination);
 const destTable=readSpanPointer(destSpan,heap,destination,0);
 if(destTable?.address!==0x5aa34c)return false;
 if(destSpan!==null){
  if(destSpan.length<0x9c||destSpan.data.getInt32(destSpan.offset+8,true)!==24)return false;
 }else{
  const destBytes=heap.bytes(destination);
  if(!(destBytes instanceof Uint8Array)||destBytes.length<0x9c)return false;
  if(nativeByteDataView(destBytes).getInt32(8,true)!==24)return false;
 }
 const model=ballz.field184;
 if(!model)return false;
 const modelSpan=directSpanFor(heap,model);
 if(modelSpan!==null){
  if(modelSpan.length<0x1e270)return false;
  const md=modelSpan.data,mo=modelSpan.offset;
  if(md.getInt32(mo+0x3224,true)!==0||md.getInt32(mo+0x3228,true)!==0)return false;
 }else{
  const modelBytes=heap.bytes(model);
  if(!(modelBytes instanceof Uint8Array)||modelBytes.length<0x1e270)return false;
  const md=nativeByteDataView(modelBytes);
  if(md.getInt32(0x3224,true)!==0||md.getInt32(0x3228,true)!==0)return false;
 }
 const baseCount=ballz.field150|0,addCount=ballz.field10c0|0,total=(baseCount+addCount)|0;
 if(baseCount<0||addCount<0||total<=0||total>MAX_BALLS)return false;
 // Reject draws with active stacked AlpoSprite attachments (slot 0x70) so held toys use full actor draw.
 const stateSpan=directSpanFor(heap,stateBytes);
 let retained=null;
 if(stateSpan!==null){
  retained=readSpanPointer(stateSpan,heap,stateBytes,0xe4);
 }else{
  const statePtrOwner=heap.owner(stateBytes);
  if(statePtrOwner){
   const stateOffset=stateBytes.byteOffset-statePtrOwner.byteOffset;
   retained=heap.readPointer(statePtrOwner,stateOffset+0xe4);
  }
 }
 if(!nil(retained)){
  const retSpan=directSpanFor(heap,retained);
  if(!nil(readSpanPointer(retSpan,heap,retained,0x18)))return false;
  const rCount=retSpan!==null&&retSpan.length>=8
   ?retSpan.data.getInt32(retSpan.offset+4,true)
   :nativeByteDataView(heap.bytes(retained)).getInt32(4,true);
  const rows=readSpanPointer(retSpan,heap,retained,0);
  if(!nil(rows)&&rCount>0){
   const lim=Math.min(total,rCount);
   const rowsSpan=directSpanFor(heap,rows);
   if(rowsSpan!==null&&(rowsSpan.offset&3)===0&&rowsSpan.offset+lim*16<=rowsSpan.bytes.length){
    const rd=rowsSpan.data,rBase=rowsSpan.offset,resolve=rowsSpan.resolveWord??rowsSpan.resolvePointer;
    for(let i=0;i<lim;i++){
     if(!nil(resolve(rd.getUint32(rBase+i*16+12,true))))return false;
    }
   }else{
    const rOwner=heap.owner(rows),rBase=heap.bytes(rows).byteOffset-rOwner.byteOffset;
    for(let i=0;i<lim;i++){
     if(!nil(heap.readPointer(rOwner,rBase+i*16+12)))return false;
    }
   }
  }
 }
 return true;
}

const nullForPrecheck=null;
export function captureBallzScenePoseBefore(world,heap,ballz,state){
 try{
  const stateBytes=heap.bytes(state);
  if(!canCaptureBallzScenePose(world,heap,ballz,nullForPrecheck,stateBytes)){
   // Destination is checked explicitly below when provided by caller.
  }
 }catch{/* handled below */}
 return null;
}

export function extractCircleLuts(world,heap){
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

export function extractModelTopology(heap,model,baseCount,addCount){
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
 const ballPaintAngleOffsets=new Int32Array(count);
 const paintBallIndices=[];
 const paints=[];
 let totalPaintAngles=0;
 let maxPaintTexIndex=-1;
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
  ballPaintAngleOffsets[i]=totalPaintAngles;
  if(pCount>0){
   paintBallIndices.push(i);
   totalPaintAngles+=pCount*2;
   const storage=heap.readPointer(model,0x8e4+i*20);
   if(nil(storage))return null;
   const sb=heap.bytes(storage),sd=nativeByteDataView(sb);
   for(let r=0;r<pCount;r++){
    const b=r*0x90;
    const nx=sd.getFloat64(b,true),ny=sd.getFloat64(b+8,true),nz=sd.getFloat64(b+16,true);
    const texIndex=sd.getInt32(b+0x34,true);
    if(texIndex>maxPaintTexIndex)maxPaintTexIndex=texIndex;
    paints.push({
     nx,ny,nz,norm:Math.sqrt(nx*nx+ny*ny+nz*nz),
     sizePct:sd.getInt32(b+0x18,true),texIndex,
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
  ballPaintAngleOffsets:sharedCopy(Int32Array,ballPaintAngleOffsets),
  paintBallIndices:sharedCopy(Int16Array,paintBallIndices),
  totalPaintAngles,
  maxPaintTexIndex,
  paints,
  ballWhiskerStarts:sharedCopy(Int32Array,ballWhiskerStarts),
  ballWhiskerCounts:sharedCopy(Int16Array,ballWhiskerCounts),
  whiskers
 };
 if(!byCounts){byCounts=new Map();topologyCache.set(modelBytes,byCounts);}
 byCounts.set(key,topology);
 return topology;
}

export function snapshotBallzSceneBeforeDraw(world,heap,ballz,destination,state){
 let stateBytes,ballzBytes;
 try{
  stateBytes=heap.bytes(state);
  ballzBytes=heap.bytes(ballz);
 }catch{return null;}
 if(!canCaptureBallzScenePose(world,heap,ballz,destination,stateBytes))return null;
 if(!(ballzBytes instanceof Uint8Array)||ballzBytes.length<0xaa20+MAX_BALLS*4)return null;
 const baseCount=ballz.field150|0,addCount=ballz.field10c0|0,count=(baseCount+addCount)|0;
 const model=ballz.field184;
 const topology=extractModelTopology(heap,model,baseCount,addCount);
 if(!topology)return null;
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
 const paintBallIndices=topology.paintBallIndices;
 const paintAnglesBefore=new Int32Array(topology.totalPaintAngles);
 let maxOverride=-1,paCursor=0;
 const modelSpan=paintBallIndices.length>0?directSpanFor(heap,model):null;
 for(let k=0;k<paintBallIndices.length;k++){
  const i=paintBallIndices[k];
  const pCount=topology.ballPaintCounts[i];
  const storage=readSpanPointer(modelSpan,heap,model,0x8e4+i*20);
  if(nil(storage)){paCursor+=pCount*2;continue;}
  const sb=heap.bytes(storage),sd=nativeByteDataView(sb);
  for(let r=0;r<pCount;r++){
   const base=r*0x90;
   paintAnglesBefore[paCursor++]=sd.getInt32(base+0x3c,true);
   paintAnglesBefore[paCursor++]=sd.getInt32(base+0x40,true);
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
  paintAnglesBefore,
  colorOverrides,fuzzCountsBefore
 };
}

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
 const mSpan=nativeRuntimeSpan(mem);
 if(mSpan!==null&&!mSpan.life.freed&&mSpan.direct()&&(mSpan.bytes.byteOffset&3)===0&&(mSpan.offset&3)===0&&mSpan.length>=8){
  const word=mSpan.data.getUint32(mSpan.offset+4,true);
  const ptr=mSpan.resolveWord?mSpan.resolveWord(word):mSpan.resolvePointer(word);
  return resolveBytes(mSpan.memory,ptr);
 }
 const mHeap=nativeRuntimeMemoryFor(mem);
 if(mHeap)return resolveBytes(mHeap,mHeap.readPointer(mem,4));
 if(mem instanceof Uint8Array)return heap?resolveBytes(heap,heap.readPointer(mem,4)):null;
 return mem?.field4 instanceof Uint8Array?mem.field4:null;
}

export function extractTextureRecord(heap,texturePtr,furMap){
 if(nil(texturePtr))return -1;
 const tSpan=directSpanFor(heap,texturePtr);
 const tb=tSpan!==null&&tSpan.offset===0&&tSpan.length===tSpan.bytes.length?tSpan.bytes:heap.bytes(texturePtr);
 if(!(tb instanceof Uint8Array)||tb.length<0x144)return null;
 const table=readSpanPointer(tSpan,heap,texturePtr,0);
 if(table?.address!==0x5ab550)return null;
 const td=tSpan!==null?tSpan.data:nativeByteDataView(tb),to=tSpan!==null?tSpan.offset:0;
 const width=(td.getInt32(to+12,true)-td.getInt32(to+4,true))|0;
 const height=(td.getInt32(to+16,true)-td.getInt32(to+8,true))|0;
 const stride=td.getInt32(to+20,true);
 if(width<=0||height<=0||stride<width)return null;
 const collapseFlag=td.getUint8(to+0x11c);
 const ownBand=td.getInt32(to+0x120,true);
 const dataPtr=readSpanPointer(tSpan,heap,texturePtr,0x134);
 if(nil(dataPtr))return null;
 const dSpan=directSpanFor(heap,dataPtr);
 const db=dSpan!==null&&dSpan.offset===0&&dSpan.length===dSpan.bytes.length?dSpan.bytes:heap.bytes(dataPtr);
 if(!(db instanceof Uint8Array)||db.length<0x184)return null;
 const dd=dSpan!==null?dSpan.data:nativeByteDataView(db),doff=dSpan!==null?dSpan.offset:0;
 const periodX=dd.getInt32(doff+0x17c,true),periodY=dd.getInt32(doff+0x180,true);
 const needBytes=stride*height;
 // XTextureData embeds its raw source XMemory at +0x134..0x154 (pixels pointer at +0x138),
 // while +0x154..0x17c holds 10 pointers to heap-allocated variant XMemory structs.
 const rawPix=readSpanPointer(dSpan,heap,dataPtr,0x138)??dataPtr.field134?.field4;
 const validRaw=rawPix instanceof Uint8Array&&rawPix.length>=needBytes?rawPix:null;
 const dDirect=dSpan!==null&&(doff&3)===0&&0x17c<=dSpan.length;
 const dResolve=dDirect?(dSpan.resolveWord??dSpan.resolvePointer):null;

 const cached=textureRecordCache.get(tb);
 if(cached&&cached.width===width&&cached.height===height&&cached.stride===stride&&
    cached.periodX===periodX&&cached.periodY===periodY&&
    cached.collapseFlag===collapseFlag&&cached.ownBand===ownBand&&
    cached.dataBytes===db&&cached.rawPix===validRaw){
  let sameMems=true;
  for(let v=0;v<10;v++){
   const mem=dDirect?dResolve(dd.getUint32(doff+0x154+v*4,true)):heap.readPointer(dataPtr,0x154+v*4);
   if(mem!==cached.variantMems[v]){
    sameMems=false;
    break;
   }
  }
  if(sameMems){
   if(!furMap.has(cached.id))furMap.set(cached.id,cached.record);
   return cached.id;
  }
 }

 let byShape=textureDataRecordCache.get(db);
 const shapeKey=`${width}:${height}:${stride}:${periodX}:${periodY}:${collapseFlag}:${ownBand}`;
 const dataCached=byShape?.get(shapeKey);
 if(dataCached&&dataCached.rawPix===validRaw){
  let sameMems=true;
  for(let v=0;v<10;v++){
   const mem=dDirect?dResolve(dd.getUint32(doff+0x154+v*4,true)):heap.readPointer(dataPtr,0x154+v*4);
   if(mem!==dataCached.variantMems[v]){
    sameMems=false;
    break;
   }
  }
  if(sameMems){
   textureRecordCache.set(tb,dataCached);
   if(!furMap.has(dataCached.id))furMap.set(dataCached.id,dataCached.record);
   return dataCached.id;
  }
 }

 const texMetaId=dataCached?dataCached.id:nextFurId++;
 const variants=new Array(11).fill(null);
 const variantMems=new Array(10).fill(null);
 if(validRaw)variants[10]=getSharedFurVariant(validRaw,needBytes);
 for(let v=0;v<10;v++){
  const mem=dDirect?dResolve(dd.getUint32(doff+0x154+v*4,true)):heap.readPointer(dataPtr,0x154+v*4);
  variantMems[v]=mem;
  const pix=readMemoryPixels(heap,mem);
  if(pix instanceof Uint8Array&&pix.length>=needBytes)variants[v]=getSharedFurVariant(pix,needBytes);
  else if(validRaw)variants[v]=getSynthesizedFurVariant(validRaw,needBytes,collapseFlag,ownBand,v);
 }
 const record={id:texMetaId,width,height,stride,periodX,periodY,collapseFlag,ownBand,variants};
 const entry={id:texMetaId,width,height,stride,periodX,periodY,collapseFlag,ownBand,dataBytes:db,rawPix:validRaw,variantMems,record};
 if(!byShape){byShape=new Map();textureDataRecordCache.set(db,byShape);}
 byShape.set(shapeKey,entry);
 textureRecordCache.set(tb,entry);
 furMap.set(texMetaId,record);
 return texMetaId;
}

function bytesEqualFixed(a,b,len){
 for(let i=0;i<len;i+=4){
  if(a[i]!==b[i]||a[i+1]!==b[i+1]||a[i+2]!==b[i+2]||a[i+3]!==b[i+3])return false;
 }
 return true;
}

function extractPaletteVersioned(paletteSrc){
 const cached=paletteCache.get(paletteSrc);
 if(cached&&bytesEqualFixed(cached.bytes,paletteSrc,1024))return cached;
 const entry={id:nextPaletteId++,bytes:paletteSrc.slice(0,1024)};
 paletteCache.set(paletteSrc,entry);
 return entry;
}

function extractColorMapVersioned(colorMapSrc){
 const cached=colorMapCache.get(colorMapSrc);
 if(cached&&bytesEqualFixed(cached.bytes,colorMapSrc,256))return cached;
 const entry={id:nextColorMapId++,bytes:colorMapSrc.slice(0,256)};
 colorMapCache.set(colorMapSrc,entry);
 return entry;
}

function lineFuzzBucketMatches(arr,bytes,n){
 if(!arr||arr.length!==n)return false;
 for(let k=0,o=0;k<n;k++,o+=4){
  const v=(bytes[o]|(bytes[o+1]<<8)|(bytes[o+2]<<16)|(bytes[o+3]<<24))|0;
  if(arr[k]!==v)return false;
 }
 return true;
}

function extractLineFuzzVersioned(heap,fuzzObj,fuzzBytes){
 const fuzzMem=nativeRuntimeMemoryFor(fuzzObj)??heap;
 const fSpan=directSpanFor(fuzzMem,fuzzObj);
 const fDirect=fSpan!==null&&(fSpan.offset&3)===0&&88<=fSpan.length;
 const fData=fDirect?fSpan.data:null,fBase=fDirect?fSpan.offset:0;
 const fResolve=fDirect?(fSpan.resolveWord??fSpan.resolvePointer):null;
 const fd=fDirect?fData:nativeByteDataView(fuzzBytes);
 const cached=lineFuzzCache.get(fuzzBytes);
 let changed=!cached;
 try{
  for(let f=1;f<8;f++){
   const ptr=fDirect?fResolve(fData.getUint32(fBase+f*12,true)):fuzzMem.readPointer(fuzzObj,f*12);
   const cnt=fd.getInt32((fDirect?fBase:0)+f*12+4,true);
   if(!nil(ptr)&&cnt>0){
    const b=resolveBytes(fuzzMem,ptr);
    const n=Math.min(cnt,b.byteLength>>2);
    scratchFuzzBytes[f]=b;
    scratchFuzzCounts[f]=n;
    if(!changed&&!lineFuzzBucketMatches(cached.arrays[f],b,n))changed=true;
   }else{
    scratchFuzzBytes[f]=null;
    scratchFuzzCounts[f]=0;
    if(!changed&&cached.arrays[f]!==null)changed=true;
   }
  }
  if(!changed)return cached;
  const arrays=new Array(8).fill(null);
  for(let f=1;f<8;f++){
   const n=scratchFuzzCounts[f];
   if(n<=0)continue;
   const b=scratchFuzzBytes[f];
   if(cached&&lineFuzzBucketMatches(cached.arrays[f],b,n)){
    arrays[f]=cached.arrays[f];
   }else{
    const arr=new Int32Array(n);
    for(let k=0,o=0;k<n;k++,o+=4){
     arr[k]=(b[o]|(b[o+1]<<8)|(b[o+2]<<16)|(b[o+3]<<24))|0;
    }
    arrays[f]=arr;
   }
  }
  const entry={id:nextLineFuzzId++,arrays};
  lineFuzzCache.set(fuzzBytes,entry);
  return entry;
 }finally{
  scratchFuzzBytes.fill(null);
 }
}

function extractFurBindingsVersioned(ballzBytes,count,paintCount,furMap){
 const cached=furBindingsCache.get(ballzBytes);
 if(cached&&cached.ballFurIds.length===count&&cached.paintFurIds.length===paintCount&&cached.furs.length===furMap.size){
  let same=true;
  const cBall=cached.ballFurIds;
  for(let i=0;i<count;i++)if(cBall[i]!==scratchBallFurIds[i]){same=false;break;}
  if(same){
   const cPaint=cached.paintFurIds;
   for(let i=0;i<paintCount;i++)if(cPaint[i]!==scratchPaintFurIds[i]){same=false;break;}
  }
  if(same){
   const cFurs=cached.furs;
   for(let i=0;i<cFurs.length;i++)if(furMap.get(cFurs[i].id)!==cFurs[i]){same=false;break;}
  }
  if(same)return cached;
 }
 const furs=Array.from(furMap.values());
 // Verify every shade variant needed by ball/line/paint colors is resident in furMap.
 for(let i=0;i<furs.length;i++){
  if(!furs[i].variants.some(Boolean))return null;
 }
 const ballFurIds=scratchBallFurIds.slice(0,count);
 const paintFurIds=new Int32Array(paintCount);
 for(let i=0;i<paintCount;i++)paintFurIds[i]=scratchPaintFurIds[i];
 const entry={
  id:nextFurBindingsId++,
  furs,
  furById:buildFurLookup(furs),
  ballFurIds,
  paintFurIds
 };
 furBindingsCache.set(ballzBytes,entry);
 return entry;
}

export function finalizeBallzScenePose(world,heap,actor,ballz,previous,current,before){
 if(!before||!previous||!current)return null;
 try{
  const luts=extractCircleLuts(world,heap);
  if(!luts)return null;
  const model=ballz.field184;
  const topology=extractModelTopology(heap,model,before.baseCount,before.addCount);
  if(!topology)return null;

  const ballzBytes=heap.bytes(ballz);
  let actorId=actorIds.get(ballzBytes);
  if(actorId===undefined){actorId=nextActorId++;actorIds.set(ballzBytes,actorId);}

  scratchFurMap.clear();
  scratchSeenTextures.clear();

  const count=before.count;
  scratchBallFurIds.fill(-1,0,count);
  const texList=ballz.field10dc;
  if(!nil(texList)){
   const tlSpan=directSpanFor(heap,texList);
   const tlDirect=tlSpan!==null&&(tlSpan.offset&3)===0&&count*4<=tlSpan.length;
   const tlData=tlDirect?tlSpan.data:null,tlBase=tlDirect?tlSpan.offset:0;
   const tlResolve=tlDirect?(tlSpan.resolveWord??tlSpan.resolvePointer):null;
   for(let i=0;i<count;i++){
    const tPtr=tlDirect?tlResolve(tlData.getUint32(tlBase+i*4,true)):heap.readPointer(texList,i*4);
    if(nil(tPtr))continue;
    let id=scratchSeenTextures.get(tPtr);
    if(id===undefined){
     id=extractTextureRecord(heap,tPtr,scratchFurMap);
     if(id===null)return null;
     scratchSeenTextures.set(tPtr,id);
    }
    scratchBallFurIds[i]=id;
   }
  }
  let paintCount=0;
  const mSpan=directSpanFor(heap,model);
  const modelTexList=readSpanPointer(mSpan,heap,model,0x8cc);
  if(!nil(modelTexList)&&topology.maxPaintTexIndex>=0){
   paintCount=topology.maxPaintTexIndex+1;
   const mtlSpan=directSpanFor(heap,modelTexList);
   const mtlDirect=mtlSpan!==null&&(mtlSpan.offset&3)===0&&paintCount*4<=mtlSpan.length;
   const mtlData=mtlDirect?mtlSpan.data:null,mtlBase=mtlDirect?mtlSpan.offset:0;
   const mtlResolve=mtlDirect?(mtlSpan.resolveWord??mtlSpan.resolvePointer):null;
   for(let t=0;t<paintCount;t++){
    const tPtr=mtlDirect?mtlResolve(mtlData.getUint32(mtlBase+t*4,true)):heap.readPointer(modelTexList,t*4);
    if(nil(tPtr)){scratchPaintFurIds[t]=-1;continue;}
    let id=scratchSeenTextures.get(tPtr);
    if(id===undefined){
     id=extractTextureRecord(heap,tPtr,scratchFurMap);
     if(id===null)return null;
     scratchSeenTextures.set(tPtr,id);
    }
    scratchPaintFurIds[t]=id;
   }
  }

  const furBindings=extractFurBindingsVersioned(ballzBytes,count,paintCount,scratchFurMap);
  if(!furBindings)return null;

  const fuzzBytes=resolveBytes(heap,world.global6634a0);
  if(!fuzzBytes)return null;
  const lineFuzzEntry=extractLineFuzzVersioned(heap,world.global6634a0,fuzzBytes);

  const shellObj=typeof world.getShlGlobals==='function'?world.getShlGlobals():(typeof world.getShell==='function'?world.getShell():null);
  const shellHeap=shellObj?nativeRuntimeMemoryFor(shellObj):null;
  const shellBytes=shellHeap?shellHeap.bytes(shellObj):null;
  const paletteSrc=resolveBytes(heap,world.global662cd8);
  const colorMapSrc=resolveBytes(heap,world.global663388);
  if(!paletteSrc||paletteSrc.length<1024||!colorMapSrc||colorMapSrc.length<256)return null;
  const paletteEntry=extractPaletteVersioned(paletteSrc);
  const colorMapEntry=extractColorMapVersioned(colorMapSrc);
  const hex=world.nativeHexForPet?.(actor)??world.nativeHexOptions;
  if(hex?.reframed)return null;
  const transparent253=Boolean(hex?.enableTransparency);
  const destView=new DataView(current.surfaceBefore.buffer,current.surfaceBefore.byteOffset,current.surfaceBefore.byteLength);
  const surfWidth=destView.getInt32(0x14,true),surfHeight=destView.getInt32(0x18,true),surfStride=destView.getInt32(0x1c,true);

  return {
   actorId,
   luts,topology,
   furs:furBindings.furs,
   furById:furBindings.furById,
   furBindingsId:furBindings.id,
   ballFurIds:furBindings.ballFurIds,
   paintFurIds:furBindings.paintFurIds,
   before,
   lineFuzz:lineFuzzEntry.arrays,
   lineFuzzId:lineFuzzEntry.id,
   palette:paletteEntry.bytes,
   paletteId:paletteEntry.id,
   colorMap:colorMapEntry.bytes,
   colorMapId:colorMapEntry.id,
   transparent253,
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
 }finally{
  scratchFurMap.clear();
  scratchSeenTextures.clear();
 }
}
