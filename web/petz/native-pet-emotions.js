import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeReferenceLink,constructNativeSpriteReference} from './native-reference-link.js';
import {createNativePetEmotionBehavior} from './native-pet-emotion-behavior.js';
import { createNativeInteractionTokens, zeroNativeInteractionToken } from "./native-petting-cleanup.js";

// Original PE SHA256 908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab.
// EmotionManager 4ff2c0/4ff470/4ff4c0/4ff520/4ff540/4ff580/4ff680.
// field4 = fixed-address 30-slot EmotionToken array, field8 = constructed count,
// fieldc = capacity, field10 = signed countdown, field14 = owning actor.
// Tokens: field0 vtable, field4 id, field8/field18 embedded reference rings,
// field28 started, field2c lifetime. Raw +14/+24 alias reference.fieldc; do NOT
// add duplicate fields. All writes preserve token and embedded reference identity.
// Actor +3d04 is stateMachine.field4; other actor fields are in execution.
//
// Synchronous services (this=world), required only when reached:
// resolveReferenceLinkHead(resource,adjustedOffset), linkBallStateResource(...)
// use native-reference-link.js's ABI. castPetEmotionOwner(owner) is RTTI
// __RTDynamicCast(Sprite->Pet, throw=true), not an invented successful cast.
// getPetEmotionTime(owner) supplies signed time(NULL).
// removePetEmotionGoals(owner,liveGoalManager,resource,false) implements 51bf60.
// dispatchPetEmotionBehavior(owner,token,virtualOffset,address) implements the
// remaining REAL behavior bodies; never a substitute decrement or RNG draw.
// getPetEmotionName(owner,id) supplies +308's shared sprintf buffer (535400).
// writePetEmotionDiagnostic(window,line,format,...args) implements 4dcac0.
// print reads execution.field3ce8 (0/null disables), field4b64.flag5bbb0,
// field3694 (signed WORD), field3696 (live C-string backing). Target resources
// are actors with execution.field3696. All 30 diagnostic rows are written.
// Optional dispatchPetEmotions(owner,token) overrides the owner virtual +2fc.
// Unknown vtables require callPetEmotionManagerVirtual(manager,offset,...args),
// initializePetEmotionToken(actor,token), destroyPetEmotionToken(actor,token,0).
// Construction does NOT initialize field10/field14: call initEmotions afterward.
// No RNG is consumed by any implemented manager or dispatch-router body.
export const NATIVE_EMOTION_MANAGER_VTABLE = Object.freeze({ address: 0x5be078 });
export const NATIVE_EMOTION_TOKEN_VTABLE = Object.freeze({ address: 0x5be06c });

const fail = name => { throw new Error(`Native pet emotions requires ${name}.`); };
const object = (value, name) => {
  if (!value || typeof value !== "object" || Array.isArray(value)) fail(name);
  return value;
};
const signed = (value, name) => {
  if (!Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff) fail(`signed ${name}`);
  return value;
};
const read = (record, field) => signed(record[field], field);
const state = owner => object(object(owner, "owner").execution, "owner.execution");
const pointer = (value, name) => {
  if (value === null || value === 0) return false;
  if (value === undefined) fail(name);
  return true;
};

export function createNativeEmotionToken() {
  return constructNativeEmotionToken({});
}

export function constructNativeEmotionToken(token) {
  createNativeInteractionTokens().construct(token);
  token.field28 = 0; token.field2c = 0;
  token.field0 = NATIVE_EMOTION_TOKEN_VTABLE;
  return token;
}

export function createNativeEmotionManager() {
  return { field0: NATIVE_EMOTION_MANAGER_VTABLE,
    field4: Array.from({ length: 30 }, createNativeEmotionToken), field8: 30, fieldc: 30 };
}

