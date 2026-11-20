import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativePetWrestleHelpers} from './native-pet-wrestle-helpers.js';
import {createNativePetAreaExit} from './native-pet-area-exit.js';
import {createNativePetLocomotionVirtuals} from './native-pet-locomotion-virtuals.js';
import {createNativePlanCatMoment} from './native-plan-cat-moment.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {randomSample} from './goal-selection.js';
// Pet4c0:4fa430..4fa493;4c8:4fa4a0..4fa4d1;4c4:4fa4e0..4fa52a.
export function createNativePetCatFightHelpers(world){
 const low=x=>(Number(x)&255)!==0,known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native cat fight requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native cat fight requires synchronous ${n}.`);return r;};
 const v=(a,s,...x)=>invoke(a,a.execution.field0,s,...x);
 function invoke(a,t,s,...args){
  if(world.invokeNativeCatFightVirtual!==undefined)return call('invokeNativeCatFightVirtual',a,t,s,...args);
  if(known(t)){
   if(s===0x4c0)return end(a,args[0]);if(s===0x4c8)return attack(a);if(s===0x4c4)return response(args[0]);
   if(s===0xb4)return createNativePetAreaExit(world).invoke(a,a,t,s,...args);
   if([0x26c,0x318,0x368].includes(s))return createNativePetLocomotionVirtuals(world).invoke(a,t,s,...args);
  }
  return createNativePetWrestleHelpers(world).invoke(a,t,s,...args);
 }
 function* endTask(actor,flag){const s=actor.execution;if(!low(s.flag4998))return;const table=s.field0;s.flag4998=0;const held=invoke(actor,table,0x100);if(low(invoke(actor,table,0x26c,held)))v(actor,0x3a0,-1,666);if(low(flag)){v(actor,0x84,0,5);const m=s.field3d50;yield* createNativePlanCatMoment(world).managerVirtualTask(actor,m,m.field0,0x5c,3);}}
 const end=(...args)=>runNativeSynchronousTask(endTask(...args));
 function* invokeTask(a,t,slot,...args){if(world.invokeNativeCatFightVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeCatFightVirtual',a,t,slot,...args));if(known(t)&&slot===0x4c0)return yield* endTask(a,args[0]);return yield* resolveNativeTaskResultTask(invoke(a,t,slot,...args));}
 function attack(actor){actor.execution.flag4b88=1;const draw=(randomSample(()=>call('nextRandom'))>>2)%101;return draw<30?267:draw<60?268:269;}
 function response(peer){const s=peer.execution;if(!low(s.flag4b88))return 0;s.flag4b88=0;return({267:270,268:271,269:272})[s.field4b30]??0;}
 return{invoke,invokeTask,endTask,end,attack,response};
}
