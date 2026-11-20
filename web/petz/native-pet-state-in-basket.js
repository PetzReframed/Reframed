import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativePetStateEnterBasket} from './native-pet-state-enter-basket.js';
import {createNativePetStateVirtuals} from './native-pet-state-virtuals.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativePetState} from './native-pet-state.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {createNativeReferenceLink,NATIVE_SPRITE_REFERENCE_LINK_VTABLE} from './native-reference-link.js';
import {createNativePlanCatMoment} from './native-plan-cat-moment.js';
import {randomSample} from './goal-selection.js';
// State40 4f87e0..4f8b40 and State41 4f8be0..4f8db7 (exclusive).
// The pop result overwrites the owner argument. State40 additionally rewrites
// only the low byte of the entry argument; its six point cells stay distinct.
export function createNativePetStateInBasket(world){
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),low=x=>(Number(x)&255)!==0;
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native basket state requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native basket state requires synchronous ${n}.`);return r;};
 const cast=input=>known(input?.execution?.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1);
 function invoke(actor,table,slot,...args){
  if(world.invokeNativeInBasketStateVirtual!==undefined)return call('invokeNativeInBasketStateVirtual',actor,table,slot,...args);
  if(known(table)){
   if([0x3b8,0x3b0].includes(slot))return createNativePetStateVirtuals(world).invoke(actor,table,slot,...args);
   if(slot===0x38)return createNativeAlpoDrawPoint(actor,world).setDrawPoint(...args);
  }
  return createNativePetStateEnterBasket(world).invoke(actor,table,slot,...args);
 }
 const change=function*(actor,id){return world.newNativeInBasketState===undefined?yield* createNativePetState(actor,world).newStateTask(id):yield* resolveNativeTaskResultTask(call('newNativeInBasketState',actor,id));};
 function* execute40Task(input,enter,exit){
  const actor=cast(input),heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeInBasketStateStackBytes',actor,48);
  if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==48)throw Error('Native basket state requires shared actor and48 local bytes.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),args=heap.registerStackStorage(new Uint8Array(8)),argViews=createNativeHeapRecordViews(heap,args),status=argViews.record(0,4),entry=argViews.record(4,4);heap.writePointer(args,0,input);entry.field0=enter|0;
  const s=actor.execution,v=(slot,...a)=>invoke(actor,s.field0,slot,...a);let interrupted=false;
  function* body(){
   if(low(enter)){
    const type=s.field3e84;s.field4b68=0;if(type!==1)s.field3e84=2;
    const table=s.field0,action=s.field302c;heap.bytes(args)[4]=0;
    if(action===invoke(actor,table,0x8b4,24)||action===v(0x8b4,25)){
     v(0x84,2,5);v(0xbc);const mode=s.field3e84;heap.bytes(args)[4]=1;const position=s.field3e88;
     if(position>=1&&position<=3){
      const offsets=mode===3?[[32,40],[16,24],[0,8]]:[[8,0],[24,16],[40,32]],pair=offsets[position-1],target=s.field4b1c,p=invoke(target,target.execution.field0,0x248,views.record(pair[0],8));
      let y;if(position===1){y=(p.field4-(mode===3?10:20))|0;p.field4=y;}else{const x=(p.field0+(position===2?-20:20))|0;y=(p.field4-(mode===3?10:20))|0;p.field0=x;p.field4=y;}
      const x=p.field0,root=s.field0;invoke(actor,root,0x38,views.record(pair[1],8),x,y);
     }
    }
    const flag=entry.field0,root=s.field0;invoke(actor,root,0x4b8,flag);
   }
   if(low(exit)){const table=s.field0;s.flag4a7c=0;invoke(actor,table,0x4bc,0);return;}
   v(0x4bc,1);if(low(v(0x4a0,status)))return;
   if(s.field3e88===1&&v(0x4b0,s.field4b1c)){v(0x84,0,5);interrupted=true;}
   if(low(s.flag4a7c)){v(0x3b8);v(0x3b0);}
   if(!(status.field0&1))return;
   const count=(s.field4b68+1)|0,dependent=s.field4900;s.field4b68=count;
   if((dependent&65535)!==65535){yield* change(actor,42);return;}
   const rng=world.nextRandom,percent=()=>{if(typeof rng!=='function')throw Error('Native basket state requires nextRandom.');return(randomSample(()=>rng.call(world))>>2)%100;};
   if(count>2&&percent()<25&&s.field3e84!==3){if(call('getShlGlobals').field274!==0||call('getShlGlobals').field550===0){yield* change(actor,42);return;}}
   if(interrupted){yield* change(actor,41);return;}const mode=s.field3e84;
   if(mode===3){yield* change(actor,41);return;}
   if(mode!==1&&percent()<5){yield* change(actor,41);return;}
   v(0x4b8,0);v(0x4a0,status);
  }
  const release=()=>{heap.releaseStackStorage(args);heap.releaseStackStorage(raw);};try{yield* body();release();}catch(e){if(Number.isInteger(e?.nativeCode))release();throw e;}
 }
 function* execute41Task(input,enter,exit){
  const actor=cast(input),heap=nativeRuntimeMemoryFor(actor);if(!heap)throw Error('Native basket state requires shared actor.');
  const args=heap.registerStackStorage(new Uint8Array(4)),status=createNativeHeapRecordViews(heap,args).record(0,4);heap.writePointer(args,0,input);
  const s=actor.execution,v=(slot,...a)=>invoke(actor,s.field0,slot,...a),sample=()=>randomSample(()=>call('nextRandom'))>>2;
  function* body(){
   if(low(enter)){
    const random=sample();s.field4b68=0;const type=s.field3e84;s.flag4b6c=Number(random%100<25);
    if(type===1)v(0x8b8,288);else if(type===2||type===3){v(0x8b8,type===2?288:289);v(0x8b8,288);}
   }
   if(low(exit)){v(0x3ac);v(0x4bc,0);return;}
   const peer=v(0x4b0,s.field4b1c);
   if(peer&&peer.execution.field3e88===1){if(s.field3e88!==1){s.flag4b6c=1;return;}s.field3e88=2+sample()%2;}
   v(0x4bc,1);if(low(v(0x4a0,status))||!(status.field0&1))return;
   if(peer&&s.field3e88===1){const position=peer.execution.field3e88;s.field3e84=2;s.field3e88=2+Number(position!==3);}
   if(!low(s.flag4b6c)){
    if(s.field4b68===0){const target=s.field4b1c;invoke(target,target.execution.field0,0x274,actor);}
    const count=(s.field4b68+1)|0;s.field4b68=count;
    if(count>9){if(sample()%100<50)s.flag4b6c=1;else s.field4b68=0;}
    if(!low(s.flag4b6c))return;
   }
   yield* change(actor,40);
  }
  try{yield* body();heap.releaseStackStorage(args);}catch(e){if(Number.isInteger(e?.nativeCode))heap.releaseStackStorage(args);throw e;}
 }
 // State42 4f8e60..4f901e: exit basket, no local frame or native EH owner.
 function* execute42Task(input,enter,exit){
  const actor=cast(input),heap=nativeRuntimeMemoryFor(actor);if(!heap)throw Error('Native basket exit requires shared actor.');
  const args=heap.registerStackStorage(new Uint8Array(4)),status=createNativeHeapRecordViews(heap,args).record(0,4);heap.writePointer(args,0,input);
  const s=actor.execution,v=(slot,...a)=>invoke(actor,s.field0,slot,...a),links=createNativeReferenceLink(world),nil=x=>x===null||x===0;
  function* body(){
   if(low(enter)){v(0x4bc,1);const table=s.field0;s.flag4b6c=0;invoke(actor,table,0x84,1,5);const mode=s.field3e84;if(mode===1)v(0x8b8,292);else if(mode===2||mode===3)v(0x8b8,294);return;}
   if(low(exit)){const table=s.field0;s.flag4a7c=0;invoke(actor,table,0x4bc,0);const previous=s.field3b88,reference=s.field3b7c;if(!nil(previous)){links.detach(reference);reference.fieldc=null;}s.field3b8c=-1;return;}
   if(!low(s.flag4b6c))v(0x4bc,1);if(low(v(0x4a0,status)))return;
   if(s.field3068&1){
    if(world.addNativeBasketPetToCurrentArea===undefined)createNativeSceneMembership(world).addToCurrent(world.global66a810,actor,-1);else call('addNativeBasketPetToCurrentArea',actor,-1);
    const table=s.field0;s.flag4b6c=1;invoke(actor,table,0x4bc,0);
    const target=s.field4b1c,previous=s.field3b88,reference=s.field3b7c;
    if(target!==previous){links.detach(reference);reference.fieldc=target;if(!nil(target)){const base=target.field130,root=reference.field0,offset=(base.field4+0x130)|0;if(root===NATIVE_SPRITE_REFERENCE_LINK_VTABLE)links.link(reference,call('resolveReferenceLinkHead',target,offset));else call('linkBallStateResource',reference,root,target,offset);}}
    s.field3b8c=nil(target)?-1:3;
   }
   if(status.field0&1){const manager=s.field3d50,table=manager.field0;if(world.invokeNativeInBasketStateManagerVirtual!==undefined)yield* resolveNativeTaskResultTask(call('invokeNativeInBasketStateManagerVirtual',manager,table,0x5c,3));else yield* createNativePlanCatMoment(world).managerVirtualTask(actor,manager,table,0x5c,3);}
  }
  try{yield* body();heap.releaseStackStorage(args);}catch(e){if(Number.isInteger(e?.nativeCode))heap.releaseStackStorage(args);throw e;}
 }
 const execute40=(...args)=>runNativeSynchronousTask(execute40Task(...args));
 const execute41=(...args)=>runNativeSynchronousTask(execute41Task(...args));
 const execute42=(...args)=>runNativeSynchronousTask(execute42Task(...args));
 return{execute40,execute40Task,execute41,execute41Task,execute42,execute42Task,invoke};
}
