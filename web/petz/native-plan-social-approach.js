import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativePetCaseZSort} from './native-pet-case-z-sort.js';
import {createNativePlanGoToSprite} from './native-plan-go-to-sprite.js';
import {createNativePetVocalizationSelection} from './native-pet-vocalization-selection.js';
import {createNativePetAlertActions} from './native-pet-alert-actions.js';
import {createNativePetState} from './native-pet-state.js';
import {createNativeGoalTargetTypes} from './native-goal-target-types.js';
import {createNativePetStateVirtuals} from './native-pet-state-virtuals.js';
import {createNativeFudgerControls} from './native-fudger-controls.js';
import {createNativePetSleepTogetherGeometry} from './native-pet-sleep-together-geometry.js';
import {createNativePetLocomotionVirtuals} from './native-pet-locomotion-virtuals.js';
import {createNativePetMatePoint} from './native-pet-mate-point.js';
import {createNativePetGoalTargetInfo} from './native-pet-goal-target-info.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {normalizePetzAngle} from './motion.js';
import {randomSample} from './goal-selection.js';
// Plan30,55a6f0..55af77. Shared native phase table55af78/55afb8.
export function createNativePlanSocialApproach(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native social approach requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native social approach requires synchronous ${n}.`);return r;};
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),low=x=>(Number(x)&255)!==0,fallback=createNativePlanGoToSprite(world);
 // Pet+3c8 is 4b7590 (four fudger aims); Pet+6c0 is 4f4a30 (look); Pet+63c is 4f3900: retarget +4b10, store +3c8c/+4b30/+3c90, +84(0,5), state71.
 function* ownerTask(a,t,slot,...args){if(world.invokeNativeSocialApproachVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeSocialApproachVirtual',a,t,slot,...args));if(known(t)&&(slot===0x330||slot===0xf8))return yield* resolveNativeTaskResultTask(createNativePetCaseZSort(world).invoke(a,t,slot,...args));if(known(t)){if(slot===0x26c)return createNativeGoalTargetTypes(world).invoke(a,t,slot,...args);if(slot===0x3ac)return createNativePetStateVirtuals(world).invoke(a,t,slot,...args);if(slot===0x3c8){const c=createNativeFudgerControls(a,world);for(const [offset,rate] of [[0x6e8,30],[0x630,30],[0x858,-40],[0x7a0,-40]])c.setAimTarget(offset,rate);return;}if(slot===0x3e0)return createNativePetSleepTogetherGeometry(world).invoke(a,t,slot,...args);if(slot===0x68c)return createNativePetLocomotionVirtuals(world).invoke(a,t,slot,...args);if(slot===0x8f4)return createNativePetMatePoint(world).point(a,...args);}if(known(t)&&[0x2ec,0x760,0x3c4].includes(slot))return yield* resolveNativeTaskResultTask(createNativePetVocalizationSelection(world).child(a,t,slot,...args));if(known(t)&&slot===0x6c0)return yield* resolveNativeTaskResultTask(createNativePetAlertActions(world).invoke(a,t,slot,...args));if(known(t)&&slot===0x63c){const s=a.execution;createNativeReferenceLink(world).assign(s.field4b10,args[0]===0?null:args[0]);s.field3c8c=args[1];s.field4b30=args[2];s.flag3c90=args[3]&0xff;owner(a,s.field0,0x84,0,5);return yield* createNativePetState(a,world).newStateTask(71);}return yield* resolveNativeTaskResultTask(fallback.ownerVirtualTask(a,t,slot,...args));}
 const owner=(...args)=>runNativeSynchronousTask(ownerTask(...args));
 function* managerTask(a,slot,...args){const m=a.execution.field3d50;return world.invokeNativeSocialApproachManagerVirtual===undefined?yield* fallback.managerVirtualTask(a,m,m.field0,slot,...args):yield* resolveNativeTaskResultTask(call('invokeNativeSocialApproachManagerVirtual',a,m,m.field0,slot,...args));}
 function edge(shell,offset){const heap=nativeRuntimeMemoryFor(shell);if(heap){const bytes=heap.bytes(shell,offset,4);return new DataView(bytes.buffer,bytes.byteOffset,4).getInt32(0,true);}if(typeof shell.field2ac==='object')return shell.field2ac[['left','top','right','bottom'][(offset-0x2ac)/4]];return shell['field'+offset.toString(16)];}
 function* executeTask(input,p){
  const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),heap=nativeRuntimeMemoryFor(actor)??nativeRuntimeMemoryFor(actor.execution);
  if(!heap)throw Error('Native social approach requires shared actor.');const bytes=call('getNativeSocialApproachStackBytes',56);if(!(bytes instanceof Uint8Array)||bytes.length!==56)throw Error('Native social approach requires56 automatic bytes.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),s=actor.execution,links=createNativeReferenceLink(world),id=p.field4;
  const vTask=(slot,...args)=>ownerTask(actor,s.field0,slot,...args),v=(slot,...args)=>owner(actor,s.field0,slot,...args),m=(slot,...args)=>managerTask(actor,slot,...args),point=()=>views.record(0,8),empty=()=>('global66acf8'in world)?world.global66acf8:call('getNativeNullSprite'),shell=()=>call('getShlGlobals'),sample=()=>randomSample(()=>call('nextRandom'))>>2;
  const move=(target,out,x,y)=>owner(target,target.execution.field0,0x38,out,x,y);
  const pair=()=>{const out=point();out.field0=1;out.field4=0;const peer=p.field24,table=s.field0,guid=nativeRuntimeMemoryFor(peer).bytes(peer.execution,0x39b4,16);createNativePetGoalTargetInfo(world).pair(owner(actor,table,0x2ec),guid,out);if(out.field0===0)v(0x3c8);};
  const complete=function*(){const goal=yield* m(0xc),table=s.field0,target=goal.field14,nullTarget=empty();owner(actor,table,0x8a8,target,nullTarget,1,0);yield* m(0x54);};
  function* finish(){if(id!==p.field4)return;if(p.field38%4===1&&(low(v(0x358,p.field24))||low(v(0x330,p.field24))||p.field24.execution.flag3e0c)){yield* m(0x58);return;}const phase=p.field38%4;if(phase===2){p.field34=5;yield* m(0x50,p);}else if(phase===3)yield* m(0x58);}
  function* body(){
   if(p.field34===0){p.field34=1;v(0x84,0,5);p.field58=0;p.flag6c=Number(p.field30>=100);if(p.field28===0){yield* m(0x68,p,40);return;}}
   switch(p.field38){
    case 0:pair();v(0x740);s.flag3d71=0;s.field3d5c=s.field3e04;s.field3d68=32;(yield* vTask(0x6b8,p.field24));break;
    case 4:(yield* vTask(0x720,p.field24,1,0));s.field303c=4;break;
    case 5:if(v(0x728,p.field24)===71){v(0x84,1,5);if(p.flag6c)yield* complete();else yield* m(0x68,p,20);return;}if(p.field58>3){yield* m(0x58);return;}break;
    case 6:p.field58=(p.field58+1)|0;yield* m(0x68,p,4);return;
    case 20:{const rect=views.record(0,16),peer=p.field24;owner(peer,peer.execution.field0,0x8f4,rect);const distance=p.field30===-2?10:p.field30,table=s.field0,angle=owner(actor,table,0x374,p.field24);const out=owner(actor,table,0x3e0,views.record(16,8),rect.field0,rect.field4,angle,0,distance,0);rect.field0=out.field0;rect.field4=out.field4;move(s.field4aec,views.record(24,8),out.field0,out.field4);v(0x740);s.field3d68=32;s.flag3d71=0;links.assign(s.field3dd8,p.field24);if(low(v(0x350))){const peerOn=low(v(0x354,p.field24,1));if(low(v(0x354,actor,1))!==peerOn)s.flag3d74=1;}(yield* vTask(0x6b8,s.field4aec));s.field3d6c=2;s.field303c=4;break;}
    case 24:{p.field4c=0;v(0x3ac);(yield* vTask(0x68c,p.field24));v(0x744);const ball=v(0xe8,10);s.field3cb0=ball;s.field3c78=ball;if(p.field30===-2){const peer=p.field24,table=peer.execution.field0,b=owner(peer,table,0xe8,16),out=point();owner(peer,table,0xf8,out,b);if(v(0x374,p.field24)>0){s.field3c80=40;out.field0=(out.field0+15)|0;}else{s.field3c80=-40;out.field0=(out.field0-15)|0;}move(s.field4aec,views.record(32,8),out.field0,out.field4);const target=p.field24;links.assign(s.field3b7c,target);s.field3b8c=target===null||target===0?-1:3;}else s.field3c80=120+sample()%17;s.field3c70=20;const table=s.field0,peer=p.field24;(yield* ownerTask(actor,table,0x654,peer,owner(actor,table,0xe8,29)));break;}
    case 27:yield* m(0x68,p,20);return;
    case 28:yield* complete();return;
    case 40:{const out=point();if(!low(v(0x544,out))){yield* m(0x68,p,44);return;}v(0x740);links.assign(s.field3dd8,p.field24);(yield* vTask(0x6b4,out.field0,out.field4));break;}
    case 44:pair();v(0x740);s.flag3d71=0;s.field3d5c=s.field3e04<<1;links.assign(s.field3dd8,p.field24);(yield* vTask(0x6b8,p.field24));break;
    case 48:{const rect=views.record(0,16);v(0x328,rect,actor);let angle;const mode=p.field2c===2;if(p.field30===-2){const first=shell(),second=shell(),left=edge(first,0x2ac),right=edge(first,0x2b4),otherLeft=edge(second,0x2ac),mid=(Math.trunc(((right-left)|0)/2)+otherLeft)|0;const threshold=Number(rect.field0>mid);angle=sample()%100<threshold?32:-32;}else if(((edge(shell(),0x2b4)-rect.field8)|0)<s.field3e04&&!mode)angle=64;else if(((rect.field0-edge(shell(),0x2ac))|0)<s.field3e04&&!mode)angle=-64;else angle=normalizePetzAngle((v(0x31c,actor,p.field24)+128)|0);let delta=(angle-v(0x374,actor))|0;if(delta<0)delta=(-delta)|0;if(delta<25){yield* m(0x68,p,52);return;}(yield* vTask(0x65c,angle));if(id!==p.field4)return;v(0x6c0,p.field24);s.field303c=4;break;}
    case 51:if(p.field40>10)yield* m(0x58);else yield* m(0x68,p,48);return;
    case 52:{const out=views.record(40,16);v(0x760,p.field24,out,0);let action;if(!low(out.flag4)){action=1;v(0x3c4);}else action=out.field0<=25?468:266;p.field58=0;(yield* vTask(0x63c,p.field24,p.field2c,action,1));break;}
    case 53:if(low(v(0x26c,p.field24))&&(yield* managerTask(p.field24,0xc)).field44!==p.field4)p.field58=(p.field58+1)|0;if(p.field58>5){yield* m(0x58);return;}break;
    case 56:yield* complete();return;
   }
   yield* finish();
  }
  try{yield* body();heap.releaseStackStorage(raw);}catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 return{execute:(...args)=>runNativeSynchronousTask(executeTask(...args)),executeTask,ownerVirtual:owner,ownerVirtualTask:ownerTask};
}
