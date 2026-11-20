import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativePlanFollowSprite} from './native-plan-follow-sprite.js';
import {createNativePlanPickUpSprite} from './native-plan-pick-up-sprite.js';
import {createNativePlanRunAround} from './native-plan-run-around.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {nativePetTokenArray} from './native-pet-manager-storage.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {randomSample} from './goal-selection.js';
import {nativeRoundedPointDistance} from './native-sprite-kinematics.js';
import {createNativePetState} from './native-pet-state.js';
import {createNativePetOppositeCorner} from './native-pet-opposite-corner.js';
import {createNativePetPickupApproach} from './native-pet-pickup-approach.js';
import {createNativePetAlertActions} from './native-pet-alert-actions.js';
import {createNativePetCaseZSort} from './native-pet-case-z-sort.js';
import {createNativePetPickupAttachment} from './native-pet-pickup-attachment.js';
import {createNativePetTrickSelection} from './native-pet-trick-selection.js';
import {createNativePetLocomotionVirtuals} from './native-pet-locomotion-virtuals.js';
import {createNativePetActionMapping} from './native-pet-action-mapping.js';
import {createNativePetStateLedgeEntry} from './native-pet-state-ledge-entry.js';
// Plan65 playFetch/table5bee58. Complete563500..564653 (frame0x6c): byte map
// 564710 sends phases0..0x52 to forty-six targets at564654; index46 and every
// phase past0x52 reach the shared tail5636a7. The target is plan+14 and the
// fetch partner (often the cursor) plan+24. 5a73a8 is CRT rand, read once into
// EBX and reloaded after the phase30 partner event; draws use (rand>>2)%100.
// Status0 rolls the byte +6d (20% and +18c(1)==1) that enables the
// follow-the-partner branch of phases22/26 and the point snapshots +80..+8c.
export function createNativePlanPlayFetch(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native playFetch plan requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native playFetch plan requires synchronous ${n}.`);return r;},known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),low=x=>(Number(x)&255)!==0,base=createNativePlanFollowSprite(world),managers=createNativePlanPickUpSprite(world);
 const empty=()=>'global66acf8'in world?world.global66acf8:call('getNativeNullSprite'),cursor=()=>'global66a338'in world?world.global66a338:call('getNativeCursorSprite4ba5a0');
 const shell=()=>world.getShlGlobals===undefined?call('getShell'):call('getShlGlobals');
 const draw=()=>randomSample(()=>call('nextRandom'))>>2,roll=()=>draw()%100;
 // 490bc0 rand2(lo,hi) draws nothing when hi<=lo; 490a00 picks its first or second argument by (rand>>2)%2.
 const rand2=(lo,hi)=>{const span=(hi-lo)|0;return span<=0?lo:((draw()%((span+1)|0))+lo)|0;},either=(a,b)=>draw()%2===0?a:b;
 function shellField(value,offset){const heap=nativeRuntimeMemoryFor(value);if(heap){const raw=heap.bytes(value,offset,4);return new DataView(raw.buffer,raw.byteOffset,4).getInt32(0,true);}if(typeof value.field2ac==='object')return Number(value.field2ac[['left','top','right','bottom'][(offset-0x2ac)/4]])|0;return Number(value['field'+offset.toString(16)])|0;}
 function currentGoal(manager){if(world.invokeNativePlayFetchPlanManagerVirtual!==undefined)return call('invokeNativePlayFetchPlanManagerVirtual',manager,manager.field0,0xc);return manager.field0?.address===0x5bf1ec?nativePetTokenArray(manager.field14,'goal')[0]:call('invokeUnknownNativePlayFetchPlanManagerVirtual',manager,manager.field0,0xc);}
 // Pet+6fc (4f5410): retarget +4b10, store +4b30, +84(1,5), state20.
 // Pet+710 (4f5650): store +4b30, +84(0,5), state26. Pet+6e8 (4f50f0): retarget
 // +4b10, +84(0,5), state32. Pet+378 (4b60a0) copies the argument pet's current
 // goal +4/+44/+54/+64 through four out pointers; `this` is unused.
 function* enterTask(a,target,action,reset,state){const s=a.execution;if(target!==undefined)createNativeReferenceLink(world).assign(s.field4b10,target===0?null:target);if(action!==undefined)s.field4b30=action;owner(a,s.field0,0x84,reset,5);yield* resolveNativeTaskResultTask(createNativePetState(a,world).newStateTask(state));}
 function* routeTask(a,t,slot,args){
  if(!known(t))return null;
  if(slot===0x6fc){yield* enterTask(a,args[0],args[1],1,20);return{value:undefined};}
  if(slot===0x710){yield* enterTask(a,undefined,args[0],0,26);return{value:undefined};}
  if(slot===0x6e8){yield* enterTask(a,args[0],undefined,0,32);return{value:undefined};}
  if(slot===0x378){const goal=currentGoal(args[0].execution.field3d50);args[1].field0=goal.field4;args[2].field0=goal.field44;args[3].field0=goal.field54;args[4].field0=goal.field64;return{value:undefined};}
  if(slot===0x6d8)return{value:yield* resolveNativeTaskResultTask(createNativePlanRunAround(world).ownerVirtualTask(a,t,slot,...args))};
  // Pet+334 (4b5750): the cursor partner asks +330(target); any other partner
  // asks +338 (4b5790), true when +26c/+270 accepts the holder and its +100 is the target.
  if(slot===0x334){const [target,partner]=args,ta=a.execution.field0;return{value:partner===cursor()?owner(a,ta,0x330,target):owner(a,ta,0x338,target,partner)};}
  if(slot===0x338){const [target,holder]=args,ta=a.execution.field0;return{value:Number((low(owner(a,ta,0x26c,holder))||low(owner(a,ta,0x270,holder)))&&owner(holder,holder.execution.field0,0x100)===target)};}
  if(slot===0x32c)return{value:createNativePetPickupAttachment(world).invoke(a,t,slot,...args)};
  if(slot===0x488)return{value:createNativePetTrickSelection(a,world).youngAge()};
  if(slot===0x8b4)return{value:createNativePetLocomotionVirtuals(world).invoke(a,t,slot,...args)};
  if(slot===0x8b8)return{value:createNativePetActionMapping(world).invoke(a,t,slot,...args)};
  if(slot===0x8c4)return{value:createNativePetStateLedgeEntry(world).invoke(a,t,slot,...args)};
  if(slot===0x548)return{value:createNativePetOppositeCorner(world).select(a,...args)};
  if(slot===0x97c||slot===0x3dc)return{value:createNativePetPickupApproach(world).invoke(a,t,slot,...args)};
  if(slot===0x6c0)return{value:createNativePetAlertActions(world).invoke(a,t,slot,...args)};
  if(slot===0x330)return{value:createNativePetCaseZSort(world).invoke(a,t,slot,...args)};
  return null;
 }
 function owner(a,t,slot,...args){if(world.invokeNativePlayFetchPlanVirtual!==undefined)return call('invokeNativePlayFetchPlanVirtual',a,t,slot,...args);const r=runNativeSynchronousTask(routeTask(a,t,slot,args));if(r)return r.value;return base.ownerVirtual(a,t,slot,...args);}
 function* ownerTask(a,t,slot,...args){if(world.invokeNativePlayFetchPlanVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativePlayFetchPlanVirtual',a,t,slot,...args));const r=yield* routeTask(a,t,slot,args);if(r)return yield* resolveNativeTaskResultTask(r.value);return yield* resolveNativeTaskResultTask(base.ownerVirtualTask(a,t,slot,...args));}
 function* executeTask(input,plan){
  const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),s=actor.execution,saved=plan.field4,links=createNativeReferenceLink(world);
  const v=(slot,...args)=>owner(actor,s.field0,slot,...args),vTask=(slot,...args)=>ownerTask(actor,s.field0,slot,...args),m=(slot,...args)=>{const receiver=s.field3d50,t=receiver.field0;return resolveNativeTaskResultTask(world.invokeNativePlayFetchPlanManagerVirtual===undefined?managers.managerVirtualTask(actor,receiver,t,slot,...args):call('invokeNativePlayFetchPlanManagerVirtual',receiver,t,slot,...args));};
  const target=()=>plan.field14,partner=()=>plan.field24,other=(sprite,slot,...args)=>owner(sprite,sprite.execution.field0,slot,...args);
  const both=()=>low(v(0x334,target(),partner()));
  function* jump(phase){yield* m(0x68,plan,phase);}
  function* stand(phase){v(0x84,1,5);yield* jump(phase);}
  // 564553/5645d4: release the current goal's target to Empty, then complete.
  function* release(){const goal=yield* m(0xc);v(0x8a8,goal.field14,empty(),1,0);yield* m(0x54);}
  function* chanceRelease(){const chance=v(0x410,2,3,8);if(roll()<chance){yield* release();return true;}return false;}
  // 563690/563cd6: action 0x25a without shell+30, otherwise 0x1d2 or 0x1d3 by Pet+488.
  const throwAction=()=>shellField(shell(),0x30)===0?0x25a:low(v(0x488))?0x1d2:0x1d3;
  const point=sprite=>v(0x318,{},sprite);
  if(plan.field34===0){
   plan.field34=1;const t=target();
   if(t===null||t===0){yield* m(0x58);return;}
   if(other(t,0x18c,8)===100){yield* m(0x58);return;}
   plan.flag6d=Number(roll()<20&&v(0x18c,1)===1);
   v(0x6c0,target());
   if(!both()){yield* jump(12);return;}
  }
  const phase=plan.field38;
  switch(phase>>>0<=0x52?phase:-1){
   case 0:if(low(v(0x36c,target()))){yield* jump(20);return;}v(0x740);s.field3d5c=(s.field3e04<<1)|0;yield* vTask(0x6b8,target());v(0x8b8,0x5d);break;
   case 1:case 9:if(!both()){yield* stand(12);return;}break;
   case 4:{plan.field4c=0;v(0x6c0,target());const action=throwAction();yield* vTask(0x6e0,action,1,target(),partner(),1);break;}
   case 5:
    if((Number(v(0x540,target()))&255)!==1){yield* jump(0);return;}
    if(!both()){yield* stand(12);return;}
    if(both()&&v(0x18c,1)===1&&(v(0x324,target())|0)>100){yield* stand(8);return;}
    break;
   case 6:if(low(v(0x26c,partner())))other(partner(),0x790,0x18,empty(),actor);if(both()){yield* stand(4);return;}break;
   case 8:v(0x8c4,0x144);break;
   case 10:yield* stand(0);return;
   case 12:
    if(low(v(0x36c,target()))){yield* jump(20);return;}
    if(other(target(),0x18c,0x22)>=50&&(v(0x324,target())|0)>0){yield* jump(56);return;}
    v(0x740);s.flag3d73=1;s.field3d78=-1;if(low(v(0x398)))s.field3d84=2;yield* vTask(0x6b8,target());break;
   case 13:
    if(s.field3d8c!==-1){yield* jump(16);return;}
    if(both()){yield* stand(0);return;}
    if(low(v(0x32c,target()))||low(v(0x330,target()))){yield* stand(20);return;}
    if((v(0x324,target())|0)<5){s.field3d84=0;s.field3d78=5;}
    break;
   case 14:yield* jump(low(v(0x398))?0x30:0x4c);return;
   case 16:plan.field4c=0;v(0x744);yield* vTask(0x6fc,target(),s.field3d8c);break;
   case 17:case 65:if(both()){yield* jump(0);return;}break;
   case 18:if(plan.field3c>15&&(yield* chanceRelease()))return;break;
   case 19:yield* stand(0);return;
   case 20:v(0x740);s.field3d5c=s.field3e04;s.flag3d74=1;s.field3d68=0x40;yield* vTask(0x6b8,partner());v(0x8b8,0x5d);break;
   case 22:
    if(!low(v(0x36c,target()))){plan.field58=0;yield* stand(28);return;}
    if(low(plan.flag6d)&&roll()<50){yield* jump(32);return;}
    break;
   case 24:
    if(!low(v(0x36c,target()))){yield* jump(28);return;}
    if(partner()===cursor())yield* vTask(0x678,0x4e,0);else yield* vTask(0x710,0x50);
    break;
   case 26:
    if(plan.field3c>15&&(yield* chanceRelease()))return;
    if(low(plan.flag6d)){const p=point(target());plan.field80=p.field0;plan.field84=p.field4;const q=point(partner());plan.field88=q.field0;plan.field8c=q.field4;yield* jump(32);return;}
    plan.field58=0;break;
   case 28:{
    const p=point(target());plan.field70=p.field0;plan.field74=p.field4;
    if(shellField(shell(),0x30)!==0&&roll()<20){yield* vTask(0x6e0,0x1df,0,target(),partner(),1);break;}
    const action=either(throwAction(),3);yield* vTask(0x6e0,action,1,target(),partner(),1);break;
   }
   case 29:{
    if(both()){yield* stand(0);return;}
    const p=point(target()),distance=nativeRoundedPointDistance({x:plan.field70,y:plan.field74},{x:p.field0,y:p.field4});
    if(distance<=s.field3e04)break;
    const holder=v(0x33c,target());if(holder===null||holder===0){yield* jump(12);return;}
    if(!low(v(0x26c,holder))){yield* m(0x58);return;}
    const id={},plan44={},a54={},a64={};v(0x378,holder,id,plan44,a54,a64);
    if(plan44.field0!==0x41){yield* m(0x58);return;}
    break;
   }
   case 30:
    if(low(v(0x26c,partner())))other(partner(),0x790,0x18,empty(),actor);
    plan.field58=(plan.field58+1)|0;
    if(plan.field58<2){yield* jump(28);return;}
    {const chance=v(0x410,2,25,75);yield* jump(roll()<chance?0x48:28);return;}
   case 32:yield* vTask(0x6d8,0x149,1,target(),partner());break;
   case 33:{
    if(both()){yield* stand(0);return;}
    if(!low(v(0x36c,target()))){const p=point(target());if(p.field0!==plan.field80||p.field4!==plan.field84){yield* stand(0);return;}}
    const q=point(partner());let settled=q.field0===plan.field88&&q.field4===plan.field8c;
    if(!settled&&(v(0x314,partner())|0)>=200)settled=true;
    if(!settled){if(!low(v(0x36c,target()))){yield* stand(0x24);return;}yield* jump(0x28);return;}
    if(roll()<5){yield* jump(0x48);return;}
    break;
   }
   case 36:case 80:v(0x748);yield* vTask(0x6d0,target(),0x4c,0,0);break;
   case 39:case 51:case 79:case 55:yield* jump(0);return;
   case 40:{v(0x740);const corner={};v(0x548,partner(),corner);s.flag3d72=1;links.assign(s.field3dd8,partner()===0?null:partner());yield* vTask(0x6b4,corner.field0,corner.field4);break;}
   case 44:yield* vTask(0x720,partner(),1,1);break;
   case 45:if((v(0x314,partner())|0)<((s.field3e04<<1)|0)){yield* jump(roll()<50?0x28:0x2e);return;}break;
   case 46:plan.flag6d=0;yield* jump(20);return;
   case 54:case 82:yield* jump(20);return;
   case 48:plan.field4c=0;v(0x744);yield* vTask(0x6e8,target());break;
   case 52:v(0x748);yield* vTask(0x6d0,target(),0x5a,0,0);break;
   case 53:if(!low(v(0x36c,target()))){yield* jump(0);return;}break;
   case 56:{
    v(0x740);const view=shell(),margin=(s.field3e04*2)|0;let left=(shellField(view,0x2ac)+margin)|0,right=(shellField(view,0x2b4)-margin)|0;
    if(left>right){const l=shellField(shell(),0x2ac),r=shellField(shell(),0x2b4);left=right=(Math.trunc(((r-l)|0)/2)+l)|0;}
    const x=rand2(left,right),p=point(target()),y=(p.field4+s.field3e04)|0;s.flag3d72=1;s.flag3d71=0;
    yield* vTask(0x6b4,x,y);if(saved!==plan.field4)return;v(0x6c0,target());break;
   }
   case 57:if((v(0x324,target())|0)<=0){yield* jump(12);return;}break;
   case 60:yield* vTask(0x720,target(),0x1e,0);break;
   case 61:{
    if((v(0x324,target())|0)<=0){yield* stand(12);return;}
    const a=v(0x318,{},actor),b=point(target()),dy=(a.field4-b.field4)|0;
    if(v(0x18c,1)===1&&dy<((s.field3e04*2)|0)&&Math.abs((a.field0-b.field0)|0)<s.field3e04){const current=s.field302c;if(current===v(0x8b4,0xb)){yield* stand(0x40);return;}}
    if(dy>((s.field3e04*2)|0)||dy<25){yield* jump(0x38);return;}
    if(both()){yield* stand(0);return;}
    break;
   }
   case 62:yield* jump(0x3c);return;
   case 64:{
    plan.field4c=0;v(0x744);const t=target(),first=v(0x97c,{},t,1),x1=first.field0,y1=first.field4,second=v(0x97c,{},t,0),lead=v(0x3dc,{},7,second.field0,second.field4,x1,y1);
    s.field3cc4=lead.field0;s.field3cc8=lead.field4;yield* vTask(0x6fc,target(),0x39);break;
   }
   case 66:if(plan.field3c<=15){yield* jump(20);return;}if(!(yield* chanceRelease())){yield* jump(20);return;}return;
   case 67:yield* jump(0x44);return;
   case 68:yield* vTask(0x720,target(),1,0);break;
   case 70:yield* jump(0x38);return;
   case 72:yield* release();return;
   case 76:v(0x744);s.field3c6c=0x4a;v(0x654,target(),-1);break;
  }
  // 5636a7: tail gated on the saved plan ID and the signed phase remainder.
  if(saved!==plan.field4)return;
  const remainder=plan.field38%4;
  if(remainder===1&&low(v(0x358,target()))){yield* m(0x58);return;}
  if(remainder===2){plan.field34=5;yield* m(0x50,plan);}else if(remainder===3)yield* m(0x58);
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,ownerVirtual:owner,ownerVirtualTask:ownerTask};
}
