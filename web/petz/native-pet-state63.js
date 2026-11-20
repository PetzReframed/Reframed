import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {isNativeBreedStateVtable} from './native-breed-construction.js';
import {NATIVE_MOUSE_SPRITE_TABLES} from './native-mouse-sprite-construction.js';
import {createNativePetState62} from './native-pet-state62.js';
import {createNativePetLookRandom} from './native-pet-look-random.js';
import {createNativePetState} from './native-pet-state.js';
import {createNativePetStateEnterDoor} from './native-pet-state-enter-door.js';
import {nativePetzInfoTraits} from './native-petz-info-storage.js';
import {randomSample} from './goal-selection.js';
// StateMayEndSwatting63/table5bf704,579a00..579ceb. No automatic locals;
// the incoming four-byte actor argument is reused as script-result storage.
export function createNativePetState63(world){
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),low=x=>(Number(x)&255)!==0,nil=x=>x===null||x===0;
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native state63 requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native state63 requires synchronous ${n}.`);return r;};
 function invoke(a,t,slot,...args){if(world.invokeNativeState63Virtual!==undefined)return call('invokeNativeState63Virtual',a,t,slot,...args);if(known(t)&&slot===0x3a8)return createNativePetLookRandom(world).execute(a);return createNativePetState62(world).invoke(a,t,slot,...args);}
 function* executeTask(input,enter,exit){
  const actor=known(input?.execution?.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeState63StackBytes',4);
  if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==4)throw Error('Native state63 requires shared actor and4 argument bytes.');
  const raw=heap.registerStackStorage(bytes),result=createNativeHeapRecordViews(heap,raw).record(0,4),s=actor.execution;heap.writePointer(raw,0,input);
  const v=(slot,...args)=>invoke(actor,s.field0,slot,...args),newState=id=>world.newNativeState63===undefined?createNativePetState(actor,world).newStateTask(id):call('newNativeState63',actor,id);
  const track=()=>{const target=s.field4b1c,table=s.field0;invoke(actor,table,0xdc,1,target,0,2500,0);};
  function peerIdle(){if(!low(v(0x270,s.field4b1c)))return false;const a=s.field4b1c,h=nativeRuntimeMemoryFor(a),views=h?createNativeHeapRecordViews(h,h.owner(a)):null;if(views)views.pointers.add(0x3d00);const m=a.stateMachine??(views?views.record(0x3d00,16):a.execution.field3d00),table=m.field0;const value=world.invokeNativeState63TargetStateVirtual===undefined&&(table===NATIVE_MOUSE_SPRITE_TABLES.state||isNativeBreedStateVtable(table)||[0x5ab4b4,0x5b87d4,0x5b7dc0,0x5b8858,0x5b9270].includes(table?.address))?m.field4:call('invokeNativeState63TargetStateVirtual',a,m,table,8);return value===1;}
  function* bodyTask(){
   if(low(enter)){const t=s.field0;s.field4b68=0;const distance=invoke(actor,t,0x614);s.flag4b6c=Number(distance<50);}
   if(low(exit)||low(v(0x4a0,result)))return;
   const idle=peerIdle(),distance=v(0x614),random=world.nextRandom;
   const percent=()=>{if(typeof random!=='function')throw Error('Native state63 requires captured RNG.');return(randomSample(()=>random.call(world))>>2)%100;};
   if(distance<50&&(!low(s.flag4b6c)||percent()<20)&&!idle){v(0x84,1,5);track();(yield* resolveNativeTaskResultTask(newState(62)));return;}
   if(!(result.flag0&1))return;
   s.field4b68=(s.field4b68+1)|0;const info=s.field4b64,age=s.field4b68,row=nativePetzInfoTraits(info.field9b0.field0)[0],table=row.field0,trait=table?.address===0x5a95bc?row.field4:call('invokeNativeState63TraitVirtual',row,table,0xc);
   if(age>Math.trunc(trait/20)){
    if(v(0x614)<=50&&!idle){track();(yield* resolveNativeTaskResultTask(newState(62)));return;}
    const m=s.field3d50;if(world.invokeNativeState63ManagerVirtual!==undefined)(yield* resolveNativeTaskResultTask(call('invokeNativeState63ManagerVirtual',m,m.field0,0x5c,4)));else (yield* resolveNativeTaskResultTask(createNativePetStateEnterDoor(world).managerVirtualTask(m,0x5c,4)));return;
   }
   if(age>1&&percent()<25)v(0x3a8);
   const species=v(0x18c,1),category=s.field4948;
   if(species===0){
    if(category===1)v(0x8c0,22);
    else if(category===7||category===8)v(0x8c0,63);
    else if(category>=2&&category<=6){
     const first=s.field494c===1?(nil(call('getShlGlobals').field30)?210:293):(percent()<50?597:292);
     const second=s.field494c===1?(nil(call('getShlGlobals').field30)?210:296):(percent()<50?598:295);
     const side=s.field4940,action=side===0?first:second;v(0x8c0,action);
    }
   }else if(category>0&&category<=8){const side=s.field4940,t=s.field0;invoke(actor,t,0x8c4,872+Number(side!==0));}
   v(0x4a0,result);
  }
  try{(yield* resolveNativeTaskResultTask(bodyTask()));heap.releaseStackStorage(raw);}catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,invoke};
}
