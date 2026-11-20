import {nativePersistentRetirement,markNativePersistentRetirement,clearNativePersistentRetirement} from './native-persistent-retirement.js';
import {createNativeGoalTargetTypes} from './native-goal-target-types.js';
import {isNativePaintFilmTable} from './native-paint-module.js';
import {forgetNativeHauntedHourlyToy} from './native-haunted-mansion-hourly-reference.js';
import {isNativeGoldfishFilmTable} from './native-goldfish.js';
import {isNativeXmasDecorationFilmTable} from './native-xmas-decoration.js';
import {isNativeLegacyEasterEggFilmTable} from './native-legacy-easter-tables.js';
import {isNativeTumbleweedFilmTable} from './native-tumbleweed.js';
import {isNativeDesertTortoiseFilmTable} from './native-desert-tortoise.js';
import {isNativeSurpriseFilmTable} from './native-surprise.js';
import {isNativeCircusCannonFilmTable} from './native-circus-cannon.js';
import {isNativeConfettiFilmstripTable} from './native-confetti-ball.js';
import {isNativeSnowballFilmstripTable} from './native-snowball.js';
import {isNativeKitchenFilmTable} from './native-kitchen-prop-tables.js';
import {createNativeActorRemoval} from './native-actor-removal.js';
import {isNativeEnchantedBoxFilmTable} from './native-enchanted-box-construction.js';
import {isNativeNurseryFilmTable} from './native-nursery-prop-construction.js';
import {NATIVE_SPRITE_BOUNDARY_TABLE} from './native-sprite-boundary.js';
import {createNativeLedgeDestruction} from './native-ledge-destruction.js';
import {isNativePillowFilmstripTable} from './native-toy-resource-initialization.js';
import {isNativeTreatFilmstripTable} from './native-sprite-treat-box.js';
import {isNativeCrumbFilmstripTable} from './native-sprite-food.js';
import {isNativeMistFilmstripTable} from './native-sprite-spray.js';
import {isNativePomPomFilmstripTable} from './native-yellow-cat-dancer.js';
import {isNativeRagdollFilmstripTable} from './native-toy-ragdoll.js';
import {isNativeAdoptionBackgroundFilmTable} from './native-adoption-background-initialization.js';
import {createNativeActorDeletion} from './native-actor-deletion.js';
import {createNativeTextureBitmap,NATIVE_TEXTURE_BITMAP_VTABLE} from './native-texture-bitmap.js';
import {isNativeFamilyRoomFireFilmTable} from './native-family-room-background.js';
import {NATIVE_MOUSE_SPRITE_TABLES} from './native-mouse-sprite-construction.js';
import {createNativeMouseObjectDeletion} from './native-mouse-object-deletion.js';
import {createNativePetEventInsertion} from './native-pet-event-insertion.js';
import {createNativeSceneCandidateQuery,NATIVE_PET_SCENE_PREDICATE,NATIVE_SCENE_KIND_PREDICATE} from './native-scene-candidate-query.js';
import {createNativeWorldFrameOutput} from './native-world-frame-output.js';
import {nativeActorRetainedView} from './native-actor-storage.js';
import {NATIVE_ALPO_CONSTRUCTION_VTABLES} from './native-alpo-construction.js';
import {createNativeReferenceLink,NATIVE_REFERENCE_LINK_VTABLE,NATIVE_SPRITE_REFERENCE_LINK_VTABLE,NATIVE_GLOBAL_PET_OWNER_LINK_VTABLE,NATIVE_TEXTURE_REFERENCE_LINK_VTABLE,NATIVE_TEXTURE_CACHE_LINK_VTABLE,nativeReferenceRow} from './native-reference-link.js';
import {nativeRuntimeMemoryFor,nativeRuntimePointerSlots} from '../shared/native-runtime-memory.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {createNativeStackDestruction} from './native-stack-destruction.js';
import {NATIVE_STACK_VTABLE} from './native-stack-storage.js';
import {createNativeMemoryDestruction} from './native-memory-destruction.js';
import {NATIVE_RAW_MEMORY_VTABLE} from './native-raw-memory.js';
import {createNativeSoundMixer} from './native-sound-mixer.js';
import {createNativeCaseOptions} from './native-case-options.js';
import {createNativeResourceLibrary,NATIVE_RESOURCE_LIBRARY_BASE_VTABLE,NATIVE_RESOURCE_LIBRARY_SMALL_VTABLE,NATIVE_RESOURCE_LIBRARY_LARGE_VTABLE} from './native-resource-library.js';
import {createNativeHostObjectSaving} from './native-host-object-saving.js';
import {createNativeBallzDestruction} from './native-ballz-destruction.js';
import {NATIVE_BALLZ_VTABLES} from './native-ballz-initialization.js';

