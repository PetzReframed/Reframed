import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativePlanPickUpSprite} from './native-plan-pick-up-sprite.js';
import {createNativePetTargetGate} from './native-pet-target-gate.js';
import {createNativePetTargetMotion} from './native-pet-target-motion.js';
import {createNativePetLocomotionVirtuals} from './native-pet-locomotion-virtuals.js';
import {createNativeGoalTargetTypes} from './native-goal-target-types.js';
import {createNativePetSocialObjects} from './native-pet-social-objects.js';
import {createNativePettingCleanup} from './native-petting-cleanup.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {randomSample} from './goal-selection.js';
// Goal70 PlaySprite546230..546680; jump table546684. No automatic owners/EH.
export function createNativeGoalPlaySpriteExecution(world){
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),low=x=>(Number(x)&255)!==0;
 const call=(n,...args)=>{if(typeof world[n]!=='function')throw Error(`Native play sprite goal requires ${n}.`);const result=world[n].call(world,...args);if(result?.then)throw Error(`Native play sprite goal requires synchronous ${n}.`);return result;};
 function child(actor,table,slot,...args){
  if(world.invokeNativePlaySpriteGoalVirtual!==undefined)return call('invokeNativePlaySpriteGoalVirtual',actor,table,slot,...args);
  if(slot===0x18c)return createNativePetSocialObjects(world).actorVirtual(actor,table,slot,...args);
  if(slot===0x260||slot===0x270)return createNativeGoalTargetTypes(world).invoke(actor,table,slot,...args);
  if(known(table)){
   if(slot===0x35c)return createNativePetTargetGate(world).invoke(actor,table,slot,...args);
   if(slot===0x364)return createNativePetLocomotionVirtuals(world).invoke(actor,table,slot,...args);
   if(slot===0x330)return createNativePetTargetMotion(world).invoke(actor,table,slot,...args);
   if([0x358,0x398,0x39c,0x3a0].includes(slot))return createNativePlanPickUpSprite(world).ownerVirtual(actor,table,slot,...args);
  }
  return call('invokeUnknownNativePlaySpriteGoalVirtual',actor,table,slot,...args);
 }
 const v=(actor,slot,...args)=>child(actor,actor.execution.field0,slot,...args);
 function manager(actor,slot){const m=actor.execution.field3d50,t=m.field0;if(world.invokeNativePlaySpriteGoalManagerVirtual!==undefined)return call('invokeNativePlaySpriteGoalManagerVirtual',m,t,slot);if(t?.address===0x5bf1ec){if(slot===0xc)return m.field14[0];if(slot===0x14)return createNativePettingCleanup(actor,world).updateGoals(m);}return call('invokeUnknownNativePlaySpriteGoalManagerVirtual',m,t,slot);}
 function* managerTask(actor,slot){const m=actor.execution.field3d50,t=m.field0;if(world.invokeNativePlaySpriteGoalManagerVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativePlaySpriteGoalManagerVirtual',m,t,slot));if(t?.address===0x5bf1ec){if(slot===0xc)return yield* resolveNativeTaskResultTask(m.field14[0]);if(slot===0x14)return yield* resolveNativeTaskResultTask(createNativePettingCleanup(actor,world).updateGoalsTask(m));}return yield* resolveNativeTaskResultTask(call('invokeUnknownNativePlaySpriteGoalManagerVirtual',m,t,slot));}
 function* executeTask(input,token){
  const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),status=token.field34;
  token.flag139=1;
  const retry=function*(){manager(actor,0xc).field34=0;return yield* managerTask(actor,0x14);};
  if(status===4){if(low(v(actor,0x358,token.field14))||low(v(actor,0x364,token.field14))){token.field34=5;return;}const next=(token.field134+1)|0;token.field134=next;if(next>3){token.field34=5;return;}return (yield* retry());}
  if(status===3){const phase=token.field3c;if(phase===0||token.field44===96||phase<2)return (yield* retry());/* Original phase==1 RNG arm is unreachable after signed phase<2. */v(actor,0x3a0,10,666);token.field34=5;return;}
  if(status!==0)return;
  if(low(v(actor,0x35c,token.field14))&&!low(v(token.field14,0x260))){token.field34=5;return;}
  const unavailable=v(actor,0x358,token.field14),random=world.nextRandom;
  const draw=()=>{if(typeof random!=='function')throw Error('Native play sprite goal requires nextRandom.');return(randomSample(()=>random.call(world))>>2)%100;};
  if(low(unavailable)||low(v(token.field14,0x260)))token.field3c=0;
  else{const attached=actor.execution.field330c,target=token.field14;token.field3c=attached===target?2+Number(draw()>=50):1;}
  switch(token.field3c){
   case 0:token.field44=96;return;
   case 1:{
    const special=v(token.field14,0x18c,8)===100,kind=v(token.field14,0x18c,2)===12,flagValue=token.field14.execution.field367c,flag=flagValue!==0&&flagValue!==null;
    if(special||!call('getShell').field30||kind&&draw()<90){token.field44=96;return;}
    if(low(v(actor,0x39c))&&low(v(actor,0x330,token.field14))){token.field44=v(actor,0x18c,1)===0?(draw()<75?96:83):83;return;}
    if(v(actor,0x18c,1)===0){token.field44=draw()<75?96:92;return;}
    const pick=draw()>=25&&low(v(actor,0x398));token.field44=pick||flag?9:96;return;
   }
   case 2:{
    token.field44=66;
    if(v(actor,0x18c,1)===0){
     if(!low(v(actor,0x270,token.field54))&&v(token.field54,0x18c,36)<50){token.field68=[154,156,157,158][(randomSample(()=>call('nextRandom'))>>2)%4];return;}
     // AND AL,fb leaves the upper24 bits of -1 intact: result153, not409.
     token.field68=draw()<75?153:158;return;
    }
    token.field68=v(actor,0x18c,1)===1?154+Number(draw()>=50):(draw()<20?154:159);return;
   }
   case 3:{token.field44=6;const cursor='global66a338'in world?world.global66a338:call('getNativeCursorSprite4ba5a0'),links=createNativeReferenceLink(world);links.assign(token.field40.field18,cursor);links.assign(token.field18,cursor);return;}
  }
 }
 return{execute:(...args)=>runNativeSynchronousTask(executeTask(...args)),executeTask,child,manager};
}
