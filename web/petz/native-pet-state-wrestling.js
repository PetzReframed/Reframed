import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {isNativeBreedStateVtable} from './native-breed-construction.js';
import {createNativePetState} from './native-pet-state.js';
import {createNativeFudgerControls} from './native-fudger-controls.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {createNativePetWrestleHelpers} from './native-pet-wrestle-helpers.js';
import {normalizePetzAngle} from './motion.js';
import {randomSample} from './goal-selection.js';
// States73/74:581fa0..582332 and5823e0..5826b8.16 automatic bytes,
// plus incoming actor argument reused for a ball and later animation status.
export function createNativePetStateWrestling(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native wrestling state requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native wrestling state requires synchronous ${n}.`);return r;},low=x=>(Number(x)&255)!==0,known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),helpers=createNativePetWrestleHelpers(world),links=createNativeReferenceLink(world);
 function stateQuery(a,slot){const machine=a.stateMachine??a.execution.field3d00,table=machine.field0;if(world.invokeNativeWrestleStateMachineVirtual!==undefined)return call('invokeNativeWrestleStateMachineVirtual',a,machine,table,slot);if(isNativeBreedStateVtable(table)||[0x5b87d4,0x5b7dc0,0x5b8858,0x5b9270].includes(table?.address))return slot===8?machine.field4:machine.field8;return call('invokeUnknownNativeWrestleStateMachineVirtual',a,machine,table,slot);}
 function* executeTask(input,enter,exit,id){
  if(id!==73&&id!==74)throw Error('Native wrestling requires state73 or74.');
  const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeWrestlingStateStackBytes',actor,20);if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==20)throw Error('Native wrestling requires shared actor and20 scratch bytes.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),out=views.record(16,4),rect=views.record(0,16),s=actor.execution;heap.writePointer(raw,16,input);
  const invoke=(a,t,slot,...args)=>helpers.invoke(a,t,slot,...args),v=(slot,...args)=>invoke(actor,s.field0,slot,...args),sample=()=>randomSample(()=>call('nextRandom'))>>2,angle=n=>createNativeFudgerControls(actor,world).setFudgerNow(0x1e0,normalizePetzAngle(n|0)),newState=n=>world.newNativeWrestlingState===undefined?createNativePetState(actor,world).newStateTask(n):call('newNativeWrestlingState',actor,n),shell=()=>call(world.getShlGlobals===undefined?'getShell':'getShlGlobals');
  function bound(sh,offset){const h=nativeRuntimeMemoryFor(sh);if(h){const b=h.bytes(sh,0x2ac+offset,4);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);}return sh.field2ac['field'+offset.toString(16)];}
  function* bodyTask(){
   if(low(enter)){
    s.flag3ea0=0;if(id===74)s.field4b68=0;links.assign(s.field3b7c,null);const table=s.field0;s.field3b8c=-1;s.field3b6c=50;if(id===73)s.flag4b88=0;invoke(actor,table,0x3ac);
    if(id===73){
     if(!low(s.flag4b6c)){v(0x84,2,5);v(0xbc);const peer=s.field4b1c,root=s.field0;out.field0=heap.token(root);const peerBall=invoke(peer,peer.execution.field0,0xe8,16),selfBall=v(0xe8,20);invoke(actor,root,0x394,peer,selfBall,0,peerBall,0,1,0);s.field4b30=228;}else s.field4b30=v(0x638);
     s.flag4b6c=1;s.field4b90=0;s.field4b68=0;s.field4988=0;s.field4b8c=sample()%3-1;const peer=s.field4b1c,root=s.field0;invoke(actor,root,0x760,peer,rect,0);v(0x8b8,rect.field8===0?97:93);const action=s.field4b30,table=s.field0;invoke(actor,table,0x8b8,action);
    }else{
     const flag=s.flag4b6c,peer=s.field4b1c,root=s.field0;if(!low(flag)){invoke(actor,root,0x84,2,5);v(0xbc);s.field4b30=229;angle((peer.execution.field31f8-64)|0);}else s.field4b30=invoke(actor,root,0x630,peer);
     const action=s.field4b30;s.flag4b6c=1;if(action!==0){v(0x8b8,action);const peer=s.field4b1c,table=s.field0;invoke(actor,table,0x760,peer,rect,0);v(0x8b8,rect.field8===0?97:93);}
    }
   }
   if(low(exit)){if(stateQuery(actor,0xc)!==75)(yield* helpers.invokeTask(actor,s.field0,0x62c,0));return;}
   if(id===73){if(!low(enter)){const peerState=stateQuery(s.field4b1c,8);if(peerState===75){(yield* resolveNativeTaskResultTask(newState(75)));return;}if(peerState!==74){(yield* helpers.invokeTask(actor,s.field0,0x62c,1));return;}}}
   else{const peerState=stateQuery(s.field4b1c,8);if(![73,75,78].includes(peerState)){(yield* helpers.invokeTask(actor,s.field0,0x62c,1));return;}const turn=s.field4b1c.execution.field4988;if(turn!==0)angle((s.field31f8+turn)|0);}
   if(low(v(0x4a0,out)))return;
   const action=s.field4b30,random=world.nextRandom;if(typeof random!=='function')throw Error('Native wrestling state requires nextRandom.');const draw=()=>randomSample(()=>random.call(world))>>2;
   if(id===73){if(action===232&&s.field4b8c!==0&&draw()%100<50){const turn=Math.imul(sample()%5+1,s.field4b8c);s.field4988=turn;angle((s.field31f8+turn)|0);}else s.field4988=0;}
   const chance=(id===73?s.field4b30===232:action===233)?10:2;if(draw()%100<chance)v(0x820,9);
   if(!(out.field0&1))return;
   if(id===73){
    v(0x328,rect,actor);
    let sh=shell();let outside=rect.field0<bound(sh,0);if(!outside){sh=shell();outside=rect.field8>bound(sh,8);}if(!outside){sh=shell();outside=rect.field4<bound(sh,4);}if(!outside){sh=shell();outside=rect.fieldc>bound(sh,12);}if(outside)s.field4b90=(s.field4b90+1)|0;
    if((draw()%100<5&&s.field4b68>1)||s.field4b90>0){(yield* helpers.invokeTask(actor,s.field0,0x62c,1));return;}
    s.field4b30=v(0x638);if(s.field4b8c!==0)s.field4b8c=sample()%2===0?-1:1;const action=s.field4b30,root=s.field0;invoke(actor,root,0x8b8,action);if(!low(v(0x4a0,out)))s.field4b68=(s.field4b68+1)|0;
   }else{
    if(draw()%100<5&&s.field4b68>2){(yield* helpers.invokeTask(actor,s.field0,0x62c,1));return;}
    const peer=s.field4b1c,root=s.field0;s.field4b30=invoke(actor,root,0x630,peer);const threshold=low(v(0x488))?25:80;if(draw()%100<threshold&&s.field4b30!==0){(yield* resolveNativeTaskResultTask(newState(75)));return;}
    const action=s.field4b30;if(action!==0){v(0x8b8,action);if(low(v(0x4a0,out)))return;}s.field4b68=(s.field4b68+1)|0;
   }
  }
  try{(yield* resolveNativeTaskResultTask(bodyTask()));}catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}heap.releaseStackStorage(raw);
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,stateQuery};
}
