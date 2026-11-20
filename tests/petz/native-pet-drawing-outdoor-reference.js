// Reference copy of web/petz/native-pet-drawing.js before the outdoor-scene speed pass (2026-11-01); native-outdoor-scenes-fast.test.mjs compares the current module with it.
import {createNativeBallzDrawing} from '../../web/petz/native-ballz-drawing.js';
import {isNativeBreedVtable} from '../../web/petz/native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeFrameReference} from '../../web/petz/native-frame-reference.js';

//Pet Draw4d3400 -> ScriptSprite481bb0 -> Ballz459140. The clip and final
//argument are ignored by481bb0; bounds, destination and live BallState survive.
//AfterDraw47e770 performs actual48d000 region retirement before live+120(1).
//drawNativeBallz459140(actor,capturedBallz,destination,bounds,sharedBallState)
//must implement actual drawing; this coordinator supplies no successful stub.
// afterDrawRegions' field names and orders, spelled once.
const field=o=>'field'+o.toString(16),RECT_ORDER=[0,8,4,12];
const BOUNDS_COPY=[[0x150,0x140],[0x158,0x148],[0x154,0x144],[0x15c,0x14c]].map(p=>p.map(field));
const REGION_COPY=[[0x1ac,0x178],[0x1b0,0x17c],[0x1b8,0x184],[0x1b4,0x180],[0x1bc,0x188],[0x1c0,0x18c],[0x1c4,0x190]].map(p=>p.map(field));
const REGION_CLEAR=[0x164,0x170,0x17c,0x180,0x184,0x188].map(field);
export function createNativePetDrawing(world){
 const fail=n=>{throw new Error(`Native pet drawing requires ${n}.`);};
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address);
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 const nil=x=>x===null||x===0;
 const bytes=p=>{const memory=nativeRuntimeMemoryFor(p);if(!memory)fail('shared storage');return memory.bytes(p);};
 const data=p=>{const b=bytes(p);return new DataView(b.buffer,b.byteOffset,b.length);};
 function allocate(n){const p=call('allocateNativePetConstruction',Math.max(n>>>0,1));if(!nil(p)){bytes(p).fill(0);return p;}const state=call('getRawMemoryErrorState');state.parameter=String(n|0);state.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(new Error('Native drawing region allocation failure'),{nativeCode:state.code});}
 const free=p=>{if(!nil(p))call('freeNativePetConstruction',p);};
 function copy(destination,source,count,width){if(count<=0)return;const d=data(destination),s=data(source),offsets=width===16?RECT_ORDER:[0];for(let i=0;i<count;i++)for(const offset of offsets)d.setInt32(i*width+offset,s.getInt32(i*width+offset,true),true);}
 function resize(vector,wanted,width){
  if(wanted>vector.field8){
   const capacity=Math.max(wanted,1,(vector.field8*2)|0);let old;
   if(width===16){vector.field8=capacity;old=vector.field0;}else{old=vector.field0;vector.field8=capacity;}
   const fresh=allocate(Math.imul(capacity,width)),count=vector.field4;vector.field0=fresh;
   bytes(fresh).fill(0,0,Math.imul(count,width)>>>0);
   copy(vector.field0,old,vector.field4,width);void vector.field4;free(old);
  }
  const count=vector.field4;
  if(wanted>count)bytes(vector.field0).fill(0,Math.imul(count,width)>>>0,Math.imul(wanted,width)>>>0);
  vector.field4=wanted;return vector;
 }
 function afterDrawRegions(actor){
  const memory=nativeRuntimeMemoryFor(actor);if(!memory)fail('actual actor bytes');
  const c=createNativeHeapRecordViews(memory,actor);for(const n of [0x160,0x16c,0x18c,0x190,0x194,0x1a0,0x1c0,0x1c4])c.pointers.add(n);
  const s=c.record(0,0x1c8),rectangles=c.record(0x194,12),areas=c.record(0x1a0,12);
  s.flag137=0;s.flag13c=0;
  for(const [to,from] of BOUNDS_COPY)s[to]=s[from];
  resize(rectangles,s.field164,16);
  const count=rectangles.field4,source=s.field160,destination=rectangles.field0;copy(destination,source,count,16);
  resize(areas,s.field170,4);
  const areaCount=areas.field4,areaSource=s.field16c,areaDestination=areas.field0;copy(areaDestination,areaSource,areaCount,4);
  for(const [to,from] of REGION_COPY)s[to]=s[from];
  for(const name of REGION_CLEAR)s[name]=0;
 }
 function drawScript(actor,_clip,bounds,destination,_flags){
  const s=actor.execution,memory=nativeRuntimeMemoryFor(actor);if(!memory)fail('actual actor BallState');
  const views=createNativeHeapRecordViews(memory,actor);views.pointers.add(0x329c);
  const state=views.record(0x31b8,0x134),ballz=s.field3080;
  return world.drawNativeBallz459140===undefined ? createNativeBallzDrawing(world).draw(actor,ballz,destination,bounds,state) : call('drawNativeBallz459140',actor,ballz,destination,bounds,state);
 }
 function invoke(actor,table,slot,...args){
  if(!known(table))return call('invokeUnknownNativePetDrawingVirtual',actor,table,slot,...args);
  const s=actor.execution;if(!s)fail('actor.execution');
  if(slot===0x70){const heap=nativeRuntimeMemoryFor(actor),bounds=createNativeHeapRecordViews(heap,heap.owner(actor)).record(0x140,16);return invoke(actor,s.field0,0x74,bounds,bounds,args[0],args[1]);}
  if(slot===0x74){
   if(!(Number(s.flag4918)&255)&&(s.field3d04===14||s.field3d04===72))return;
   return drawScript(actor,...args);
  }
  if(slot===0x50){afterDrawRegions(actor);return invoke(actor,s.field0,0x120,1);}
  if(slot===0x120)return createNativeFrameReference(actor,world).advanceToNextBallState((Number(args[0])&255)!==0);
  return call('invokeUnknownNativePetDrawingVirtual',actor,table,slot,...args);
 }
 return {invoke,drawScript,afterDrawRegions,resize};
}

