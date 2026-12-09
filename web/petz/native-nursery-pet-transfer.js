import {createNativeSceneMembership} from './native-scene-membership.js';
import {createNativePetRestoredAdmission} from './native-pet-restored-admission.js';
import {createNativeCaseRestoredObjects} from './native-case-restored-objects.js';
import {NATIVE_SPRITE_REFERENCE_LINK_VTABLE,NATIVE_GLOBAL_PET_OWNER_LINK_VTABLE,NATIVE_CHARACTER_REFERENCE_LINK_VTABLE,NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeSceneCandidateQuery} from './native-scene-candidate-query.js';
import {createNativeHostChildrenQuery} from './native-host-children-query.js';
import {createNativeWorldFrameOutput} from './native-world-frame-output.js';
import {createNativePetStartupWorldReferences,castNativeStartupArea} from './native-pet-startup-world-references.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {nativeOberonSceneReferences} from './native-oberon-construction.js';
import {createNativeCaseSavedPets} from './native-case-saved-pets.js';
import {createNativeActorRemoval} from './native-actor-removal.js';
import {isNativeCaseTable} from './native-case-construction.js';
// Nursery Save2550..277a; unlike Area, enumeration precedes host-count testing.
export function createNativeNurseryPetTransfer(world){
 const fail=n=>{throw Error(`Native Nursery pet transfer requires ${n}.`);};
 const call=(n,...args)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...args);if(r?.then)fail(`synchronous ${n}`);return r;};
 const frames=createNativeWorldFrameOutput(world),query=createNativeSceneCandidateQuery(world),links=createNativeReferenceLink(world),refs=createNativePetStartupWorldReferences(world),nil=x=>x===null||x===0;
 function predicate(record){const p=frames.constructPredicate(record,0);p.field0=Object.freeze({address:0x5a76e0});return p;}
 function virtual(actor,slot,...args){
  const table=actor.execution.field0;
  if(typeof world.invokeNativeAreaSavedPetVirtual==='function')return call('invokeNativeAreaSavedPetVirtual',actor,table,slot,...args);
  if(slot===0x91c)return createNativePetRestoredAdmission(world).invoke(actor,table,slot,...args);
  if(slot===0x2e4&&isNativeCaseTable(table))return createNativeCaseRestoredObjects(world).invoke(actor,table,slot,...args);
  if(slot===0x6c)return createNativeActorRemoval(world).invoke(actor,table,slot,...args);
  if(slot===0x2e0&&isNativeCaseTable(table))return createNativeCaseSavedPets(world).save(actor,...args);
  return call('invokeNativeAreaSavedPetVirtual',actor,table,slot,...args);
 }
 function retire(ref){if(ref.field4!==ref){ref.field4.field8=ref.field8;ref.field8.field4=ref.field4;}}
 function save(area){
  const heap=nativeRuntimeMemoryFor(area)??nativeRuntimeMemoryFor(world.global66a0e8);if(!heap)fail('shared automatic storage');
  const supplied=call('getNativeNurseryPetTransferStackBytes',area,48);if(!(supplied instanceof Uint8Array)||supplied.length!==48)fail('48 automatic bytes');const raw=heap.registerStackStorage(supplied),views=createNativeHeapRecordViews(heap,raw);for(let offset=0;offset<48;offset+=4)views.pointers.add(offset);
  try{saveBody(area,views);heap.releaseStackStorage(raw);}catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 function saveBody(area,views){
  const temporary=views.record(16,16);
  const vector={};for(const [field,global] of [['field0','global66a0e8'],['field4','global66a0ec'],['field8','global66a0f0']])Object.defineProperty(vector,field,{get:()=>world[global],set:v=>{world[global]=v;}});
  let p=predicate(temporary),count;
  try{createNativeHostChildrenQuery(world).query(area,vector,p,16);}catch(e){if(Number.isInteger(e?.nativeCode))frames.destroyPredicate(p);throw e;}frames.destroyPredicate(p);
  p=predicate(temporary);try{count=query.count(area,p,0);}catch(e){if(Number.isInteger(e?.nativeCode))frames.destroyPredicate(p);throw e;}frames.destroyPredicate(p);
  // Port addition: the pets stay in the saved list and go on to the next room. The original puts every one of them
  // away here (10002550: Pet +6c(1) for each saved pet when the Nursery holds any). The next room now decides:
  // a room for young pets admits the family, any other puts it back in the Case (native-area-restored-pets.js).
  const adoption=world.global66aac0.fieldc;
  if(!nil(adoption)&&castNativeStartupArea(adoption.execution.field3b64,world)===area)virtual(world.global66aac0.fieldc,0x2d8,call('getNativeAreaSavedObjectsVector'));
  const outer=refs.caseReference(temporary);let matches=false;
  try{if(!nil(outer.fieldc)){const inner=refs.caseReference(views.record(0,16));matches=castNativeStartupArea(inner.fieldc.execution.field3b64,world)===area;retire(inner);}retire(outer);}catch(e){if(Number.isInteger(e?.nativeCode))links.destroy(outer,0);throw e;}
  if(matches){const last=refs.caseReference(views.record(32,16));try{virtual(last.fieldc,0x2e0,call('getNativeAreaSavedObjectsVector'));retire(last);}catch(e){if(Number.isInteger(e?.nativeCode))links.destroy(last,0);throw e;}}
 }
 function restore(area){
  const heap=nativeRuntimeMemoryFor(area),supplied=call('getNativeNurseryPetTransferStackBytes',area,32);if(!(supplied instanceof Uint8Array)||supplied.length!==32)fail('32 automatic bytes');const raw=heap.registerStackStorage(supplied),views=createNativeHeapRecordViews(heap,raw);for(let i=0;i<32;i+=4)views.pointers.add(i);let active=null;
  const row=(raw,i)=>nativeOberonSceneReferences(raw)[i];
  const destroy=(raw,count)=>{for(let i=0;i<count;i++){const r=row(raw,i),t=r.field0;if([NATIVE_SPRITE_REFERENCE_LINK_VTABLE,NATIVE_GLOBAL_PET_OWNER_LINK_VTABLE,NATIVE_CHARACTER_REFERENCE_LINK_VTABLE].includes(t))links.destroy(r,0);else call('invokeNativeAreaRestoredReferenceVirtual',r,t,8,0);}};
  try{
   let count=world.global66a0ec;const move=count>0?world.addNativeRestoredPetToCurrent:undefined;
   // Original-bug fix (petz/pets/bugs/original/litter-due-in-a-room-goes-to-an-empty-nursery.md): 10002405..10002419 put away every pet without a child (+5bc10) or
   // dependent flag (+5bbb2). A mother whose litter fell due in the room (4d12e6..4d1333 set +4bd0=1 and
   // asked for the Nursery) reaches here before her delivery, so she is also kept; 4d1390 delivers next update.
   for(let i=0;i<count;i++,count=world.global66a0ec){const actor=row(world.global66a0e8,i).fieldc;if(!nil(actor)){const info=actor.execution.field4b64;if(nil(info.field5bc10)&&!(info.flag5bbb2&255)&&actor.execution.field4bd0!==1)virtual(actor,0x6c,1);else{if(move===undefined)createNativeSceneMembership(world).addToCurrent(world.global66a810,actor,-1);else{const r=move.call(world,world.global66a810,actor,-1);if(r?.then)fail('synchronous captured move');}const live=row(world.global66a0e8,i).fieldc;if(!(live.execution.flag3e0c&255))virtual(live,0x91c);}}}
   const first=refs.caseReference(views.record(16,16)),next=first.field4,target=first.fieldc;if(next!==first){next.field8=first.field8;first.field8.field4=first.field4;}
   if(!nil(target)){const second=refs.caseReference(views.record(0,16));active=second;virtual(second.fieldc,0x2e4,call('getNativeAreaSavedObjectsVector'));const captured=second.field4;active=null;second.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;if(captured!==second){captured.field8=second.field8;second.field8.field4=second.field4;second.field8=second;second.field4=second;}}
   const finalCount=world.global66a0ec,backing=world.global66a0e8;destroy(backing,finalCount);world.global66a0ec=0;const objects=world.global66a114,objectBacking=world.global66a110;destroy(objectBacking,objects);world.global66a114=0;
  }catch(e){if(Number.isInteger(e?.nativeCode)){if(active)links.destroy(active,0);heap.releaseStackStorage(raw);}throw e;}heap.releaseStackStorage(raw);
 }
 return{save,restore};
}
