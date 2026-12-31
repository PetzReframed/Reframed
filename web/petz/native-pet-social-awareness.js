import {NATIVE_MOUSE_SPRITE_TABLES} from './native-mouse-sprite-construction.js';
import {createNativePetTargetGate} from './native-pet-target-gate.js';
import {createNativePetRelativePoint} from './native-pet-relative-point.js';
import {createNativeGoalTargetTypes} from './native-goal-target-types.js';
import {createNativePetEventInsertion} from './native-pet-event-insertion.js';
import {createNativePetCaseOpen} from './native-pet-case-open.js';
import {createNativePetSocialObjects} from './native-pet-social-objects.js';
import {createNativeSocialCandidateQuery} from './native-social-candidate-query.js';
import { NativeRuntimeView, nativeRuntimeMemoryFor, nativeByteDataView, readNativeRuntimePointerWord } from '../shared/native-runtime-memory.js';
import { createNativeHeapRecordViews } from './native-actor-storage.js';
import { isNativeBreedVtable } from './native-breed-startup-values.js';
import { createNativePetStateVirtuals } from './native-pet-state-virtuals.js';
import { createNativeFramePointVirtuals } from './native-frame-point-virtuals.js';
import { nativePetStartupWorldReferencesFor } from './native-pet-startup-world-references.js';
import { createNativeReferenceLink, constructNativeSpriteReference, NATIVE_SPRITE_REFERENCE_LINK_VTABLE } from './native-reference-link.js';
import { createNativeWorldFrameOutput } from './native-world-frame-output.js';
import { randomSample } from './goal-selection.js';
import { createNativeSceneCandidateQuery } from './native-scene-candidate-query.js';

// Social awareness576cd0..57771f, relative rectangle4b5490..4b55d7,
// timestamp WORD-key lookup5777a0..5777de / store5777e0..57783b.
// Candidate query4b9970 and owner virtual384 compose their recovered query bodies.
export const NATIVE_SOCIAL_PET_PREDICATE = Object.freeze({ address: 0x5a76e0 });
export const NATIVE_SOCIAL_CANDIDATE_PREDICATE = Object.freeze({ address: 0x5a799c });
const fail = name => { throw new Error(`Native pet social awareness requires ${name}.`); };
const nil = value => value === null || value === 0;
const low = value => (Number(value) & 255) !== 0;
const key = offset => `field${offset.toString(16)}`;
const linkNames = ['field0', 'field4', 'field8', 'fieldc'];
const known = table => isNativeBreedVtable(table) || [0x5b7e28, 0x5b88c0, 0x5b92d8].includes(table?.address);
const liveFrameRect = Symbol('read live frame rectangle');
const copyFrameRect = Symbol('copy live frame rectangle');
const overlaps = (a, b) => a.field0 < b.field8 && a.field4 < b.fieldc && a.field8 > b.field0 && a.fieldc > b.field4;
const inside = (p, r) => p.field0 >= r.field0 && p.field0 < r.field8 && p.field4 >= r.field4 && p.field4 < r.fieldc;

// Point and rectangle queries use only the world's dispatch functions. Receiver,
// target, execution fields and temporary Case links stay local to each call.
const pointDispatch = new WeakMap();
export function nativePetSocialDispatchFor(world) {
 if (world == null || (typeof world !== 'object' && typeof world !== 'function')) return createNativePetSocialAwareness(world).invoke;
 let invoke = pointDispatch.get(world);
 if (!invoke) {
  invoke = createNativePetSocialAwareness(world).invoke;
  pointDispatch.set(world, invoke);
 }
 return invoke;
}

