import {getNativeBreedVtableEvidence} from './native-breed-startup-values.js';
import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativeReferenceLink,constructNativeSpriteReference} from './native-reference-link.js';
import {createNativeGoalTokens} from './native-petting-cleanup.js';
import {createNativePetGoalNotification} from './native-pet-goal-notification.js';
import {createNativeGoalInsertion} from './native-goal-insertion.js';
import {createNativePetReinforcement} from './native-pet-reinforcement.js';
import {constructNativeParameterizedEmotionToken,createNativePetEmotions} from './native-pet-emotions.js';
import {createNativePetEventInsertion,nativePetEventRow} from './native-pet-event-insertion.js';
import {createNativePetInteractionHistory} from './native-pet-interaction-history.js';
import {createNativePetBiorhythmUpdate} from './native-pet-biorhythm-update.js';
import {nativePetzInfoTraits} from './native-petz-info-storage.js';
import {createNativeAlpoDestruction} from './native-alpo-destruction.js';
import {createNativePetGoalPause} from './native-pet-goal-pause.js';
import {createNativeTraitMapping} from './native-trait-mapping.js';
import {createNativePetLocomotionVirtuals} from './native-pet-locomotion-virtuals.js';
import {createNativePetSocialObjects} from './native-pet-social-objects.js';
import {createNativePetPeerRelationshipUpdate} from './native-pet-peer-relationship-update.js';
import {createNativeStackReset} from './native-stack-reset.js';
import {createNativePetAlertActions} from './native-pet-alert-actions.js';
import {createNativePetStateVirtuals} from './native-pet-state-virtuals.js';
import {createNativePetVocalizationSelection} from './native-pet-vocalization-selection.js';
import {createNativePettingCleanup} from './native-petting-cleanup.js';
import {createNativePetAreaExit} from './native-pet-area-exit.js';

