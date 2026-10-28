import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {nativeRuntimeMemoryFor} from './native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {createNativeBehaviorRegistration} from './native-behavior-registration.js';
import {createNativeEnchantedBoxBehaviorRegistration,isNativeEnchantedBoxBehaviorTable,nativeEnchantedBoxBehaviorKind} from './native-enchanted-box-behavior-registration.js';
import {createNativeEnchantedBoxGoalFilter} from './native-enchanted-box-goal-filter.js';
import {createNativeEnchantedBoxWillingness} from './native-enchanted-box-willingness.js';
import {createNativeEnchantedBoxMusicAction} from './native-enchanted-box-music-action.js';
import {createNativePetSocialObjects} from './native-pet-social-objects.js';
import {createNativePlanFollowSprite} from './native-plan-follow-sprite.js';
import {createNativePlanPickUpSprite} from './native-plan-pick-up-sprite.js';
import {createNativeActionResets} from './native-action-resets.js';
import {createNativePetLocomotionVirtuals} from './native-pet-locomotion-virtuals.js';
import {createNativePetPeerRelationshipUpdate} from './native-pet-peer-relationship-update.js';
import {createNativePetStateVirtuals} from './native-pet-state-virtuals.js';
import {createNativePetAlertActions} from './native-pet-alert-actions.js';
import {createNativePetGoalNotification} from './native-pet-goal-notification.js';
import {createNativePetStateLedgeEntry} from './native-pet-state-ledge-entry.js';
import {createNativePetActionMapping} from './native-pet-action-mapping.js';
import {createNativePetActionViewport} from './native-pet-action-viewport.js';
import {createNativePetAreaExit} from './native-pet-area-exit.js';
import {createNativeFudgerControls} from './native-fudger-controls.js';
import {createNativeFamilyRoomToyPhases} from './native-family-room-toy-phases.js';
import {createNativePetState} from './native-pet-state.js';
import {createNativePetStateEnterDoor} from './native-pet-state-enter-door.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {randomSample} from './goal-selection.js';

// GoalMusicBox, MusicBox_plan and the Music Box state. The Music Box's +2e4 registers
// them with SBehaviorRegistry (plan 0x70 'MusicBox_plan' 50bf60, state 0x61fd 50c030,
// goal 0x4e93 'MusicBox_behavior' 50be90). The Enchanted Box module carries byte-identical
// copies of the filter (MB 26e0 = EB 2610), IsWilling (2c50 = 2b80) and Respond
// (2d20 = 2c50, native-enchanted-box-music-action.js) that the Enchanted Box never
// registers. Music Box bodies: goal Execute 2b10, plan Execute 35f0 with its play
// helpers +c 3af0 (cat), +10 3bf0 (dog), +14 3cf0, and the state Execute 3e30.
const MODULE='Toyz/Music Box.toy',RTTI=Object.freeze([0x10008750,0x10008770]); //CharacterSprite, PetSprite type descriptors
const RVAS=Object.freeze({goal:0x68a0,plan:0x68cc,state:0x68bc});
const owners=new WeakMap(),definitions=new WeakMap(),sizes={goal:0x2c,plan:0x18,state:0x14},base=Object.freeze({address:0x5b9cc0});
export function nativeMusicBoxBehaviorTables(module){
 if(module?.container!==MODULE)throw Error('Native Music Box behavior requires the Music Box module.');
 if(!owners.has(module)){const tables={};for(const kind of['goal','plan','state']){const t=Object.freeze({module,rva:RVAS[kind]});definitions.set(t,kind);tables[kind]=t;}owners.set(module,{tables:Object.freeze(tables),heaps:new WeakMap()});}
 return owners.get(module).tables;
}
// The Enchanted Box's +2e4 registers its own copies (goal 68dc, state 68f8, plan 6908): the same
// bodies at shifted addresses (Execute 2a40, plan 3520 and helpers 3a20.., state 3d60), only the
// plan's jump table encoding differs. The Haunted Box's copies (goal 6c70, state 6c8c, plan 6c9c;
// Execute 2fa0, plan 3a80, helpers 3f80.., state 42c0) are the same bodies again. All three
// modules' descriptors run these bodies.
const kindOfTable=table=>definitions.get(table)??(isNativeEnchantedBoxBehaviorTable(table)?nativeEnchantedBoxBehaviorKind(table):undefined);
export const isNativeMusicBoxBehaviorTable=table=>kindOfTable(table)!==undefined;
const nil=x=>x===null||x===0||x===undefined,low=x=>(Number(x)&255)!==0;
const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address);
// NormalizeAngleFunc 490760.
const normalizeAngle=value=>{if(value< -128)value=(value+((((127-value)|0)>>>8)<<8))|0;if(value>128)value=(value-((((value+127)|0)>>>8)<<8))|0;return value;};

