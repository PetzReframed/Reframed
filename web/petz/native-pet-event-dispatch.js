import {createNativeActorRemoval} from './native-actor-removal.js';
import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativeScriptSpriteSelection} from './native-script-sprite-selection.js';
import {createNativePetCandidateSelection} from './native-pet-candidate-selection.js';
import {createNativePetRestoredAdmission} from './native-pet-restored-admission.js';
import {createNativePetAreaExit} from './native-pet-area-exit.js';
import {NATIVE_CHARACTER_REFERENCE_LINK_VTABLE,NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';
import {createNativePetCursorInteraction} from './native-pet-cursor-interaction.js';
import {createNativePetTargetRemoval} from './native-pet-target-removal.js';
import {createNativePetAlertActions} from './native-pet-alert-actions.js';
import {createNativeTraitMapping} from './native-trait-mapping.js';
import {createNativePetGoalPause} from './native-pet-goal-pause.js';
import {createNativePetTargetMotion} from './native-pet-target-motion.js';
import {createNativePetLocomotionVirtuals} from './native-pet-locomotion-virtuals.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativePetEventInsertion,nativePetEventRow,NATIVE_PET_EVENT_TABLE} from './native-pet-event-insertion.js';
import {createNativePetSocialObjects} from './native-pet-social-objects.js';
import {createNativeGoalTargetTypes} from './native-goal-target-types.js';
import {createNativePetGoalTargetInfo} from './native-pet-goal-target-info.js';
import {createNativePetGoalTargetPredicate} from './native-pet-goal-target-predicate.js';
import {createNativePetStateLocomotion} from './native-pet-state-locomotion.js';
import {createNativeStackReset} from './native-stack-reset.js';
import {createNativeGoalManagerQueries} from './native-goal-manager-queries.js';
import {createNativeGoalManagerRequest} from './native-goal-manager-request.js';
import {createNativeGoalInsertion} from './native-goal-insertion.js';
import {createNativeGoalTokens} from './native-petting-cleanup.js';
import {nativePetTokenArray} from './native-pet-manager-storage.js';
import {createNativePetTargetGate} from './native-pet-target-gate.js';
import {createNativePetGoalNotification} from './native-pet-goal-notification.js';
import {createNativeReferenceLink,constructNativeSpriteReference} from './native-reference-link.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {constructNativeParameterizedEmotionToken,createNativePetEmotions} from './native-pet-emotions.js';
import {createNativePersonalityPeerDeparture} from './native-personality-peer-departure.js';
import {createNativePetDiscipline} from './native-pet-discipline.js';
import {nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {createNativeMusicBox} from './native-music-box.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
import {createNativePetTricks} from './native-pet-tricks.js';
import {nativeKitchenPropKind} from './native-kitchen-prop-tables.js';
import {isNativeKitchenCabinetTable} from './native-kitchen-cabinet.js';
import {isNativeAlpoSpriteTable} from './native-alpo-sprite-tables.js';
import {createNativeCatMouseFood} from './native-cat-mouse-food.js';
//Full Pet+7944ffea0..5008f3. Reaction virtuals retain their individual boundaries.
export function createNativePetEventDispatch(world){
 const nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0,known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native pet event dispatch requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native pet event dispatch requires synchronous ${n}.`);return r;};
 const shell=()=>world.getShlGlobals===undefined?call('getShell'):call('getShlGlobals'),empty=()=>('global66acf8'in world?world.global66acf8:call('getNativeNullSprite')),cursor=()=>('global66a338'in world?world.global66a338:call('getNativeCursorSprite'));
 //501460..501db1: cursor events47..51. Event48 and out-of-range IDs
 //return without touching actor state or RNG; the other arms own GoalTokens.
 function* cursorReactionTask(actor,event,priority){
  const id=event.field4;if(((id-47)>>>0)>4)return;
  if(world.executeNativePetCursorReaction501460!==undefined)return yield* resolveNativeTaskResultTask(call('executeNativePetCursorReaction501460',actor,event,priority));
  if(id===48)return;
  const heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativePetCursorReactionStackBytes',0x8e0);
  if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==0x8e0)throw Error('Native cursor reaction requires actual0x8e0 automatic bytes.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),links=createNativeReferenceLink(world),notifications=createNativePetGoalNotification(world),state=actor.execution;
  let argumentsRaw=null,active=[],argumentOwnership=false,goal=null,selected=null;
  const v=(slot,...args)=>child(actor,state.field0,slot,...args);
  function* add(offset,number,rank,first,second,value28=-1,value2c=-1,value30=-1){
   const secondTarget=second();argumentsRaw=heap.registerStackStorage(new Uint8Array(32));const av=createNativeHeapRecordViews(heap,argumentsRaw);for(const n of[0,4,8,12,16,20,24,28])av.pointers.add(n);
   const a=av.record(0,16),b=av.record(16,16),make=(r,t)=>{constructNativeSpriteReference(r);active.push(r);links.assign(r,t);};
   make(b,secondTarget);make(a,first());const token=notifications.projectGoal(views,offset);argumentOwnership=true;
   createNativeGoalTokens(actor,world).constructParameterizedGoal(token,number,rank,a,b,value28,value2c,value30);argumentOwnership=false;active=[];goal=token;
   heap.releaseStackStorage(argumentsRaw);argumentsRaw=null;(yield* managerTask(actor,0x10,token));
   //Selected-peer idle arms restore EH state6 before retirement; event50
   //restores -1. Their normal destructor must not be retried by this frame.
   if(id===50||id===49&&selected)goal=null;
   notifications.destroyGoal(token);goal=null;
  }
  function* body(){
   if(id===47){
    v(0x7ec);if(state.flag3ea0)v(0x6c0,event.field18.fieldc);
    const table=state.field0,current=cursor(),point=views.record(24,8);child(actor,table,0x318,point,current);
    const captured=state.field0,chance=child(actor,captured,0x410,2,0,50),timid=low(child(actor,captured,0x2b8,chance));
    if(v(0x18c,1)===0&&!timid&&(state.field4900&65535)===65535){const area=world.global66a820,floor=world.invokeNativeCursorReactionAreaVirtual===undefined?createNativePetRestoredAdmission(world).floor(area,area.field0,point):call('invokeNativeCursorReactionAreaVirtual',area,area.field0,0xbc,point);if(point.field4<floor){(yield* add(0x7a0,5,99,empty,empty,0));return;}}
    const other=event.field18.fieldc;if(state.field4b1c===other||state.field4b2c===other)return;
    const existing=(yield* managerTask(actor,8,28,other,0,0)),rank=!nil(existing)||!timid?98:75;
    const tableBeforeType=state.field0,cat=v(0x18c,1)===0,choice=low(child(actor,tableBeforeType,0x2b8,cat?50:80))?1:27,distance=state.field3e04;
    (yield* add(0x660,28,rank,empty,()=>event.field18.fieldc,distance,choice,0));return;
   }
   if(id===49){
    if((state.field4900&65535)!==65535)return;
    if(!(!nil(shell())&&shell().flag2b)&&!(shell().field274&&!nil(shell().field30))&&!shell().field550){(yield* add(0x520,25,99,empty,empty));return;}
    let interval=v(0x410,2,2,15);if(interval<=0)interval=1;interval=Math.imul(interval,1200);
    if(cursor().execution.field3cbc<interval||cursor().execution.field3cbc%interval!==0)return;
    if(!nil(shell())&&shell().flag2b||nil(shell().field30))return;
    for(const n of[8,12,16,20])views.pointers.add(n);selected=views.record(8,16);selected.field8=selected;selected.field4=selected;selected.fieldc=null;selected.field0=NATIVE_CHARACTER_REFERENCE_LINK_VTABLE;
    if(low(v(0x424,selected,-1))&&(yield* managerTask(selected.fieldc,0xc)).field4===50)return;
    const goHome=low(v(0x2b8,25))&&call('stricmp',world.global66a820.field32a,'Nursery')!==0;
    (yield* add(goHome?0x3e0:0x2a0,goHome?25:50,99,empty,empty));return;
   }
   if(id===50){v(0x84,0,5);(yield* add(0x160,24,99,empty,empty,515,0,-1));return;}
   const target=v(0x380,actor,0,0,2,0,2,-1);if(nil(target)||(yield* managerTask(actor,0xc)).field4===45)return;
   (yield* managerTask(actor,0x34,-1,0));(yield* add(0x20,45,98,()=>target,empty,0));
  }
  try{(yield* body());if(selected){const ref=selected;selected=null;const next=ref.field4;if(next!==ref){next.field8=ref.field8;ref.field8.field4=ref.field4;}}}
  catch(error){if(Number.isInteger(error?.nativeCode)){if(goal)notifications.destroyGoal(goal);if(argumentsRaw){if(!argumentOwnership)for(let i=active.length-1;i>=0;i--)links.destroy(active[i],0);heap.releaseStackStorage(argumentsRaw);}if(selected)links.destroy(selected,0);heap.releaseStackStorage(raw);}throw error;}
  heap.releaseStackStorage(raw);
 }
 //502a20 always obtains peer information before its self/event dispatch gates.
 //Event19, including awareness of another pet, selects the native return arm.
 function* peerReactionTask(actor,event,priority){
  const heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativePetPeerReactionStackBytes',0xe08);
  if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==0xe08)throw Error('Native peer reaction requires actual0xe08 automatic bytes.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw);
  try{
   const informationTarget=event.field18.fieldc,table=actor.execution.field0;
   child(actor,table,0x760,informationTarget,views.record(8,16),0);
   const target=event.field18.fieldc;
   let gated=false;if(target===actor){const gate=event.field4;gated=gate!==0&&gate!==4;}
   if(!gated){const id=event.field4;
    if([0,1,4,38,39,40,41,43,44,46].includes(id)){
     if(world.executeNativePetPeerReaction502a20!==undefined)yield* resolveNativeTaskResultTask(call('executeNativePetPeerReaction502a20',actor,event,priority));
     else if(id===0)(yield* peerEntranceReactionTask(actor,event,target,views,heap));
     else (yield* peerEventReactionTask(actor,event,target,id,views,heap));
    }
   }
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
  heap.releaseStackStorage(raw);
 }
 // Remaining502cad..50351c arms share native Goal/Emotion argument ownership.
 // Event1 disarms its Goal EH before normal retirement; other arms retain it.
 function* peerEventReactionTask(actor,event,target,id,views,heap){
  const state=actor.execution,links=createNativeReferenceLink(world),notifications=createNativePetGoalNotification(world),pair=views.record(8,16);
  let argumentsRaw=null,active=[],argumentOwnership=false,goal=null,emotion=null;
  const second=()=>event.field18.fieldc,first=()=>event.field8.fieldc;
  function argument(ref,resolve){const value=resolve===empty?empty():undefined;constructNativeSpriteReference(ref);active.push(ref);links.assign(ref,resolve===empty?value:resolve());}
  function* add(offset,number,rank,resolveFirst,resolveSecond,x=-1,y=-1,z=-1,isEmotion=false){
   // Null accessor executes before reserving/constructing that argument.
   let captured;if(resolveSecond===empty)captured=empty();
   argumentsRaw=heap.registerStackStorage(new Uint8Array(32));const av=createNativeHeapRecordViews(heap,argumentsRaw);for(let n=0;n<32;n+=4)av.pointers.add(n);
   const a=av.record(0,16),b=av.record(16,16);argument(b,resolveSecond===empty?()=>captured:resolveSecond);argument(a,resolveFirst);
   let token;
   if(isEmotion){token=views.record(offset,48);views.pointers.add(offset);for(const at of[8,24]){for(let n=0;n<16;n+=4)views.pointers.add(offset+at+n);views.embed(token,'field'+at.toString(16),views.record(offset+at,16));}}
   else token=notifications.projectGoal(views,offset);
   argumentOwnership=true;
   if(isEmotion)constructNativeParameterizedEmotionToken(world,token,number,rank,a,b);
   else createNativeGoalTokens(actor,world).constructParameterizedGoal(token,number,rank,a,b,x,y,z);
   argumentOwnership=false;active=[];if(isEmotion)emotion=token;else goal=token;
   heap.releaseStackStorage(argumentsRaw);argumentsRaw=null;
   if(isEmotion){const receiver=state.field3d54,table=receiver.field0;if(world.invokeNativePeerReactionEmotionManagerVirtual!==undefined)call('invokeNativePeerReactionEmotionManagerVirtual',actor,receiver,table,0x14,token);else if(table?.address===0x5be078)createNativePetEmotions(actor,world).addEmotion(receiver,token);else call('invokeUnknownNativePeerReactionEmotionManagerVirtual',actor,receiver,table,0x14,token);retireEmotion(token);emotion=null;}
   else{(yield* managerTask(actor,0x10,token));if(id===1)goal=null;if(id===44)retireEvent44Goal(token);else notifications.destroyGoal(token);goal=null;}
  }
  function retireEmotion(token){const ref=token.field18,next=ref.field4,linked=next!==ref;token.field0={address:0x5b87c8};ref.field0={address:0x5a76ac};if(linked)links.detach(ref);const first=token.field8,following=first.field4;if(following!==first){following.field8=first.field8;first.field8.field4=first.field4;}}
  function retireEvent44Goal(token){
   const plan=token.field40,ref=plan.fielde4,next=ref.field4,linked=next!==ref;token.field0={address:0x5b8830};plan.field0={address:0x5b8824};ref.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;if(linked)links.detach(ref);
   const base=r=>{const n=r.field4;r.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;if(n!==r){n.field8=r.field8;r.field8.field4=r.field4;r.field8=r;r.field4=r;}};
   plan.fieldd0.field0={address:0x5b5a3c};base(plan.fieldd0);plan.fieldc0.field0={address:0x5b5a3c};base(plan.fieldc0);
   const second=plan.field18,after=second.field4,attached=after!==second;plan.field0={address:0x5b87c8};second.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;if(attached)links.detach(second);
   plan.field8.field0={address:0x5b57ec};base(plan.field8);
   for(const r of[token.field18,token.field8]){const n=r.field4;if(n!==r){n.field8=r.field8;r.field8.field4=r.field4;}}
  }
  try{
   if(id===4){state.flag4911=Number(target===actor);return;}
   if(id===46){(yield* add(0x688,1,98,first,second));return;}
   if(id===38){if((yield* managerTask(actor,0xc)).field38!==100)(yield* add(0x7c8,65,100,empty,second));return;}
   if(id===39||id===40||id===41){if((state.field4900&65535)===65535)(yield* add(id===39?0xa48:id===40?0x408:0x548,id===41?11:106,100,empty,second,0,id===39?0:1,-1));return;}
   if(id===1){
    if(pair.field8<=0&&(yield* managerTask(actor,0xc)).field38<=98)(yield* add(0x2c8,24,98,empty,empty,509,1,0));
    if(pair.field8>=2&&(yield* managerTask(actor,0xc)).field38<=98)(yield* add(0x188,24,98,empty,empty,501,0,0));
    if(!shell().field274){const personality=state.field3d44,reference=event.field18;if(world.executeNativePetPeerDeparture52fac0===undefined)createNativePersonalityPeerDeparture(world).rewrite(personality,reference);else call('executeNativePetPeerDeparture52fac0',personality,reference);}return;
   }
   if(id===43){if(pair.field8>0){const table=state.field0,chance=child(actor,table,0x410,2,25,0);if(!low(child(actor,table,0x2b8,chance)))return;}(yield* add(0x18,8,100,second,second,-1,-1,-1,true));return;}
   if(id===44&&pair.field8<=0)(yield* add(0x48,24,98,empty,empty,508,1,0));
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(goal)notifications.destroyGoal(goal);if(emotion){links.destroy(emotion.field18,0);links.destroy(emotion.field8,0);}if(argumentsRaw){if(!argumentOwnership)for(let i=active.length-1;i>=0;i--)links.destroy(active[i],0);heap.releaseStackStorage(argumentsRaw);}}throw error;}
 }
 //502a8e..502cad: entrance event0. The caller already executed the peer-info
 // prologue. Each temporary owns actual reference arguments and GoalToken.
 function* peerEntranceReactionTask(actor,event,target,views,heap){
  const self=target===actor,dependent=self&&(actor.execution.field4900&65535)!==65535;
  const id=self?(dependent?10:36):33,priority=self&&dependent?99:98,offset=self?(dependent?0xcc8:0xb88):0x908;
  const links=createNativeReferenceLink(world),notifications=createNativePetGoalNotification(world),argumentsRaw=heap.registerStackStorage(new Uint8Array(32)),av=createNativeHeapRecordViews(heap,argumentsRaw);
  for(const n of[0,4,8,12,16,20,24,28])av.pointers.add(n);
  const first=av.record(0,16),second=av.record(16,16),active=[];let argumentOwnership=false,goal=null,argsLive=true;
  const make=(ref,value)=>{constructNativeSpriteReference(ref);active.push(ref);links.assign(ref,value);};
  function dependentActor(){const id=actor.execution.field4900&65535,count=world.global66a860;if(!Number.isInteger(count))throw Error('Native peer entrance requires actor registry count.');if(count<=0)return null;const source=world.global66a85c,h=nativeRuntimeMemoryFor(source);if(!h)throw Error('Native peer entrance requires shared actor registry.');for(let i=0;i<count;i++){const peer=h.readPointer(source,i*4);if((peer.execution.field3694&65535)===id)return h.readPointer(source,i*4);}return null;}
  try{
   make(second,self?(dependent?dependentActor():empty()):event.field18.fieldc);make(first,empty());
   const token=notifications.projectGoal(views,offset);argumentOwnership=true;createNativeGoalTokens(actor,world).constructParameterizedGoal(token,id,priority,first,second,self&&dependent?1:-1,-1,-1);argumentOwnership=false;active.length=0;goal=token;
   heap.releaseStackStorage(argumentsRaw);argsLive=false;(yield* managerTask(actor,0x10,token));notifications.destroyGoal(token);goal=null;
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(goal)notifications.destroyGoal(goal);if(argsLive){if(!argumentOwnership)for(let i=active.length-1;i>=0;i--)links.destroy(active[i],0);heap.releaseStackStorage(argumentsRaw);}}throw error;}
 }
 //501f50..501f6d: reaction to the eat event (10). Release the mouth script
 // (+3a0(-1, 666)), then remove the eaten sprite through its +6c(1).
 // Cats eat mice (port addition): an eaten Mouse goes home instead (native-cat-mouse-food.js).
 function eatenReaction(actor,event){child(actor,actor.execution.field0,0x3a0,-1,0x29a);const target=event.field8.fieldc,table=target.execution.field0;if(world.takeNativeEatenMouseHome===undefined?createNativeCatMouseFood(world).eaten(target):low(call('takeNativeEatenMouseHome',target)))return;return world.invokeNativePetEventDispatchVirtual===undefined?createNativeActorRemoval(world).invoke(target,table,0x6c,1):call('invokeNativePetEventDispatchVirtual',target,table,0x6c,1);}
 //502880..502a12: self-sent events are ignored. Paint14 sets the painted
 // byte; Paint14 and Used20 both add GoalPainted67 at fixed priority99.
 // The caller's priority is unused. The GoalToken occupies frame+8.
 function* paintReactionTask(actor,event){
  const heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativePetPaintReactionStackBytes',0x148);
  if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==0x148)throw Error('Native paint reaction requires actual0x148 automatic bytes.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),links=createNativeReferenceLink(world),notifications=createNativePetGoalNotification(world);
  let argumentsRaw=null,active=[],argumentOwnership=false,goal=null;
  try{
   const id=event.field18.fieldc===actor?-1:event.field4;
   if(id===14||id===20){
    if(id===14)actor.execution.flag4912=1;
    argumentsRaw=heap.registerStackStorage(new Uint8Array(32));const av=createNativeHeapRecordViews(heap,argumentsRaw);for(const n of[0,4,8,12,16,20,24,28])av.pointers.add(n);
    const first=av.record(0,16),second=av.record(16,16),make=(ref,target)=>{constructNativeSpriteReference(ref);active.push(ref);links.assign(ref,target);};
    make(second,event.field18.fieldc);make(first,event.field8.fieldc);
    const token=notifications.projectGoal(views,8);argumentOwnership=true;createNativeGoalTokens(actor,world).constructParameterizedGoal(token,67,99,first,second,-1,-1,-1);argumentOwnership=false;active=[];goal=token;
    heap.releaseStackStorage(argumentsRaw);argumentsRaw=null;
    yield* managerTask(actor,0x10,token);goal=null;notifications.destroyGoal(token);
   }
   heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(goal)notifications.destroyGoal(goal);if(argumentsRaw){if(!argumentOwnership)for(let i=active.length-1;i>=0;i--)links.destroy(active[i],0);heap.releaseStackStorage(argumentsRaw);}heap.releaseStackStorage(raw);}throw error;}
 }
 //5035a0..5037c0: reaction to a familiar target. A cursor-sent event other
 // than 19 or 8 calls +7ec. Only events 0, 2, 4 and 20 continue, and only at
 // trait mapping 16 = 100. Branch 50361f scans the ten goal slots: an eat goal
 // (23) whose target +798 accepts while +35c and +330 refuse it ends the
 // reaction, as does an event the pet sent itself. Otherwise goal 102 is added
 // at priority 99 with (event target, event sender); the sender's reference is
 // built first. The 0x148-byte frame holds the goal token at +8.
 function* familiarReactionTask(actor,event){
  const t=actor.execution.field0,id=event.field4;
  if(event.field18.fieldc===cursor()&&id!==19&&id!==8)child(actor,t,0x7ec);
  if(child(actor,t,0x414,actor,16)!==100||![0,2,4,20].includes(id>>>0))return;
  for(let i=0;i<10;i++){
   const goal=nativePetTokenArray(actor.execution.field3d50.field14,'goal')[i],target=goal.field14;
   if(goal.field4!==23||!low(child(actor,t,0x798,target)))continue;
   if(low(child(actor,t,0x35c,target)))continue;
   if(!low(child(actor,t,0x330,target)))return;
  }
  if(event.field18.fieldc===actor)return;
  const heap=nativeRuntimeMemoryFor(actor),raw=heap.registerStackStorage(new Uint8Array(0x148)),views=createNativeHeapRecordViews(heap,raw),links=createNativeReferenceLink(world),notifications=createNativePetGoalNotification(world);
  let argumentsRaw=null,active=[],argumentOwnership=false,goal=null;
  try{
   argumentsRaw=heap.registerStackStorage(new Uint8Array(32));const av=createNativeHeapRecordViews(heap,argumentsRaw);
   for(const n of[0,4,8,12,16,20,24,28])av.pointers.add(n);
   const first=av.record(0,16),second=av.record(16,16),make=(ref,target)=>{constructNativeSpriteReference(ref);active.push(ref);links.assign(ref,target);};
   make(second,event.field18.fieldc);make(first,event.field8.fieldc);
   const token=notifications.projectGoal(views,8);
   argumentOwnership=true;createNativeGoalTokens(actor,world).constructParameterizedGoal(token,102,99,first,second,-1,-1,-1);argumentOwnership=false;active=[];goal=token;
   heap.releaseStackStorage(argumentsRaw);argumentsRaw=null;(yield* managerTask(actor,0x10,token));notifications.destroyGoal(token);goal=null;
   heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(goal)notifications.destroyGoal(goal);if(argumentsRaw){if(!argumentOwnership)for(let i=active.length-1;i>=0;i--)links.destroy(active[i],0);heap.releaseStackStorage(argumentsRaw);}heap.releaseStackStorage(raw);}throw error;}
 }
 //502010..502422: event9 (burst) keeps the captured trait/chance table,
 //then selects fear, nearby startle, dog bark or cat retreat in that order.
 function* burstReactionTask(actor,event,priority){
  const heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativePetBurstReactionStackBytes',0x288);
  if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==0x288)throw Error('Native burst reaction requires actual0x288 automatic bytes.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),links=createNativeReferenceLink(world),notifications=createNativePetGoalNotification(world),state=actor.execution;
  let argumentsRaw=null,active=[],argumentOwnership=false,goal=null;
  const v=(slot,...args)=>child(actor,state.field0,slot,...args),independent=()=>(state.field4900&65535)===65535;
  function* add(offset,id,rank,firstTarget,secondTarget,value28,value2c,value30){
   const secondValue=secondTarget();argumentsRaw=heap.registerStackStorage(new Uint8Array(32));const av=createNativeHeapRecordViews(heap,argumentsRaw);
   for(const n of[0,4,8,12,16,20,24,28])av.pointers.add(n);
   const first=av.record(0,16),second=av.record(16,16),make=(ref,target)=>{constructNativeSpriteReference(ref);active.push(ref);links.assign(ref,target);};
   make(second,secondValue);make(first,firstTarget());
   const token=notifications.projectGoal(views,offset);argumentOwnership=true;
   createNativeGoalTokens(actor,world).constructParameterizedGoal(token,id,rank,first,second,value28,value2c,value30);argumentOwnership=false;active=[];goal=token;
   heap.releaseStackStorage(argumentsRaw);argumentsRaw=null;yield* managerTask(actor,0x10,token);
   //The cat arm retires its EH state before normal destruction; the other
   //three arms leave their goal destructor armed until the function returns.
   if(id===81)goal=null;notifications.destroyGoal(token);goal=null;
  }
  try{
   const table=state.field0,chance=child(actor,table,0x414,actor,13);
   if(low(child(actor,table,0x2b8,chance))&&independent())yield* add(0x148,46,99,empty,empty,-1,-1,-1);
   else{
    const distanceTable=state.field0,target=event.field8.fieldc;
    if(child(actor,distanceTable,0x314,target)<(state.field3e04<<1))yield* add(0x148,92,100,()=>event.field8.fieldc,()=>event.field18.fieldc,510,0,-1);
    else if(v(0x18c,1)===1&&low(v(0x2b8,20))&&independent())yield* add(0x148,24,98,empty,empty,502,0,0);
    else if(v(0x18c,1)===0&&independent())yield* add(8,81,98,()=>event.field8.fieldc,empty,0,-1,-1);
   }
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(goal)notifications.destroyGoal(goal);if(argumentsRaw){if(!argumentOwnership)for(let i=active.length-1;i>=0;i--)links.destroy(active[i],0);heap.releaseStackStorage(argumentsRaw);}heap.releaseStackStorage(raw);}throw error;}
  heap.releaseStackStorage(raw);
 }
 //5037f0..503b3d: unfamiliar target reaction. Goal81 is the timid arm;
 //otherwise Goal47 replaces an absent/weaker target at the computed priority.
 function* targetReactionTask(actor,event,priority){
  const heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativePetTargetReactionStackBytes',0x28c);
  if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==0x28c)throw Error('Native target reaction requires actual0x28c automatic bytes.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),local=views.record(0,4),links=createNativeReferenceLink(world),notifications=createNativePetGoalNotification(world);
  let argumentsRaw=null,active=[],argumentOwnership=false,goal=null;
  const v=(slot,...args)=>child(actor,actor.execution.field0,slot,...args);
  const adjective=(target,index)=>child(target,target.execution.field0,0x18c,index);
  function* add(offset,id,rank,value28){
   const secondTarget=empty();argumentsRaw=heap.registerStackStorage(new Uint8Array(32));const av=createNativeHeapRecordViews(heap,argumentsRaw);
   for(const n of[0,4,8,12,16,20,24,28])av.pointers.add(n);
   const first=av.record(0,16),second=av.record(16,16);
   const make=(ref,target)=>{constructNativeSpriteReference(ref);active.push(ref);links.assign(ref,target);};
   make(second,secondTarget);make(first,event.field8.fieldc);
   const score=typeof rank==='function'?rank():rank,token=notifications.projectGoal(views,offset);
   argumentOwnership=true;createNativeGoalTokens(actor,world).constructParameterizedGoal(token,id,score,first,second,value28,-1,-1);argumentOwnership=false;active=[];goal=token;
   heap.releaseStackStorage(argumentsRaw);argumentsRaw=null;(yield* managerTask(actor,0x10,token));notifications.destroyGoal(token);goal=null;
  }
  try{
   if(!nil(shell().field30)){
    let timid=false;
    if(v(0x414,actor,3)<30){const table=actor.execution.field0,chance=child(actor,table,0x410,3,20,0);timid=low(child(actor,table,0x2b8,chance))&&(actor.execution.field4900&65535)===65535;}
    if(timid)(yield* add(0x14c,81,()=>{const current=cursor();return event.field18.fieldc===current?98:75;},0));
    else{
     let rank;if(adjective(event.field8.fieldc,1)===2)rank=99;else{const current=cursor();rank=event.field18.fieldc===current?98:75;}const previous=(yield* managerTask(actor,8,47,0,0,rank));
     // Both targets are reloaded between adjective callbacks, as in the body.
     const oldTarget=nil(previous)?null:previous.field14;
     local.flag3=Number(!nil(oldTarget)&&(adjective(oldTarget,36)>50||adjective(previous.field14,2)===3));
     const target=event.field8.fieldc;let incoming=false;
     if(!nil(target))incoming=adjective(target,36)>50||adjective(event.field8.fieldc,2)===3;
     if(nil(previous)||event.field4===20||(incoming&&!local.flag3))(yield* add(0xc,47,rank,-1));
    }
   }
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(goal)notifications.destroyGoal(goal);if(argumentsRaw){if(!argumentOwnership)for(let i=active.length-1;i>=0;i--)links.destroy(active[i],0);heap.releaseStackStorage(argumentsRaw);}heap.releaseStackStorage(raw);}throw error;}
  heap.releaseStackStorage(raw);
 }
 function child(a,t,s,...args){if(world.invokeNativePetEventDispatchVirtual!==undefined)return call('invokeNativePetEventDispatchVirtual',a,t,s,...args);if(s===0x268&&nativeFamilyRoomToyKind(t)==='musicbox')return createNativeMusicBox(world,createNativeToyUpdateVirtuals(world)).invoke(a,t,s);/*Music Box 12c0: a love song is playing*/if(s===0x268&&(known(t)||nativeKitchenPropKind(t)!==null||isNativeKitchenCabinetTable(t)||isNativeAlpoSpriteTable(t)))return 0;/*GetLove: 611 of the 612 AlpoSprite classes keep AlpoSprite's false 4b2670; only the Music Box (above) has its own*/if(s===0x18c)return createNativePetSocialObjects(world).actorVirtual(a,t,s,...args);if([0x10,0x26c].includes(s))return createNativeGoalTargetTypes(world).invoke(a,t,s,...args);if(known(t)){if(s===0x7cc)return runNativeSynchronousTask(paintReactionTask(a,...args));if(s===0x7c0)return burstReaction(a,...args);if(s===0x318)return createNativePetLocomotionVirtuals(world).invoke(a,t,s,...args);if(s===0x424)return createNativeScriptSpriteSelection(world).invoke(a,t,s,...args);if(s===0x380)return createNativePetCandidateSelection(world).select(...args);if(s===0x7d8)return targetReaction(a,...args);if(s===0x414)return createNativeTraitMapping(a,world).value(args[1],args[0]);if(s===0x7d0)return peerReaction(a,...args);if(s===0x7b0)return cursorReaction(a,...args);if(s===0x7ec)return createNativePetCursorInteraction(world).invoke(a,t,s,...args);if(s===0x508)return createNativePetTargetRemoval(world).invoke(a,t,s,...args);if(s===0x6c0)return createNativePetAlertActions(world).invoke(a,t,s,...args);if([0x47c,0x314,0x3a0,0x2b8].includes(s))return createNativePetGoalPause(world).child(a,t,s,...args);if(s===0x330)return createNativePetTargetMotion(world).invoke(a,t,s,...args);if(s===0x410)return createNativeTraitMapping(a,world).map(...args);if(s===0x270)return createNativePetLocomotionVirtuals(world).invoke(a,t,s,...args);if(s===0x84)return createNativeStackReset(a,world).resetStack(...args);if(s===0x760)return createNativePetGoalTargetInfo(world).invoke(a,t,s,...args);if(s===0x798)return createNativePetGoalTargetPredicate(world).invoke(a,t,s,...args);if(s===0x35c)return createNativePetTargetGate(world).invoke(a,t,s,...args);if(s===0x908)return createNativePetStateLocomotion(world).invoke(a,t,s,...args);if(s===0x89c||s===0x8a0||s===0x898)return createNativePetTricks(world,(r,next,...rest)=>child(r,r.execution.field0,next,...rest)).invoke(a,s,...args);/*LearnTrick 57a4a0: trainTricks treat drop 500050..5000c1*/}return call('invokeUnknownNativePetEventDispatchVirtual',a,t,s,...args);}
 function manager(a,s,...args){const m=a.execution.field3d50,t=m.field0;return managerCaptured(a,m,t,s,...args);}
 function managerCaptured(a,m,t,s,...args){if(world.invokeNativePetUpdateGoalManagerVirtual!==undefined)return call('invokeNativePetUpdateGoalManagerVirtual',a,m,t,s,...args);if(t?.address===0x5bf1ec){if(s===0x34)return createNativePetAreaExit(world).invoke(a,m,t,s,...args);if(s===0x30)return createNativePetTargetRemoval(world).removeGoals(m,...args);if(s===0x28)return createNativeGoalInsertion(a,world).printGoals(m);if(s===8||s===0xc)return createNativeGoalManagerQueries(world).invoke(m,t,s,...args);if(s===0x10)return createNativeGoalInsertion(a,world).addGoal(m,...args);if(s===0x3c)return createNativeGoalManagerRequest(world).invoke(a,m,t,s,...args);}return call('invokeUnknownNativePetEventManagerVirtual',a,m,t,s,...args);}
 function* managerTask(a,s,...args){const m=a.execution.field3d50,t=m.field0;if(world.invokeNativePetUpdateGoalManagerVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativePetUpdateGoalManagerVirtual',a,m,t,s,...args));if(t?.address===0x5bf1ec){if(s===0x10)return yield* createNativeGoalInsertion(a,world).addGoalTask(m,...args);if(s===0x3c)return yield* createNativeGoalManagerRequest(world).invokeTask(a,m,t,s,...args);}return yield* resolveNativeTaskResultTask(managerCaptured(a,m,t,s,...args));}
 function* childTask(a,t,s,...args){if(world.invokeNativePetEventDispatchVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativePetEventDispatchVirtual',a,t,s,...args));if(known(t)){if(s===0x7cc)return yield* paintReactionTask(a,...args);if(s===0x7c0)return yield* burstReactionTask(a,...args);if(s===0x7b4)return yield* createNativePetDiscipline(world).eventDisciplineToyTask(a,...args);if(s===0x7c4)return yield* createNativePetDiscipline(world).eventFleaToyTask(a,...args);if(s===0x7ac)return yield* createNativePetDiscipline(world).eventClothedTask(a,...args);if(s===0x7a8)return yield* createNativePetDiscipline(world).eventCameraTask(a,...args);if(s===0x7a0)return yield* createNativePetDiscipline(world).eventScentToyTask(a,...args);if(s===0x7dc)return yield* createNativePetDiscipline(world).eventWateringCanTask(a,...args);if(s===0x7c8)return yield* createNativePetDiscipline(world).eventOverDisciplinedTask(a,...args);if(s===0x7b8)return eatenReaction(a,...args);if(s===0x7d4)return yield* familiarReactionTask(a,...args);if(s===0x7d8)return yield* targetReactionTask(a,...args);if(s===0x7d0)return yield* peerReactionTask(a,...args);if(s===0x7b0)return yield* cursorReactionTask(a,...args);if(s===0x2dc)return yield* createNativePetGoalPause(world).invokeTask(a,t,s,...args);}return yield* resolveNativeTaskResultTask(child(a,t,s,...args));}
 //57fa20: target sex selects one of the owner's two parent ancestry pointers.
 function parentMatches(actor,target){const ownerInfo=actor.execution.field4b64,targetInfo=target.execution.field4b64,heap=nativeRuntimeMemoryFor(ownerInfo);if(!heap||nativeRuntimeMemoryFor(targetInfo)!==heap)throw Error('Native parent comparison requires shared PetzInfo.');const sex=heap.bytes(targetInfo,0x5bbb0,1)[0],ancestry=heap.readPointer(ownerInfo,0x5bbb4),parent=heap.readPointer(ancestry,sex?0:4);if(nil(parent))return false;const targetAncestry=heap.readPointer(targetInfo,0x5bbb4),raw=heap.registerStackStorage(new Uint8Array(4)),views=createNativeHeapRecordViews(heap,raw),status=views.record(0,4);status.field0=heap.token(target);let result;try{result=call('uuidEqual',heap.bytes(targetAncestry,0x1c,16),heap.bytes(parent,0x1c,16),status);}catch(e){if(Number.isInteger(e?.nativeCode))heap.releaseStackStorage(raw);throw e;}heap.releaseStackStorage(raw);return result!==0;}
 function reset(row){if(row.field0?.address!==0x5be0c4)return call('invokeUnknownNativePetEventVirtual',row,row.field0,4);row.field4=-1;const links=createNativeReferenceLink(world);links.assign(row.field8,null);links.assign(row.field18,null);}
 function destroy(a,storage,index){if(world.destroyNativePetEvent!==undefined)return call('destroyNativePetEvent',a,storage,index,0);const row=nativePetEventRow(storage,index);if(row.field0?.address!==NATIVE_PET_EVENT_TABLE.address)return call('invokeUnknownNativePetEventVirtual',row,row.field0,0,0);return createNativePetEventInsertion(world).destroy(row);}
 function* handleTask(actor){const heap=nativeRuntimeMemoryFor(actor);if(!heap)throw Error('Native pet event dispatch requires shared actor.');const bytes=call('getNativePetEventDispatchStackBytes',0x2b4);if(!(bytes instanceof Uint8Array)||bytes.length!==0x2b4)throw Error('Native pet event dispatch requires actual0x2b4 automatic bytes.');const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),local=views.record(0,0x2b4),s=actor.execution,links=createNativeReferenceLink(world);let goal=null,argsRaw=null,argsActive=[],argumentOwnership=false;
  const v=(slot,...args)=>child(actor,s.field0,slot,...args),peer=(p,slot,...args)=>child(p,p.execution.field0,slot,...args),row=i=>nativePetEventRow(s.field4b48.field0,i),reaction=function*(slot,i){const storage=s.field4b48.field0,t=s.field0;return yield* childTask(actor,t,slot,nativePetEventRow(storage,i),100);};
  function* addGoal(offset,id,priority,first,second,value28){argsRaw=heap.registerStackStorage(new Uint8Array(32));const av=createNativeHeapRecordViews(heap,argsRaw);for(const n of[0,4,8,12,16,20,24,28])av.pointers.add(n);const r2=av.record(16,16),r1=av.record(0,16);constructNativeSpriteReference(r2);argsActive.push(r2);links.assign(r2,second);const firstTarget=typeof first==='function'?first():first;constructNativeSpriteReference(r1);argsActive.push(r1);links.assign(r1,firstTarget);const pending=createNativePetGoalNotification(world).projectGoal(views,offset-16);argumentOwnership=true;createNativeGoalTokens(actor,world).constructParameterizedGoal(pending,id,priority,r1,r2,value28,-1,-1);argumentOwnership=false;argsActive=[];goal=pending;heap.releaseStackStorage(argsRaw);argsRaw=null;(yield* managerTask(actor,0x10,goal));createNativePetGoalNotification(world).destroyGoal(goal);goal=null;}
  function* body(){local.flag7=s.flag4b54;const reverse=s.field4b4c;
   for(let i=reverse-1;i>=0;i--){local.fieldc=i*40;local.field8=i+1;let current=row(i);if(current.field4===12){const target=current.field8.fieldc,t=s.field0,address=heap.token(current),id=(address&0xffff0000)|(target.execution.field3694&65535);child(actor,t,0x508,target,id);const count=s.field4b4c;for(let j=count-1;j>=0;j--){const item=row(j);if(item.field4>-1&&(item.field8.fieldc===target||item.field18.fieldc===target))reset(item);}local.flag7=1;}current=row(i);if(current.field4>-1&&(nil(current.field8.fieldc)||nil(current.field18.fieldc))){reset(current);local.flag7=1;}local.fieldc=(i-1)*40;local.field8=i;}
   for(let i=0;i<s.field4b4c;i++){local.field10=i;const current=row(i),id=current.field4;local.field0=id;if(id<=-1)continue;const first=current.field8.fieldc,second=current.field18.fieldc;local.field8=second;local.flagc=Number(peer(first,0x18c,0)===4||peer(first,0x18c,0)===5);
    if(id===20&&((yield* managerTask(actor,0xc)).field4===68||(yield* managerTask(actor,0xc)).field4===51))v(0x84,0,5);
    if(!nil(s.field3ee4)||s.flag3e0c)continue;
    if((id===3||id===5)&&(yield* managerTask(actor,0xc)).field4===102&&(yield* managerTask(actor,0xc)).field14===first&&s.field3e2c!==-1){v(0x3a0,-1,666);if(v(0x314,first)<((s.field3e04<<1)|0))v(0x89c,1);}
    if(low(v(0x47c))){if(id===20&&peer(first,0x18c,2)===18&&low(v(0x330,first))){(yield* addGoal(0x184,98,99,first,second,-1));continue;}
     if(id===19&&!nil(second)&&second!==empty()&&second!==cursor()&&low(peer(second,0x10))){const pet=known(second.execution.field0)?second:call('castNativePetEventTargetToPet',second);if(!low(world.petEventPairTest57fa20===undefined?parentMatches(actor,pet):call('petEventPairTest57fa20',actor,pet)))peer(second,0x908);}}
    if(s.flag3ea1)continue;
    let bias=peer(first,0x18c,17);if(bias!==0){if(bias===-1)bias=0;if(id===17&&low(peer(first,0x268)))bias=50;}
    if(peer(first,0x18c,18)===100)(yield* reaction(0x7b4,i));if(peer(first,0x18c,16)===100)(yield* reaction(0x7c4,i));if(bias!==0)(yield* reaction(0x7a0,i));
    if(id===9)(yield* reaction(0x7c0,i));else if(id===10)(yield* reaction(0x7b8,i));else if(id===23)(yield* reaction(0x7c8,i));
    if(peer(first,0x18c,30)>=90)(yield* reaction(0x7cc,i));if(id===15||id===16)(yield* reaction(0x7ac,i));
    if(peer(first,0x18c,2)===37||(v(0x18c,1)===0&&peer(first,0x18c,2)===36))(yield* reaction(0x7dc,i));
    if(id===56)(yield* reaction(0x7bc,i));else if((id===2||id===3)&&row(i).field18.fieldc===actor)continue;
    if(!nil(v(0x908))&&v(0x908).flag17)continue;if(low(v(0x47c)))continue;
    if(id===48)(yield* reaction(0x7a8,i));else if(id===1){if(!low(v(0x26c,first))){const table=s.field0,chance=child(actor,table,0x410,2,75,50);if(low(child(actor,table,0x2b8,chance))||(!nil(shell())&&shell().flag2b)){(yield* managerTask(actor,0x30,first,0));yield* childTask(actor,s.field0,0x2dc,-1);(yield* managerTask(actor,0x28));continue;}}}
    else if(id===6){s.field3ed0=(s.field3ed0+5)|0;if(s.field3ed0<6&&v(0x314,first)>s.field3e04)continue;s.field3ed0=0;}
    else if(id===13&&s.flag3ea0&&!nil(first))v(0x6c0,first);
    let secondWorking=second;
    if((nil(shell())||!shell().flag2b)&&!nil(shell().field30)){
     let familiar=low(v(0x26c,second));if(familiar&&!((id>=24&&id<=37)||(id>=38&&id<=42))){if(!low(peer(second,0x47c))||low(v(0x2b8,25))){const out=views.record(0x24,16);v(0x760,second,out,1);if((!out.flag4&&second!==actor)||id===22){(yield* addGoal(0x44,33,98,empty,second,360));continue;}}}
     if(peer(first,0x18c,0)===6||low(v(0x270,first))){if(low(v(0x798,first)))local.flagc=1;else{const out=views.record(0x14,16);v(0x760,first,out,1);if((!out.flag4&&first!==actor)||id===22){(yield* reaction(0x7d8,i));continue;}}}
    }
    if(secondWorking===cursor())(yield* reaction(0x7b0,i));if(low(v(0x26c,secondWorking)))(yield* reaction(0x7d0,i));if(low(v(0x798,first)))(yield* reaction(0x7d4,i));if(id===52)(yield* reaction(0x7a4,i));if(secondWorking===cursor()&&id!==19&&id!==8)v(0x7ec);(yield* managerTask(actor,0x3c,0,id,first,secondWorking,local.fieldc));
   }
   if(local.flag7)(yield* managerTask(actor,0x28));const count=s.field4b4c,storage=s.field4b48.field0;for(let i=0;i<count;i++)destroy(actor,storage,i);s.field4b4c=0;s.flag4b54=0;
  }
  try{(yield* body());}catch(e){if(Number.isInteger(e?.nativeCode)){if(goal)createNativePetGoalNotification(world).destroyGoal(goal);if(argsRaw){if(!argumentOwnership)for(let i=argsActive.length-1;i>=0;i--)links.destroy(argsActive[i],0);heap.releaseStackStorage(argsRaw);}heap.releaseStackStorage(raw);}throw e;}heap.releaseStackStorage(raw);
 }
 const burstReaction=(...args)=>runNativeSynchronousTask(burstReactionTask(...args));
 const handle=(...args)=>runNativeSynchronousTask(handleTask(...args)),peerReaction=(...args)=>runNativeSynchronousTask(peerReactionTask(...args)),targetReaction=(...args)=>runNativeSynchronousTask(targetReactionTask(...args)),cursorReaction=(...args)=>runNativeSynchronousTask(cursorReactionTask(...args)),familiarReaction=(...args)=>runNativeSynchronousTask(familiarReactionTask(...args));
 return{paintReactionTask,burstReaction,burstReactionTask,handle,handleTask,child,childTask,destroy,reset,parentMatches,peerReaction,peerReactionTask,targetReaction,targetReactionTask,cursorReaction,cursorReactionTask,familiarReaction,familiarReactionTask};
}
