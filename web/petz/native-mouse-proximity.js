import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {NATIVE_MOUSE_SPRITE_TABLES} from './native-mouse-sprite-construction.js';
import {createNativePetLocomotionVirtuals} from './native-pet-locomotion-virtuals.js';
import {createNativeFramePointVirtuals} from './native-frame-point-virtuals.js';
import {createNativePetBiorhythmUpdate} from './native-pet-biorhythm-update.js';
import {createNativeSceneCandidateQuery,NATIVE_PET_SCENE_PREDICATE} from './native-scene-candidate-query.js';
import {createNativeReferenceHeadDestruction} from './native-reference-head-destruction.js';
// Mouse+48452cb60..52cccd and +48852ccd0..52cdb8. The null-target query
// checks every live vector entry; finding a nearby Pet does not end iteration.
export function createNativeMouseProximity(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native Mouse proximity requires ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native Mouse proximity requires synchronous ${name}.`);return r;},nil=x=>x===null||x===0;
 function frame(actor,size){const heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeMouseProximityStackBytes',actor,size);if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==size)throw Error('Native Mouse proximity requires actual shared automatic storage.');const raw=heap.registerStackStorage(bytes);return{heap,raw,views:createNativeHeapRecordViews(heap,raw)};}
 function invoke(actor,table,slot,...args){if(world.invokeNativeMouseProximityVirtual!==undefined)return call('invokeNativeMouseProximityVirtual',actor,table,slot,...args);if(table===NATIVE_MOUSE_SPRITE_TABLES.root){if(slot===0x488)return close(actor,...args);if(slot===0x318)return createNativePetLocomotionVirtuals(world).invoke(actor,table,slot,...args);if(slot===0x34){const p=createNativeFramePointVirtuals(world).invoke(actor,table,slot);args[0].field0=p.x;args[0].field4=p.y;return args[0];}}throw Error('Native Mouse proximity requires recovered captured virtual.');}
 function close(actor,target){const s=actor.execution,{heap,raw,views}=frame(actor,16),a=views.record(0,8),b=views.record(8,8);invoke(actor,s.field0,0x318,a,target);invoke(actor,s.field0,0x34,b);const dy=(a.field4-b.field4)|0,dx=(a.field0-b.field0)|0,squared=(Math.imul(dy,dy)+Math.imul(dx,dx))|0,distance=Math.sqrt(squared),rounded=Number.isFinite(distance)?Math.trunc(distance+0.5)|0:0;
  const backing=heap.readPointer(actor,0x3d4c),tv=createNativeHeapRecordViews(heap,backing);tv.pointers.add(44);const trait=tv.record(44,44),value=createNativePetBiorhythmUpdate(world).traitVirtual(trait,trait.field0,0xc),threshold=(100+Math.trunc(Math.imul(50,value)/100))|0,result=Number(rounded<threshold);heap.releaseStackStorage(raw);return result;
 }
 function nearby(actor,target){const s=actor.execution,{heap,raw,views}=frame(actor,28);let vector=null,head=null,stage=-1;
  const freeVector=()=>{const backing=vector.field0;if(!nil(backing)){call('freeNativePetConstruction',backing);vector.field0=null;}};
  try{
   if(!nil(target)){const cursor=()=>('global66a338'in world?world.global66a338:call('getNativeCursorSprite4ba5a0'));if(target===cursor()){const current=cursor();if((current.execution??current).flag3cc8){heap.releaseStackStorage(raw);return 0;}}const result=invoke(actor,s.field0,0x488,target);heap.releaseStackStorage(raw);return result;}
   views.pointers.add(0);vector=views.record(0,12);vector.field0=null;vector.field4=0;vector.field8=0;vector.field0=call('allocateNativePetConstruction',1);if(nil(vector.field0)){const error=call('getRawMemoryErrorState');error.parameter='0';error.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Mouse proximity allocation failed'),{nativeCode:error.code});}heap.bytes(vector.field0).fill(0);stage=0;
   for(const offset of[12,16,20])views.pointers.add(offset);head=views.record(12,16);head.field8=head;head.field4=head;head.field0=NATIVE_PET_SCENE_PREDICATE;head.fieldc=0;stage=1;
   createNativeSceneCandidateQuery(world).query(world.global66a820,vector,head,0);stage=0;createNativeReferenceHeadDestruction(world).destroy(head);
   let result=0;for(let i=0;i<vector.field4;i++){const backing=vector.field0,table=s.field0,entry=heap.pointerWords(backing)[i];if(Number(invoke(actor,table,0x488,entry))&255)result=1;}
   stage=-1;const backing=vector.field0;if(!nil(backing))call('freeNativePetConstruction',backing);heap.releaseStackStorage(raw);return result;
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(stage===1){stage=0;createNativeReferenceHeadDestruction(world).destroy(head);}if(stage===0)freeVector();heap.releaseStackStorage(raw);}throw error;}
 }
 return{nearby,close,invoke};
}