export function createNativeMusicBoxBehavior(world){
 const fail=n=>{throw Error(`Native Music Box behavior requires ${n}.`);};
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 const shared=createNativeEnchantedBoxBehaviorRegistration(world),links=createNativeReferenceLink(world);
 const empty=()=>'global66acf8'in world?world.global66acf8:call('getNativeNullSprite');
 const cursor=()=>'global66a338'in world?world.global66a338:call('getNativeCursorSprite4ba5a0');
 const percent=()=>(randomSample(()=>call('nextRandom'))>>2)%100;
 const adjective=(sprite,index)=>createNativePetSocialObjects(world).actorVirtual(sprite,sprite.execution.field0,0x18c,index);
 const kindOf=descriptor=>{const kind=kindOfTable(descriptor?.field0);if(!kind)fail('a Music Box descriptor');return kind;};
 const cast=input=>known(input?.execution?.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,RTTI[0],RTTI[1],1);
 function names(table,heap){
  const entry=owners.get(table.module);if(!entry.heaps.has(heap)){const text=s=>heap.registerStaticStorage(Uint8Array.from(s+'\0',c=>c.charCodeAt(0)));entry.heaps.set(heap,{goal:text('MusicBox_behavior'),plan:text('MusicBox_plan')});}
  return entry.heaps.get(heap);
 }
 // Clones 1850 (goal), 18e0 (plan), 1990 (state): PetzNew, base copy, module table.
 function clone(source,kind){
  const h=nativeRuntimeMemoryFor(source),frame=h.registerStackStorage(new Uint8Array(4));let armed=false;
  try{
   const allocation=call('allocateNativePetConstruction',sizes[kind]);
   if(nil(allocation)){const e=call('getRawMemoryErrorState');e.parameter=String(sizes[kind]);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native descriptor allocation failed.'),{nativeCode:e.code});}
   h.bytes(allocation).fill(0);h.writePointer(frame,0,allocation);armed=true;
   const target=shared.project(allocation,kind),library=source.field4,table=source.field0;target.field4=nil(library)?null:call('getRawMemoryLibrary',library);target.field0=base;
   for(const n of kind==='goal'?[8,12,16,20,21,22,23,24,25,26,27,28,32,36,40]:kind==='plan'?[8,12,16,20]:[8,12,16])target['field'+n.toString(16)]=source['field'+n.toString(16)];
   target.field0={goal:{address:0x5bf1c0},plan:{address:0x5bf1d4},state:{address:0x5bf354}}[kind];target.field0=table;
   if(allocation instanceof Uint8Array)for(const n of kind==='goal'?[0,4,8,12,16,20,21,22,23,24,25,26,27,28,32,36,40]:kind==='plan'?[0,4,8,12,16,20]:[0,4,8,12,16])for(const field of n>=20&&n<28&&kind==='goal'?['field'+n.toString(16),'flag'+n.toString(16)]:['field'+n.toString(16)])if(!Object.getOwnPropertyDescriptor(allocation,field))Object.defineProperty(allocation,field,{get:()=>target[field],set:value=>{target[field]=value;}});
   h.releaseStackStorage(frame);return target;
  }catch(e){if(Number.isInteger(e?.nativeCode)){if(armed)call('freeNativePetConstruction',h.readPointer(frame,0));h.releaseStackStorage(frame);}throw e;}
 }
 // Registry-facing descriptor virtuals: deleting destructors (18b0/1940/19f0), Clone, IsWilling.
 function invoke(descriptor,slot,...args){
  const kind=kindOfTable(descriptor?.field0);if(!kind)return call('callNativeBehaviorDescriptorVirtual',descriptor,slot,...args);
  if(slot===0){shared.destroy(descriptor,kind);if(Number(args[0])&1)call('freeNativePetConstruction',descriptor);return descriptor;}
  if(slot===8)return clone(descriptor,kind);
  if(kind==='goal'&&slot===0x10)return createNativeEnchantedBoxWillingness(world).evaluate(args[0]);
  return call('callNativeBehaviorDescriptorVirtual',descriptor,slot,...args);
 }
 // +2e4 tail (16df..17fe): Plan, State, then Goal, each built in the toy's frame
 // (temporaries at the same offset) and registered with the toy's library list.
 function register(toy,temporary){
  const s=toy.execution,h=nativeRuntimeMemoryFor(toy),tables=nativeMusicBoxBehaviorTables(s.field0.module),text=names(tables.goal,h),registration=createNativeBehaviorRegistration(world,invoke),ids={};let stage=null,target;
  try{
   target=shared.project(temporary.subarray(0,24),'plan');shared.construct(target,'plan',0x70,text.plan,0x44454620);target.field0=tables.plan;stage='plan';
   ids.plan=registration.registerPlan(target,s.field4);stage=null;target.field0=tables.plan;shared.destroy(target,'plan');
   target=shared.project(temporary.subarray(0,20),'state');shared.construct(target,'state',0x61fd,0x44454620);target.field0=tables.state;stage='state';
   ids.state=registration.registerState(target,s.field4);stage=null;const library=target.field4;target.field0=base;if(!nil(library))call('deleteRawMemoryLibrary',library,1);
   target=shared.project(temporary.subarray(0,44),'goal');shared.construct(target,'goal',0x4e93,text.goal,1,0x44454620);target.field18=1;target.field0=tables.goal;stage='goal';
   ids.goal=registration.registerGoal(target,s.field4);stage=null;target.field0=tables.goal;shared.destroy(target,'goal');
   return ids;
  }catch(error){if(Number.isInteger(error?.nativeCode)&&stage){target.field0=tables[stage];shared.destroy(target,stage);}throw error;}
 }
 // Filter 26e0: the Enchanted Box copy (2610) with the Music Box's own RTTI.
 const filter=(descriptor,...args)=>createNativeEnchantedBoxGoalFilter(world,{rtti:RTTI}).filter(descriptor,...args);
 // Execute 2b10: the plush Execute shape with a 30% Respond roll, the dog byte passed
 // to +1ec (LoadDownloadedScripts' second argument) and adjective 17.
 function* executeGoalTask(descriptor,owner,token,{managerVirtual,toyVirtual}){
  kindOf(descriptor);const pet=cast(owner),status=token.field34;
  if(status!==0){if(status>2&&status<=4)token.field34=5;return;}
  if(percent()<30&&low(invoke(descriptor,0x10,pet))&&token.field38===0x62){
   token.flag138=1;yield* createNativeEnchantedBoxMusicAction(world).executeTask(descriptor,pet,token.field8,0x62);token.field34=5;return;
  }
  if(pet.execution.field338c>0){token.field34=5;return;}
  const dog=adjective(pet,1)===1,script=dog?'\\ptzfiles\\dog\\_dog_mbox_h1\\_dog_mbox_h1.scp':'\\ptzfiles\\cat\\_cat_mbox_h1\\_cat_mbox_h1.scp';
  const flag=adjective(pet,1)===1?1:0,target=token.field14;
  if(!low(toyVirtual(target,target.execution.field0,0x1ec,pet,script,flag))){token.field34=5;return;}
  pet.execution.field3ce0=managerVirtual(pet,0xc).field4;token.flag138=1;
  if(adjective(token.field14,2)!==17){token.field34=5;return;}
  token.field44=token.field14.execution.field3c68;
 }
 // Pet virtuals the plan and its helpers reach.
 function* petTask(pet,slot,...args){
  const s=pet.execution,t=s.field0;
  if(world.invokeNativeMusicBoxPlanVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeMusicBoxPlanVirtual',pet,t,slot,...args));
  if(known(t)){
   if(slot===0x740)return createNativeActionResets(pet,world).resetLocomoteVariables(); //4f5a70
   if(slot===0x72c)return createNativePetLocomotionVirtuals(world).invoke(pet,t,slot,...args); //GetPetBiorhythm2 4f5c70
   if(slot===0x414)return createNativePetLocomotionVirtuals(world).invoke(pet,t,slot,...args); //trait mapping 4b8ca0
   if(slot===0x730)return createNativePetPeerRelationshipUpdate(world).child(pet,t,slot,...args); //SetPetBiorhythm3 4f5cb0
   if(slot===0x2e8)return createNativePetStateVirtuals(world).invoke(pet,t,slot,...args); //GetOverallEmotionValue 535500
   if(slot===0x6c0)return createNativePetAlertActions(world).invoke(pet,t,slot,...args); //LookAtSprite1 4f4a30
   if(slot===0x8a8)return createNativePetGoalNotification(world).invoke(pet,t,slot,...args);
   if(slot===0x8c0||slot===0x8c4)return createNativePetStateLedgeEntry(world).invoke(pet,t,slot,...args); //PushCatAction 57d4c0, PushDogAction 57d530
   if(slot===0x28){const h=nativeRuntimeMemoryFor(pet),owner=h.owner(pet);return createNativeHeapRecordViews(h,owner).record(h.bytes(pet).byteOffset-h.bytes(owner).byteOffset+0x140,16);} //GetDrawRect 420c10
  }
  return yield* createNativePlanFollowSprite(world).ownerVirtualTask(pet,t,slot,...args);
 }
 function* managerTask(pet,slot,...args){
  const manager=pet.execution.field3d50;
  if(world.invokeNativeMusicBoxPlanManagerVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeMusicBoxPlanManagerVirtual',manager,manager.field0,slot,...args));
  return yield* createNativePlanPickUpSprite(world).managerVirtualTask(pet,manager,manager.field0,slot,...args);
 }
 const toyCall=(toy,slot,...args)=>createNativeFamilyRoomToyPhases(world).virtual(toy,toy.execution.field0,slot,...args);
 const newState=function*(pet,id){if(world.enterNativeMusicBoxPetState!==undefined)return call('enterNativeMusicBoxPetState',pet,id);return yield* createNativePetState(pet,world).newStateTask(id);}; //PetSprite::NewState 4d32f0
 const assign=(reference,value)=>{if(value!==reference.fieldc)links.assign(reference,nil(value)?null:value);};
 // Plan helpers +c 3af0 (PushCatAction) and +10 3bf0 (PushDogAction): byte 4b88, stack
 // reset, both targets, the action, then the toy's registered state (or State 1).
 function* playActionTask(pet,toy,action,flag,first,second,dog){
  const s=pet.execution;s.flag4b88=Number(flag)&255;yield* petTask(pet,0x84,0,5);s.field4b30=0;
  assign(s.field4b10,first);assign(s.field4b20,second);
  yield* petTask(pet,dog?0x8c4:0x8c0,action);
  yield* newState(pet,nil(toy)?1:toy.execution.field3c6c);
 }
 // Plan helper +14 3cf0: action id into 4b30, both targets, byte 4b88, an optional stack reset.
 function* queueActionTask(pet,toy,action,flag,first,second,reset){
  const s=pet.execution;s.field4b30=action;assign(s.field4b10,first);assign(s.field4b20,second);s.flag4b88=Number(flag)&255;
  if(low(reset))yield* petTask(pet,0x84,0,5);
  yield* newState(pet,nil(toy)?1:toy.execution.field3c6c);
 }
 // Plan Execute 35f0: walk to the box (8), play one downloaded action chosen from
 // biorhythm 0, traits 0 and 2 and emotions 4 and 6 (12), stay while the box plays
 // and the pet is on screen (13), a closing action (16) and release (20).
 function* executePlanTask(descriptor,owner,plan){
  if(kindOf(descriptor)!=='plan')fail('a Music Box plan descriptor');
  const pet=cast(owner),s=pet.execution,saved=plan.field4,v=(slot,...args)=>petTask(pet,slot,...args),m=(slot,...args)=>managerTask(pet,slot,...args);
  if(plan.field34===0){plan.field34=1;plan.flag6c=0;yield* m(0x68,plan,8);return;}
  const dog=function*(){return (yield* v(0x18c,1))===1;};
  switch(plan.field38){
   case 8:{yield* v(0x740);s.field3d5c=(s.field3e04<<1)|0;s.field3d60=-64;s.field3d64=64;s.flag3d71=0;s.flag3d7d=1;s.flag3d74=plan.flag6c;yield* v(0x6b8,plan.field14);break;}
   case 12:{
    let bold=false;if((yield* v(0x414,pet,2))>=50){bold=true;if(percent()>=90)bold=false;}
    const energy=yield* v(0x72c,pet,0),trait0=yield* v(0x414,pet,0);
    if(energy>=95&&percent()<50)yield* v(0x730,pet,0,0x59);
    let action,last=energy<30;
    if(!last&&energy<50&&trait0<25&&percent()<20)last=true;
    if(!last&&(yield* v(0x2e8,4))>50)last=true;
    if(!last&&(yield* v(0x2e8,6))>50)last=true;
    if(!last&&percent()<5)last=true;
    if(last){action=(yield* dog())?100015:100012;if(energy>=30&&percent()<25)yield* v(0x730,pet,0,0x1d);}
    else{
     let first=false;
     if(bold&&(energy<95||percent()<50)&&percent()<85)first=true;
     if(!first&&percent()<2)first=true;
     if(first)action=(yield* dog())?100009:100006;
     else if(energy>60||(energy>30&&trait0>75)||percent()<5)action=(yield* dog())?100011:100008;
     else if(percent()<60)action=(yield* dog())?100006:100003;
     else action=(yield* dog())?100012:100009;
    }
    plan.field50=action;
    yield* playActionTask(pet,plan.field14,plan.field50,0,plan.field14,plan.field24,yield* dog());
    break;
   }
   case 13:{
    const toy=plan.field14;
    if(adjective(toy,2)===17&&!low(toyCall(toy,0x2ec))){yield* v(0x84,0,5);yield* m(0x68,plan,16);return;}
    const screen=call('getShlGlobals').field2ac,rect=yield* v(0x28);
    let left=0,top=0,right=0,bottom=0;
    if(screen.field0<rect.field8&&screen.field4<rect.fieldc&&screen.field8>rect.field0&&screen.fieldc>rect.field4){
     left=Math.max(screen.field0,rect.field0);top=Math.max(screen.field4,rect.field4);right=Math.min(screen.field8,rect.field8);bottom=Math.min(screen.fieldc,rect.fieldc);
    }
    if(((right-left)|0)<30||((bottom-top)|0)<30){plan.flag6c=1;yield* m(0x68,plan,8);return;}
    break;
   }
   case 16:yield* queueActionTask(pet,plan.field14,1,0,plan.field14,plan.field24,1);yield* v(0x6c0,plan.field14);break;
   case 20:{const goal=yield* m(0xc);yield* v(0x8a8,goal.field14,empty(),1,0);yield* m(0x54);return;}
  }
  if(saved!==plan.field4)return;
  const phase=plan.field38%4;
  if(phase===2){plan.field34=5;yield* m(0x50,plan);return;}
  if(phase===3)yield* m(0x58);
 }
 // State Execute 3e30: State 1 (StateMetascript 504250) reduced to its entry, exit,
 // head tracking for cues 5 and 4 and the cue-6 toss of the second target.
 function* executeStateTask(descriptor,owner,enter,exit){
  kindOf(descriptor);const pet=cast(owner),s=pet.execution,heap=nativeRuntimeMemoryFor(pet),raw=heap.registerStackStorage(new Uint8Array(4)),result=createNativeHeapRecordViews(heap,raw).record(0,4);
  const v=(slot,...args)=>{const t=s.field0;
   if(world.invokeNativeMusicBoxStateVirtual!==undefined)return call('invokeNativeMusicBoxStateVirtual',pet,t,slot,...args);
   if(slot===0x8b8)return createNativePetActionMapping(world).invoke(pet,t,slot,...args); //PushUAction 57d400
   if(slot===0x4e8)return createNativePetActionViewport(world).adjust(pet); //IfOffscreenThenAnimateOnscreen 50b6b0
   if(slot===0x600)return createNativePetAreaExit(world).invoke(pet,pet,t,slot,...args); //StopAnySocialDiversion 577720
   if(slot===0x374)return createNativePetLocomotionVirtuals(world).invoke(pet,t,slot,...args); //GetSpriteRotation1 4b6050
   if([0x4a0,0x3b0,0xdc].includes(slot))return createNativePetStateVirtuals(world).invoke(pet,t,slot,...args);
   return call('invokeUnknownNativeMusicBoxStateVirtual',pet,t,slot,...args);
  };
  const event=bit=>(s.field3068&(1<<bit))!==0; //IsCued 47e620
  const track=target=>{if(target===cursor())v(0x3b0);else v(0xdc,1,target,0,2500,0);};
  try{
   if(low(enter)){const action=s.field4b30;s.flag4b6c=0;s.flag3ea0=s.flag4b88;s.flag4b89=0;if(action!==0)v(0x8b8,action);}
   if(low(exit)){
    const target=s.field4acc;
    if(!nil(target)){call('invokeUnknownNativeMusicBoxStateVirtual',target,target.execution?.field0??target.field0,0x6c,1);if(!nil(s.field4acc)){links.detach(s.field4ac0);s.field4ac0.fieldc=null;}}
    v(0x600);createNativeFudgerControls(pet,world).setDriftTarget(0x1e0,0);heap.releaseStackStorage(raw);return;
   }
   v(0x4e8);if(low(v(0x4a0,result))){heap.releaseStackStorage(raw);return;}
   if(event(5))track(s.field4b2c);
   if(event(4)&&s.field330c!==s.field4b1c)track(s.field4b1c);
   if(event(6)&&s.flag4b8a!==0){
    const toy=s.field4b1c,data=()=>{const b=nativeRuntimeMemoryFor(toy).bytes(toy);return new DataView(b.buffer,b.byteOffset,b.byteLength);};
    const span=15,speed=((randomSample(()=>call('nextRandom'))>>2)%(span+1)+5)|0; //rand2(5,20) 490bc0
    data().setFloat64(0x3bd0,speed,true); //SetSpeed 420b60
    const angle=normalizeAngle((v(0x374,pet)-0x80)|0);data().setFloat64(0x3bd8,angle,true); //SetAngle 420b80
    toyCall(toy,0x274,pet);
   }
   if(result.flag0&1){const manager=s.field3d50;if(world.invokeNativeMusicBoxStateManagerVirtual!==undefined)yield* resolveNativeTaskResultTask(call('invokeNativeMusicBoxStateManagerVirtual',manager,manager.field0,0x5c,3));else yield* createNativePetStateEnterDoor(world).managerVirtualTask(manager,0x5c,3);}
   heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 return{register,invoke,filter,executeGoalTask,executeGoal:(...a)=>runNativeSynchronousTask(executeGoalTask(...a)),executePlanTask,executePlan:(...a)=>runNativeSynchronousTask(executePlanTask(...a)),executeStateTask,executeState:(...a)=>runNativeSynchronousTask(executeStateTask(...a)),playActionTask,queueActionTask};
}
