import {orderNativeWildWestPumpLedgePets} from './native-wild-west-area-construction.js';
import { createNativeWorldFrameOutput } from './native-world-frame-output.js';
import { createNativeHeapRecordViews, nativeActorStorageExecution, nativeHeapRecordHasDirectFields } from './native-actor-storage.js';
import { nativeRuntimeMemoryFor, nativeRuntimePointerSlots, nativeByteDataView, canBorrowNativeSnapshot } from '../shared/native-runtime-memory.js';
import { createNativeFramePointVirtuals, isNativeFrameRectangleTable } from './native-frame-point-virtuals.js';
import {createNativeAlpoPhysicsArea,isNativeAlpoPhysicsAreaTable} from './native-alpo-physics-area.js';
import { NATIVE_AREA_TABLES } from './native-area-construction.js';
import { hasNativeParticleChecks } from './native-weather-dormancy.js';

//4c1ce0 sorts a Host's sprite vector; it does not resolve physical collisions.
//4c22d0 applies relative ordering,4c2410 moves a pointer,4a9980 computes the
//ground offset. The historical world-update callback name is retained.
//A frozen table's own properties can no longer change, so one check that
//none of them is an accessor holds for good (Object.isFrozen is still read first).
const accessorFreeTables = new WeakSet();
const SCENE_STORAGE = Object.freeze(['field110']);
const SCENE_FLAGS = Object.freeze(['flag8', 'flag109']);
const ORDER_TABLE = Object.freeze(['field0']);
const ORDER_FIELDS = Object.freeze(['field140','field144','field148','field14c','field3b6c','flag3b78','field3c10']);
const lastOrderRow = new WeakMap();
const fallingOrderRow = new WeakMap();
function accessorFreeFrozen(table) {
  if (accessorFreeTables.has(table)) return true;
  if (Object.values(Object.getOwnPropertyDescriptors(table)).some(d => d.get || d.set)) return false;
  accessorFreeTables.add(table); return true;
}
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
  // An in-range slot of a live base allocation reads through the heap's
  // pointer slots: pointerWords(value)[index] is readPointer(value, index * 4).
  const at = (value, index) => {
    const slots = nativeRuntimePointerSlots(value);
    if (slots !== null && Number.isInteger(index) && index >= 0 && index < slots.count) return slots.read(index * 4);
    const entries = array(value);
    if (!Array.isArray(entries) || index < 0 || index >= entries.length) fail('reached pointer slot');
    return entries[index];
  };
  const put = (value, index, item) => {
    const slots = nativeRuntimePointerSlots(value);
    if (slots !== null && Number.isInteger(index) && index >= 0 && index < slots.count) { slots.read(index * 4); slots.write(index * 4, item); return; }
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
  let pureOrderDepth = 0;
  function pureOrder(vector, force) {
    const count = vector.field4;
    if (count < 2 || (typeof force !== 'number' && typeof force !== 'boolean') || world.invokeNativeWorldSceneOrderVirtual !== undefined) return false;
    const rows = [], dormancy = world.nativeWeatherDormancy;
    const nativeParticle = dormancy !== undefined && typeof dormancy.particleData === 'function' && hasNativeParticleChecks(world);
    // A sprite in modes 0/3 (in the air or landing) adds 4a9980's ground offset:
    // the Area's lowest horizon (+c0) under its rectangle, which reads only the
    // rectangle, +3c0c, the shell's screen and the SurfaceMap, so one read per
    // row gives what every comparison would (a callback Area keeps the live path).
    let groundKnown;
    //420c10 returns member+140;4a9980 returns zero without an Area call for
    //modes other than0/3. With direct native scalar fields these comparisons
    //have no writes/callbacks. Unknown receivers and custom aliases stay live.
    // entries: vector +0 as last read. Across parked and falling particle rows
    // only dormancy and byte reads run, so it is kept there and read again
    // after any other row.
    let entries = null, entriesSlots = null;
    pureOrderDepth++;
    try {
      try {
        for (let i = 0; i < count; i++) {
          if (entries === null) { entries = vector.field0; entriesSlots = nativeRuntimePointerSlots(entries); }
          const actor = entriesSlots !== null && i < entriesSlots.count ? entriesSlots.read(i * 4) : at(entries, i);
          const row = dormancy?.row(actor);
          // Port addition (Fast weather): a parked weather particle's fields are fixed.
          if (row !== undefined) { rows.push(row); continue; }
          if (nativeParticle) {
            const pData = dormancy.particleData(actor);
            if (pData !== undefined && pData.byteLength >= 0x3c84) {
              const mode = pData.getInt32(0x3c10, true);
              if (mode !== 0 && mode !== 3) {
                const left = pData.getInt32(0x140, true), top = pData.getInt32(0x144, true),
                  right = pData.getInt32(0x148, true), bottom = pData.getInt32(0x14c, true),
                  dirty = pData.getUint8(0x3b78), depth = (bottom + pData.getInt32(0x3b6c, true)) | 0;
                let pRow = fallingOrderRow.get(actor);
                if (pRow === undefined) {
                  pRow = { actor, left, top, right, bottom, dirty, depth };
                  fallingOrderRow.set(actor, pRow);
                } else if (pureOrderDepth === 1) {
                  pRow.left = left; pRow.top = top; pRow.right = right; pRow.bottom = bottom; pRow.dirty = dirty; pRow.depth = depth;
                } else {
                  pRow = { actor, left, top, right, bottom, dirty, depth };
                }
                rows.push(pRow);
                continue;
              }
            }
          }
          entries = null;
          const s = nativeActorStorageExecution(actor);
          if (!s || !nativeHeapRecordHasDirectFields(s, ORDER_TABLE) ||
              !nativeHeapRecordHasDirectFields(s, ORDER_FIELDS, true)) return false;
          const table = s.field0;
          if (!Object.isFrozen(table) || !accessorFreeFrozen(table) || !isNativeFrameRectangleTable(table)) return false;
          const mode = s.field3c10;
          let ground = 0;
          if (mode === 0 || mode === 3) {
            if (groundKnown === undefined) { const scene = world.global66a820, table = nil(scene) ? null : scene.field0; groundKnown = table !== null && (table === NATIVE_AREA_TABLES.root || table === NATIVE_AREA_TABLES.crib || isNativeAlpoPhysicsAreaTable(table)); }
            if (!groundKnown) return false;
            ground = groundOffset(actor);
          }
          const left=s.field140,top=s.field144,right=s.field148,bottom=s.field14c,dirty=s.flag3b78,depth=((s.field14c+ground)+s.field3b6c)|0;
          let orderRow=lastOrderRow.get(actor);
          if (!orderRow||orderRow.left!==left||orderRow.top!==top||orderRow.right!==right||
              orderRow.bottom!==bottom||orderRow.dirty!==dirty||orderRow.depth!==depth) {
            // A nested sort may still be comparing the preceding snapshot.
            orderRow={actor,left,top,right,bottom,dirty,depth};
            lastOrderRow.set(actor,orderRow);
          }
          rows.push(orderRow);
        }
      } catch { return false; } //diagnostics occur at their original live access
      const forced = (Number(force) & 255) !== 0;
      // Overlap makes the comparison nontransitive. Keep native left-to-right
      // passes, skipping only unchanged pairs on these fixed snapshots. A swap
      // at i can affect i-1 next pass and i+1 immediately, even at the boundary.
      let start = 1, end = count - 1;
      for (let pass = 0; pass < count; pass++) {
        let first = 0, last = 0;
        for (let i = start; i <= end; i++) {
          const a = rows[i-1], b = rows[i];
          if (a.depth > b.depth && (forced || a.dirty || b.dirty || !(a.left < b.right && a.top < b.bottom && a.right > b.left && a.bottom > b.top))) {
            rows[i-1] = b; rows[i] = a;
            if (!first) first = i;
            last = i;
            if (i === end && end < count - 1) end++;
          }
        }
        if (!last) break;
        start = Math.max(1, first - 1);
        end = last;
      }
      // The stores go to the vector's storage, not to the frame holding +0.
      const storage = vector.field0, slots = nativeRuntimePointerSlots(storage);
      if (slots !== null && count <= slots.count) {
        for (let i = 0; i < count; i++) {
          const actor = rows[i].actor;
          if (slots.read(i * 4) !== actor) slots.write(i * 4, actor);
        }
      } else {
        for (let i = 0; i < count; i++) put(storage, i, rows[i].actor);
      }
      return true;
    } finally { pureOrderDepth--; }
  }
  function sort(scene, force) {
    const memory = nativeRuntimeMemoryFor(scene); if (!memory) fail('shared Host backing');
    // Port addition (Fast weather): a disabled or fixed-slot Host does nothing
    // beyond allocating and freeing its empty temporary vector.
    if (world.nativeWeatherDormancy?.enabled && canBorrowNativeSnapshot(memory, world) &&
        nativeHeapRecordHasDirectFields(scene, SCENE_FLAGS, true) && (!scene.flag8 || scene.flag109)) return;
    const scratch = call('getNativeWorldSceneOrderScratch', 0x2c);
    if (!(scratch instanceof Uint8Array) || scratch.length !== 0x2c) fail('actual44-byte scratch');
    const stack = memory.registerStackStorage(scratch);
    // The vector at +10 is stored as its record would store it (the DWORDs
    // +18 and +14 in place, the pointer slot +10 through writePointer) and
    // read back through readPointer. The record projections are made only
    // for an enabled Host, the only path that uses them.
    let vector = null, predicate = null;
    const project = () => {
      const views = createNativeHeapRecordViews(memory, stack);
      views.pointers.add(0x10);
      for (const offset of [0x1c, 0x20, 0x24]) views.pointers.add(offset);
      vector = views.record(0x10, 12); predicate = views.record(0x1c, 16);
    };
    const data = nativeByteDataView(stack);
    let vectorReady = false, predicateReady = false;
    try {
      data.setInt32(0x18, 0, true); memory.writePointer(stack, 0x10, null); data.setInt32(0x14, 0, true); memory.writePointer(stack, 0x10, allocate(0)); vectorReady = true;
      if (scene.flag8 && !scene.flag109) {
        project();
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
        // Port addition (Fast weather): a parked or falling weather particle
        // with no relative-order target (+3b88), mark (+3b90) or child Host
        // (+3438) updates +3b74 and +3b78 directly on its bytes.
        const dormancy = world.nativeWeatherDormancy;
        const nativeParticle = dormancy !== undefined && typeof dormancy.particleData === 'function' && hasNativeParticleChecks(world);
        // Port bookkeeping (speed pass): vector +4/+0 (length, entries) and,
        // for a direct heap-record scene, its +110 (stored) as last read. After a
        // fast-pathed particle only dormancy reads and stores on its own bytes and
        // pointer slot stores into the storages have run, so each original
        // reload would return them. They are read again after any other child.
        let entries = null, entriesSlots = null, length = 0, stored = null;
        for (let i = 0; ; i++) {
          if (entries === null) {
            length = vector.field4;
            if (!(i < length)) break;
            entries = vector.field0;
            entriesSlots = nativeRuntimePointerSlots(entries);
          } else if (!(i < length)) break;
          const actor = entriesSlots !== null && i < entriesSlots.count ? entriesSlots.read(i * 4) : at(entries, i);
          if (nativeParticle) {
            const pData = dormancy.particleData(actor);
            if (pData !== undefined && pData.byteLength >= 0x3c84 && pData.getInt32(0x3b88, true) === 0) continue;
          } else if (dormancy !== undefined && dormancy.parked(actor)) continue;
          const target = state(actor).field3b88; entries = null;
          if (!nil(target) && state(target).field3b64 === scene) { state(actor).flag3b90 = 1; marked++; }
        }
        let processed = 0;
        entries = null;
        for (let i = 0; ; i++) {
          if (entries === null) {
            length = vector.field4;
            if (!(i < length && processed <= marked)) break;
            entries = vector.field0;
            entriesSlots = nativeRuntimePointerSlots(entries);
          } else if (!(i < length && processed <= marked)) break;
          const actor = entriesSlots !== null && i < entriesSlots.count ? entriesSlots.read(i * 4) : at(entries, i);
          if (nativeParticle) {
            const pData = dormancy.particleData(actor);
            if (pData !== undefined && pData.byteLength >= 0x3c84 && pData.getUint8(0x3b90) === 0) continue;
          } else if (dormancy !== undefined && dormancy.parked(actor)) continue;
          const s = state(actor); entries = null;
          if (s.flag3b90) { s.flag3b90 = 0; relative(vector, i); i = 0; processed++; }
        }
        const pumpLedgePets=orderNativeWildWestPumpLedgePets(scene,vector,world);
        let count = 0;
        const directScene = nativeHeapRecordHasDirectFields(scene, SCENE_STORAGE);
        const hasParkedData = typeof dormancy?.parkedData === 'function';
        entries = null;
        let storedSlots = null;
        for (; ; count++) {
          const live = entries === null;
          if (live) length = vector.field4;
          if (!(count < length)) break;
          const storage = live || !directScene ? scene.field110 : stored;
          if (live) {
            entries = vector.field0;
            entriesSlots = nativeRuntimePointerSlots(entries);
            storedSlots = nativeRuntimePointerSlots(storage);
          } else if (!directScene && storage !== stored) {
            storedSlots = nativeRuntimePointerSlots(storage);
          }
          const item = entriesSlots !== null && count < entriesSlots.count ? entriesSlots.read(count * 4) : at(entries, count);
          if (storedSlots !== null && count < storedSlots.count) {
            if (storedSlots.read(count * 4) !== item) storedSlots.write(count * 4, item);
          } else {
            put(storage, count, item);
          }
          stored = storage;
          const placed = directScene
            ? (storedSlots !== null && count < storedSlots.count ? storedSlots.read(count * 4) : at(storage, count))
            : at(scene.field110, count);
          if (dormancy !== undefined) {
            if (nativeParticle) {
              const pData = dormancy.particleData(placed);
              if (pData !== undefined && pData.byteLength >= 0x3c84 && pData.getUint8(0x3438) === 0) {
                if (pData.getInt32(0x3b74, true) !== count) pData.setInt32(0x3b74, count, true);
                if (pData.getUint8(0x3b78) !== 0) pData.setUint8(0x3b78, 0);
                continue;
              }
            } else if (hasParkedData) {
              const pData = dormancy.parkedData(placed);
              if (pData !== undefined) {
                if (pData.getInt32(0x3b74, true) !== count) pData.setInt32(0x3b74, count, true);
                continue;
              }
            } else if (dormancy.parked(placed)) {
              dormancy.place(placed, count);
              continue;
            }
          }
          entries = null;
          const child = directScene ? placed : at(scene.field110, count);
          let sortedChild = false;
          if (dormancy === undefined || !dormancy.hostless(child)) { sort(state(child).field3430, 0); sortedChild = true; }
          const finalState = state(sortedChild ? at(scene.field110, count) : child);
          finalState.field3b74 = count;
          finalState.flag3b78 = 0;
        }
        // Re-run native depth/relative comparisons next tick even if the
        // promoted pet exits support without moving its overlapping bounds.
        for(const actor of pumpLedgePets)state(actor).flag3b78=1;
        if (count > scene.field118) {
          const old = scene.field110; scene.field118 = Math.max(count, 1, scene.field118 << 1);
          scene.field110 = allocate(Math.imul(scene.field118, 4));
          for (let i = 0; i < scene.field114; i++) put(scene.field110, i, at(old, i));
          free(old);
        }
        for (let i = scene.field114; i < count; i++) put(scene.field110, i, null);
        scene.field114 = count;
      }
      vectorReady = false; free(memory.readPointer(stack, 0x10)); memory.releaseStackStorage(stack);
    } catch (error) {
      if (Number.isInteger(error?.nativeCode)) {
        if (predicateReady) frames.destroyPredicate(predicate);
        if (vectorReady) free(memory.readPointer(stack, 0x10));
        memory.releaseStackStorage(stack);
      }
      throw error;
    }
  }
  return { sort, relative, groundOffset, hostServices: { updateWorldSceneCollisions: sort } };
}
