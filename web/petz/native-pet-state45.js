import {runNativeSynchronousTask} from './native-runtime-continuation.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {nativePetzInfoTraits} from './native-petz-info-storage.js';
import {createNativePetBiorhythmUpdate} from './native-pet-biorhythm-update.js';
import {createNativePersonalityTraitScoring} from './native-personality-trait-scoring.js';
import {createNativePetActionMapping} from './native-pet-action-mapping.js';
import {createNativePetAreaExit} from './native-pet-area-exit.js';
import {createNativePetStateVirtuals} from './native-pet-state-virtuals.js';
import {createNativePetLocomotionVirtuals} from './native-pet-locomotion-virtuals.js';
import {createNativePetRelativePoint} from './native-pet-relative-point.js';
import {createNativeFramePointVirtuals} from './native-frame-point-virtuals.js';
import {createNativePetStateLedgeJump} from './native-pet-state-ledge-jump.js';
import {createNativeActionTransitions} from './native-action-transitions.js';
import {createNativePetState} from './native-pet-state.js';
import {createNativePetEndFloorPlay} from './native-pet-end-floor-play.js';
import {randomSample} from './goal-selection.js';

// State45 descriptor5bf2e4: complete521af0..522010, entered from the wall-jump
// state. Cats choose a wall action at +4954 (303 or 464 by trait0 roll; dogs
// 195), climb or scratch with +8c0 and leave through ±action transitions.
// Pet+538 (5247b0) is the room test for actions 464/845/846/847 (up, right,
// left, down): the live +28 edge must clear the Shell view by half +3e04.
export function createNativePetState45(world){
 const fail=name=>{throw Error(`Native state45 requires ${name}.`);};
 const call=(name,...args)=>{if(world[name]===undefined&&name==='evaluateNativeSocialGoalTrait530a80')return createNativePersonalityTraitScoring(world).trait(...args);if(typeof world[name]!=='function')fail(name);const value=world[name](...args);if(value?.then)fail(`synchronous ${name}`);return value;};
 const known=table=>isNativeBreedVtable(table)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(table?.address),low=value=>(Number(value)&255)!==0;
 const draw=()=>randomSample(()=>call('nextRandom'))>>2;
 const rand2=(lo,hi)=>{const span=(hi-lo)|0;return span<=0?lo:((draw()%((span+1)|0))+lo)|0;},pick3=(a,b,c)=>[a,b,c][draw()%3]; //490bc0, 490a30
 const shell=()=>world.getShlGlobals===undefined?call('getShell'):call('getShlGlobals');
 function shellField(value,offset){
  const heap=nativeRuntimeMemoryFor(value);
  if(heap){const raw=heap.bytes(value,offset,4);return new DataView(raw.buffer,raw.byteOffset,4).getInt32(0,true);}
  if(typeof value.field2ac==='object')return Number(value.field2ac[['left','top','right','bottom'][(offset-0x2ac)/4]])|0;
  return Number(value['field'+offset.toString(16)])|0;
 }
 // Pet+538 5247b0: half +3e04 truncates toward zero; unknown actions have no room.
 function room(actor,table,action){
  const rect=createNativeFramePointVirtuals(world).invoke(actor,table,0x28),half=Math.trunc((actor.execution.field3e04|0)/2),view=shell();
  if(action===0x1d0)return Number((((rect.top|0)-shellField(view,0x2b0))|0)>half);
  if(action===0x34d)return Number(((shellField(view,0x2b4)-(rect.right|0))|0)>half);
  if(action===0x34e)return Number((((rect.left|0)-shellField(view,0x2ac))|0)>half);
  if(action===0x34f)return Number(((shellField(view,0x2b8)-(rect.bottom|0))|0)>half);
  return 0;
 }
 function invoke(actor,table,slot,...args){
  if(world.invokeNativeState45Virtual!==undefined)return call('invokeNativeState45Virtual',actor,table,slot,...args);
  if(known(table)){
   if(slot===0x538)return room(actor,table,...args);
   if(slot===0x18c||slot===0x53c||slot===0x8b4)return createNativePetLocomotionVirtuals(world).invoke(actor,table,slot,...args);
   if(slot===0x8c0||slot===0x8c4)return createNativePetStateLedgeJump(world).invoke(actor,table,slot,...args);
   if(slot===0x8dc)return createNativePetActionMapping(world).invoke(actor,table,slot,...args);
   if(slot===0x600)return createNativePetAreaExit(world).invoke(actor,actor,table,slot,...args);
   if(slot===0x3ac||slot===0x4a0)return createNativePetStateVirtuals(world).invoke(actor,table,slot,...args);
   if(slot===0x318)return createNativePetRelativePoint(world).relativePoint(actor,...args);
   if(slot===0x2ec)return actor.execution.field3d44;
  }
  return call('invokeUnknownNativeState45Virtual',actor,table,slot,...args);
 }
 const child=(actor,slot,...args)=>invoke(actor,actor.execution.field0,slot,...args);
 function traitZero(actor){const trait=nativePetzInfoTraits(actor.execution.field4b64.field9b0.field0)[0];return createNativePetBiorhythmUpdate(world).traitVirtual(trait,trait.field0,0xc)|0;}
 // 4be0f0(100,1) temporary, 530a80 against trait5, then 4be1e0 destruction.
 function personalityFive(actor){
  const heap=nativeRuntimeMemoryFor(actor),raw=heap.registerStackStorage(new Uint8Array(32)),data=createNativeHeapRecordViews(heap,raw).record(0,32);
  try{
   data.field4=100;data.fieldc=100;data.flag10=1;data.flag11=0;data.flag12=0;data.field8=1;data.field14=0;data.field18=60;data.field1c=0;data.field0=0x5b68a0;
   const result=call('evaluateNativeSocialGoalTrait530a80',child(actor,0x2ec),data,5);
   data.field0=0x5b6888;return result;
  }finally{heap.releaseStackStorage(raw);}
 }
 function* executeTask(actor,enter,exit){
  if(!known(actor?.execution?.field0))fail('verified Pet receiver');
  const s=actor.execution,end=phase=>{const manager=s.field3d50;return createNativePetEndFloorPlay(world).managerVirtualTask(actor,manager,manager.field0,0x5c,phase);};
  const leave=()=>{s.flag4b6c=1;createNativeActionTransitions(actor,world).pushTransitionToAction(child(actor,0x8b4,1));}; //480330
  if(low(enter)){
   s.flag3ea0=1;s.flag4b6c=0;
   if(child(actor,0x18c,1)===0){const trait=traitZero(actor);s.field4954=draw()%100>=trait?0x12f:0x1d0;}
   else s.field4954=0xc3;
   child(actor,0x8dc,2,1);
  }
  if(low(exit)){child(actor,0x600);return;}
  // PopPetScript's output reuses the caller's owner argument slot.
  const status={field0:0};if(low(child(actor,0x4a0,status)))return;
  if(!(status.field0&1))return;
  if(low(s.flag4b6c))return yield* end(3);
  if(child(actor,0x18c,1)===0){
   const view=shell(),point=child(actor,0x318,{},actor),drop=((point.field4|0)-shellField(view,0x2b0))|0,height=s.field3e08|0;
   if(drop>height&&drop<Math.imul(height,3)&&s.field4958!==5)return yield* createNativePetState(actor,world).newStateTask(0x2e);
   const climbing=personalityFive(actor)!==0&&s.field4958===5;
   if(climbing){
    child(actor,0x3ac);
    if(!(s.field4b68!==0&&low(child(actor,0x538,s.field4954)))){
     child(actor,0x8c0,0x1ea);
     s.field4b68=rand2(2,8);s.field4b90=(s.field4b90+1)|0;
     if(s.field4b90>3&&draw()%100<25)leave();
     else if(low(child(actor,0x538,0x1d0))&&s.field4954!==0x1d0&&draw()%100<20)s.field4954=0x1d0;
     else if(low(child(actor,0x538,0x34f))&&s.field4954!==0x34f&&draw()%100<25)s.field4954=0x34f;
     else if(low(child(actor,0x538,0x34e))&&s.field4954!==0x34e&&draw()%100<50)s.field4954=0x34e;
     else s.field4954=s.field4954===0x34d?pick3(0x1d0,0x34f,0x34e):0x34d;
    }
    if(!low(s.flag4b6c)){child(actor,0x8c0,s.field4954);s.field4b68=(s.field4b68-1)|0;}
   }else{
    if(draw()%100<20)child(actor,0x8c0,0x18a);else child(actor,0x3ac);
    if(draw()%100<90&&child(actor,0x53c,actor)!==3){
     let repeats=rand2(1,4);
     if(draw()%100<25){
      const odds=Math.trunc((100-traitZero(actor))/2);
      if(draw()%100<odds){s.field4954=0x1ea;repeats=1;}
      else if(draw()%100<25)s.field4954=0x1eb;
      else{const trait=traitZero(actor);s.field4954=draw()%100>=trait?0x12f:0x1d0;}
     }else if(draw()%100<25)s.field4954=pick3(0x34d,0x34e,0x34f);
     for(let i=repeats;i>0;i--)child(actor,0x8c0,s.field4954);
    }else leave();
   }
  }else{child(actor,0x8c4,s.field4954);s.flag4b6c=Number(draw()%100<50);}
  child(actor,0x4a0,status);
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,invoke,room};
}
