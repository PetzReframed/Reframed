import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativePetBasketHelpers} from './native-pet-basket-helpers.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativePetStateBounceDock} from './native-pet-state-bounce-dock.js';
import {createNativePetStateVirtuals} from './native-pet-state-virtuals.js';
import {createNativePetLocomotionVirtuals} from './native-pet-locomotion-virtuals.js';
import {createNativePlanPickUpSprite} from './native-plan-pick-up-sprite.js';
import {createNativePetStateEnterDoor} from './native-pet-state-enter-door.js';
import {createNativeFudgerControls} from './native-fudger-controls.js';
import {createNativePetState} from './native-pet-state.js';
import {randomSample} from './goal-selection.js';
// State39 4f7cd0..4f80e1. Forty local bytes and the overwritten owner argument;
// no native EH owners. Host failures retain their diagnostic automatic storage.
export function createNativePetStateEnterBasket(world){
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),low=x=>(Number(x)&255)!==0;
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native enter basket requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native enter basket requires synchronous ${n}.`);return r;};
 function invoke(a,t,slot,...args){if(world.invokeNativeEnterBasketVirtual!==undefined)return call('invokeNativeEnterBasketVirtual',a,t,slot,...args);if(known(t)){if(slot===0x3ac)return createNativePetStateVirtuals(world).invoke(a,t,slot,...args);if(slot===0x37c)return createNativePetLocomotionVirtuals(world).invoke(a,t,slot,...args);if(slot===0x3a0)return createNativePlanPickUpSprite(world).ownerVirtual(a,t,slot,...args);if([0x4ac,0x4b0,0x4b8,0x4bc].includes(slot))return createNativePetBasketHelpers(world).invoke(a,t,slot,...args);}if([0x248,0x24c,0x220,0x274].includes(slot))return createNativePetBasketHelpers(world).invoke(a,t,slot,...args);return createNativePetStateBounceDock(world).invoke(a,t,slot,...args);}
 function* executeTask(input,enter,exit){
  const actor=known(input?.execution?.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeEnterBasketStateStackBytes',actor,40);
  if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==40)throw Error('Native enter basket requires shared actor and40 local bytes.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),argument=heap.registerStackStorage(new Uint8Array(4)),status=createNativeHeapRecordViews(heap,argument).record(0,4);heap.writePointer(argument,0,input);
  const s=actor.execution,point=views.record(0,8),point8=views.record(8,8),point16=views.record(16,8),rect=views.record(24,16),destination=createNativeHeapRecordViews(heap,s).record(0x3cc4,8),controls=createNativeFudgerControls(actor,world);
  const v=(slot,...args)=>invoke(actor,s.field0,slot,...args),peer=(a,slot,...args)=>invoke(a,a.execution.field0,slot,...args),m=function*(slot,...args){const manager=s.field3d50;return world.invokeNativeEnterBasketManagerVirtual===undefined?yield* createNativePetStateEnterDoor(world).managerVirtualTask(manager,slot,...args):yield* resolveNativeTaskResultTask(call('invokeNativeEnterBasketManagerVirtual',manager,manager.field0,slot,...args));},trigger=n=>(s.field3068&(1<<(n&31)))!==0;
  const change=function*(id){return world.newNativeEnterBasketState===undefined?yield* createNativePetState(actor,world).newStateTask(id):yield* resolveNativeTaskResultTask(call('newNativeEnterBasketState',actor,id));};
  function* body(){
   if(low(enter)){
    const entryTable=s.field0;s.flag4b6c=0;s.field4b68=0;const type=invoke(actor,entryTable,0x4ac,s.field4b1c);s.field3e84=type;
    if((type>>>0)>3)return;if(type===0){yield* m(0x5c,4);return;}
    let ball,action,angle;
    if(type===1){s.field3e88=1;const p=peer(s.field4b1c,0x24c,point8);destination.field0=p.field0;destination.field4=p.field4;controls.setFudgerNow(0x20c8,100);ball=v(0xe8,27);action=292;angle=0;}
    else{s.field3e88=invoke(actor,s.field0,0x4b0,s.field4b1c)?2+(randomSample(()=>call('nextRandom'))>>2)%2:1;const p=peer(s.field4b1c,0x248,point16);destination.field0=p.field0;const y=p.field4,table=s.field0;destination.field4=y;ball=invoke(actor,table,0xe8,15);v(0x318,point,actor);angle=v(0x37c,point,destination);if(angle===32767)angle=0;action=287;}
    const y=s.field3cc8,x=destination.field0,table=s.field0;invoke(actor,table,0x90,0x40000039,0,2000,0x4000003a,0,angle,0x40000004,ball,x,y,0x40000063);v(0x8b8,action);
   }
   if(low(exit)){v(0x4bc,0);return;}
   if(low(v(0x4a0,status)))return;
   if(trigger(0)){
    let same=true,lower=true;
    if(s.field3e84===1){const p=peer(s.field4b1c,0x24c,point16);same=p.field0===s.field3cc4&&p.field4===s.field3cc8;if(same)lower=s.field3e84!==1;}
    if(same&&lower){const p=peer(s.field4b1c,0x248,point16);same=p.field0===s.field3cc4&&p.field4===s.field3cc8;}
    if(!same){yield* m(0x5c,3);return;}
    s.field4b68=v(0x18c,1)===1?(s.field3e84===1?6:3):(s.field3e84===1?3:1);
   }
   const remaining=s.field4b68;if(remaining>0){const count=(remaining-1)|0;s.field4b68=count;if(count<=0){v(0x3a0,10,666);const target=s.field4b1c,host=target.execution.field3430;createNativePetBasketHelpers(world).host(host,host.field0,0x14,actor,actor);s.flag4b6c=1;}}
   if(low(s.flag4b6c)){
    v(0x4bc,1);const type=s.field3e84;if(type<1||type>3)return;let x,y,ball;
    if(type===1){const p=peer(s.field4b1c,0x24c,point8);x=p.field0;const table=s.field0;y=p.field4;ball=invoke(actor,table,0xe8,27);}
    else{const p=peer(s.field4b1c,0x248,point16);x=p.field0;y=p.field4;ball=v(0xe8,15);}
    v(0xf8,point,ball);v(0x328,rect,actor);
    const py=point.field4,px=point.field0,top=rect.field4,left=rect.field0,dy=(y-py)|0,right=rect.field8,dx=(x-px)|0,bottom=rect.fieldc;
    rect.field4=(top+dy)|0;rect.fieldc=(bottom+dy)|0;const table=s.field0;rect.field0=(left+dx)|0;rect.field8=(right+dx)|0;invoke(actor,table,0x2c,rect);
   }
   if(trigger(7))peer(s.field4b1c,0x220,0,actor);
   if(status.field0&1){controls.setFudgerNow(0x1e0,0);v(0x3ac);yield* change(40);}
  }
  const release=()=>{heap.releaseStackStorage(argument);heap.releaseStackStorage(raw);};try{yield* body();release();}catch(error){if(Number.isInteger(error?.nativeCode))release();throw error;}
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,invoke};
}
