import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativePetActionMapping} from './native-pet-action-mapping.js';
import {createNativePetStateVirtuals} from './native-pet-state-virtuals.js';
import {createNativePetStateGaze} from './native-pet-state-gaze.js';
import {createNativeStackReset} from './native-stack-reset.js';
import {createNativeStoredActions} from './native-stored-actions.js';
import {createNativePetGoalPause} from './native-pet-goal-pause.js';
import {createNativePetEndFloorPlay} from './native-pet-end-floor-play.js';

// State64 descriptor5bf5fc: complete575cc0..575e59. Entered through Pet+648
// (Plan88 sprayed). The goal manager is disabled (+2c(0)) while sprayed; with
// +4b88 the per-ball fuzz +1da70 ramps up to10 over counts0..3 and back down
// over4..8 (float32 3.3333333/1.6666666, _ftol); count9 resets fuzz (+5c4).
const RISE=Math.fround(3.3333332538604736),FALL=Math.fround(1.6666666269302368);
export function createNativePetState64(world){
 const fail=name=>{throw Error(`Native state64 requires ${name}.`);};
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const value=world[name](...args);if(value?.then)fail(`synchronous ${name}`);return value;};
 const known=table=>isNativeBreedVtable(table)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(table?.address),low=value=>(Number(value)&255)!==0;
 const content=actor=>actor.execution.field3080.fieldc.field184;
 function dword(object,offset,value){const heap=nativeRuntimeMemoryFor(object);if(!heap)fail('shared Ballz content');const b=heap.bytes(object,offset,4),d=new DataView(b.buffer,b.byteOffset,4);if(value===undefined)return d.getInt32(0,true);d.setInt32(0,value,true);}
 // 46df60: types19/20 and clothing-masked balls keep their fuzz.
 function setFuzz(model,ball,value){
  const type=dword(model,0x74+ball*4);if(type===19||type===20)return;
  const heap=nativeRuntimeMemoryFor(model),clothing=heap.readPointer(model,0x3218);
  if(clothing!==null&&clothing!==0&&heap.bytes(clothing,0x18+ball,1)[0]!==0)return;
  dword(model,0x1da70+ball*4,value);
 }
 // Pet+5c4 4d6020 -> 46dfa0: zero +c +8 fuzz cells.
 function resetFuzz(actor){const model=content(actor),count=(dword(model,0xc)+dword(model,8))|0;for(let i=0;i<count;i++)dword(model,0x1da70+i*4,0);return model;}
 function invoke(actor,table,slot,...args){
  if(world.invokeNativeState64Virtual!==undefined)return call('invokeNativeState64Virtual',actor,table,slot,...args);
  if(known(table)){
   if(slot===0x8b8)return createNativePetActionMapping(world).invoke(actor,table,slot,...args);
   if(slot===0x84)return createNativeStackReset(actor,world).resetScriptStack(...args);
   if(slot===0xbc)return createNativeStoredActions(actor,world).suppressNextAutoTransition();
   if(slot===0xdc)return createNativePetStateGaze(actor,world).setGaze(...args);
   if(slot===0x3a0)return createNativePetGoalPause(world).child(actor,table,slot,...args);
   if(slot===0x4a0)return createNativePetStateVirtuals(world).invoke(actor,table,slot,...args);
   if(slot===0x5c4)return resetFuzz(actor);
  }
  return call('invokeUnknownNativeState64Virtual',actor,table,slot,...args);
 }
 const child=(actor,slot,...args)=>invoke(actor,actor.execution.field0,slot,...args);
 function* enableTask(actor,flag){const manager=actor.execution.field3d50;return yield* resolveNativeTaskResultTask(createNativePetEndFloorPlay(world).managerVirtualTask(actor,manager,manager.field0,0x2c,flag));}
 function* executeTask(actor,enter,exit){
  if(!known(actor?.execution?.field0))fail('verified Pet receiver');
  const s=actor.execution;
  if(low(enter)){
   yield* enableTask(actor,0);child(actor,0x84,2,5);child(actor,0xbc);s.field4b68=0;
   child(actor,0xdc,1,s.field4b1c,0,2500,0);child(actor,0x8b8,s.field4b30);
  }
  if(low(exit)){if(!low(s.field3d50.flag20))yield* enableTask(actor,1);child(actor,0x5c4);return;}
  if(low(s.flag4b88)){
   const count=s.field4b68;
   if(count<9){
    const value=count<=3?Math.trunc(count*RISE)|0:(10-(Math.trunc(((count-3)|0)*FALL)|0))|0,model=content(actor);
    for(let ball=(dword(model,0x10)+dword(model,8)-1)|0;ball>=0;ball--)setFuzz(model,ball,value);
    s.field4b68=(s.field4b68+1)|0;
   }else if(count===9)child(actor,0x5c4);
  }
  if(s.field4b68===5)child(actor,0x3a0,100,666);
  const status={field0:0};if(low(child(actor,0x4a0,status))||!(status.field0&1))return;
  yield* enableTask(actor,1);
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,invoke,setFuzz,resetFuzz};
}
