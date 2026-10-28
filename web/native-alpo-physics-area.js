import {isNativeSceneAreaTable,nativeSceneExtendsWorldTop} from './native-scene-area-tables.js';
import {isNativeNurseryAreaTable} from './native-nursery-construction.js';
import {nativeRuntimeMemoryFor} from './native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {createNativeAreaSurfaceMap} from './native-area-surface-map.js';
import {isNativeFamilyRoomAreaTable} from './native-family-room-construction.js';
import {isNativeAdoptionAreaTable} from './native-download-area-construction.js';
export const NATIVE_LEDGE_REFERENCE_TABLE=Object.freeze({address:0x5b5a3c});
// Area GetLedgeList4ae420..4ae589, vector children4b1d10/4b1d80,
// Area boundaries4aeab0, DownloadArea floor4afda0 and bounce4afe40.
export function createNativeAlpoPhysicsArea(world,actorVirtual){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native physics Area requires ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native physics Area requires synchronous ${name}.`);return r;};
 const links=createNativeReferenceLink(world),surface=createNativeAreaSurfaceMap(world),nil=p=>p===null||p===0;
 const free=p=>{if(!nil(p))call('freeNativePetConstruction',p);};
 function allocate(n){const raw=call('allocateNativePetConstruction',Math.max(n>>>0,1));if(!nil(raw)){nativeRuntimeMemoryFor(raw).bytes(raw).fill(0);return raw;}const error=call('getRawMemoryErrorState');error.parameter=String(n|0);error.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native physics Area allocation failure.'),{nativeCode:error.code});}
 const projections=new WeakMap();
 function record(heap,raw,offset,size,pointers=[]){raw=heap.owner(raw);let views=projections.get(raw);if(!views){views=createNativeHeapRecordViews(heap,raw);projections.set(raw,views);}for(const p of pointers)views.pointers.add(offset+p);return views.record(offset,size);}
 const row=(heap,raw,i)=>record(heap,raw,i*16,16,[0,4,8,12]);
 function construct(ref){ref.field8=ref;ref.field4=ref;ref.fieldc=null;ref.field0=NATIVE_LEDGE_REFERENCE_TABLE;return ref;}
 function assign(ref,target){if(ref.fieldc!==target){links.detach(ref);ref.fieldc=target;if(!nil(target))links.link(ref,target);}return target;}
 function destroy(ref,flags=0){if(ref.field0!==nativeRuntimeMemoryFor(ref).resolvePointer(nativeRuntimeMemoryFor(ref).token(NATIVE_LEDGE_REFERENCE_TABLE)))throw Error('Native physics Area requires canonical ledge reference.');return links.destroy(ref,flags);}
 function grow(vector,capacity,heap){
  const previous=vector.field0;vector.field8=capacity;const raw=allocate(capacity<<4);vector.field0=record(heap,raw,0,capacity<<4,[0,4,8,12]);
  heap.bytes(raw).fill(0,0,vector.field4*16);
  for(let i=0;i<vector.field4;i++)construct(row(heap,raw,i));
  for(let i=0;i<vector.field4;i++)assign(row(heap,raw,i),row(heap,previous,i).fieldc);
  for(let i=0;i<vector.field4;i++)destroy(row(heap,previous,i));free(previous);
 }
 function ledges(area,vector,unused,includeAll){
  const heap=nativeRuntimeMemoryFor(area),scratch=call('getNativeAlpoPhysicsAreaStackBytes',area,32);
  if(!(scratch instanceof Uint8Array)||scratch.length!==32)throw Error('Native physics Area requires exact32 automatic bytes.');
  const raw=heap.registerStackStorage(scratch),ref=record(heap,raw,16,16,[0,4,8,12]);let temporary=false;
  let unusedAllocation=null;
  try{unusedAllocation=allocate(0);for(let i=0;i<area.field65c;i++){
   const target=heap.pointerWords(area.field658)[i];if(!(Number(includeAll)&255)&&!target.flag29)continue;
   construct(ref);temporary=true;assign(ref,target);
   const count=(vector.field4+1)|0;if(count>vector.field8)grow(vector,Math.max(count,Math.max(1,vector.field8<<1)),heap);
   vector.field4=count;const next=row(heap,vector.field0,count-1);heap.bytes(next,0,16).fill(0);construct(next);assign(next,ref.fieldc);
   destroy(ref);temporary=false;
  }}catch(error){if(Number.isInteger(error?.nativeCode)){if(temporary)destroy(ref);free(unusedAllocation);heap.releaseStackStorage(raw);}throw error;}
  free(unusedAllocation);heap.releaseStackStorage(raw);
 }
 function invoke(area,table,slot,...args){
  if(!(isNativeFamilyRoomAreaTable(table)||(isNativeNurseryAreaTable(table)||isNativeSceneAreaTable(table)))&&!isNativeAdoptionAreaTable(table))return call('invokeNativeAlpoPhysicsAreaVirtual',area,table,slot,...args);
  if(slot===0xa4){if(typeof actorVirtual!=='function')throw Error('Native physics Area requires actor virtual dispatcher.');const actor=args[0];return actorVirtual(actor,actor.execution.field0,0x2c0,0);}
  if(slot===0xac)return ledges(area,...args);
  if(slot===0xc0)return surface.lowestHorizon(area.fieldc28,...args);
  if(slot===0xc4)return surface.averageHorizon(area.fieldc28); //4afe60, imported by all three area modules
  if(slot===0xd8)return surface.bounceAt(area.fieldc28,...args);
  if(slot===0xf0){const r=call('getShlGlobals').field2ac,out=args[0];out.field0=((r.field0??r.left)-200)|0;out.field8=((r.field8??r.right)+200)|0;out.field4=((r.field4??r.top)-200)|0;out.fieldc=((r.fieldc??r.bottom)+200)|0;
   // Adoption100031e0 calls Area4aeab0, then extends only the top by1000.
   if(isNativeAdoptionAreaTable(table)||nativeSceneExtendsWorldTop(table))out.field4=(out.field4-1000)|0;return out;} //Arabia 10001850 likewise
  return call('invokeNativeAlpoPhysicsAreaVirtual',area,table,slot,...args);
 }
 return{invoke,ledges,destroy,assign};
}
