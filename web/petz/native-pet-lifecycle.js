import {createNativePetNotices,createNativePetNoticeFrame} from './native-pet-notices.js';
import { randomSample } from "./goal-selection.js";
import { nativeRuntimeMemoryFor } from '../shared/native-runtime-memory.js';
import { createNativePetChildFactory } from './native-pet-child-factory.js';
import { createNativePetChildRestoration } from './native-pet-child-restoration.js';
import {createNativePetLifecycleServices} from './native-pet-lifecycle-services.js';
import {nativeOberonSceneReferences} from './native-oberon-construction.js';
import {createNativeLnzObjectConstruction} from './native-lnz-object-construction.js';
import {createNativeLnzDestruction} from './native-lnz-destruction.js';
import {createNativeGenomeStartup} from './native-genome-startup.js';
import {createNativePetzInfoOwnedDestruction} from './native-petz-info-owned-destruction.js';
import {clearNativePregnancySires,detachNativeUnbornSire} from './native-unborn-sire.js';
import {nativeAreaAllowsYoungPets} from './native-young-pet-rooms.js';

// PetSprite 4d1270..4d138d; 4d1390..4d1588; 57eb30..57eb69.
// RunUpdate's receiver is pet+3430: 4d2db6 subtracts3430, 4d2dbc passes
// that owning pet to 4d1270. All execution offsets below are pet-relative.
// Original byte hashes/call evidence: tests/petz/test_native_pet_lifecycle.py.
//
// No initialization, surrogate pets, copied managers, or second RNG.
// execution.field4b64 is the LIVE PetzInfo. Its field5bc10, field5bc20, ...
// are pointer slots (null or records), not a new array or boolean flags.
// world.global66a810 is the SAME manager used by native-world-update:
// field4/field14 are reference records; field34 is its reference array and
// field38 the signed count. Never add duplicate manager.field10/field20.
// getPetLifecycleGlobals returns the live 668a88 singleton (478410);
// its field178..field188 are five individually addressed DWORDs.
//
// All services below are synchronous, receiver=world, first argument=actor:
// Shared actors default the five scene/index/brain/position boundaries to
// native-pet-lifecycle-services; explicit world callbacks retain precedence.
// getScriptCallbackGlobals(), getPetLifecycleGlobals(), getPettingGoalTime()
// (the existing signed time(NULL) clock), getMyAdoptedPetIndex(1),
// getPetLifecycleChildIndex(child,1) [child v+8fc],
// setPetLifecycleBrainValue(brain,offset,value) [embedded v+18],
// nextRandom() (existing shared raw MSVCRT stream, via randomSample),
// positionPetLifecycleChild(child,outputPoint,x,y) [child v+38],
// isPetUpdateNoticeQueued(), queuePetUpdateNotice(record),
// postPetUpdateMessage(hwnd,msg,wparam,lparam) (existing notice services).
// comparePetLifecycleSceneNames(left,right) is CRT _stricmp's signed result;
// needed only for ShlGlobals' translation table (field378 unsigned count,
// field380 source/field374 translated ANSI string arrays).
// assignPetLifecycleSceneReference(reference,scene) must use the existing
// assignWorldSceneReference implementation (+4 virtual-base adjustment),
// NOT sprite native-reference-link.assign's +130 adjustment.
//
// Lifecycle consumers, required only when reached:
// createPetLifecycleChild(index) [57eb70..57f186,1558 bytes]: asset/roster
// lookup, pet allocation/construction, adoption, scene insertion, naming;
// returns owning actor or null. Shared actors use the native factory default;
// an explicit callback retains precedence for composed hosts and trace tests.
// restorePetLifecycleChildren() [4d1590..4d1a42,1202 bytes]: saved-child
// roster matching/loading, reference ownership, scene insertion, positioning,
// notification and exception cleanup. Must perform that complete consumer.
// Shared saved-child restoration also uses its native consumer. This module
// does not call Init4d0800 independently of construction/admission.
export function createNativePetLifecycle(actor, world) {
  let defaults;
  const defaultNames=new Set(['assignPetLifecycleSceneReference','getMyAdoptedPetIndex','getPetLifecycleChildIndex','setPetLifecycleBrainValue','positionPetLifecycleChild']);
  const fail = name => { throw new Error(`Native pet lifecycle requires ${name}.`); };
  const record = (value, name) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) fail(name);
    return value;
  };
  const pointer = (value, name) => value === null ? null : record(value, name);
  const samePointer=(left,right)=>{
    if(left===right)return true;
    const memory=nativeRuntimeMemoryFor(left);
    if(!memory||memory!==nativeRuntimeMemoryFor(right))return false;
    const a=memory.bytes(left),b=memory.bytes(right);
    return a.buffer===b.buffer&&a.byteOffset===b.byteOffset;
  };
  const integer = (value, name, low = -0x80000000, high = 0x7fffffff) => {
    if (!Number.isInteger(value) || value < low || value > high) fail(name);
    return value;
  };
  // 4d12e6 only tests the pregnancy Genome pointer against zero. Actual
  // PetzInfo storage resolves its DWORD to null/an allocation; trace fixtures
  // may retain the original numeric pointer word.
  const pregnancyPresent = value => value === null ? false : typeof value === 'object'
    ? Boolean(record(value, 'pregnancy Genome')) : integer(value, 'PetzInfo.field5bb90', -0x80000000, 0xffffffff) !== 0;
  const byte = (value, name) => integer(value, name, 0, 255);
  const word = (value, name) => integer(value, name, -32768, 65535) & 65535;
  const boolean = (value, name) => typeof value === "boolean" ? value :
    (integer(value, name, -0x80000000, 0xffffffff) & 255) !== 0;
  const call = (name, ...args) => {
    if(world[name]===undefined&&['isPetUpdateNoticeQueued','queuePetUpdateNotice','postPetUpdateMessage'].includes(name))return createNativePetNotices(world).hostServices[name](actor,...args);
    if(defaultNames.has(name)&&world[name]===undefined&&nativeRuntimeMemoryFor(actor)){
      defaults??=createNativePetLifecycleServices(world).hostServices;
      return defaults[name](actor,...args);
    }
    if (name === 'createPetLifecycleChild' && world[name] === undefined && nativeRuntimeMemoryFor(actor)) {
      return createNativePetChildFactory(world).create(actor, ...args);
    }
    if (name === 'restorePetLifecycleChildren' && world[name] === undefined && nativeRuntimeMemoryFor(actor)) {
      return createNativePetChildRestoration(world).restore(actor);
    }
    if (typeof world?.[name] !== "function") fail(name);
    const value = world[name](actor, ...args);
    if (value && typeof value.then === "function") fail(`synchronous ${name}`);
    return value;
  };
  const state = () => record(actor?.execution, "actor.execution");
  const data = () => record(state().field4b64, "PetzInfo");
  const shell = () => record(call("getScriptCallbackGlobals"), "ShlGlobals");
  const globals = () => record(call("getPetLifecycleGlobals"), "668a88 singleton");
  const manager = () => record(world.global66a810, "global66a810");
  const text = value => {
    if(value instanceof Uint8Array){const end=value.indexOf(0);if(end<0)fail('terminated ANSI scene name');return String.fromCharCode(...value.subarray(0,end));}
    if (typeof value !== "string") fail("ANSI scene name");
    const name = value.split("\0", 1)[0];
    if ([...name].some(c => c.charCodeAt(0) > 255)) fail("ANSI scene name");
    return name;
  };
  const at = (array, index, name) => {
    if(!Array.isArray(array)&&nativeRuntimeMemoryFor(array))array=nativeRuntimeMemoryFor(array).pointerWords(array);
    if (!Array.isArray(array) || !(index in array)) fail(`${name}[${index}]`);
    return array[index];
  };
  const childSlot = index => pointer(data()[`field${(0x5bc10 + index * 16).toString(16)}`], "child pointer");

  // 4ced30 and the search portion of4ceb10; 47b130 translates before the
  // exact, case-sensitive scene comparison. A missing scene returns NULL.
  function findNursery() {
    const scenes = manager(), shl = shell();
    let name = "Nursery", index = 0;
    while (index < integer(shl.field378, "translation count", 0, 0xffffffff)) {
      const source = text(at(shl.field380, index, "scene translation sources"));
      if (integer(call("comparePetLifecycleSceneNames", name, source), "_stricmp result") === 0) break;
      index++;
    }
    if (index !== integer(shl.field378, "translation count", 0, 0xffffffff)) {
      name = text(at(shl.field374, index, "scene translations"));
    }
    const count = integer(scenes.field38, "scene count");
    if (count <= 0) return null;
    const references = nativeOberonSceneReferences(scenes.field34);
    for (index = 0; index < count; index++) {
      const scene = pointer(record(at(references, index, "scene references"), "scene reference").fieldc, "scene");
      if (scene !== null) {
        const memory=nativeRuntimeMemoryFor(scene),nameBytes=memory?memory.bytes(scene,0x32a,256):scene.field32a;
        if(text(nameBytes)===name)return scene;
      }
    }
    return null;
  }

  function requestNursery() {
    // The second lookup is intentional: 4ceb10 repeats translation/search.
    const scene = findNursery(), pending = record(manager().field14, "pending scene reference");
    if (!samePointer(scene,pointer(pending.fieldc, "pending scene"))) {
      call("assignPetLifecycleSceneReference", pending, scene);
    }
  }

  function nurseryIsCurrent() {
    const scene = findNursery();
    return samePointer(pointer(record(manager().field4, "current scene reference").fieldc, "current scene"),scene);
  }

  // 57eb30: signed time_t difftime, binary64 reciprocal-day multiplier,
  // CRT _ftol truncation then signed EAX >=2. time() happens BEFORE PetzInfo
  // reload. Original-bug correction: the wrapped DWORD difference keeps a
  // pregnancy due across 2038; it is identical for every pre-2038 pair.
  function birthIsDue() {
    const now = integer(call("getPettingGoalTime"), "time_t");
    const then = integer(data().field5bb98, "birth time_t");
    return Math.trunc(((now - then) | 0) * 1.1574074074074073e-5) >= 2;
  }

  // 4d1390. The final notice uses ESI: the last create result, even if NULL,
  // not the last successful child and not the mother. Preserve that failure.
  function deliverChildrenBody(frame) {
    for (let offset = 0x178; offset < 0x18c; offset += 4) {
      globals()[`field${offset.toString(16)}`] = -1;
    }
    const motherIndex = integer(call("getMyAdoptedPetIndex", 1), "mother adopted index");
    globals().field178 = motherIndex;
    let child = null;
    let info=data(),count=integer(info.field5bb8c,"child count"),slotOffset=0x5bc10;
    const cells=frame?frame.views.record(0,8):{};
    if(count>0){cells.field0=0x17c;cells.field4=slotOffset;}
    const advance=()=>{info=data();const nextGlobal=cells.field0;slotOffset=(slotOffset+16)|0;count=integer(info.field5bb8c,"child count");cells.field4=slotOffset;cells.field0=(nextGlobal+4)|0;};
    for (let index = 0; index < count; index++,advance()) {
      if (pointer(info[`field${slotOffset.toString(16)}`],"child pointer") !== null) continue;
      child = pointer(call("createPetLifecycleChild", index), "created child");
      if (child === null) continue;
      const childState = record(child.execution, "child.execution");
      childState.flag4918 = 0;
      call("setPetLifecycleBrainValue", record(data().field9b0, "mother brain"), 0, 20);
      call("setPetLifecycleBrainValue", record(data().field9b0, "mother brain"), 0x58, 50);
      const childID = word(childState.field3694, "child id");
      const motherID = word(state().field3694, "mother id");
      state().field4900 = childID;
      childState.field4902 = motherID;
      if (integer(shell().field30, "shell mode") !== 0 &&
          integer(shell().field274, "shell.field274") !== 0 && slotOffset !== 0x5bc10) {
        const x = ((randomSample(() => call("nextRandom")) >> 2) % 700) + 250;
        call("positionPetLifecycleChild", child, frame?frame.views.record(8,8):{}, x, 500);
      }
      childState.flag4917 = 1;
      record(childState.field4b64, "child PetzInfo").flag5bbb2 = 1;
      const childTable=childState.field0;
      childState.flag3ea1 = 0;
      childState.flag3e0c = 0;
      childState.flag4918 = 1;
      const adoptedIndex = integer(world.getPetLifecycleChildIndex===undefined&&nativeRuntimeMemoryFor(actor)?createNativePetLifecycleServices(world).childIndex(child,childTable,1):call("getPetLifecycleChildIndex", child, 1), "child adopted index");
      globals()[`field${cells.field0.toString(16)}`] = adoptedIndex;
      slotOffset=cells.field4;
    }
    state().field4bd0 = 3;
    const queued = boolean(call("isPetUpdateNoticeQueued"), "notice queue flag");
    record(child, "final created child (native ESI)");
    const index = integer(call("getPetLifecycleChildIndex", child, 1), "notice child index");
    if (queued) {const notice=frame?frame.views.record(16,20):{};notice.field8=index;notice.field0=10;call("queuePetUpdateNotice",notice);}
    else call("postPetUpdateMessage", shell().field540, 0x863, 0x84a50000, index);
  }

  function deliverChildren(){const frame=createNativePetNoticeFrame(actor,world,'getNativePetDeliveryStackBytes',36);try{deliverChildrenBody(frame);}catch(error){if(Number.isInteger(error?.nativeCode))frame?.release();throw error;}frame?.release();}

  // Original leak correction: 4d12a3..4d12cd only zeroes the pregnancy Genome
  // and ancestry after 57eb70 copied them, and leaves the unborn LnZ slots
  // (and their breed libraries) unreachable behind the cleared Genome guard.
  // Shared PetzInfo retires those owners; trace records keep the native writes.
  function retirePregnancyOwners() {
    const info = data();
    clearNativePregnancySires(info);
    if (!nativeRuntimeMemoryFor(info)) return;
    const free = value => { if (typeof world.freeNativePetConstruction !== "function") fail("freeNativePetConstruction"); world.freeNativePetConstruction(value); }, lnz = createNativeLnzObjectConstruction(world);
    for (let offset = 0x5bba0; offset < 0x5bbb0; offset += 4) {
      const key = `field${offset.toString(16)}`, value = info[key];
      if (value === null || value === 0) continue;
      detachNativeUnbornSire(value);
      createNativeLnzDestruction(world).destroyAggregate(value instanceof Uint8Array ? lnz.view(value) : value);
      free(value); info[key] = null;
    }
    const genome = info.field5bb90;
    if (genome !== null && genome !== 0) { createNativeGenomeStartup(actor, world).destroy(genome); free(genome); info.field5bb90 = null; }
    const ancestry = info.field5bb94;
    if (ancestry !== null && ancestry !== 0) { createNativePetzInfoOwnedDestruction(null, world).destroyAncestry(ancestry); free(ancestry); info.field5bb94 = null; }
  }

  // Port addition (Affinity Goals' maleLitter, petz/pets/affinity.md): a male that carries a litter or keeps one (a
  // child slot) goes through the birth, the restoring of his young and their independence as a female does. 4d1270
  // returns here for every male, so the original never delivers a male's pregnancy or brings out his litter. No male
  // is pregnant or keeps a litter otherwise, so this holds whatever the rule's box says now and a litter is never
  // stranded by unticking it. Plain reads: nothing is validated or asked for a male without either.
  const maleFamily = info => { const unborn = info.field5bb90, child = info.field5bc10;
    return (unborn !== null && unborn !== undefined && unborn !== 0) || (child !== null && child !== undefined && child !== 0); };
  function updatePetLifecycle() {
    if (byte(data().flag5bbb0, "PetzInfo.flag5bbb0") === 0 && !maleFamily(data())) return;
    const phase = integer(state().field4bd0, "lifecycle phase");
    if (phase === -1) return;
    if (phase === 1) {
      deliverChildren();
      retirePregnancyOwners();
      data().field5bb90 = 0;
      data().field5bb94 = null;
      data().field5bb98 = 0;
      data().flag5bb9c = 0;
      state().flag4bcd = 0;
      state().field4bd0 = -1;
      return;
    }
    if (pregnancyPresent(data().field5bb90) && birthIsDue() && !nurseryIsCurrent()) {
      shell().flag19 = 0;
      requestNursery();
      state().field4bd0 = 1;
      return;
    }
    if (childSlot(0) === null || integer(state().field4bd0, "lifecycle phase") === 2) return;
    call("restorePetLifecycleChildren");
    // Port addition: a parent taken out in an indoor home room stays there and its young come out beside it. When the
    // young have grown up to leave the parent's file (4d1590 detached them and put the parent away), no family remains
    // to move, so the player stays in the current room. Anywhere else a remaining family goes to the Nursery, as
    // 4d1334..4d1374 do for every room.
    if (childSlot(0) !== null && !(Number(state().flag1c8) & 255) && !nurseryIsCurrent() && !nativeAreaAllowsYoungPets(manager().field4.fieldc, world)) {
      shell().flag19 = 0;
      requestNursery();
    }
    state().field4bd0 = -1;
  }

  return { updatePetLifecycle, retirePregnancyOwners };
}

