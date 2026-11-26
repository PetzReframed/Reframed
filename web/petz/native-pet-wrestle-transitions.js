import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativePetStateWrestling} from './native-pet-state-wrestling.js';
import {createNativePetWrestleHelpers} from './native-pet-wrestle-helpers.js';
import {createNativePetState21} from './native-pet-state21.js';
import {createNativePetState} from './native-pet-state.js';
import {createNativeFudgerControls} from './native-fudger-controls.js';
import {createNativeFudgerSetup} from './native-fudger-setup.js';
import {normalizePetzAngle} from './motion.js';
import {randomSample} from './goal-selection.js';
// State75 WrestleSwitch582760..5829f3; State78 NipToWrestle52f230..52f4dc.
// Pet634582c00..582c45 maps the partner's action to its switch response.
export function createNativePetWrestleTransitions(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native wrestling transitions requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native wrestling transitions requires synchronous ${n}.`);return r;},known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),low=x=>(Number(x)&255)!==0;
 // Unmatched634 calls4098f0, an actual single RET, then returns zero.
 function response(peer){return({235:234,249:244,252:250})[peer.execution.field4b30]??0;}
 function invoke(a,t,slot,...args){if(world.invokeNativeWrestleTransitionVirtual!==undefined)return call('invokeNativeWrestleTransitionVirtual',a,t,slot,...args);if(known(t)&&slot===0x634)return response(args[0]);if(slot===0x3d8)return createNativePetState21(world).invoke(a,t,slot,...args);return createNativePetWrestleHelpers(world).invoke(a,t,slot,...args);}
 function* invokeTask(a,t,slot,...args){if(world.invokeNativeWrestleTransitionVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeWrestleTransitionVirtual',a,t,slot,...args));return yield* createNativePetWrestleHelpers(world).invokeTask(a,t,slot,...args);}
 function* executeTask(input,enter,exit,id){
  if(id!==75&&id!==78)throw Error('Native wrestling transitions requires state75 or78.');
  const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),heap=nativeRuntimeMemoryFor(actor),size=id===75?4:20,bytes=call('getNativeWrestleTransitionStackBytes',actor,size);if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==size)throw Error('Native wrestling transitions requires shared actor and exact scratch.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),status=views.record(size-4,4),point=id===78?views.record(0,8):null,other=id===78?views.record(8,8):null,s=actor.execution;heap.writePointer(raw,size-4,input);
  const v=(slot,...args)=>invoke(actor,s.field0,slot,...args),query=(a,slot)=>createNativePetStateWrestling(world).stateQuery(a,slot),next=function*(n){return world.newNativeWrestleTransitionState===undefined?yield* createNativePetState(actor,world).newStateTask(n):yield* resolveNativeTaskResultTask(call('newNativeWrestleTransitionState',actor,n));},draw=()=>randomSample(()=>call('nextRandom'))>>2;
  function attach(){const peer=s.field4b1c,table=s.field0,peerBall=invoke(peer,peer.execution.field0,0xe8,16),selfBall=v(0xe8,20);invoke(actor,table,0x394,peer,selfBall,0,peerBall,0,1,0);}
  function* switchBody(){
   if(low(enter)){
    v(0x84,2,5);v(0xbc);const table=s.field0,frame=s.field302c;
    if(frame===invoke(actor,table,0x8b4,17)||frame===v(0x8b4,19)){const root=s.field0;s.flag4986=1;const target=s.field4b1c;s.field4b30=invoke(actor,root,0x634,target);}
    else if(frame===v(0x8b4,18)){const root=s.field0;s.flag4986=0;const threshold=low(invoke(actor,root,0x488))?25:80;s.field4b30=draw()%100<threshold?235:252;}
    else if(frame===v(0x8b4,20)){s.flag4986=0;s.field4b30=249;}
    const action=s.field4b30;if(action===0){yield* invokeTask(actor,s.field0,0x62c,1);return;}v(0x8b8,action);
   }
   if(low(exit)){const state=query(actor,0xc);if(state!==73&&state!==74)yield* invokeTask(actor,s.field0,0x62c,0);return;}
   if(low(v(0x4a0,status)))return;
   if((s.field3068&4)&&!low(s.flag4986)){const target=s.field4b1c;invoke(target,target.execution.field0,0x3a0,-1,666);attach();}
   const state=query(s.field4b1c,8);if(!low(enter)&&![75,78,73,74].includes(state)){yield* invokeTask(actor,s.field0,0x62c,1);return;}
   if(low(s.flag4986)&&state===73){v(0x84,2,5);v(0xbc);(yield* next(74));return;}
   if(draw()%100<10)v(0x820,9);if((status.field0&1)&&!low(s.flag4986))(yield* next(73));
  }
  function* nipBody(){
   let peerState=0;if(low(v(0x26c,s.field4b1c)))peerState=query(s.field4b1c,8);
   if(low(enter)){const flag=s.flag4b89;s.flag4985=1;s.flag498c=0;s.field4988=0;
    if(low(flag)){const table=s.field0;s.flag4b8a=0;const target=s.field4b1c,p=invoke(actor,table,0x318,other,target);s.field3c98=p.field0;s.field3c9c=p.field4;
     const peer=s.field4b1c,root=peer.execution.field0,ball=invoke(peer,root,0xe8,16);invoke(peer,root,0xf8,point,ball);const y=point.field4,x=point.field0,actorTable=s.field0,selfBall=invoke(actor,actorTable,0xe8,20);invoke(actor,actorTable,0x90,0x40000004,selfBall,x,y,0x40000063);v(0x8b8,264);
    }else v(0x8b8,265);
   }
   if(low(exit)){createNativeFudgerSetup(actor,world).resetStackFudger(0x1e0);const state=query(actor,0xc);if(state!==73&&state!==74)yield* invokeTask(actor,s.field0,0x62c,0);return;}
   if(low(v(0x4a0,status)))return;
   if(low(s.flag4b89)){
    if(!low(s.flag4b8a)){const target=s.field4b1c,table=s.field0;invoke(actor,table,0x318,point,target);const oldY=s.field3c9c,oldX=s.field3c98,root=s.field0,y=point.field4,x=point.field0;if(low(invoke(actor,root,0x3d8,x,y,oldX,oldY,30))){yield* invokeTask(actor,s.field0,0x62c,1);return;}}
    if(s.field3068&4){const table=s.field0;s.flag4b8a=1;const peer=s.field4b1c,angle=invoke(actor,table,0x374,actor);createNativeFudgerControls(peer,world).setFudgerNow(0x1e0,normalizePetzAngle((angle-128)|0));attach();}
   }else if(peerState===73){v(0x84,2,5);v(0xbc);(yield* next(74));return;}
   if(status.field0&1){const flag=s.flag4b89;s.flag4b6c=1;(yield* next(low(flag)?73:74));}
  }
  try{if(id===75)yield* switchBody();else yield* nipBody();}catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}heap.releaseStackStorage(raw);
 }
 return{execute:(...args)=>runNativeSynchronousTask(executeTask(...args)),executeTask,invoke,response};
}
