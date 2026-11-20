import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {nativeSnowSceneTables} from './native-snow-scene-construction.js';
import {nativeSnowSceneBehaviorTables,isNativeSnowSceneBehaviorTable} from './native-snow-scene-behavior-registration.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativeGoalGiftFilter} from './native-goal-gift-filter.js';
import {createNativePersonalityTraitScoring} from './native-personality-trait-scoring.js';
import {createNativePetGoalDispatch} from './native-pet-goal-dispatch.js';
import {createNativePlanCatMoment} from './native-plan-cat-moment.js';
import {createNativeGoalManagerPlanControl} from './native-goal-manager-plan-control.js';
import {createNativePetRelativePoint} from './native-pet-relative-point.js';
import {createNativePetLocomotionVirtuals} from './native-pet-locomotion-virtuals.js';
import {createNativePetStateVirtuals} from './native-pet-state-virtuals.js';
import {createNativePetStateLedgeEntry} from './native-pet-state-ledge-entry.js';
import {createNativePetActionMapping} from './native-pet-action-mapping.js';
import {createNativePetActionViewport} from './native-pet-action-viewport.js';
import {createNativePetAreaExit} from './native-pet-area-exit.js';
import {createNativeActorRemoval} from './native-actor-removal.js';
import {createNativeFramePointVirtuals} from './native-frame-point-virtuals.js';
import {createNativePetState} from './native-pet-state.js';
import {createNativePetStartupWorldReferences} from './native-pet-startup-world-references.js';
import {createNativePetRestoredAdmission} from './native-pet-restored-admission.js';
import {createNativeFudgerControls} from './native-fudger-controls.js';
import {normalizePetzAngle} from './motion.js';
import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';

