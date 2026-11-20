import {isNativeFrameActorTable} from './native-world-frame-actor-drawing.js';
import {NATIVE_MOUSE_SPRITE_TABLES} from './native-mouse-sprite-construction.js';
import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativePetEventInsertion} from './native-pet-event-insertion.js';
import {createNativeScriptSpriteScreensaver} from './native-script-sprite-screensaver.js';
import {createNativeSpriteHolderQuery} from './native-sprite-holder-query.js';
import {createNativeGoalManagerPlanControl} from './native-goal-manager-plan-control.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeActionResets} from './native-action-resets.js';
import {createNativePetGoalDispatch} from './native-pet-goal-dispatch.js';
import {createNativePlanCatMoment} from './native-plan-cat-moment.js';
import {createNativePetLocomotionVirtuals} from './native-pet-locomotion-virtuals.js';
import {createNativePetGoalNotification} from './native-pet-goal-notification.js';
import {createNativePetSocialObjects} from './native-pet-social-objects.js';
import {createNativeReferenceLink} from './native-reference-link.js';
// Plan90 ssBringProp,56a2e0..56a940. Native phase table at56a940/56a968.
export function createNativePlanSSBringProp(world){
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),nil=x=>x===null||x===0;
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native ssBringProp plan requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native ssBringProp plan requires synchronous ${n}.`);return r;};
 // An owner virtual no router here answers stops the game naming the slot and the receiver's table: its module with ':'
 // for the folder's slash and no extension, which the error report's cleaning would cut (browser-error-report.js).
 const where=t=>t?.module?.container?`${t.module.container.replace(/\.[^./]*$/,'').replace('/',':')} rva0x${(t.rva>>>0).toString(16)}`:`0x${(Number(t?.address)>>>0).toString(16)}`;
 const unknown=(a,t,s,...args)=>{if(typeof world.invokeUnknownNativeSSBringPropOwnerVirtual!=='function')throw Error(`Native ssBringProp plan requires invokeUnknownNativeSSBringPropOwnerVirtual (slot 0x${s.toString(16)}, table ${where(t)}).`);return call('invokeUnknownNativeSSBringPropOwnerVirtual',a,t,s,...args);};
 const edge=(s,o)=>{const h=nativeRuntimeMemoryFor(s);if(h){const b=h.bytes(s,o,4);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);}return s['field'+o.toString(16)];};
 const shell=()=>world.getShlGlobals===undefined?call('getShell'):call('getShlGlobals'),empty=()=>('global66acf8'in world?world.global66acf8:call('getNativeNullSprite'));
 function owner(a,t,s,...args){if(world.invokeNativeSSBringPropOwnerVirtual!==undefined)return call('invokeNativeSSBringPropOwnerVirtual',a,t,s,...args);if(world.callNativePetGoalOwnerVirtual!==undefined)return call('callNativePetGoalOwnerVirtual',a,s,...args);if(known(t)){if(s===0x790)return createNativePetEventInsertion(world).invoke(a,t,s,...args);if(s===0x3a4||s===0x3fc||s===0x400||s===0x678)return createNativeScriptSpriteScreensaver(world).invoke(a,t,s,...args);if(s===0x36c)return Number(owner(a,a.execution.field0,0x100)===args[0]);if(s===0x100)return createNativeSpriteHolderQuery(world).child(a,t,s,...args);if(s===0x740)return createNativeActionResets(a,world).resetLocomoteVariables();if(s===0x6b4)return createNativePetGoalDispatch(world).locomoteToPoint(a,...args);if(s===0x328)return createNativePetLocomotionVirtuals(world).invoke(a,t,s,...args);if(s===0x8a8)return createNativePetGoalNotification(world).invoke(a,t,s,...args);}if(s===0x18c)return createNativePetSocialObjects(world).actorVirtual(a,t,s,...args);if(s===0xc&&isNativeFrameActorTable(t))return Number(known(t)||t===NATIVE_MOUSE_SPRITE_TABLES.root||t?.address===0x5b7648); /*GetIsChrz: CharacterSprite 4cfdb0 for the pets, the Mouse and CharacterSprite, 4b2670 for every other class (a toy PickUpSprite's clearSpecialTarget asks)*/return unknown(a,t,s,...args);}
 function* ownerTask(a,t,s,...args){if(world.invokeNativeSSBringPropOwnerVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeSSBringPropOwnerVirtual',a,t,s,...args));if(world.callNativePetGoalOwnerVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('callNativePetGoalOwnerVirtual',a,s,...args));if(known(t)){if(s===0x790)return yield* resolveNativeTaskResultTask(createNativePetEventInsertion(world).invoke(a,t,s,...args));if(s===0x3a4||s===0x3fc||s===0x400||s===0x678)return yield* resolveNativeTaskResultTask(createNativeScriptSpriteScreensaver(world).invokeTask(a,t,s,...args));if(s===0x36c)return yield* resolveNativeTaskResultTask(Number(owner(a,a.execution.field0,0x100)===args[0]));if(s===0x100)return yield* resolveNativeTaskResultTask(createNativeSpriteHolderQuery(world).child(a,t,s,...args));if(s===0x740)return yield* resolveNativeTaskResultTask(createNativeActionResets(a,world).resetLocomoteVariables());if(s===0x6b4)return yield* resolveNativeTaskResultTask(createNativePetGoalDispatch(world).locomoteToPointTask(a,...args));if(s===0x328||s===0x544||s===0x31c||s===0x374)return yield* resolveNativeTaskResultTask(createNativePetLocomotionVirtuals(world).invoke(a,t,s,...args));if(s===0x8a8)return yield* resolveNativeTaskResultTask(createNativePetGoalNotification(world).invoke(a,t,s,...args));}if(s===0x18c)return yield* resolveNativeTaskResultTask(createNativePetSocialObjects(world).actorVirtual(a,t,s,...args));if(s===0xc&&isNativeFrameActorTable(t))return owner(a,t,s);return yield* resolveNativeTaskResultTask(unknown(a,t,s,...args));}
 function* managerTask(a,m,t,s,...args){if(world.invokeNativeSSBringPropManagerVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeSSBringPropManagerVirtual',a,m,t,s,...args));if(t?.address===0x5bf1ec&&s===0x68&&world.callNativePetManagerVirtual===undefined)return yield* createNativeGoalManagerPlanControl(world).jumpTask(m,...args);return yield* createNativePlanCatMoment(world).managerVirtualTask(a,m,t,s,...args);}
 const manager=(...args)=>runNativeSynchronousTask(managerTask(...args));
 function* executeTask(input,plan){
  function* vTask(slot,...args){return yield* ownerTask(actor,actor.execution.field0,slot,...args);}

  const actor=known(input?.execution?.field0)?input:call('castNativeGoalOwnerToPet',input),heap=nativeRuntimeMemoryFor(actor);if(!heap)throw Error('Native ssBringProp plan requires shared heap actor.');
  const raw=heap.registerStackStorage(new Uint8Array(52)),views=createNativeHeapRecordViews(heap,raw),state=plan.field34,id=plan.field4;
  const v=(s,...a)=>owner(actor,actor.execution.field0,s,...a),m=function*(s,...a){const managerObject=actor.execution.field3d50;return yield* managerTask(actor,managerObject,managerObject.field0,s,...a);};
  const half=x=>((x-(x>>31))|0)>>1;
  function sample(fn){const r=fn.call(world);if(r?.then||!Number.isInteger(r)||r<0||r>32767)throw Error('Native ssBringProp plan requires CRT random sample.');return r>>2;}
  function range(lo,hi){const span=(hi-lo)|0;if(span<=0)return lo;const fn=world.nextRandom;if(typeof fn!=='function')throw Error('Native ssBringProp plan requires nextRandom.');return (lo+sample(fn)%((span+1)|0))|0;}
  function* offscreenTask(){v(0x740);const random=world.nextRandom;if(typeof random!=='function')throw Error('Native ssBringProp plan requires nextRandom.');actor.execution.flag3d70=Number(sample(random)%100<25);if(sample(random)%100<50){const y=sample(random)%100<50?(edge(shell(),0x2b0)-1000)|0:(edge(shell(),0x2b8)+1000)|0;const first=shell(),table=actor.execution.field0,second=shell(),right=edge(second,0x2b4),left=edge(first,0x2ac);const x=range(left,right);(yield* ownerTask(actor,table,0x6b4,x,y));}else{const x=sample(random)%100<50?(edge(shell(),0x2ac)-1000)|0:(edge(shell(),0x2b4)+1000)|0;const first=shell(),table=actor.execution.field0,second=shell(),bottom=edge(second,0x2b8),top=edge(first,0x2b0);const y=range(top,bottom);(yield* ownerTask(actor,table,0x6b4,x,y));}}
  function overlaps(offset){const captured=shell(),rect=v(0x328,views.record(offset,16),actor);return edge(captured,0x2ac)<rect.field8&&edge(captured,0x2b0)<rect.fieldc&&edge(captured,0x2b4)>rect.field0&&edge(captured,0x2b8)>rect.field4;}
  function* centerTask(){v(0x740);const a=shell(),b=shell(),c=shell(),d=shell(),e=shell(),width1=(edge(e,0x2b4)-edge(e,0x2ac))|0,f=shell(),g=shell(),width2=(edge(g,0x2b4)-edge(g,0x2ac))|0,h=shell();const top1=edge(a,0x2b0),height1=(edge(a,0x2b8)-top1)|0,table=actor.execution.field0;const upper=(half(height1)+edge(b,0x2b0)+100)|0,origin=edge(c,0x2b0),height2=(edge(c,0x2b8)-origin)|0,lower=(half(height2)+edge(d,0x2b0)-100)|0;const y=range(lower,upper);const right=(half(width1)+edge(f,0x2ac)+100)|0,left=(half(width2)+edge(h,0x2ac)-100)|0;const x=range(left,right);(yield* ownerTask(actor,table,0x6b4,x,y));}
  function* finish(){if(plan.field4!==id)return;const phase=plan.field38%4;if(phase===2){plan.field34=5;yield* m(0x50,plan);}else if(phase===3)yield* m(0x58);}
  function* body(){if(state===0){const value=plan.field28;plan.field34=1;if(value===0){yield* m(0x68,plan,36);return;}}
   switch(plan.field38){
    case 0:(yield* offscreenTask());break;
    case 1:if(!overlaps(20)){if(sample(()=>call('nextRandom'))%100<30){shell().field370=20;v(0x3a4);return;}const target=v(0x3fc);createNativeReferenceLink(world).assign(plan.field8,target);if(nil(plan.field14)){yield* m(0x58);return;}yield* m(0x68,plan,4);return;}break;
    case 4:(yield* centerTask());break;
    case 8:plan.field4c=12;(yield* vTask(0x678,78,0));break;
    case 12:{const target=plan.field14,table=actor.execution.field0,other=empty();owner(actor,table,0x790,21,target,other);const goal=yield* m(0xc),first=goal.field14,t=actor.execution.field0,last=empty();owner(actor,t,0x8a8,first,last,1,0);yield* m(0x54);return;}
    case 36:{if(!(Number(v(0x36c,plan.field14))&255)){yield* m(0x58);return;}const target=plan.field14;if(!nil(target)&&owner(target,target.execution.field0,0x18c,4)===100){yield* m(0x58);return;}(yield* offscreenTask());break;}
    case 37:if(!overlaps(36)){yield* m(0x68,plan,40);return;}break;
    case 38:yield* m(0x68,plan,36);return;
    case 40:{v(0x400);const goal=yield* m(0xc),target=goal.field14,table=actor.execution.field0,other=empty();owner(actor,table,0x8a8,target,other,1,0);yield* m(0x54);return;}
   }yield* finish();}
  try{yield* body();}catch(e){if(Number.isInteger(e?.nativeCode))heap.releaseStackStorage(raw);throw e;}heap.releaseStackStorage(raw);
 }
 return{execute:(...args)=>runNativeSynchronousTask(executeTask(...args)),executeTask,ownerVirtual:owner,ownerVirtualTask:ownerTask,managerVirtual:manager,managerVirtualTask:managerTask};
}
