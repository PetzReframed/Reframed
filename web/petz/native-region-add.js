import { allocateNativeAutomaticBytes, nativeRuntimeMemoryFor, nativeByteDataView, nativeRuntimeAttachments, nativeRuntimeSpan } from '../shared/native-runtime-memory.js';
import { nativeHeapRecordHasDirectFields } from './native-actor-storage.js';

// Complete47b240..47b61e, with rectangle/vector children47b620/47b6b0,
// 47b740/47b960/47bac0 and4b9240/4efa00. Signed x86 arithmetic is intentional.
const nil = value => value === null || value === 0;
const SHELL_SCREEN_FIELDS = Object.freeze(['field288', 'field28c', 'field290', 'field294']);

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
  // Rain pass: a region add reads the region's fields only where
  // a value can have changed. index is the count +4 the caller has just read
  // or kept, rows and areas the vectors' DataViews it holds (null when it has
  // none); no code runs between those reads and these, so a reload would
  // return the same values. Either vector's growth runs the allocator and free
  // callbacks, after which both are read again.
  function append(target, index, rows, areas, left, top, right, bottom, value) { //47b740+4b9240 and47b960 have identical committed writes; the row is written in place
    // grow leaves the counts +4/+10 as they were, so each is read once.
    const wanted = (index + 1) | 0;
    if (wanted > target.field8) { grow(target, 'field0', 'field4', 'field8', 16, wanted); rows = areas = null; }
    target.field4 = wanted;
    const out = rows ?? dwords(target.field0), at = index * 16;
    out.setInt32(at, left, true); out.setInt32(at + 4, top, true); out.setInt32(at + 8, right, true); out.setInt32(at + 12, bottom, true);
    const areaIndex = target.field10, areaWanted = (areaIndex + 1) | 0;
    if (areaWanted > target.field14) { grow(target, 'fieldc', 'field10', 'field14', 4, areaWanted); areas = null; }
    target.field10 = areaWanted;
    (areas ?? dwords(target.fieldc)).setInt32(areaIndex * 4, value, true);
    // 41b260 updates only changed bounds for this positive-extent rectangle.
    const b0 = target.field1c, b4 = target.field20, b8 = target.field24, bc = target.field28;
    if (!(b0 === 0 && b8 === 0 && b4 === 0 && bc === 0)) {
      left = Math.min(b0, left); top = Math.min(b4, top);
      right = Math.max(b8, right); bottom = Math.max(bc, bottom);
    }
    if (left !== b0) target.field1c = left;
    if (right !== b8) target.field24 = right;
    if (top !== b4) target.field20 = top;
    if (bottom !== bc) target.field28 = bottom;
  }
  // call('getShell') and call('getNativeRegionAddStackBytes', 0x54) spelled
  // out for the two services of every add: the same reads, checks and call.
  let cachedShell = null, cachedShellSpan = null, cachedShellProto = null, cachedShellPtrSize = -1;
  function screenArea() {
    if (typeof world.getShell !== 'function') fail('getShell');
    const shell = world.getShell.call(world);
    if (shell?.then) fail('synchronous getShell');
    if (shell === cachedShell && cachedShellSpan && !cachedShellSpan.life.freed &&
        Object.getPrototypeOf(shell) === cachedShellProto &&
        cachedShellSpan.pointers?.size === cachedShellPtrSize &&
        !Object.hasOwn(shell, 'field288') && !Object.hasOwn(shell, 'field28c') &&
        !Object.hasOwn(shell, 'field290') && !Object.hasOwn(shell, 'field294') &&
        cachedShellSpan.direct() && 0x298 <= cachedShellSpan.length &&
        cachedShellSpan.offset + 0x298 <= cachedShellSpan.bytes.length) {
      const d = cachedShellSpan.data, o = cachedShellSpan.offset;
      return Math.imul((d.getInt32(o + 0x294, true) - d.getInt32(o + 0x28c, true)) | 0, (d.getInt32(o + 0x290, true) - d.getInt32(o + 0x288, true)) | 0);
    }
    if (nativeHeapRecordHasDirectFields(shell, SHELL_SCREEN_FIELDS, true)) {
      const span = nativeRuntimeSpan(shell);
      if (span && !span.life.freed && span.direct() && 0x298 <= span.length && span.offset + 0x298 <= span.bytes.length) {
        cachedShell = shell; cachedShellSpan = span;
        cachedShellProto = Object.getPrototypeOf(shell);
        cachedShellPtrSize = span.pointers?.size ?? -1;
        const d = span.data, o = span.offset;
        return Math.imul((d.getInt32(o + 0x294, true) - d.getInt32(o + 0x28c, true)) | 0, (d.getInt32(o + 0x290, true) - d.getInt32(o + 0x288, true)) | 0);
      }
    }
    return Math.imul((shell.field294 - shell.field28c) | 0, (shell.field290 - shell.field288) | 0);
  }
  // The 84-byte frame (rectangle +24, overlap +34) is the scan's own scratch;
  // its rectangle and overlap are plain numbers here and nothing reads, writes
  // or points into it. A fresh provider array (as every provider's new array
  // is) is therefore not registered with the heap: registering and releasing
  // it changes nothing but the frame count while the add runs (the Ballz
  // drawing kernel's frames follow the same rule). Bytes the heap already
  // knows, or that cannot carry its registration, take the checked
  // registration, which fails where it failed. An exception that left the
  // frame live (any but a native error) leaves it registered and live.
  function add(target, source) {
    const memory = nativeRuntimeMemoryFor(target); if (!memory) fail('actual region receiver');
    if (typeof world.getNativeRegionAddStackBytes !== 'function') fail('getNativeRegionAddStackBytes');
    const provide = world.getNativeRegionAddStackBytes;
    // The ordinary browser provider only creates fresh zeroed bytes. No
    // instruction observes those bytes until a host error retains the frame.
    const deferred = provide === allocateNativeAutomaticBytes ? Uint8Array : null;
    let scratch, stack = null;
    if (deferred === null) {
      scratch = provide.call(world, 0x54);
      if (scratch?.then) fail('synchronous getNativeRegionAddStackBytes');
      if (!(scratch instanceof Uint8Array) || scratch.length !== 0x54) fail('actual84-byte scratch');
      if (nativeRuntimeAttachments(scratch) !== null || !Object.isExtensible(scratch)) stack = memory.registerStackStorage(scratch);
    }
    try {
      let left = source.field0 | 0, right = source.field8 | 0;
      let top = source.field4 | 0, bottom = source.fieldc | 0;
      if (left > right) { const tmp = left; left = right; right = tmp; }
      if (top > bottom) { const tmp = top; top = bottom; bottom = tmp; }
      if (left < right && top < bottom) {
        const addedArea = Math.imul((right - left) | 0, (bottom - top) | 0);
        const initial = target.field4;
        if (initial === 0) append(target, 0, null, null, left, top, right, bottom, addedArea);
        else {
          let best = -1, overlapBest = -1, cost = screenArea(), overlapCost = screenArea(), covered = false;
          // Neither vector moves during the scan (remove shifts in place), so
          // their bytes are read once, and the count +4 is only changed by
          // remove (519180), which this loop follows: count is +4 throughout.
          const rowBytes = bytes(target.field0), rows = nativeByteDataView(rowBytes);
          const areaBytes = bytes(target.fieldc), areas = nativeByteDataView(areaBytes);
          let count = initial;
          for (let i = 0; i < count; i++) {
            const at = i * 16, e0 = rows.getInt32(at, true), e4 = rows.getInt32(at + 4, true), e8 = rows.getInt32(at + 8, true), ec = rows.getInt32(at + 12, true);
            // contains(existing, r) and contains(r, existing), then 47b6b0's intersection (touching edges are empty).
            if (left >= e0 && left <= e8 && top >= e4 && top <= ec && right >= e0 && right <= e8 && bottom >= e4 && bottom <= ec) { covered = true; break; }
            if (e0 >= left && e0 <= right && e4 >= top && e4 <= bottom && e8 >= left && e8 <= right && ec >= top && ec <= bottom) {
              //519180 is RET8; memmove preserves unused trailing bytes
              count = (count - 1) | 0; target.field4 = count;
              if (i < count) rowBytes.copyWithin(i * 16, (i + 1) * 16, count * 16 + 16);
              const kept = (target.field10 - 1) | 0; target.field10 = kept;
              if (i < kept) areaBytes.copyWithin(i * 4, (i + 1) * 4, kept * 4 + 4);
              i--; continue;
            }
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
            if (best !== -1 && (cost < target.field18 || best === overlapBest || overlapBest !== -1 || count >= target.field8)) {
              const at = best * 16;
              const x0 = rows.getInt32(at, true), y0 = rows.getInt32(at + 4, true);
              const x1 = rows.getInt32(at + 8, true), y1 = rows.getInt32(at + 12, true);
              add(target, { field0: Math.min(left, x0), field4: Math.min(top, y0),
                field8: Math.max(right, x1), fieldc: Math.max(bottom, y1) });
            } else append(target, count, rows, areas, left, top, right, bottom, addedArea);
          }
        }
      }
      if (stack !== null) memory.releaseStackStorage(stack);
      return source;
    } catch (error) {
      if (Number.isInteger(error?.nativeCode)) { if (stack !== null) memory.releaseStackStorage(stack); }
      else if (stack === null) memory.registerStackStorage(deferred === null ? scratch : new deferred(0x54));
      throw error;
    }
  }
  return { add, hostServices: { addNativeFramePublicationRegion: add } };
}
