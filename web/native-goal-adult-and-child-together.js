import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativeGoalTugExecution} from './native-goal-tug-execution.js';
import {createNativePetSocialObjects} from './native-pet-social-objects.js';
import {randomSample} from './goal-selection.js';
// Goal2/table5be420,536750..536863; jump table536864..536878.
export function createNativeGoalAdultAndChildTogether(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native adult-and-child goal requires ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native adult-and-child goal requires synchronous ${name}.`);return r;};
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address);
 function child(a,t,slot,...args){if(world.invokeNativeAdultAndChildVirtual!==undefined)return call('invokeNativeAdultAndChildVirtual',a,t,slot,...args);if(slot===0x18c)return createNativePetSocialObjects(world).actorVirtual(a,t,slot,...args);return createNativeGoalTugExecution(world).child(a,t,slot,...args);}
 function* childTask(a,t,slot,...args){if(world.invokeNativeAdultAndChildVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeAdultAndChildVirtual',a,t,slot,...args));return yield* createNativeGoalTugExecution(world).childTask(a,t,slot,...args);}
 function* executeTask(input,token){
  const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1);
  token.flag139=1;const peer=token.field24,draw=()=>randomSample(()=>call('nextRandom'))>>2;let choice=draw()%5+1;
  if((choice===3||choice===4)&&peer!==null&&peer!==0&&(child(actor,actor.execution.field0,0x18c,1)===0||child(peer,peer.execution.field0,0x18c,1)===0))choice=[1,2,5][draw()%3];
  const first=[325,327,343,345,347][choice-1],second=first+1,forward=(Number(child(actor,actor.execution.field0,0x920,peer))&255)!==0,table=actor.execution.field0;
  yield* childTask(actor,table,0x804,token,forward?first:second,forward?second:first,75);
 }
 return{execute:(...args)=>runNativeSynchronousTask(executeTask(...args)),executeTask,child};
}
