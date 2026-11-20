import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativePetGoalNotification} from './native-pet-goal-notification.js';
import {createNativeGoalTokens} from './native-petting-cleanup.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {createNativePersonalityReinforcement,nativeReinforcementGoalDescriptor} from './native-personality-reinforcement.js';
// Pet+8b0 LearnByReinforcement57b300..57b578. Goal eligibility never
// suppresses the separate control-sprite association.4098f0 is native RET.
export function createNativePetReinforcement(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native pet reinforcement requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native pet reinforcement requires synchronous ${n}.`);return r;};
 function learn(actor,goal,positive,gated,banner){
  const heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativePetReinforcementStackBytes',0x140);if(!(bytes instanceof Uint8Array)||bytes.length!==0x140)throw Error('Native pet reinforcement requires exact scratch.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),cleanup=createNativePetGoalNotification(world),personality=createNativePersonalityReinforcement(world),token=cleanup.projectGoal(views,0);let active=false;
  try{
   const id=goal.field4;
   if(id===-1||nativeReinforcementGoalDescriptor(world,id).flag16){
    personality.reinforce(actor.execution.field3d44,goal,positive,gated);
    if((positive&255)&&!(gated&255)&&(banner&255)){
     const cursor=world.global66a240,storage=cursor.execution.field3650;
     const source=heap.bytes(storage,0x1f80,576),destination=heap.bytes(world.global647d28,0,576);
     for(let i=0;i<144;i++)destination.set(source.subarray(i*4,i*4+4),i*4);
    }
   }
   const prior=goal.field40.field8.fieldc,control=actor.execution.field32fc;
   if(control!==null&&control!==0&&control!==prior){
    createNativeGoalTokens(actor,world).constructGoal(token);active=true;
    createNativeReferenceLink(world).assign(token.field8,control);
    personality.reinforce(actor.execution.field3d44,token,positive,gated);
    active=false;cleanup.destroyGoal(token);
   }
   heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(active)cleanup.destroyGoal(token);heap.releaseStackStorage(raw);}throw error;}
 }
 function invoke(actor,table,slot,...args){if(slot===0x8b0&&(isNativeBreedVtable(table)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(table?.address)))return learn(actor,...args);return call('invokeUnknownNativePetReinforcementVirtual',actor,table,slot,...args);}
 return{learn,invoke};
}
