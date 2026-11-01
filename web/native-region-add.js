import { nativeRuntimeMemoryFor, nativeByteDataView } from './native-runtime-memory.js';

// Complete47b240..47b61e, with rectangle/vector children47b620/47b6b0,
// 47b740/47b960/47bac0 and4b9240/4efa00. Signed x86 arithmetic is intentional.
const nil = value => value === null || value === 0;
const area = r => Math.imul((r.field8 - r.field0) | 0, (r.fieldc - r.field4) | 0);
const empty = r => r.field0 === 0 && r.field8 === 0 && r.field4 === 0 && r.fieldc === 0;
const copy = (a, b) => { a.field0 = b.field0; a.field8 = b.field8; a.field4 = b.field4; a.fieldc = b.fieldc; };
function union(a, b) { //41b260; caller handles47b620's null-rectangle convention
  a.field0 = Math.min(a.field0, b.field0); a.field4 = Math.min(a.field4, b.field4);
  a.field8 = Math.max(a.field8, b.field8); a.fieldc = Math.max(a.fieldc, b.fieldc);
}

export function createNativeRegionAdd(world) {
  const fail = name => { throw new Error(`Native region add requires ${name}.`); };
  const call = (name, ...args) => {
    if (typeof world[name] !== 'function') fail(name);
    const value = world[name].call(world, ...args);
    if (value?.then) fail(`synchronous ${name}`); return value;
  };
  const bytes = allocation => nativeRuntimeMemoryFor(allocation).bytes(allocation);
  // The checked bytes' one DataView (nativeByteDataView): rectangle rows and
  // areas are plain signed DWORDs, so reading and writing them there is what
  // the rectangle records and per-call DataViews did (weather pass).
  const dwords = allocation => nativeByteDataView(bytes(allocation));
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
      if (length > 0) bytes(target[pointer]).set(bytes(old).subarray(0, Math.imul(length, 16)));
    } else {
      const length = target[count];
      if (length > 0) bytes(target[pointer]).set(bytes(old).subarray(0, Math.imul(length, 4)));
    }
    if (!nil(old)) call('freeNativePetConstruction', old);
  }
  function append(target, r) { //47b740+4b9240 and47b960 have identical committed writes; the row is written in place
    const wanted = (target.field4 + 1) | 0;
    if (wanted > target.field8) grow(target, 'field0', 'field4', 'field8', 16, wanted);
    const index = target.field4; target.field4 = (index + 1) | 0;
    const out = dwords(target.field0), at = index * 16;
    out.setInt32(at, r.field0, true); out.setInt32(at + 4, r.field4, true); out.setInt32(at + 8, r.field8, true); out.setInt32(at + 12, r.fieldc, true);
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
  function screenArea() {
    const shell = call('getShell');
    return Math.imul((shell.field294 - shell.field28c) | 0, (shell.field290 - shell.field288) | 0);
  }
  function add(target, source) {
    const memory = nativeRuntimeMemoryFor(target); if (!memory) fail('actual region receiver');
    const scratch = call('getNativeRegionAddStackBytes', 0x54);
    if (!(scratch instanceof Uint8Array) || scratch.length !== 0x54) fail('actual84-byte scratch');
    // The frame's rectangle (+24) and overlap (+34) are its own scratch, read
    // by nothing else: they are plain numbers here (signed DWORDs, as stored).
    const stack = memory.registerStackStorage(scratch);
    try {
      const r = { field0: source.field0 | 0, field4: 0, field8: source.field8 | 0, fieldc: 0 };
      r.field4 = source.field4 | 0; r.fieldc = source.fieldc | 0;
      if (r.field0 > r.field8) [r.field0, r.field8] = [r.field8, r.field0];
      if (r.field4 > r.fieldc) [r.field4, r.fieldc] = [r.fieldc, r.field4];
      if (r.field0 < r.field8 && r.field4 < r.fieldc) {
        const addedArea = area(r);
        if (target.field4 === 0) append(target, r);
        else {
          let best = -1, overlapBest = -1, cost = screenArea(), overlapCost = screenArea(), covered = false;
          // Neither vector moves during the scan (remove shifts in place), so
          // their DataViews are read once, and the count +4 is only changed
          // by remove, which this loop follows.
          const rows = dwords(target.field0), areas = dwords(target.fieldc);
          const left = r.field0, top = r.field4, right = r.field8, bottom = r.fieldc;
          let count = target.field4;
          for (let i = 0; i < count; i++) {
            const at = i * 16, e0 = rows.getInt32(at, true), e4 = rows.getInt32(at + 4, true), e8 = rows.getInt32(at + 8, true), ec = rows.getInt32(at + 12, true);
            // contains(existing, r) and contains(r, existing), then 47b6b0's intersection (touching edges are empty).
            if (left >= e0 && left <= e8 && top >= e4 && top <= ec && right >= e0 && right <= e8 && bottom >= e4 && bottom <= ec) { covered = true; break; }
            if (e0 >= left && e0 <= right && e4 >= top && e4 <= bottom && e8 >= left && e8 <= right && ec >= top && ec <= bottom) { remove(target, i); count--; i--; continue; }
            const width = (Math.max(right, e8) - Math.min(left, e0)) | 0;
            const height = (Math.max(bottom, ec) - Math.min(top, e4)) | 0;
            let overlapArea = 0, overlapEmpty = true;
            if (left < e8 && top < ec && right > e0 && bottom > e4) { //47b6b0
              const o0 = Math.max(left, e0), o4 = Math.max(top, e4), o8 = Math.min(right, e8), oc = Math.min(bottom, ec);
              overlapArea = Math.imul((o8 - o0) | 0, (oc - o4) | 0); overlapEmpty = o0 === 0 && o8 === 0 && o4 === 0 && oc === 0;
            }
            const oldArea = areas.getInt32(i * 4, true);
            const extra = (((overlapArea + Math.imul(width, height)) | 0) - oldArea - addedArea) | 0;
            if (extra < cost) { best = i; cost = extra; }
            if (extra < overlapCost && !overlapEmpty) { overlapBest = i; overlapCost = extra; }
          }
          if (!covered) {
            if (best !== -1 && (cost < target.field18 || best === overlapBest || overlapBest !== -1 || target.field4 >= target.field8)) {
              const at = best * 16;
              union(r, { field0: rows.getInt32(at, true), field4: rows.getInt32(at + 4, true), field8: rows.getInt32(at + 8, true), fieldc: rows.getInt32(at + 12, true) }); add(target, r);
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
