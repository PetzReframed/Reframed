import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativePlanFollowSprite} from './native-plan-follow-sprite.js';
import {createNativePlanPickUpSprite} from './native-plan-pick-up-sprite.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {createNativePetState} from './native-pet-state.js';
import {createNativeFrameConstraints} from './native-frame-constraints.js';
import {createNativePetActionMapping} from './native-pet-action-mapping.js';
import {createNativePetStateBounceDock} from './native-pet-state-bounce-dock.js';
import {createNativePetAlertActions} from './native-pet-alert-actions.js';
import {createNativePetCaseZSort} from './native-pet-case-z-sort.js';
import {createNativeSpriteHolderQuery} from './native-sprite-holder-query.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {normalizePetzAngle} from './motion.js';
// Plan98 tossSpriteWithPet/table5bf070. Complete56ca30..56cf9f; fifteen
// targets56cfa0 and byte map56cfe0 for phases0..56. +28 is the role (0 waits
// at phase40), +24 the partner, +54 the toss heading. Phases8 and40 rely on
// callee cleanup: +374 and +8bc each clean one argument, so +8f8 (ret20h)
// receives the pre-pushed (out, ball, mapped action, -1, angle, x, y, ball).
// Pet+714 4f5680: retarget +4b20 to the partner, +84(0,5); a held-capable
// sprite (+36c) becomes +4b10 for state79, otherwise the partner's holder
// (+340) becomes +4b10 for state80.
export function createNativePlanTossSpriteWithPet(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native tossSpriteWithPet plan requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native tossSpriteWithPet plan requires synchronous ${n}.`);return r;},known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),low=x=>(Number(x)&255)!==0,nil=x=>x===null||x===0||x===undefined,base=createNativePlanFollowSprite(world),managers=createNativePlanPickUpSprite(world);
 const empty=()=>'global66acf8'in world?world.global66acf8:call('getNativeNullSprite'),shell=()=>world.getShlGlobals===undefined?call('getShell'):call('getShlGlobals'),half=x=>Math.trunc(x/2)|0;
 function shellField(owner,offset){
  const heap=nativeRuntimeMemoryFor(owner);
  if(heap){const raw=heap.bytes(owner,offset,4);return new DataView(raw.buffer,raw.byteOffset,4).getInt32(0,true);}
  if(typeof owner.field2ac==='object')return Number(owner.field2ac[['left','top','right','bottom'][(offset-0x2ac)/4]])|0;
  return Number(owner['field'+offset.toString(16)])|0;
 }
 function* tossTask(a,sprite,partner){
  const s=a.execution,links=createNativeReferenceLink(world);links.assign(s.field4b20,nil(partner)?null:partner);owner(a,s.field0,0x84,0,5);
  if(!nil(sprite)&&low(owner(a,s.field0,0x36c,sprite))){links.assign(s.field4b10,sprite);yield* resolveNativeTaskResultTask(createNativePetState(a,world).newStateTask(79));return;}
  const holder=owner(a,s.field0,0x340,partner);links.assign(s.field4b10,nil(holder)?null:holder);yield* resolveNativeTaskResultTask(createNativePetState(a,world).newStateTask(80));
 }
 function* routeTask(a,t,slot,args){
  if(!known(t))return null;
  if(slot===0x714){yield* tossTask(a,args[0],args[1]);return{value:undefined};}
  if(slot===0xf8){const point=createNativeFrameConstraints(world).invoke(a,t,slot,args[1]);args[0].field0=point.x;args[0].field4=point.y;return{value:args[0]};}
  if(slot===0x8bc)return{value:createNativePetActionMapping(world).invoke(a,t,slot,...args)};
  if(slot===0x8f8)return{value:createNativePetStateBounceDock(world).predict(a,...args)};
  if(slot===0x6c0)return{value:createNativePetAlertActions(world).invoke(a,t,slot,...args)};
  if(slot===0x330)return{value:createNativePetCaseZSort(world).invoke(a,t,slot,...args)};
  if(slot===0x340)return{value:createNativeSpriteHolderQuery(world).invoke(a,t,slot,...args)};
  return null;
 }
 function owner(a,t,slot,...args){if(world.invokeNativeTossSpriteWithPetPlanVirtual!==undefined)return call('invokeNativeTossSpriteWithPetPlanVirtual',a,t,slot,...args);const r=runNativeSynchronousTask(routeTask(a,t,slot,args));if(r)return r.value;return base.ownerVirtual(a,t,slot,...args);}
 function* ownerTask(a,t,slot,...args){if(world.invokeNativeTossSpriteWithPetPlanVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeTossSpriteWithPetPlanVirtual',a,t,slot,...args));const r=yield* routeTask(a,t,slot,args);if(r)return r.value;return yield* resolveNativeTaskResultTask(base.ownerVirtualTask(a,t,slot,...args));}
 function* executeTask(input,plan){
  const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),s=actor.execution,saved=plan.field4;
  const v=(slot,...args)=>owner(actor,s.field0,slot,...args),vt=(slot,...args)=>ownerTask(actor,s.field0,slot,...args),m=(slot,...args)=>{const receiver=s.field3d50,t=receiver.field0;return resolveNativeTaskResultTask(world.invokeNativeTossSpriteWithPetPlanManagerVirtual===undefined?managers.managerVirtualTask(actor,receiver,t,slot,...args):call('invokeNativeTossSpriteWithPetPlanManagerVirtual',receiver,t,slot,...args));};
  const peerGoal=peer=>{const manager=peer.execution.field3d50;return world.invokeNativeTossSpriteWithPetPlanManagerVirtual===undefined?runNativeSynchronousTask(managers.managerVirtualTask(peer,manager,manager.field0,0xc)):call('invokeNativeTossSpriteWithPetPlanManagerVirtual',manager,manager.field0,0xc);};
  function* release(){const goal=yield* m(0xc),target=goal.field14;v(0x8a8,target,empty(),1,0);yield* m(0x54);}
  if(plan.field34===0){plan.field34=1;if(plan.field28===0){yield* m(0x68,plan,40);return;}}
  const phase=plan.field38;
  switch(phase>>>0<=56?phase:-1){
   case 0:{plan.field4c=0;v(0x740);s.field3d5c=half(s.field3e04);const view=shell(),x=(shellField(view,0x2ac)+50)|0,y=(shellField(view,0x2b8)-150)|0;yield* vt(0x6b4,x,y);break;}
   case 4:{const heading=v(0x374,actor);if(Math.abs((-64-heading)|0)<10){yield* m(0x68,plan,8);return;}yield* vt(0x65c,-64);break;}
   case 7:if(plan.field40>10){yield* m(0x58);return;}yield* m(0x68,plan,4);return;
   case 8:{
    const align=v(0xe8,4),ball=v(0xe8,4),point=v(0xf8,{},ball),angle=v(0x374,actor),action=v(0x8bc,0x208),hand=v(0xe8,20);
    const predicted=v(0x8f8,{},hand,action,-1,angle,point.field0,point.field4,align);s.field4b70=predicted.field0;s.field4b74=predicted.field4;
    const partner=plan.field24;owner(partner,partner.execution.field0,0x790,0x1d,plan.field14,actor);yield* m(0x68,plan,12);return;
   }
   case 12:case 16:yield* vt(0x720,plan.field24,1,0);break;
   case 17:{const goal=peerGoal(plan.field24);if(goal.field78<52)break;v(0x84,0,5);yield* m(0x68,plan,20);return;}
   case 18:yield* m(0x68,plan,16);return;
   case 20:yield* vt(0x714,plan.field14,plan.field24);break;
   case 24:case 56:yield* release();return;
   case 40:{
    plan.field54=normalizePetzAngle((v(0x374,plan.field24)+128)|0);const partner=plan.field24,hand=v(0xe8,20),y=partner.execution.field4b74,x=partner.execution.field4b70,angle=plan.field54,action=v(0x8bc,0x208),ball=v(0xe8,4);
    const predicted=v(0x8f8,{},ball,action,-1,angle,x,y,hand);s.field4b70=predicted.field0;s.field4b74=predicted.field4;yield* m(0x68,plan,44);return;
   }
   case 44:{plan.field4c=0;v(0x740);s.field3d5c=half(s.field3e04);const partner=plan.field24;createNativeReferenceLink(world).assign(s.field3dd8,nil(partner)?null:partner);yield* vt(0x6b4,s.field4b70,s.field4b74);break;}
   case 48:{
    const helper=s.field4aec;owner(helper,helper.execution.field0,0x38,{},s.field4b70,s.field4b74);v(0x744);const ball=v(0xe8,4);s.field3cb0=ball;s.field3c78=ball;s.field3c80=plan.field54;
    yield* vt(0x654,s.field4aec,-1);if(saved!==plan.field4)return;v(0x6c0,plan.field24);break;
   }
   case 51:if(plan.field40>10){yield* m(0x58);return;}yield* m(0x68,plan,48);return;
   case 52:yield* vt(0x714,0,plan.field24);break;
  }
  if(saved!==plan.field4)return;
  const remainder=plan.field38%4;
  if(remainder===1){
   const partner=plan.field24;
   if(low(v(0x358,partner))||low(v(0x330,partner))||(Number(partner.execution.flag3e0c)&255)!==0){yield* m(0x58);return;}
   if(plan.field38>=16&&peerGoal(partner).field44!==plan.field4){yield* m(0x58);return;}
   if(low(v(0x358,plan.field14))||low(v(0x330,plan.field14))){yield* m(0x58);return;}
   return;
  }
  if(remainder===2){plan.field34=5;yield* m(0x50,plan);}else if(remainder===3)yield* m(0x58);
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,ownerVirtual:owner,ownerVirtualTask:ownerTask};
}
