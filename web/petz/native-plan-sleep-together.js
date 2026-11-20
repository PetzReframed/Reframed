import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativePlanGoToSprite} from './native-plan-go-to-sprite.js';
import {createNativePetStateVirtuals} from './native-pet-state-virtuals.js';
import {createNativePetCaseZSort} from './native-pet-case-z-sort.js';
import {createNativePetRestoredAdmission} from './native-pet-restored-admission.js';
import {createNativePetSleepTogetherGeometry} from './native-pet-sleep-together-geometry.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativePlanNudged} from './native-plan-nudged.js';
import {createNativePlanPickUpSprite} from './native-plan-pick-up-sprite.js';
import {createNativePetGoalNotification} from './native-pet-goal-notification.js';
import {createNativeGoalTokens} from './native-petting-cleanup.js';
import {createNativeGoalInsertion} from './native-goal-insertion.js';
import {createNativeReferenceLink,constructNativeSpriteReference} from './native-reference-link.js';
import {randomSample} from './goal-selection.js';
// Plan81/table5bef58,568150..5687ff; table568800/map56883c.
//360 locals: POINT/ball0, peer8, POINT12, savedID20, POINT24/32, GoalToken40.
export function createNativePlanSleepTogether(world){
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address);
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native sleep-together plan requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native sleep-together plan requires synchronous ${n}.`);return r;},base=createNativePlanNudged(world),managers=createNativePlanPickUpSprite(world);
 function* ownerTask(a,t,slot,...args){if(world.invokeNativeSleepTogetherPlanVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeSleepTogetherPlanVirtual',a,t,slot,...args));if(known(t)){if(slot===0x65c)return yield* createNativePlanGoToSprite(world).ownerVirtualTask(a,t,slot,...args);if(slot===0x3ac)return createNativePetStateVirtuals(world).invoke(a,t,slot,...args);if(slot===0x330||slot===0xf8)return createNativePetCaseZSort(world).invoke(a,t,slot,...args);if(slot===0x3d0||slot===0x3e0)return createNativePetSleepTogetherGeometry(world).invoke(a,t,slot,...args);}return yield* base.ownerVirtualTask(a,t,slot,...args);}
 const owner=(...args)=>runNativeSynchronousTask(ownerTask(...args));
 function manager(actor,m,t,slot,...args){if(world.invokeNativeSleepTogetherPlanManagerVirtual!==undefined)return call('invokeNativeSleepTogetherPlanManagerVirtual',actor,m,t,slot,...args);if(slot===0x10&&t?.address===0x5bf1ec)return createNativeGoalInsertion(actor,world).addGoal(m,...args);return managers.managerVirtual(actor,m,t,slot,...args);}
 function* managerTask(actor,m,t,slot,...args){if(world.invokeNativeSleepTogetherPlanManagerVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeSleepTogetherPlanManagerVirtual',actor,m,t,slot,...args));if(slot===0x10&&t?.address===0x5bf1ec)return yield* createNativeGoalInsertion(actor,world).addGoalTask(m,...args);return yield* managers.managerVirtualTask(actor,m,t,slot,...args);}
 function* executeTask(input,plan){
  const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeSleepTogetherPlanStackBytes',360);if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==360)throw Error('Native sleep-together plan requires shared actor and360 automatic bytes.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),point=views.record(0,8),saved=views.record(20,4),position=views.record(12,8),geometry=views.record(24,8),drawPoint=views.record(32,8),s=actor.execution,links=createNativeReferenceLink(world),notifications=createNativePetGoalNotification(world),status=plan.field34;saved.field0=plan.field4;let argsRaw=null,activeArgs=[],argumentOwned=false,goal=null;
  const v=(slot,...args)=>owner(actor,s.field0,slot,...args),m=(slot,...args)=>{const receiver=s.field3d50;return manager(actor,receiver,receiver.field0,slot,...args);},mTask=function*(slot,...args){const receiver=s.field3d50;return yield* managerTask(actor,receiver,receiver.field0,slot,...args);},jump=function*(n){return yield* mTask(0x68,plan,n);};
  function* notify(){const current=(yield* mTask(0xc)),target=current.field14,table=s.field0,empty='global66acf8'in world?world.global66acf8:call('getNativeNullSprite');owner(actor,table,0x8a8,target,empty,1,0);(yield* mTask(0x54));}
  function* reciprocal(){
   const ownManager=s.field3d50,peer=plan.field24,ownTable=ownManager.field0,otherManager=peer.execution.field3d50,current=(yield* managerTask(actor,ownManager,ownTable,0xc)),param2=plan.field2c,param3=plan.field30;
   argsRaw=heap.registerStackStorage(new Uint8Array(32));const av=createNativeHeapRecordViews(heap,argsRaw);for(let i=0;i<32;i+=4)av.pointers.add(i);const second=av.record(16,16),first=av.record(0,16);
   constructNativeSpriteReference(second);activeArgs.push(second);links.assign(second,actor);constructNativeSpriteReference(first);activeArgs.push(first);links.assign(first,actor);
   const priority=current.field38,token=notifications.projectGoal(views,40);argumentOwned=true;createNativeGoalTokens(actor,world).constructParameterizedGoal(token,87,priority,first,second,0,param2,param3);argumentOwned=false;activeArgs=[];goal=token;heap.releaseStackStorage(argsRaw);argsRaw=null;
   (yield* managerTask(actor,otherManager,otherManager.field0,0x10,token));goal=null;notifications.destroyGoal(token);
  }
  const sample=()=>randomSample(()=>call('nextRandom'))>>2,range=(min,max)=>{const span=(max-min)|0;return span<=0?min:((sample()%((span+1)|0))+min)|0;},shell=()=>call(world.getShlGlobals===undefined?'getShell':'getShlGlobals'),nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0;
  function edge(sh,offset){const h=nativeRuntimeMemoryFor(sh);if(h){const b=h.bytes(sh,offset,4);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);}return sh['field'+offset.toString(16)]??sh.field2ac[['field0','field4','field8','fieldc'][(offset-0x2ac)/4]];}
  function* actionTask(){const peer=plan.field24,table=s.field0,kind=plan.field2c;(yield* ownerTask(actor,table,0x6e0,kind!==0?449:446,0,peer,peer,1));}
  function assignPair(receiver,target){const st=receiver.execution,old=st.field3b88,ref=st.field3b7c;if(target!==old){const next=ref.field4;if(next!==ref){next.field8=ref.field8;ref.field8.field4=ref.field4;ref.field8=ref;ref.field4=ref;}ref.fieldc=target;if(!nil(target)){const base=target.field130,table=ref.field0,offset=(base.field4+0x130)|0;if(table?.address===0x5b57ec)links.link(ref,call('resolveReferenceLinkHead',target,offset));else call('linkBallStateResource',ref,table,target,offset);}}st.field3b8c=nil(target)?-1:3;}
  function* dockTask(){plan.field4c=40;const ball=sample()%100>=50?7:6;point.field0=ball;const opposite=ball===6?7:6,peer=plan.field24,table=s.field0,angle=owner(actor,table,0x374,peer);if(opposite===7?angle<0:angle>0)assignPair(actor,plan.field24);else assignPair(plan.field24,actor);
   const target=plan.field24;views.pointers.add(8);views.record(8,4).field0=target;const root=target.execution.field0,mapped=owner(target,root,0xe8,opposite);owner(views.record(8,4).field0,root,0xf8,position,mapped);
   const next=plan.field24,ownRoot=s.field0,offset=opposite===6?-10:10,angle2=owner(actor,ownRoot,0x374,next),y=position.field4,x=position.field0,result=owner(actor,ownRoot,0x3e0,geometry,x,y,angle2,offset,0,0);position.field0=result.field0;position.field4=result.field4;const dy=result.field4,dx=result.field0,utility=s.field4aec;owner(utility,utility.execution.field0,0x38,drawPoint,dx,dy);
   v(0x744);const ownBall=point.field0,ownTable=s.field0,id=owner(actor,ownTable,0xe8,ownBall);s.field3cb0=id;s.field3c78=id;s.field3c70=20;const jitter=range(-15,15),last=s.field0;s.field3c80=jitter;const other=plan.field24,mouth=owner(actor,last,0xe8,29);(yield* ownerTask(actor,last,0x654,other,mouth));
  }
  function* body(){
   if(status===0){const role=plan.field28;plan.field34=1;if(role===0){(yield* jump(40));return;}if(plan.field30===1){(yield* jump(8));return;}}
   switch(plan.field38){
    case 0:{v(0x740);const roll=sample(),size=s.field3e04;s.flag3d70=Number(roll%100<25);const margin=size<<1,left=shell(),right=edge(shell(),0x2b4),min=edge(left,0x2ac),x=range((min+margin)|0,(right-margin)|0),area=world.global66a820;point.field0=x;const bottom=edge(shell(),0x2b8),table=area.field0,max=(bottom-margin)|0,floor=world.invokeNativeSleepTogetherPlanAreaVirtual===undefined?createNativePetRestoredAdmission(world).floor(area,table,point):call('invokeNativeSleepTogetherPlanAreaVirtual',area,table,0xbc,point),y=range((floor+margin)|0,max),root=s.field0;point.field4=y;(yield* ownerTask(actor,root,0x6b4,point.field0,y));break;}
    case 2:{let angle=v(0x374,actor);if(angle<0)angle=(-angle)|0;if(angle<32){(yield* jump(8));return;}plan.field50=range(-32,32);break;}
    case 4:v(0x3ac);{const angle=plan.field50,table=s.field0;(yield* ownerTask(actor,table,0x65c,angle));}break;
    case 7:{const age=plan.field40,receiver=s.field3d50;(yield* managerTask(actor,receiver,receiver.field0,age>10?0x58:0x68,...(age>10?[]:[plan,4])));return;}
    case 8:if(plan.field30===1)(yield* reciprocal());else{const target=plan.field24,table=target.execution.field0,empty='global66acf8'in world?world.global66acf8:call('getNativeNullSprite'),kind=plan.field2c;owner(target,table,0x790,kind!==0?37:36,empty,actor);}(yield* actionTask());break;
    case 9:case 53:if(plan.field30===1&&!nil(v(0x33c,plan.field14))){(yield* jump(24));return;}break;
    case 12:case 28:case 56:(yield* notify());return;
    case 24:v(0x84,2,5);v(0xbc);{const second=plan.field24,first=plan.field14,table=s.field0;(yield* ownerTask(actor,table,0x6e0,510,0,first,second,1));}break;
    case 40:{const peer=plan.field24,table=s.field0;(yield* ownerTask(actor,table,0x6e0,1,0,peer,peer,1));v(0x3d0);break;}
    case 44:v(0x740);{const size=s.field3e04;s.flag3d71=0;s.field3d5c=size;s.flag3d70=1;s.field3d68=32;s.field3dac=(-size<<1);const peer=plan.field24,table=s.field0;(yield* ownerTask(actor,table,0x6b8,peer));}break;
    case 45:if(plan.field40>5){(yield* mTask(0x58));return;}break;
    case 48:(yield* dockTask());break;
    case 51:(yield* jump(44));return;
    case 52:(yield* actionTask());break;
   }
   if(saved.field0!==plan.field4)return;if(plan.field38%4===1){if(low(v(0x358,plan.field24))||low(v(0x330,plan.field24))||plan.field24.execution.flag3e0c){(yield* mTask(0x58));return;}}
   const remainder=plan.field38%4;if(remainder===2){plan.field34=5;(yield* mTask(0x50,plan));}else if(remainder===3)(yield* mTask(0x58));
  }
  //4d2690 exception destruction differs from inlined normal500900/51aaf0.
  function destroyException(token){
   const retire=ref=>{const next=ref.field4;ref.field0={address:0x5a76ac};if(next!==ref){next.field8=ref.field8;ref.field8.field4=ref.field4;ref.field8=ref;ref.field4=ref;}},typed=(ref,address)=>{ref.field0={address};retire(ref);};
   token.field0={address:0x5b8830};const p=token.field40;p.field0={address:0x5b8824};typed(p.fielde4,0x5b57ec);
   const ref=p.fieldd0,next=ref.field4;ref.field0={address:0x5a76ac};if(next!==ref)links.detach(ref);
   typed(p.fieldc0,0x5b5a3c);p.field0={address:0x5b87c8};typed(p.field18,0x5b57ec);typed(p.field8,0x5b57ec);token.field0={address:0x5b87c8};retire(token.field18);retire(token.field8);
  }
  try{yield* body();}catch(error){if(Number.isInteger(error?.nativeCode)){if(!argumentOwned)for(const ref of activeArgs.reverse())links.destroy(ref,0);if(argsRaw)heap.releaseStackStorage(argsRaw);if(goal)destroyException(goal);heap.releaseStackStorage(raw);}throw error;}heap.releaseStackStorage(raw);
 }
 return{execute:(...args)=>runNativeSynchronousTask(executeTask(...args)),executeTask,ownerVirtual:owner,ownerVirtualTask:ownerTask};
}
