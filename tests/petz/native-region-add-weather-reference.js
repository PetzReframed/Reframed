import { nativeRuntimeMemoryFor } from '../../web/shared/native-runtime-memory.js';
import { createNativeHeapRecordViews } from '../../web/petz/native-actor-storage.js';

// Complete47b240..47b61e, with rectangle/vector children47b620/47b6b0,
// 47b740/47b960/47bac0 and4b9240/4efa00. Signed x86 arithmetic is intentional.
const nil = value => value === null || value === 0;
const area = r => Math.imul((r.field8 - r.field0) | 0, (r.fieldc - r.field4) | 0);
const contains = (a, b) => b.field0 >= a.field0 && b.field0 <= a.field8 && b.field4 >= a.field4 && b.field4 <= a.fieldc
  && b.field8 >= a.field0 && b.field8 <= a.field8 && b.fieldc >= a.field4 && b.fieldc <= a.fieldc;
const empty = r => r.field0 === 0 && r.field8 === 0 && r.field4 === 0 && r.fieldc === 0;
const copy = (a, b) => { a.field0 = b.field0; a.field8 = b.field8; a.field4 = b.field4; a.fieldc = b.fieldc; };
function union(a, b) { //41b260; caller handles47b620's null-rectangle convention
  a.field0 = Math.min(a.field0, b.field0); a.field4 = Math.min(a.field4, b.field4);
  a.field8 = Math.max(a.field8, b.field8); a.fieldc = Math.max(a.fieldc, b.fieldc);
}
function intersection(out, a, b) { //47b6b0, touching edges are empty
  if (a.field0 < b.field8 && a.field4 < b.fieldc && a.field8 > b.field0 && a.fieldc > b.field4) {
    out.field0 = Math.max(a.field0, b.field0); out.field4 = Math.max(a.field4, b.field4);
    out.field8 = Math.min(a.field8, b.field8); out.fieldc = Math.min(a.fieldc, b.fieldc);
  } else out.field0 = out.field4 = out.field8 = out.fieldc = 0;
}

