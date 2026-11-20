import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativePetStateLedgeJump} from './native-pet-state-ledge-jump.js';
import {createNativePetLedgeFallPoint} from './native-pet-ledge-fall-point.js';
import {createNativeReferenceLink,constructNativeSpriteReference} from './native-reference-link.js';
import {createNativeAlpoPhysicsArea} from './native-alpo-physics-area.js';
import {createNativeFudgerControls} from './native-fudger-controls.js';
import {createNativePlanPickUpSprite} from './native-plan-pick-up-sprite.js';
import {createNativePetStateVirtuals} from './native-pet-state-virtuals.js';
import {createNativePetAreaExit} from './native-pet-area-exit.js';
import {createNativePetAlertActions} from './native-pet-alert-actions.js';
import {createNativeGoalTargetTypes} from './native-goal-target-types.js';
import {createNativePetSocialAwareness} from './native-pet-social-awareness.js';
import {createNativePetSocialObjects} from './native-pet-social-objects.js';
import {createNativePetLocomotionCase} from './native-pet-locomotion-case.js';
import {createNativeAdjectivePredicate} from './native-adjective-predicate.js';
import {createNativeSceneCandidateQuery} from './native-scene-candidate-query.js';
import {createNativeAlpoDestruction} from './native-alpo-destruction.js';
import {createNativePetEventInsertion,nativePetEventRow,NATIVE_PET_EVENT_TABLE} from './native-pet-event-insertion.js';
import {createNativeFramePointVirtuals} from './native-frame-point-virtuals.js';
import {createNativePetLookRandom} from './native-pet-look-random.js';
import {createNativeSpriteHolderQuery} from './native-sprite-holder-query.js';
import {createNativeGoalTargetClassQueries} from './native-goal-target-class-queries.js';
import {createNativeBreedFriendlyExpression} from './native-breed-friendly-expression.js';
import {nativeFamilyRoomBackgroundKind} from './native-family-room-background.js';
import {randomSample} from './goal-selection.js';
// State48/table5bf314, complete5228b0..523e36. All automatic records share
// the original184-byte span; pointer vectors borrow sprites, references retain.
export function createNativePetStateOnLedge(world){
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0;
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native on-ledge state requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native on-ledge state requires synchronous ${n}.`);return r;},fallback=createNativePetStateLedgeJump(world),pickup=createNativePlanPickUpSprite(world),links=createNativeReferenceLink(world);
 function child(a,t,slot,...args){if(world.invokeNativeOnLedgeVirtual!==undefined)return call('invokeNativeOnLedgeVirtual',a,t,slot,...args);if(slot===0x1e4&&['background','foreground'].includes(nativeFamilyRoomBackgroundKind(t)))return nativeRuntimeMemoryFor(a).bytes(a,nativeFamilyRoomBackgroundKind(t)==='background'?0x3c70:0x3c60,1)[0];if(slot===0x1e4){try{return createNativeGoalTargetClassQueries(world).invoke(a,t,slot,...args);}catch(error){if(error.message==='Native target-class query requires invokeUnknownNativeGoalTargetClassQuery.')throw Error(`Native on-ledge state requires target+1e4 table ${t?.module?.container??'EXE'}:${t?.rva!==undefined?'rva0x'+t.rva.toString(16):'0x'+Number(t?.address).toString(16)}.`);throw error;}}if(known(t)){if(slot===0x3ac){child(a,a.execution.field0,0xdc,0,null,0,2500,0);const controls=createNativeFudgerControls(a,world);for(const offset of[0x408,0x4c0,0x578])controls.setAimTarget(offset,0);return;}if(slot===0x3b8){if(isNativeBreedVtable(t))return createNativeBreedFriendlyExpression(world).invoke(a,t,slot);const controls=createNativeFudgerControls(a,world);for(const[offset,target]of[[0x6e8,20],[0x630,20],[0x858,10],[0x7a0,10]])controls.setAimTarget(offset,target);return;}if(slot===0x3a8)return createNativePetLookRandom(world).execute(a);if(slot===0x340)return createNativeSpriteHolderQuery(world).invoke(a,t,slot,...args);if(slot===0x51c)return createNativePetLedgeFallPoint(world).query(a,...args);if([0x3a0,0x410].includes(slot))return pickup.ownerVirtual(a,t,slot,...args);if([0x3b0,0x3a8,0x3ac,0x3b8,0x3c4].includes(slot))return createNativePetStateVirtuals(world).invoke(a,t,slot,...args);if(slot===0x600)return createNativePetAreaExit(world).invoke(a,a,t,slot,...args);if(slot===0x6c0)return createNativePetAlertActions(world).invoke(a,t,slot,...args);if(slot===0x270)return createNativeGoalTargetTypes(world).invoke(a,t,slot,...args);}
  if(slot===0x28)return createNativePetSocialAwareness(world).invoke(a,t,slot,...args);
  if(slot===0x34){const point=createNativeFramePointVirtuals(world).invoke(a,t,slot);args[0].field0=point.x;args[0].field4=point.y;return args[0];}
  if(slot===0x298)return createNativePetLocomotionCase(world).invoke(a,t,slot,...args);
  if(slot===0x38)return pickup.ownerVirtual(a,t,slot,...args);
  return fallback.invoke(a,t,slot,...args);
 }
 const empty=()=>('global66acf8'in world?world.global66acf8:call('getNativeNullSprite'));
 function* executeTask(input,enter,exit){const actor=known(input?.execution?.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),heap=nativeRuntimeMemoryFor(actor),s=actor.execution;if(!heap)throw Error('Native on-ledge state requires shared actor.');
  const raw=heap.registerStackStorage(new Uint8Array(184)),views=createNativeHeapRecordViews(heap,raw),r=(at,n=4)=>views.record(at-0x10,n),byte=at=>heap.bytes(raw,at-0x10,1),flag=(at,value)=>value===undefined?byte(at)[0]:(byte(at)[0]=Number(value)),v=(slot,...args)=>child(actor,s.field0,slot,...args),other=(a,slot,...args)=>child(a,a.execution.field0,slot,...args),m=function*(slot,...args){const manager=s.field3d50;return world.invokeNativeOnLedgeManagerVirtual!==undefined?(yield* resolveNativeTaskResultTask(call('invokeNativeOnLedgeManagerVirtual',actor,manager,manager.field0,slot,...args))):(yield* pickup.managerVirtualTask(actor,manager,manager.field0,slot,...args));},random=()=>randomSample(()=>call('nextRandom'))>>2,controls=createNativeFudgerControls(actor,world),status=r(0x54),point=r(0x1c,8),rect=r(0x38,16);
  heap.writePointer(raw,0xac,input);r(0xc0).field0=Number(enter)|0;r(0xc4).field0=Number(exit)|0;
  const active=[];function own(cleanup){active.push(cleanup);return cleanup;}function retire(cleanup){active.splice(active.indexOf(cleanup),1);cleanup();}
  const free=p=>{if(!nil(p))call('freeNativePetConstruction',p);};
  function vector(at){views.pointers.add(at-0x10);const vector=r(at,12);vector.field0=null;vector.field4=0;vector.field8=0;const p=call('allocateNativePetConstruction',1);if(nil(p)){const e=call('getRawMemoryErrorState');e.parameter='0';e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native on-ledge allocation failure.'),{nativeCode:e.code});}heap.bytes(p).fill(0);vector.field0=p;return[vector,own(()=>free(vector.field0))];}
  function tempRef(at,target){for(const n of[0,4,8,12])views.pointers.add(at-0x10+n);const ref=constructNativeSpriteReference(r(at,16)),cleanup=own(()=>links.destroy(ref,0));links.assign(ref,target);return[ref,cleanup];}
  const adapter=new Proxy(world,{get(o,k){if(k==='invokeNativeSceneCandidatePredicate')return (filter,t,slot,...args)=>predicates.invoke(filter,t,slot,...args);if(k==='invokeNativeAdjectivePredicateActorVirtual')return (a,t,slot,...args)=>createNativePetSocialObjects(world).actorVirtual(a,t,slot,...args);const value=Reflect.get(o,k,o);return typeof value==='function'?value.bind(o):value;}}),predicates=createNativeAdjectivePredicate(adapter),queries=createNativeSceneCandidateQuery(adapter);
  function candidates(vector,adjective,value){const filter=predicates.construct(heap.bytes(raw,0x4c,0x34),0),cleanup=own(()=>predicates.destroy(filter));predicates.append(filter,adjective,0,value);queries.query(world.global66a820,vector,filter,0);retire(cleanup);}
  function queueFall(){const out=r(0x14,8);if(low(v(0x51c,out))){const y=out.field4,x=out.field0,table=s.field0,ball=child(actor,table,0xe8,6),angle=v(0x374,actor);child(actor,table,0x90,0x40000007,0,angle,0x40000004,ball,x,y,0x40000063);}}
  function catFall(){queueFall();v(0x8c0,329);s.flag4b88=1;}
  function sink(){v(0x318,r(0x9c,8),actor);const [list,cleanup]=vector(0x38);views.pointers.add(0x38);r(0x48).field0=null;candidates(list,0,5);for(let i=0;i<list.field4&&nil(r(0x48).field0);i++){const target=heap.readPointer(list.field0,i*4),name=heap.bytes(target,0x3696,5);if(name[0]===83&&name[1]===105&&name[2]===110&&name[3]===107&&name[4]===0)r(0x48).field0=target;}if(nil(r(0x48).field0))flag(0x11,0);const selected=r(0x48).field0,[ref,done]=tempRef(0x28,selected);links.assign(s.field4ba0,ref.fieldc);retire(done);v(0x318,point,selected);const y=point.field4,x=point.field0;other(s.field4aec,0x38,r(0x4c,8),x,y);const angle=v(0x374,actor),ownX=r(0x9c).field0,targetX=point.field0;if(ownX<targetX&&angle>0||ownX>=targetX&&angle<0)flag(0x12,1);else flag(0x10,flag(0x10)&&((ownX<targetX?(targetX-ownX):(ownX-targetX))|0)>s.field3e04*1.5);retire(cleanup);}
  function resetEvent(){
   const row=nativePetEventRow(heap.bytes(raw,0x4c,40)),argumentsRaw=heap.registerStackStorage(new Uint8Array(64)),argumentViews=createNativeHeapRecordViews(heap,argumentsRaw),frameDone=own(()=>heap.releaseStackStorage(argumentsRaw));for(let n=0;n<64;n+=4)argumentViews.pointers.add(n);
   const make=(offset,target)=>{const ref=constructNativeSpriteReference(argumentViews.record(offset,16)),done=own(()=>links.destroy(ref,0));links.assign(ref,target);return[ref,done];};
   const [second,secondDone]=make(16,empty()),[first,firstDone]=make(0,empty()),[innerSecond,innerSecondDone]=make(48,second.fieldc),[innerFirst,innerFirstDone]=make(32,first.fieldc);
   row.field4=-1;const a=constructNativeSpriteReference(row.field8),aDone=own(()=>links.destroy(a,0));links.assign(a,innerFirst.fieldc);const b=constructNativeSpriteReference(row.field18),bDone=own(()=>links.destroy(b,0));links.assign(b,innerSecond.fieldc);row.field0={address:0x5b87c8};retire(innerFirstDone);retire(innerSecondDone);row.field0=NATIVE_PET_EVENT_TABLE;retire(firstDone);retire(secondDone);retire(frameDone);
   createNativePetEventInsertion(world).copy(nativePetEventRow(heap.bytes(actor,0x3ea4,40)),row);row.field0={address:0x5b87c8};retire(bDone);retire(aDone);
  }
  function tail(){
   if(flag(0x11)&&!nil(s.field4bac)&&!low(other(s.field4bac,0x1e4))){if(!low(s.flag4b88)){v(0x84,0,5);catFall();}s.flag4b88=1;return;}
   if(s.field3ea8!==-1){const now=call('nextUnixTime',null),seconds=Math.trunc(now-s.field3ecc)|0;if(seconds<5&&s.field3ea8===14&&!nil(s.field3eb8)&&(other(s.field3eb8,0x18c,18)===100||other(s.field3eb8,0x18c,2)===37)){v(0x84,2,5);v(0x8b8,474);queueFall();if(v(0x18c,1)===0)v(0x8c0,low(s.flag4b8a)?1418:329);else v(0x8c4,1596);s.flag4b88=1;resetEvent();}}
   if(flag(0x11))return;if(!nil(s.field4bac)){if(random()%100<1)links.assign(s.field4ba0,null);if(!nil(s.field4bac))return;}
   const [list,cleanup]=vector(0x90);candidates(list,0,5);for(let i=0;i<list.field4&&nil(s.field4bac);i++){const target=heap.readPointer(list.field0,i*4);if((Number(other(target,0x1e4))&255)===1)links.assign(s.field4ba0,heap.readPointer(list.field0,i*4));}
   if(!nil(s.field4bac)){v(0x3b8);const[ref,done]=tempRef(0x28,s.field4bac);v(0x6c0,ref.fieldc);retire(done);}retire(cleanup);
  }
  function* body(){
   if(low(enter)){const goal=(yield* resolveNativeTaskResultTask(m(0xc)));if(goal.field38<100)goal.field38=100;s.flag4b88=0;s.flag4b89=0;const ledge=s.field4968;s.flag4b8a=Number(((ledge.field14-ledge.fieldc)|0)<50);s.flag4b6c=0;s.flag3ea0=1;const angle=v(0x374,actor);s.field4b90=0;s.field4b94=0;s.field4b8c=angle>0?64:-64;if(!nil(s.field4bac))links.assign(s.field4ba0,null);createNativeAlpoPhysicsArea(world).assign(s.field4bb0,s.field4968);s.field367c=s.field4bbc;s.field4bbc.field2c=(s.field4bbc.field2c+1)|0;}
   if(low(exit)){if(!nil(s.field4bac))links.assign(s.field4ba0,null);if(!nil(s.field367c))s.field367c.field2c=(s.field367c.field2c-1)|0;s.field367c=null;v(0x600);return;}
   flag(0x11,(yield* resolveNativeTaskResultTask(m(0xc))).field4===85);if(!flag(0x11))controls.setFudgerNow(0x1e0,s.field4b8c);if(low(v(0x4a0,status)))return;
   v(0x34,r(0xa4,8));r(0xa8).field0=v(0x28).fieldc;const delta=(r(0xa8).field0-s.field4968.field10-20)|0;if(!low(s.flag4b88)&&((delta<0?-delta:delta)|0)>5){v(0x328,rect,actor);const step=delta<20?(delta>0?-1:1):(-delta)|0;rect.field4=(rect.field4+step)|0;rect.fieldc=(rect.fieldc+step)|0;v(0x2c,rect);}if(low(s.flag4b88)&&(s.field3068&1))s.flag4b6c=1;
   if(s.field3068&8){const held=s.field330c;point.field0=0;point.field4=0;v(0x3a0,-1,666);if(!nil(held)&&s.field4b30===80){const distance=low(v(0x270,held))?80:50,angle=Math.imul(96+random()%33,random()%2===0?1:-1);createNativePetLocomotionCase(world).translate(point,angle,distance);other(held,0x298,rect,point.field0,point.field4);}}
   if(!(status.field0&1)){tail();return;}
   if(world.notifyNativeOnLedgeEvent!==undefined)call('notifyNativeOnLedgeEvent',35,empty(),actor,actor);else createNativeAlpoDestruction(world).notify(35,empty(),actor,actor);
   const goalId=(yield* resolveNativeTaskResultTask(m(0xc))).field4;flag(0x12,0);flag(0x13,0);flag(0x27,goalId===32);flag(0x10,0);
   if(!flag(0x27)){const current=s.field302c;flag(0x13,current===v(0x8b4,8));const action=flag(0x13)?-1:v(0x8bc,68),y=s.field4b74,x=s.field4b70,table=s.field0,angle=child(actor,table,0x374,actor),next=v(0x8bc,4),ball=v(0xe8,4);child(actor,table,0x8f8,point,ball,action,next,angle,x,y,-1);const ledge=s.field4968;flag(0x10,s.field4b8c>0?point.field0>((ledge.fieldc+50)|0):point.field0<((ledge.field14-50)|0));}
   if(flag(0x11))sink();if(low(s.flag4b88)){(yield* resolveNativeTaskResultTask(m(0x5c,3)));return;}
   if(low(s.flag4b89)&&v(0x18c,1)===0){s.flag4b88=1;v(0x8c0,1418);}
   else if(flag(0x27)){s.flag3ea0=0;if(s.field4b90===0){links.assign(s.field4b10,v(0x340,actor));if(nil(s.field4b1c)){links.assign(s.field4b10,empty());s.field4b90=3;}}
    switch(s.field4b90){case 0:v(0x3ac);controls.setAimTarget(0x4c0,-50);controls.setAimTarget(0x578,-20+random()%41);v(0x8b8,1);if(random()%100<50)s.field4b90=(s.field4b90+1)|0;break;case 1:{const action=[78,79,80][random()%3];s.field4b30=action;v(0x8b8,action);s.field4b90=(s.field4b90+1)|0;break;}case 2:v(0x6c0,s.field4b1c);v(0x8b8,1);if(random()%100<50)s.field4b90=(s.field4b90+1)|0;break;case 3:catFall();break;}v(0x4a0,status);return;
   }else if(flag(0x11)&&!low(other(s.field4bac,0x1e4))){v(0x84,0,5);catFall();v(0x4a0,status);return;}
   else if(flag(0x11)&&!flag(0x12)&&!flag(0x10)){s.flag3ea0=0;switch(s.field4b94){case 2:catFall();break;case 1:s.flag4920=1;v(0x8c0,1637);s.field4b94=(s.field4b94+1)|0;break;case 0:{s.flag4920=0;s.field4b30=!nil(call('getShlGlobals').field30)&&(low(v(0x488))||random()%100>=50)?69:70;const out=v(0x318,point,s.field4aec);s.field3cc4=out.field0;s.field3cc8=out.field4;const angle=v(0x374,actor),table=s.field0,ledge=s.field4968,y=ledge.field10,x=ledge.fieldc,ball=child(actor,table,0xe8,6);child(actor,table,0x90,0x40000039,0,2000,0x4000003a,0,angle,0x40000004,ball,x,y,0x40000063);v(0x8b8,s.field4b30);s.field4b94=(s.field4b94+1)|0;break;}}v(0x4a0,status);return;}
   else{
    const word=s.field4900,forced=word!==-1&&word!==65535;let fall=forced,randomImport;const draw=()=>{if(typeof randomImport!=='function')throw Error('Native on-ledge state requires captured nextRandom.');return randomSample(()=>randomImport.call(world))>>2;};if(forced)randomImport=world.nextRandom;else{if(v(0x18c,1)===0){const narrow=s.flag4b8a;randomImport=world.nextRandom;fall=draw()%100<(low(narrow)?5:20);}else randomImport=world.nextRandom;if(!fall&&v(0x18c,1)===1)fall=draw()%100<50;}
    if(fall){queueFall();if(v(0x18c,1)===0){v(0x8c0,low(s.flag4b8a)?1418:329);s.flag4b88=1;}else if((s.field4900===-1||s.field4900===65535)&&(()=>{const chance=v(0x410,3,50,100);return draw()%100>=chance;})())v(0x8c4,1585);else{v(0x8c4,1596);s.flag4b88=1;}}
    else if(low(s.flag4b8a)&&v(0x18c,1)===0){v(draw()%100<50?0x3b0:0x3a8);for(let i=0;i<5;i++)v(0x8c0,1413);}
    else if(flag(0x11)){if(flag(0x12))v(0x8c0,1658);else if(flag(0x10))v(0x8b8,4);}
    else if(v(0x18c,1)===0&&draw()%100<25&&flag(0x10)){if(!flag(0x13))v(0x8b8,68);v(0x8b8,4);}
    else if(v(0x18c,1)===0){v(0x8b8,421);s.flag4b89=0;}
    else{const chance=v(0x410,3,0,100),table=s.field0,choice=1453+Number(draw()%100>=chance);child(actor,table,0x8c4,choice);s.flag4b89=0;}
   }
   if(!low(v(0x4a0,status)))tail();
  }
  try{yield* body();heap.releaseStackStorage(raw);}catch(error){if(Number.isInteger(error?.nativeCode)){for(let i=active.length-1;i>=0;i--)active[i]();heap.releaseStackStorage(raw);}throw error;}
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,invoke:child};
}