export function createNativePetSocialAwareness(world) {
  let stateVirtuals, framePoints, caseReferences, caseOpen, links, predicates, viewsCache, socialObjects, goalTargetTypes, targetGate, relativePoint, eventInsertion, sceneQuery, socialQuery;
  const call = (name, ...args) => {
    if (typeof world[name] !== 'function') fail(name);
    const value = world[name].call(world, ...args); if (value?.then) fail(`synchronous ${name}`); return value;
  };
  const state = actor => actor?.execution ?? fail('owning actor.execution');
  const global = name => { if(name==='global66a094'&&world[name]===undefined&&world.global66a088!==undefined)return world.global66a088.fieldc; if (!(name in world)) fail(name); return world[name]; };
  const shell = () => call('getShell');
  const allocate = size => {
    const raw = call('allocateNativePetConstruction', Math.max(size >>> 0, 1));
    if (nil(raw)) { call('reportNativePetSocialAllocationFailure', size); fail('nonreturning allocation failure'); }
    const heap = nativeRuntimeMemoryFor(raw); if (!heap) fail('shared heap allocation'); heap.bytes(raw).fill(0); return raw;
  };
  const free = raw => { if (!nil(raw)) call('freeNativePetConstruction', raw); };
  const at = (v, i) => {
    const memory = nativeRuntimeMemoryFor(v.field0);
    if (!memory) fail('native vector');
    // A callback can replace the vector, its entries, or the heap methods.
    return readNativeRuntimePointerWord(memory, memory.pointerWords, v.field0, i);
  };
  function view(raw, offset, length, pointers = []) {
    const heap = nativeRuntimeMemoryFor(raw); if (!heap) fail('heap or stack record');
    viewsCache ??= new WeakMap();
    let views = viewsCache.get(raw); if (!views) { views = createNativeHeapRecordViews(heap, raw); viewsCache.set(raw, views); }
    for (const n of pointers) views.pointers.add(offset + n);
    return views.record(offset, length);
  }
  function scalars(raw, offset, length) {
    const heap = nativeRuntimeMemoryFor(raw);
    return createNativeHeapRecordViews(heap, raw).record(offset, length);
  }
  function refAt(raw, i) {
    const heap = nativeRuntimeMemoryFor(raw), projected = view(raw, i * 16, 16, [0, 4, 8, 12]);
    const reference = heap.resolvePointer(heap.token(projected));
    // field0 publication can canonicalize the raw allocation before row zero.
    // Intrusive neighbours must observe these same live pointer words.
    if (reference !== projected) {
      // A callback may replace any accessor. Recheck both halves on a live
      // allocation or record, and keep defining foreign wrappers unconditionally.
      const direct = ArrayBuffer.isView(reference) || (reference && typeof reference === 'object' && NativeRuntimeView.owner(reference));
      const fields = direct ? (viewsCache.get(raw).linkAccess ??= []) : null;
      for (let offset = 0; offset < 16; offset += 4) {
        const slot = i * 4 + (offset >> 2), name = linkNames[offset >> 2], saved = fields?.[slot];
        if (saved) {
          const d = Object.getOwnPropertyDescriptor(reference, name);
          if (d?.configurable && d.enumerable && d.get === saved.get && d.set === saved.set) continue;
        }
        const access = saved ?? { configurable: true, enumerable: true,
          get: () => heap.readPointer(raw, i * 16 + offset),
          set: value => heap.writePointer(raw, i * 16 + offset, value) };
        Object.defineProperty(reference, name, access);
        if (fields) fields[slot] = access;
      }
    }
    return reference;
  }
  const refValue = (v, i) => refAt(v.field0, i).fieldc;
  const destroyRef = ref => ref.field0 === NATIVE_SPRITE_REFERENCE_LINK_VTABLE ? links.destroy(ref, 0)
    : call('invokeNativePetSocialReferenceVirtual', ref, ref.field0, 8, 0);
  function disposeRefs(v) {
    const count = v.field4, raw = v.field0;
    for (let i = 0; i < count; i++) destroyRef(refAt(raw, i));
    free(v.field0); v.field0 = null;
  }
  function appendRef(v, target) { //4b9330/4b9460 then481e80
    const needed = (v.field4 + 1) | 0;
    if (needed > v.field8) {
      const old = v.field0; v.field8 = Math.max(1, needed, (v.field8 * 2) | 0);
      const next = allocate(Math.imul(v.field8, 16)); v.field0 = next;
      let count = v.field4;
      for (let i = 0; i < count; i++) constructNativeSpriteReference(refAt(next, i));
      count = v.field4;
      for (let i = 0; i < count; i++) links.assign(refAt(v.field0, i), refAt(old, i).fieldc);
      count = v.field4;
      for (let i = 0; i < count; i++) destroyRef(refAt(old, i));
      free(old);
    }
    const index = v.field4, raw = v.field0; v.field4 = (index + 1) | 0;
    constructNativeSpriteReference(refAt(raw, index)); links.assign(refAt(raw, index), target);
  }
  function timestamp(actor, id, value, write = false) {
    const memory = nativeRuntimeMemoryFor(actor); if (!memory) fail('actual timestamp table');
    const data = nativeByteDataView(memory.bytes(actor));
    const word = id & 65535;
    for (let i = 0; i < 300; i++) {
      const offset = 0x3f4c + i * 8, current = data.getUint16(offset, true);
      if (current === 0) {
        if (!write) return -1000;
        data.setInt32(offset + 4, value, true); data.setUint16(offset, word, true); return;
      }
      if (current === word) {
        if (!write) return data.getInt32(offset + 4, true);
        data.setInt32(offset + 4, value, true); return;
      }
    }
    if (!write) return -1000;
  }
  function invoke(actor, captured, slot, ...args) {
    const s = state(actor);
    if(world.invokeNativePetSocialVirtual===undefined){
      if(slot===0x18c)return (socialObjects??=createNativePetSocialObjects(world)).actorVirtual(actor,captured,slot,...args);
      if(slot===0x260||slot===0x270)return (goalTargetTypes??=createNativeGoalTargetTypes(world)).invoke(actor,captured,slot,...args);
      if(slot===0x10)return (goalTargetTypes??=createNativeGoalTargetTypes(world)).invoke(actor,captured,slot,...args); //hovered toy, prop or held pet: IsPet 4cfdb0/4b2670
      if(known(captured)){
        if(slot===0x35c)return (targetGate??=createNativePetTargetGate(world)).invoke(actor,captured,slot,...args);
        if(slot===0x318)return (relativePoint??=createNativePetRelativePoint(world)).relativePoint(actor,...args);
        if(slot===0x790)return (eventInsertion??=createNativePetEventInsertion(world)).invoke(actor,captured,slot,...args);
      }
    }
    if (captured===NATIVE_MOUSE_SPRITE_TABLES.root&&[0x348,0x350].includes(slot))return (stateVirtuals ??= createNativePetStateVirtuals(world)).invoke(actor,captured,slot,...args);
    if (captured===NATIVE_MOUSE_SPRITE_TABLES.root&&slot===0x34c)return Number((caseOpen ??= createNativePetCaseOpen(world)).invoke(actor,captured,slot));
    if (known(captured)) {
      if (slot === 0x384 && world.invokeNativePetSocialVirtual === undefined) return (socialObjects??=createNativePetSocialObjects(world)).query(actor,...args);
      if (slot === 0x328) return relativeRectangle(actor, ...args);
      // +370 AmIOverlappingWithSprite1 4b5fd0: the own +28 RECT strictly overlaps the target's +328 RECT, both read after +328.
      if (slot === 0x370) {
        const own = invoke(actor, captured, 0x28, liveFrameRect), other = relativeRectangle(actor, {}, args[0]);
        return Number((other.field0 | 0) < (own.right | 0) && (other.field4 | 0) < (own.bottom | 0) &&
          (other.field8 | 0) > (own.left | 0) && (other.fieldc | 0) > (own.top | 0));
      }
      if (slot === 0x18c) return s[key(0x3ac4 + args[0] * 4)];
      if (slot === 0x608) return timestamp(actor, args[0]);
      if (slot === 0x60c) return timestamp(actor, args[0], args[1], true);
      if ([0x348, 0x350, 0xdc].includes(slot)) return (stateVirtuals ??= createNativePetStateVirtuals(world)).invoke(actor, captured, slot, ...args);
      if (slot === 0x34c) return Number((caseOpen ??= createNativePetCaseOpen(world)).invoke(actor, captured, slot));
    }
    if (slot === 0x28 || slot === 0x34) {
      const points = framePoints ??= createNativeFramePointVirtuals(world, false);
      if (slot === 0x28 && args[0] === copyFrameRect) return points.copyRect(actor, captured, args[1]);
      const result = slot === 0x28 ? points.readRect(actor, captured) : points.invoke(actor, captured, slot);
      if (slot === 0x34) { args[0].field0 = result.x; args[0].field4 = result.y; return args[0]; }
      // The overlap check can use live edges directly. Other callers
      // still receive the view with DWORD field names.
      if (args[0] === liveFrameRect) return result;
      const rect = {};
      for (const [field, name] of [['field0', 'left'], ['field4', 'top'], ['field8', 'right'], ['fieldc', 'bottom']])
        Object.defineProperty(rect, field, { get: () => result[name] });
      return rect;
    }
    if(world.invokeNativePetSocialVirtual===undefined)fail(`invokeNativePetSocialVirtual (slot0x${slot.toString(16)}, ${captured?.module?.container??'EXE'}:0x${Number(captured?.rva??captured?.address).toString(16)})`);
    return call('invokeNativePetSocialVirtual', actor, captured, slot, ...args);
  }
  const virtual = (actor, slot, ...args) => invoke(actor, state(actor).field0, slot, ...args);
  function relativeRectangle(actor, output, target) {
    if (nil(target)) return virtual(global('global66a338'), 0x28, copyFrameRect, output);
    if (!low(virtual(actor, 0x348, target)) || !low(virtual(actor, 0x34c))) return virtual(target, 0x28, copyFrameRect, output);
    const memory = nativeRuntimeMemoryFor(actor), stack = memory.registerStackStorage(call('getNativeSocialRectangleStackBytes', 0x24));
    let ref = null;
    try {
      let point;
      if (shell().field274 !== 0 && shell().field30 !== 0) {
        ref = (caseReferences ??= nativePetStartupWorldReferencesFor(world)).caseReference();
        point = virtual(ref.fieldc, 0x34, view(stack, 4, 8));
      } else point = virtual(global('global66aacc'), 0x34, view(stack, 12, 8));
      const x = point.field0, y = point.field4;
      if (ref) { const next = ref.field4; if (next !== ref) { next.field8 = ref.field8; ref.field8.field4 = ref.field4; } ref = null; }
      output.field0 = (x - 10) | 0; output.field4 = (y - 10) | 0;
      output.field8 = (x + 10) | 0; output.fieldc = (y + 10) | 0;
      memory.releaseStackStorage(stack); return output;
    } catch (error) {
      if (Number.isInteger(error?.nativeCode)) {
        if (ref) (links ??= createNativeReferenceLink(world)).destroy(ref, 0);
        memory.releaseStackStorage(stack);
      }
      throw error;
    }
  }
  function handleSocialAwareness(actor) {
    // Rectangle and timestamp queries use this same dispatcher without enumerating pets.
    links ??= createNativeReferenceLink(world);
    predicates ??= createNativeWorldFrameOutput(world);
    const s = state(actor), memory = nativeRuntimeMemoryFor(actor); if (!memory) fail('actual owning actor');
    const stack = memory.registerStackStorage(call('getNativePetSocialStackBytes', 0x80));
    const pets = view(stack, 0x24, 12, [0]), candidates = view(stack, 0x18, 12, [0]), temporary = view(stack, 12, 12, [0]);
    const near = view(stack, 0x40, 16), close = view(stack, 0x30, 16), far = view(stack, 0x60, 16);
    const scratch = view(stack, 0x50, 16, [0, 4, 8]);
    const referenceScratch = refAt(stack, 5);
    // The predicate/reference and later RECT share these original stack bytes.
    const scratchRect = () => scalars(stack, 0x50, 16);
    const draw = (min, max) => ((randomSample(() => call('nextRandom')) >> 2) % (max - min + 1)) + min;
    const elapsed = target => { const prior = virtual(actor, 0x608, state(target).field3694 & 65535); return (shell().field368 - prior) | 0; };
    const startVector = (v, cap, width) => { v.field0 = null; v.field4 = 0; v.field8 = cap; v.field0 = allocate(Math.imul(cap, width)); };
    const follow = targetAt => {
      links.assign(s.field48c0, targetAt()); s.field3f48 = draw(10, 30);
      links.assign(s.field48d0, s.field3384); virtual(actor, 0xdc, 1, targetAt(), 0, 2500, 0);
      s.field3f44 = (draw(-1, 4) + s.field3f40) | 0;
    };
    let petReady = false, refsReady = false, tempReady = false, predicate = null, reference = null;
    try {
      virtual(actor, 0x328, near, actor); virtual(actor, 0x328, close, actor);
      const radius = s.field3f38, inner = s.field3f3c;
      near.field0 = (near.field0 - radius) | 0; near.field4 = (near.field4 - radius) | 0;
      near.field8 = (near.field8 + radius) | 0; near.fieldc = (near.fieldc + radius) | 0;
      close.field0 = (close.field0 - inner) | 0; close.field4 = (close.field4 - inner) | 0;
      close.field8 = (close.field8 + inner) | 0; close.fieldc = (close.fieldc + inner) | 0;
      const nearLeft = near.field0, nearTop = near.field4, nearRight = near.field8, nearBottom = near.fieldc;
      const margin = virtual(actor, 0x18c, 1) === 0 ? 500 : 200;
      far.field0 = (nearLeft - margin) | 0; far.field4 = (nearTop - margin) | 0;
      far.field8 = (nearRight + margin) | 0; far.fieldc = (nearBottom + margin) | 0;
      if (!nil(s.field48c0.fieldc)) {
        if (!nil(s.field3384) && s.field3384 !== s.field48c0.fieldc) links.assign(s.field48c0, null);
        else if (elapsed(s.field48c0.fieldc) > s.field3f48) {
          links.assign(s.field48c0, null); virtual(actor, 0xdc, 1, s.field48d0.fieldc, 0, 2500, 0);
        }
      }
      startVector(pets, 0, 4); petReady = true;
      predicates.constructPredicate(scratch, 0); scratch.field0 = NATIVE_SOCIAL_PET_PREDICATE; predicate = scratch;
      if (world.enumerateNativeSocialPets === undefined) (sceneQuery??=createNativeSceneCandidateQuery(world)).query(global('global66a820'), pets, scratch, 0);
      else call('enumerateNativeSocialPets', global('global66a820'), pets, scratch, 0, 0);
      predicate = null; predicates.destroyPredicate(scratch);
      const otherRect = scratchRect();
      for (let i = 0; i < pets.field4; i++) {
        if (at(pets, i) === actor) continue;
        virtual(actor, 0x328, otherRect, at(pets, i));
        if (!overlaps(near, otherRect) || actor.stateMachine.field4 === 14) continue;
        const phase = at(pets, i).stateMachine.field4;
        if (phase === 14 || phase === 16 || elapsed(at(pets, i)) <= s.field3f44) continue;
        const table = s.field0, other = at(pets, i); invoke(actor, table, 0x790, 19, global('global66acf8'), other);
        const updateTable = s.field0, id = state(at(pets, i)).field3694 & 65535, tick = shell().field368;
        invoke(actor, updateTable, 0x60c, id, tick);
        if (s.flag3ea0 !== 0 && overlaps(close, otherRect) && nil(s.field48c0.fieldc)) follow(() => at(pets, i));
      }
      startVector(candidates, 0, 16); refsReady = true;
      let event = -1;
      if (s.flag4915 !== 0 || s.field3e1c % 60 === 0) {
        virtual(actor, 0x384, 0, 0, candidates, 0, 0);
        event = actor.stateMachine.field4 === 10 ? 21 : 19;
      } else if (s.field3e1c % 5 === 0) {
        event = 20;
        const hover = global('global66a094');
        if (!nil(hover) && !low(virtual(hover, 0x10))) {
          constructNativeSpriteReference(referenceScratch); reference = referenceScratch; links.assign(referenceScratch, hover);
          appendRef(candidates, referenceScratch.fieldc); reference = null; links.destroy(referenceScratch, 0);
        }
        startVector(temporary, 5, 16); tempReady = true;
        predicates.constructPredicate(scratch, 0); scratch.field0 = NATIVE_SOCIAL_CANDIDATE_PREDICATE; predicate = scratch;
        const exclude = constructNativeSpriteReference(view(stack, 0x70, 16, [0, 4, 8, 12])); reference = exclude;
        const count = world.enumerateNativeSocialCandidates === undefined ? (socialQuery??=createNativeSocialCandidateQuery(world)).query(global('global66a820'), temporary, scratch, 0, exclude) : call('enumerateNativeSocialCandidates', global('global66a820'), temporary, scratch, 0, exclude);
        reference = null; links.destroy(exclude, 0); predicate = null; predicates.destroyPredicate(scratch);
        for (let i = 0; i < count; i++) {
          const target = refValue(temporary, i);
          if (target.stateMachine.field4 === 1) continue;
          const shellRect = view(shell(), 0x2ac, 16), targetRect = virtual(target, 0x28);
          if (overlaps(targetRect, shellRect)) appendRef(candidates, refValue(temporary, i));
        }
        tempReady = false; disposeRefs(temporary);
      }
      const point = scalars(stack, 12, 8);
      for (let i = 0; i < candidates.field4; i++) {
        let target = refValue(candidates, i);
        if (nil(target) || low(virtual(actor, 0x348, target))) continue;
        if (low(virtual(actor, 0x35c, refValue(candidates, i))) && !low(virtual(refValue(candidates, i), 0x260))) continue;
        virtual(actor, 0x318, point, refValue(candidates, i));
        const broad = low(virtual(actor, 0x270, refValue(candidates, i))) || virtual(refValue(candidates, i), 0x18c, 36) > 50;
        if (!inside(point, broad ? far : close)) continue;
        if (elapsed(refValue(candidates, i)) <= s.field3f44 && event !== 20 && event !== 21) continue;
        const hover = global('global66a094');
        if (refValue(candidates, i) !== hover || s.field48b0.fieldc !== hover || ((shell().field368 - s.field48ac) | 0) >= 100) {
          const table = s.field0; target = refValue(candidates, i);
          invoke(actor, table, 0x790, event, target, global('global66a338'));
          if (refValue(candidates, i) === hover) { s.field48ac = shell().field368; links.assign(s.field48b0, hover); }
        }
        const table = s.field0, id = state(refValue(candidates, i)).field3694 & 65535, tick = shell().field368;
        invoke(actor, table, 0x60c, id, tick);
        if (s.flag3ea0 !== 0 && nil(s.field48c0.fieldc)) follow(() => refValue(candidates, i));
      }
      refsReady = false; disposeRefs(candidates); petReady = false; free(pets.field0);
      memory.releaseStackStorage(stack);
    } catch (error) {
      if (Number.isInteger(error?.nativeCode)) {
        if (reference) links.destroy(reference, 0);
        if (predicate) predicates.destroyPredicate(predicate);
        if (tempReady) disposeRefs(temporary);
        if (refsReady) disposeRefs(candidates);
        if (petReady) free(pets.field0);
        memory.releaseStackStorage(stack);
      }
      throw error;
    }
  }
  return { handleSocialAwareness, relativeRectangle, timestamp, invoke,
    hostServices: { handleSocialAwareness } };
}