export function nativeSnowRunAndSlideKind(table){if(!isNativeSnowSceneBehaviorTable(table))return null;const t=nativeSnowSceneBehaviorTables(table.module);return table===t.runAndSlide?'goal':table===t.plan?'plan':table===t.state?'state':null;}
// Snow Scene.env Goal49f0/4c80, Plan4d50/5000/50f0, State5220.
export function createNativeSnowSceneRunAndSlide(world){
 const nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0,links=createNativeReferenceLink(world);
 const call=(n,...args)=>{if(typeof world[n]!=='function')throw Error(`Native RunAndSlide requires ${n}.`);const r=world[n](...args);if(r?.then)throw Error(`Native RunAndSlide requires synchronous ${n}.`);return r;};
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),pet=a=>known(a?.execution?.field0)?a:call('castNativeGoalCandidateOwnerToPet',a,0,0x1000baf0,0x1000bb10,1),child=createNativeGoalGiftFilter(world).child;
 const check=(d,kind)=>{if(nativeSnowRunAndSlideKind(d.field0)!==kind)throw Error(`Native RunAndSlide requires canonical ${kind}.`);};
 function automatic(a,n){const h=nativeRuntimeMemoryFor(a),b=call('getNativeSnowRunAndSlideStackBytes',a,n);if(!(b instanceof Uint8Array)||b.length!==n)throw Error('Native RunAndSlide requires exact automatic bytes.');const raw=h.registerStackStorage(b);return{h,raw,views:createNativeHeapRecordViews(h,raw)};}
 function invoke(a,t,slot,...args){if(world.invokeNativeSnowRunAndSlideVirtual!==undefined)return call('invokeNativeSnowRunAndSlideVirtual',a,t,slot,...args);
  if(slot===0x318)return createNativePetRelativePoint(world).relativePoint(a,...args);
  if(slot===0x374)return createNativePetLocomotionVirtuals(world).invoke(a,t,slot,...args);
  if([0x28,0x34].includes(slot)){const r=createNativeFramePointVirtuals(world).invoke(a,t,slot,...args);if(slot===0x28)return{get field0(){return r.field0??r.left;},get field4(){return r.field4??r.top;},get field8(){return r.field8??r.right;},get fieldc(){return r.fieldc??r.bottom;}};const out=args[0];out.field0=r.field0??r.x;out.field4=r.field4??r.y;return out;}
  if(slot===0x38)return createNativePetStateVirtuals(world).target(a,slot,...args);
  if([0x4a0,0x350,0x3b0,0xdc,0x410].includes(slot))return createNativePetStateVirtuals(world).invoke(a,t,slot,...args);
  if(slot===0x4e8)return createNativePetActionViewport(world).adjust(a);
  if(slot===0x600)return createNativePetAreaExit(world).invoke(a,a,t,slot,...args);
  if(slot===0x6c)return createNativeActorRemoval(world).invoke(a,t,slot,...args);
  if(slot===0x8b8||slot===0x8bc)return createNativePetActionMapping(world).invoke(a,t,slot,...args);
  if(slot===0x8c0||slot===0x8c4)return createNativePetStateLedgeEntry(world).invoke(a,t,slot,...args);
  if([0x84,0x690,0x6e0,0x8a8,0x3a0].includes(slot))return createNativePetGoalDispatch(world).ownerVirtualTask(a,t,slot,...args);
  return child(a,t,slot,...args);
 }
 const v=(a,s,...args)=>runNativeSynchronousTask(resolveNativeTaskResultTask(invoke(a,a.execution.field0,s,...args))),task=(a,t,s,...args)=>resolveNativeTaskResultTask(invoke(a,t,s,...args));
 function* manager(a,slot,...args){const m=a.execution.field3d50,t=m.field0;if(world.invokeNativeSnowRunAndSlideManagerVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeSnowRunAndSlideManagerVirtual',a,m,t,slot,...args));if(slot===0x68&&t?.address===0x5bf1ec)return yield* createNativeGoalManagerPlanControl(world).jumpTask(m,...args);return yield* createNativePlanCatMoment(world).managerVirtualTask(a,m,t,slot,...args);}
 function floor(point){const area=world.global66a810.field4.fieldc,t=area.field0;return world.invokeNativeSnowRunAndSlideAreaVirtual===undefined?createNativePetRestoredAdmission(world).floor(area,t,point):call('invokeNativeSnowRunAndSlideAreaVirtual',area,t,0xbc,point);}
 function unlink(ref){const next=ref.field4;if(next!==ref){next.field8=ref.field8;ref.field8.field4=ref.field4;}}
 function captured(fn,name,...args){if(typeof fn!=='function')throw Error(`Native RunAndSlide requires ${name}.`);const r=fn.call(world,...args);if(r?.then)throw Error(`Native RunAndSlide requires synchronous ${name}.`);return r;}
 function filter(d,owner,context,event,priority,first,second){check(d,'goal');const module=d.field0.module,{h,raw,views}=automatic(owner,64);let active=null,data=null;const finish=n=>{h.releaseStackStorage(raw);return n;};
  try{const a=pet(owner),childAllowed=d.flag1b,infant=d.flag1a,attached=d.flag19;if((a.execution.field4900&65535)!==65535&&!low(attached))return finish(0);if(low(v(a,0x47c))&&!low(infant)||low(v(a,0x480))&&!low(childAllowed))return finish(0);if(context!==0||!low(v(a,0x7e8)))return finish(0);
   const get=world.getShlGlobals,shell=()=>captured(get,'getShlGlobals');if(!nil(shell())&&low(shell().flag2b)||nil(shell().field30))return finish(0);const target=first.fieldc;if(nil(target)||event!==13)return finish(0);let name='';for(const c of nativeRuntimeMemoryFor(target).bytes(target,0x3696)){if(c===0)break;name+=String.fromCharCode(c);}if(name!=='RunAndSlide')return finish(0);
   const empty=world.getEmptySprite===undefined?world.global66acf8:call('getEmptySprite');for(const o of[0,4,8,12])views.pointers.add(o);const ref=views.record(0,16);Object.assign(ref,{field0:nativeSnowSceneTables(module).hostLink,field4:ref,field8:ref,fieldc:null});active=ref;links.assign(ref,empty);links.assign(second,ref.fieldc);active=null;unlink(ref);priority.field0=98;
   let compare;
   function value(offset){for(let n=0;n<32;n+=4)views.pointers.delete(offset+n);const r=createNativeHeapRecordViews(h,raw).record(offset,32);Object.assign(r,{field4:100,field8:50,fieldc:100,flag10:1,flag11:0,flag12:0,field14:0,field18:60,field1c:0,field0:0x5b68a0});return r;}
   data=value(0);const firstPersonality=v(a,0x2ec);compare=world.evaluateNativeSocialGoalTrait530a80??((p,r,i)=>createNativePersonalityTraitScoring(world).trait(p,r,i));const firstScore=captured(compare,'MatchAttitude',firstPersonality,data,1);data.field0=0x5b6888;data=null;
   data=value(32);const secondScore=captured(compare,'MatchAttitude',v(a,0x2ec),data,0);data.field0=0x5b6888;data=null;return finish(Math.trunc(((firstScore+secondScore)|0)/2)|0);
  }catch(e){if(Number.isInteger(e?.nativeCode)){if(data)data.field0=0x5b6888;if(active)links.destroy(active,0);h.releaseStackStorage(raw);}throw e;}
 }
 function executeGoal(d,_owner,token){check(d,'goal');const state=token.field34|0;if(state!==0){if(state>2&&state<=4)token.field34=5;return;}token.flag138=1;token.field44=token.field14.execution.field3c60;token.field68=460;links.assign(token.field40?.field8??token.field48,token.field14);}
 // Original Snow passes generic460 to a species-direct helper; map only that slide action.
 function* invokePlanActionTask(d,slot,a,action,flag,target,other){check(d,'plan');if(slot!==12&&slot!==16)throw Error('Native RunAndSlide unknown plan action.');a.execution.flag4b88=flag;yield* task(a,a.execution.field0,0x84,0,5);a.execution.field4b30=0;links.assign(a.execution.field4b10,target);links.assign(a.execution.field4b20,other);v(a,slot===12?0x8c4:0x8c0,action===460?v(a,0x8bc,action):action);yield* resolveNativeTaskResultTask(world.newNativeSnowRunAndSlideState===undefined?createNativePetState(a,world).newStateTask(target.execution.field3c64):call('newNativeSnowRunAndSlideState',a,target.execution.field3c64));}
 function* executePlanTask(d,owner,plan){check(d,'plan');const{h,raw,views}=automatic(owner,16);try{const a=pet(owner),state=plan.field34,id=plan.field4;if(state===0){const initial=plan.field30;plan.field34=1;plan.field50=0;if(initial===1){yield* manager(a,0x68,plan,12);h.releaseStackStorage(raw);return;}}
   const phase=plan.field38|0;
   if(phase===0){yield* task(a,a.execution.field0,0x3a0,-1,666);const returned=v(a,0x318,views.record(8,8),a),point=views.record(0,8);point.field0=returned.field0;point.field4=returned.field4;let angle=v(a,0x374,a)|0;if(angle<0)angle=(-angle)|0;if(angle<=96||((point.field4-floor(point))|0)>=a.execution.field3e04){yield* manager(a,0x68,plan,4);h.releaseStackStorage(raw);return;}
    const target=plan.field14,t=a.execution.field0,choice=((call('nextRandom')>>2)%100>=50?67:66);yield* task(a,t,0x6e0,choice,0,target,target,1);
   }else if(phase===4){a.execution.field4b94=normalizePetzAngle((v(a,0x374,a)-128)|0);const dog=v(a,0x18c,1)===1,other=plan.field24,target=plan.field14,t=d.field0,action=plan.field28;if(world.invokeNativeSnowRunAndSlidePlanVirtual===undefined){if(nativeSnowRunAndSlideKind(t)!=='plan')throw Error('Native RunAndSlide requires captured plan action table.');yield* invokePlanActionTask(d,dog?12:16,a,action,0,target,other);}else yield* resolveNativeTaskResultTask(call('invokeNativeSnowRunAndSlidePlanVirtual',d,t,dog?12:16,a,action,0,target,other));plan.field50=(plan.field50+1)|0;
   }else if(phase===8){const count=plan.field50|0,threshold=count>6?98:Math.imul(count,15),draw=(call('nextRandom')>>2)%100;if(draw<threshold){const goal=yield* manager(a,12),target=goal.field14,t=a.execution.field0,empty=world.getEmptySprite===undefined?world.global66acf8:call('getEmptySprite');yield* task(a,t,0x8a8,target,empty,1,0);yield* manager(a,0x54);h.releaseStackStorage(raw);return;}yield* manager(a,0x68,plan,0);h.releaseStackStorage(raw);return;
   }else if(phase===12)yield* task(a,a.execution.field0,0x690);else if(phase===14){yield* manager(a,0x68,plan,0);h.releaseStackStorage(raw);return;}
   if(id===plan.field4){const remainder=plan.field38%4;if(remainder===2){plan.field34=5;yield* manager(a,0x50,plan);}else if(remainder===3)yield* manager(a,0x58);}h.releaseStackStorage(raw);
  }catch(e){if(Number.isInteger(e?.nativeCode))h.releaseStackStorage(raw);throw e;}
 }
 function* executeStateTask(d,owner,enter,exit){check(d,'state');const{h,raw,views}=automatic(owner,40),argRaw=h.registerStackStorage(new Uint8Array(12)),argViews=createNativeHeapRecordViews(h,argRaw),status=argViews.record(0,4);let caseRef=null;
  const finish=()=>{h.releaseStackStorage(argRaw);h.releaseStackStorage(raw);};
  try{const a=pet(owner),s=a.execution;if(low(enter)){const initialFlag=s.flag4b88,root=s.field0;s.flag3ea0=initialFlag;s.flag4b6c=0;s.flag4b89=0;s.field4b94=normalizePetzAngle((runNativeSynchronousTask(task(a,root,0x374,a))-128)|0);const action=s.field4b30;s.field4b90=0;if(action!==0)v(a,0x8b8,action);}
   if(low(exit)){const target=s.field4acc;if(!nil(target)){v(target,0x6c,1);if(!nil(s.field4acc)){if(s.field4ac0.field4!==s.field4ac0)links.detach(s.field4ac0);s.field4ac0.fieldc=null;}}v(a,0x600);createNativeFudgerControls(a,world).setDriftTarget(0x1e0,0);finish();return;}
   v(a,0x4e8);if(low(v(a,0x4a0,status))){finish();return;}
   const cueFunction=world.isNativeSnowRunAndSlideCued??((p,n)=>Number((p.execution.field3068&(1<<n))!==0)),cue=n=>low(captured(cueFunction,'IsCued',a,n)),firstCue=cue(5),cursorFunction=world.getNativeCursorSprite4ba5a0??(()=>createNativePetStartupWorldReferences(world).cursor()),cursor=()=>captured(cursorFunction,'GetCursorSprite');
   if(firstCue){const target=s.field4b2c;if(target===cursor())v(a,0x3b0);else v(a,0xdc,1,target,0,2500,0);}
   if(cue(4)&&s.field330c!==s.field4b1c){const target=s.field4b1c;if(target===cursor())v(a,0x3b0);else v(a,0xdc,1,target,0,2500,0);}
   if(cue(27)&&!s.flag4b89){const root=s.field0;s.flag4b89=1;s.field4b90=runNativeSynchronousTask(task(a,root,0x410,0,25,15));}
   if(low(v(a,0x350))){for(const o of[16,20,24,28])views.pointers.add(o);caseRef=createNativePetStartupWorldReferences(world).caseReference(views.record(16,16));const other=caseRef.fieldc,own=v(a,0x28),r=v(other,0x28),hit=r.field0<own.field8&&r.field4<own.fieldc&&r.field8>own.field0&&r.fieldc>own.field4;const ref=caseRef;caseRef=null;unlink(ref);if(hit)yield* manager(a,0x5c,3);}
   for(const o of[16,20,24,28])views.pointers.delete(o);const returned=v(a,0x34,views.record(16,8)),point=views.record(8,8);point.field0=returned.field0;point.field4=returned.field4;if(((point.field4-floor(point))|0)<s.field3e04)yield* manager(a,0x5c,3);
   if(s.flag4b89){if(s.field4b90<=0)s.flag4b89=0;v(a,0x318,views.record(0,8),a);const angle=s.field4b94,speed=s.field4b90,x=(views.record(0,8).field0+(Math.trunc(Math.cos(angle)*speed)|0))|0;views.record(0,8).field0=x;const y=(views.record(0,8).field4+(Math.trunc(Math.sin(angle)*speed)|0))|0;views.record(0,8).field4=y;v(a,0x38,views.record(32,8),x,y);s.field4b90=(s.field4b90-1)|0;}
   // Original FCOS/FSIN consume the normalized integer directly as radians;
   // no Petz-angle-to-radian conversion is inserted here.
   if((status.field0&1)&&!s.flag4b89)yield* manager(a,0x5c,3);finish();
  }catch(e){if(Number.isInteger(e?.nativeCode)){if(caseRef)links.destroy(caseRef,0);finish();}throw e;}
 }
 return{filter,executeGoal,executePlanTask,executePlan:(...a)=>runNativeSynchronousTask(executePlanTask(...a)),executeStateTask,executeState:(...a)=>runNativeSynchronousTask(executeStateTask(...a)),invokePlanActionTask};
}