export function createNativePetEmotions(actor, world) {
  const interaction = createNativeInteractionTokens(world);
  const invoke = (name, ...args) => {
    if(name==='dispatchPetEmotionBehavior'&&world[name]===undefined&&args[2]===0x77c&&args[3]===0x535640){const table=args[0]?.execution?.field0;if(isNativeBreedVtable(table)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(table?.address))return createNativePetEmotionBehavior(world).execute4(args[0],args[1]);}
    if(name==='dispatchPetEmotionBehavior'&&world[name]===undefined&&args[2]===0x784&&args[3]===0x535860){const table=args[0]?.execution?.field0;if(isNativeBreedVtable(table)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(table?.address))return createNativePetEmotionBehavior(world).execute5(args[0],args[1]);}
    if(name==='getPetEmotionTime'&&world[name]===undefined&&typeof world.nextUnixTime==='function'){const value=world.nextUnixTime();if(value?.then)fail('synchronous getPetEmotionTime');return value;}
    if (name === 'castPetEmotionOwner' && world[name] === undefined) {
      const table = args[0]?.execution?.field0;
      if (isNativeBreedVtable(table) || [0x5b7e28,0x5b88c0,0x5b92d8].includes(table?.address)) return args[0];
    }
    if (typeof world?.[name] !== "function") fail(name==='dispatchPetEmotionBehavior'?`${name} (emotion${args[1]?.field4}, slot0x${Number(args[2]).toString(16)}, body0x${Number(args[3]).toString(16)})`:name);
    const result = world[name](...args);
    if (result && typeof result.then === "function") fail(`synchronous ${name}`);
    return result;
  };
  const slotIn = (storage, index) => {
    if (!Array.isArray(storage)) fail("live EmotionToken storage");
    return object(storage[index], `EmotionToken[${index}]`);
  };
  const slot = (manager, index) => slotIn(manager.field4, index);
  const virtual = (manager, offset, body, ...args) => {
    if (object(manager.field0, "manager vtable").address !== 0x5be078) {
      return invoke("callPetEmotionManagerVirtual", manager, offset, ...args);
    }
    return body(manager, ...args);
  };
  function initializeToken(token) {
    if (object(token.field0, "token vtable").address !== 0x5be06c) {
      invoke("initializePetEmotionToken", actor, token); return;
    }
    interaction.initialize(token);
    token.field28 = 0; token.field2c = 0;
  }
  function clearEmotion(manager, index) {
    initializeToken(slot(manager, signed(index, "emotion index")));
  }
  function copyToken(destination, source) {
    interaction.copy(destination, source);
    destination.field28 = read(source, "field28");
    destination.field2c = read(source, "field2c");
  }
  function copyEmotion(manager, sourceIndex, destinationIndex) {
    const storage = manager.field4;
    const source = slotIn(storage, signed(sourceIndex, "source index"));
    const destination = slotIn(storage, signed(destinationIndex, "destination index"));
    copyToken(destination, source);
  }
  function printOutEmotions(manager) {
    const execution = state(manager.field14), window = execution.field3ce8;
    if (!pointer(window, "owner.execution.field3ce8")) return;
    const sex = object(execution.field4b64, "owner.execution.field4b64").flag5bbb0;
    if (!Number.isInteger(sex) || sex < 0 || sex > 255) fail("byte flag5bbb0");
    const id = execution.field3694;
    if (!Number.isInteger(id) || id < -32768 || id > 32767) fail("signed WORD field3694");
    invoke("writePetEmotionDiagnostic", window, 0, "%s: %s %d",
      execution.field3696, sex ? "female" : "male", id);
    for (let i = 0; i < 30; i++) {
      const token = slot(manager, i), emotion = read(token, "field4");
      if (emotion === -1) {
        invoke("writePetEmotionDiagnostic", state(manager.field14).field3ce8, i + 1, " ".repeat(41));
      } else {
        const from = object(token.field18, "field18").fieldc;
        const of = object(token.field8, "field8").fieldc;
        const lifetime = read(token, "field2c");
        const name = invoke("getPetEmotionName", manager.field14, emotion);
        invoke("writePetEmotionDiagnostic", state(manager.field14).field3ce8, i + 1,
          "%d: %s of %d of %s from %s", i, name, lifetime, state(of).field3696, state(from).field3696);
      }
    }
  }
  function initEmotions(manager, owner = actor) {
    manager.field14 = owner;
    manager.field10 = 40;
    const count = read(manager, "field8"), storage = manager.field4;
    for (let i = 0; i < (count >>> 0); i++) {
      const token = slotIn(storage, i);
      if (object(token.field0, "token vtable").address === 0x5be06c) interaction.destroy(token);
      else invoke("destroyPetEmotionToken", actor, token, 0);
    }
    const newCount = read(manager, "field8"), newStorage = manager.field4;
    // 4ff90f zeros the complete allocation before reconstructing any token.
    // Embedded records model addresses, so zero their contents, not identities.
    for (let i = 0; i < (newCount >>> 0); i++) {
      const token = slotIn(newStorage, i);
      object(token.field8, "field8"); object(token.field18, "field18");
      zeroNativeInteractionToken(token);
      token.field28 = 0; token.field2c = 0;
    }
    for (let i = 0; i < (newCount >>> 0); i++) {
      const token = slotIn(newStorage, i);
      interaction.construct(token);
      token.field28 = 0; token.field2c = 0;
      token.field0 = NATIVE_EMOTION_TOKEN_VTABLE;
    }
    virtual(manager, 0x20, printOutEmotions);
  }
  function deleteEmotion(manager, index) {
    for (let i = signed(index, "emotion index"); i < 29; i++) {
      virtual(manager, 0x10, copyEmotion, i + 1, i);
    }
    virtual(manager, 0xc, clearEmotion, 29);
    virtual(manager, 0x20, printOutEmotions);
  }
  function addEmotion(manager, source) {
    const of = object(source.field8, "source.field8").fieldc;
    if (!pointer(of, "source.field8.fieldc")) return;
    if (!pointer(object(source.field18, "source.field18").fieldc, "source.field18.fieldc")) return;
    const storage = manager.field4;
    let i = 0;
    for (; i < 30; i++) {
      const token = slotIn(storage, i), id = read(token, "field4");
      if (id === -1) break;
      if (id === read(source, "field4") && token.field8.fieldc === of &&
          token.field18.fieldc === source.field18.fieldc) {
        const lifetime = read(source, "field2c");
        if (read(token, "field2c") < lifetime) token.field2c = lifetime;
        return;
      }
    }
    if (i === 30) {
      invoke("getPetEmotionName", manager.field14, read(source, "field4"));
      return; // The following native log target is 4098f0 (RET).
    }
    const owner = object(invoke("castPetEmotionOwner", manager.field14), "RTTI Pet result");
    if (read(object(owner.stateMachine, "owner.stateMachine"), "field4") === 48) return;
    copyToken(slot(manager, i), source);
    slot(manager, i).field28 = 0;
    virtual(manager, 0x20, printOutEmotions);
  }
  function getEmotion(manager, id, target) {
    const storage = object(manager, "emotion manager").field4;
    for (let i = 0; i < 30; i++) {
      const token = slotIn(storage, i), current = read(token, "field4");
      if (current === -1) break;
      if (current === id && token.field8.fieldc === target) return read(token, "field2c");
    }
    return 0;
  }
  // 535500: unlike the manager loops, the aggregate getter stops on ZERO,
  // not -1. Empty constructed slots therefore do not hide later live entries.
  function getEmotionLevel(owner, id) {
    signed(id, "emotion id");
    if (id < 1 || id > 10) return 0;
    const positive = ((id - 1) & ~1) + 1, negative = positive + 1;
    const storage = object(state(owner).field3d54, "emotion manager").field4;
    let total = 0;
    for (let i = 0; i < 30; i++) {
      const token = slotIn(storage, i), current = read(token, "field4");
      if (current === 0) break;
      if (current === positive) total = (total + read(token, "field2c")) | 0;
      else if (current === negative) total = (total - read(token, "field2c")) | 0;
    }
    const value = Math.max(0, Math.min(100, (total + 50) | 0));
    return id === positive ? value : 100 - value;
  }
  function removeEmotionsFor(manager, target) {
    for (let i = 0; i < 30; i++) {
      const token = slot(manager, i);
      if (read(token, "field4") === -1) break;
      if (token.field8.fieldc === target || token.field18.fieldc === target) {
        virtual(manager, 0x18, deleteEmotion, i);
        i = -1; // 4ff81d restarts, unlike UpdateEmotions' deliberate skip.
      }
    }
  }
  function simpleEmotion(owner, token) {
    if (read(token, "field28") === 0) {
      const lifetime = read(token, "field2c");
      token.field28 = 1;
      if (lifetime > 75) {
        invoke("removePetEmotionGoals", owner, state(owner).field3d50, token.field8.fieldc, false);
        invoke("removePetEmotionGoals", owner, state(owner).field3d50, token.field18.fieldc, false);
      }
    }
    token.field2c = (read(token, "field2c") - 1) | 0;
  }
  function* dispatchEmotionsTask(owner, token) {
    if (read(object(owner.stateMachine, "owner.stateMachine"), "field4") === 48) return;
    const now = signed(invoke("getPetEmotionTime", owner), "time_t");
    if (((now - read(state(owner), "field3ecc")) | 0) < 5) return;
    const id = read(token, "field4");
    if (id === 1 || id === 2) { simpleEmotion(owner, token); return; }
    const route = {
      4: [0x77c, 0x535640], 5: [0x784, 0x535860], 6: [0x780, 0x535900],
      8: [0x788, 0x535f60], 10: [0x78c, 0x536170],
    }[id];
    if(route){
      if(world.dispatchPetEmotionBehaviorTask!==undefined)yield* resolveNativeTaskResultTask(invoke('dispatchPetEmotionBehaviorTask',owner,token,...route));
      else if(world.dispatchPetEmotionBehavior===undefined&&route[0]===0x77c&&route[1]===0x535640&&(isNativeBreedVtable(owner?.execution?.field0)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(owner?.execution?.field0?.address)))yield* createNativePetEmotionBehavior(world).execute4Task(owner,token);
      else if(world.dispatchPetEmotionBehavior===undefined&&route[0]===0x784&&route[1]===0x535860&&(isNativeBreedVtable(owner?.execution?.field0)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(owner?.execution?.field0?.address)))yield* createNativePetEmotionBehavior(world).execute5Task(owner,token);
      else if(world.dispatchPetEmotionBehavior===undefined&&route[0]===0x780&&route[1]===0x535900&&(isNativeBreedVtable(owner?.execution?.field0)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(owner?.execution?.field0?.address)))yield* createNativePetEmotionBehavior(world).execute6Task(owner,token);
      else if(world.dispatchPetEmotionBehavior===undefined&&route[0]===0x788&&route[1]===0x535f60&&(isNativeBreedVtable(owner?.execution?.field0)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(owner?.execution?.field0?.address)))yield* createNativePetEmotionBehavior(world).execute8Task(owner,token);
      else if(world.dispatchPetEmotionBehavior===undefined&&route[0]===0x78c&&route[1]===0x536170&&(isNativeBreedVtable(owner?.execution?.field0)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(owner?.execution?.field0?.address)))yield* createNativePetEmotionBehavior(world).execute10Task(owner,token);
      else yield* resolveNativeTaskResultTask(invoke('dispatchPetEmotionBehavior',owner,token,...route));
    }
  }
  function* updateEmotionsTask(manager) {
    const countdown = (read(manager, "field10") - 1) | 0;
    manager.field10 = countdown;
    if (countdown > 0) return;
    manager.field10 = 20;
    for (let i = 0; i < 30; i++) {
      const token = slot(manager, i);
      if (read(token, "field4") === -1) break;
      if (read(token, "field2c") <= 0) virtual(manager, 0x18, deleteEmotion, i);
      else if(world?.dispatchPetEmotionsTask!==undefined)yield* resolveNativeTaskResultTask(invoke('dispatchPetEmotionsTask',manager.field14,token));
      else if (world?.dispatchPetEmotions !== undefined) yield* resolveNativeTaskResultTask(invoke("dispatchPetEmotions", manager.field14, token));
      else yield* dispatchEmotionsTask(manager.field14, token);
    }
    virtual(manager, 0x20, printOutEmotions);
  }
  const dispatchEmotions=(...args)=>runNativeSynchronousTask(dispatchEmotionsTask(...args)),updateEmotions=(...args)=>runNativeSynchronousTask(updateEmotionsTask(...args));
  return { initEmotions, updateEmotions,updateEmotionsTask,dispatchEmotionsTask, clearEmotion, copyEmotion, deleteEmotion,
    addEmotion, getEmotion, getEmotionLevel, removeEmotionsFor, printOutEmotions, dispatchEmotions, initializeToken };
}

