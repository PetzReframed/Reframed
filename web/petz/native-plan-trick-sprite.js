import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativePlanTrickPreWait} from './native-plan-trick-pre-wait.js';
import {createNativePlanPickUpSprite} from './native-plan-pick-up-sprite.js';
import {createNativePlanPlayFetch} from './native-plan-play-fetch.js';
import {createNativePlanClimbWall} from './native-plan-climb-wall.js';
import {createNativePetTricks} from './native-pet-tricks.js';
import {createNativePetCandidateSelection} from './native-pet-candidate-selection.js';
import {createNativePetTargetGate} from './native-pet-target-gate.js';
import {createNativePetPickupAttachment} from './native-pet-pickup-attachment.js';
import {createNativePetCaseZSort} from './native-pet-case-z-sort.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativePetSocialObjects} from './native-pet-social-objects.js';
import {createNativePetPreferredPlayTarget} from './native-pet-preferred-play-target.js';

// Sprite trick plans chosen by Pet+894 into TrainTricks' +30. All share the
// trick entry (status0: +30==3 jumps to phase4), the target pick of phase0
// (pet with WORD +3694 == +2c, else Pet+82c/+830; +30 from +358/+36c), the
// finish (+8a8(goal target, Empty, 1, 0), manager +54) and a tail whose
// failures pause +3a0(-1,666) first.
// Plan99 trickBounceOnSprite 5bf0b0 56e850..56ebcc (map 56ebec, phases0..16).
// Plan100 trickFetchSprite 5bf0c0 56ec40..56ef0f (map 56ef28, phases0..12).
// Plan104 trickSlideOnWall 5bf100 56f900..56fd60 (map 56fd7c, phases0..12).
// Plan105 trickToyBalance 5bf110 56fdd0..5700cc (direct phase compares).
export const NATIVE_TRICK_SPRITE_PLAN_TABLES=Object.freeze({99:0x5bf0b0,100:0x5bf0c0,104:0x5bf100,105:0x5bf110});
export function createNativePlanTrickSprite(world,id){
 if(!(id in NATIVE_TRICK_SPRITE_PLAN_TABLES))throw Error(`Native trick sprite plan ${id} is not recovered.`);
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native trick sprite plan requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native trick sprite plan requires synchronous ${n}.`);return r;};
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),nil=x=>x===null||x===0||x===undefined,low=x=>(Number(x)&255)!==0;
 const empty=()=>'global66acf8'in world?world.global66acf8:call('getNativeNullSprite');
 const shell=()=>world.getShlGlobals===undefined?call('getShell'):call('getShlGlobals');
 const base=createNativePlanTrickPreWait(world),managers=createNativePlanPickUpSprite(world),hook='invokeNativeTrickSpritePlanVirtual';
 function* ownerTask(a,t,slot,...args){
  if(world[hook]!==undefined)return yield* resolveNativeTaskResultTask(call(hook,a,t,slot,...args));
  if(known(t)){
   if(slot===0x82c||slot===0x830)return createNativePetTricks(world,(r,next,...rest)=>owner(r,r.execution.field0,next,...rest)).invoke(a,slot,...args);
   if(slot===0x380)return createNativePetCandidateSelection(world).select(...args);
   if(slot===0x35c)return createNativePetTargetGate(world).invoke(a,t,slot,...args);
   if(slot===0x32c)return createNativePetPickupAttachment(world).invoke(a,t,slot,...args);
   if(slot===0x330)return createNativePetCaseZSort(world).invoke(a,t,slot,...args);
   if(slot===0x6fc)return yield* createNativePlanPlayFetch(world).ownerVirtualTask(a,t,slot,...args);
   if(slot===0x6a4)return yield* createNativePlanClimbWall(world).ownerVirtualTask(a,t,slot,...args);
   if(slot===0x394)return createNativePetPickupAttachment(world).invoke(a,t,slot,...args);
   if(slot===0x768)return createNativePetPreferredPlayTarget(world).invoke(a,t,slot,...args);
  }
  return yield* base.ownerVirtualTask(a,t,slot,...args);
 }
 const owner=(...args)=>runNativeSynchronousTask(ownerTask(...args));
 function* executeTask(input,plan){
  const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),s=actor.execution,saved=plan.field4;
  const v=(slot,...args)=>owner(actor,s.field0,slot,...args),vTask=(slot,...args)=>ownerTask(actor,s.field0,slot,...args);
  const m=(slot,...args)=>{const receiver=s.field3d50,t=receiver.field0;return resolveNativeTaskResultTask(world.invokeNativeTrickSpritePlanManagerVirtual===undefined?managers.managerVirtualTask(actor,receiver,t,slot,...args):call('invokeNativeTrickSpritePlanManagerVirtual',receiver,t,slot,...args));};
  const pause=()=>v(0x3a0,-1,0x29a);
  function* finish(){const goal=yield* m(0xc),target=goal.field14;v(0x8a8,target,empty(),1,0);yield* m(0x54);}
  // Phase0 of Plans99/100/105: the explicit pet ID, else the trick's own finder.
  function* pickTarget(){
   let target=null;
   if(plan.field2c!==-1){
    const count=world.global66a860;if(!Number.isInteger(count))throw Error('Native trick sprite plan requires pet registry count66a860.');
    const storage=world.global66a85c,pets=nativeRuntimeMemoryFor(storage)?.pointerWords(storage)??storage,wanted=plan.field2c&0xffff;
    for(let i=0;i<count;i++){const pet=pets[i];if((pet.execution.field3694&0xffff)===wanted){target=pet;break;}}
   }else target=v(id===99||id===105?0x82c:0x830);
   if(nil(target)){yield* m(0x58);return;}
   createNativeReferenceLink(world).assign(s.field4b10,target);
   if(id===99)plan.field30=low(v(0x358,target))?1:3;
   else plan.field30=low(v(0x358,target))?1:low(v(0x36c,target))?3:2;
   yield* finish();
  }
  // Tail of Plans99/100/105: remainder1 pauses and fails when the target is
  // accepted, in the Case or held by another; 2 finishes with5; 3 pauses and fails.
  function* tail(){
   if(saved!==plan.field4)return;
   const remainder=plan.field38%4,target=plan.field14;
   if(remainder===1&&(low(v(0x358,target))||low(v(0x330,target))||low(v(0x32c,target)))){pause();yield* m(0x58);return;}
   if(remainder===2){plan.field34=5;yield* m(0x50,plan);}else if(remainder===3){pause();yield* m(0x58);}
  }
  if(plan.field34===0){
   plan.field34=1;
   if(id===104){
    if(plan.field30===0){plan.field30=3;createNativeReferenceLink(world).assign(s.field4b10,nil(plan.field14)?null:plan.field14);return yield* finish();}
    if(!(yield* slideEntry()))return;
   }else if(plan.field30===3){yield* m(0x68,plan,4);return;}
  }
  if(id===104)return yield* slidePhase();
  const phase=plan.field38;
  if(id===105){
   if(phase===0)return yield* pickTarget();
   if(phase===8){pause();return yield* finish();}
   if(phase===4){
    pause();const target=plan.field14,ball=v(0xe8,0x14);v(0x394,target,ball,0,-1,0,1,0);
    yield* vTask(0x6e0,plan.field28,0,plan.field14,plan.field24,1);
   }
   return yield* tail();
  }
  if(phase===0)return yield* pickTarget();
  if(id===99){
   if(phase===4){v(0x740);s.field3da4=1;s.flag3d70=1;s.flag3d71=0;yield* vTask(0x6b8,plan.field14);}
   else if(phase===8){
    plan.field4c=0;v(0x744);s.field3cb0=v(0xe8,0x14);const point=v(0x318,{},plan.field14);s.field3cc4=point.field0;s.field3cc8=point.field4;
    yield* vTask(0x6fc,plan.field14,0x52);
   }else if(phase===11){const target=plan.field14;yield* m(0x68,plan,Number(createNativePetSocialObjects(world).actorVirtual(target,target.execution.field0,0x18c,8))===100?16:4);return;}
   else if(phase===12)yield* vTask(0x6e0,plan.field28,0,plan.field14,plan.field24,1);
   else if(phase===16){pause();return yield* finish();}
   return yield* tail();
  }
  // Plan100
  if(phase===4){
   v(0x740);s.field3d5c=s.field3e04;s.field3d68=0x40;s.flag3d74=1;yield* vTask(0x6b8,plan.field24);v(0x8b8,0x5d);
  }else if(phase===8){
   if(!low(v(0x36c,plan.field14))){yield* m(0x68,plan,12);return;}
   yield* vTask(0x678,0x4e,0);
  }else if(phase===12)return yield* finish();
  return yield* tail();
  // Plan104 status0 with +30 set: snapshot the Shell view into +90..+9c and
  // pick the wall side +bc (1 left, 2 right, 5 none) from mode +28, the
  // heading (+374) and the pet's +318 point; near walls jump to 8, else 4.
  function* slideEntry(){
   const view=shell();plan.field90=view.field2ac.left;plan.field98=view.field2b4;plan.field94=view.field2b0;plan.field9c=view.field2b8;
   const heading=Number(v(0x374,actor))|0,point=v(0x318,{},actor),x=point.field0|0,y=point.field4|0,width2=(s.field3e04<<1)|0,mode=plan.field28;
   const near=angle=>Math.abs(angle|0)<0x32,jump=function*(phase){yield* m(0x68,plan,phase);};
   if(mode===1){plan.fieldbc=5;yield* jump(near(heading)?8:4);return false;}
   if(mode===3||mode===4){
    plan.fieldbc=mode===3?1:2;const edge=mode===3?(x-shell().field2ac.left)|0:(shell().field2b4-x)|0;
    if(edge<width2){yield* jump(near((heading-0x40)|0)?8:4);return false;}
    const wall=mode===3?(shell().field2ac.left+width2)|0:(shell().field2b4-width2)|0,helper=s.field4aec;
    createNativeAlpoDrawPoint(helper,world).setDrawPoint({},wall,y);return true;
   }
   if(near((heading-0x40)|0)&&((x-shell().field2ac.left)|0)<width2){plan.fieldbc=1;yield* jump(8);return false;}
   if(near((heading+0x40)|0)&&((shell().field2b4-x)|0)<width2){plan.fieldbc=2;yield* jump(8);return false;}
   plan.fieldbc=5;yield* jump(near(heading)?8:4);return false;
  }
  function* slidePhase(){
   const phase=plan.field38;
   if(phase===0){v(0x740);s.flag3d71=0;yield* vTask(0x6b8,s.field4aec);}
   else if(phase===2){
    const heading=Number(v(0x374,actor))|0,wall=plan.fieldbc===1?0x40:-0x40;
    if(Math.abs((heading-wall)|0)<0x32){yield* m(0x68,plan,8);return;}
   }else if(phase===4)yield* vTask(0x65c,0);
   else if(phase===8)yield* vTask(0x6a4,plan.fieldbc,1);
   else if(phase===12)return yield* finish();
   if(saved!==plan.field4)return;
   const remainder=plan.field38%4;
   if(remainder===1){const view=shell();if(plan.field90!==view.field2ac.left||plan.field94!==view.field2b0||plan.field98!==view.field2b4||plan.field9c!==view.field2b8)yield* m(0x58);return;}
   if(remainder===2){plan.field34=5;yield* m(0x50,plan);}else if(remainder===3)yield* m(0x58);
  }
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,ownerVirtual:owner,ownerVirtualTask:ownerTask};
}
