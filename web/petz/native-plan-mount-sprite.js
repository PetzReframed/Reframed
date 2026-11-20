import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativePlanFollowSprite} from './native-plan-follow-sprite.js';
import {createNativePlanPickUpSprite} from './native-plan-pick-up-sprite.js';
import {createNativePlanSocialApproach} from './native-plan-social-approach.js';
import {createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE,NATIVE_CHARACTER_REFERENCE_LINK_VTABLE} from './native-reference-link.js';
import {createNativePetStartupWorldReferences} from './native-pet-startup-world-references.js';
import {createNativePetStateVirtuals} from './native-pet-state-virtuals.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {nativePetTokenArray} from './native-pet-manager-storage.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {randomSample} from './goal-selection.js';
import {createNativePetState} from './native-pet-state.js';
import {createNativePetCaseZSort} from './native-pet-case-z-sort.js';
import {createNativeScriptSpriteSelection} from './native-script-sprite-selection.js';
import {createNativePetAlertActions} from './native-pet-alert-actions.js';
// Plan55 mountSprite/table5bedb8. Complete560af0..5613d7; twenty-one targets
// 5613d8 and byte map56142c for phases0..48 (index20 is the shared tail).
// The target is plan+14. Phase40 hands off through Pet+63c (4f3900, State71
// watching action373 for state55). Phase20 snapshots the target rectangle
// inflated by15 into plan+a0..+ac; the remainder-1 tail of a non-pet target
// fails once the target's live rectangle leaves that snapshot.
export function createNativePlanMountSprite(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native mountSprite plan requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native mountSprite plan requires synchronous ${n}.`);return r;},known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),low=x=>(Number(x)&255)!==0,base=createNativePlanFollowSprite(world),managers=createNativePlanPickUpSprite(world);
 const empty=()=>'global66acf8'in world?world.global66acf8:call('getNativeNullSprite');
 const draw=()=>randomSample(()=>call('nextRandom'))>>2,rand2=(lo,hi)=>{const span=(hi-lo)|0;return span<=0?lo:((draw()%((span+1)|0))+lo)|0;};
 // Pet+63c (4f3900) is the State71 entry recovered with social approach; the
 // utility sprite's +38 is its draw point (handled in routeTask).
 // +650 (4f3c30) and +6c8 (4f4b20) retarget +4b10, reset with +84(0,5) and enter
 // states21 and69; +650 also stores its second argument in +4b30.
 function* enterTask(a,target,action,state){const s0=a.execution;createNativeReferenceLink(world).assign(s0.field4b10,target===0?null:target);if(action!==undefined)s0.field4b30=action;owner(a,s0.field0,0x84,0,5);yield* resolveNativeTaskResultTask(createNativePetState(a,world).newStateTask(state));}
 function* routeTask(a,t,slot,args){
  if(slot===0x38&&!known(t))return{value:createNativePetStateVirtuals(world).target(a,slot,...args)};
  if(!known(t))return null;
  if(slot===0x650){yield* enterTask(a,args[0],args[1],21);return{value:undefined};}
  if(slot===0x6c8){yield* enterTask(a,args[0],undefined,69);return{value:undefined};}
  if(slot===0x330)return{value:createNativePetCaseZSort(world).invoke(a,t,slot,...args)};
  if(slot===0x424)return{value:createNativeScriptSpriteSelection(world).invoke(a,t,slot,...args)};
  if(slot===0x6c0)return{value:createNativePetAlertActions(world).invoke(a,t,slot,...args)};
  return null;
 }
 function owner(a,t,slot,...args){if(world.invokeNativeMountSpritePlanVirtual!==undefined)return call('invokeNativeMountSpritePlanVirtual',a,t,slot,...args);if(known(t)&&slot===0x63c)return createNativePlanSocialApproach(world).ownerVirtual(a,t,slot,...args);const r=runNativeSynchronousTask(routeTask(a,t,slot,args));if(r)return r.value;return base.ownerVirtual(a,t,slot,...args);}
 function* ownerTask(a,t,slot,...args){if(world.invokeNativeMountSpritePlanVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeMountSpritePlanVirtual',a,t,slot,...args));if(known(t)&&slot===0x63c)return yield* resolveNativeTaskResultTask(createNativePlanSocialApproach(world).ownerVirtualTask(a,t,slot,...args));const r=yield* routeTask(a,t,slot,args);if(r)return yield* resolveNativeTaskResultTask(r.value);return yield* resolveNativeTaskResultTask(base.ownerVirtualTask(a,t,slot,...args));}
 function currentGoal(manager){if(world.invokeNativeMountSpritePlanManagerVirtual!==undefined)return call('invokeNativeMountSpritePlanManagerVirtual',manager,manager.field0,0xc);return manager.field0?.address===0x5bf1ec?nativePetTokenArray(manager.field14,'goal')[0]:call('invokeUnknownNativeMountSpritePlanManagerVirtual',manager,manager.field0,0xc);}
 function* executeTask(input,plan){
  const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),s=actor.execution,saved=plan.field4,links=createNativeReferenceLink(world),refs=createNativePetStartupWorldReferences(world);
  const v=(slot,...args)=>owner(actor,s.field0,slot,...args),vTask=(slot,...args)=>ownerTask(actor,s.field0,slot,...args),m=(slot,...args)=>{const receiver=s.field3d50,t=receiver.field0;return resolveNativeTaskResultTask(world.invokeNativeMountSpritePlanManagerVirtual===undefined?managers.managerVirtualTask(actor,receiver,t,slot,...args):call('invokeNativeMountSpritePlanManagerVirtual',receiver,t,slot,...args));};
  const target=()=>plan.field14,other=(sprite,slot,...args)=>owner(sprite,sprite.execution.field0,slot,...args);
  const isCase=sprite=>{const temporary=refs.caseReference();try{return sprite===temporary.fieldc;}finally{links.destroy(temporary,0);}};
  function* release(){const goal=yield* m(0xc),t=goal.field14;v(0x8a8,t,empty(),1,0);yield* m(0x54);}
  // 5613b7/561389: shared failure and signed remainder completion.
  function* finish(){const remainder=plan.field38%4;if(remainder===2){plan.field34=5;yield* m(0x50,plan);}else if(remainder===3)yield* m(0x58);}
  if(plan.field34===0){
   plan.field34=1;
   if(!low(v(0x26c,target()))){if(other(target(),0x18c,8)<100)yield* m(0x58);else yield* m(0x68,plan,20);return;}
   if(plan.field28===0){yield* m(0x68,plan,40);return;}
  }
  const phase=plan.field38;
  switch(phase>>>0<=48?phase:-1){
   case 0:{
    plan.field58=0;plan.field50=plan.field3c;const t=target();other(t,0x790,25,empty(),actor);v(0x740);
    s.flag3d70=Number(plan.field3c===0&&draw()%100<50);s.field3dac=(-s.field3e04)|0;s.field3d68=32;yield* vTask(0x6b8,target());break;
   }
   case 1:if(((plan.field3c-plan.field50)|0)>10){yield* m(0x58);return;}break;
   case 4:v(0x720,target(),1,0);break;
   case 5:{if(v(0x728,target())===0x47){yield* m(0x68,plan,8);return;}if(v(0x728,target())===0x45||plan.field58>3){yield* m(0x58);return;}break;}
   case 6:plan.field58=(plan.field58+1)|0;yield* m(0x68,plan,4);return;
   case 8:plan.field4c=0;v(0x744);s.field3c80=0;v(0x650,target(),0x47);break;
   case 10:s.flag49a0=1;yield* m(0x68,plan,12);return;
   case 11:plan.field58=(plan.field58+1)|0;if(plan.field58>2){yield* m(0x58);return;}yield* m(0x68,plan,0);return;
   case 12:plan.field4c=0;if(!low(s.flag49a0)){yield* m(0x68,plan,16);return;}v(0x6c8,target());break;
   case 15:yield* m(0x68,plan,16);return;
   case 16:case 32:case 48:yield* release();return;
   case 20:{
    const rect=v(0x328,{},target());plan.fielda0=(rect.field0-15)|0;plan.fielda4=(rect.field4-15)|0;plan.fielda8=(rect.field8+15)|0;plan.fieldac=(rect.fieldc+15)|0;
    const point=v(0x318,{},target()),bounds=v(0x328,{},target());let x=(point.field0-10)|0;
    if(low(v(0x350))&&isCase(target())&&((bounds.field8-bounds.field0)|0)>200)x=(rand2(-100,100)+point.field0-10)|0;
    const helper=s.field4aec;other(helper,0x38,{},x,bounds.fieldc);
    v(0x740);s.field3d60=64;s.field3d64=-64;s.flag3d70=Number(draw()%100<50);links.assign(s.field3dd8,target());s.field3d68=64;yield* vTask(0x6b8,s.field4aec);break;
   }
   case 24:{
    const heap=nativeRuntimeMemoryFor(actor),raw=heap.registerStackStorage(new Uint8Array(16)),views=createNativeHeapRecordViews(heap,raw);
    for(const n of[0,4,8,12])views.pointers.add(n);
    const ref=views.record(0,16);ref.field8=ref;ref.field4=ref;ref.fieldc=null;ref.field0=NATIVE_CHARACTER_REFERENCE_LINK_VTABLE;
    const retire=()=>{ref.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;if(ref.field4!==ref)links.detach(ref);heap.releaseStackStorage(raw);};
    try{
     if(low(v(0x424,ref,-1))&&currentGoal(ref.fieldc.execution.field3d50).field44===plan.field4){yield* m(0x68,plan,32);retire();return;}
     const t=target();links.assign(s.field3b7c,t===0?null:t);s.field3b8c=t===null||t===0?-1:3;v(0x744);s.field3cb0=v(0xe8,6);s.field3c80=0x80;s.field3c70=10;v(0x654,s.field4aec,-1);
    }catch(error){if(Number.isInteger(error?.nativeCode)){if(ref.field4!==ref)links.destroy(ref,0);heap.releaseStackStorage(raw);}throw error;}
    retire();break;
   }
   case 27:if(plan.field40>10){yield* m(0x58);return;}yield* m(0x68,plan,24);return;
   case 28:yield* vTask(0x6e0,0x178,1,target(),plan.field24,1);break;
   case 40:yield* vTask(0x63c,target(),0x37,0x175,1);break;
   case 41:if(v(0x728,target())===0x45&&target().execution.flag4b6c===1){v(0x84,1,5);yield* m(0x68,plan,44);return;}break;
   case 42:yield* m(0x68,plan,48);return;
   case 44:{
    const chance=v(0x410,3,100,0),action=draw()%100<chance&&v(0x18c,1)===1?0x177:0x176;
    yield* vTask(0x6e0,action,0,target(),plan.field24,1);if(saved!==plan.field4)return;v(0x6c0,target());break;
   }
  }
  if(saved!==plan.field4)return;
  if(plan.field38%4===1){
   const t=target();
   if(low(v(0x26c,t))){if(low(v(0x358,t))||low(v(0x330,t))||low(t.execution.flag3e0c)){yield* m(0x58);return;}}
   else{
    if(!isCase(t)&&low(v(0x358,t))){yield* m(0x58);return;}
    const r=v(0x328,{},t),inside=(x,y)=>x>=plan.fielda0&&x<=plan.fielda8&&y>=plan.fielda4&&y<=plan.fieldac;
    if(!inside(r.field0,r.field4)||!inside(r.field8,r.fieldc)){v(0x84,0,5);yield* m(0x58);return;}
   }
  }
  yield* finish();
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,ownerVirtual:owner,ownerVirtualTask:ownerTask};
}
