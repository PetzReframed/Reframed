import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeReferenceLink,constructNativeSpriteReference,NATIVE_REFERENCE_LINK_BASE_VTABLE,registerNativeModuleReleasingReferenceTable} from './native-reference-link.js';
import {nativeSledBehaviorKind} from './native-sled-behavior-registration.js';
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
import {createNativeSled} from './native-sled.js';
import {createNativeAdjectivePredicate} from './native-adjective-predicate.js';
import {createNativePersonalityGoalScoring} from './native-personality-goal-scoring.js';
import {createNativePersonalityTraitScoring} from './native-personality-trait-scoring.js';
import {createNativePetStartupWorldReferences} from './native-pet-startup-world-references.js';
import {createNativePetSocialObjects} from './native-pet-social-objects.js';
import {nativeRoundedPointDistance} from './native-sprite-kinematics.js';
import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
const referenceTables=new WeakMap();

// Sled.toy: GoalRideOnSled1d60/2630, PlanRunAndSlide2750/29a0,
// StateJumpOnAndRideSled2a60. These are distinct from Snow Scene's behaviors.
export function createNativeSledBehavior(world){
 const nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0,links=createNativeReferenceLink(world);
 function captured(fn,name,...args){if(typeof fn!=='function')throw Error(`Native Sled behavior requires ${name}.`);const r=fn.call(world,...args);if(r?.then)throw Error(`Native Sled behavior requires synchronous ${name}.`);return r;}
 const call=(name,...args)=>captured(world[name],name,...args),known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address);
 const pet=a=>known(a?.execution?.field0)?a:call('castNativeGoalCandidateOwnerToPet',a,0,0x100076c0,0x100076e0,1);
 const check=(d,k)=>{if(nativeSledBehaviorKind(d.field0)!==k)throw Error(`Native Sled behavior requires canonical ${k}.`);};
 const empty=()=>world.getEmptySprite===undefined?world.global66acf8:call('getEmptySprite');
 const random=(fn=world.nextRandom)=>{const n=captured(fn,'rand');if(!Number.isInteger(n)||n<0||n>32767)throw Error('Native Sled behavior requires CRT rand.');return n>>2;};
 function allocate(n){const p=call('allocateNativePetConstruction',Math.max(n,1));if(nil(p)){const e=call('getRawMemoryErrorState');e.parameter=String(n);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Sled behavior allocation failed.'),{nativeCode:e.code});}nativeRuntimeMemoryFor(p).bytes(p).fill(0);return p;}
 function automatic(a,n){const h=nativeRuntimeMemoryFor(a),b=call('getNativeSledBehaviorStackBytes',n);if(!(b instanceof Uint8Array)||b.length!==n)throw Error('Native Sled behavior requires exact automatic bytes.');const raw=h.registerStackStorage(b);return{h,raw,views:createNativeHeapRecordViews(h,raw)};}
 function invoke(a,t,s,...args){if(world.invokeNativeSledBehaviorVirtual!==undefined)return call('invokeNativeSledBehaviorVirtual',a,t,s,...args);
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
 function* manager(a,s,...args){const m=a.execution.field3d50,t=m.field0;if(world.invokeNativeSledBehaviorManagerVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeSledBehaviorManagerVirtual',a,m,t,s,...args));if(s===0x68&&t?.address===0x5bf1ec)return yield* createNativeGoalManagerPlanControl(world).jumpTask(m,...args);return yield* createNativePlanCatMoment(world).managerVirtualTask(a,m,t,s,...args);}
 function filter(d,owner,context,_event,priority,first,second){check(d,'goal');const module=d.field0.module,{h,raw,views}=automatic(owner,156),predicateAPI=createNativeAdjectivePredicate(world);let predicate=null,vector=null,data=null;const references=[],referenceViews=new Map();
  const queryWorld=new Proxy(world,{get(target,name){if(name==='invokeNativeSceneCandidatePredicate')return(p,t,slot,...args)=>createNativeAdjectivePredicate(queryWorld).invoke(p,t,slot,...args);if(name==='invokeNativeAdjectivePredicateActorVirtual')return(a,t,slot,...args)=>createNativePetSocialObjects(world).actorVirtual(a,t,slot,...args);const value=Reflect.get(target,name,target);return typeof value==='function'?value.bind(world):value;}});
  function retireReference(r){references.splice(references.lastIndexOf(r),1);r.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;if(r.field4!==r)links.detach(r);}
  function reference(offset,target){const rv=createNativeHeapRecordViews(h,raw);for(const n of[0,4,8,12])rv.pointers.add(offset+n);if(!referenceViews.has(offset))referenceViews.set(offset,rv.record(offset,16));const r=constructNativeSpriteReference(referenceViews.get(offset));if(!referenceTables.has(module))referenceTables.set(module,registerNativeModuleReleasingReferenceTable(Object.freeze({module,rva:0x5894})));r.field0=referenceTables.get(module);references.push(r);links.assign(r,target);return r;}
  function retireValue(){const r=data;data=null;r.field0=0x5b6888;}
  function cleanup(){if(data)retireValue();while(references.length)retireReference(references.at(-1));if(vector){const r=vector,p=r.field0;vector=null;if(!nil(p))call('freeNativePetConstruction',p);r.field0=null;}if(predicate){const p=predicate;predicate=null;predicateAPI.destroy(p);}}
  function finish(n){cleanup();h.releaseStackStorage(raw);return n;}
  function value(ctor){for(let n=0;n<32;n+=4)views.pointers.delete(124+n);const r=createNativeHeapRecordViews(h,raw).record(124,32);const result=captured(ctor,'DataValue constructor',r,100,100);data=r;return result;}
  const constructValue=(r,base,maximum)=>{Object.assign(r,{field4:base,field8:maximum,fieldc:100,flag10:1,flag11:0,flag12:0,field14:0,field18:60,field1c:0,field0:0x5b68a0});return r;};
  try{views.record(28,4).field0=0;const a=pet(owner),childAllowed=d.flag1b,infant=d.flag1a,attached=d.flag19,frameBytes=h.bytes(raw),frameData=new DataView(frameBytes.buffer,frameBytes.byteOffset,frameBytes.length);frameData.setFloat64(116,1,true);frameBytes[27]=childAllowed;frameBytes[3]=infant;
   if((a.execution.field4900&65535)!==65535&&!low(attached)||low(v(a,0x47c))&&!frameBytes[3]||low(v(a,0x480))&&!frameBytes[27]||context!==0)return finish(0);
   if(nil(call('getShlGlobals').field30)||!low(v(a,0x7e8)))return finish(0);
   if(!nil(first.fieldc)){if(v(first.fieldc,0x18c,0)===4||v(first.fieldc,0x18c,0)===5)return finish(0);}
   const target=first.fieldc;if(nil(target)||target===empty()||!low(v(target,0x20)))return finish(0);
   if(nil(first.fieldc)||v(first.fieldc,0x18c,2)!==48||low(v(a,0x358,first.fieldc)))return finish(0);
   predicate=predicateAPI.construct(h.bytes(raw,48,52),0);views.pointers.add(36);const output=views.record(36,12);Object.assign(output,{field0:null,field4:0,field8:0});output.field0=allocate(0);vector=output;
   const zero=views.record(4,4),number=views.record(32,4);zero.field0=0;number.field0=4;h.bytes(raw,3,1)[0]=0;
   // The first append returns a slot then stores constant zero; the next two
   // dereference their automatic arguments only after vector growth callbacks.
   predicateAPI.append(predicate,0,()=>zero.field0,()=>number.field0);
   const scene=world.global66a810.field4.fieldc,count=world.queryNativeSledBehaviorScene===undefined?createNativeSled(queryWorld).query(scene,output,predicate,0):call('queryNativeSledBehaviorScene',scene,output,predicate,0);number.field0=count;zero.field0=0;
   while(zero.field0<number.field0){const index=zero.field0,backing=output.field0,slot=h.bytes(backing,index*4,4),candidate=h.readPointer(slot,0);let name='';for(const c of h.bytes(candidate,0x3696)){if(!c)break;name+=String.fromCharCode(c);}if(name==='Snow'){const point=v(first.fieldc,0x34,views.record(100,8)),bounds=v(h.readPointer(slot,0),0x28);if(point.field0>=bounds.field0&&point.field0<bounds.field8&&point.field4>=bounds.field4&&point.field4<bounds.fieldc)h.bytes(raw,3,1)[0]=1;}zero.field0=(zero.field0+1)|0;}
   if(!h.bytes(raw,3,1)[0]||v(first.fieldc,0x27c)>0||!low(v(a,0x7f0,first.fieldc))||low(v(a,0x7f4,first.fieldc)))return finish(0);
   const vacant=reference(8,empty()),ctor=world.constructNativeSledBehaviorDataValue??constructValue,firstTarget=first.fieldc;let affinity=0;
   if(firstTarget!==vacant.fieldc){const ref=reference(100,firstTarget),valueResult=value(ctor),personality=v(a,0x2ec);affinity=world.evaluateNativeSocialGoalRelationship530b00===undefined?createNativePersonalityGoalScoring(world).relationship(personality,valueResult,ref):call('evaluateNativeSocialGoalRelationship530b00',personality,valueResult,ref);retireValue();retireReference(ref);}zero.field0=affinity;retireReference(vacant);
   let cursorTarget=false;if(!nil(second.fieldc)){const emptyTarget=empty();if(second.fieldc!==emptyTarget){const cursor=world.getNativeCursorSprite4ba5a0===undefined?createNativePetStartupWorldReferences(world).cursor():call('getNativeCursorSprite4ba5a0');if(second.fieldc!==cursor)return finish(0);cursorTarget=true;}}
   const ref=reference(8,empty());links.assign(second,ref.fieldc);retireReference(ref);if(cursorTarget)frameData.setFloat64(116,.5,true);priority.field0=98;
   const firstValue=value(ctor),personality=v(a,0x2ec),compare=world.evaluateNativeSocialGoalTrait530a80??((p,r,i)=>createNativePersonalityTraitScoring(world).trait(p,r,i)),score5=captured(compare,'MatchAttitude',personality,firstValue,5);retireValue();const secondValue=value(ctor),score0=captured(compare,'MatchAttitude',v(a,0x2ec),secondValue,0);retireValue();return finish(Math.trunc(((Math.trunc(zero.field0/3)+Math.trunc(((score5+score0)|0)/2))|0)*frameData.getFloat64(116,true))|0);
  }catch(e){if(Number.isInteger(e?.nativeCode)){cleanup();h.releaseStackStorage(raw);}throw e;}
 }
 function* executeGoalTask(d,owner,token){check(d,'goal');const a=pet(owner),state=token.field34|0;
  if(state===0){if(v(token.field14,0x18c,2)!==48)token.field34=5;else token.field44=token.field134<=1?token.field14.execution.field3c68:96;}
  else if(state===3)token.field34=5;
  else if(state===4){if(token.field134!==0||!nil(v(a,0x33c,token.field14))){token.field34=5;return;}if(random()%100<50)token.field134=(token.field134+1)|0;const current=yield* manager(a,12);current.field34=0;yield* manager(a,0x14);}
 }
 function* invokePlanActionTask(d,a,target){check(d,'plan');yield* task(a,a.execution.field0,0x84,1,5);links.assign(a.execution.field4b10,target);yield* resolveNativeTaskResultTask(world.newNativeSledState===undefined?createNativePetState(a,world).newStateTask(target.execution.field3c6c):call('newNativeSledState',a,target.execution.field3c6c));}
 function* executePlanTask(d,owner,plan){check(d,'plan');const{h,raw,views}=automatic(owner,12);try{const a=pet(owner),s=a.execution,state=plan.field34,id=plan.field4;if(state===0){plan.field34=1;plan.field58=0;}
   const phase=plan.field38|0;
   if(phase===0){v(a,0x740);const half=Math.trunc(s.field3e04/2)|0;s.field3d68=64;s.field3d5c=half;const target=plan.field14,t=s.field0;yield* task(a,t,0x6b8,target);}
   else if(phase===4){plan.field4c=0;const point=v(plan.field14,0x34,views.record(4,8)),x=point.field0,y=point.field4;s.field3cc4=x;s.field3cc8=y;links.assign(s.field4ba0,plan.field14);const target=plan.field14,t=d.field0;if(world.invokeNativeSledPlanVirtual!==undefined)yield* resolveNativeTaskResultTask(call('invokeNativeSledPlanVirtual',d,t,12,a,target));else{if(nativeSledBehaviorKind(t)!=='plan')throw Error('Native Sled requires captured plan action.');yield* invokePlanActionTask(d,a,target);}}
   else if(phase===7){plan.field58=(plan.field58+1)|0;if(plan.field58>=2&&random()%100<50)yield* manager(a,0x58);else yield* manager(a,0x68,plan,0);h.releaseStackStorage(raw);return;}
   else if(phase===8){const current=yield* manager(a,12),target=current.field14,t=s.field0,other=empty();yield* task(a,t,0x8a8,target,other,1,0);yield* manager(a,0x54);h.releaseStackStorage(raw);return;}
   if(id===plan.field4){if(plan.field38%4===1&&(low(v(a,0x358,plan.field14))||!nil(v(a,0x33c,plan.field14)))){yield* task(a,s.field0,0x84,2,5);yield* manager(a,0x58);h.releaseStackStorage(raw);return;}const remainder=plan.field38%4;if(remainder===2){plan.field34=5;yield* manager(a,0x50,plan);}else if(remainder===3)yield* manager(a,0x58);}h.releaseStackStorage(raw);
  }catch(e){if(Number.isInteger(e?.nativeCode))h.releaseStackStorage(raw);throw e;}
 }
 function* executeStateTask(d,owner,enter,exit){check(d,'state');const{h,raw,views}=automatic(owner,52),arg=h.registerStackStorage(new Uint8Array(12)),status=createNativeHeapRecordViews(h,arg).record(0,4),finish=()=>{h.releaseStackStorage(arg);h.releaseStackStorage(raw);};
  // The original GetScriptStatus output aliases the incoming owner DWORD,
  // followed by the two untouched enter/exit arguments, above the local frame.
  h.writePointer(arg,0,owner);const argumentBytes=h.bytes(arg),argumentData=new DataView(argumentBytes.buffer,argumentBytes.byteOffset,12);argumentData.setInt32(4,Number(enter)|0,true);argumentData.setInt32(8,Number(exit)|0,true);
  try{const a=pet(owner),s=a.execution;if(low(enter)){s.flag4b6c=0;s.flag4b88=0;s.field4b68=0;s.field4b8c=0;s.flag214=0;createNativeFudgerControls(a,world).setDriftTarget(0x1e0,s.field4b8c);const target=s.field4b1c;links.assign(s.field3b7c,target);const y=s.field3cc8,x=s.field3cc4;s.field3b8c=nil(target)?-1:3;const t=s.field0,ball=runNativeSynchronousTask(task(a,t,0xe8,20));yield* task(a,t,0x90,0x40000004,ball,x,y,0x40000063);v(a,0x8b8,83);}
   if(low(exit)){links.assign(s.field3b7c,null);s.field3b8c=-1;createNativeFudgerControls(a,world).setDriftTarget(0x1e0,0);s.flag214=1;finish();return;}
   const rng=world.nextRandom,draw=()=>random(rng);if(draw()%100<10)v(a,0x81c,0);if(low(v(a,0x4a0,status))){finish();return;}
   const cue=n=>world.isNativeSledCued===undefined?low(s.field3068&(1<<n)):low(call('isNativeSledCued',a,n));
   if(cue(0)){v(a,0x318,views.record(0,8),s.field4b1c);const p=views.record(0,8);if(nativeRoundedPointDistance({x:s.field3cc4,y:s.field3cc8},{x:p.field0,y:p.field4})>25){yield* manager(a,0x5c,4);finish();return;}
    const angle=v(a,0x374,a),target=s.field4b1c,fast=target.execution.flag3c9c?angle>0&&angle<64:angle<0&&angle>-64;for(const slot of[0x174,0x218,0x164])v(target,slot,0);const speed=draw()%10+(fast?20:10),bytes=h.bytes(target),data=new DataView(bytes.buffer,bytes.byteOffset,bytes.length);data.setFloat64(0x3bd0,speed,true);data.setFloat64(0x3bd8,createNativeSled(world).pickAngle(target),true);const sound=speed>33?draw()%2+3:draw()%3,t=target.execution.field0;yield* task(target,t,0x2a4,views.record(32,20),sound,0,100,0,0);const root=s.field0;s.flag4b6c=1;yield* task(a,root,0x3b0);
   }
   if(cue(3))s.flag4b6c=0;
   if(s.flag4b6c){v(a,0x34,views.record(16,8));v(a,0x318,views.record(0,8),s.field4b1c);const root=s.field0,ball=runNativeSynchronousTask(task(a,root,0xe8,20));yield* task(a,root,0xf8,views.record(8,8),ball);const relative=views.record(0,8),at=views.record(8,8),old=views.record(16,8),x=(relative.field0-at.field0+old.field0)|0,y=(relative.field4-at.field4+old.field4-10)|0;v(a,0x38,views.record(24,8),x,y);}
   if(!(status.field0&1)){finish();return;}if(s.flag4b88){yield* manager(a,0x5c,3);finish();return;}s.field4b68=(s.field4b68+1)|0;
   if(s.field4b68>3){const speed=v(s.field4b1c,0x27c);if(Number.isNaN(speed)||speed<5){if(v(a,0x414,a,5)<=50||draw()%100>=75){yield* manager(a,0x5c,3);finish();return;}const root=s.field0;s.flag4b88=1;yield* task(a,root,0x8b8,85);}}
   if(draw()%100<10)v(a,0x3a8);else if(draw()%100<10)v(a,0x3b0);if(!s.flag4b88)v(a,0x8b8,84);
   if(draw()%100<10)s.field4b8c=Math.min((s.field4b8c+1)|0,5);else if(draw()%100<10)s.field4b8c=Math.max((s.field4b8c-1)|0,-5);createNativeFudgerControls(a,world).setDriftTarget(0x1e0,s.field4b8c);v(a,0x4a0,status);finish();
  }catch(e){if(Number.isInteger(e?.nativeCode))finish();throw e;}
 }
 return{filter,executeGoalTask,executeGoal:(...a)=>runNativeSynchronousTask(executeGoalTask(...a)),executePlanTask,executePlan:(...a)=>runNativeSynchronousTask(executePlanTask(...a)),invokePlanActionTask,executeStateTask,executeState:(...a)=>runNativeSynchronousTask(executeStateTask(...a))};
}
