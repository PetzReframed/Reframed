import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativePetSocialObjects} from './native-pet-social-objects.js';
import {createNativePetActionMapping} from './native-pet-action-mapping.js';
import {createNativePetEventDispatch} from './native-pet-event-dispatch.js';
import {createNativePetEventInsertion} from './native-pet-event-insertion.js';
import {createNativeStackScheduling} from './native-stack-scheduling.js';
import {createNativePetAlertActions} from './native-pet-alert-actions.js';
import {getNativePetUpdateBrainValue} from './native-pet-update.js';
import { isNativeBreedVtable } from './native-breed-startup-values.js';
import { randomSample } from './goal-selection.js';
import { createNativePetStateVirtuals } from './native-pet-state-virtuals.js';
import { createNativePetStartupWorldReferences } from './native-pet-startup-world-references.js';
import { createNativeReferenceLink, NATIVE_REFERENCE_LINK_BASE_VTABLE } from './native-reference-link.js';
import { createNativePetIdentityInfo, NATIVE_EMPTY_IDENTITY_TEXT } from './native-pet-identity-info.js';
import { nativeRuntimeMemoryFor } from './native-runtime-memory.js';
import {createNativeGoalInsertion} from './native-goal-insertion.js';
import {NATIVE_GOAL_MANAGER_VTABLE} from './native-pet-managers.js';
import {createNativePetSocialAwareness} from './native-pet-social-awareness.js';

