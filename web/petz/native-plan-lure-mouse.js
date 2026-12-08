import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativeGoalTargetTypes} from './native-goal-target-types.js';
import {createNativeFudgerControls} from './native-fudger-controls.js';
import {createNativePlanFollowSprite} from './native-plan-follow-sprite.js';
import {createNativePlanPickUpSprite} from './native-plan-pick-up-sprite.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativePetLureMouse} from './native-pet-lure-mouse.js';
// Plan49 lureMouse/table5bed58. Complete55ef50..55f48b; byte map55f4d8 (phases
// 0..64) over the19-entry table55f48c. Status0 with +28==1 jumps to4. The plan's
// +70/+74 receive the Pet+93c approach point directly (the out pointer is
// plan+0x70); +78/+7c keep the +4aec utility centre that later phases restore.
const MAP=new Map([[0,0],[2,1],[4,2],[8,3],[12,4],[5,5],[9,5],[13,5],[16,6],[20,7],[22,8],[24,9],[25,10],[30,11],[26,12],[28,13],[56,14],[60,15],[32,17],[64,18]]);
export function createNativePlanLureMouse(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native lureMouse plan requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native lureMouse plan requires synchronous ${n}.`);return r;},known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),low=x=>(Number(x)&255)!==0,nil=x=>x===null||x===0||x===undefined,base=createNativePlanFollowSprite(world),managers=createNativePlanPickUpSprite(world),lure=createNativePetLureMouse(world);
 const empty=()=>'global66acf8'in world?world.global66acf8:call('getNativeNullSprite'),signed=x=>Number(x)|0;
 const shell=()=>world.getShlGlobals===undefined?call('getShell'):call('getShlGlobals');
 function route(a,t,slot,args){if(!known(t))return null;if(slot===0x10)return{value:createNativeGoalTargetTypes(world).invoke(a,t,slot,...args)};if(slot===0x3c8){const c=createNativeFudgerControls(a,world);for(const [offset,rate] of [[0x6e8,30],[0x630,30],[0x858,-40],[0x7a0,-40]])c.setAimTarget(offset,rate);return{value:undefined};}if([0x934,0x938,0x93c,0x40c].includes(slot))return{value:lure.invoke(a,t,slot,(s,...x)=>owner(a,a.execution.field0,s,...x),...args)};return null;}
 function owner(a,t,slot,...args){if(world.invokeNativeLureMousePlanVirtual!==undefined)return call('invokeNativeLureMousePlanVirtual',a,t,slot,...args);const r=route(a,t,slot,args);if(r)return r.value;return base.ownerVirtual(a,t,slot,...args);}
 function* ownerTask(a,t,slot,...args){if(world.invokeNativeLureMousePlanVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeLureMousePlanVirtual',a,t,slot,...args));const r=route(a,t,slot,args);if(r)return r.value;return yield* resolveNativeTaskResultTask(base.ownerVirtualTask(a,t,slot,...args));}
 function* managerTask(actor,m,slot,...args){const t=m.field0;if(world.invokeNativeLureMousePlanManagerVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeLureMousePlanManagerVirtual',m,t,slot,...args));return yield* resolveNativeTaskResultTask(managers.managerVirtualTask(actor,m,t,slot,...args));}
 function* executeTask(input,plan){
  const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),s=actor.execution,saved=plan.field4;
  const v=(slot,...args)=>owner(actor,s.field0,slot,...args),vTask=(slot,...args)=>ownerTask(actor,s.field0,slot,...args),m=(slot,...args)=>managerTask(actor,s.field3d50,slot,...args),jump=n=>m(0x68,plan,n);
  const helper=()=>s.field4aec,centre=()=>lure.helperCentre(helper()),restore=()=>lure.setHelperPoint(helper(),plan.field78,plan.field7c);
  function* finish(){const goal=yield* m(0xc),target=goal.field14;v(0x8a8,target,empty(),1,0);yield* m(0x54);}
  const action=(id,first,second)=>vTask(0x6e0,id,0,first,second,1);
  if(plan.field34===0){plan.field34=1;if(plan.field28===1){yield* jump(4);return;}}
  const phase=plan.field38;
  switch(phase>>>0<=64?MAP.get(phase)??16:16){
   case 0:if(!low(v(0x934))){yield* m(0x58);return;}yield* action(0x92,plan.field14,s.field4aec);break;
   case 1:yield* finish();return;
   case 2:{
    if(world.nativeSceneOptions?world.nativeSceneOptions.mouseHolesClosed(world.global66a820):shell().flag3ef!==0){yield* jump(56);return;}
    const point={get field0(){return plan.field70;},set field0(x){plan.field70=x;},get field4(){return plan.field74;},set field4(y){plan.field74=y;}};
    if(!low(v(0x93c,point))||!low(v(0x934))){yield* m(0x58);return;}
    const start=centre();plan.field78=start.x;plan.field7c=start.y;v(0x740);
    const sprite=s.field4aec;createNativeReferenceLink(world).assign(s.field3dd8,nil(sprite)?null:sprite);s.flag3d71=0;
    if(signed(plan.field70)<centre().x){s.field3d60=-96;s.field3d64=-32;}else{s.field3d60=32;s.field3d64=96;}
    yield* vTask(0x6b4,plan.field70,plan.field74);v(0x3c8);break;
   }
   case 3:plan.field4c=0;yield* action(0x93,plan.field14,plan.field24);break;
   case 4:plan.field4c=0;restore();v(0x740);s.flag3d71=0;s.field3d68=64;s.field3d84=6;s.field3d5c=Math.trunc(signed(s.field3e04)/3)|0;yield* vTask(0x6b8,s.field4aec);break;
   case 5:if(v(0x33c,plan.field14)===actor)break;yield* m(0x58);return;
   case 6:plan.field4c=0;plan.field58=0;v(0x678,0x4e,0);break;
   case 7:plan.field4c=0;yield* action(7,plan.field14,plan.field24);break;
   case 8:{
    const at=signed(plan.field70),inside=at<centre().x?signed(v(0x328,{},actor).field0)<=at:signed(v(0x328,{},actor).field8)>=at;
    if(inside)break;plan.field58=(plan.field58+1)|0;if(plan.field58>=4)break;yield* jump(20);return;
   }
   case 9:plan.field4c=0;yield* action(0x95,plan.field14,plan.field24);break;
   case 10:if(low(v(0x938,0))){yield* jump(28);return;}
    // falls into phase26
   case 12:if(plan.field40>=signed(v(0x40c,1,45,15))){yield* m(0x58);return;}yield* jump(24);return;
   case 11:yield* jump(28);return;
   case 13:plan.field4c=0;yield* action(0x1c,plan.field14,plan.field24);break;
   case 14:plan.field4c=0;restore();v(0x740);s.flag3d71=0;s.field3d68=64;yield* vTask(0x6b8,s.field4aec);break;
   case 15:plan.field4c=0;yield* action(0x94,s.field4aec,plan.field24);break;
   case 17:yield* finish();return;
   case 18:yield* m(0x58);return;
  }
  if(saved!==plan.field4)return;
  if(plan.field38%4===1){restore();if(low(v(0x938,1))){yield* finish();return;}}
  const remainder=plan.field38%4;if(remainder===2){plan.field34=5;yield* m(0x50,plan);}else if(remainder===3)yield* m(0x58);
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,ownerVirtual:owner,ownerVirtualTask:ownerTask};
}
