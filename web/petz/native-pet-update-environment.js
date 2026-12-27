import {getNativeBreedVtableEvidence} from './native-breed-startup-values.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {constructNativeSpriteReference} from './native-reference-link.js';
import {createNativePetLocomotionVirtuals} from './native-pet-locomotion-virtuals.js';
import {createNativePetPeerRelationshipUpdate} from './native-pet-peer-relationship-update.js';
import {createNativeTraitMapping} from './native-trait-mapping.js';
import {constructNativeParameterizedEmotionToken,createNativePetEmotions} from './native-pet-emotions.js';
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
import { nativeRuntimeMemoryFor } from '../shared/native-runtime-memory.js';
import {printNativePetGoals} from './native-goal-insertion.js';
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
const DONE_RESULT = Object.freeze({ value: undefined, done: true });
const DONE_TASK = Object.freeze({
  next() { return DONE_RESULT; },
  throw(error) { throw error; },
  return(value) { return { value, done: true }; },
  [Symbol.iterator]() { return this; },
});
const isBasePetAddress = address => address === 0x5b7e28 || address === 0x5b88c0 || address === 0x5b92d8;
const environmentsByWorld = new WeakMap();

export function createNativePetUpdateEnvironment(world) {
  if (world && (typeof world === 'object' || typeof world === 'function')) {
    const existing = environmentsByWorld.get(world);
    if (existing) return existing;
  }
  let socialObjects,actionMapping,eventInsertion,alertActions,socialAwareness,stateVirtuals,identityInfo,locomotionVirtuals,peerRelationshipUpdate,linksCache,worldRefs,eventDispatch;
  const stackSchedulings=new WeakMap(),traitMappings=new WeakMap(),petEmotions=new WeakMap();
  const call=(name,...args)=>{
    if(typeof world[name]!=='function')throw new Error(`Native pet update environment requires ${name}.`);
    const value=world[name](...args);if(value?.then)throw new Error(`Native pet update environment requires synchronous ${name}.`);return value;
  };
  const nextRandom=()=>call('nextRandom');
  const state=actor=>{if(!actor?.execution)throw new Error('Native pet update environment requires actor.execution.');return actor.execution;};
  const integer=value=>{if(!Number.isInteger(value))throw new Error('Native pet update environment requires integer field.');return value|0;};
  function traitMappingFor(actor){
    let mapping=traitMappings.get(actor);
    if(!mapping){mapping=createNativeTraitMapping(actor,world);traitMappings.set(actor,mapping);}
    return mapping;
  }
  function emotionsFor(actor){
    let emotions=petEmotions.get(actor);
    if(!emotions){emotions=createNativePetEmotions(actor,world);petEmotions.set(actor,emotions);}
    return emotions;
  }
  function invoke(actor,table,slot,...args){
    if(world.invokeNativePetUpdateEnvironmentVirtual===undefined&&(isNativeBreedVtable(table)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(table?.address))){
      if(slot===0x18c)return (socialObjects??=createNativePetSocialObjects(world)).actorVirtual(actor,table,slot,...args);
      if(slot===0x8c8)return (actionMapping??=createNativePetActionMapping(world)).invoke(actor,table,slot,...args);
      if(slot===0x790)return (eventInsertion??=createNativePetEventInsertion(world)).invoke(actor,table,slot,...args);
      if(slot===0x94){let sched=stackSchedulings.get(actor);if(!sched){sched=createNativeStackScheduling(actor,world);stackSchedulings.set(actor,sched);}return sched.getLayeredFramesRemaining(...args);}
      if(slot===0x820)return (alertActions??=createNativePetAlertActions(world)).invoke(actor,table,slot,...args);
      if(slot===0x2b8)return Number((randomSample(nextRandom)>>2)%100<args[0]);
      if(slot===0x370)return (socialAwareness??=createNativePetSocialAwareness(world)).invoke(actor,table,slot,...args); //AmIOverlappingWithSprite1 4b5fd0
    }
    if(slot===0x4f0&&(isNativeBreedVtable(table)||isBasePetAddress(table?.address)))return updateBlink(actor);
    if(slot===0x350||slot===0x310)return (stateVirtuals??=createNativePetStateVirtuals(world)).invoke(actor,table,slot,...args);
    return call('invokeNativePetUpdateEnvironmentVirtual',actor,table,slot,...args);
  }
  const nil=value=>value===null||value===0;
  function getPetUpdateNamePointer(_actor, info) {
    const pointer = (identityInfo??=createNativePetIdentityInfo(world)).getText(info); //4b9f70
    if (pointer === NATIVE_EMPTY_IDENTITY_TEXT) return 0x5b6428;
    const heap = nativeRuntimeMemoryFor(pointer) ?? nativeRuntimeMemoryFor(info);
    if (heap) return heap.token(pointer);
    if (Number.isInteger(pointer) && pointer >= -0x80000000 && pointer <= 0xffffffff) return pointer >>> 0;
    throw new Error('Native pet update environment requires actual text pointer identity.');
  }
  // Pig.dog's own +4f4 (100022a0..1000290a): the imported 51d8d0 first; then, once
  // timeGetTime()/17 passes +4c04, biorhythm 1 above 61 drops by one (+72c/+730)
  // and the next time is now + rand2(5,10)*60; and with +3d04 at 9, trait 2 above
  // 60 with emotion 4 below 50, or trait 3 below 30 with emotion 6 below 50, each
  // on a 30% chance, adds EmotionToken(4 or 6, 0x37) about +3ee4 (or the cursor).
  function handleMiscEnvironment(actor){
    baseMiscEnvironment(actor);
    if(getNativeBreedVtableEvidence(state(actor).field0)?.name==='Pig.dog')pigMiscEnvironment(actor);
  }
  function pigMiscEnvironment(actor){
    const s=state(actor);
    const now=Math.floor((call('timeGetTime')>>>0)/17)>>>0;
    if((s.field4c04>>>0)<now){
      const value=((locomotionVirtuals??=createNativePetLocomotionVirtuals(world)).invoke(actor,s.field0,0x72c,actor,1)-1)|0;
      if(value>60)(peerRelationshipUpdate??=createNativePetPeerRelationshipUpdate(world)).child(actor,s.field0,0x730,actor,1,value);
      const r=((randomSample(nextRandom)>>2)%6+5)|0; //rand2(5,10) 490bc0
      s.field4c04=(now+Math.imul(r,60))>>>0;
    }
    if((s.field3d04|0)!==9)return;
    const mapping=traitMappingFor(actor);
    let kind=0;
    if(mapping.value(2,actor)>60&&(stateVirtuals??=createNativePetStateVirtuals(world)).invoke(actor,s.field0,0x2e8,4)<50&&((randomSample(nextRandom)>>2)%100)<30)kind=4;
    else if(mapping.value(3,actor)<30&&(stateVirtuals??=createNativePetStateVirtuals(world)).invoke(actor,s.field0,0x2e8,6)<50&&((randomSample(nextRandom)>>2)%100)<30)kind=6;
    if(!kind)return;
    const links=linksCache??=createNativeReferenceLink(world);
    // Port frame includes two synthesized by-value references at +d8/+e8.
    // The latter ends at +f8; the original separate argument pushes are not
    // covered by its prologue SUB ESP,f4 alone.
    const heap=nativeRuntimeMemoryFor(actor),raw=heap.registerStackStorage(heap.borrowStackBytes?heap.borrowStackBytes(0xf8):new Uint8Array(0xf8)),views=createNativeHeapRecordViews(heap,raw);
    const reference=at=>{views.pointers.add(at);views.pointers.add(at+4);views.pointers.add(at+8);views.pointers.add(at+12);return constructNativeSpriteReference(views.record(at,16));};
    const subject=()=>{const sprite=s.field3ee4;return sprite===null||sprite===0?(worldRefs??=createNativePetStartupWorldReferences(world)).cursor():sprite;};
    const live=[];let event=null;
    const retireEvent=()=>{if(event===null)return;event.field0={address:0x5b87c8};event.field18.field0={address:0x5b57ec};links.destroy(event.field18,0);links.destroy(event.field8,0);event=null;}; //InteractionToken 51aaf0
    try{
      const first=reference(kind===4?0x90:0x20);links.assign(first,subject());live.push(first); //Get_g_CursorSprite 4ba5a0 or +3ee4
      const second=reference(kind===4?0x30:0x60);links.assign(second,subject());live.push(second);
      const token=views.record(0xa4,0x30);views.pointers.add(0xa4);for(const offset of[0xac,0xbc]){views.pointers.add(offset);views.pointers.add(offset+4);views.pointers.add(offset+8);views.pointers.add(offset+12);views.embed(token,offset===0xac?'field8':'field18',views.record(offset,16));}
      const later=reference(0xd8);links.assign(later,first.fieldc); //the second argument, built first
      const earlier=reference(0xe8);links.assign(earlier,second.fieldc);
      event=constructNativeParameterizedEmotionToken(world,token,kind,0x37,earlier,later);
      const manager=s.field3d54;
      if(manager.field0?.address===0x5be078&&world.invokeNativePetGoalNotificationManagerVirtual===undefined)emotionsFor(actor).addEmotion(manager,event);
      else call('invokeNativePetGoalNotificationManagerVirtual',actor,manager,manager.field0,0x14,event);
      retireEvent();
      while(live.length)links.destroy(live.pop(),0);
      heap.releaseStackStorage(raw);
    }catch(error){if(Number.isInteger(error?.nativeCode)){retireEvent();while(live.length)links.destroy(live.pop(),0);heap.releaseStackStorage(raw);}throw error;}
  }
  function baseMiscEnvironment(actor){
    const s=state(actor);
    if(integer(s.field3b6c)===-30000&&nil(s.field3f04)&&(Number(invoke(actor,s.field0,0x350))&255)){
      const ref=(worldRefs??=createNativePetStartupWorldReferences(world)).caseReference();
      let outside;
      try{outside=!(Number(invoke(actor,s.field0,0x370,ref.fieldc))&255);}
      catch(error){if(Number.isInteger(error?.nativeCode))(linksCache??=createNativeReferenceLink(world)).destroy(ref,0);throw error;}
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
  function* handleNonemptyEventsTask(actor){
    return yield* resolveNativeTaskResultTask(world.handleNativeNonemptyPetEvents4ffea0===undefined?(eventDispatch??=createNativePetEventDispatch(world)).handleTask(actor):call('handleNativeNonemptyPetEvents4ffea0',actor));
  }
  function handleEventsTask(actor){
    const s=state(actor),dirty=integer(s.flag4b54)&255;
    if(integer(s.field4b4c)!==0)return handleNonemptyEventsTask(actor);
    if(dirty){const manager=s.field3d50,table=manager.field0;if(world.invokeNativePetUpdateGoalManagerVirtual===undefined&&table===NATIVE_GOAL_MANAGER_VTABLE)printNativePetGoals(manager,world);else call('invokeNativePetUpdateGoalManagerVirtual',actor,manager,table,0x28);}
    const count=integer(s.field4b4c);
    if(count>0){
      const storage=s.field4b48.field0;
      for(let i=0;i<count;i++)(eventDispatch??=createNativePetEventDispatch(world)).destroy(actor,storage,i);
    }
    s.field4b4c=0;s.flag4b54=0;
    return DONE_TASK;
  }
  const handleEvents=actor=>{const r=handleEventsTask(actor);return r===DONE_TASK?undefined:runNativeSynchronousTask(r);};
  //51d770..51d8cc: blink width and sleep/wake requests, shared CRT draws.
  function updateBlink(actor){
    const s=state(actor);
    const ticks=integer(s.field3e30);
    if(ticks>0){s.field3e30=(ticks-1)|0;return;}
    if(!(integer(s.flag3e34)&255)){
      s.field3e38=s.field322c;s.field322c=100;s.field3228=100;
      const value=randomSample(nextRandom)>>2;s.flag3e34=1;s.field3e30=value%2+2;return;
    }
    const width=s.field3e38;s.field322c=width;s.field3228=width;
    const value=randomSample(nextRandom)>>2;s.flag3e34=0;s.field3e30=value%100+30;
    if((integer(s.flag3e35)&255)&&integer(call('getScriptCallbackGlobals',actor).field30)!==0&&!(Number(invoke(actor,s.field0,0x310))&255)){
      invoke(actor,s.field0,0x820,10);
      if(Number(invoke(actor,s.field0,0x2b8,50))&255)s.field3e30=(integer(s.field3e30)*2)|0;
      if(Number(invoke(actor,s.field0,0x2b8,5))&255)s.flag3e35=0;
      return;
    }
    const brain2c=s.field4b64.field9b0;
    const val2c=world.getPetUpdateBrainValue===undefined?getNativePetUpdateBrainValue(actor,brain2c,0x2c,world):call('getPetUpdateBrainValue',actor,brain2c,0x2c);
    let sleepy=integer(val2c)>=98;
    if(!sleepy){
      const brain58=s.field4b64.field9b0;
      const val58=world.getPetUpdateBrainValue===undefined?getNativePetUpdateBrainValue(actor,brain58,0x58,world):call('getPetUpdateBrainValue',actor,brain58,0x58);
      sleepy=integer(val58)>=90;
    }
    if(sleepy){
      if(Number(invoke(actor,s.field0,0x2b8,10))&255)invoke(actor,s.field0,0x820,4);
    }
  }
  //51d5e0..51d767, including all countdown/RNG and layer ordering.
  function handleMiscLayering(actor){
    const s=state(actor);
    invoke(actor,s.field0,0x4f0);
    if(integer(s.field3dbc)!==0&&!integer(invoke(actor,s.field0,0x94,1)))invoke(actor,s.field0,0x8c8,s.field3dbc,1,1);
    if(integer(s.field3e9c)!==0&&!integer(invoke(actor,s.field0,0x94,0)))invoke(actor,s.field0,0x8c8,integer(s.field3e9c)===1?0x267:0x268,1,0);
    const ticks=integer(s.field3e98);
    if(ticks<=0){
      if(!integer(invoke(actor,s.field0,0x94,0))&&(Number(invoke(actor,s.field0,0x2b8,25))&255)&&integer(s.field3e80)!==100&&!(Number(invoke(actor,s.field0,0x310))&255)){
        if((Number(invoke(actor,s.field0,0x2b8,50))&255)&&(integer(invoke(actor,s.field0,0x18c,1))!==0||integer(call('getScriptCallbackGlobals',actor).field30)!==0))invoke(actor,s.field0,0x8c8,0x20b,1,0);
        else if(integer(s.field3210)===0)invoke(actor,s.field0,0x8c8,0x20c,1,2);
      }
      s.field3e98=((randomSample(nextRandom)>>2)%200)+60;
    }else s.field3e98=(ticks-1)|0;
    if(integer(s.flag4910)&255){
      const table=s.field0;
      const count=((randomSample(nextRandom)>>2)%2)+1; //490bc0(1,2)
      invoke(actor,table,0x8c8,0x263,count,0);
      invoke(actor,s.field0,0x8c8,0x264,1,0);s.flag4910=0;
    }
  }
  const api={handleMiscEnvironment,handleMiscLayering,handleEvents,handleEventsTask,getPetUpdateNamePointer,
    hostServices:{handleMiscEnvironment,handleMiscLayering,handleEvents,handleEventsTask,getPetUpdateNamePointer}};
  if (world && (typeof world === 'object' || typeof world === 'function')) environmentsByWorld.set(world, api);
  return api;
}

