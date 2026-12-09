import {createNativePetStartupWorldReferences} from './native-pet-startup-world-references.js';
import {createNativeReferenceLink,NATIVE_SPRITE_REFERENCE_LINK_VTABLE,NATIVE_GLOBAL_PET_OWNER_LINK_VTABLE,NATIVE_CHARACTER_REFERENCE_LINK_VTABLE} from './native-reference-link.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {nativeOberonSceneReferences} from './native-oberon-construction.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativePetRestoredAdmission} from './native-pet-restored-admission.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {isNativeCaseTable} from './native-case-construction.js';
import {createNativeCaseRestoredObjects} from './native-case-restored-objects.js';
import {createNativeActorRemoval} from './native-actor-removal.js';
import {nativeAreaAllowsYoungPets,isNativeFamilyPet} from './native-young-pet-rooms.js';
//Area::Restore4af810..4af987. The Area receiver is unused. Saved backing
//allocations survive; rows are destroyed in captured count/backing order.
//The first Case temporary retires only its neighbors; the second executes
//the actual reference destructor, including on native exception unwind.
export function createNativeAreaRestoredPets(world){
 const fail=n=>{throw Error(`Native Area restored pets requires ${n}.`);};
 const call=(n,...args)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...args);if(r?.then)fail(`synchronous ${n}`);return r;};
 const global=n=>world[n]===undefined?fail(n):world[n],nil=v=>v===null||v===0;
 const links=createNativeReferenceLink(world),refs=createNativePetStartupWorldReferences(world);
 const row=(raw,i)=>nativeOberonSceneReferences(raw)[i];
 function invoke(actor,table,slot,...args){
  if(world.invokeNativeAreaRestoredPetVirtual!==undefined)return call('invokeNativeAreaRestoredPetVirtual',actor,table,slot,...args);
  if(slot===0x91c&&(isNativeBreedVtable(table)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(table?.address)))return createNativePetRestoredAdmission(world).invoke(actor,table,slot,...args);
  if(slot===0x2e4&&isNativeCaseTable(table))return createNativeCaseRestoredObjects(world).invoke(actor,table,slot,...args);
  return call('invokeNativeAreaRestoredPetVirtual',actor,table,slot,...args);
 }
 function retire(r){const next=r.field4;if(next!==r){next.field8=r.field8;r.field8.field4=r.field4;}}
 function destroy(raw,count){for(let i=0;i<count;i++){const r=row(raw,i),table=r.field0;if([NATIVE_SPRITE_REFERENCE_LINK_VTABLE,NATIVE_GLOBAL_PET_OWNER_LINK_VTABLE,NATIVE_CHARACTER_REFERENCE_LINK_VTABLE].includes(table))links.destroy(r,0);else call('invokeNativeAreaRestoredReferenceVirtual',r,table,8,0);}}
 function compareNursery(bytes){
  let text='';for(const byte of bytes){if(byte===0)return text.toLowerCase()==='nursery'?0:text.toLowerCase()<'nursery'?-1:1;if(byte>127)fail('native _stricmp for non-ASCII Area name');text+=String.fromCharCode(byte);}fail('NUL-terminated previous Area name');
 }
 function restore(_area){
  //The native import pointer is captured once before the nonempty loop.
  const compare=global('global66a0ec')>0?(world.global5a7350??compareNursery):undefined;
  // Port addition: the Nursery no longer puts every pet away when the player leaves it (native-nursery-pet-transfer.js),
  // so a family can arrive here. A room that is not for young pets puts the parent and its young back in the Case
  // (Pet +6c, as the Nursery did on leaving) and admits the others. A pet list that names no room is admitted whole.
  const family=world.global66a0ec>0&&!nil(world.global66a820)&&!nativeAreaAllowsYoungPets(world.global66a820,world);
  for(let i=0;i<world.global66a0ec;i++){
   const actor=row(global('global66a0e8'),i).fieldc;
   if(!nil(actor)&&family&&isNativeFamilyPet(actor)){
    if(world.invokeNativeAreaRestoredPetVirtual!==undefined)call('invokeNativeAreaRestoredPetVirtual',actor,actor.execution.field0,0x6c,1);
    else createNativeActorRemoval(world).invoke(actor,actor.execution.field0,0x6c,1);
   }else if(!nil(actor)){
    if(world.addNativeRestoredPetToCurrent===undefined)createNativeSceneMembership(world).addToCurrent(global('global66a810'),actor,-1);
    else call('addNativeRestoredPetToCurrent',global('global66a810'),actor,-1);
    const live=row(global('global66a0e8'),i).fieldc;
    invoke(live,live.execution.field0,0x91c);
   }else{
    if(typeof compare!=='function')fail('captured _stricmp import global5a7350');
    const scene=global('global66a840'),heap=nativeRuntimeMemoryFor(scene)??fail('shared previous Area storage');
    const r=compare(heap.bytes(scene,0x32a),0x63b2b0);if(r?.then)fail('synchronous _stricmp import');
   }
  }
  const heap=nativeRuntimeMemoryFor(global('global66a0e8'))??fail('shared saved vector storage');
  const raw=heap.registerStackStorage(new Uint8Array(0x20)),views=createNativeHeapRecordViews(heap,raw);
  for(let o=0;o<32;o+=4)views.pointers.add(o);
  let active=null;
  try{
   const first=refs.caseReference(views.record(16,16)),target=first.fieldc;retire(first);
   if(!nil(target)){
    const second=refs.caseReference(views.record(0,16));active=second;
    const actor=second.fieldc,table=actor.execution.field0;
    invoke(actor,table,0x2e4,call('getNativeAreaSavedObjectsVector'));
    active=null;links.destroy(second,0);
   }
   const count=world.global66a0ec,backing=world.global66a0e8;destroy(backing,count);
   const objects=global('global66a114'),objectBacking=global('global66a110');world.global66a0ec=0;
   destroy(objectBacking,objects);world.global66a114=0;heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(active)links.destroy(active,0);heap.releaseStackStorage(raw);}throw error;}
 }
 return{restore};
}
