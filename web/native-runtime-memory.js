// Browser ownership of the platform heap and HGLOBAL storage. This is not a
// recovered CRT allocator: the caller supplies actual byte storage, including
// its initial contents. No layout is selected from an allocation's size, and
// malloc never clears bytes. Only GMEM_ZEROINIT requests clearing.
//
// Pointer tokens are this heap's DWORD representation of actual references,
// not invented executable addresses. Native table objects carrying .address
// retain that exact address; equivalent table objects canonicalize by address.
// All pointer reads consult current bytes, so raw copies/overwrites remain live.
// Returned Uint8Array/DataView access cannot itself trap use-after-free; callers
// must reacquire bytes or use the checked pointer/record adapters on each access.
// Global handle/lock behavior follows the platform contract:
// https://learn.microsoft.com/en-us/windows/win32/api/winbase/nf-winbase-globalalloc
// https://learn.microsoft.com/en-us/windows/win32/api/winbase/nf-winbase-globalunlock
const registered = new WeakMap(), buffers = new WeakMap();
const fail = detail => { throw new Error(`Native runtime memory requires ${detail}.`); };
const object = value => value !== null && (typeof value === 'object' || typeof value === 'function');
const nil = value => value === null || value === 0;
const uint = value => {
  if (!Number.isInteger(value) || value < 0 || value > 0xffffffff) fail('unsigned DWORD');
  return value;
};
// Views that keep their owner in private state instead of the registry, such
// as record projections. Binding repeats bindView's base-allocation checks.
const viewBases = new WeakMap(), pointerResolvers = new WeakMap();
export class NativeRuntimeView {
  #owner = null;
  // Returns false for memory objects not created by createNativeRuntimeMemory.
  static attach(view, memory, allocation) {
    const internal = viewBases.get(memory);
    if (!internal) return false;
    view.#owner = internal.base(allocation); return true;
  }
  static owner(value) { return #owner in value ? value.#owner : null; }
  // Shared projection state for a live base allocation of an unmodified heap:
  // its checked byte access, a DataView over it, the heap's resolvePointer and
  // a binder for views. Other memories and interior or custom views get null.
  static base(memory, allocation) {
    const internal = viewBases.get(memory);
    if (!internal || memory.createByteAccess !== internal.createByteAccess) return null;
    const record = internal.checked(allocation);
    if (allocation !== record.raw) return null;
    return record.view ??= {
      access: pureAccess(record), backing: record.raw, data: new DataView(record.raw.buffer, record.raw.byteOffset, record.raw.byteLength),
      resolve: internal.resolvePointer,
      attach(view) { if (record.freed) fail('allocation that has not been freed'); view.#owner = record; },
    };
  }
}
function locate(value) {
  if (!object(value)) return null;
  const direct = registered.get(value) ?? NativeRuntimeView.owner(value);
  if (direct) return direct;
  if (ArrayBuffer.isView(value)) {
    const candidates = buffers.get(value.buffer) ?? [];
    for (let i = candidates.length - 1; i >= 0; i--) {
      const record = candidates[i], raw = record.raw;
      if (value.byteOffset >= raw.byteOffset && value.byteOffset + value.byteLength <= raw.byteOffset + raw.byteLength) return record;
    }
  }
  if (value.backing && value.backing !== value) return locate(value.backing);
  return null;
}
export function nativeRuntimeMemoryFor(value) { return locate(value)?.memory ?? null; }
// The heap's own resolvePointer, independent of later changes to its public object.
export function nativeRuntimePointerResolver(memory) { return pointerResolvers.get(memory) ?? null; }
// A fixed-length byte view has one equivalent DataView. Callers still obtain
// the bytes through their checked access first, so freed storage still fails.
const byteDataViews = new WeakMap();
export function nativeByteDataView(bytes) {
  let data = byteDataViews.get(bytes);
  if (!data) byteDataViews.set(bytes, data = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength));
  return data;
}
const pureBaseByteAccesses=new WeakSet();
export function nativeRuntimeByteAccessIsPure(access){return pureBaseByteAccesses.has(access);}
// A registered base has immutable ownership and bounds. Record projections
// may retain that check without repeating pointer lookup on each scalar read.
function pureAccess(record) {
  if (record.access) return record.access;
  const access = record.access = () => {
    if (record.freed) fail('allocation that has not been freed');
    return record.raw;
  };
  pureBaseByteAccesses.add(access); return access;
}

export function createNativeRuntimeMemory({ allocateBytes } = {}) {
  if (typeof allocateBytes !== 'function') fail('allocateBytes storage provider');
  const live = new Set(), stackFrames = new Set(), handles = new WeakMap(), references = new Map(), tokens = new WeakMap(), releasedTokens = new Set();
  const arrays = new WeakMap(), pointerDataViews = new WeakMap();
  // Unallocated reference-link nodes model automatic C++ temporaries. Their
  // tokens are held only while a tracked heap slot stores them, so a retired
  // temporary (and the sprite at its +c) does not stay reachable forever.
  const temporaries = new Map();
  let nextToken = 0x80000000, lastError = 0, memory;
  function checked(value) {
    const record = locate(value);
    if (!record || record.memory !== memory) fail('owned allocation');
    if (record.freed) fail('allocation that has not been freed');
    return record;
  }
  function base(value) {
    const record = checked(value);
    if (ArrayBuffer.isView(value) && value.byteOffset !== record.raw.byteOffset) fail('base allocation pointer');
    if (value?.backing && value.backing.byteOffset !== record.raw.byteOffset) fail('base allocation pointer');
    return record;
  }
  function register(raw, kind) {
    if (!(raw instanceof Uint8Array)) fail('actual byte storage');
    if (registered.has(raw)) fail('distinct allocation identity, without overlapping live storage');
    const siblings = buffers.get(raw.buffer) ?? [];
    for (const existing of siblings) {
      if (existing.freed) continue;
      const prior = existing.raw;
      if (raw.byteLength && prior.byteLength && raw.byteOffset < prior.byteOffset + prior.byteLength && prior.byteOffset < raw.byteOffset + raw.byteLength) fail('nonoverlapping live storage');
    }
    const record = { raw, kind, freed: false, memory, locks: 0, pointerTokens: null };
    registered.set(raw, record); siblings.push(record); buffers.set(raw.buffer, siblings);
    if (kind === 'stack') stackFrames.add(record);
    else if (kind !== 'static') live.add(record);
    return record;
  }
  function allocate(size, kind) {
    uint(size);
    const raw = allocateBytes(size);
    if (raw && typeof raw.then === 'function') fail('synchronous allocateBytes');
    if (nil(raw)) return null;
    if (!(raw instanceof Uint8Array) || raw.byteLength !== size) fail('exact allocated byte storage');
    return register(raw, kind);
  }
  // Borrowed executable/global backing joins this heap's pointer address space,
  // but is neither malloc nor HGLOBAL ownership and is absent from diagnostics.
  function registerStaticStorage(raw) { register(raw, 'static'); return raw; }
  // Automatic storage has caller-supplied initial bytes and an explicit lifetime.
  // Use a distinct byte view per frame, even when reusing its backing buffer;
  // old registered aliases must not become live again.
  function registerStackStorage(raw) { register(raw, 'stack'); return raw; }
  function releaseStackStorage(value) {
    const record = base(value);
    if (record.kind !== 'stack') fail('stack frame storage for release');
    release(record);
  }
  function release(record) {
    record.freed = true; live.delete(record); stackFrames.delete(record);
    const values = record.pointerTokens ? [...record.pointerTokens.values()] : [];
    if (record.handle && tokens.has(record.handle)) values.push(tokens.get(record.handle));
    for (const value of values) { references.delete(value); releasedTokens.add(value); }
    if (record.temporarySlots) { const held = [...record.temporarySlots.values()]; record.temporarySlots = null; for (const value of held) dropTemporary(value); }
  }
  function dropTemporary(value) {
    const state = temporaries.get(value);
    if (!state || --state.holds > 0 || state.pinned) return;
    temporaries.delete(value); tokens.delete(references.get(value)); references.delete(value);
  }
  function owner(value) { return checked(value).raw; }
  function bindView(view, allocation) {
    if (!object(view)) fail('object view');
    const record = base(allocation), prior = registered.get(view) ?? NativeRuntimeView.owner(view);
    if (prior && prior !== record) fail('unchanging view owner');
    registered.set(view, record);
    return view;
  }
  function bytes(value, offset = 0, length) {
    const record = checked(value);
    // The registered base already establishes its buffer and exact bounds.
    // Retain checked() on every access so a freed base never becomes usable.
    if (value === record.raw && offset === 0 && length === undefined) return record.raw;
    let source = ArrayBuffer.isView(value) ? value : value?.backing;
    if (!ArrayBuffer.isView(source)) source = record.raw;
    if (source.buffer !== record.raw.buffer || source.byteOffset < record.raw.byteOffset || source.byteOffset + source.byteLength > record.raw.byteOffset + record.raw.byteLength) fail('view within owned allocation');
    uint(offset); length ??= source.byteLength - offset; uint(length);
    if (offset + length > source.byteLength) fail('in-bounds byte view');
    if (offset === 0 && length === source.byteLength && source instanceof Uint8Array) return source;
    const result = new Uint8Array(source.buffer, source.byteOffset + offset, length);
    registered.set(result, record);
    return result;
  }
  // Interior/custom views keep the full live backing validation.
  function createByteAccess(value) {
    const record = checked(value);
    if (value !== record.raw) return () => bytes(value);
    return pureAccess(record);
  }
  function token(value) { return pointerToken(value, true); }
  function pointerToken(value, pin) {
    if (nil(value)) return 0;
    if (typeof value === 'number') return uint(value);
    if (!object(value)) fail('explicit pointer reference');
    const allocation = locate(value);
    let pointerOffset;
    if (allocation) {
      checked(value);
      const source = ArrayBuffer.isView(value) ? value : value.backing;
      pointerOffset = ArrayBuffer.isView(source) ? source.byteOffset - allocation.raw.byteOffset : 0;
      if (allocation.pointerTokens?.has(pointerOffset)) return allocation.pointerTokens.get(pointerOffset);
    }
    if (tokens.has(value)) {
      const known = tokens.get(value), temporary = pin && temporaries.get(known);
      if (temporary) temporary.pinned = true;
      return known;
    }
    let result;
    if (Number.isInteger(value.address)) {
      result = uint(value.address);
      if (result === 0) fail('nonzero native reference address');
      if (releasedTokens.has(result) || (references.has(result) && references.get(result).address !== result)) fail('native address without an opaque token collision');
    } else {
      while ((references.has(nextToken) || releasedTokens.has(nextToken)) && nextToken <= 0xffffffff) nextToken++;
      if (nextToken > 0xffffffff) fail('available DWORD pointer token');
      result = nextToken++;
    }
    tokens.set(value, result);
    if (allocation) (allocation.pointerTokens ??= new Map()).set(pointerOffset, result);
    if (!references.has(result)) references.set(result, value);
    // Explicit token() callers may compare or store the value outside tracked
    // slots, so only pointers first written through writePointer are released.
    if (!allocation && !Number.isInteger(value.address) && Object.hasOwn(value, 'field4') && Object.hasOwn(value, 'field8') && Object.hasOwn(value, 'fieldc')) {
      temporaries.set(result, { holds: 0, pinned: pin });
    }
    return result;
  }
  function resolvePointer(value) {
    value = uint(value);
    // A held reference is never also a released token.
    const known = references.get(value);
    if (known !== undefined) return known;
    if (value === 0) return null;
    if (releasedTokens.has(value)) fail('pointer to an allocation that has not been freed');
    if (value >= 0x80000000 && value < nextToken) fail('pointer to a temporary reference that is still held');
    return value;
  }
  function word(value, offset) {
    uint(offset);
    const raw = bytes(value);
    if (offset % 4 || raw.byteOffset % 4) fail('DWORD-aligned pointer access');
    if (offset + 4 > raw.length) fail('in-bounds pointer access');
    let data = pointerDataViews.get(raw);
    if (!data) {
      data = new DataView(raw.buffer, raw.byteOffset, raw.byteLength);
      pointerDataViews.set(raw, data);
    }
    return data;
  }
  function readPointer(value, offset) { return resolvePointer(word(value, offset).getUint32(offset, true)); }
  function writePointer(value, offset, pointer) {
    const destination = word(value, offset), next = pointerToken(pointer, false), previous = destination.getUint32(offset, true);
    destination.setUint32(offset, next, true);
    if (previous === next) return;
    const record = locate(value), state = temporaries.get(next);
    if (!state && !record.temporarySlots) return;
    // Slots changed by raw byte copies are not tracked; their holds only stay higher.
    const slot = bytes(value).byteOffset - record.raw.byteOffset + offset, tracked = record.temporarySlots?.get(slot);
    if (tracked !== undefined) { record.temporarySlots.delete(slot); if (tracked === previous) dropTemporary(previous); }
    if (state) { state.holds++; (record.temporarySlots ??= new Map()).set(slot, next); }
  }
  function pointerWords(value, offset = 0, count) {
    const raw = bytes(value);
    uint(offset); count ??= Math.floor((raw.length - offset) / 4); uint(count);
    if (offset % 4 || raw.byteOffset % 4) fail('DWORD-aligned pointer array');
    if (offset + count * 4 > raw.length) fail('in-bounds pointer array');
    let cache = arrays.get(value);
    if (!cache) { cache = new Map(); arrays.set(value, cache); }
    const key = `${offset}:${count}`;
    if (cache.has(key)) return cache.get(key);
    const result = new Array(count), backing = bytes(value, offset, count * 4);
    Object.defineProperty(result, 'backing', { value: backing });
    for (let index = 0; index < count; index++) Object.defineProperty(result, index, {
      enumerable: true, get: () => readPointer(backing, index * 4), set: item => writePointer(backing, index * 4, item),
    });
    // An interior pointer array remains an interior view, not a freeable root.
    if (backing.byteOffset === checked(value).raw.byteOffset) bindView(result, checked(value).raw);
    cache.set(key, result);
    return result;
  }
  function globalRecord(handle) {
    const record = object(handle) ? handles.get(handle) : null;
    if (!record || record.freed) { lastError = 6; return null; }
    return record;
  }
  const hostServices = {
    allocateNativePetConstruction(size) { return allocate(size, 'heap')?.raw ?? null; },
    freeNativePetConstruction(value) {
      if (nil(value)) return;
      const record = base(value);
      if (record.kind !== 'heap') fail('heap allocation for free');
      release(record);
    },
    globalAlloc(flags, size) {
      uint(flags); uint(size);
      if (flags & ~0x2172) fail('supported GlobalAlloc flags');
      const record = allocate(size, 'global');
      if (!record) { lastError = 8; return null; }
      if (flags & 0x40) record.raw.fill(0);
      record.movable = Boolean(flags & 2);
      record.handle = record.movable ? Object.freeze({}) : record.raw;
      handles.set(record.handle, record);
      return record.handle;
    },
    globalReAlloc(handle, size, flags) {
      uint(size); uint(flags);
      const prior = globalRecord(handle);
      if (!prior) return null;
      if (!prior.movable || (flags & ~0x42)) fail('movable GlobalReAlloc with GMEM_MOVEABLE/ZEROINIT only');
      if (size === prior.raw.length) return handle;
      if (prior.locks !== 0) { lastError = 8; return null; }
      const next = allocate(size, 'global');
      if (!next) { lastError = 8; return null; }
      if (flags & 0x40) next.raw.fill(0);
      next.raw.set(prior.raw.subarray(0, Math.min(size, prior.raw.length)));
      next.movable = true; next.handle = handle;
      release(prior); handles.set(handle, next); lastError = 0;
      return handle;
    },
    globalSize(handle) {
      const record = globalRecord(handle);
      return record ? record.raw.length : 0;
    },
    globalLock(handle) {
      const record = globalRecord(handle);
      if (!record) return null;
      if (record.movable && record.raw.length === 0) { lastError = 157; return null; }
      if (record.movable) record.locks++;
      return record.raw;
    },
    globalUnlock(handle) {
      const record = globalRecord(handle);
      if (!record) return false;
      if (!record.movable) return true;
      if (record.locks === 0) { lastError = 158; return false; }
      record.locks--;
      if (record.locks !== 0) return true;
      lastError = 0; return false;
    },
    globalFree(handle) {
      if (nil(handle)) return null;
      const record = globalRecord(handle);
      if (!record) return handle;
      record.locks = 0; release(record); return null;
    },
    getLastError() { return lastError; },
    resolveRawMemoryPointer(value) { return resolvePointer(value); },
  };
  function diagnostics() {
    let heapAllocations = 0, globalAllocations = 0, globalLocks = 0, allocatedBytes = 0;
    for (const record of live) {
      if (record.kind === 'heap') heapAllocations++; else globalAllocations++;
      globalLocks += record.locks; allocatedBytes += record.raw.length;
    }
    return { heapAllocations, globalAllocations, globalLocks, allocatedBytes };
  }
  memory = { hostServices, owner, bytes, createByteAccess, bindView, registerStaticStorage, pointerWords, readPointer, writePointer, token, resolvePointer, diagnostics,
    registerStackStorage, releaseStackStorage,
    stackDiagnostics: () => ({ frames: stackFrames.size, bytes: [...stackFrames].reduce((sum, frame) => sum + frame.raw.length, 0) }) };
  viewBases.set(memory, { base, checked, createByteAccess, resolvePointer }); pointerResolvers.set(memory, resolvePointer);
  return memory;
}