export function createNativeRegionAdd(world) {
  const fail = name => { throw new Error(`Native region add requires ${name}.`); };
  const call = (name, ...args) => {
    if (typeof world[name] !== 'function') fail(name);
    const value = world[name].call(world, ...args);
    if (value?.then) fail(`synchronous ${name}`); return value;
  };
  // One record-view set per owner for this instance's lifetime. Most
  // instances serve one add: the first owners' sets are held in a short list,
  // later owners' in a WeakMap made on demand.
  const recent = [];
  let views = null;
  function viewsOf(owner, memory) {
    for (let i = 0; i < recent.length; i += 2) if (recent[i] === owner) return recent[i + 1];
    let view = views?.get(owner);
    if (!view) {
      view = createNativeHeapRecordViews(memory, owner);
      if (recent.length < 8) recent.push(owner, view); else (views ??= new WeakMap()).set(owner, view);
    }
    return view;
  }
  function record(owner, offset, length) {
    const memory = nativeRuntimeMemoryFor(owner); if (!memory) fail('shared heap storage');
    return viewsOf(owner, memory).record(offset, length);
  }
  const rectangle = (allocation, index) => record(allocation, Math.imul(index, 16), 16);
  const bytes = allocation => nativeRuntimeMemoryFor(allocation).bytes(allocation);
  const dwords = allocation => { const raw = bytes(allocation); return new DataView(raw.buffer, raw.byteOffset, raw.byteLength); };
  function allocate(size) {
    const raw = call('allocateNativePetConstruction', Math.max(size >>> 0, 1));
    if (nil(raw)) { call('reportNativeRegionAllocationFailure', size >>> 0); fail('non-returning PetzNew failure'); }
    bytes(raw).fill(0); return raw;
  }
  function grow(target, pointer, count, capacity, stride, required) {
    const next = Math.max(1, (target[capacity] << 1), required), old = target[pointer];
    target[capacity] = next;
    const raw = allocate(Math.imul(next, stride));
    //47bac0 captures zero-count before publishing but reloads copy-count after.
    const zeroCount = target[count]; target[pointer] = raw;
    bytes(raw).fill(0, 0, Math.imul(zeroCount, stride));
    if (stride === 16) {
      const length = target[count];
      for (let i = 0; i < length; i++) copy(rectangle(target[pointer], i), rectangle(old, i));
    } else {
      const length = target[count];
      if (length > 0) bytes(target[pointer]).set(bytes(old).subarray(0, Math.imul(length, 4)));
    }
    if (!nil(old)) call('freeNativePetConstruction', old);
  }
  function append(target, r) { //47b740+4b9240 and47b960 have identical committed writes
    const wanted = (target.field4 + 1) | 0;
    if (wanted > target.field8) grow(target, 'field0', 'field4', 'field8', 16, wanted);
    const index = target.field4; target.field4 = (index + 1) | 0;
    const out = rectangle(target.field0, index); out.field0 = out.field4 = out.field8 = out.fieldc = 0; copy(out, r);
    const value = area(r), areaWanted = (target.field10 + 1) | 0;
    if (areaWanted > target.field14) grow(target, 'fieldc', 'field10', 'field14', 4, areaWanted);
    const areaIndex = target.field10; target.field10 = (areaIndex + 1) | 0;
    const storage = dwords(target.fieldc);
    storage.setInt32(areaIndex * 4, 0, true); storage.setInt32(areaIndex * 4, value, true);
    if (!empty(r)) {
      const bounds = { field0: target.field1c, field4: target.field20, field8: target.field24, fieldc: target.field28 };
      if (empty(bounds)) copy(bounds, r); else union(bounds, r);
      target.field1c = bounds.field0; target.field24 = bounds.field8; target.field20 = bounds.field4; target.field28 = bounds.fieldc;
    }
  }
  function remove(target, index) { //519180 is RET8; memmove preserves unused trailing bytes
    target.field4 = (target.field4 - 1) | 0;
    if (index < target.field4) bytes(target.field0).copyWithin(index * 16, (index + 1) * 16, target.field4 * 16 + 16);
    target.field10 = (target.field10 - 1) | 0;
    if (index < target.field10) bytes(target.fieldc).copyWithin(index * 4, (index + 1) * 4, target.field10 * 4 + 4);
  }
  function stackViews(stack) {
    const memory = nativeRuntimeMemoryFor(stack); if (!memory) fail('shared heap storage');
    return createNativeHeapRecordViews(memory, stack);
  }
  function screenArea() {
    const shell = call('getShell');
    return Math.imul((shell.field294 - shell.field28c) | 0, (shell.field290 - shell.field288) | 0);
  }
  function add(target, source) {
    const memory = nativeRuntimeMemoryFor(target); if (!memory) fail('actual region receiver');
    const scratch = call('getNativeRegionAddStackBytes', 0x54);
    if (!(scratch instanceof Uint8Array) || scratch.length !== 0x54) fail('actual84-byte scratch');
    // A registered frame is a new owner each call, so its views are not kept.
    const stack = memory.registerStackStorage(scratch), frame = stackViews(stack), r = frame.record(0x24, 16), overlap = frame.record(0x34, 16);
    try {
      copy(r, source);
      if (r.field0 > r.field8) [r.field0, r.field8] = [r.field8, r.field0];
      if (r.field4 > r.fieldc) [r.field4, r.fieldc] = [r.fieldc, r.field4];
      if (r.field0 < r.field8 && r.field4 < r.fieldc) {
        const addedArea = area(r);
        if (target.field4 === 0) append(target, r);
        else {
          let best = -1, overlapBest = -1, cost = screenArea(), overlapCost = screenArea(), covered = false;
          for (let i = 0; i < target.field4; i++) {
            const existing = rectangle(target.field0, i);
            if (contains(existing, r)) { covered = true; break; }
            if (contains(r, existing)) { remove(target, i); i--; continue; }
            const width = (Math.max(r.field8, existing.field8) - Math.min(r.field0, existing.field0)) | 0;
            const height = (Math.max(r.fieldc, existing.fieldc) - Math.min(r.field4, existing.field4)) | 0;
            intersection(overlap, r, existing);
            const oldArea = dwords(target.fieldc).getInt32(i * 4, true);
            const extra = (((area(overlap) + Math.imul(width, height)) | 0) - oldArea - addedArea) | 0;
            if (extra < cost) { best = i; cost = extra; }
            if (extra < overlapCost && !empty(overlap)) { overlapBest = i; overlapCost = extra; }
          }
          if (!covered) {
            if (best !== -1 && (cost < target.field18 || best === overlapBest || overlapBest !== -1 || target.field4 >= target.field8)) {
              union(r, rectangle(target.field0, best)); add(target, r);
            } else append(target, r);
          }
        }
      }
      memory.releaseStackStorage(stack); return source;
    } catch (error) {
      if (Number.isInteger(error?.nativeCode)) memory.releaseStackStorage(stack);
      throw error;
    }
  }
  return { add, hostServices: { addNativeFramePublicationRegion: add } };
}
