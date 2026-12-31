// The browser's ordinary automatic storage provider. Other hosts may supply
// frame bytes with different allocation, contents or lifetime requirements.
export const allocateNativeAutomaticBytes = size => new Uint8Array(size);

// Ballz and Stack48d4d0 expose their DWORDs as ordinary Array cells. All
// arrays can use the same accessor pair for a given byte offset.
const wordDescriptors = [], wordAccess = Symbol("native DWORD access");
const pointerWordDescriptors = [], pointerWordAccess = Symbol("native pointer word access");
function wordDescriptor(index) {
  let descriptor = wordDescriptors[index];
  if (descriptor === undefined) {
    const offset = index * 4;
    descriptor = wordDescriptors[index] = {
      enumerable: true,
      get() { return this[wordAccess].read(offset); },
      set(value) { this[wordAccess].write(offset, value); },
    };
  }
  return descriptor;
}
function pointerWordDescriptor(index) {
  let descriptor = pointerWordDescriptors[index];
  if (descriptor === undefined) {
    const byteOffset = index * 4;
    descriptor = pointerWordDescriptors[index] = {
      enumerable: true,
      get() { return this[pointerWordAccess].get(byteOffset); },
      set(item) { this[pointerWordAccess].set(byteOffset, item); },
    };
  }
  return descriptor;
}
class PointerWordAccess {
  constructor(owner, shift, backing, resolve, read, write) {
    this.owner = owner;
    this.shift = shift;
    this.backing = backing;
    this.resolve = resolve;
    this.read = read;
    this.write = write;
  }
  get(byteOffset) {
    const owner = this.owner, backing = this.backing;
    return owner !== null && !owner.freed && byteOffset + 4 <= typedLength.call(backing)
      ? (0, this.resolve)(baseDataView(owner).getUint32(this.shift + byteOffset, true))
      : (0, this.read)(backing, byteOffset);
  }
  set(byteOffset, item) {
    (0, this.write)(this.backing, byteOffset, item);
  }
}
export function createNativeWordArray(heap, length, read, write) {
  return installNativeWordArray(heap, new Array(length), read, write);
}
// A private, already bound Array may receive its element accessors when it
// is first exposed. A replacement bindView may inspect or retain the Array.
export function nativeRuntimeWordBinder(heap, bindView) {
  return viewBases.get(heap)?.bindView === bindView;
}
export function installNativeWordArray(_heap, words, read, write) {
  const length = words.length;
  const access = typeof read === "object" && read !== null ? read : { read, write };
  Object.defineProperty(words, wordAccess, { value: access });
  for (let i = 0; i < length; i++) {
    Object.defineProperty(words, i, wordDescriptor(i));
  }
  return words;
}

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
const buffers = new WeakMap(), registeredFallback = new WeakMap();
// The registration of a value (its allocation record) is a private field on
// the value, as BufferAllocations does for buffers below. As WeakMap entries,
// the thousands of registrations per update were ephemerons that each
// mark-compact traced to a fixpoint (pauses of 0.24 to 1.8 s in a 700-update
// browser run). A value that cannot take the field keeps a WeakMap entry.
class RegisteredTarget { constructor(value) { return value; } }
// Set once a value is registered in registeredFallback; until then a lookup
// there finds nothing, so it is skipped.
let registeredFallbackUsed = false;
// A registered value also has a slot for the DataView nativeByteDataView
// keeps for it and one for its attachments (nativeRuntimeAttachments),
// declared with the record so every registered value takes the same fields.
class Registered extends RegisteredTarget {
  #record; #data; #attached;
  // Byte displacement of an aligned, fixed-size Uint8Array inside its allocation.
  // Other registered objects can change backing and must resolve it on access.
  #wordShift;
  constructor(value, record, shift) { super(value); this.#record = record; this.#wordShift = shift; }
  static alignedShift(view) { return #wordShift in view ? view.#wordShift : undefined; }
  static data(value) { return typeof value === 'object' && value !== null && #data in value ? value.#data : undefined; }
  static setData(value, data) { if (!(#data in value)) return false; value.#data = data; return true; }
  static attachments(value) { return (typeof value === 'object' ? value !== null : typeof value === 'function') && #attached in value ? value.#attached ??= Object.create(null) : null; }
  static get(value) { return (typeof value === 'object' ? value !== null : typeof value === 'function') && #record in value ? value.#record : registeredFallbackUsed ? registeredFallback.get(value) : undefined; }
  static has(value) { return Registered.get(value) !== undefined; }
  static set(value, record, shift) {
    if (#record in value) value.#record = record;
    else if (registeredFallbackUsed && registeredFallback.has(value)) registeredFallback.set(value, record);
    else try { new Registered(value, record, shift); } catch { registeredFallbackUsed = true; registeredFallback.set(value, record); }
  }
}
const registered = Registered;
// The allocations registered over an ArrayBuffer are kept in a private field
// on the buffer, which every automatic frame's fresh buffer would otherwise
// add to the WeakMap. Buffers that are not extensible keep a WeakMap entry.
class BufferTarget { constructor(buffer) { return buffer; } }
let buffersFallbackUsed = false;
class BufferAllocations extends BufferTarget {
  #records;
  constructor(buffer, records) { super(buffer); this.#records = records; }
  static get(buffer) { return #records in buffer ? buffer.#records : buffersFallbackUsed ? buffers.get(buffer) : undefined; }
  static set(buffer, records) {
    if (#records in buffer) buffer.#records = records;
    else if (Object.isExtensible(buffer)) new BufferAllocations(buffer, records);
    else { buffersFallbackUsed = true; buffers.set(buffer, records); }
  }
}
function checkBufferOverlap(known, raw) {
  const length = typedBytes.call(raw);
  if (!length) return;
  const start = typedOffset.call(raw), end = start + length;
  const check = prior => {
    if (prior.freed) return;
    const offset = typedOffset.call(prior.raw), size = typedBytes.call(prior.raw);
    if (size && offset < end && start < offset + size) fail('nonoverlapping live storage');
  };
  if (Array.isArray(known)) { for (const prior of known) check(prior); }
  else check(known);
}
// Most allocations own their buffer outright. An array is needed only when two
// ranges share the buffer. A retired fixed range completely covered by a new
// registration can never win a fresh alias lookup again. Already registered
// views and tokens keep their original lifetimes.
function rememberBufferAllocation(buffer, known, record) {
  if (!known) { BufferAllocations.set(buffer, record); return; }
  const raw = record.raw, start = typedOffset.call(raw), end = start + typedBytes.call(raw);
  const covered = prior => {
    if (!prior.freed || !record.fixed) return false;
    const offset = typedOffset.call(prior.raw);
    return start <= offset && offset + typedBytes.call(prior.raw) <= end;
  };
  if (!Array.isArray(known)) {
    BufferAllocations.set(buffer, covered(known) ? record : [known, record]);
    return;
  }
  let kept = 0;
  for (const prior of known) if (!covered(prior)) known[kept++] = prior;
  known.length = kept;
  if (kept) known.push(record);
  else BufferAllocations.set(buffer, record);
}
// A view over a buffer that can neither resize nor grow keeps its length.
const resizableBuffer = Object.getOwnPropertyDescriptor(ArrayBuffer.prototype, 'resizable')?.get;
const growableBuffer = typeof SharedArrayBuffer === 'function'
  ? Object.getOwnPropertyDescriptor(SharedArrayBuffer.prototype, 'growable')?.get : undefined;
function fixedBuffer(buffer) {
  if (buffer instanceof ArrayBuffer) return !resizableBuffer?.call(buffer);
  return typeof SharedArrayBuffer === 'function' && buffer instanceof SharedArrayBuffer && !growableBuffer?.call(buffer);
}
const fail = detail => { throw new Error(`Native runtime memory requires ${detail}.`); };
// buffer, byteOffset, byteLength and length of typed arrays read through the
// intrinsic %TypedArray%.prototype getters, which the property spelling reaches
// for every typed array whose own properties do not shadow them. Registered
// byte views carry private fields, so they have many hidden classes and these
// shared functions' property lookups miss their inline caches (about 30 ns per
// getter in the browser); the getters themselves check only the receiver's
// type. A DataView still reads its own properties.
const TYPED_ARRAY = Object.getPrototypeOf(Uint8Array.prototype), typedGetter = name => Object.getOwnPropertyDescriptor(TYPED_ARRAY, name).get;
const typedBuffer = typedGetter('buffer'), typedOffset = typedGetter('byteOffset'), typedBytes = typedGetter('byteLength'), typedLength = typedGetter('length');
const viewBuffer = view => view instanceof DataView ? view.buffer : typedBuffer.call(view);
const viewOffset = view => view instanceof DataView ? view.byteOffset : typedOffset.call(view);
const viewBytes = view => view instanceof DataView ? view.byteLength : typedBytes.call(view);
const object = value => value !== null && (typeof value === 'object' || typeof value === 'function');
const nil = value => value === null || value === 0;
const uint = value => {
  if (!Number.isInteger(value) || value < 0 || value > 0xffffffff) fail('unsigned DWORD');
  return value;
};
// Views that keep their owner in private state instead of the registry, such
// as record projections. Binding repeats bindView's base-allocation checks.
const viewBases = new WeakMap();
export class NativeRuntimeView {
  #owner = null; #attached;
  static attachments(value) { return typeof value === 'object' && value !== null && #attached in value ? value.#attached ??= Object.create(null) : null; }
  // Returns false for memory objects not created by createNativeRuntimeMemory.
  static attach(view, memory, allocation) {
    const internal = viewBases.get(memory);
    if (!internal) return false;
    view.#owner = internal.base(allocation); return true;
  }
  // Attaches view directly via #owner when memory's bindView is unmodified,
  // avoiding Registered private-field hidden-class transitions on record views.
  static attachIfDirect(view, memory, allocation) {
    const internal = viewBases.get(memory);
    if (!internal || memory.bindView !== internal.bindView) return false;
    const record = internal.base(allocation), prior = registered.get(view) ?? view.#owner;
    if (prior && prior !== record) fail('unchanging view owner');
    view.#owner = record;
    return true;
  }
  static owner(value) { return #owner in value ? value.#owner : null; }
  // Shared projection state for a live base allocation when the heap's byte
  // access is unmodified: its checked access, a DataView over it, the heap's
  // own pointer operations and bindView, and attach(), which binds a view
  // with bindView's checks. Other memories and interior views get null.
  static base(memory, allocation) {
    const internal = viewBases.get(memory);
    if (!internal || memory.createByteAccess !== internal.createByteAccess) return null;
    const record = internal.checked(allocation);
    if (allocation !== record.raw) return null;
    return record.view ??= {
      access: pureAccess(record, false), life: lifeOf(record), backing: record.raw, data: baseDataView(record), fixed: record.fixed,
      readPointer: internal.readPointer, writePointer: internal.writePointer, resolvePointer: internal.resolveKnownUint32, bindView: internal.bindView,
      writeSlot(offset, pointer) { return internal.writeBaseSlot(record, offset, pointer); },
      attach(view) { if (record.freed) fail('allocation that has not been freed'); view.#owner = record; },
    };
  }
}
function locate(value) {
  if (!object(value)) return null;
  const direct = registered.get(value) ?? NativeRuntimeView.owner(value);
  if (direct) return direct;
  return locateIndirect(value);
}
function containsView(raw, view) {
  return viewOffset(view) >= typedOffset.call(raw) &&
    viewOffset(view) + viewBytes(view) <= typedOffset.call(raw) + typedBytes.call(raw);
}
// locate(value) for an object that is neither registered nor a bound view.
function locateIndirect(value) {
  if (ArrayBuffer.isView(value)) {
    const candidates = BufferAllocations.get(viewBuffer(value));
    if (candidates) {
      if (!Array.isArray(candidates)) {
        if (containsView(candidates.raw, value)) return candidates;
      } else for (let i = candidates.length - 1; i >= 0; i--) {
        const record = candidates[i];
        if (containsView(record.raw, value)) return record;
      }
    }
  }
  if (value.backing && value.backing !== value) return locate(value.backing);
  return null;
}
export function nativeRuntimeMemoryFor(value) { return locate(value)?.memory ?? null; }
// Presentation snapshots also include byte arrays outside the game heap.
// An absent owner is normal for these. Keep a replaced lookup observable.
export function nativeRuntimeOptionalOwner(memory, value) {
  const owner = memory.owner;
  if (viewBases.get(memory)?.owner !== owner) return owner.call(memory, value);
  const record = locate(value);
  return record?.memory === memory && !record.freed ? record.raw : null;
}
// Inspect a stored pointer without running an unresolved-pointer callback.
// A caller that cannot batch the operation can still read the slot normally.
export function nativeRuntimeKnownPointer(memory, word) {
  const internal = viewBases.get(memory);
  if (internal?.direct()) return internal.referenceOf(tokenKey(word));
}
// The token memory.token(value) returns without issuing one: the held token of
// value's offset in its live allocation, while the heap's pointer methods are
// its own; undefined otherwise (no owner, freed, not yet tokenized, replaced
// methods). Reads only what pointerToken reads before it would issue a token.
export function nativeRuntimeHeldToken(value) {
  if (!object(value)) return undefined;
  const record = registered.get(value) ?? NativeRuntimeView.owner(value) ?? locateIndirect(value);
  if (!record || record.freed || !record.internal.direct() || record.memory.token !== record.internal.token) return undefined;
  const source = ArrayBuffer.isView(value) ? value : value.backing, offset = ArrayBuffer.isView(source) ? viewOffset(source) - typedOffset.call(record.raw) : 0;
  return offset === 0 ? record.token0 : record.pointerTokens?.get(offset);
}
// A key that is the same object for two values exactly when they are one pointer for their heap: the same offset
// of the same live allocation, as memory.token(a) === memory.token(b) says. It is made without issuing a token:
// asking for a token numbers a value that native code has not stored yet, and so renumbers every pointer issued
// after it. For port code that only compares or collects pointers (the refresh checkpoint). A value without a
// live allocation is its own key.
const pointerKeys = new WeakMap();
export function nativeRuntimePointerKey(value) {
  if (!object(value)) return value;
  const record = registered.get(value) ?? NativeRuntimeView.owner(value) ?? locateIndirect(value);
  if (!record || record.freed) return value;
  const source = ArrayBuffer.isView(value) ? value : value.backing, offset = ArrayBuffer.isView(source) ? viewOffset(source) - typedOffset.call(record.raw) : 0;
  let keys = pointerKeys.get(record); if (!keys) pointerKeys.set(record, keys = new Map());
  let key = keys.get(offset); if (!key) keys.set(offset, key = Object.freeze({ offset }));
  return key;
}
// Per-value caches that live exactly as long as value: a null-prototype
// object, the same one on every call, for a value registered with a heap (an
// allocation, a byte view, a bound view) or a record projection; null for
// other values, for which callers keep a WeakMap. A cache that is a WeakMap
// entry keyed by value is an ephemeron: each mark-compact marks its value graph
// in the serial ephemeron fixpoint of its final pause, while these are marked
// with value. Callers look here first, then in their WeakMap, so an entry made
// before value was registered is still found.
export function nativeRuntimeAttachments(value) { return NativeRuntimeView.attachments(value) ?? Registered.attachments(value); }
// True when memory's byte and pointer-array methods are its own, so indexing
// pointerWords(value) may use pointerWordCount and readPointer/writePointer
// directly instead of building the accessor array.
export function nativeRuntimePointerWordsAreDirect(memory) {
  const internal = viewBases.get(memory);
  return internal !== undefined && memory.bytes === internal.bytes && memory.pointerWords === internal.pointerWords
    && memory.readPointer === internal.readPointer && memory.writePointer === internal.writePointer;
}
// A private snapshot may use a list if neither the allocation nor its
// pointer accesses are observable through custom platform services.
export function canBorrowNativeSnapshot(memory, world) {
  const internal = viewBases.get(memory);
  return internal?.privateHeap === true && nativeRuntimePointerWordsAreDirect(memory) &&
    world.allocateNativePetConstruction === internal.allocate && world.freeNativePetConstruction === internal.release;
}
// The caller captures heap.pointerWords before evaluating its storage argument,
// just as for heap.pointerWords(storage)[index]. Borrowed views, custom readers,
// and out-of-range indices retain the original array access and its failures.
function pointerWordRecord(memory, pointerWords, storage, index) {
  const record = registered.get(storage);
  return record && record.memory === memory && pointerWords === record.internal.pointerWords &&
      storage === record.raw && !record.freed && typedOffset.call(storage) % 4 === 0 &&
      Number.isInteger(index) && index >= 0 && index <= 0x3fffffff &&
      index < Math.floor(typedLength.call(storage) / 4) ? record : null;
}
export function readNativeRuntimePointerWord(memory, pointerWords, storage, index, fallback) {
  const record = pointerWordRecord(memory, pointerWords, storage, index);
  if (record) {
    // The live base, alignment and range checks above already establish
    // the same slot as word(). Resolve its current contents on every read.
    return record.internal.resolveKnownUint32(baseDataView(record).getUint32(index * 4, true));
  }
  const words = Reflect.apply(pointerWords, memory, [storage]);
  return fallback ? fallback(words ?? storage, index) : words[index];
}
// Use the exact setter that pointerWords installs, including its temporary
// reference accounting. The caller handles arrays and custom pointerWords.
export function tryWriteNativeRuntimePointerWord(memory, pointerWords, storage, index, value) {
  const record = pointerWordRecord(memory, pointerWords, storage, index);
  if (!record) return false;
  record.internal.writeBaseSlot(record, index * 4, value);
  return true;
}
// A fixed pointer field in a byte allocation or one of its slices. The
// displacement stays constant while the allocation is live and attached.
// Keep the original receiver and offset for a replaced reader or rebound slice.
export function nativeRuntimePointerGetter(memory, storage, offset) {
  const record = ArrayBuffer.isView(storage) && storage instanceof Uint8Array && locate(storage);
  if (!record || record.memory !== memory || !record.fixed || record.freed ||
      !Number.isInteger(offset) || offset < 0 || (offset & 3) || (typedOffset.call(storage) & 3) ||
      offset + 4 > typedLength.call(storage) || typedBuffer.call(storage) !== typedBuffer.call(record.raw) ||
      !containsView(record.raw, storage)) return () => memory.readPointer(storage, offset);
  const at = typedOffset.call(storage) - typedOffset.call(record.raw) + offset;
  const { internal } = record;
  return () => {
    const read = memory.readPointer;
    if (read === internal.readPointer && !record.freed && typedLength.call(storage) &&
        (storage === record.raw || (registered.get(storage) ?? record) === record))
      return internal.resolveKnownUint32(baseDataView(record).getUint32(at, true));
    return Reflect.apply(read, memory, [storage, offset]);
  };
}
// Pointer slots of a live, DWORD-aligned base allocation of a heap whose byte
// and pointer methods are its own: count is pointerWordCount(storage), and
// read(offset) and write(offset, value) use the same pointer operations as the heap.
// Null otherwise, including freed storage, so callers keep their checked path
// and its failures. Reacquire slots after any callback that can replace the heap operations.
export function nativeRuntimePointerSlots(storage) {
  const record = registered.get(storage);
  if (record === undefined || storage !== record.raw || record.freed) return null;
  // A previously checked nonempty fixed vector can only retain its offset or detach.
  if (!record.nonemptySlots && typedOffset.call(storage) % 4) return null;
  const memory = record.memory, internal = record.internal;
  if (memory.bytes !== internal.bytes || memory.pointerWords !== internal.pointerWords || memory.readPointer !== internal.readPointer || memory.writePointer !== internal.writePointer) return null;
  if (record.slots) return record.nonemptySlots && !typedLength.call(storage) ? null : record.slots;
  return record.slots = createPointerSlots(record);
}

// Scene traversal asks for the same vector many times. Only the first lookup
// needs storage for a closure over the allocation and its pointer resolver.
function createPointerSlots(record) {
  const { memory, internal, raw } = record;
  const read = offset => internal.resolveKnownUint32(baseDataView(record).getUint32(offset, true));
  const write = (offset, pointer) => internal.writeBaseSlot(record, offset, pointer);
  if (!record.fixed) {
    // A length-tracking view can grow or temporarily fall outside its buffer.
    return { memory, get count() { return Math.floor(typedLength.call(raw) / 4); }, read, write, _v: 0, version() { return this._v; } };
  }
  const count = Math.floor(typedLength.call(raw) / 4);
  // Retain both operations so a batch can detect replaced slot access.
  if (count) { record.nonemptySlots = read; record.fixedWrite = write; }
  return { memory, count, read, write, _v: 0, version() { return this._v; } };
}
const pointerDataPrototype = DataView.prototype;
const readUint32 = pointerDataPrototype.getUint32, writeUint32 = pointerDataPrototype.setUint32;
const dataGetter = name => Object.getOwnPropertyDescriptor(pointerDataPrototype, name).get;
const dataBuffer = dataGetter('buffer'), dataOffset = dataGetter('byteOffset'), dataLength = dataGetter('byteLength');
const fillBytes = Uint8Array.prototype.fill;
const ownValue = (object, key) => Object.getOwnPropertyDescriptor(object, key)?.value;

// Slot zero has been written normally. Its cached view and slot descriptor
// now describe the writes that follow. No user code may run during the batch.
function directPointerVector(storage, count, checked) {
  const record = registered.get(storage);
  if (!record || record.freed || record.kind !== 'heap' || record.raw !== storage || record.temporarySlots ||
      !Number.isInteger(count) || count < 2 || count * 4 > typedLength.call(storage)) return false;
  const {memory, internal, slots, dataView} = record;
  const slotCount = slots && ownValue(slots, 'count');
  if (!Number.isInteger(slotCount) || slotCount < count || !dataView || ownValue(slots, 'memory') !== memory) return false;
  // A pair of vectors must use the same heap. No callbacks run between
  // the checks, so the heap and prototype methods need only one lookup.
  if (checked) {
    if (checked.memory !== memory) return false;
  } else if (
      ownValue(memory, 'writePointer') !== internal.writePointer || ownValue(memory, 'readPointer') !== internal.readPointer ||
      ownValue(memory, 'bytes') !== internal.bytes || ownValue(memory, 'pointerWords') !== internal.pointerWords ||
      ownValue(pointerDataPrototype, 'getUint32') !== readUint32 ||
      ownValue(pointerDataPrototype, 'setUint32') !== writeUint32) return false;
  if (Object.getPrototypeOf(dataView) !== pointerDataPrototype || Object.hasOwn(dataView, 'getUint32') ||
      Object.hasOwn(dataView, 'setUint32')) return false;
  const buffer = typedBuffer.call(storage), offset = typedOffset.call(storage);
  if (Object.getPrototypeOf(buffer) !== ArrayBuffer.prototype || offset % 4 || dataBuffer.call(dataView) !== buffer ||
      dataOffset.call(dataView) !== offset || dataLength.call(dataView) < count * 4) return false;
  if (resizableBuffer) {
    try { if (resizableBuffer.call(buffer)) return false; } catch { return false; }
  }
  return record;
}
// The first store may have called a replacement writer. Only the original
// fixed slot writer permits later stores to go straight to the bytes.
function directPointerDestination(storage, count, checked) {
  const record = directPointerVector(storage, count, checked);
  return record && record.nonemptySlots && ownValue(record.slots, 'write') === record.fixedWrite ? record : null;
}
export function tryClearNativePointerTail(storage, count) {
  const record = directPointerDestination(storage, count);
  if (!record) return false;
  fillBytes.call(storage, 0, 4, count * 4);
  if (record.slots !== undefined) record.slots._v++;
  return true;
}
// Borrowed scene actors have stable base tokens. Validate every remaining
// word before writing any of them. An unknown, dead or temporary pointer
// requires the normal loop, including its side effects and partial writes.
export function tryCopyNativeActorTail(destination, source, count, vector, isBaseActor) {
  const from = directPointerVector(source, count), to = from && directPointerDestination(destination, count, from);
  if (!to || from === to ||
      !from.nonemptySlots || ownValue(from.slots, 'read') !== from.nonemptySlots) return false;
  const control = registered.get(vector) ?? NativeRuntimeView.owner(vector);
  if (control === to || control === from) return false;
  for (let i = 1; i < count; i++) {
    const token = from.dataView.getUint32(i * 4, true);
    if (token === 0) continue;
    const actor = from.internal.referenceOf(tokenKey(token)), record = registered.get(actor);
    if (!record || record.freed || record.memory !== from.memory || record.token0 !== token ||
        !isBaseActor(record.raw, actor)) return false;
  }
  for (let i = 1; i < count; i++)
    to.dataView.setUint32(i * 4, from.dataView.getUint32(i * 4, true), true);
  if (to.slots !== undefined) to.slots._v++;
  return true;
}
// A flat scan can copy borrowed actor tokens into its private scratch
// vector after its first ordinary append. The caller discards this copier
// after any callback. The filter and scene must be outside the destination.
export function nativeActorCollector(destination, source, count, scene, filter, directActor) {
  const from = directPointerVector(source, count), to = from && directPointerDestination(destination, count, from);
  if (!to || from === to || !from.nonemptySlots || ownValue(from.slots, 'read') !== from.nonemptySlots) return null;
  const list = NativeRuntimeView.owner(scene), rule = NativeRuntimeView.owner(filter);
  if (list === to || rule === to || list?.memory !== from.memory || rule?.memory !== from.memory) return null;
  return (i, j, child) => {
    // Screening may replace the slot reader and restore the actor's own
    // fields before the direct-actor check runs.
    if (ownValue(from.slots, 'read') !== from.nonemptySlots) return false;
    const token = from.dataView.getUint32(i * 4, true), record = registered.get(child);
    if (!record || record.freed || record === to || record.memory !== from.memory ||
        record.token0 !== token || !directActor(record.raw, child)) return false;
    to.dataView.setUint32(j * 4, token, true);
    if (to.slots !== undefined) to.slots._v++;
    return true;
  };
}
// A fixed-length byte view has one equivalent DataView. Callers still obtain
// the bytes through their checked access first, so freed storage still fails.
// A registered view keeps it in its data slot; other views in a WeakMap.
const byteDataViews = new WeakMap();
export function nativeByteDataView(bytes) {
  let data = Registered.data(bytes) ?? byteDataViews.get(bytes);
  if (!data) {
    data = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    if (!Registered.setData(bytes, data)) byteDataViews.set(bytes, data);
  }
  return data;
}
// One DataView per allocation over its whole base storage.
function baseDataView(record) {
  const raw = record.raw;
  if (record.fixed) return record.dataView ??= new DataView(raw.buffer, raw.byteOffset, raw.byteLength);
  const offset = typedOffset.call(raw), length = typedBytes.call(raw);
  if (record.viewLength !== length || record.viewOffset !== offset) {
    record.dataView = new DataView(typedBuffer.call(raw), offset, length);
    record.viewLength = length;
    record.viewOffset = offset;
  }
  return record.dataView;
}
// Short scalar reads from a base allocation can reuse its DataView. Slices,
// changed byte accessors and invalid ranges still use the exact byte request.
export function nativeRuntimeInt32(value, offset) {
  const record = locate(value);
  if (!record) return undefined;
  const memory = record.memory, read = memory.bytes;
  if (value === record.raw && record.fixed && !record.freed && read === record.internal.bytes &&
      Number.isInteger(offset) && offset >= 0 && offset + 4 <= typedBytes.call(value)) {
    return baseDataView(record).getInt32(offset, true);
  }
  const bytes = Reflect.apply(read, memory, [value, offset, 4]);
  return new DataView(bytes.buffer, bytes.byteOffset, 4).getInt32(0, true);
}
// A registered byte view keeps its owner, and a typed array its bounds, so for
// such a view inside its owner bytes(view) only repeats the freed check and
// returns the view itself.
const ownedByteView = (value, record) => registered.get(value) === record && value instanceof Uint8Array && typedBuffer.call(value) === typedBuffer.call(record.raw)
  && typedOffset.call(value) >= typedOffset.call(record.raw) && typedOffset.call(value) + typedBytes.call(value) <= typedOffset.call(record.raw) + typedBytes.call(record.raw);
// nativeByteDataView(memory.bytes(value)) for the owning heap, or null when no
// heap owns value. A base allocation with the heap's own bytes() skips the
// repeated lookup but keeps the freed-allocation failure.
export function nativeRuntimeByteDataView(value) {
  const record = locate(value);
  if (!record) return null;
  const memory = record.memory;
  if (memory.bytes === record.internal.bytes) {
    if (value === record.raw) {
      if (record.freed) fail('allocation that has not been freed');
      return baseDataView(record);
    }
    if (ownedByteView(value, record)) {
      if (record.freed) fail('allocation that has not been freed');
      return nativeByteDataView(value);
    }
    // A record projection: bytes(value) would return its in-range backing.
    if (!ArrayBuffer.isView(value) && NativeRuntimeView.owner(value) === record) {
      if (record.freed) fail('allocation that has not been freed');
      // The same steps as bytes(value), which reads value.backing once.
      const raw = record.raw;
      let source = value.backing;
      if (!ArrayBuffer.isView(source)) source = raw;
      if (viewBuffer(source) !== typedBuffer.call(raw) || viewOffset(source) < typedOffset.call(raw) || viewOffset(source) + viewBytes(source) > typedOffset.call(raw) + typedBytes.call(raw)) fail('view within owned allocation');
      if (source instanceof Uint8Array) return nativeByteDataView(source);
      const result = new Uint8Array(viewBuffer(source), viewOffset(source), viewBytes(source));
      registered.set(result, record);
      return nativeByteDataView(result);
    }
  }
  return nativeByteDataView(memory.bytes(value));
}
// Draw fast paths: what bytes(value) and the record projections over value's
// owner read, resolved once. Null when no heap owns value, it is freed, its
// view leaves its owner, or the heap's byte, pointer or view methods have been
// replaced; callers then keep their checked path. access() repeats the freed
// check with the same failure and returns the owner's bytes; data is the
// owner's DataView; offset and length are value's byte range in the owner (the
// view bytes(value) returns). resolvePointer is the heap's own token lookup and
// direct() is true while readPointer, writePointer and bytes are still the
// heap's own, so a pointer read may use resolvePointer after its alignment and
// range checks. When backed, bytes(value) read value's backing property, held,
// and a later bytes(value) would read it again.
export function nativeRuntimeSpan(value) {
  const record = locate(value);
  if (!record || record.freed) return null;
  const memory = record.memory, internal = record.internal;
  if (memory.bytes !== internal.bytes || memory.createByteAccess !== internal.createByteAccess || memory.readPointer !== internal.readPointer
    || memory.writePointer !== internal.writePointer || memory.bindView !== internal.bindView) return null;
  const raw = record.raw;
  let source = value, held, backed = false, offset, length;
  if (value !== raw && !ArrayBuffer.isView(value)) {
    backed = true; held = source = value.backing;
    if (!ArrayBuffer.isView(source)) source = raw;
  }
  if (source === raw) {
    length = typedBytes.call(raw);
    if (record.fixed) {
      if (!backed) {
        const cached = record.baseSpan;
        if (cached !== undefined && cached.length === length) return cached;
        return record.baseSpan = { memory, access: pureAccess(record, false), life: lifeOf(record), data: baseDataView(record), bytes: raw, offset: 0, length,
          resolvePointer: internal.resolvePointer, direct: internal.direct, backed: false, held: undefined };
      }
      if (held === undefined) {
        const cached = record.backedSpan;
        if (cached !== undefined && cached.length === length) return cached;
        return record.backedSpan = { memory, access: pureAccess(record, false), life: lifeOf(record), data: baseDataView(record), bytes: raw, offset: 0, length,
          resolvePointer: internal.resolvePointer, direct: internal.direct, backed: true, held: undefined };
      }
    }
    offset = 0;
  } else {
    const rawBuf = typedBuffer.call(raw), rawOff = typedOffset.call(raw), rawBytes = typedBytes.call(raw);
    const srcOff = viewOffset(source), srcBytes = viewBytes(source);
    if (viewBuffer(source) !== rawBuf || srcOff < rawOff || srcOff + srcBytes > rawOff + rawBytes) return null;
    offset = srcOff - rawOff; length = srcBytes;
  }
  return { memory, access: pureAccess(record, false), life: lifeOf(record), data: baseDataView(record), bytes: raw, offset, length,
    resolvePointer: internal.resolvePointer, direct: internal.direct, backed, held };
}
// { freed }, kept equal to the allocation's freed flag. While it is false the
// pure access below would only return its bytes, so callers that discard the
// bytes may skip the call; when it is true they call access(), which fails.
const lifeOf = record => record.life ??= { freed: record.freed };
const pureBaseByteAccesses=new WeakSet();
export function nativeRuntimeByteAccessIsPure(access){return pureBaseByteAccesses.has(access);}
// A registered base has immutable ownership and bounds. Record projections
// may retain that check without repeating pointer lookup on each scalar read.
// One access per allocation; it joins the pure set once handed out publicly.
function pureAccess(record, published) {
  const access = record.access ??= () => {
    if (record.freed) fail('allocation that has not been freed');
    return record.raw;
  };
  if (published && !record.accessPublished) { record.accessPublished = true; pureBaseByteAccesses.add(access); }
  return access;
}

// Released pointer tokens, never removed. A token from 0x80000000 up to the
// next synthetic token is one bit; any other value is a Set entry. Membership
// is that of one Set of every released token, which grew by a heap number per
// release (about 230 per update) for the whole session.
// references and temporaries are keyed by tokenKey(token), one to one over
// DWORDs: tokens from 0x80000000 up as small non-negative integers, other
// values (native addresses) as negative ones. Both stay small integers, where
// a token itself, from 0x80000000 up, is a boxed number that every lookup
// hashed and compared through its box.
const tokenKey = value => value >= 0x80000000 ? value - 0x80000000 : -1 - value;
// A table from an int32 key to a value that is never undefined, with open
// addressing: adding and removing an entry allocates nothing once the table
// has grown. It stands in for a Map where entries come and go at a high rate
// on a table that lives long: the engine makes a Map a new hash table whenever
// removals leave it under a quarter full or removed entries fill it, and it
// puts that table in the old generation once the Map's table is there. The
// tokens of temporaries (several hundred an update) each left such dead tables
// for the next full collection: about a fifth of what a ten-pet update sent
// to the old generation. values() is in no particular order.
export function nativeIntKeyTable() {
  let keys = new Int32Array(8), values = new Array(8).fill(undefined), mask = 7, shift = 29, size = 0;
  const home = key => Math.imul(key, 0x9e3779b1) >>> shift;
  function grow() {
    const oldKeys = keys, oldValues = values, capacity = (mask + 1) * 2;
    keys = new Int32Array(capacity); values = new Array(capacity).fill(undefined); mask = capacity - 1; shift--;
    for (let i = 0; i < oldValues.length; i++) {
      const value = oldValues[i]; if (value === undefined) continue;
      let at = home(oldKeys[i]); while (values[at] !== undefined) at = (at + 1) & mask;
      keys[at] = oldKeys[i]; values[at] = value;
    }
  }
  return {
    get(key) {
      for (let at = home(key); ; at = (at + 1) & mask) {
        const value = values[at];
        if (value === undefined || keys[at] === key) return value;
      }
    },
    has(key) { return this.get(key) !== undefined; },
    set(key, value) {
      let at = home(key);
      for (; values[at] !== undefined; at = (at + 1) & mask) if (keys[at] === key) { values[at] = value; return; }
      if ((size + 1) * 2 > mask + 1) { grow(); at = home(key); while (values[at] !== undefined) at = (at + 1) & mask; }
      keys[at] = key; values[at] = value; size++;
    },
    delete(key) {
      let at = home(key);
      for (; ; at = (at + 1) & mask) { if (values[at] === undefined) return false; if (keys[at] === key) break; }
      // Close the gap: move back each later entry of the run whose own place is not after the gap.
      for (let next = (at + 1) & mask; values[next] !== undefined; next = (next + 1) & mask) {
        const own = home(keys[next]);
        if (at <= next ? at < own && own <= next : at < own || own <= next) continue;
        keys[at] = keys[next]; values[at] = values[next]; at = next;
      }
      values[at] = undefined; size--; return true;
    },
    get size() { return size; },
    values() { return values.filter(value => value !== undefined); },
  };
}
// Most new tokens belong to short-lived links. Keep recent entries in
// direct slots until they are released or another token needs the slot.
function referenceTable() {
  const stable = nativeIntKeyTable(), keys = new Int32Array(64), values = new Array(64).fill(undefined);
  return {
    get(key) {
      const i = key & 63;
      return keys[i] === key && values[i] !== undefined ? values[i] : stable.get(key);
    },
    has(key) { return this.get(key) !== undefined; },
    // pointerToken inserts only unoccupied keys, including after a rewind.
    insert(key, value) {
      const i = key & 63;
      if (values[i] !== undefined) stable.set(keys[i], values[i]);
      keys[i] = key;
      values[i] = value;
    },
    delete(key) {
      const i = key & 63;
      if (keys[i] === key && values[i] !== undefined) values[i] = undefined;
      else stable.delete(key);
    },
  };
}
// A link head repeatedly takes and releases its two neighbours. Keep
// those holds inline and promote larger holders to the ordinary slot table.
// Zero cannot be a temporary pointer and marks an unused slot.
class TemporarySlots {
  first = -1; second = -1;
  a = 0; b = 0; table;
  get size() { return this.table ? this.table.size : Number(!!this.a) + Number(!!this.b); }
  values() { return this.table ? this.table.values() : [this.a, this.b].filter(Boolean); }
  replace(slot, token) {
    if (!this.table) {
      if (slot === this.first) { const old = this.a; this.a = token; return old; }
      if (slot === this.second) { const old = this.b; this.b = token; return old; }
      if (!token) return;
      if (!this.a) { this.first = slot; this.a = token; return; }
      if (!this.b) { this.second = slot; this.b = token; return; }
      this.table = nativeIntKeyTable();
      this.table.set(this.first, this.a);
      this.table.set(this.second, this.b);
    }
    const old = this.table.get(slot);
    if (token) this.table.set(slot, token);
    else if (old !== undefined) this.table.delete(slot);
    return old;
  }
}
// first: the heap's first synthetic token (createNativeRuntimeMemory's firstToken).
function releasedTokenSet(next, first) {
  let bits = new Uint8Array(0);
  const others = new Set();
  return {
    has(value) {
      const i = value - first;
      if (i >= 0 && i < bits.length * 8 && (bits[i >>> 3] & (1 << (i & 7))) !== 0) return true;
      return others.size !== 0 && others.has(value);
    },
    // scratchTokens hands a released number back to the counter.
    delete(value) {
      const i = value - first;
      if (i >= 0 && i < bits.length * 8) bits[i >>> 3] &= ~(1 << (i & 7));
      if (others.size !== 0) others.delete(value);
    },
    add(value) {
      const i = value - first;
      if (!(i >= 0 && value < next())) { others.add(value); return; }
      if (i >= bits.length * 8) { const grown = new Uint8Array(Math.max(4096, (i >>> 3) + 1, bits.length * 2)); grown.set(bits); bits = grown; }
      bits[i >>> 3] |= 1 << (i & 7);
    },
  };
}
// A value's pointer token is a private field on it, for the first heap that
// tokenizes it: as WeakMap entries, tokens were half of all new WeakMap
// entries (about 300 per update), each an ephemeron at mark-compact. A value
// tokenized by another heap, or one that cannot take the field, keeps a
// WeakMap entry in that heap. Tokens are numbers, so get() is undefined
// exactly when the value has none.
class TokenTarget { constructor(value) { return value; } }
class PointerTokens extends TokenTarget {
  #heap; #token;
  constructor(value, heap, token) { super(value); this.#heap = heap; this.#token = token; }
  static get(value, heap) { return (typeof value === 'object' ? value !== null : typeof value === 'function') && #heap in value && value.#heap === heap ? value.#token : undefined; }
  static set(value, heap, token) {
    if (#heap in value) { if (value.#heap !== heap) return false; value.#token = token; return true; }
    try { new PointerTokens(value, heap, token); return true; } catch { return false; }
  }
  static delete(value, heap) { if (PointerTokens.get(value, heap) !== undefined) { value.#heap = null; value.#token = undefined; } }
}
function pointerTokenStore() {
  const heap = {}, fallback = new WeakMap();
  let fallbackUsed = false;
  const get = value => PointerTokens.get(value, heap) ?? (fallbackUsed ? fallback.get(value) : undefined);
  return {
    get, has: value => get(value) !== undefined,
    set(value, token) { if (!PointerTokens.set(value, heap, token)) { fallbackUsed = true; fallback.set(value, token); } },
    delete(value) { PointerTokens.delete(value, heap); if (fallbackUsed) fallback.delete(value); },
  };
}
// lastError is the thread's shared Win32 last-error slot (browser platforms
// write the same one). GlobalReAlloc success keeps it; GlobalUnlock to zero
// clears it (measured on Windows 11 kernel32).
// Port additions for the pose drawing replica (browser-ballz-pose-replica.js), which copies allocations of the
// game's heap with their pointer words: firstToken numbers this heap's own references away from the copied ones,
// and unresolvedPointer(word) answers for a word this heap holds no reference for. The game's heap passes neither.
export function createNativeRuntimeMemory({ allocateBytes, lastError = { value: 0 }, firstToken = 0x80000000, unresolvedPointer, drawGuard } = {}) {
  if (typeof allocateBytes !== 'function') fail('allocateBytes storage provider');
  // Diagnostics totals, kept as allocations register and release instead of
  // summed over a Set of live records (each Set entry gave a record an
  // identity hash). An allocation's length is fixed: its buffer is neither
  // resizable or growable (such a buffer keeps its record in variable) nor
  // transferred. Locks are counted for every live allocation.
  const totals = { heap: 0, global: 0, locks: 0, bytes: 0, frames: 0, frameBytes: 0 }, variable = new Set();
  const handles = new WeakMap(), references = referenceTable(), tokens = pointerTokenStore(), releasedTokens = releasedTokenSet(() => nextToken, firstToken);
  // pointerWords arrays per value: an attachment of the value under this
  // heap's key when it has attachments, else a WeakMap entry.
  const arrays = new WeakMap(), pointerDataViews = new WeakMap(), POINTER_WORDS = Symbol('pointer words');
  // Unallocated reference-link nodes model automatic C++ temporaries. Their
  // tokens are held only while a tracked heap slot stores them, so a retired
  // temporary (and the sprite at its +c) does not stay reachable forever.
  const temporaries = nativeIntKeyTable();
  // A direct-mapped cache in front of references (about 30,000 token lookups
  // an update): slot key & REFERENCE_SLOTS - 1 holds a key and its value only
  // while references holds that same entry; every delete clears its slot. A
  // lookup that misses reads references, as before. Keys are int32.
  const REFERENCE_SLOTS = 0x4000, referenceKeys = new Int32Array(REFERENCE_SLOTS), referenceValues = new Array(REFERENCE_SLOTS).fill(undefined);
  function referenceOf(key) {
    const slot = key & (REFERENCE_SLOTS - 1), cached = referenceValues[slot];
    if (cached !== undefined && referenceKeys[slot] === key) return cached;
    const known = references.get(key);
    if (known !== undefined) { referenceKeys[slot] = key; referenceValues[slot] = known; }
    return known;
  }
  function dropReference(key) {
    references.delete(key);
    const slot = key & (REFERENCE_SLOTS - 1);
    if (referenceKeys[slot] === key) referenceValues[slot] = undefined;
  }
  // The heap issues synthetic tokens in increasing order.
  // scratchTokens rewinds only past empty slots and clears their release bits.
  // Only an explicit address can occupy or reserve a number ahead of the counter.
  let nextToken = firstToken, highestAddress = 0, memory, internal;
  const STACK_ARENA_BYTES = 262144, STACK_ARENA_MAX_FRAME = 32768;
  let stackArenaBuffer = null, stackArenaBytes = null, stackArenaTop = 0, stackArenaAllocations = null;
  const stackArenaLive = [];
  function initStackArena() {
    stackArenaBuffer = new ArrayBuffer(STACK_ARENA_BYTES);
    stackArenaBytes = new Uint8Array(stackArenaBuffer);
    stackArenaTop = 0;
    const sentinel = { raw: stackArenaBytes, kind: 'stack', fixed: true, freed: true, memory, locks: 0, pointerTokens: null, token0: undefined, internal,
      view: undefined, slots: undefined, nonemptySlots: false, dataView: undefined, life: undefined, access: undefined, accessPublished: undefined, temporarySlots: undefined, handle: undefined, movable: undefined, baseSpan: undefined, backedSpan: undefined };
    stackArenaAllocations = [sentinel];
    BufferAllocations.set(stackArenaBuffer, stackArenaAllocations);
  }
  function borrowStackBytes(size) {
    uint(size);
    if (size === 0 || size > STACK_ARENA_MAX_FRAME) return new Uint8Array(size);
    if (stackArenaBuffer === null) initStackArena();
    let start = (stackArenaTop + 7) & ~7;
    let end = start + size;
    if (end > STACK_ARENA_BYTES) {
      if (stackArenaLive.length > 0) return new Uint8Array(size);
      initStackArena();
      start = 0;
      end = size;
    }
    fillBytes.call(stackArenaBytes, 0, start, end);
    stackArenaTop = (end + 7) & ~7;
    return new Uint8Array(stackArenaBuffer, start, size);
  }
  function checked(value) {
    const record = locate(value);
    if (!record || record.memory !== memory) fail('owned allocation');
    if (record.freed) fail('allocation that has not been freed');
    return record;
  }
  function base(value) {
    const record = checked(value);
    if (ArrayBuffer.isView(value) && viewOffset(value) !== typedOffset.call(record.raw)) fail('base allocation pointer');
    if (value?.backing && value.backing.byteOffset !== record.raw.byteOffset) fail('base allocation pointer');
    return record;
  }
  function register(raw, kind) {
    if (drawGuard && kind !== 'stack') drawGuard.storage();
    if (!(raw instanceof Uint8Array)) fail('actual byte storage');
    if (registered.has(raw)) fail('distinct allocation identity, without overlapping live storage');
    const buffer = typedBuffer.call(raw), onStackArena = kind === 'stack' && stackArenaBuffer !== null && buffer === stackArenaBuffer;
    const known = onStackArena ? stackArenaAllocations : BufferAllocations.get(buffer);
    if (known) checkBufferOverlap(known, raw);
    // internal is this heap's viewBases entry, so lookups need not repeat it.
    // Every record declares the slots later code fills, so all share one hidden class.
    const fixed = onStackArena ? true : fixedBuffer(buffer);
    const record = { raw, kind, fixed, freed: false, memory, locks: 0, pointerTokens: null, token0: undefined, internal,
      view: undefined, slots: undefined, nonemptySlots: false, dataView: undefined, life: undefined, access: undefined, accessPublished: undefined, temporarySlots: undefined, handle: undefined, movable: undefined, baseSpan: undefined, backedSpan: undefined };
    registered.set(raw, record, fixed && !(typedOffset.call(raw) & 3) ? 0 : undefined);
    if (onStackArena) {
      stackArenaAllocations.push(record);
      stackArenaLive.push(record);
    } else {
      rememberBufferAllocation(buffer, known, record);
    }
    if (kind !== 'static') {
      if (!fixed) variable.add(record);
      else if (kind === 'stack') { totals.frames++; totals.frameBytes += typedBytes.call(raw); }
      else { if (kind === 'heap') totals.heap++; else totals.global++; totals.bytes += typedBytes.call(raw); }
    }
    return record;
  }
  function allocate(size, kind) {
    uint(size);
    const raw = allocateBytes(size);
    if (raw && typeof raw.then === 'function') fail('synchronous allocateBytes');
    if (nil(raw)) return null;
    if (!(raw instanceof Uint8Array) || typedBytes.call(raw) !== size) fail('exact allocated byte storage');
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
    if (drawGuard && record.kind !== 'stack') drawGuard.storage();
    // Only live heap, global and stack allocations are released.
    totals.locks -= record.locks;
    if (variable.size === 0 || !variable.delete(record)) {
      if (record.kind === 'stack') { totals.frames--; totals.frameBytes -= typedBytes.call(record.raw); }
      else { if (record.kind === 'heap') totals.heap--; else totals.global--; totals.bytes -= typedBytes.call(record.raw); }
    }
    record.freed = true; if (record.life) record.life.freed = true;
    if (record.slots !== undefined) record.slots._v++;
    if (record.pointerTokens) for (const value of record.pointerTokens.values()) releaseToken(value);
    if (record.token0 !== undefined) releaseToken(record.token0);
    if (record.handle) {
      const value = tokens.get(record.handle);
      if (value !== undefined) releaseToken(value);
    }
    if (record.temporarySlots) {
      const held = record.temporarySlots;
      record.temporarySlots = null;
      for (const value of held.values()) dropTemporary(value);
    }
    if (record.kind === 'stack' && stackArenaBuffer !== null && typedBuffer.call(record.raw) === stackArenaBuffer) {
      const last = stackArenaAllocations.length - 1;
      if (stackArenaAllocations[last] === record) stackArenaAllocations.pop();
      else {
        const at = stackArenaAllocations.indexOf(record);
        if (at > 0) stackArenaAllocations.splice(at, 1);
      }
      let endAligned = (typedOffset.call(record.raw) + typedBytes.call(record.raw) + 7) & ~7;
      if (endAligned === stackArenaTop) {
        let rewind = typedOffset.call(record.raw);
        while (stackArenaLive.length > 0 && stackArenaLive[stackArenaLive.length - 1].freed) {
          const topRaw = stackArenaLive[stackArenaLive.length - 1].raw;
          const topEnd = (typedOffset.call(topRaw) + typedBytes.call(topRaw) + 7) & ~7;
          if (topEnd === endAligned) {
            rewind = typedOffset.call(topRaw);
            endAligned = rewind;
            stackArenaLive.pop();
          } else if (topEnd > endAligned) {
            stackArenaLive.pop();
          } else {
            break;
          }
        }
        stackArenaTop = rewind;
      } else {
        while (stackArenaLive.length > 0 && stackArenaLive[stackArenaLive.length - 1].freed) stackArenaLive.pop();
      }
    }
  }
  function releaseToken(value) {
    dropReference(tokenKey(value));
    releasedTokens.add(value);
  }
  function dropTemporary(value) {
    const state = temporaries.get(tokenKey(value));
    if (!state || --state.holds > 0 || state.pinned) return;
    temporaries.delete(tokenKey(value)); tokens.delete(references.get(tokenKey(value))); dropReference(tokenKey(value));
  }
  function owner(value) { return checked(value).raw; }
  function bindView(view, allocation) {
    if (!object(view)) fail('object view');
    const record = base(allocation), prior = registered.get(view) ?? NativeRuntimeView.owner(view);
    if (prior && prior !== record) fail('unchanging view owner');
    registered.set(view, record);
    return view;
  }
  // A fixed byte view stays within the same allocation after validation, even
  // on detachment (both views then have zero offset and length). The lifetime
  // marker identifies the allocation without keeping the heap alive.
  const checkedWholeViews = new WeakMap();
  function bytes(value, offset = 0, length) { return checkedBytes(checked(value), value, offset, length); }
  // bytes(value, offset, length) once checked(value) has returned record.
  function checkedBytes(record, value, offset, length) {
    // The registered base already establishes its buffer and exact bounds.
    // Retain checked() on every access so a freed base never becomes usable.
    if (value === record.raw && offset === 0 && length === undefined) return record.raw;
    let source = ArrayBuffer.isView(value) ? value : value?.backing;
    if (!ArrayBuffer.isView(source)) source = record.raw;
    const raw = record.raw;
    const whole = offset === 0 && length === undefined && source instanceof Uint8Array;
    if (whole && (source === raw || (record.life && checkedWholeViews.get(source) === record.life))) return source;
    if (viewBuffer(source) !== typedBuffer.call(raw) || viewOffset(source) < typedOffset.call(raw) || viewOffset(source) + viewBytes(source) > typedOffset.call(raw) + typedBytes.call(raw)) fail('view within owned allocation');
    if (whole) {
      if (record.fixed) checkedWholeViews.set(source, lifeOf(record));
      return source;
    }
    uint(offset); length ??= viewBytes(source) - offset; uint(length);
    if (offset + length > viewBytes(source)) fail('in-bounds byte view');
    if (offset === 0 && length === viewBytes(source) && source instanceof Uint8Array) return source;
    const buffer = viewBuffer(source), start = viewOffset(source) + offset;
    const result = new Uint8Array(buffer, start, length);
    registered.set(result, record, record.fixed && !(source instanceof DataView) && !(start & 3) ? start - typedOffset.call(raw) : undefined);
    return result;
  }
  // Interior/custom views keep the full live backing validation.
  function createByteAccess(value) {
    const record = checked(value);
    if (value === record.raw) return pureAccess(record, true);
    if (ownedByteView(value, record)) return () => {
      if (record.freed) fail('allocation that has not been freed');
      return value;
    };
    // A projection whose own owner is this record keeps it: bindView never
    // rebinds a view and a projection's private owner is set once. Each call
    // repeats bytes(value): the freed check, one read of value.backing, its
    // bounds, and a fresh registered byte view when the backing is not one.
    // A Uint8Array backing that passed the bounds test keeps passing it while
    // it is the backing: over a buffer that can neither resize nor grow its
    // buffer, offset and length never change (a detached buffer zeroes both
    // views alike), so only the freed check and the backing read repeat.
    let validated = record.raw;
    const fixed = record.fixed;
    if (!ArrayBuffer.isView(value) && (registered.get(value) ?? NativeRuntimeView.owner(value)) === record) return () => {
      if (record.freed) fail('allocation that has not been freed');
      const raw = record.raw;
      let source = value.backing;
      if (source === validated) return source;
      // Without a view backing, bytes(value) is the registered Uint8Array
      // raw itself, which lies within its own bounds.
      if (!ArrayBuffer.isView(source)) return raw;
      if (viewBuffer(source) !== typedBuffer.call(raw) || viewOffset(source) < typedOffset.call(raw) || viewOffset(source) + viewBytes(source) > typedOffset.call(raw) + typedBytes.call(raw)) fail('view within owned allocation');
      if (source instanceof Uint8Array) { if (fixed) validated = source; return source; }
      const result = new Uint8Array(viewBuffer(source), viewOffset(source), viewBytes(source));
      registered.set(result, record);
      return result;
    };
    return () => bytes(value);
  }
  // Port addition (the refresh checkpoint, browser-world-checkpoint.js): run() is port bookkeeping that executes
  // native code on scratch storage (Host::Save in place, at a moment the original never saves). The tokens it
  // issues name its own scratch allocations and automatic frame. When none of the numbers issued inside names
  // anything that still lives when it returns (every one was released with its storage, or was a temporary let
  // go), they go back to the counter: the pointers native code stores afterwards are numbered as if run() had
  // not happened, so pointer numbering does not depend on when a checkpoint runs. Otherwise (run() numbered
  // something that lives on) nothing is handed back.
  function scratchTokens(run) {
    const start = nextToken;
    try { return run(); } finally {
      let scratch = true;
      for (let value = start; value < nextToken && scratch; value++) scratch = !references.has(tokenKey(value));
      if (scratch) { for (let value = start; value < nextToken; value++) releasedTokens.delete(value); nextToken = start; }
    }
  }
  function token(value) { return pointerToken(value, true); }
  function pointerToken(value, pin) {
    if (nil(value)) return 0;
    if (typeof value === 'number') return uint(value);
    if (!object(value)) fail('explicit pointer reference');
    // locate(value) starts with these two lookups, which have no side
    // effects, and checked(value) would locate the same record again.
    const direct = registered.get(value) ?? NativeRuntimeView.owner(value), allocation = direct ?? locateIndirect(value);
    let pointerOffset;
    if (allocation) {
      if (allocation.memory !== memory) fail('owned allocation');
      if (allocation.freed) fail('allocation that has not been freed');
      if (value === allocation.raw && allocation.token0 !== undefined) return allocation.token0;
      const source = ArrayBuffer.isView(value) ? value : value.backing;
      // A base byte view already starts at offset zero within its allocation,
      // even when the allocator placed it partway through a larger buffer.
      pointerOffset = source !== allocation.raw && ArrayBuffer.isView(source) ? viewOffset(source) - typedOffset.call(allocation.raw) : 0;
      // Token maps hold numbers, so get() is undefined exactly when has() is
      // false. The token of offset 0 is the record's token0, not a map entry.
      const held = pointerOffset === 0 ? allocation.token0 : allocation.pointerTokens?.get(pointerOffset);
      if (held !== undefined) return held;
    }
    const known = tokens.get(value);
    if (known !== undefined) {
      const temporary = pin && temporaries.get(tokenKey(known));
      if (temporary) temporary.pinned = true;
      return known;
    }
    let result;
    if (Number.isInteger(value.address)) {
      result = uint(value.address);
      if (result === 0) fail('nonzero native reference address');
      if (releasedTokens.has(result) || (references.has(tokenKey(result)) && references.get(tokenKey(result)).address !== result)) fail('native address without an opaque token collision');
      if (result > highestAddress) highestAddress = result;
    } else {
      while (nextToken <= highestAddress && (references.has(tokenKey(nextToken)) || releasedTokens.has(nextToken))) nextToken++;
      if (nextToken > 0xffffffff) fail('available DWORD pointer token');
      drawGuard?.token(allocation?.kind, allocation?.raw, pointerOffset);
      result = nextToken++;
    }
    tokens.set(value, result);
    if (allocation) { if (pointerOffset === 0) allocation.token0 = result; else (allocation.pointerTokens ??= new Map()).set(pointerOffset, result); }
    if (result > highestAddress || !references.has(tokenKey(result))) references.insert(tokenKey(result), value);
    // Explicit token() callers may compare or store the value outside tracked
    // slots, so only pointers first written through writePointer are released.
    if (!allocation && !Number.isInteger(value.address) && Object.hasOwn(value, 'field4') && Object.hasOwn(value, 'field8') && Object.hasOwn(value, 'fieldc')) {
      temporaries.set(tokenKey(result), { holds: 0, pinned: pin });
    }
    return result;
  }
  function resolveKnownUint32(value) {
    // No reference has key tokenKey(0): a token is never 0.
    if (value === 0) return null;
    // A held reference is never also a released token.
    const known = referenceOf(tokenKey(value));
    if (known !== undefined) return known;
    if (releasedTokens.has(value)) fail('pointer to an allocation that has not been freed');
    if (unresolvedPointer !== undefined) return unresolvedPointer(value);
    if (value >= firstToken && value < nextToken) fail('pointer to a temporary reference that is still held');
    return value;
  }
  function resolvePointer(value) { return resolveKnownUint32(uint(value)); }
  // word(value, offset) returns a DataView holding the slot at offset +
  // wordShift: the allocation's own DataView, shifted by the view's start,
  // when the checked bytes lie in the storage of the allocation they locate to.
  // wordRecord keeps the verified owner for writes through a base or an aligned registered slice.
  let wordShift = 0, wordRecord, wordOwner;
  function word(value, offset) {
    uint(offset);
    const owner = checked(value), base = value === owner.raw;
    wordOwner = owner;
    if (ArrayBuffer.isView(value)) {
      // The offset is fixed, but a transferred buffer can still detach. Check its current length.
      const shift = Registered.alignedShift(value);
      if (shift !== undefined) {
        if (offset & 3) fail('DWORD-aligned pointer access');
        if (offset + 4 > typedLength.call(value)) fail('in-bounds pointer access');
        wordShift = shift; wordRecord = owner;
        return baseDataView(owner);
      }
    }
    const raw = base ? value : checkedBytes(owner, value, 0, undefined);
    const rawOffset = typedOffset.call(raw);
    if ((offset & 3) || (rawOffset & 3)) fail('DWORD-aligned pointer access');
    if (offset + 4 > typedLength.call(raw)) fail('in-bounds pointer access');
    wordShift = 0; wordRecord = base ? owner : undefined;
    if (base) return baseDataView(owner);
    const storage = owner.raw, baseOffset = typedOffset.call(storage);
    // checkedBytes already verified this typed view's intrinsic buffer and bounds.
    if (raw === storage || (owner.life && checkedWholeViews.get(raw) === owner.life) || (raw === value && !(value instanceof DataView)) ||
        (typedBuffer.call(storage) === typedBuffer.call(raw) && rawOffset >= baseOffset && rawOffset + typedBytes.call(raw) <= baseOffset + typedBytes.call(storage))) {
      wordShift = rawOffset - baseOffset;
      return baseDataView(owner);
    }
    let data = pointerDataViews.get(raw);
    if (!data) {
      data = new DataView(raw.buffer, raw.byteOffset, raw.byteLength);
      pointerDataViews.set(raw, data);
    }
    return data;
  }
  function readPointer(value, offset) { const data = word(value, offset); return resolveKnownUint32(data.getUint32(offset + wordShift, true)); }
  function writePointer(value, offset, pointer) {
    const destination = word(value, offset), owner = wordRecord, targetRecord = wordOwner, at = offset + wordShift, next = pointer === null || pointer === 0 ? 0 : pointerToken(pointer, false), previous = destination.getUint32(at, true);
    destination.setUint32(at, next, true);
    if (targetRecord.slots !== undefined) targetRecord.slots._v++;
    if (previous !== next && (targetRecord.temporarySlots !== undefined || (next !== 0 && temporaries.size !== 0))) trackPointer(owner, at, value, offset, previous, next);
  }
  // The record already knows its base. Check again after the pointer-set
  // hook, including the current length in case the buffer was transferred.
  function writeBaseSlot(owner, offset, pointer) {
    const raw = owner.raw;
    if (owner.freed || !owner.fixed || !Number.isInteger(offset) || offset < 0 || offset > 0xffffffff ||
        (offset & 3) || (typedOffset.call(raw) & 3) || offset + 4 > typedLength.call(raw)) return writePointer(raw, offset, pointer);
    const destination = baseDataView(owner), next = pointer === null || pointer === 0 ? 0 : pointerToken(pointer, false), previous = destination.getUint32(offset, true);
    destination.setUint32(offset, next, true);
    if (owner.slots !== undefined) owner.slots._v++;
    if (previous !== next && (owner.temporarySlots !== undefined || (next !== 0 && temporaries.size !== 0))) trackPointer(owner, offset, raw, offset, previous, next);
  }
  function trackPointer(owner, at, value, offset, previous, next) {
    const record = owner ?? locate(value), state = temporaries.get(tokenKey(next));
    if (!state && !record.temporarySlots) return;
    // Slots changed by raw byte copies are not tracked; their holds only stay higher.
    // For a fixed base or its aligned byte view, word() already computed
    // the allocation-relative slot. Token creation can run a getter that
    // frees the holder. In that case keep the lifetime check in bytes().
    const slot = owner && owner.fixed && !owner.freed ? at : typedOffset.call(bytes(value)) - typedOffset.call(record.raw) + offset;
    const tracked = (record.temporarySlots ??= new TemporarySlots()).replace(slot, state ? next : 0);
    if (tracked && tracked === previous) dropTemporary(previous);
    if (state) state.holds++;
  }
  function pointerWords(value, offset = 0, count) {
    const raw = bytes(value);
    uint(offset); count ??= Math.floor((typedLength.call(raw) - offset) / 4); uint(count);
    if (offset % 4 || typedOffset.call(raw) % 4) fail('DWORD-aligned pointer array');
    if (offset + count * 4 > typedLength.call(raw)) fail('in-bounds pointer array');
    const slot = nativeRuntimeAttachments(value);
    let offsets = slot?.[POINTER_WORDS] ?? arrays.get(value);
    if (!offsets) { offsets = new Map(); if (slot) slot[POINTER_WORDS] = offsets; else arrays.set(value, offsets); }
    let cache = offsets.get(offset);
    if (!cache) { cache = new Map(); offsets.set(offset, cache); }
    if (cache.has(count)) return cache.get(count);
    const result = new Array(count), backing = bytes(value, offset, count * 4);
    Object.defineProperty(result, 'backing', { value: backing });
    // Fixed aligned slots (including the four Cartesian pose frames) share
    // an owner and offset. Reload the token on every read, even after a hit.
    const shift = Registered.alignedShift(backing);
    const owner = shift === undefined ? null : registered.get(backing);
    Object.defineProperty(result, pointerWordAccess, {
      value: new PointerWordAccess(owner, shift ?? 0, backing, resolveKnownUint32, readPointer, writePointer),
    });
    for (let index = 0; index < count; index++) {
      Object.defineProperty(result, index, pointerWordDescriptor(index));
    }
    // An interior pointer array remains an interior view, not a freeable root.
    const baseOwner = checked(value).raw;
    if (typedOffset.call(backing) === typedOffset.call(baseOwner)) bindView(result, baseOwner);
    cache.set(count, result);
    return result;
  }
  // The length of pointerWords(value), with its checks. pointerWords(value)[i]
  // reads readPointer(value, i * 4) and assigning it writes writePointer.
  function pointerWordCount(value) {
    const raw = bytes(value), count = Math.floor(typedLength.call(raw) / 4);
    if (typedOffset.call(raw) % 4) fail('DWORD-aligned pointer array');
    return count;
  }
  function globalRecord(handle) {
    const record = object(handle) ? handles.get(handle) : null;
    if (!record || record.freed) { lastError.value = 6; return null; }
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
      if (!record) { lastError.value = 8; return null; }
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
      if (prior.locks !== 0) { lastError.value = 8; return null; }
      const next = allocate(size, 'global');
      if (!next) { lastError.value = 8; return null; }
      if (flags & 0x40) next.raw.fill(0);
      next.raw.set(prior.raw.subarray(0, Math.min(size, prior.raw.length)));
      next.movable = true; next.handle = handle;
      release(prior); handles.set(handle, next);
      return handle;
    },
    globalSize(handle) {
      const record = globalRecord(handle);
      return record ? record.raw.length : 0;
    },
    // GlobalHandle: the handle of the global block whose locked base is given.
    globalHandle(pointer) {
      const record = nil(pointer) ? null : locate(pointer);
      if (!record || record.memory !== memory || record.freed || record.kind !== 'global' || record.raw !== pointer) { lastError.value = 6; return null; }
      return record.handle;
    },
    globalLock(handle) {
      const record = globalRecord(handle);
      if (!record) return null;
      if (record.movable && record.raw.length === 0) { lastError.value = 157; return null; }
      if (record.movable) { record.locks++; totals.locks++; }
      return record.raw;
    },
    globalUnlock(handle) {
      const record = globalRecord(handle);
      if (!record) return false;
      if (!record.movable) return true;
      if (record.locks === 0) { lastError.value = 158; return false; }
      record.locks--; totals.locks--;
      if (record.locks !== 0) return true;
      lastError.value = 0; return false;
    },
    globalFree(handle) {
      if (nil(handle)) return null;
      const record = globalRecord(handle);
      if (!record) return handle;
      totals.locks -= record.locks;
      record.locks = 0; release(record); return null;
    },
    getLastError() { return lastError.value; },
    resolveRawMemoryPointer(value) { return resolvePointer(value); },
  };
  function diagnostics() {
    let heapAllocations = totals.heap, globalAllocations = totals.global, globalLocks = totals.locks, allocatedBytes = totals.bytes;
    for (const record of variable) {
      if (record.kind === 'stack') continue;
      if (record.kind === 'heap') heapAllocations++; else globalAllocations++;
      allocatedBytes += record.raw.length;
    }
    return { heapAllocations, globalAllocations, globalLocks, allocatedBytes };
  }
  function peekMovableBlock(handle, requireUnlocked = false) {
    const record = handles.get(handle);
    return record?.movable && !record.freed && (!requireUnlocked || !record.locks) ? record.raw : null;
  }
  function heldPointerTokens(raw, start, stride) {
    const record = registered.get(raw);
    if (!record || record.freed || record.memory !== memory) return [];
    const tokens = [];
    for (const [offset, token] of record.pointerTokens ?? []) {
      if (offset >= start && (offset - start) % stride === 0) tokens.push(token);
    }
    return tokens;
  }

  // A speculative draw can only replay raw bytes on live storage without
  // temporary pointer holds. Base allocation identities are never rebound.
  function createDrawStorageGuard() {
    const bases = [], loose = [];
    return {
      add(raw, unowned) {
        // Layouts retain slices and their lengths across draws. A shrinking
        // input could leave the previous pose's tail in the shared slot.
        if (unowned) {
          if (!fixedBuffer(typedBuffer.call(raw))) return false;
          loose.push(raw);
          return true;
        }
        const record = registered.get(raw);
        if (!record || !record.fixed || record.raw !== raw || record.memory !== memory || record.freed) return false;
        bases.push(record);
        return true;
      },
      stable() {
        if (memory.bytes !== bytes || memory.createByteAccess !== createByteAccess ||
            memory.readPointer !== readPointer || memory.writePointer !== writePointer || memory.bindView !== bindView) return false;
        for (const record of bases) if (record.freed || record.temporarySlots?.size) return false;
        for (const raw of loose) if (registered.has(raw)) return false;
        return true;
      },
    };
  }
  memory = { peekMovableBlock, heldPointerTokens, createDrawStorageGuard, hostServices, owner, bytes, createByteAccess, bindView, registerStaticStorage, pointerWords, pointerWordCount, readPointer, writePointer, token, scratchTokens, resolvePointer, diagnostics,
    borrowStackBytes, registerStackStorage, releaseStackStorage,
    stackDiagnostics: () => {
      let frames = totals.frames, bytes = totals.frameBytes;
      for (const record of variable) if (record.kind === 'stack') { frames++; bytes += record.raw.length; }
      return { frames, bytes };
    } };
  const direct = () => memory.readPointer === readPointer && memory.writePointer === writePointer && memory.bytes === bytes;
  internal = { privateHeap: allocateBytes === allocateNativeAutomaticBytes && !drawGuard && !unresolvedPointer,
    allocate: hostServices.allocateNativePetConstruction, release: hostServices.freeNativePetConstruction,
    base, checked, owner, bytes, createByteAccess, readPointer, writePointer, writeBaseSlot, pointerWords, resolvePointer, resolveKnownUint32, referenceOf, bindView, direct, token };
  viewBases.set(memory, internal);
  return memory;
}