// EmotionToken4ff140 parameter constructor owns two by-value arguments and
// the two additional copies passed to InteractionToken519320.
export function constructNativeParameterizedEmotionToken(world,token,id,lifetime,first,second){
 const heap=nativeRuntimeMemoryFor(token),raw=heap.registerStackStorage(new Uint8Array(32)),views=createNativeHeapRecordViews(heap,raw),links=createNativeReferenceLink(world);
 for(let n=0;n<32;n+=4)views.pointers.add(n);
 const a=views.record(0,16),b=views.record(16,16);let copied=[],embedded=[];
 const copy=(to,from)=>{constructNativeSpriteReference(to);links.assign(to,from.fieldc);return to;};
 const retire=r=>{const next=r.field4;if(next!==r){next.field8=r.field8;r.field8.field4=next;}};
 try{
  copied.push(b);copy(b,second);copied.push(a);copy(a,first);
  token.field4=id;embedded.push(token.field8);copy(token.field8,a);embedded.push(token.field18);copy(token.field18,b);
  token.field0={address:0x5b87c8};retire(a);retire(b);copied=[];
  token.field28=0;token.field2c=lifetime;token.field0=NATIVE_EMOTION_TOKEN_VTABLE;
  retire(first);retire(second);heap.releaseStackStorage(raw);return token;
 }catch(error){if(Number.isInteger(error?.nativeCode)){for(const r of embedded.reverse())links.destroy(r,0);for(const r of copied.reverse())links.destroy(r,0);links.destroy(first,0);links.destroy(second,0);heap.releaseStackStorage(raw);}throw error;}
}