// Nondeleting AlpoSprite4a6bf0..4a6dd6. Neither the enclosing actor nor its
// displaced virtual reference head is owned here; the derived unwind owns both.
// ScriptSprite47c280, XSprite47c030 and inactive Host4c0620 are recovered.
// Event4cefd0 and active Host4c0620 coordinators preserve snapshot delivery
// and live child reloads. Host persistence4c18d0, option deletion477fd0 and
// unknown deleting/event virtuals remain explicit child services.
// Native exceptions unwind only the current native EH state; host contract
// failures retain the completed prefix. No speculative whole-heap cleanup.
export function createNativeAlpoDestruction(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw new Error(`Native Alpo destruction requires ${name}.`);const value=world[name](...args);if(value?.then)throw new Error(`Native Alpo destruction requires synchronous ${name}.`);return value;};
 const nil=value=>value===null||value===0,links=createNativeReferenceLink(world);
 const samePointer=(first,second)=>{if(first===second)return true;const heap=nativeRuntimeMemoryFor(first);return !!heap&&heap===nativeRuntimeMemoryFor(second)&&heap.token(first)===heap.token(second);};
 function freeField(receiver,key){const value=receiver[key];if(!nil(value)){call('freeNativePetConstruction',value);receiver[key]=null;}}
 function unregister(actor){
  const s=actor.execution,manager=world.global66a810;
  if(!manager)throw new Error('Native Alpo destruction requires global66a810.');
  if(!nil(s.field3b64))createNativeSceneMembership(world).remove(s.field3b64,actor);
  for(let i=0;i<manager.field50;i++){
   // Footprint pass (2026-11-03): for a live base allocation of a heap whose byte and pointer methods are its own,
   // pointerWords(raw)[i] is readPointer(raw, i * 4) below its count and undefined past it, which the slots read.
   const raw=manager.field4c,slots=nativeRuntimePointerSlots(raw);let row;
   if(slots)row=i<slots.count?slots.read(i*4):undefined;
   else{const heap=nativeRuntimeMemoryFor(raw),rows=heap?heap.pointerWords(raw):raw;row=rows[i];}
   if(samePointer(row,actor)){manager.field50=(manager.field50-1)|0;const count=manager.field50;
    if(i<count){const live=manager.field4c,h=nativeRuntimeMemoryFor(live);if(h){const b=h.bytes(live);b.copyWithin(i*4,(i+1)*4,(count+1)*4);}else for(let j=i;j<count;j++)live[j]=live[j+1];}
   }
  }
  return actor;
 }
 function destroy(actor){
  forgetNativeHauntedHourlyToy(actor);
  const s=actor.execution,t=NATIVE_ALPO_CONSTRUCTION_VTABLES;
  const vb=s.field130,host=s.field3430,member=s.field364c;
  s.field0=t.root;host.field0=t.update;member.field0=t.member364c;s[`field${(vb.field4+0x130).toString(16)}`].field0=t.head;
  let stage=9;
  const steps=[()=>world.destroyNativeAlpoScriptSprite?call('destroyNativeAlpoScriptSprite',actor):destroyScript(actor),()=>world.destroyNativeAlpoHost?call('destroyNativeAlpoHost',actor,host):destroyHost(actor,host),()=>{member.field0=t.base364c;freeField(member,'field4');},()=>links.destroy(s.field3b58,0),()=>links.destroy(s.field3b7c,0),()=>freeField(s,'field3ba0'),()=>freeField(s,'field3c18'),()=>links.destroy(s.field3c2c,0),()=>links.destroy(s.field3c3c,0),()=>links.destroy(s.field3c4c,0)];
  try{
   if(world.global66a094===actor){const reference=world.global66a088;if(!reference)throw new Error('Native Alpo destruction requires global66a088 reference.');if(reference.field4!==reference)links.unlink(reference);world.global66a094=null;}
   let child=s.field3c24;if(!nil(child)){if(world.invokeNativeAlpoDestructionVirtual===undefined&&(isNativeEnchantedBoxFilmTable(child.field0)||isNativeNurseryFilmTable(child.field0)||isNativeKitchenFilmTable(child.field0)||child.field0===NATIVE_TEXTURE_BITMAP_VTABLE||isNativePillowFilmstripTable(child.field0)||isNativeTreatFilmstripTable(child.field0)||isNativeCrumbFilmstripTable(child.field0)||isNativeMistFilmstripTable(child.field0)||isNativePomPomFilmstripTable(child.field0)||isNativeRagdollFilmstripTable(child.field0)||isNativeSnowballFilmstripTable(child.field0)||isNativeLegacyEasterEggFilmTable(child.field0)||isNativeCircusCannonFilmTable(child.field0)||isNativeConfettiFilmstripTable(child.field0)||isNativePaintFilmTable(child.field0)||isNativeGoldfishFilmTable(child.field0)||isNativeXmasDecorationFilmTable(child.field0)||isNativeTumbleweedFilmTable(child.field0)||isNativeDesertTortoiseFilmTable(child.field0)||isNativeSurpriseFilmTable(child.field0)||isNativeFamilyRoomFireFilmTable(child.field0)||isNativeAdoptionBackgroundFilmTable(child.field0)))createNativeTextureBitmap(world).destroy(child,1);else call('invokeNativeAlpoDestructionVirtual',child,child.field0,0,1);s.field3c24=null;}
   const shell=call('getShlGlobals');if(!shell.flag2d){if(world.notifyNativeAlpoDestruction4cefd0)call('notifyNativeAlpoDestruction4cefd0',11,actor,actor,actor);else notify(11,actor,actor,actor);}
   child=s.field3678;if(!nil(child)){const table=child.field0;if(world.invokeNativeAlpoDestructionVirtual===undefined&&table===NATIVE_SPRITE_BOUNDARY_TABLE)createNativeLedgeDestruction(world).invoke(child,table,8,1);else call('invokeNativeAlpoDestructionVirtual',child,table,8,1);s.field3678=null;}
   unregister(actor);
   // The three inline reference destructors retain state9 until the vector.
   steps[9]();steps[8]();steps[7]();
   stage=5;steps[6]();stage=4;steps[5]();steps[4]();steps[3]();
   stage=1;steps[2]();stage=0;steps[1]();stage=-1;steps[0]();
  }catch(error){if(Number.isInteger(error?.nativeCode))while(stage>=0){const current=stage--;steps[current]();}throw error;}
  finally{clearNativePersistentRetirement(actor);}
 }
 function unwindSteps(steps){let i=0;try{for(;i<steps.length;i++)steps[i]();}catch(error){if(Number.isInteger(error?.nativeCode))for(i++;i<steps.length;i++)steps[i]();throw error;}}
 function destroyHost(actor,host,explicitHead=null){
  //4c0620 is shared by Alpo Hosts and standalone Area Hosts.
  host.field0={address:0x5b6930};
  const head=typeof explicitHead==='function'?explicitHead():explicitHead??actor.execution[`field${(host.field4.field4+0x3434).toString(16)}`];
  head.field0={address:0x5b6920};
  const rows=raw=>nativeRuntimeMemoryFor(raw)?.pointerWords(raw)??raw;
  try{if(host.flag8){
   const shell=call('getShlGlobals'),retaining=host.flag10a||nativePersistentRetirement(actor),persist=(shell.flag2d||retaining)?1:0,table=host.field0;
   if(table?.address===0x5b6930){if(world.saveNativeAlpoHost4c18d0!==undefined)call('saveNativeAlpoHost4c18d0',host,persist);else createNativeHostObjectSaving(world).save(host,persist);}
   else call('invokeNativeAlpoDestructionVirtual',host,table,0x10,persist);
   if(call('getShlGlobals').flag2d){
    for(let i=0;i<host.field114;i++){const captured=rows(host.field110),child=captured[i];if(!nil(child)){const receiver=child.execution??child;if(world.invokeNativeAlpoDestructionVirtual===undefined){try{createNativeActorDeletion(world).invoke(child,receiver.field0,0,1);}catch(error){const bytes=host.field32a??host.field9,name=bytes instanceof Uint8Array?String.fromCharCode(...bytes.subarray(0,bytes.indexOf(0)<0?bytes.length:bytes.indexOf(0))):'unknown';error.stack+=`\nNative deleting Host owner: ${name}, child index ${i}`;throw error;}}else call('invokeNativeAlpoDestructionVirtual',child,receiver.field0,0,1);captured[i]=null;}}
   }else{
    if(!retaining){const bytes=host.field9;let name='',i=0;for(;i<bytes.length&&bytes[i]!==0;i++)name+=String.fromCharCode(bytes[i]);if(i===bytes.length)throw new Error('Native Alpo destruction requires terminated Host name.');const key=`Host ${name}'s OnceOnly`;if(world.removeNativeAlpoHostOption477fd0!==undefined)call('removeNativeAlpoHostOption477fd0',key);else createNativeCaseOptions(world).removeOption(world.global6658d0,key);}
    for(let i=0;i<host.field114;i++){const child=rows(host.field110)[i];if(!nil(child)){const receiver=child.execution??child;
     // Only saved, live toys inherit persistence; transient treats and pets do not.
     if(retaining&&receiver.flag366a&&!receiver.flag1c8&&!(receiver.field39a8&0x200)&&createNativeGoalTargetTypes(world).invoke(child,receiver.field0,0x20))markNativePersistentRetirement(child);
     if(world.invokeNativeAlpoDestructionVirtual===undefined)createNativeActorRemoval(world).invoke(child,receiver.field0,0x6c,1);else call('invokeNativeAlpoDestructionVirtual',child,receiver.field0,0x6c,1);}}
   }
  }}catch(error){if(Number.isInteger(error?.nativeCode))freeField(host,'field110');throw error;}
  freeField(host,'field110');
 }
 function notify(event,first,second,excluded){
  const allocate=()=>{const raw=call('allocateNativePetConstruction',1);if(nil(raw)){const state=call('getRawMemoryErrorState');state.parameter='0';state.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(new Error('Native event temporary allocation failed.'),{nativeCode:state.code});}nativeRuntimeMemoryFor(raw).bytes(raw).fill(0);return raw;};
  const vector={field0:allocate(),field4:0,field8:0},frames=createNativeWorldFrameOutput(world),queries=createNativeSceneCandidateQuery(world);let filter=null;
  // The slots read pointerWords(storage)[i] as in unregister (footprint pass).
  const at=i=>{const storage=vector.field0,slots=nativeRuntimePointerSlots(storage);if(slots)return i<slots.count?slots.read(i*4):undefined;return (nativeRuntimeMemoryFor(storage)?.pointerWords(storage)??storage)[i];};
  function collect(table){filter=frames.constructPredicate({},0);filter.field0=table;if(world.global66a85c===undefined||!Number.isInteger(world.global66a860))throw new Error('Native Alpo destruction requires registry backing66a85c/count66a860.');
   queries.enumerate({get field110(){return world.global66a85c;},get field114(){return world.global66a860;},flag109:0},vector,filter,0);
   const retiring=filter;filter=null;frames.destroyPredicate(retiring);
  }
  try{
   if(event===11){collect(NATIVE_SCENE_KIND_PREDICATE);for(let i=0;i<vector.field4;i++){const child=at(i);if(child!==excluded){const receiver=child.execution??child;if(world.invokeNativeAlpoDestructionVirtual===undefined&&receiver.field0===NATIVE_MOUSE_SPRITE_TABLES.root)createNativeMouseObjectDeletion(world).notify(child,first);else call('invokeNativeAlpoDestructionVirtual',child,receiver.field0,0x460,first);}}vector.field4=0;}
   collect(NATIVE_PET_SCENE_PREDICATE);
   for(let i=0;i<vector.field4;i++){const child=at(i);if(child!==excluded){const receiver=child.execution??child;if(world.invokeNativeAlpoDestructionVirtual===undefined)createNativePetEventInsertion(world).invoke(child,receiver.field0,0x790,event,first,second);else call('invokeNativeAlpoDestructionVirtual',child,receiver.field0,0x790,event,first,second);}}
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(filter!==null)frames.destroyPredicate(filter);freeField(vector,'field0');}throw error;}
  freeField(vector,'field0');
 }
 function destroyScript(actor){
  const s=actor.execution,heap=nativeRuntimeMemoryFor(actor);
  const at=offset=>`field${offset.toString(16)}`;
  const invoke=(value,slot,...args)=>{
   if(world.invokeNativeAlpoDestructionVirtual!==undefined)return call('invokeNativeAlpoDestructionVirtual',value,value.field0,slot,...args);
   if(slot===0&&value.field0===NATIVE_STACK_VTABLE)return createNativeStackDestruction(world).deleteStack(value,args[0]);
   if(slot===0&&(value.field0?.address??value.field0)===NATIVE_RAW_MEMORY_VTABLE)return createNativeMemoryDestruction(world).deleteMemory(value,args[0]);
   if(slot===0&&(value.field0?.address??value.field0)===0x5ab38c)return createNativeSoundMixer(world).deleteMixer(value,args[0]);
   if(slot===0&&[NATIVE_RESOURCE_LIBRARY_BASE_VTABLE,NATIVE_RESOURCE_LIBRARY_SMALL_VTABLE,NATIVE_RESOURCE_LIBRARY_LARGE_VTABLE].includes(value.field0))return createNativeResourceLibrary(world).deleteLibrary(value,args[0]);
   if(slot===8&&value.field0===NATIVE_BALLZ_VTABLES.ballz)return createNativeBallzDestruction(world).deleteBallz(value,args[0]);
   throw new Error(`Native Alpo destruction requires invokeNativeAlpoDestructionVirtual for table ${Number(value.field0?.address??value.field0).toString(16)} slot ${slot}.`);
  };
  const owned=offset=>{const value=s[at(offset)];if(!nil(value)){invoke(value,0,1);s[at(offset)]=null;}};
  const vec=offset=>freeField(s,at(offset));
  const refs=offset=>links.destroy(s[at(offset)],0);
  function pose(offset){
   const raw=s[at(offset+0xe4)];if(nil(raw))return;
   const list=nativeActorRetainedView(raw);links.destroy(list.fieldc,0);
   const count=list.field4,storage=list.field0;
   if(count){for(let i=0;i<(count>>>0);i++){const ref=nativeReferenceRow(storage,i);if([NATIVE_REFERENCE_LINK_VTABLE,NATIVE_SPRITE_REFERENCE_LINK_VTABLE,NATIVE_GLOBAL_PET_OWNER_LINK_VTABLE,NATIVE_TEXTURE_REFERENCE_LINK_VTABLE,NATIVE_TEXTURE_CACHE_LINK_VTABLE].includes(ref.field0))links.destroy(ref,0);else invoke(ref,8,0);}}
   freeField(list,'field0');call('freeNativePetConstruction',raw);s[at(offset+0xe4)]=null;
  }
  function ballReference(){
   const ref=s.field3074;ref.field0={address:0x5aa8e4};const old=ref.fieldc;
   try{if(!nil(old)){if(ref.field4!==ref){old.field174=(old.field174-1)|0;if(ref.field4!==ref)links.detach(ref);}ref.fieldc=null;if(old.field174<=0)invoke(old,8,1);}}
   catch(error){if(Number.isInteger(error?.nativeCode)){ref.field0={address:0x5aa900};links.destroy(ref,0);}throw error;}
   ref.field0={address:0x5aa900};links.destroy(ref,0);
  }
  function base(){
   const download=()=>{s.field0={address:0x5aa31c};owned(4);};
   const sprite=()=>{s.field0={address:0x5ab380};try{for(const offset of [0x24,0x20,0x28])owned(offset);}catch(error){if(Number.isInteger(error?.nativeCode))download();throw error;}download();};
   unwindSteps([()=>vec(0x1a0),()=>vec(0x194),()=>vec(0x16c),()=>vec(0x160),sprite]);
  }
  const steps=[()=>unwindSteps([()=>vec(0x33e0),()=>vec(0x33d4),()=>vec(0x33c8)]),()=>unwindSteps([()=>vec(0x33b8),()=>vec(0x33ac),()=>vec(0x33a0)]),()=>vec(0x3390),... [0x3378,0x3368,0x3358,0x3344,0x3334,0x3324,0x3314,0x3300,0x32f0].map(offset=>()=>refs(offset)),()=>pose(0x31b8),()=>pose(0x3084),ballReference,base];
  s.field0={address:0x5aa794};s[at(s.field130.field4+0x130)].field0={address:0x5aa784};
  try{if(!s.flag134){for(let i=0;i<6;i++)owned(0x3400+i*4);for(let i=0;i<5;i++)owned(0x341c+i*4);
    if(!nil(s.field33f8)){if(world.unlockNativeAlpoMemory!==undefined)call('unlockNativeAlpoMemory',s.field33f8);else createNativeMemoryDestruction(world).unlock(s.field33f8);if(!nil(s.field33f8))invoke(s.field33f8,0,1);}s.field33f8=null;
    vec(0x33c4);vec(0x33fc);owned(0x32ec);
   }}catch(error){if(Number.isInteger(error?.nativeCode))unwindSteps(steps);throw error;}
  unwindSteps(steps);
 }
 return {destroy,unregister,destroyScript,destroyHost,notify};
}
