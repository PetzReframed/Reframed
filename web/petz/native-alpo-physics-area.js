import {isNativeEditorAreaTable} from './native-editor-area-construction.js';
import {isNativeSceneAreaTable} from './native-scene-area-tables.js';
import {isNativeNurseryAreaTable} from './native-nursery-construction.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeReferenceLink,NATIVE_LEDGE_REFERENCE_TABLE} from './native-reference-link.js';
import {createNativeAreaSurfaceMap} from './native-area-surface-map.js';
import {isNativeFamilyRoomAreaTable} from './native-family-room-construction.js';
import {isNativeAdoptionAreaTable} from './native-download-area-construction.js';
import {createNativeEditorOutline,nativeEditorOutlineKind} from './native-editor-outline.js';
import {createNativeAreaWorldBoundary} from './native-area-world-boundary.js';
import {NATIVE_SPECIAL_AREA_TABLES} from './native-special-area-construction.js';
import {isNativePlaypenAreaTable} from './native-playpen-area-tables.js';
export {NATIVE_LEDGE_REFERENCE_TABLE} from './native-reference-link.js';
// Area GetLedgeList4ae420..4ae589, vector children4b1d10/4b1d80,
// DownloadArea floor4afda0 and bounce4afe40. The world boundary (+f0) is
// answered by native-area-world-boundary.js for every Area.
// The Area tables whose virtuals invoke answers itself (the rest go to invokeNativeAlpoPhysicsAreaVirtual).
export const isNativeAlpoPhysicsAreaTable=table=>isNativeFamilyRoomAreaTable(table)||isNativeNurseryAreaTable(table)||isNativeSceneAreaTable(table)||isNativeAdoptionAreaTable(table)||isNativeEditorAreaTable(table);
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
 // Complete Editor GetPropertyAt1000e520..1000e6af. The first matching
 // region is reloaded from the live vector after its virtual hit test.
 function editorProperty(area,key,point){
  if(![0,2,3,8,-9910,-9911,-9912].includes(key))return 0;
  const heap=nativeRuntimeMemoryFor(area),data=p=>{const b=heap.bytes(p);return new DataView(b.buffer,b.byteOffset,b.length);},get=(p,o)=>data(p).getInt32(o,true),vector=key===3?0xd18:0xd0c;let selected=null;
  for(let i=0;i<get(area,vector+4);i++){
   const candidate=heap.readPointer(heap.readPointer(area,vector),i*4),y=point.field4,x=point.field0,table=candidate.execution?.field0??candidate.field0??heap.readPointer(candidate,0);
   const hit=world.invokeNativeEditorPropertyVirtual!==undefined?call('invokeNativeEditorPropertyVirtual',candidate,table,0x2e8,x,y):nativeEditorOutlineKind(table)?createNativeEditorOutline(world).invoke(candidate,table,0x2e8,x,y):call('invokeUnknownNativeEditorPropertyVirtual',candidate,table,0x2e8,x,y); //Sprite_Outline::Contains 10001a60
   if(Number(hit)&255){selected=heap.readPointer(heap.readPointer(area,vector),i*4);break;}
  }
  const base=nil(selected)?heap.bytes(area,key===3?0xc80:0xc84):heap.bytes(selected,0x3cc0);
  if(key===3)return data(base).getUint8(1);
  if(key===-9910)return get(base,0);if(key===-9911)return get(base,12);if(key===-9912)return heap.bytes(base,16);
  if(key===0)return get(base,4);return data(base).getUint8(key===8?8:9);
 }
 function invoke(area,table,slot,...args){
  if(isNativePlaypenAreaTable(table)&&area?.babyzSurfaceMap){
   if(slot===0xa4)return actorVirtual(args[0],args[0].execution.field0,0x2c0,0);
   if(slot===0xac)return ledges(area,...args);
   if(slot===0xc0)return surface.lowestHorizon(area.babyzSurfaceMap,...args);
   if(slot===0xc4)return surface.averageHorizon(area.babyzSurfaceMap);
   if(slot===0xd8)return surface.bounceAt(area.babyzSurfaceMap,...args);
   if(slot===0xf0)return createNativeAreaWorldBoundary(world).base(args[0]);
  }
  if(table===NATIVE_SPECIAL_AREA_TABLES.screenSaver||table===NATIVE_SPECIAL_AREA_TABLES.transitory||isNativePlaypenAreaTable(table)){ //the Playpen's DoPhysics is 2D as well (Petz 4's 4accf0 calls the sprite's 2D physics)
   if(slot===0xb8)return 3;
   if(slot===0xa4)return actorVirtual(args[0],args[0].execution.field0,0x2c4);
   if(slot===0xac)return ledges(area,...args);
   if(slot===0xc0||slot===0xc4||slot===0xd8)return 0;
   if(slot===0xf0)return createNativeAreaWorldBoundary(world).base(args[0]);
  }
  if(!(isNativeFamilyRoomAreaTable(table)||(isNativeNurseryAreaTable(table)||isNativeSceneAreaTable(table)))&&!isNativeAdoptionAreaTable(table)&&!isNativeEditorAreaTable(table))return call('invokeNativeAlpoPhysicsAreaVirtual',area,table,slot,...args);
  if(slot===0xa4){if(typeof actorVirtual!=='function')throw Error('Native physics Area requires actor virtual dispatcher.');const actor=args[0];return actorVirtual(actor,actor.execution.field0,0x2c0,0);}
  if(slot===0xac)return ledges(area,...args);
  if(slot===0xc0)return surface.lowestHorizon(area.fieldc28,...args);
  if(slot===0xc4)return surface.averageHorizon(area.fieldc28); //4afe60, imported by all three area modules
  if(slot===0xd8){if(isNativeEditorAreaTable(table)){const value=(editorProperty(area,-9911,args[0])+1)|0;return (value*0.009900990099009901)*(args[1]*0.01);}return surface.bounceAt(area.fieldc28,...args);}
  if(slot===0xf0)return createNativeAreaWorldBoundary(world).invoke(area,table,args[0]); //GetWorldBoundary: the Area's own body, or Area 4aeab0
  return call('invokeNativeAlpoPhysicsAreaVirtual',area,table,slot,...args);
 }
 return{invoke,ledges,destroy,assign,editorProperty};
}