// Original PE SHA256 908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab.
// Whole bodies/root slots pinned in test_native_pet_update_environment.py.
// Pet/Cat/Dog+4f4=51d8d0..51d9c5, complete body. Virtual dispatch captures
// each live table at the native load; case-reference normal retirement changes
// its table and ring, while native exception destruction follows4acbf0.
// +794=4ffea0..5008f3 delegates nonempty queues to the native dispatcher. The empty
// path still calls GoalManager+28 when the captured dirty byte is nonzero,
// then destroys any event rows introduced by that callback before clearing.
export function createNativePetUpdateEnvironment(world) {
  const call=(name,...args)=>{
    if(typeof world[name]!=='function')throw new Error(`Native pet update environment requires ${name}.`);
    const value=world[name](...args);if(value?.then)throw new Error(`Native pet update environment requires synchronous ${name}.`);return value;
  };
  const state=actor=>{if(!actor?.execution)throw new Error('Native pet update environment requires actor.execution.');return actor.execution;};
  const integer=value=>{if(!Number.isInteger(value))throw new Error('Native pet update environment requires integer field.');return value|0;};
  function invoke(actor,table,slot,...args){
    if(world.invokeNativePetUpdateEnvironmentVirtual===undefined&&(isNativeBreedVtable(table)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(table?.address))){
      if(slot===0x18c)return createNativePetSocialObjects(world).actorVirtual(actor,table,slot,...args);
      if(slot===0x8c8)return createNativePetActionMapping(world).invoke(actor,table,slot,...args);
      if(slot===0x790)return createNativePetEventInsertion(world).invoke(actor,table,slot,...args);
      if(slot===0x94)return createNativeStackScheduling(actor,world).getLayeredFramesRemaining(...args);
      if(slot===0x820)return createNativePetAlertActions(world).invoke(actor,table,slot,...args);
      if(slot===0x2b8)return Number((randomSample(()=>call('nextRandom'))>>2)%100<args[0]);
      if(slot===0x370)return createNativePetSocialAwareness(world).invoke(actor,table,slot,...args); //AmIOverlappingWithSprite1 4b5fd0
    }
    if(slot===0x4f0&&(isNativeBreedVtable(table)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(table?.address)))return updateBlink(actor);
    if(slot===0x350||slot===0x310)return createNativePetStateVirtuals(world).invoke(actor,table,slot,...args);
    return call('invokeNativePetUpdateEnvironmentVirtual',actor,table,slot,...args);
  }
  const nil=value=>value===null||value===0;
  function getPetUpdateNamePointer(_actor, info) {
    const pointer = createNativePetIdentityInfo(world).getText(info); //4b9f70
    if (pointer === NATIVE_EMPTY_IDENTITY_TEXT) return 0x5b6428;
    const heap = nativeRuntimeMemoryFor(pointer) ?? nativeRuntimeMemoryFor(info);
    if (heap) return heap.token(pointer);
    if (Number.isInteger(pointer) && pointer >= -0x80000000 && pointer <= 0xffffffff) return pointer >>> 0;
    throw new Error('Native pet update environment requires actual text pointer identity.');
  }
  function handleMiscEnvironment(actor){
    const s=state(actor);
    if(integer(s.field3b6c)===-30000&&nil(s.field3f04)&&(Number(invoke(actor,s.field0,0x350))&255)){
      const ref=createNativePetStartupWorldReferences(world).caseReference();
      let outside;
      try{outside=!(Number(invoke(actor,s.field0,0x370,ref.fieldc))&255);}
      catch(error){if(Number.isInteger(error?.nativeCode))createNativeReferenceLink(world).destroy(ref,0);throw error;}
      const next=ref.field4;ref.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;
      if(next!==ref){next.field8=ref.field8;ref.field8.field4=ref.field4;ref.field8=ref;ref.field4=ref;}
      if(outside)s.field3b6c=50;
    }
    if(integer(s.flag4914)&255){
      const table=s.field0;
      if(!('global66acf8' in world))throw new Error('Native pet update environment requires global66acf8.');
      const second=world.global66acf8,first=world.global66acf8;
      invoke(actor,table,0x790,23,first,second);
      s.flag4914=0;
    }
  }
  function* handleEventsTask(actor){
    const s=state(actor),dirty=integer(s.flag4b54)&255;
    if(integer(s.field4b4c)!==0)return yield* resolveNativeTaskResultTask(world.handleNativeNonemptyPetEvents4ffea0===undefined?createNativePetEventDispatch(world).handleTask(actor):call('handleNativeNonemptyPetEvents4ffea0',actor));
    if(dirty){const manager=s.field3d50,table=manager.field0;if(world.invokeNativePetUpdateGoalManagerVirtual===undefined&&table===NATIVE_GOAL_MANAGER_VTABLE)createNativeGoalInsertion(actor,world).printGoals(manager);else call('invokeNativePetUpdateGoalManagerVirtual',actor,manager,table,0x28);}
    const count=integer(s.field4b4c),storage=s.field4b48.field0;
    for(let i=0;i<count;i++)createNativePetEventDispatch(world).destroy(actor,storage,i);
    s.field4b4c=0;s.flag4b54=0;
  }
  const handleEvents=(...args)=>runNativeSynchronousTask(handleEventsTask(...args));
  //51d770..51d8cc: blink width and sleep/wake requests, shared CRT draws.
  function updateBlink(actor){
    const s=state(actor),v=(slot,...args)=>invoke(actor,s.field0,slot,...args);
    const draw=()=>randomSample(()=>call('nextRandom'))>>2;
    const ticks=integer(s.field3e30);
    if(ticks>0){s.field3e30=(ticks-1)|0;return;}
    if(!(integer(s.flag3e34)&255)){
      s.field3e38=s.field322c;s.field322c=100;s.field3228=100;
      const value=draw();s.flag3e34=1;s.field3e30=value%2+2;return;
    }
    const width=s.field3e38;s.field322c=width;s.field3228=width;
    const value=draw();s.flag3e34=0;s.field3e30=value%100+30;
    if((integer(s.flag3e35)&255)&&integer(call('getScriptCallbackGlobals',actor).field30)!==0&&!(Number(v(0x310))&255)){
      v(0x820,10);
      if(Number(v(0x2b8,50))&255)s.field3e30=(integer(s.field3e30)*2)|0;
      if(Number(v(0x2b8,5))&255)s.flag3e35=0;
      return;
    }
    const brain=()=>s.field4b64.field9b0;
    const valueAt=offset=>world.getPetUpdateBrainValue===undefined?getNativePetUpdateBrainValue(actor,brain(),offset,world):call('getPetUpdateBrainValue',actor,brain(),offset);
    if(integer(valueAt(0x2c))>=98||integer(valueAt(0x58))>=90){
      if(Number(v(0x2b8,10))&255)v(0x820,4);
    }
  }
  //51d5e0..51d767, including all countdown/RNG and layer ordering.
  function handleMiscLayering(actor){
    const s=state(actor),v=(slot,...args)=>invoke(actor,s.field0,slot,...args);
    v(0x4f0);
    if(integer(s.field3dbc)!==0&&!integer(v(0x94,1)))v(0x8c8,s.field3dbc,1,1);
    if(integer(s.field3e9c)!==0&&!integer(v(0x94,0)))v(0x8c8,integer(s.field3e9c)===1?0x267:0x268,1,0);
    const ticks=integer(s.field3e98);
    if(ticks<=0){
      if(!integer(v(0x94,0))&&(Number(v(0x2b8,25))&255)&&integer(s.field3e80)!==100&&!(Number(v(0x310))&255)){
        if((Number(v(0x2b8,50))&255)&&(integer(v(0x18c,1))!==0||integer(call('getScriptCallbackGlobals',actor).field30)!==0))v(0x8c8,0x20b,1,0);
        else if(integer(s.field3210)===0)v(0x8c8,0x20c,1,2);
      }
      s.field3e98=((randomSample(()=>call('nextRandom'))>>2)%200)+60;
    }else s.field3e98=(ticks-1)|0;
    if(integer(s.flag4910)&255){
      const table=s.field0;
      const count=((randomSample(()=>call('nextRandom'))>>2)%2)+1; //490bc0(1,2)
      invoke(actor,table,0x8c8,0x263,count,0);
      v(0x8c8,0x264,1,0);s.flag4910=0;
    }
  }
  return {handleMiscEnvironment,handleMiscLayering,handleEvents,handleEventsTask,getPetUpdateNamePointer,
    hostServices:{handleMiscEnvironment,handleMiscLayering,handleEvents,handleEventsTask,getPetUpdateNamePointer}};
}

