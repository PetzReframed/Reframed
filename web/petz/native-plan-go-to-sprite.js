import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativePlanPickUpSprite} from './native-plan-pick-up-sprite.js';
import {createNativeReferenceLink,constructNativeSpriteReference,NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';
import {createNativeFramePointVirtuals} from './native-frame-point-virtuals.js';
import {createNativePetLocomotionVirtuals} from './native-pet-locomotion-virtuals.js';
import {createNativePetState} from './native-pet-state.js';
import {createNativeActorRemoval} from './native-actor-removal.js';
import {createNativeFudgerControls} from './native-fudger-controls.js';
import {normalizePetzAngle} from './motion.js';
import {createNativeSceneAreaVirtuals,nativeSceneAreaOverrides} from './native-scene-area-virtuals.js';
import {castNativeStartupArea} from './native-pet-startup-world-references.js';
import {randomSample} from './goal-selection.js';

// Plan34 goToSprite55bcc0..55c1d2, seven shared branch entries. Native
// phase%4 is signed, and table/plan identity captures precede child callbacks.
export function createNativePlanGoToSprite(world){
 const fail=n=>{throw Error(`Native go-to-sprite plan requires ${n}.`);},nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0,known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address);
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;},fallback=createNativePlanPickUpSprite(world);
 const empty=()=>world.global66acf8===undefined?call('getNativeNullSprite'):world.global66acf8,shell=()=>call('getShlGlobals'),sample=()=>randomSample(()=>call('nextRandom'))>>2;
 function* ownerTask(a,t,slot,...args){
  if(world.invokeNativeGoToPlanOwnerVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeGoToPlanOwnerVirtual',a,t,slot,...args));
  if(known(t)){
   if(slot===0x930)return a.execution.flag3e14;
   if(slot===0x28){const r=createNativeFramePointVirtuals(world).invoke(a,t,slot);return Object.defineProperties({},Object.fromEntries(['left','top','right','bottom'].map((k,i)=>['field'+(i*4).toString(16),{get:()=>r[k]}])));}
   if(slot===0x368||slot===0x374)return createNativePetLocomotionVirtuals(world).invoke(a,t,slot,...args);
   if(slot===0x6c)return createNativeActorRemoval(world).removeAlpo(a,...args);
   if(slot===0x65c){const captured=a.execution.field0;a.execution.field3ccc=args[0];owner(a,captured,0x84,0,5);return yield* createNativePetState(a,world).newStateTask(23);}
  }
  return yield* fallback.ownerVirtualTask(a,t,slot,...args);
 }
 const owner=(...args)=>runNativeSynchronousTask(ownerTask(...args));
 const manager=(a,m,t,slot,...args)=>world.invokeNativeGoToPlanManagerVirtual===undefined?fallback.managerVirtual(a,m,t,slot,...args):call('invokeNativeGoToPlanManagerVirtual',a,m,t,slot,...args);
 function* managerTask(a,m,t,slot,...args){return yield* resolveNativeTaskResultTask(world.invokeNativeGoToPlanManagerVirtual===undefined?fallback.managerVirtualTask(a,m,t,slot,...args):call('invokeNativeGoToPlanManagerVirtual',a,m,t,slot,...args));}
 function* executeTask(input,plan){
  const actor=known(input?.execution?.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),heap=nativeRuntimeMemoryFor(actor);if(!heap)fail('shared actor');
  const bytes=call('getNativeGoToPlanStackBytes',32);if(!(bytes instanceof Uint8Array)||bytes.length!==32)fail('32 automatic bytes');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),links=createNativeReferenceLink(world),s=actor.execution,state=plan.field34,id=plan.field4;let retained=null;
  const v=(slot,...args)=>owner(actor,s.field0,slot,...args),m=(slot,...args)=>{const gm=s.field3d50;return manager(actor,gm,gm.field0,slot,...args);},mTask=function*(slot,...args){const gm=s.field3d50;return yield* resolveNativeTaskResultTask(managerTask(actor,gm,gm.field0,slot,...args));};
  function isEmpty(target){const value=empty();for(const n of[16,20,24,28])views.pointers.add(n);retained=constructNativeSpriteReference(views.record(16,16));links.assign(retained,value);const equal=target()===retained.fieldc,r=retained;retained=null;r.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;links.detach(r);return equal;}
  const edge=(sh,offset)=>{const memory=nativeRuntimeMemoryFor(sh);if(memory){const bytes=memory.bytes(sh,offset,4);return new DataView(bytes.buffer,bytes.byteOffset,4).getInt32(0,true);}if(typeof sh.field2ac==='object')return sh.field2ac[['left','top','right','bottom'][(offset-0x2ac)/4]];return sh['field'+offset.toString(16)];};
  function outside(){const sh=shell(),bounds=v(0x28);return edge(sh,0x2ac)>=bounds.field8||edge(sh,0x2b0)>=bounds.fieldc||edge(sh,0x2b4)<=bounds.field0||edge(sh,0x2b8)<=bounds.field4;}
  function remove(){const area=world.global66a820;if(!area)fail('global66a820');if(world.invokeNativeGoToPlanAreaVirtual===undefined&&nativeSceneAreaOverrides(area.field0,0xf8))createNativeSceneAreaVirtuals(world).invoke(area,area.field0,0xf8,actor);else if(world.invokeNativeGoToPlanAreaVirtual!==undefined||castNativeStartupArea(area,world)!==area)call('invokeNativeGoToPlanAreaVirtual',area,area.field0,0xf8,actor);/*else Host's 4ad580: ret 4*/v(0x6c,1);const application=call('getNativeApplicationGlobals');if(!nil(application.field24)){const live=call('getNativeApplicationGlobals');call('postMessageA',live.field24,0x85d,0x84a50000,0);}}
  function* finish(){if(id!==plan.field4)return;
   if(low(v(0x930))&&s.flag4b8a&&plan.field38%4===1){const sh=shell();for(const[at,offset]of[[0x90,0x2ac],[0x94,0x2b0],[0x98,0x2b4],[0x9c,0x2b8]])if(plan['field'+at.toString(16)]!==edge(sh,offset)){(yield* mTask(0x58));return;}}
   const phase=plan.field38%4;if(phase===2){plan.field34=5;(yield* mTask(0x50,plan));}else if(phase===3)(yield* mTask(0x58));
  }
  function* body(){
   if(state===0){if(nil(plan.field14)||isEmpty(()=>plan.field14)){if(nil(plan.field24)||isEmpty(()=>plan.field24)){(yield* mTask(0x58));return;}links.assign(plan.field8,plan.field24);}
    plan.field34=1;const sh=shell();for(const[at,offset]of[[0x90,0x2ac],[0x98,0x2b4],[0x94,0x2b0],[0x9c,0x2b8]])plan['field'+at.toString(16)]=edge(sh,offset);
   }
   switch(plan.field38){
    case 0:v(0x740);if(plan.field28===1){s.field303c=4;s.field3d68=32;}s.field3d5c=plan.field2c;if(plan.field30!==-1)s.flag3d7d=Number(plan.field30!==0);{const table=s.field0;s.flag3d7d=1;(yield* ownerTask(actor,table,0x6b8,plan.field14));}break;
    case 1:if(low(v(0x930))&&s.flag4b8a&&outside())remove();break;
    case 2:if(low(v(0x930))&&s.flag4b8a&&outside())remove();else if(plan.field28===-3){(yield* mTask(0x68,plan,8));return;}else if(plan.field28===-4){(yield* mTask(0x68,plan,12));return;}break;
    case 8:{const table=s.field0,angle=sample()%2===0?64:-64;(yield* ownerTask(actor,table,0x65c,angle));break;}
    case 12:{plan.field4c=0;v(0x744);createNativeFudgerControls(actor,world).setFudgerNow(0x20c8,100);const point=views.record(0,8);v(0x318,point,plan.field14);const dx=10+sample()%11,x=(point.field0+dx)|0;point.field0=x;const dy=10+sample()%11,y=(point.field4+dy)|0;point.field4=y;
     if(low(v(0x368,point.field0,y))){const angle=v(0x374,plan.field14),table=s.field0;(yield* ownerTask(actor,table,0x65c,normalizePetzAngle((angle+128)|0)));}
     else{const utility=s.field4aec;owner(utility,utility.execution.field0,0x38,views.record(8,8),point.field0,point.field4);const ball=v(0xe8,24),table=s.field0;s.field3cb0=ball;(yield* ownerTask(actor,table,0x654,s.field4aec,-1));}break;
    }
    case 4:case 10:case 14:{const goal=(yield* mTask(0xc)),target=goal.field14,table=s.field0,other=empty();owner(actor,table,0x8a8,target,other,1,0);(yield* mTask(0x54));return;}
   }
   (yield* finish());
  }
  try{yield* body();}catch(error){if(Number.isInteger(error?.nativeCode)){if(retained)links.destroy(retained,0);heap.releaseStackStorage(raw);}throw error;}heap.releaseStackStorage(raw);
 }
 return{execute:(...args)=>runNativeSynchronousTask(executeTask(...args)),executeTask,ownerVirtual:owner,ownerVirtualTask:ownerTask,managerVirtual:manager,managerVirtualTask:managerTask};
}
