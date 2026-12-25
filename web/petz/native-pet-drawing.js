import {createNativeBallzDrawing} from './native-ballz-drawing.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor,nativeRuntimeSpan} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews,nativePlainHeapRecord,nativeHeapRecordHasDirectFields} from './native-actor-storage.js';
import {createNativeFrameReference} from './native-frame-reference.js';

//Pet Draw4d3400 -> ScriptSprite481bb0 -> Ballz459140. The clip and final
//argument are ignored by481bb0; bounds, destination and live BallState survive.
//AfterDraw47e770 performs actual48d000 region retirement before live+120(1).
//drawNativeBallz459140(actor,capturedBallz,destination,bounds,sharedBallState)
//must implement actual drawing; this coordinator supplies no successful stub.
const RECT_ORDER=[0,8,4,12];
// Frozen, so nativePlainHeapRecord keeps their layout keys.
const AFTER_DRAW_POINTERS=Object.freeze([0x160,0x16c,0x18c,0x190,0x194,0x1a0,0x1c0,0x1c4]),VECTOR_POINTERS=Object.freeze([0]),BALL_STATE_POINTERS=Object.freeze([0xe4]);
const AFTER_DRAW_DIRECT_FIELDS=Object.freeze([
 'flag137','flag13c','field140','field144','field148','field14c','field150','field154','field158','field15c',
 'field160','field164','field16c','field170','field178','field17c','field180','field184','field188','field18c','field190',
 'field194','field198','field19c','field1a0','field1a4','field1a8','field1ac','field1b0','field1b4','field1b8','field1bc','field1c0','field1c4',
]);
const AFTER_DRAW_BOUNDS=[0x140,0x148,0x144,0x14c];
const AFTER_DRAW_REGIONS=[[0x1ac,0x178],[0x1b0,0x17c],[0x1b8,0x184],[0x1b4,0x180],[0x1bc,0x188]];
const AFTER_DRAW_RETIRED=[0x164,0x170,0x17c,0x180,0x184,0x188];
// One DataView per checked byte array: a base allocation's bytes() is the
// same array on every call, and a view over the same bytes reads and writes
// the same DWORDs. bytes() itself still runs on every access.
const byteViews=new WeakMap();
const directPlane=Symbol('private byte view');
const byteLength=Object.getOwnPropertyDescriptor(Object.getPrototypeOf(Uint8Array.prototype),'byteLength').get;
const bufferResizable=Object.getOwnPropertyDescriptor(ArrayBuffer.prototype,'resizable')?.get;
const setBytes=Uint8Array.prototype.set;
export function createNativePetDrawing(world){
 const fail=n=>{throw new Error(`Native pet drawing requires ${n}.`);};
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address);
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 const nil=x=>x===null||x===0;
 const bytes=p=>{const memory=nativeRuntimeMemoryFor(p);if(!memory)fail('shared storage');return memory.bytes(p);};
 const data=p=>{
  const b=bytes(p);let cached=byteViews.get(b);
  if(cached===undefined){
   const view=new DataView(b.buffer,b.byteOffset,b.length);
   const direct=ArrayBuffer.isView(b)&&Object.getPrototypeOf(b)===Uint8Array.prototype&&
    !Object.hasOwn(b,'buffer')&&!Object.hasOwn(b,'byteOffset')&&!Object.hasOwn(b,'length')&&
    view.buffer instanceof ArrayBuffer&&!bufferResizable?.call(view.buffer)&&view.buffer===b.buffer&&view.byteOffset===b.byteOffset&&view.byteLength===byteLength.call(b);
   if(direct)view[directPlane]=b;
   cached=view;byteViews.set(b,cached);
  }
  return cached;
 };
 function allocate(n){const p=call('allocateNativePetConstruction',Math.max(n>>>0,1));if(!nil(p)){bytes(p).fill(0);return p;}const state=call('getRawMemoryErrorState');state.parameter=String(n|0);state.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(new Error('Native drawing region allocation failure'),{nativeCode:state.code});}
 const free=p=>{if(!nil(p))call('freeNativePetConstruction',p);};
 function copy(destination,source,count,width){
  if(count<=0)return;
  const d=data(destination),s=data(source);
  // A whole source vector can be copied without creating a subview. Keep the
  // native DWORD order for overlaps, shared storage and partially backed rows.
  if(Number.isInteger(count)&&count>=2&&(width===16||width===4)&&s[directPlane]&&d[directPlane]&&s.buffer!==d.buffer){
   const size=count*width;
   if(byteLength.call(s[directPlane])===size&&byteLength.call(d[directPlane])>=size){
    setBytes.call(d[directPlane],s[directPlane]);return;
   }
  }
  const offsets=width===16?RECT_ORDER:[0];
  for(let i=0;i<count;i++)for(const offset of offsets)d.setInt32(i*width+offset,s.getInt32(i*width+offset,true),true);
 }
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
 function fastAfterDrawRegions(memory,actor){
  if(!actor||(typeof actor==='object'&&'backing' in actor))return false;
  const exec=Object.getOwnPropertyDescriptor(actor,'execution')?.value;
  if(!exec||!nativeHeapRecordHasDirectFields(exec,AFTER_DRAW_DIRECT_FIELDS))return false;
  const span=nativeRuntimeSpan(actor);
  if(!span||span.life.freed||span.memory!==memory||(span.backed&&span.held!==undefined)||span.offset!==0||span.length<0x1c8||span.bytes.length<0x1c8||!span.direct()||(span.bytes.byteOffset&3)!==0)return false;
  const b=span.bytes,d=span.data;
  if(d.getInt32(0x1c0,true)!==d.getInt32(0x18c,true)||d.getInt32(0x1c4,true)!==d.getInt32(0x190,true))return false;
  const rects=d.getInt32(0x164,true),areas=d.getInt32(0x170,true);
  if(rects<0||areas<0||rects>d.getInt32(0x19c,true)||areas>d.getInt32(0x1a8,true))return false;
  let rectSrcBytes=null,rectDstBytes=null,areaSrcBytes=null,areaDstBytes=null;
  if(rects>0){
   const rs=span.resolvePointer(d.getUint32(0x160,true)),rd=span.resolvePointer(d.getUint32(0x194,true));
   if(!rs||!rd||nativeRuntimeMemoryFor(rs)!==memory||nativeRuntimeMemoryFor(rd)!==memory)return false;
   const sd=data(rs),dd=data(rd);
   if(!sd[directPlane]||!dd[directPlane]||sd.buffer===dd.buffer)return false;
   rectSrcBytes=sd[directPlane];rectDstBytes=dd[directPlane];
   if(byteLength.call(rectSrcBytes)<rects*16||byteLength.call(rectDstBytes)<rects*16)return false;
  }
  if(areas>0){
   const as=span.resolvePointer(d.getUint32(0x16c,true)),ad=span.resolvePointer(d.getUint32(0x1a0,true));
   if(!as||!ad||nativeRuntimeMemoryFor(as)!==memory||nativeRuntimeMemoryFor(ad)!==memory)return false;
   const sad=data(as),dad=data(ad);
   if(!sad[directPlane]||!dad[directPlane]||sad.buffer===dad.buffer)return false;
   areaSrcBytes=sad[directPlane];areaDstBytes=dad[directPlane];
   if(byteLength.call(areaSrcBytes)<areas*4||byteLength.call(areaDstBytes)<areas*4)return false;
  }
  b[0x137]=0;b[0x13c]=0;
  for(const o of AFTER_DRAW_BOUNDS)d.setInt32(o+0x10,d.getInt32(o,true),true);
  if(rects>0)setBytes.call(rectDstBytes,rectSrcBytes.subarray(0,rects*16),0);
  d.setInt32(0x198,rects,true);
  if(areas>0)setBytes.call(areaDstBytes,areaSrcBytes.subarray(0,areas*4),0);
  d.setInt32(0x1a4,areas,true);
  for(const [to,from] of AFTER_DRAW_REGIONS)d.setInt32(to,d.getInt32(from,true),true);
  for(const o of AFTER_DRAW_RETIRED)d.setInt32(o,0,true);
  return true;
 }
 function afterDrawRegions(actor){
  const memory=nativeRuntimeMemoryFor(actor);if(!memory)fail('actual actor bytes');
  if(fastAfterDrawRegions(memory,actor))return;
  // The fresh projections' records, reused while they still match one
  // (nativePlainHeapRecord). The two vectors' ranges hold one pointer slot each.
  const s=nativePlainHeapRecord(memory,actor,0,0x1c8,AFTER_DRAW_POINTERS),rectangles=nativePlainHeapRecord(memory,actor,0x194,12,VECTOR_POINTERS),areas=nativePlainHeapRecord(memory,actor,0x1a0,12,VECTOR_POINTERS);
  s.flag137=0;s.flag13c=0;
  // Named stores and loads, in the former order: a computed name at each
  // access missed the property caches across the many record shapes.
  s.field150=s.field140;s.field158=s.field148;s.field154=s.field144;s.field15c=s.field14c;
  resize(rectangles,s.field164,16);
  const count=rectangles.field4,source=s.field160,destination=rectangles.field0;copy(destination,source,count,16);
  resize(areas,s.field170,4);
  const areaCount=areas.field4,areaSource=s.field16c,areaDestination=areas.field0;copy(areaDestination,areaSource,areaCount,4);
  s.field1ac=s.field178;s.field1b0=s.field17c;s.field1b8=s.field184;s.field1b4=s.field180;s.field1bc=s.field188;s.field1c0=s.field18c;s.field1c4=s.field190;
  s.field164=0;s.field170=0;s.field17c=0;s.field180=0;s.field184=0;s.field188=0;
 }
 let ballzDrawing;
 const frameRefs=new WeakMap();
 function drawScript(actor,_clip,bounds,destination,_flags){
  const s=actor.execution,memory=nativeRuntimeMemoryFor(actor);if(!memory)fail('actual actor BallState');
  if(world.drawNativeBallz459140===undefined){
   const state=nativePlainHeapRecord(memory,actor,0x31b8,0x134,BALL_STATE_POINTERS),ballz=s.field3080;
   return (ballzDrawing??=createNativeBallzDrawing(world)).draw(actor,ballz,destination,bounds,state);
  }
  const views=createNativeHeapRecordViews(memory,actor);views.pointers.add(0x329c);
  const state=views.record(0x31b8,0x134),ballz=s.field3080;
  return call('drawNativeBallz459140',actor,ballz,destination,bounds,state);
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
  if(slot===0x120){let ref=frameRefs.get(actor);if(!ref){ref=createNativeFrameReference(actor,world);frameRefs.set(actor,ref);}return ref.advanceToNextBallState((Number(args[0])&255)!==0);}
  return call('invokeUnknownNativePetDrawingVirtual',actor,table,slot,...args);
 }
 return {invoke,drawScript,afterDrawRegions,resize};
}