// Pet+7b4 EventDisciplineToy 501de0..501f4a, Pet+8ac HandleDisciplined
// 57aa70..57b2e8 and Pet+79c HandleOnLedge 5009e0..500a48: the reaction to a
// sprite whose adjective 18 is 100 (the Water Spray Bottle's mist hit, event 14).
// Also Pet+7c4 502430..5026d0 (adjective 16 = 100: the Flea Spray Bottle) and
// Pet+7a0 500a50..500e8a (adjective 17 set: the Perfume Spray and Love Potion).
// Pet+7dc 503b40..503f8c (adjective 2 = 37: the Watering Can) and Pet+7c8 5026e0..50285f (event 23).
const tag=text=>text.split('').reduce((value,c)=>(value<<8)|c.charCodeAt(0),0);
const DISCIPLINE=tag('DISC'); //0x44495343, VeterinaryHistory tag
export function createNativePetDiscipline(world){
 const fail=name=>{throw Error(`Native pet discipline requires ${name}.`);};
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const value=world[name](...args);if(value?.then)fail(`synchronous ${name}`);return value;};
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address);
 const nil=value=>value===null||value===0||value===undefined,low=value=>(Number(value)&255)!==0;
 const links=createNativeReferenceLink(world),notifications=createNativePetGoalNotification(world);
 const now=()=>{const value=call('nextUnixTime',null);if(!Number.isInteger(value))fail('time_t');return value;}; //_time32 5a740c
 const seconds=(later,earlier)=>Math.trunc(later-earlier)|0; //difftime 5a742c then __ftol 594300
 const cursor=()=>world.getNativeCursorSprite4ba5a0===undefined?world.global66a338:call('getNativeCursorSprite4ba5a0');
 const empty=()=>('global66acf8' in world)?world.global66acf8:call('getNativeNullSprite');
 function child(actor,slot,...args){
  const table=actor.execution.field0;
  if(world.invokeNativePetDisciplineVirtual!==undefined)return call('invokeNativePetDisciplineVirtual',actor,table,slot,...args);
  if(slot===0x18c)return createNativePetSocialObjects(world).actorVirtual(actor,table,slot,...args);
  if(known(table)){
   if(slot===0x2b8||slot===0x3a0||slot===0x47c)return createNativePetGoalPause(world).child(actor,table,slot,...args);
   if(slot===0x410)return createNativeTraitMapping(actor,world).map(...args);
   if(slot===0x414||slot===0x72c)return createNativePetLocomotionVirtuals(world).invoke(actor,table,slot,...args);
   if(slot===0x418||slot===0x41c)return; //4b8d20 RET 0xC
   if(slot===0x8b0)return createNativePetReinforcement(world).invoke(actor,table,slot,...args);
   if(slot===0x8ac)return handleDisciplined(actor,...args);
   if(slot===0x79c)return handleOnLedge(actor,...args);
   if(slot===0x728)return args[0].execution.field3d04; //4f5c60
   if(slot===0x138){const info=actor.execution.field4b64,heap=nativeRuntimeMemoryFor(info);return heap?heap.bytes(info,0x5bbb2,1)[0]:info.flag5bbb2;} //4cfe10 -> 4db360
   if(slot===0x75c)return Number(child(actor,0x414,actor,3)===100); //AmINeverAfraid 5756d0
   if(slot===0x100)return actor.execution.field32fc; //GetControlSprite 420d10
   if(slot===0x48c||slot===0x730)return createNativePetPeerRelationshipUpdate(world).child(actor,table,slot,...args); //4cfe40, 4f5cb0
   if(slot===0x84)return createNativeStackReset(actor,world).resetStack(...args);
   if(slot===0x820)return createNativePetAlertActions(world).invoke(actor,table,slot,...args);
  }
  return call('invokeUnknownNativePetDisciplineVirtual',actor,table,slot,...args);
 }
 function* managerTask(actor,slot,...args){
  const m=actor.execution.field3d50,t=m.field0;
  if(world.invokeNativePetUpdateGoalManagerVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativePetUpdateGoalManagerVirtual',actor,m,t,slot,...args));
  if(t?.address===0x5bf1ec&&slot===0x10)return yield* createNativeGoalInsertion(actor,world).addGoalTask(m,...args);
  if(t?.address===0x5bf1ec&&slot===0xc)return m.field14[0];
  return call('invokeUnknownNativePetDisciplineManagerVirtual',actor,m,t,slot,...args);
 }
 // 501de0: event 14 only. Pause, punish through +8ac, and unless +79c
 // handles it, add goal 92 (sprayed) at priority 100 and show banner row 15.
 // Pig.dog's own +7b4 (10002a30..10002bd9) passes other events to the imported
 // 501de0 and for event 14 pauses and adds the same goal without +8ac or +79c,
 // then shows banner row 14 (+1f80 of Get_g_BannerSprite 4b3c80's +3650).
 function* eventDisciplineToyTask(actor,event,_priority){
  if(event.field4!==14)return;
  const pig=getNativeBreedVtableEvidence(actor?.execution?.field0)?.name==='Pig.dog';
  child(actor,0x3a0,0x32,0x29a);
  if(!pig){child(actor,0x8ac,event.field8.fieldc,event.field18.fieldc,0);
  if(low(child(actor,0x79c,event)))return;}
  const heap=nativeRuntimeMemoryFor(actor),raw=heap.registerStackStorage(new Uint8Array(0x180)),views=createNativeHeapRecordViews(heap,raw);
  for(let n=0x140;n<0x160;n+=4)views.pointers.add(n);
  const token=notifications.projectGoal(views,0),second=constructNativeSpriteReference(views.record(0x150,16)),first=constructNativeSpriteReference(views.record(0x140,16));
  let argumentsLive=true,goal=null;
  try{
   links.assign(second,event.field18.fieldc);links.assign(first,event.field8.fieldc); //4ff830 copies, second first
   argumentsLive=false;createNativeGoalTokens(actor,world).constructParameterizedGoal(token,92,100,first,second,0x1d9,1,-1);goal=token; //GoalToken51a460 RET0x34 owns both arguments once entered
   yield* managerTask(actor,0x10,token);
   notifications.destroyGoal(token);goal=null;
   const banner=world.global66a240.execution.field3650,destination=world.global647d28;if(destination===undefined)fail('global647d28 banner storage');
   nativeRuntimeMemoryFor(destination).bytes(destination,0,576).set(nativeRuntimeMemoryFor(banner).bytes(banner,pig?0x1f80:0x21c0,576));
   heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(goal)notifications.destroyGoal(goal);if(argumentsLive){links.destroy(first,0);links.destroy(second,0);}heap.releaseStackStorage(raw);}throw error;}
 }
 // GoalToken 51a460(id, priority, first, second, +28, +2c, +30) through GoalManager
 // +10; the second target reference is built first, as the arguments are pushed.
 function* addGoalTask(actor,id,priority,firstTarget,secondTarget,a28,a2c,a30){
  const heap=nativeRuntimeMemoryFor(actor),raw=heap.registerStackStorage(new Uint8Array(0x180)),views=createNativeHeapRecordViews(heap,raw);
  for(let n=0x140;n<0x160;n+=4)views.pointers.add(n);
  const token=notifications.projectGoal(views,0),second=constructNativeSpriteReference(views.record(0x150,16)),first=constructNativeSpriteReference(views.record(0x140,16));
  let argumentsLive=true,goal=null;
  try{
   links.assign(second,secondTarget);links.assign(first,firstTarget);
   argumentsLive=false;createNativeGoalTokens(actor,world).constructParameterizedGoal(token,id,priority,first,second,a28,a2c,a30);goal=token;
   yield* managerTask(actor,0x10,token);
   notifications.destroyGoal(token);goal=null;
   heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(goal)notifications.destroyGoal(goal);if(argumentsLive){links.destroy(first,0);links.destroy(second,0);}heap.releaseStackStorage(raw);}throw error;}
 }
 // EventClothed 501210: event 15 (a garment put on) adds goal 18 (GoalClothed) at 99 with the
 // event's two sprites and -1, -1, -1; event 16 (taken off) adds goal 57 at 99 with 0x17f, 1, -1.
 function* eventClothedTask(actor,event,_priority){
  if(event.field4===15)return yield* addGoalTask(actor,0x12,99,event.field8.fieldc,event.field18.fieldc,-1,-1,-1);
  if(event.field4===16)return yield* addGoalTask(actor,0x39,99,event.field8.fieldc,event.field18.fieldc,0x17f,1,-1);
 }
 // The Sleep Ray starts ordinary sleep without changing energy or
 // punishing the pet. Leave an existing sleep or sleepwalk alone.
 function* sleepRayTask(actor){
  const manager=actor.execution.field3d50;
  if(!manager.flag20)return;
  const current=yield* managerTask(actor,0xc);
  if(current.field4===88||((current.field4===86||current.field4===87)&&current.field28===1))return;
  yield* addGoalTask(actor,86,100,empty(),empty(),1,1,0);
 }
 // Lightning uses either a startle or the milder camera flash reaction.
 // Goal 24 at 98 respects sleep and behavior settings, with no punishment,
 // fear target or stack reset from the Watering Can event.
 function* lightningTask(actor){
  const s=actor.execution;
  if(s.field3b64!==world.global66a820||s.flag1c8||!nil(s.field3c38)||!nil(s.field3ee4)||s.flag3e0c||s.flag3ea1)return;
  if(!s.field3d50.flag20||(s.field4900&65535)!==65535||low(child(actor,0x47c)))return;
  const current=yield* managerTask(actor,0xc);
  if(current.field38>=98||current.field4===24||!current.flag139)return;
  const timid=child(actor,0x414,actor,3)<50;
  yield* addGoalTask(actor,24,98,empty(),empty(),timid?0xb6:0x202,0,timid?0:-1);
 }
 // EventCamera 501040..50120a (event 48, the photo's PushEventToAllPetz 0x30): a pet
 // that passes chance v+410(2, 75, 5), or whose trait 9 is above 50 and passes 80%,
 // and whose current goal is below priority 99, adds goal 24 at 98 with two Empty
 // sprites, 0x202, 0, -1.
 function* eventCameraTask(actor,_event,_priority){
  const keen=child(actor,0x414,actor,9)>0x32;
  if(!low(child(actor,0x2b8,child(actor,0x410,2,0x4b,5)))){if(!keen)return;if(!low(child(actor,0x2b8,0x50)))return;}
  if((yield* managerTask(actor,0xc)).field38>0x62)return;
  yield* addGoalTask(actor,0x18,0x62,empty(),empty(),0x202,0,-1);
 }
 const record=(actor,text,value)=>{const info=actor.execution.field4b64,history=nativeRuntimeMemoryFor(info).readPointer(info,0x5bb78);if(world.recordNativePetInteractionHistory4ee5a0===undefined)createNativePetInteractionHistory(world).record(history,tag(text),value,60);else call('recordNativePetInteractionHistory4ee5a0',history,tag(text),value,60);};
 // 502430: event 14 only. A bottle with adjective 7 = 26 (Flea Spray) records
 // MFLE with biorhythm 5 (fleas), clears it, raises biorhythm 3 (sickness) by 20
 // and above 80 adds goal 92 (sprayed); then always pauses and adds goal 24 at
 // 99 with +28 = 0x198. Adjective 7 = 25 records MSCK and clears biorhythm 3.
 function* eventFleaToyTask(actor,event,_priority){
  if(event.field4!==14)return;
  if(child(event.field8.fieldc,0x18c,7)===26){
   const info=actor.execution.field4b64;
   record(actor,'MFLE',child(actor,0x72c,actor,5));
   child(actor,0x730,actor,5,0);
   biorhythm(info,3,0x14,20);
   if(child(actor,0x72c,actor,3)>80)yield* addGoalTask(actor,92,100,event.field8.fieldc,event.field18.fieldc,0x1d9,1,-1);
   child(actor,0x3a0,-1,0x29a);
   yield* addGoalTask(actor,24,99,empty(),empty(),0x198,0,0);
   return;
  }
  if(child(event.field8.fieldc,0x18c,7)!==25)return;
  record(actor,'MSCK',child(actor,0x72c,actor,3));
  child(actor,0x730,actor,3,0);
 }
 // 500a50: the bottle's adjective 17 is read first. Event 14 on a mature pet
 // (+48c) whose +4900 is -1: a positive value raises biorhythm 6 (breeding
 // drive) to at least that value, pauses and, unless +79c handles the event,
 // resets the stack (+84(2,5)) and adds goal 24 with +28 = 0x199; a value below
 // -1 clears biorhythm 6 and punishes like the Water Spray Bottle. Other pets
 // pause and get goal 24 with 0x198. Event 17 on a mature pet sets biorhythm 6
 // to min(value + 20, 50) and alerts (+820(1)).
 function* eventScentToyTask(actor,event,_priority){
  const bias=child(event.field8.fieldc,0x18c,17);
  if(event.field4===17){
   if(!low(child(actor,0x48c)))return;
   const value=(child(actor,0x72c,actor,6)+20)|0;
   child(actor,0x730,actor,6,value<50?value:50);
   child(actor,0x820,1);
   return;
  }
  if(event.field4!==14)return;
  if(low(child(actor,0x48c))&&(actor.execution.field4900&65535)===65535){
   if(bias>0){
    const drive=child(actor,0x72c,actor,6);
    child(actor,0x730,actor,6,drive>bias?drive:bias);
    child(actor,0x3a0,0x32,0x29a);
    if(low(child(actor,0x79c,event)))return;
    child(actor,0x84,2,5);
    yield* addGoalTask(actor,24,99,empty(),empty(),0x199,0,0);
    return;
   }
   if(bias>=-1)return;
   child(actor,0x730,actor,6,0);
   child(actor,0x8ac,event.field8.fieldc,event.field18.fieldc,0);
   if(low(child(actor,0x79c,event)))return;
   child(actor,0x3a0,0x32,0x29a);
   yield* addGoalTask(actor,92,100,event.field8.fieldc,event.field18.fieldc,0x1d9,1,-1);
   return;
  }
  child(actor,0x3a0,-1,0x29a);
  if(low(child(actor,0x79c,event)))return;
  yield* addGoalTask(actor,24,99,empty(),empty(),0x198,0,0);
 }
 // 503b40 EventWateringCan: the trait-3 draw and the current goal come first, for every
 // event. On event 14 a cat, or a dog that is not bold (trait 3 below 50) and passes
 // MapTraitToRange(3, 20, 0), reacts like the Water Spray Bottle's victim (no banner):
 // punished, biorhythm 6 cleared, holding dropped and goal 92 at 100. Any other dog is
 // woken if asleep and, unless busy (goal 24 at 99, or priority 100), may bark (a dog,
 // 50%) and resets its stack to goal 24 at 99 with one of fifteen startled actions.
 function* eventWateringCanTask(actor,event,_priority){
  const pet=(slot,...args)=>slot===0x310||slot===0x3c0?createNativePetStateVirtuals(world).invoke(actor,actor.execution.field0,slot,...args):slot===0x81c?createNativePetVocalizationSelection(world).invoke(actor,actor.execution.field0,slot,...args):child(actor,slot,...args);
  const pick=(...values)=>{const r=call('nextRandom');if(!Number.isInteger(r)||r<0||r>32767)fail('MSVCRT rand');return values[(r>>2)%5];}; //PickFrom5 490ab0
  const timid=child(actor,0x414,actor,3)<50&&low(child(actor,0x2b8,child(actor,0x410,3,20,0)));
  const current=yield* managerTask(actor,0xc);
  if(event.field4!==14)return;
  if(child(actor,0x18c,1)===0||timid){
   if(current.field4===92)return;
   child(actor,0x8ac,event.field8.fieldc,event.field18.fieldc,0);
   child(actor,0x730,actor,6,0);
   child(actor,0x3a0,0x32,0x29a);
   if(low(child(actor,0x79c,event)))return;
   yield* addGoalTask(actor,92,100,event.field8.fieldc,event.field18.fieldc,0x1d9,1,-1);
   return;
  }
  if(low(child(actor,0x79c,event)))return;
  if(low(pet(0x310))){pet(0x3c0);pet(0x81c,0);const m=actor.execution.field3d50;createNativePettingCleanup(actor,world).deleteGoal(m,0,1);} //EyesWideOpen, MakeVocalSound(0), GoalManager +24(0,1)
  if(current.field4===24&&current.field38===99)return;
  if(current.field38>=100)return;
  if(child(actor,0x18c,1)===1&&low(child(actor,0x2b8,50)))child(actor,0x820,pick(0x34,0x1d,0x2d,0x34,0xf));
  const action=low(child(actor,0x2b8,50))?pick(0xb4,0xaf,0xb0,0xb2,0xb3):low(child(actor,0x2b8,50))?pick(0xbc,0xb5,0xb6,0xb7,0xb8):pick(0xbb,0xac,0xc2,0xc5,0xc8);
  child(actor,0x84,0,5);
  yield* addGoalTask(actor,24,99,empty(),empty(),action,0,0);
 }
 // 5026e0 EventOverDisciplined (event 23): unless +79c takes the event, every goal is
 // dropped (GoalManager +34(-1, 0)) and goal 24 at 99 is added with +28 = 0x1f7.
 function* eventOverDisciplinedTask(actor,event,_priority){
  if(low(child(actor,0x79c,event)))return;
  const m=actor.execution.field3d50;createNativePetAreaExit(world).invoke(actor,m,m.field0,0x34,-1,0);
  yield* addGoalTask(actor,24,99,empty(),empty(),0x1f7,0,0);
 }
 // 5009e0: true within five seconds of the last ledge event (+3ecc, also set at
 // construction); otherwise a pet in state 48 keeps the event in +3ea4.
 function handleOnLedge(actor,event){
  const s=actor.execution;
  if(seconds(now(),s.field3ecc)<5)return 1;
  if(child(actor,0x728,actor)!==48)return 0;
  createNativePetEventInsertion(world).copy(nativePetEventRow(nativeRuntimeMemoryFor(actor).bytes(actor,0x3ea4,40)),event);
  s.field3ecc=now();return 1;
 }
 const outputs=new WeakMap();
 function emotionOutput(views){
  if(outputs.has(views))return outputs.get(views);
  const output=views.record(0x158,0x30);views.pointers.add(0x158);
  for(const n of[0x188,0x18c,0x190,0x194,0x198,0x19c,0x1a0,0x1a4])views.pointers.add(n);
  for(const offset of[0x160,0x170]){for(const n of[0,4,8,12])views.pointers.add(offset+n);views.embed(output,offset===0x160?'field8':'field18',views.record(offset,16));}
  outputs.set(views,output);return output;
 }
 function emotion(actor,views,id,strength,first,second){
  const output=emotionOutput(views),s=actor.execution,secondArg=constructNativeSpriteReference(views.record(0x188,16));links.assign(secondArg,second); //481e80
  const firstArg=constructNativeSpriteReference(views.record(0x198,16));links.assign(firstArg,first); //4d3f80
  const event=world.constructNativeGoalNotificationEmotion4ff140===undefined?constructNativeParameterizedEmotionToken(world,output,id,strength,firstArg,secondArg):call('constructNativeGoalNotificationEmotion4ff140',actor,output,id,strength,firstArg,secondArg);
  const manager=s.field3d54;
  if(manager.field0?.address===0x5be078&&world.invokeNativePetGoalNotificationManagerVirtual===undefined)createNativePetEmotions(actor,world).addEmotion(manager,event);
  else call('invokeNativePetGoalNotificationManagerVirtual',actor,manager,manager.field0,0x14,event);
  event.field0={address:0x5b87c8};event.field18.field0={address:0x5b57ec};links.destroy(event.field18,0);links.destroy(event.field8,0);
 }
 const trait=(info,index)=>nativePetzInfoTraits(nativeRuntimeMemoryFor(info).readPointer(info,0x9b0))[index];
 function biorhythm(info,index,slot,amount){const t=trait(info,index);return createNativePetBiorhythmUpdate(world).traitVirtual(t,t.field0,slot,amount);}
 // 57aa70 with gated=0 (the spray): the current goal (or the goal it displaced
 // within five seconds, when the current one targets the punisher) and a
 // (first, second) token are reinforced negatively; then history, biorhythms,
 // an emotion, Event 0x2c to every pet and the ten-entry punishment log.
 function handleDisciplined(actor,first,second,gated){
  const s=actor.execution,m=s.field3d50;
  if(low(gated)&&low(child(actor,0x2b8,95)))return;
  let goal=runNativeSynchronousTask(managerTask(actor,0xc));
  if(goal.field8.fieldc===first&&seconds(now(),m.field164)<=5)goal=m.field24;
  child(actor,0x8b0,goal,0,gated,1);
  const heap=nativeRuntimeMemoryFor(actor),raw=heap.registerStackStorage(new Uint8Array(0x1a8)),views=createNativeHeapRecordViews(heap,raw),token=notifications.projectGoal(views,0x18);
  let active=false;
  try{
   createNativeGoalTokens(actor,world).constructGoal(token);active=true;
   links.assign(token.field8,first);links.assign(token.field18,second);
   child(actor,0x8b0,token,0,gated,1);
   if(!low(gated)&&punish(actor,views,goal,first,second)){
    const info=s.field4b64;
    createNativeAlpoDestruction(world).notify(0x2c,empty(),actor,actor); //PushEventToAllPetz 4cefd0
    const log=i=>`field${(0x3e4c+i*4).toString(16)}`;
    for(let i=9;i>0;i--)s[log(i)]=s[log(i-1)];
    s.field3e4c=call('getShlGlobals').field368;
    if(s.field3e60!==0&&((s.field3e4c-s.field3e60)|0)<600)s.flag4914=1;
    if(second===cursor()&&!low(child(actor,0x138))&&(s.field4900&65535)===65535&&Math.trunc(seconds(now(),info.field40)*1.1574074074074073e-05)>0){ //days, 5b9db0
     biorhythm(info,7,0x14,info.field14);
     if(child(actor,0x72c,actor,7)>=info.field1c)info.field44=0;
    }
    if(s.field3e70!==0&&((s.field3e4c-s.field3e70)|0)<3600){
     for(let i=0;i<10;i++)s[log(i)]=0;
     s.field3e74=(s.field3e74+1)|0;
     if(s.field3e74>=3)info.field40=now();
    }
   }
   active=false;notifications.destroyGoal(token);heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(active)notifications.destroyGoal(token);heap.releaseStackStorage(raw);}throw error;}
 }
 // 57abcf..57b05f; false where the body returns without the shared tail (57af99).
 function punish(actor,views,goal,first,second){
  const s=actor.execution,info=s.field4b64;
  const history=nativeRuntimeMemoryFor(info).readPointer(info,0x5bb78),value=child(actor,0x414,actor,4);
  if(world.recordNativePetInteractionHistory4ee5a0===undefined)createNativePetInteractionHistory(world).record(history,DISCIPLINE,value,60);else call('recordNativePetInteractionHistory4ee5a0',history,DISCIPLINE,value,60);
  child(actor,0x41c,actor,3,3);
  biorhythm(info,4,0x18,20);biorhythm(info,6,0x18,50);
  const subject=goal.field40.field8.fieldc,object=goal.field40.field18.fieldc,control=child(actor,0x100);
  const fearful=low(child(actor,0x2b8,child(actor,0x410,1,70,10)))||low(child(actor,0x75c))?child(actor,0x414,actor,13)>20:true;
  const other=()=>second===actor?cursor():second;
  const sulk=()=>{if(child(actor,0x18c,1)===0)return false;emotion(actor,views,10,100,subject,object);return true;};
  if(goal.field4===61)return sulk();
  if(child(actor,0x18c,1)===1&&!fearful&&low(child(actor,0x2b8,25)))return sulk();
  if(!fearful){emotion(actor,views,4,100,first,other());return true;}
  const target=other(),strength=low(child(actor,0x2b8,75))?child(actor,0x410,3,100,95):97;
  emotion(actor,views,6,strength,first,target);
  if(!nil(control))emotion(actor,views,6,99,control,object);
  else if(subject!==actor)emotion(actor,views,6,99,subject,object);
  return true;
 }
 function invoke(actor,table,slot,...args){
  if(known(table)&&slot===0x8ac)return handleDisciplined(actor,...args);
  if(known(table)&&slot===0x79c)return handleOnLedge(actor,...args);
  if(known(table)&&slot===0x7b4)return runNativeSynchronousTask(eventDisciplineToyTask(actor,...args));
  if(known(table)&&slot===0x7c4)return runNativeSynchronousTask(eventFleaToyTask(actor,...args));
  if(known(table)&&slot===0x7a0)return runNativeSynchronousTask(eventScentToyTask(actor,...args));
  if(known(table)&&slot===0x7dc)return runNativeSynchronousTask(eventWateringCanTask(actor,...args));
  if(known(table)&&slot===0x7c8)return runNativeSynchronousTask(eventOverDisciplinedTask(actor,...args));
  return call('invokeUnknownNativePetDisciplineVirtual',actor,table,slot,...args);
 }
 return{sleepRayTask,lightningTask,eventCameraTask,eventClothedTask,eventDisciplineToyTask,eventFleaToyTask,eventScentToyTask,eventWateringCanTask,eventOverDisciplinedTask,handleDisciplined,handleOnLedge,invoke};
}
