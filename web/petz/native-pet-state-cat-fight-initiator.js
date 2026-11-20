import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativePetState} from './native-pet-state.js';
import {createNativePetStateWrestling} from './native-pet-state-wrestling.js';
import {createNativePetCatFightHelpers} from './native-pet-cat-fight-helpers.js';
import {randomSample} from './goal-selection.js';
// State82,4f97c0..4f9b84.48 automatic bytes plus reused incoming actor argument4.
export function createNativePetStateCatFightInitiator(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native cat fight initiator requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native cat fight initiator requires synchronous ${n}.`);return r;},low=x=>(Number(x)&255)!==0,known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),helpers=createNativePetCatFightHelpers(world);
 function* executeTask(input,enter,exit){
  const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeCatFightInitiatorStateStackBytes',actor,52);if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==52)throw Error('Native cat fight initiator requires shared actor and52 scratch bytes.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),self=views.record(0,8),peerPoint=views.record(8,8),rect=views.record(16,16),tempRect=views.record(32,16),out=views.record(48,4),s=actor.execution;heap.writePointer(raw,48,input);
  const invoke=(a,t,slot,...args)=>helpers.invoke(a,t,slot,...args),v=(slot,...args)=>invoke(actor,s.field0,slot,...args),sample=()=>randomSample(()=>call('nextRandom'))>>2,newState=n=>world.newNativeCatFightState===undefined?createNativePetState(actor,world).newStateTask(n):call('newNativeCatFightState',actor,n),query=(a,slot)=>createNativePetStateWrestling(world).stateQuery(a,slot),shell=()=>call(world.getShlGlobals===undefined?'getShell':'getShlGlobals');
  function bound(sh,offset){const h=nativeRuntimeMemoryFor(sh);if(h){const b=h.bytes(sh,0x2ac+offset,4);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);}return sh.field2ac['field'+offset.toString(16)];}
  function* bodyTask(){
   if(low(enter)){
    const table=s.field0;s.flag3ea0=0;s.flag4b88=0;invoke(actor,table,0x3ac);
    if(!low(s.flag4b6c)){v(0x84,2,5);v(0xbc);const peer=s.field4b1c,root=s.field0;out.field0=heap.token(root);const peerBall=invoke(peer,peer.execution.field0,0xe8,16,0),selfBall=v(0xe8,20,0);invoke(actor,root,0x394,peer,selfBall,peerBall,1,0);v(0xb4,0);const soundRoot=s.field0,choice=sample()%2===1?24:32;invoke(actor,soundRoot,0x820,choice);}
    const root=s.field0;s.flag4b6c=1;s.field4b30=invoke(actor,root,0x4c8);s.field4b90=0;s.field4b68=0;s.field499c=0;const side=sample()%3-1,actionRoot=s.field0;s.field4b8c=side;invoke(actor,actionRoot,0x8b8,97);const action=s.field4b30,table2=s.field0;invoke(actor,table2,0x8b8,action);
   }
   if(low(exit)){const next=query(actor,12);if(next!==83&&next!==84)(yield* helpers.invokeTask(actor,s.field0,0x4c0,0));return;}
   if(!low(enter)){const peerState=query(s.field4b1c,8);if(peerState===82){v(0x84,2,5);v(0xbc);(yield* resolveNativeTaskResultTask(newState(83)));return;}if(peerState!==83){(yield* resolveNativeTaskResultTask(newState(84)));return;}}
   if(low(v(0x4a0,out)))return;
   const random=world.nextRandom;if(typeof random!=='function')throw Error('Native cat fight initiator requires nextRandom.');const draw=()=>randomSample(()=>random.call(world))>>2;s.field499c=5;
   if(draw()%100<10){v(0xb4,0);const root=s.field0,index=sample()%3;invoke(actor,root,0x820,index===1?56:index===2?24:55);}
   if(!(out.field0&1))return;
   v(0x328,rect,actor);let sh=shell(),outside=rect.field0<bound(sh,0);if(!outside){sh=shell();outside=rect.field8>bound(sh,8);}if(!outside){sh=shell();outside=rect.field4<bound(sh,4);}if(!outside){sh=shell();outside=rect.fieldc>bound(sh,12);}if(outside)s.field4b90=(s.field4b90+1)|0;
   if((draw()%100<50||s.field4b90>2)&&s.field4b68>3){(yield* resolveNativeTaskResultTask(newState(84)));return;}
   v(0x318,self,actor);const r=v(0x328,tempRect,actor),bottom=r.fieldc,peer=s.field4b1c,root=s.field0;self.field4=bottom;invoke(actor,root,0x318,peerPoint,peer);const livePeer=s.field4b1c,root2=s.field0,r2=invoke(actor,root2,0x328,tempRect,livePeer),peerBottom=r2.fieldc,y=self.field4,root3=s.field0;peerPoint.field4=peerBottom;const x=self.field0;if(low(invoke(actor,root3,0x368,x,y))){const py=peerPoint.field4,px=peerPoint.field0,root4=s.field0;if(low(invoke(actor,root4,0x368,px,py))){(yield* resolveNativeTaskResultTask(newState(84)));return;}}
   s.field4b30=v(0x4c8);if(s.field4b8c!==0)s.field4b8c=sample()%2===1?1:-1;const action=s.field4b30,root4=s.field0;invoke(actor,root4,0x8b8,action);if(!low(v(0x4a0,out)))s.field4b68=(s.field4b68+1)|0;
  }
  try{(yield* resolveNativeTaskResultTask(bodyTask()));}catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}heap.releaseStackStorage(raw);
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask};
}

