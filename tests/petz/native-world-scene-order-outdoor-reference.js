// Reference copy of web/petz/native-world-scene-order.js before the outdoor-scene speed pass (2026-11-01); native-outdoor-scenes-fast.test.mjs compares the current module with it.
import { createNativeWorldFrameOutput } from '../../web/petz/native-world-frame-output.js';
import { createNativeHeapRecordViews, nativeActorStorageExecution, nativeHeapRecordHasDirectFields } from '../../web/petz/native-actor-storage.js';
import { nativeRuntimeMemoryFor } from '../../web/shared/native-runtime-memory.js';
import { createNativeFramePointVirtuals, isNativeFrameRectangleTable } from '../../web/petz/native-frame-point-virtuals.js';
import {createNativeAlpoPhysicsArea} from '../../web/petz/native-alpo-physics-area.js';
import { NATIVE_AREA_TABLES } from '../../web/petz/native-area-construction.js';

//4c1ce0 sorts a Host's sprite vector; it does not resolve physical collisions.
//4c22d0 applies relative ordering,4c2410 moves a pointer,4a9980 computes the
//ground offset. The historical world-update callback name is retained.
export function createNativeWorldSceneOrder(world) {
  const fail = name => { throw new Error(`Native world scene order requires ${name}.`); };
  const nil = value => value === null || value === 0;
  const call = (name, ...args) => {
    if (typeof world[name] !== 'function') fail(name);
    const value = world[name].call(world, ...args);
    if (value?.then) fail(`synchronous ${name}`); return value;
  };
  const frames = createNativeWorldFrameOutput(world), points = createNativeFramePointVirtuals(world);
  const state = actor => { if (!actor?.execution) fail('actual actor'); return actor.execution; };
  const array = value => nativeRuntimeMemoryFor(value)?.pointerWords(value) ?? value;
  const at = (value, index) => {
    const entries = array(value);
    if (!Array.isArray(entries) || index < 0 || index >= entries.length) fail('reached pointer slot');
    return entries[index];
  };
  const put = (value, index, item) => {
    at(value, index); array(value)[index] = item;
  };
  const allocate = size => {
    const raw = call('allocateNativePetConstruction', Math.max(size >>> 0, 1));
    if (nil(raw)) { call('reportNativeWorldSceneOrderAllocationFailure', size >>> 0); fail('non-returning PetzNew failure'); }
    const memory = nativeRuntimeMemoryFor(raw); if (!memory) fail('shared allocation');
    memory.bytes(raw).fill(0); return raw;
  };
  const free = value => { if (!nil(value)) call('freeNativePetConstruction', value); };
  const rect = actor => points.invoke(actor, state(actor).field0, 0x28);
  function groundOffset(actor) {
    const s = state(actor), mode = s.field3c10;
    if (mode !== 0 && mode !== 3) return 0;
    const r = rect(actor), left = r.left, scene = world.global66a820, right = r.right;
    if (nil(scene)) fail('current scene');
    const table = scene.field0;
    const height = table === NATIVE_AREA_TABLES.root || table === NATIVE_AREA_TABLES.crib ? 0
      : world.invokeNativeWorldSceneOrderVirtual===undefined?createNativeAlpoPhysicsArea(world).invoke(scene,table,0xc0,left,right):call('invokeNativeWorldSceneOrderVirtual', scene, table, 0xc0, left, right);
    const offset = (height - s.field3c0c) | 0;
    return offset < 0 ? 0 : offset;
  }
  function move(vector, from, to) {
    if (from === to) return;
    const entries = vector.field0, value = at(entries, from);
    if (from < to) for (let i = from; i < to; i++) put(entries, i, at(entries, i + 1));
    else for (let i = from; i > to; i--) put(entries, i, at(entries, i - 1));
    put(vector.field0, to, value);
  }
  function relative(vector, index) {
    const source = vector.field0, actor = at(source, index), target = state(actor).field3b88;
    let other = -1;
    const count = vector.field4;
    for (let i = 0; i < count; i++) if (at(source, i) === target) { other = i; break; }
    if (other === -1 || other === index) return;
    const mode = state(actor).field3b8c >>> 0;
    if (mode === 0) { if (index > other) move(vector, index, other); }
    else if (mode === 1) move(vector, index, index > other ? other : other - 1);
    else if (mode === 2) move(vector, index, index < other ? other : other + 1);
    else if (mode === 3 && index < other) move(vector, index, other);
  }
  function pureOrder(vector, force) {
    const count = vector.field4;
    if (count < 2 || !['number','boolean'].includes(typeof force) || world.invokeNativeWorldSceneOrderVirtual !== undefined) return false;
    const rows = [];
    //420c10 returns member+140;4a9980 returns zero without an Area call for
    //modes other than0/3. With direct native scalar fields these comparisons
    //have no writes/callbacks. Unknown receivers and custom aliases stay live.
    try {
      for (let i = 0; i < count; i++) {
        const actor = at(vector.field0, i), s = nativeActorStorageExecution(actor);
        if (!s || !nativeHeapRecordHasDirectFields(s, ['field0']) ||
            !nativeHeapRecordHasDirectFields(s, ['field140','field144','field148','field14c','field3b6c','flag3b78','field3c10'], true)) return false;
        const table = s.field0;
        if (!Object.isFrozen(table) || Object.values(Object.getOwnPropertyDescriptors(table)).some(d => d.get || d.set) || !isNativeFrameRectangleTable(table)) return false;
        const mode = s.field3c10; if (mode === 0 || mode === 3) return false;
        rows.push({actor, left:s.field140, top:s.field144, right:s.field148, bottom:s.field14c, dirty:s.flag3b78, depth:(s.field14c+s.field3b6c)|0});
      }
    } catch { return false; } //diagnostics occur at their original live access
    const forced = (Number(force) & 255) !== 0;
    //Keep the native adjacent comparison schedule: overlap constraints make
    //this comparator nontransitive, so a general-purpose sort is incorrect.
    for (let pass = 0; pass < count; pass++) for (let i = 1; i < count; i++) {
      const a = rows[i-1], b = rows[i];
      if ((forced || a.dirty || b.dirty || !(a.left < b.right && a.top < b.bottom && a.right > b.left && a.bottom > b.top)) && a.depth > b.depth) {
        rows[i-1] = b; rows[i] = a;
      }
    }
    for (let i = 0; i < count; i++) put(vector.field0, i, rows[i].actor);
    return true;
  }
  function sort(scene, force) {
    const memory = nativeRuntimeMemoryFor(scene); if (!memory) fail('shared Host backing');
    const scratch = call('getNativeWorldSceneOrderScratch', 0x2c);
    if (!(scratch instanceof Uint8Array) || scratch.length !== 0x2c) fail('actual44-byte scratch');
    const stack = memory.registerStackStorage(scratch), views = createNativeHeapRecordViews(memory, stack);
    views.pointers.add(0x10);
    for (const offset of [0x1c, 0x20, 0x24]) views.pointers.add(offset);
    const vector = views.record(0x10, 12), predicate = views.record(0x1c, 16);
    let vectorReady = false, predicateReady = false;
    try {
      vector.field8 = 0; vector.field0 = null; vector.field4 = 0; vector.field0 = allocate(0); vectorReady = true;
      if (scene.flag8 && !scene.flag109) {
        frames.constructPredicate(predicate); predicateReady = true;
        frames.enumerate(scene, vector, predicate, 0);
        predicateReady = false; frames.destroyPredicate(predicate);
        if (!pureOrder(vector, force)) for (let pass = 0; pass < vector.field4; pass++) {
          for (let i = 1; i < vector.field4; i++) {
            const entries = vector.field0, left = at(entries, i - 1), right = at(entries, i);
            let compare = (Number(force) & 255) !== 0 || state(left).flag3b78 || state(right).flag3b78;
            if (!compare) {
              const b = rect(right), a = rect(left);
              compare = !(a.left < b.right && a.top < b.bottom && a.right > b.left && a.bottom > b.top);
            }
            if (compare) {
              const aOffset = state(left).field3b6c, bOffset = state(right).field3b6c;
              const b = rect(right), bGround = groundOffset(right), bDepth = ((b.bottom + bGround) + bOffset) | 0;
              const a = rect(left), aGround = groundOffset(left), aDepth = ((a.bottom + aGround) + aOffset) | 0;
              if (aDepth > bDepth) { put(vector.field0, i - 1, right); put(vector.field0, i, left); }
            }
          }
        }
        let marked = 0;
        for (let i = 0; i < vector.field4; i++) {
          const actor = at(vector.field0, i), target = state(actor).field3b88;
          if (!nil(target) && state(target).field3b64 === scene) { state(actor).flag3b90 = 1; marked++; }
        }
        let processed = 0;
        for (let i = 0; i < vector.field4 && processed <= marked; i++) {
          const s = state(at(vector.field0, i));
          if (s.flag3b90) { s.flag3b90 = 0; relative(vector, i); i = 0; processed++; }
        }
        let count = 0;
        for (; count < vector.field4; count++) {
          put(scene.field110, count, at(vector.field0, count));
          sort(state(at(scene.field110, count)).field3430, 0);
          state(at(scene.field110, count)).field3b74 = count;
          state(at(scene.field110, count)).flag3b78 = 0;
        }
        if (count > scene.field118) {
          const old = scene.field110; scene.field118 = Math.max(count, 1, scene.field118 << 1);
          scene.field110 = allocate(Math.imul(scene.field118, 4));
          for (let i = 0; i < scene.field114; i++) put(scene.field110, i, at(old, i));
          free(old);
        }
        for (let i = scene.field114; i < count; i++) put(scene.field110, i, null);
        scene.field114 = count;
      }
      vectorReady = false; free(vector.field0); memory.releaseStackStorage(stack);
    } catch (error) {
      if (Number.isInteger(error?.nativeCode)) {
        if (predicateReady) frames.destroyPredicate(predicate);
        if (vectorReady) free(vector.field0);
        memory.releaseStackStorage(stack);
      }
      throw error;
    }
  }
  return { sort, relative, groundOffset, hostServices: { updateWorldSceneCollisions: sort } };
}
