import {nativeSamePigBunnyBreed} from './native-pigs-bunnies.js';
import {nativeAffinityCrossMateScene} from './native-affinity-rules.js';
import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativeGoalCandidateFilters} from './native-goal-candidate-filters.js';
import {createNativePlanMaltoScript} from './native-plan-malto-script.js';
import {createNativePetMatePoint} from './native-pet-mate-point.js';
import {createNativePlanNudged} from './native-plan-nudged.js';
import {createNativePlanPickUpSprite} from './native-plan-pick-up-sprite.js';
import {createNativePlanInvestigateSprite} from './native-plan-investigate-sprite.js';
import {createNativePlanGoToSprite} from './native-plan-go-to-sprite.js';
import {createNativePetState} from './native-pet-state.js';
import {createNativePetStateVirtuals} from './native-pet-state-virtuals.js';
import {createNativePetLocomotionVirtuals} from './native-pet-locomotion-virtuals.js';
import {createNativePetRestoredAdmission} from './native-pet-restored-admission.js';
import {createNativePetSleepTogetherGeometry} from './native-pet-sleep-together-geometry.js';
import {createNativePetGoalNotification} from './native-pet-goal-notification.js';
import {createNativeGoalTokens} from './native-petting-cleanup.js';
import {createNativeGoalInsertion} from './native-goal-insertion.js';
import {createNativeReferenceLink,constructNativeSpriteReference} from './native-reference-link.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {randomSample} from './goal-selection.js';
import {normalizePetzAngle} from './motion.js';
// MatePlan55f9f0..5603d0,32 handlers/76-byte phase map.376 local bytes.
export function createNativePlanMate(world){
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),nil=p=>p===null||p===0,low=x=>(Number(x)&255)!==0,half=x=>((x-(x>>31))|0)>>1,call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native mate plan requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native mate plan requires synchronous ${n}.`);return r;},base=createNativePlanNudged(world),managers=createNativePlanPickUpSprite(world),links=createNativeReferenceLink(world);
 function* ownerTask(a,t,slot,...args){if(world.invokeNativeMatePlanVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeMatePlanVirtual',a,t,slot,...args));if(known(t)){if(slot===0x930)return a.execution.flag3e14;if(slot===0x14||slot===0x18)return createNativeGoalCandidateFilters(world).child(a,t,slot,...args);if(slot===0x670){const s=a.execution,ref=s.field4b20,target=args[1];if(target!==s.field4b2c){const next=ref.field4;if(next!==ref){next.field8=ref.field8;ref.field8.field4=ref.field4;ref.field8=ref;ref.field4=ref;}ref.fieldc=target;if(!nil(target)){const head=target.field130,table=ref.field0,offset=(head.field4+0x130)|0;if(table?.address===0x5b57ec)links.link(ref,call('resolveReferenceLinkHead',target,offset));else call('linkBallStateResource',ref,table,target,offset);}}const kind=args[0],table=s.field0;s.field4b30=kind;owner(a,table,0x84,0,5);return yield* createNativePetState(a,world).newStateTask(72);}if(slot===0x690){owner(a,a.execution.field0,0x84,0,5);return yield* createNativePetState(a,world).newStateTask(11);}if(slot===0x6e4)return yield* createNativePlanMaltoScript(world).ownerVirtualTask(a,t,slot,...args);if(slot===0x68c)return yield* createNativePlanInvestigateSprite(world).ownerVirtualTask(a,t,slot,...args);if(slot===0x65c)return yield* createNativePlanGoToSprite(world).ownerVirtualTask(a,t,slot,...args);if(slot===0x3a0||slot===0x3ac)return createNativePetStateVirtuals(world).invoke(a,t,slot,...args);if(slot===0x368)return createNativePetLocomotionVirtuals(world).invoke(a,t,slot,...args);if(slot===0x3e0)return createNativePetSleepTogetherGeometry(world).invoke(a,t,slot,...args);if(slot===0x8f4)return createNativePetMatePoint(world).point(a,...args);}return yield* base.ownerVirtualTask(a,t,slot,...args);}
 const owner=(...args)=>runNativeSynchronousTask(ownerTask(...args));
 function manager(a,m,t,slot,...args){if(world.invokeNativeMatePlanManagerVirtual!==undefined)return call('invokeNativeMatePlanManagerVirtual',a,m,t,slot,...args);if(slot===0x10&&t?.address===0x5bf1ec)return createNativeGoalInsertion(a,world).addGoal(m,...args);return managers.managerVirtual(a,m,t,slot,...args);}
 function* managerTask(a,m,t,slot,...args){if(world.invokeNativeMatePlanManagerVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeMatePlanManagerVirtual',a,m,t,slot,...args));if(slot===0x10&&t?.address===0x5bf1ec)return yield* createNativeGoalInsertion(a,world).addGoalTask(m,...args);return yield* managers.managerVirtualTask(a,m,t,slot,...args);}
 function* executeTask(input,plan){const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeMatePlanStackBytes',376);if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==376)throw Error('Native mate plan requires376 automatic bytes.');const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),point=views.record(0,8),center=views.record(8,8),other=views.record(16,8),saved=views.record(24,4),draw=views.record(32,8),geometry=views.record(48,8),s=actor.execution,status=plan.field34;let argsRaw=null,argumentStage=false,goal=null;saved.field0=plan.field4;
  const vTask=(slot,...args)=>ownerTask(actor,s.field0,slot,...args);
  const v=(slot,...args)=>owner(actor,s.field0,slot,...args),m=(slot,...args)=>{const r=s.field3d50;return manager(actor,r,r.field0,slot,...args);},jump=function*(n){return yield* mTask(0x68,plan,n);},mTask=function*(slot,...args){const r=s.field3d50;return yield* managerTask(actor,r,r.field0,slot,...args);},peerGoal=()=>{const r=plan.field24.execution.field3d50;return manager(actor,r,r.field0,0xc);},sample=()=>randomSample(()=>call('nextRandom'))>>2,choose=()=>sample()%2===1?-64:64,empty=()=>('global66acf8'in world?world.global66acf8:call('getNativeNullSprite'));
  const crossScene=peer=>{const rules=world.nativeAffinityRules??null;return rules!==null&&nativeAffinityCrossMateScene(rules,actor,peer);};
  const abort=function*(){const peer=plan.field24;owner(peer,peer.execution.field0,0x84,0,5);yield* mTask(0x58);},shell=()=>call(world.getShlGlobals===undefined?'getShell':'getShlGlobals'),edge=(sh,o)=>{const h=nativeRuntimeMemoryFor(sh);if(h){const b=h.bytes(sh,o,4);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);}return sh['field'+o.toString(16)]??sh.field2ac[['field0','field4','field8','fieldc'][(o-0x2ac)/4]];},floor=(area,p)=>world.invokeNativeMatePlanAreaVirtual===undefined?createNativePetRestoredAdmission(world).floor(area,area.field0,p):call('invokeNativeMatePlanAreaVirtual',area,area.field0,0xbc,p);
  function centerPoint(out){const a=shell(),b=shell(),left=edge(a,0x2ac),right=edge(a,0x2b4),origin=edge(b,0x2ac),area=world.global66a820;out.field0=(half((right-left)|0)+origin)|0;const y=floor(area,out),c=shell(),d=shell(),top=edge(c,0x2b0),bottom=edge(c,0x2b8),originY=edge(d,0x2b0);return(half(((half((bottom-top)|0)+originY)|0)-y|0)+y)|0;}
  function* reciprocal(){const own=s.field3d50,target=plan.field24,table=own.field0,peer=target.execution.field3d50,current=(yield* managerTask(actor,own,table,0xc));argsRaw=heap.registerStackStorage(new Uint8Array(32));const av=createNativeHeapRecordViews(heap,argsRaw);for(let i=0;i<32;i+=4)av.pointers.add(i);const second=av.record(16,16),first=av.record(0,16);heap.writePointer(raw,28,second);constructNativeSpriteReference(second);links.assign(second,actor);argumentStage=true;heap.writePointer(raw,8,first);constructNativeSpriteReference(first);links.assign(first,actor);const priority=current.field38,token=createNativePetGoalNotification(world).projectGoal(views,56);argumentStage=false;createNativeGoalTokens(actor,world).constructParameterizedGoal(token,56,priority,first,second,0,0,0);goal=token;heap.releaseStackStorage(argsRaw);argsRaw=null;(yield* managerTask(actor,peer,peer.field0,0x10,token));goal=null;destroyNormal(token);}
  function retire(ref){const next=ref.field4;ref.field0={address:0x5a76ac};if(next!==ref){next.field8=ref.field8;ref.field8.field4=ref.field4;ref.field8=ref;ref.field4=ref;}}
  function interaction(token){token.field0={address:0x5b87c8};retire(token.field18);retire(token.field8);}
  function destroyNormal(token){token.field0={address:0x5b8830};const p=token.field40;p.field0={address:0x5b8824};retire(p.fielde4);retire(p.fieldd0);retire(p.fieldc0);p.field0={address:0x5b883c};interaction(p);token.field0={address:0x5b883c};interaction(token);}
  function* body(){if(status===0){const role=plan.field28;plan.field34=1;if(role!==1){yield* jump(52);return;}(yield* reciprocal());}
   switch(plan.field38){
    case 0:{if(low(v(0x930))){yield* abort();return;}const peer=plan.field24;if(low(owner(peer,peer.execution.field0,0x930))||(!low(v(0x14))&&!low(v(0x18))&&!nativeSamePigBunnyBreed(world,actor,peer))&&!crossScene(peer)){yield* abort();return;} /*port switch: pig with pig, bunny with bunny (native-pigs-bunnies.js); Affinity Goals (port addition): a pig or a bunny with a pet of another kind while that pair's Mate scene rule is in effect*/v(0x3a0,-1,666);v(0x740);const size=s.field3e04;s.flag3d71=0;s.field3d5c=half(size);center.field4=centerPoint(center);s.field4b94=choose();const y=center.field4;s.field3d60=64;const x=center.field0;s.field3d64=-64;const helper=s.field4aec;owner(helper,helper.execution.field0,0x38,draw,x,y);const py=center.field4,px=center.field0,table=s.field0;(yield* ownerTask(actor,table,0x6b4,px,py));break;}
    case 1:if(plan.field40>10){yield* mTask(0x58);return;}break;
    case 4:{const diff=normalizePetzAngle((v(0x374,actor)-s.field4b94)|0),absolute=diff<0?(-diff)|0:diff;if(absolute>20)(yield* vTask(0x65c,diff));else{yield* jump(8);return;}break;}
    case 8:{const peer=plan.field24,table=s.field0;(yield* ownerTask(actor,table,0x720,peer,471,1));break;}
    case 9:{const g=peerGoal(),id=g.field44,live=plan.field4;if(id===live){const phase=g.field78;if(phase>=8&&phase<20){yield* jump(12);return;}}if(plan.field40>20){yield* jump(15);return;}break;}
    case 10:yield* jump(8);return;
    case 12:{const peer=plan.field24,table=s.field0;(yield* ownerTask(actor,table,0x6e4,335,336,0,peer));break;}
    case 15:yield* abort();return;
    case 16:if(plan.field28===1){plan.flag6c=1;const angle=choose();s.field4b94=angle;plan.field24.execution.field4b94=(-angle)|0;yield* jump(24);return;}break;
    case 20:{const peer=plan.field24,table=s.field0;(yield* ownerTask(actor,table,0x720,peer,472,1));break;}
    case 21:{const g=peerGoal(),id=g.field44,live=plan.field4;if(id===live&&g.field78>=36){plan.flag6c=1;yield* jump(24);return;}break;}
    case 22:yield* jump(20);return;
    case 24:{v(0x740);const size=s.field3e04;s.field3d68=32;s.field3d5c=half(size);if(sample()%100<50)s.field3d80=5;const target=plan.field24,previous=s.field3de4,ref=s.field3dd8;if(target!==previous){if(ref.field4!==ref)links.detach(ref);ref.fieldc=target;if(!nil(target)){const header=target.field130,table=ref.field0,offset=(header.field4+0x130)|0;if(table?.address===0x5b57ec)links.link(ref,call('resolveReferenceLinkHead',target,offset));else call('linkBallStateResource',ref,table,target,offset);}}const y=centerPoint(other),size2=s.field3e04,table=s.field0;s.field3d5c=half(size2);const x=other.field0;other.field4=y;(yield* ownerTask(actor,table,0x6b4,x,y));break;}
    case 28:{const table=s.field0,angle=s.field4b94,difference=(owner(actor,table,0x374,actor)-angle)|0;if((difference<0?(-difference)|0:difference)>20)(yield* vTask(0x65c,angle));break;}
    case 30:yield* jump(40);return;
    case 40:if(plan.field28!==1){yield* jump(44);return;}{const peer=plan.field24,table=s.field0;(yield* ownerTask(actor,table,0x720,peer,472,1));}break;
    case 41:{const g=peerGoal(),id=g.field44,live=plan.field4;if(id===live&&g.field78>=44){plan.flag6c=1;yield* jump(44);return;}break;}
    case 42:yield* jump(40);return;
    case 44:{const role=plan.field28,table=s.field0;s.field4b90=role;const peer=plan.field24;yield* ownerTask(actor,table,0x670,472,peer);break;}
    case 48:{const current=yield* mTask(0xc),target=current.field14,table=s.field0;owner(actor,table,0x8a8,target,empty(),1,0);yield* mTask(0x54);return;}
    case 52:if(low(v(0x930))){yield* abort();return;}{const peer=plan.field24;if(low(owner(peer,peer.execution.field0,0x930))){yield* abort();return;}}v(0x3a0,-1,666);(yield* vTask(0x690));break;
    case 56:{const peer=plan.field24,table=s.field0;(yield* ownerTask(actor,table,0x720,peer,389,1));break;}
    case 57:{const g=peerGoal(),id=g.field44,live=plan.field4;if(id===live){const phase=g.field78;if(phase>=8&&phase<=10){yield* jump(60);return;}}if(plan.field40>25){yield* jump(15);return;}break;}
    case 58:yield* jump(56);return;
    case 60:v(0x740);{const size=s.field3e04;s.field3d68=32;s.field3d5c=size;if(sample()%100<50)s.field3d80=5;const target=plan.field24,table=s.field0;(yield* ownerTask(actor,table,0x6b8,target));}break;
    case 61:if(plan.field40>20){yield* abort();return;}break;
    case 64:v(0x740);s.field3d84=1;{const peer=plan.field24,ball=owner(peer,peer.execution.field0,0xe8,10);s.field3db0=ball;s.field3d68=32;const target=plan.field24,table=s.field0;(yield* ownerTask(actor,table,0x6b8,target));}break;
    case 68:{const peer=plan.field24;owner(peer,peer.execution.field0,0x8f4,point);const next=plan.field24,table=s.field0,angle=owner(actor,table,0x374,next),y=point.field4,x=point.field0,result=owner(actor,table,0x3e0,geometry,x,y,angle,0,15,0);point.field0=result.field0;point.field4=result.field4;const py=result.field4,px=result.field0,root=s.field0;if(low(owner(actor,root,0x368,px,py))){const area=world.global66a820;point.field4=(floor(area,point)+10)|0;}const dy=point.field4,helper=s.field4aec,dx=point.field0;owner(helper,helper.execution.field0,0x38,views.record(40,8),dx,dy);v(0x740);const last=s.field0;s.field3d68=32;s.flag3d71=0;s.field303c=4;s.flag3d7d=1;(yield* ownerTask(actor,last,0x6b8,s.field4aec));break;}
    case 72:v(0x3ac);{const peer=plan.field24,table=s.field0;(yield* ownerTask(actor,table,0x68c,peer));}v(0x744);{const ball=v(0xe8,10);s.field3cb0=ball;s.field3c78=ball;const angle=120+sample()%17,table=s.field0;s.field3c80=angle;s.field3c70=20;const peer=plan.field24,mouth=owner(actor,table,0xe8,29);(yield* ownerTask(actor,table,0x654,peer,mouth));}break;
    case 74:yield* jump(12);return;
    case 75:yield* jump(60);return;
   }
   if(saved.field0!==plan.field4)return;if(plan.field38%4===1){const g=peerGoal(),id=g.field44,live=plan.field4;if(id!==live){yield* abort();return;}}const phase=plan.field38%4;if(phase===2){plan.field34=5;yield* mTask(0x50,plan);}else if(phase===3)yield* abort();
  }
  function destroyException(token){const retire=ref=>{const next=ref.field4;ref.field0={address:0x5a76ac};if(next!==ref){next.field8=ref.field8;ref.field8.field4=ref.field4;ref.field8=ref;ref.field4=ref;}},typed=(ref,address)=>{ref.field0={address};retire(ref);};token.field0={address:0x5b8830};const p=token.field40;p.field0={address:0x5b8824};typed(p.fielde4,0x5b57ec);const ref=p.fieldd0,next=ref.field4;ref.field0={address:0x5a76ac};if(next!==ref)links.detach(ref);typed(p.fieldc0,0x5b5a3c);p.field0={address:0x5b87c8};typed(p.field18,0x5b57ec);typed(p.field8,0x5b57ec);token.field0={address:0x5b87c8};retire(token.field18);retire(token.field8);}
  try{yield* body();}catch(error){if(Number.isInteger(error?.nativeCode)){if(argumentStage)links.destroy(heap.readPointer(raw,28),0);if(argsRaw)heap.releaseStackStorage(argsRaw);if(goal)destroyException(goal);heap.releaseStackStorage(raw);}throw error;}heap.releaseStackStorage(raw);
 }
 return{execute:(...args)=>runNativeSynchronousTask(executeTask(...args)),executeTask,ownerVirtual:owner,ownerVirtualTask:ownerTask};
}
