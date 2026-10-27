import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {NATIVE_MOUSE_SPRITE_TABLES} from './native-mouse-sprite-construction.js';
import {createNativeReferenceLink,constructNativeSpriteReference} from './native-reference-link.js';
import {createNativePetStateLocomotion} from './native-pet-state-locomotion.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {nativeRuntimeMemoryFor} from './native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {randomSample} from './goal-selection.js';
import {createNativeScriptAttachmentCore} from './native-script-attachment-core.js';
import {createNativePetPickupAttachment} from './native-pet-pickup-attachment.js';
import {createNativeGoalTargetTypes} from './native-goal-target-types.js';
import {nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {nativeAdoptionBallKind} from './native-adoption-ball-construction.js';
import {nativeStarterToyKind} from './native-adoption-starter-toy-construction.js';
// CharacterSprite+3a0,4b6ee0..4b7186. Detach/drop a held sprite; a null
// held-target getter exits without changing animation, scene, references or RNG.
// Nonnull held-body47f3a0 retains BallState capacity and detaches both actors.
export function createNativeScriptSpriteAttachment(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native script sprite attachment requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native script sprite attachment requires synchronous ${n}.`);return r;};
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),low=v=>(Number(v)&255)!==0,nil=v=>v===null||v===0;
 const s=a=>a.execution,links=createNativeReferenceLink(world);
 function invoke(actor,table,slot,...args){
  if(world.invokeNativeScriptSpriteAttachmentVirtual!==undefined)return call('invokeNativeScriptSpriteAttachmentVirtual',actor,table,slot,...args);
  if(table===NATIVE_MOUSE_SPRITE_TABLES.root||known(table)||nativeFamilyRoomToyKind(table)||nativeAdoptionBallKind(table)||['milk','bone','stick','tug','autoroll'].includes(nativeStarterToyKind(table))){ //every ball, chew, disc, doll, Plush, EdibleSprite and Auto-Rolling Ball module imports the same bodies
   if([0x10,0x1c,0x20,0x26c,0x270].includes(slot))return createNativeGoalTargetTypes(world).invoke(actor,table,slot,...args);
   if([0x220,0x280,0x288].includes(slot))return createNativePetPickupAttachment(world).invoke(actor,table,slot,...args);
  }
  if(table===NATIVE_MOUSE_SPRITE_TABLES.root){if(slot===0x3a0)return drop(actor,...args);if(slot===0x100)return s(actor).field32fc;}
  if(known(table)){
   if(slot===0x3a0)return drop(actor,...args);
   if(slot===0x100)return s(actor).field32fc;
   if(slot===0x10)return 1;
   if(slot===0x1c||slot===0x20)return 0;
   if(slot===0x374)return createNativePetStateLocomotion(world).invoke(actor,table,slot,...args);
   if(slot===0x738)return createNativePetPickupAttachment(world).carrying(actor,...args);
  }
  return call('invokeUnknownNativeScriptSpriteAttachmentVirtual',actor,table,slot,...args);
 }
 const v=(actor,slot,...args)=>invoke(actor,s(actor).field0,slot,...args);
 function drop(actor,speed,angle){
  if(nil(v(actor,0x100)))return;
  const target=v(actor,0x100);
  if(world.clearNativeScriptSpriteAttachment47f3a0!==undefined)call('clearNativeScriptSpriteAttachment47f3a0',actor);else createNativeScriptAttachmentCore(world).clear(actor);
  if(!nil(target)){
   if(low(v(target,0x1c)))links.assign(s(target).field3d90,null);
   if(low(v(target,0x20))){v(target,0x220,0,actor);v(target,0x280,0);}
   if(speed!==-1&&!low(v(actor,0x26c,target))&&!low(v(actor,0x270,target))){
    v(target,0x280,speed);
    const direction=angle===0x29a?((randomSample(()=>call('nextRandom'))>>2)%256)-128:angle;
    v(target,0x288,direction);
   }
   if(world.addNativeAttachmentToCurrentArea!==undefined)call('addNativeAttachmentToCurrentArea',world.global66a810,target,-1);
   else createNativeSceneMembership(world).addToCurrent(world.global66a810,target,-1);
  }
  if(!low(v(actor,0x10)))return;
  if(!nil(s(actor).field3ef4))v(actor,0x738,0);
  if(nil(target))return;
  const distance=v(actor,0x374,actor),absolute=distance<0?(-distance)|0:distance;
  links.assign(s(target).field3b7c,actor);s(target).field3b8c=absolute<64?3:0;
  const heap=nativeRuntimeMemoryFor(actor);if(!heap)throw Error('Native script sprite attachment requires shared actor.');
  const bytes=call('getNativeScriptSpriteAttachmentStackBytes',16);
  if(!(bytes instanceof Uint8Array)||bytes.length!==16)throw Error('Native script sprite attachment requires exact16-byte stack storage.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw);for(const x of[0,4,8,12])views.pointers.add(x);
  const temporary=constructNativeSpriteReference(views.record(0,16));
  try{
   links.assign(temporary,target);links.assign(s(actor).field4930,temporary.fieldc);
   const next=temporary.field4;if(next!==temporary){next.field8=temporary.field8;temporary.field8.field4=temporary.field4;}
   heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode)){links.destroy(temporary,0);heap.releaseStackStorage(raw);}throw error;}
 }
 return{drop,invoke};
}
