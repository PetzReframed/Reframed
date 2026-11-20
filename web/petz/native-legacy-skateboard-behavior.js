import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeReferenceLink,constructNativeSpriteReference,NATIVE_REFERENCE_LINK_BASE_VTABLE,registerNativeModuleReleasingReferenceTable} from './native-reference-link.js';
import {nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {nativeSkateboardBehaviorKind} from './native-legacy-skateboard-registration.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativeGoalGiftFilter} from './native-goal-gift-filter.js';
import {createNativePlanPickUpSprite} from './native-plan-pick-up-sprite.js';
import {createNativePlanCatMoment} from './native-plan-cat-moment.js';
import {createNativeGoalManagerPlanControl} from './native-goal-manager-plan-control.js';
import {createNativePetStateLocomotion} from './native-pet-state-locomotion.js';
import {createNativePetStateVirtuals} from './native-pet-state-virtuals.js';
import {createNativePetRelativePoint} from './native-pet-relative-point.js';
import {createNativeFramePointVirtuals} from './native-frame-point-virtuals.js';
import {createNativePetLookRandom} from './native-pet-look-random.js';
import {createNativeFudgerControls} from './native-fudger-controls.js';
import {createNativePetState} from './native-pet-state.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
import {createNativePersonalityGoalScoring} from './native-personality-goal-scoring.js';
import {createNativePersonalityTraitScoring} from './native-personality-trait-scoring.js';
import {createNativePetStartupWorldReferences} from './native-pet-startup-world-references.js';
import {nativeRoundedPointDistance} from './native-sprite-kinematics.js';
import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
const referenceTables=new WeakMap();

// Original P4 Skateboard: GoalRideOnSkateboard2080/2600, PlanRideOnSkateboard
// 26e0/2940 and StateJumpOnAndRideSkateboard29c0. The goal and plan bodies are
// the Dogbed bodies with adjective78 (test_native_legacy_skateboard.py); the
// state adds the board's ride kick and leaves its recovery to the board.
export function createNativeLegacySkateboardBehavior(world){
 const nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0,links=createNativeReferenceLink(world);
 function captured(fn,name,...args){if(typeof fn!=='function')throw Error(`Native legacy Skateboard behavior requires ${name}.`);const r=fn.call(world,...args);if(r?.then)throw Error(`Native legacy Skateboard behavior requires synchronous ${name}.`);return r;}
 const call=(name,...args)=>captured(world[name],name,...args),known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address);
 const pet=a=>known(a?.execution?.field0)?a:call('castNativeGoalCandidateOwnerToPet',a,0,0x100067f0,0x10006810,1);
 const check=(d,k)=>{if(nativeSkateboardBehaviorKind(d.field0)!==k)throw Error(`Native legacy Skateboard behavior requires canonical ${k}.`);};
 const empty=()=>world.getEmptySprite===undefined?world.global66acf8:call('getEmptySprite');
 const random=(fn=world.nextRandom)=>{const n=captured(fn,'rand');if(!Number.isInteger(n)||n<0||n>32767)throw Error('Native legacy Skateboard behavior requires CRT rand.');return n>>2;};
 const data=a=>{const b=nativeRuntimeMemoryFor(a).bytes(a);return new DataView(b.buffer,b.byteOffset,b.length);};
 function automatic(a,n){const h=nativeRuntimeMemoryFor(a),b=call('getNativeLegacySkateboardBehaviorStackBytes',n);if(!(b instanceof Uint8Array)||b.length!==n)throw Error('Native legacy Skateboard behavior requires exact automatic bytes.');const raw=h.registerStackStorage(b);return{h,raw,views:createNativeHeapRecordViews(h,raw)};}
 function invoke(a,t,s,...args){if(world.invokeNativeLegacySkateboardBehaviorVirtual!==undefined)return call('invokeNativeLegacySkateboardBehaviorVirtual',a,t,s,...args);
  if(nativeFamilyRoomToyKind(t)==='skateboard')return createNativeToyUpdateVirtuals(world)(a,t,s,...args);
  if([0x28,0x34].includes(s)){const r=createNativeFramePointVirtuals(world).invoke(a,t,s,...args);if(s===0x28)return{get field0(){return r.field0??r.left;},get field4(){return r.field4??r.top;},get field8(){return r.field8??r.right;},get fieldc(){return r.fieldc??r.bottom;}};args[0].field0=r.field0??r.x;args[0].field4=r.field4??r.y;return args[0];}
  if(s===0x318)return createNativePetRelativePoint(world).relativePoint(a,...args);
  if(s===0x3a8)return createNativePetLookRandom(world).execute(a);
  if([0x4a0,0x3b0,0xe8].includes(s))return createNativePetStateVirtuals(world).invoke(a,t,s,...args);
  if([0x27c,0x374,0x414,0xf8,0x90,0x81c,0x8b8].includes(s))return createNativePetStateLocomotion(world).invoke(a,t,s,...args);
  if([0x174,0x218,0x164,0x2a4].includes(s))return createNativeToyUpdateVirtuals(world)(a,t,s,...args);
  if([0x84,0x740,0x6b8,0x33c,0x358,0x8a8,0x38].includes(s))return createNativePlanPickUpSprite(world).ownerVirtualTask(a,t,s,...args);
  return createNativeGoalGiftFilter(world).child(a,t,s,...args);
 }
 const task=(a,t,s,...args)=>resolveNativeTaskResultTask(invoke(a,t,s,...args)),v=(a,s,...args)=>runNativeSynchronousTask(task(a,a.execution.field0,s,...args));
 function* manager(a,s,...args){const m=a.execution.field3d50,t=m.field0;if(world.invokeNativeLegacySkateboardBehaviorManagerVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeLegacySkateboardBehaviorManagerVirtual',a,m,t,s,...args));if(s===0x68&&t?.address===0x5bf1ec)return yield* createNativeGoalManagerPlanControl(world).jumpTask(m,...args);return yield* createNativePlanCatMoment(world).managerVirtualTask(a,m,t,s,...args);}
 // 2080 equals Dogbed1c40 except the board adjective (78, not 83).
 function filter(d,owner,context,_event,priority,first,second){check(d,'goal');const module=d.field0.module,{h,raw,views}=automatic(owner,108),argument=h.registerStackStorage(new Uint8Array(4)),arg=createNativeHeapRecordViews(h,argument).record(0,4),references=[],referenceViews=new Map();h.writePointer(argument,0,owner);let value_=null;
  function retireReference(r,inline=false){references.splice(references.lastIndexOf(r),1);const next=r.field4;if(inline){if(next!==r){next.field8=r.field8;r.field8.field4=r.field4;}}else{r.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;if(next!==r)links.detach(r);}}
  function reference(offset,target){const rv=createNativeHeapRecordViews(h,raw);for(const n of[0,4,8,12])rv.pointers.add(offset+n);if(!referenceViews.has(offset))referenceViews.set(offset,rv.record(offset,16));const r=constructNativeSpriteReference(referenceViews.get(offset));if(!referenceTables.has(module))referenceTables.set(module,registerNativeModuleReleasingReferenceTable(Object.freeze({module,rva:0x4884})));r.field0=referenceTables.get(module);references.push(r);links.assign(r,target);return r;}
  const destroyValue=r=>{r.field0=0x5b6888;};
  function retireValue(fn=world.destroyNativeLegacySkateboardDataValue??destroyValue){const r=value_;value_=null;captured(fn,'DataValue destructor',r);}
  function cleanup(){if(value_)retireValue();while(references.length)retireReference(references.at(-1));}
  function finish(n){cleanup();h.releaseStackStorage(argument);h.releaseStackStorage(raw);return n;}
  const constructValue=(r,base,maximum)=>{Object.assign(r,{field4:base,field8:maximum,fieldc:100,flag10:1,flag11:0,flag12:0,field14:0,field18:60,field1c:0,field0:0x5b68a0});return r;};
  function value(offset){const r=views.record(offset,32),result=captured(world.constructNativeLegacySkateboardDataValue??constructValue,'DataValue constructor',r,100,100);value_=r;return result;}
  try{views.record(0,4).field0=0;const a=pet(owner),childAllowed=d.flag1b,infant=d.flag1a,attached=d.flag19,bytes=h.bytes(raw),dv=new DataView(bytes.buffer,bytes.byteOffset,bytes.length);dv.setFloat64(4,1,true);h.bytes(argument)[0]=childAllowed;
   if((a.execution.field4900&65535)!==65535&&!low(attached)||low(v(a,0x47c))&&!low(infant)||low(v(a,0x480))&&!h.bytes(argument)[0]||context!==0)return finish(0);
   if(nil(call('getShlGlobals').field30)||!low(v(a,0x7e8)))return finish(0);
   if(!nil(first.fieldc)&&(v(first.fieldc,0x18c,0)===4||v(first.fieldc,0x18c,0)===5))return finish(0);
   const target=first.fieldc;if(nil(target)||target===empty()||!low(v(target,0x20)))return finish(0);
   if(nil(first.fieldc)||v(first.fieldc,0x18c,2)!==78||low(v(a,0x358,first.fieldc)))return finish(0);
   if(v(first.fieldc,0x27c)>0||!low(v(a,0x7f0,first.fieldc))||low(v(a,0x7f4,first.fieldc)))return finish(0);
   const vacant=reference(28,empty()),candidate=first.fieldc;
   if(candidate!==vacant.fieldc){const ref=reference(12,candidate);views.record(0,4).field0=1;const result=value(44);views.record(0,4).field0=3;const personality=v(a,0x2ec);arg.field0=world.evaluateNativeSocialGoalRelationship530b00===undefined?createNativePersonalityGoalScoring(world).relationship(personality,result,ref):call('evaluateNativeSocialGoalRelationship530b00',personality,result,ref);views.record(0,4).field0=1;retireValue();retireReference(ref);}else arg.field0=0;retireReference(vacant);
   const secondTarget=second.fieldc,emptyTarget=empty();let cursorTarget=false;
   if(!nil(secondTarget)&&secondTarget!==emptyTarget){const cursor=world.getNativeCursorSprite4ba5a0===undefined?createNativePetStartupWorldReferences(world).cursor():call('getNativeCursorSprite4ba5a0');if(secondTarget!==cursor)return finish(0);cursorTarget=true;}
   const ref=reference(12,emptyTarget);links.assign(second,ref.fieldc);retireReference(ref,true);if(cursorTarget)dv.setFloat64(4,.5,true);priority.field0=98;
   const firstValue=value(44),personality=v(a,0x2ec),compare=world.evaluateNativeSocialGoalTrait530a80??((p,r,i)=>createNativePersonalityTraitScoring(world).trait(p,r,i)),score5=captured(compare,'MatchAttitude',personality,firstValue,5),destroy=world.destroyNativeLegacySkateboardDataValue??destroyValue;retireValue(destroy);
   const nextValue=value(76),score0=captured(compare,'MatchAttitude',v(a,0x2ec),nextValue,0);retireValue(destroy);return finish(Math.trunc(((Math.trunc(arg.field0/3)+Math.trunc(((score5+score0)|0)/2))|0)*dv.getFloat64(4,true))|0);
  }catch(e){if(Number.isInteger(e?.nativeCode)){cleanup();h.releaseStackStorage(argument);h.releaseStackStorage(raw);}throw e;}
 }
 function* executeGoalTask(d,owner,token){check(d,'goal');const a=pet(owner),state=token.field34|0;
  if(state===0){if(v(token.field14,0x18c,2)!==78)token.field34=5;else token.field44=token.field134<=1?token.field14.execution.field3c68:96; /* P4 SwatSprite97 -> named P5 SwatSprite96. */}
  else if(state===3)token.field34=5;
  else if(state===4){if(token.field134!==0||!nil(v(a,0x33c,token.field14))){token.field34=5;return;}if(random()%100<50)token.field134=(token.field134+1)|0;const current=yield* manager(a,12);current.field34=0;yield* manager(a,0x14);}
 }
 function* invokePlanActionTask(d,a,target){check(d,'plan');yield* task(a,a.execution.field0,0x84,1,5);links.assign(a.execution.field4b10,target);yield* resolveNativeTaskResultTask(world.newNativeLegacySkateboardState===undefined?createNativePetState(a,world).newStateTask(target.execution.field3c6c):call('newNativeLegacySkateboardState',a,target.execution.field3c6c));}
 function* executePlanTask(d,owner,plan){check(d,'plan');const{h,raw,views}=automatic(owner,12);h.writePointer(raw,0,d);try{const a=pet(owner),s=a.execution,state=plan.field34,id=plan.field4;if(state===0){plan.field34=1;plan.field58=0;}
   const phase=plan.field38|0;
   if(phase===0){v(a,0x740);const half=Math.trunc(s.field3e04/2)|0;s.field3d68=64;s.field3d5c=half;const target=plan.field14,t=s.field0;yield* task(a,t,0x6b8,target);}
   else if(phase===4){plan.field4c=0;const point=v(plan.field14,0x34,views.record(4,8)),x=point.field0,y=point.field4;s.field3cc4=x;s.field3cc8=y;links.assign(s.field4ba0,plan.field14);const target=plan.field14,t=d.field0;if(world.invokeNativeLegacySkateboardPlanVirtual!==undefined)yield* resolveNativeTaskResultTask(call('invokeNativeLegacySkateboardPlanVirtual',d,t,12,a,target));else{if(nativeSkateboardBehaviorKind(t)!=='plan')throw Error('Native legacy Skateboard requires captured plan action.');yield* invokePlanActionTask(d,a,target);}}
   else if(phase===7){plan.field58=(plan.field58+1)|0;if(plan.field58>=2&&random()%100<25)yield* manager(a,0x58);else yield* manager(a,0x68,plan,0);h.releaseStackStorage(raw);return;}
   else if(phase===8){const current=yield* manager(a,12),t=s.field0,other=empty(),target=current.field14;yield* task(a,t,0x8a8,target,other,1,0);yield* manager(a,0x54);h.releaseStackStorage(raw);return;}
   if(id===plan.field4){if(plan.field38%4===1&&(low(v(a,0x358,plan.field14))||!nil(v(a,0x33c,plan.field14)))){yield* task(a,s.field0,0x84,2,5);yield* manager(a,0x58);h.releaseStackStorage(raw);return;}const remainder=plan.field38%4;if(remainder===2){plan.field34=5;yield* manager(a,0x50,plan);}else if(remainder===3)yield* manager(a,0x58);}h.releaseStackStorage(raw);
  }catch(e){if(Number.isInteger(e?.nativeCode))h.releaseStackStorage(raw);throw e;}
 }
 // 29c0 owns36B: relative point0, saved point0/temporary point8, sound16.
 // IsCued is read through the import on each call; rand is captured once and
 // recaptured only after the riding offset update.
 function* executeStateTask(d,owner,enter,exit){check(d,'state');const{h,raw,views}=automatic(owner,36),arg=h.registerStackStorage(new Uint8Array(12)),status=createNativeHeapRecordViews(h,arg).record(0,4),finish=()=>{h.releaseStackStorage(arg);h.releaseStackStorage(raw);};
  h.writePointer(arg,0,owner);const argumentBytes=h.bytes(arg),argumentData=new DataView(argumentBytes.buffer,argumentBytes.byteOffset,12);argumentData.setInt32(4,Number(enter)|0,true);argumentData.setInt32(8,Number(exit)|0,true);
  try{const a=pet(owner),s=a.execution;if(low(enter)){s.flag4b6c=0;s.flag4b88=0;s.field4b68=0;s.field4b8c=0;s.flag214=0;createNativeFudgerControls(a,world).setDriftTarget(0x1e0,s.field4b8c);const target=s.field4b1c;links.assign(s.field3b7c,target);const y=s.field3cc8,x=s.field3cc4;s.field3b8c=nil(target)?-1:3;const t=s.field0,ball=runNativeSynchronousTask(task(a,t,0xe8,20));yield* task(a,t,0x90,0x40000004,ball,x,y,0x40000063);v(a,0x8b8,83);}
   if(low(exit)){links.assign(s.field3b7c,null);s.field3b8c=-1;createNativeFudgerControls(a,world).setDriftTarget(0x1e0,0);s.flag214=1;finish();return;}
   let rng=world.nextRandom;const draw=()=>random(rng);if(draw()%100<10)v(a,0x81c,0);if(low(v(a,0x4a0,status))){finish();return;}
   const cue=n=>world.isNativeLegacySkateboardCued===undefined?low(s.field3068&(1<<n)):low(call('isNativeLegacySkateboardCued',a,n));
   if(cue(0)){const p=v(a,0x318,views.record(0,8),s.field4b1c),px=p.field0,py=p.field4;if(nativeRoundedPointDistance({x:s.field3cc4,y:s.field3cc8},{x:px,y:py})>25){yield* manager(a,0x5c,4);finish();return;}
    const heading=v(a,0x374,a),target=s.field4b1c,fast=target.execution.flag3c8c?heading>0&&heading<64:heading<0&&heading>-64;for(const slot of[0x174,0x218,0x164])v(target,slot,0);
    const speed=draw()%10+(fast?20:10);data(target).setFloat64(0x3bd0,speed,true);data(target).setFloat64(0x3bd8,Math.PI*(target.execution.flag3c8c?0.95:0.05),true);const t=target.execution.field0;yield* task(target,t,0x2a4,views.record(16,20),10,0,100,0,0);
    const root=s.field0;s.flag4b6c=1;yield* task(a,root,0x3b0);
   }
   if(cue(3))s.flag4b6c=0;
   if(s.flag4b6c){const point=v(a,0x34,views.record(8,8)),old=views.record(0,8);old.field0=point.field0;old.field4=point.field4;const relative=v(a,0x318,views.record(8,8),s.field4b1c),rx=relative.field0,root=s.field0,ry=relative.field4,ball=runNativeSynchronousTask(task(a,root,0xe8,20)),at=yield* task(a,root,0xf8,views.record(8,8),ball),x=(rx-at.field0+old.field0)|0,y=(ry-at.field4+old.field4-10)|0;v(a,0x38,views.record(8,8),x,y);rng=world.nextRandom;}
   if(!(status.field0&1)){finish();return;}if(s.flag4b88){yield* manager(a,0x5c,3);finish();return;}s.field4b68=(s.field4b68+1)|0;
   if(s.field4b68>3){const speed=v(s.field4b1c,0x27c);if(Number.isNaN(speed)||speed<5){if(v(a,0x414,a,5)<=50||draw()%100>=75){yield* manager(a,0x5c,3);finish();return;}const root=s.field0;s.flag4b88=1;yield* task(a,root,0x8b8,85);}}
   if(draw()%100<10)v(a,0x3a8);else if(draw()%100<10)v(a,0x3b0);if(!s.flag4b88)v(a,0x8b8,84);
   if(draw()%100<10)s.field4b8c=Math.min((s.field4b8c+1)|0,5);else if(draw()%100<10)s.field4b8c=Math.max((s.field4b8c-1)|0,-5);createNativeFudgerControls(a,world).setDriftTarget(0x1e0,s.field4b8c);v(a,0x4a0,status);finish();
  }catch(e){if(Number.isInteger(e?.nativeCode))finish();throw e;}
 }
 return{invoke,filter,executeGoalTask,executeGoal:(...a)=>runNativeSynchronousTask(executeGoalTask(...a)),executePlanTask,executePlan:(...a)=>runNativeSynchronousTask(executePlanTask(...a)),invokePlanActionTask,executeStateTask,executeState:(...a)=>runNativeSynchronousTask(executeStateTask(...a))};
}
