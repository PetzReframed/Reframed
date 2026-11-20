import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativePetTargetRemoval} from './native-pet-target-removal.js';
import {createNativeGoalManagerQueries} from './native-goal-manager-queries.js';
import {createNativeGoalManagerRequest} from './native-goal-manager-request.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeReferenceLink,constructNativeSpriteReference} from './native-reference-link.js';
import {createNativeGoalTokens} from './native-petting-cleanup.js';
import {createNativePetGoalNotification} from './native-pet-goal-notification.js';
import {createNativeGoalInsertion} from './native-goal-insertion.js';
import {createNativePetAreaExit} from './native-pet-area-exit.js';
import {createNativePetGoalPause} from './native-pet-goal-pause.js';
import {createNativeTraitMapping} from './native-trait-mapping.js';
import {createNativePetLocomotionVirtuals} from './native-pet-locomotion-virtuals.js';
import {createNativePetBiorhythmPosition} from './native-pet-biorhythm-position.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativePetGoalTargetInfo} from './native-pet-goal-target-info.js';

// Emotion4 (EmotionAnger)/Pet+77c, 535640..53583f: the same shape with goal 24.
// Emotion5/Pet+784,535860..5358fd. Started publication precedes goal
// removal; both query gates and the final countdown read the live token.
export function createNativePetEmotionBehavior(world){
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),nil=x=>x===null||x===0;
 const call=(n,...args)=>{if(typeof world[n]!=='function')throw Error(`Native emotion behavior requires ${n}.`);const r=world[n](...args);if(r?.then)throw Error(`Native emotion behavior requires synchronous ${n}.`);return r;};
 function manager(owner,slot,...args){
  const m=owner.execution.field3d50,t=m.field0;
  if(world.invokeNativeEmotionBehaviorManagerVirtual!==undefined)return call('invokeNativeEmotionBehaviorManagerVirtual',owner,m,t,slot,...args);
  if(t?.address===0x5bf1ec){
   if(slot===0x30)return createNativePetTargetRemoval(world).managerVirtual(owner,m,t,slot,...args);
   if(slot===8)return createNativeGoalManagerQueries(world).invoke(m,t,slot,...args);
   if(slot===0x3c)return createNativeGoalManagerRequest(world).invoke(owner,m,t,slot,...args);
  }
  return call('invokeUnknownNativeEmotionBehaviorManagerVirtual',owner,m,t,slot,...args);
 }
 function* managerTask(owner,slot,...args){const m=owner.execution.field3d50,t=m.field0;if(world.invokeNativeEmotionBehaviorManagerVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeEmotionBehaviorManagerVirtual',owner,m,t,slot,...args));if(t?.address===0x5bf1ec&&slot===0x3c)return yield* createNativeGoalManagerRequest(world).invokeTask(owner,m,t,slot,...args);return yield* resolveNativeTaskResultTask(call('invokeUnknownNativeEmotionBehaviorManagerVirtual',owner,m,t,slot,...args));}
 function* execute5Task(owner,token){
  if(!known(owner?.execution?.field0))throw Error('Native emotion5 requires verified Pet receiver.');
  if(token.field28===0){const lifetime=token.field2c;token.field28=1;if(lifetime>90){manager(owner,0x30,token.field8.fieldc,0);manager(owner,0x30,token.field18.fieldc,0);}}
  if(token.field2c>85&&nil(manager(owner,8,-1,token.field8.fieldc,null,0))&&nil(manager(owner,8,-1,null,token.field18.fieldc,0)))yield* managerTask(owner,0x3c,0,20,token.field8.fieldc,token.field18.fieldc,0);
  token.field2c=(token.field2c-1)|0;
 }
 // EmotionAnger 535640: once, above 75, both targets lose their goals (+30); from 90 on,
 // without a goal 24 aimed at the first target (+8), goal 24 at 98 with the token's
 // targets, +28 = 0x1f1, +2c = 1 and +30 = 1 (GoalToken 51a460, manager +10).
 function* execute4Task(owner,token){
  if(!known(owner?.execution?.field0))throw Error('Native emotion4 requires verified Pet receiver.');
  if(token.field28===0){token.field28=1;if(token.field2c>75){manager(owner,0x30,token.field8.fieldc,0);manager(owner,0x30,token.field18.fieldc,0);}}
  if(token.field2c>=90&&nil(manager(owner,8,24,token.field8.fieldc,null,0))){
   const heap=nativeRuntimeMemoryFor(owner),raw=heap.registerStackStorage(new Uint8Array(0x180)),views=createNativeHeapRecordViews(heap,raw),links=createNativeReferenceLink(world),notifications=createNativePetGoalNotification(world);
   for(let n=0x140;n<0x160;n+=4)views.pointers.add(n);
   const goal=notifications.projectGoal(views,0),second=constructNativeSpriteReference(views.record(0x150,16)),first=constructNativeSpriteReference(views.record(0x140,16));let live=true,made=null;
   try{
    links.assign(second,token.field18.fieldc);links.assign(first,token.field8.fieldc); //4ff830 copies, second first
    createNativeGoalTokens(owner,world).constructParameterizedGoal(goal,24,98,first,second,0x1f1,1,1);live=false;made=goal;
    const m=owner.execution.field3d50;
    if(world.invokeNativeEmotionBehaviorManagerVirtual!==undefined)yield* resolveNativeTaskResultTask(call('invokeNativeEmotionBehaviorManagerVirtual',owner,m,m.field0,0x10,goal));
    else if(m.field0?.address===0x5bf1ec)yield* createNativeGoalInsertion(owner,world).addGoalTask(m,goal);
    else call('invokeUnknownNativeEmotionBehaviorManagerVirtual',owner,m,m.field0,0x10,goal);
    notifications.destroyGoal(goal);made=null;heap.releaseStackStorage(raw);
   }catch(error){if(Number.isInteger(error?.nativeCode)){if(made)notifications.destroyGoal(made);if(live){links.destroy(first,0);links.destroy(second,0);}heap.releaseStackStorage(raw);}throw error;}
  }
  token.field2c=(token.field2c-1)|0;
 }
 // GoalToken 51a460(id, priority, first, second, +28, +2c, +30) through GoalManager +10.
 function* addGoalTask(owner,id,priority,firstTarget,secondTarget,a28,a2c,a30){
  const heap=nativeRuntimeMemoryFor(owner),raw=heap.registerStackStorage(new Uint8Array(0x180)),views=createNativeHeapRecordViews(heap,raw),links=createNativeReferenceLink(world),notifications=createNativePetGoalNotification(world);
  for(let n=0x140;n<0x160;n+=4)views.pointers.add(n);
  const goal=notifications.projectGoal(views,0),second=constructNativeSpriteReference(views.record(0x150,16)),first=constructNativeSpriteReference(views.record(0x140,16));let live=true,made=null;
  try{
   links.assign(second,secondTarget);links.assign(first,firstTarget);
   createNativeGoalTokens(owner,world).constructParameterizedGoal(goal,id,priority,first,second,a28,a2c,a30);live=false;made=goal;
   const m=owner.execution.field3d50;
   if(world.invokeNativeEmotionBehaviorManagerVirtual!==undefined)yield* resolveNativeTaskResultTask(call('invokeNativeEmotionBehaviorManagerVirtual',owner,m,m.field0,0x10,goal));
   else if(m.field0?.address===0x5bf1ec)yield* createNativeGoalInsertion(owner,world).addGoalTask(m,goal);
   else call('invokeUnknownNativeEmotionBehaviorManagerVirtual',owner,m,m.field0,0x10,goal);
   notifications.destroyGoal(goal);made=null;heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(made)notifications.destroyGoal(made);if(live){links.destroy(first,0);links.destroy(second,0);}heap.releaseStackStorage(raw);}throw error;}
 }
 function child(owner,slot,...args){
  const t=owner.execution.field0;
  if(world.invokeNativeEmotionBehaviorVirtual!==undefined)return call('invokeNativeEmotionBehaviorVirtual',owner,t,slot,...args);
  if(slot===0x2b8||slot===0x3a0||slot===0x314)return createNativePetGoalPause(world).child(owner,t,slot,...args);
  if(slot===0x410)return createNativeTraitMapping(owner,world).map(...args);
  if(slot===0x72c)return createNativePetLocomotionVirtuals(world).invoke(owner,t,slot,...args);
  if(slot===0x930)return owner.execution.flag3e14; //AmIHostChar 4cfe90
  if(slot===0x18c)return owner.execution['field'+(0x3ac4+Math.imul(args[0],4)).toString(16)]; //GetAdjective
  if(slot===0x984)return createNativePetBiorhythmPosition(world).invoke(owner,t,slot,...args);
  if(slot===0x760)return createNativePetGoalTargetInfo(world).invoke(owner,t,slot,...args); //GetSpriteRelationship 5751e0
  return call('invokeUnknownNativeEmotionBehaviorVirtual',owner,t,slot,...args);
 }
 const low=x=>(Number(x)&255)!==0;
 const empty=()=>('global66acf8'in world?world.global66acf8:call('getNativeNullSprite'));
 const shell=()=>world.getShlGlobals===undefined?call('getShell'):call('getShlGlobals');
 // _stricmp(Area +32a, "Nursery") == 0, for the ASCII Area names.
 function nursery(){const area=world.global66a820;let value=area.field32a;if(value===undefined)value=nativeRuntimeMemoryFor(area).bytes(area).subarray(0x32a);if(typeof value==='string')return value.split(' ')[0].toLowerCase()==='nursery';const end=value.indexOf(0);return String.fromCharCode(...value.subarray(0,end)).toLowerCase()==='nursery';}
 // EmotionFear, Pet +780, 535900..535f56. Once, above 75, both targets lose
 // their goals (+30). Above 75, a pet outside the Nursery whose biorhythm 7
 // reached PetzInfo +1c, at least a day after PetzInfo +44, with Shell +274 set
 // and +2b clear, leaves: a host character (+930) through the utility sprite
 // (+984, goal 34 at 99, +4b8a) and any other pet with goal 25 at 99; both
 // return without the countdown. Otherwise percentChance(MapTraitToRange(13,
 // 0, 100)) adds goal 46 at 99 unless one runs; failing it, a pet still within
 // MapTraitToRange(3, 5, 1) widths of the first target (or with more than 85
 // left) adds goal 81 toward it unless one runs, at 99 with +28 = 1 for a
 // fresh token (100), else at 98 with +28 = 0.
 function* execute6Task(owner,token){
  if(!known(owner?.execution?.field0))throw Error('Native emotion6 requires verified Pet receiver.');
  const s=owner.execution;
  if(token.field28===0){token.field28=1;if(token.field2c<=0x4b){token.field2c=(token.field2c-1)|0;return;}manager(owner,0x30,token.field8.fieldc,0);manager(owner,0x30,token.field18.fieldc,0);}
  if(token.field2c>0x4b){
   const sh=shell(),info=s.field4b64;
   if(sh.field274!==0&&(nil(sh)||!low(sh.flag2b))&&!nursery()&&child(owner,0x72c,owner,7)>=info.field1c){
    const now=call('nextUnixTime',null),days=Math.trunc((Math.trunc(now-info.field44)|0)*1.1574074074074073e-05); //difftime, 5b9db0, __ftol
    if(days>0&&(nil(shell())||!low(shell().flag2b))){
     if(low(child(owner,0x930))){
      const m=s.field3d50,anchor={get field0(){return s.field4b70;},set field0(x){s.field4b70=x;},get field4(){return s.field4b74;},set field4(y){s.field4b74=y;}};
      child(owner,0x984,m.field10,anchor);createNativeAlpoDrawPoint(s.field4aec,world).setDrawPoint({},s.field4b70,s.field4b74); //utility +38 = Alpo SetDrawPt 4a80a0
      const utility=s.field4aec;createNativePetAreaExit(world).invoke(owner,m,m.field0,0x34,-1,0);child(owner,0x3a0,5,0x29a);s.flag4b8a=1;
      yield* addGoalTask(owner,34,99,utility,empty(),s.field3e04,-1,-1);
     }else yield* addGoalTask(owner,25,99,empty(),empty(),-1,-1,-1);
     return;
    }
   }
   if(low(child(owner,0x2b8,child(owner,0x410,13,0,100)))){
    if(nil(manager(owner,8,0x2e,null,null,0)))yield* addGoalTask(owner,46,99,empty(),empty(),-1,-1,-1);
   }else if(token.field2c>0x55||(()=>{const reach=Math.imul(child(owner,0x410,3,5,1),s.field3e04);return child(owner,0x314,token.field8.fieldc)<reach;})()){
    if(nil(manager(owner,8,0x51,token.field8.fieldc,null,0))){const fresh=token.field2c===100?1:0;yield* addGoalTask(owner,81,0x62+fresh,token.field8.fieldc,empty(),fresh,-1,-1);}
   }
  }
  token.field2c=(token.field2c-1)|0;
 }
 // EmotionShame, Pet +78c, 536170..536360: once, above 75, both targets lose their
 // goals (+30); on the fresh token (lifetime 100), a dog (+18c(1) = 1) with no
 // goal 24 aimed at the first target gets goal 24 at 98 with the token's
 // targets, +28 = 0x1f4, +2c = 1 and +30 = 0.
 function* execute10Task(owner,token){
  if(!known(owner?.execution?.field0))throw Error('Native emotion10 requires verified Pet receiver.');
  if(token.field28===0){token.field28=1;if(token.field2c>0x4b){manager(owner,0x30,token.field8.fieldc,0);manager(owner,0x30,token.field18.fieldc,0);}}
  if(token.field2c===100&&nil(manager(owner,8,24,token.field8.fieldc,null,0))){
   if(child(owner,0x18c,1)===1)yield* addGoalTask(owner,24,98,token.field8.fieldc,token.field18.fieldc,0x1f4,1,0);
  }
  token.field2c=(token.field2c-1)|0;
 }
 // EmotionJealous, Pet +788, 535f60..536163: once, above 75, both targets lose their
 // goals (+30); on the fresh token (lifetime 100) with no goal 24 aimed at the first
 // target (+8), GetSpriteRelationship +760(first, out, 0) chooses goal 24 at 98 with
 // the token's targets, +28 = 0x1f1 + (out+8 != 0), +2c = 1 and +30 = (out+0 == 0).
 function* execute8Task(owner,token){
  if(!known(owner?.execution?.field0))throw Error('Native emotion8 requires verified Pet receiver.');
  if(token.field28===0){token.field28=1;if(token.field2c>0x4b){manager(owner,0x30,token.field8.fieldc,0);manager(owner,0x30,token.field18.fieldc,0);}}
  if(token.field2c===100&&nil(manager(owner,8,24,token.field8.fieldc,null,0))){
   const out={};child(owner,0x760,token.field8.fieldc,out,0);
   yield* addGoalTask(owner,24,98,token.field8.fieldc,token.field18.fieldc,0x1f1+(out.field8!==0?1:0),1,out.field0===0?1:0);
  }
  token.field2c=(token.field2c-1)|0;
 }
 return{execute4:(...args)=>runNativeSynchronousTask(execute4Task(...args)),execute4Task,execute5:(...args)=>runNativeSynchronousTask(execute5Task(...args)),execute5Task,execute6:(...args)=>runNativeSynchronousTask(execute6Task(...args)),execute6Task,execute8:(...args)=>runNativeSynchronousTask(execute8Task(...args)),execute8Task,execute10:(...args)=>runNativeSynchronousTask(execute10Task(...args)),execute10Task};
}
