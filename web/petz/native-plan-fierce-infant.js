import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativePlanFollowSprite} from './native-plan-follow-sprite.js';
import {createNativePlanPickUpSprite} from './native-plan-pick-up-sprite.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativeReferenceLink,constructNativeSpriteReference} from './native-reference-link.js';
import {createNativeGoalInsertion} from './native-goal-insertion.js';
import {createNativeGoalTokens} from './native-petting-cleanup.js';
import {createNativePetGoalNotification} from './native-pet-goal-notification.js';
import {createNativeFudgerControls} from './native-fudger-controls.js';
import {createNativePetStateVirtuals} from './native-pet-state-virtuals.js';
import {nativePetTokenArray} from './native-pet-manager-storage.js';
import {normalizePetzAngle} from './motion.js';
import {createNativePetCaseZSort} from './native-pet-case-z-sort.js';
import {createNativePlanMaltoScript} from './native-plan-malto-script.js';
// Plan28 fierceInfant/table5bea68. Complete559d20..55a30c; byte map55a358 sends
// phases0..58 to eighteen handlers at55a310. Status0 with +28==1 inserts Goal27
// (two self references, the current goal's +38 priority) into the partner.
export function createNativePlanFierceInfant(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native fierceInfant plan requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native fierceInfant plan requires synchronous ${n}.`);return r;},known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),low=x=>(Number(x)&255)!==0,base=createNativePlanFollowSprite(world),managers=createNativePlanPickUpSprite(world);
 const empty=()=>'global66acf8'in world?world.global66acf8:call('getNativeNullSprite');
 // Pet+3c0 4b7530 zeroes aims +6e8/+630; +3c8 4b7590 sets +6e8/+630 to30 and
 // +858/+7a0 to-40; +6e4 is MaltoScript's action setup4f5060.
 function route(a,t,slot,args){
  if(slot===0x38&&!known(t))return{value:createNativePetStateVirtuals(world).target(a,slot,...args)};
  if(!known(t))return null;
  if(slot===0xf8||slot===0x330)return{value:createNativePetCaseZSort(world).invoke(a,t,slot,...args)};
  if(slot===0x3b8)return{value:createNativePetStateVirtuals(world).invoke(a,t,slot,...args)};
  if(slot===0x3c0||slot===0x3c8){const c=createNativeFudgerControls(a,world);for(const [offset,rate] of slot===0x3c0?[[0x6e8,0],[0x630,0]]:[[0x6e8,30],[0x630,30],[0x858,-40],[0x7a0,-40]])c.setAimTarget(offset,rate);return{value:undefined};}
  return null;
 }
 function owner(a,t,slot,...args){if(world.invokeNativeFierceInfantPlanVirtual!==undefined)return call('invokeNativeFierceInfantPlanVirtual',a,t,slot,...args);const r=route(a,t,slot,args);if(r)return r.value;if(known(t)&&slot===0x6e4)return createNativePlanMaltoScript(world).owner(a,t,slot,...args);return base.ownerVirtual(a,t,slot,...args);}
 function* ownerTask(a,t,slot,...args){if(world.invokeNativeFierceInfantPlanVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeFierceInfantPlanVirtual',a,t,slot,...args));const r=route(a,t,slot,args);if(r)return r.value;if(known(t)&&slot===0x6e4)return yield* createNativePlanMaltoScript(world).ownerVirtualTask(a,t,slot,...args);return yield* resolveNativeTaskResultTask(base.ownerVirtualTask(a,t,slot,...args));}
 function* managerTask(actor,m,t,slot,...args){if(world.invokeNativeFierceInfantPlanManagerVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeFierceInfantPlanManagerVirtual',m,t,slot,...args));if(slot===0x10&&t?.address===0x5bf1ec)return yield* createNativeGoalInsertion(actor,world).addGoalTask(m,...args);return yield* resolveNativeTaskResultTask(managers.managerVirtualTask(actor,m,t,slot,...args));}
 // The partner's own current goal through its manager+c.
 function peerGoal(peer){const manager=peer.execution.field3d50;if(world.invokeNativeFierceInfantPlanManagerVirtual!==undefined)return call('invokeNativeFierceInfantPlanManagerVirtual',manager,manager.field0,0xc);return manager.field0?.address===0x5bf1ec?nativePetTokenArray(manager.field14,'goal')[0]:call('invokeUnknownNativeFierceInfantPlanManagerVirtual',manager,manager.field0,0xc);}
 function* executeTask(input,plan){
  const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),heap=nativeRuntimeMemoryFor(actor);
  if(!heap)throw Error('Native fierceInfant plan requires shared actor.');
  const s=actor.execution,saved=plan.field4,raw=heap.registerStackStorage(new Uint8Array(0x180)),views=createNativeHeapRecordViews(heap,raw),links=createNativeReferenceLink(world),notifications=createNativePetGoalNotification(world);
  let argsRaw=null,activeArgs=[],goal=null;
  const v=(slot,...args)=>owner(actor,s.field0,slot,...args),m=(slot,...args)=>{const receiver=s.field3d50;return managerTask(actor,receiver,receiver.field0,slot,...args);},jump=phase=>m(0x68,plan,phase);
  const point=views.record(0,8),drawn=views.record(8,8),rect=views.record(16,16);
  function* action(id){const second=plan.field24,first=plan.field14,table=s.field0;yield* ownerTask(actor,table,0x6e0,id,0,first,second,1);}
  function* insertPartnerGoal(){
   const peer=plan.field24,otherManager=peer.execution.field3d50,current=yield* m(0xc);
   argsRaw=heap.registerStackStorage(new Uint8Array(32));const av=createNativeHeapRecordViews(heap,argsRaw);for(let i=0;i<32;i+=4)av.pointers.add(i);const second=av.record(16,16),first=av.record(0,16);
   constructNativeSpriteReference(second);activeArgs.push(second);links.assign(second,actor);constructNativeSpriteReference(first);activeArgs.push(first);links.assign(first,actor);
   const priority=current.field38,token=notifications.projectGoal(views,0x40);createNativeGoalTokens(actor,world).constructParameterizedGoal(token,27,priority,first,second,0,0,0);activeArgs=[];goal=token;heap.releaseStackStorage(argsRaw);argsRaw=null;
   yield* managerTask(actor,otherManager,otherManager.field0,0x10,token);goal=null;notifications.destroyGoal(token);
  }
  function* complete(){const current=yield* m(0xc),target=current.field14;v(0x8a8,target,empty(),1,0);yield* m(0x54);}
  function* body(){
   if(plan.field34===0){plan.field34=1;if(plan.field28!==1){yield* jump(52);return;}yield* insertPartnerGoal();}
   switch(plan.field38){
    case 0:plan.field58=0;v(0x720,plan.field24,489,0);break;
    case 1:{if(peerGoal(plan.field24).field44===plan.field4){yield* jump(4);return;}if(plan.field40>15){yield* m(0x58);return;}break;}
    case 2:yield* jump(0);return;
    case 4:{v(0x740);s.flag3d71=0;s.field3d5c=s.field3e04;s.field3d68=32;s.field303c=4;const target=plan.field14,table=s.field0;yield* ownerTask(actor,table,0x6b8,target);break;}
    case 8:{
     plan.field4c=0;v(0x744);createNativeFudgerControls(actor,world).setFudgerNow(0x20c8,100);
     const helper=s.field4aec,near=v(0x318,point,plan.field14),x=near.field0,y=near.field4;owner(helper,helper.execution.field0,0x38,drawn,x,y);
     s.field3cb0=v(0xe8,24);v(0x328,rect,actor);
     const angle=normalizePetzAngle((v(0x31c,actor,plan.field14)+0x80)|0),heading=v(0x374,actor);let diff=(angle-heading)|0;if(diff<0)diff=(-diff)|0;if(diff>25)s.field3c80=angle;
     v(0x654,s.field4aec,-1);break;
    }
    case 11:yield* jump(4);return;
    case 12:v(0x3c0);yield* action(465);break;
    case 16:v(0x3c8);yield* action(465);break;
    case 24:{s.flag4b8a=1;v(0x3ac);const target=plan.field14,table=s.field0;yield* ownerTask(actor,table,0x6e0,86,0,target,empty(),1);break;}
    case 28:yield* action(510);break;
    case 32:{
     v(0x744);const peer=plan.field24,ball=owner(peer,peer.execution.field0,0xe8,16),at=owner(peer,peer.execution.field0,0xf8,point,ball);
     let x=at.field0;if(v(0x374,peer)>0){s.field3c80=40;x=(x+15)|0;}else{s.field3c80=-40;x=(x-15)|0;}point.field0=x;
     const helper=s.field4aec;owner(helper,helper.execution.field0,0x38,drawn,x,point.field4);v(0x654,s.field4aec,-1);break;
    }
    case 36:{const peer=plan.field24,table=s.field0;yield* ownerTask(actor,table,0x6e4,351,352,0,peer);break;}
    case 48:yield* complete();return;
    case 52:{v(0x3b8);v(0x740);s.flag3d71=1;s.field3d5c=Math.trunc(s.field3e04/2)|0;const peer=plan.field24;s.field3db0=owner(peer,peer.execution.field0,0xe8,17);s.field3d68=32;const target=plan.field24,table=s.field0;yield* ownerTask(actor,table,0x6b8,target);break;}
    case 56:yield* action(432);break;
    case 57:{const g=peerGoal(plan.field24);if(g.field44===plan.field4&&g.field78>=36){v(0x84,0,5);yield* jump(36);return;}break;}
    case 58:yield* jump(52);return;
   }
   if(saved!==plan.field4)return;
   if(plan.field38%4===1){
    if(low(v(0x358,plan.field14))||low(v(0x330,plan.field24))||low(plan.field24.execution.flag3e0c)){yield* m(0x58);return;}
    if(peerGoal(plan.field24).field44!==plan.field4){yield* m(0x58);return;}
   }
   const remainder=plan.field38%4;
   if(remainder===2){plan.field34=5;yield* m(0x50,plan);}else if(remainder===3)yield* m(0x58);
  }
  try{yield* body();}catch(error){if(Number.isInteger(error?.nativeCode)){for(const r of activeArgs.reverse())links.destroy(r,0);if(argsRaw)heap.releaseStackStorage(argsRaw);if(goal)notifications.destroyGoal(goal);heap.releaseStackStorage(raw);}throw error;}
  heap.releaseStackStorage(raw);
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,ownerVirtual:owner,ownerVirtualTask:ownerTask};
}
