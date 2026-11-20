import { createNativeTextureOwnership } from "./native-texture-ownership.js";
import { nativeRuntimeMemoryFor } from "../shared/native-runtime-memory.js";

// Clothing container429820, typed record constructors4268b0/42d820/42dc10,
// copy42c020/42c320, container copy4296b0, growth42e330/42e680,
// removal429060 and destruction.
// This constructor always passes a null binding to429330. Bound-pet attach /
// detach virtuals are separate runtime operations, not invoked by startup.
//
// The platform allocator returns Uint8Array byte allocations or owned Arrays
// from createNativeLnzClothingArrayStorage for vectors, and actual native texture
// storage for0x144 copies. Arrays carry .backing; byte allocations retain their
// original pointer identity and use private Array views across factory instances.
// Pointer fields remain actual objects/null, never manufactured integer addresses.
// Every vector is exposed by native pointer/count/capacity field aliases.
// Malloc(0) is still called and a nonnull result is still freed.
//
// Injected synchronous callbacks, this=world:
// select(section,string), nextLine(section), loadRow(record,bytes,species,outCell)
// are432fa0,433050 and425a30. loadRow returns the original AL result and writes
// outCell.value only when the original writes its output DWORD. That stack cell
// is shared across both loops and is NOT initialized to an invented category.
// Native-code exceptions unwind completed members; ordinary host errors retain
// their exact prefix and are not reclassified as C++ exceptions.
//
// Standalone virtual+c dispatch retains explicit world overrides:
// loadNativeFlatClothingSection(record,section,library) [426fa0] and
// loadNativeAddedClothingSection(...) [427ef0]. The main loading factory
// composes the recovered typed parsers by default. Both return AL.
export const NATIVE_CLOTHING_VTABLES = Object.freeze({
  base: Object.freeze({ address: 0x5a89cc }),
  flat: Object.freeze({ address: 0x5a89ac }),
  added: Object.freeze({ address: 0x5a898c }),
});
const fail = name => { throw new Error(`Native LnZ clothing construction requires ${name}.`); };
const key = offset => `field${offset.toString(16)}`;
const nil = value => value === null || value === 0;
const signed = value => {
  if (!Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff) fail("signed DWORD");
  return value;
};
const byteView = (value, size) => {
  if (!(value instanceof Uint8Array) || (size !== undefined && value.length !== size)) fail("actual allocation byte backing");
  return new DataView(value.buffer, value.byteOffset, value.byteLength);
};
const layouts = Object.freeze({
  flat: { stride: 0x110, vectors: [[0xd0, "texture"], [0xe0, "part"], [0xec, "part"], [0xf8, "line"], [0x104, "ball"]] },
  added: { stride: 0x128, vectors: [[0xd0, "texture"], [0xf4, "index"], [0x100, "addBall"], [0x114, "ball"]] },
  part: { stride: 0x30, vectors: [[0x24, "paint"]] },
  texture: { stride: 4 }, index: { stride: 4 },
  line: { stride: 0x2c }, ball: { stride: 0x28 }, addBall: { stride: 0x38 }, paint: { stride: 0x90 },
});
const arrayViews = new WeakMap();
const pointerOwners = new WeakMap();
const rootViews = new WeakMap(), rootOwners = new WeakMap();
// Only raw malloc pointers need a view. Explicit record allocations keep their
// existing identity; deleting a raw-backed view always frees its original root.
export function nativeLnzClothingAllocationView(allocation) {
  if (!(allocation instanceof Uint8Array)) return allocation;
  if (!rootViews.has(allocation)) {
    const view = createNativeLnzClothingStorage(allocation);
    rootViews.set(allocation, view); rootOwners.set(view, allocation);
  }
  return rootViews.get(allocation);
}
export function nativeLnzClothingAllocationOwner(allocation) { return rootOwners.get(allocation) ?? allocation; }
export function nativeLnzClothingPointerView(pointer) {
  if (!(pointer instanceof Uint8Array)) return pointer;
  const heap = nativeRuntimeMemoryFor(pointer);
  return heap ? heap.pointerWords(pointer) : recordArrayView(pointer);
}
function recordArrayView(pointer) {
  if (!arrayViews.has(pointer)) {
    const view = createNativeLnzClothingArrayStorage(pointer);
    view.length = Math.floor(pointer.length / 4);
    arrayViews.set(pointer, view); pointerOwners.set(view, pointer);
  }
  return arrayViews.get(pointer);
}
export function nativeLnzClothingPointerOwner(pointer) {
  return nativeRuntimeMemoryFor(pointer)?.owner(pointer) ?? pointerOwners.get(pointer) ?? pointer;
}
function layout(kind) { return layouts[kind] || fail("known native clothing record type"); }
function aliases(target, backing, pointerOffsets, byteRanges = []) {
  const data = byteView(backing);
  const heap = nativeRuntimeMemoryFor(backing);
  const liveData = () => { if (heap) heap.bytes(backing); return data; };
  Object.defineProperty(target, "backing", { value: backing, configurable: true });
  if (heap) {
    heap.bindView(target, heap.owner(backing));
    for (const offset of pointerOffsets) Object.defineProperty(target, key(offset), {
      enumerable: true, configurable: true,
      get: () => heap.readPointer(backing, offset),
      set: value => heap.writePointer(backing, offset, value),
    });
  }
  for (let offset = 0; offset < backing.length; offset += 4) {
    if (pointerOffsets.includes(offset) || byteRanges.some(([a, b]) => offset >= a && offset < b)) continue;
    Object.defineProperty(target, key(offset), { enumerable: true, configurable: true,
      get: () => liveData().getInt32(offset, true), set: value => liveData().setInt32(offset, signed(value), true) });
  }
  for (const [start, end] of byteRanges) {
    const range = backing.subarray(start, end);
    Object.defineProperty(target, key(start), {
      enumerable: true, configurable: true,
      ...(heap ? { get: () => { heap.bytes(backing); return range; } } : { value: range }),
    });
  }
  return target;
}
export function createNativeLnzClothingStorage(backing) {
  byteView(backing, 0x218);
  return aliases({}, backing, [0, 0xc], [[0x18, 0x218]]);
}
export function createNativeLnzClothingArrayStorage(backing) {
  byteView(backing);
  return Object.defineProperty([], "backing", { value: backing });
}
export function createNativeLnzClothingRecordStorage(backing, kind) {
  byteView(backing, layout(kind).stride);
  const clothing = kind === "flat" || kind === "added";
  const pointers = (layout(kind).vectors || []).map(([offset]) => offset);
  if (clothing) pointers.push(0, 0xc8);
  return aliases({}, backing, pointers, clothing ? [[8, 0x48], [0x48, 0xc8]] : []);
}

export function createNativeLnzClothingConstruction(world, { select, nextLine, loadRow } = {}) {
  const textures = createNativeTextureOwnership(world);
  function invoke(fn, name, ...args) {
    if (typeof fn !== "function") fail(name);
    const result = fn.call(world, ...args);
    if (result && typeof result.then === "function") fail(`synchronous ${name}`);
    return result;
  }
  const call = (name, ...args) => invoke(world?.[name], name, ...args);
  function vector(owner, offset, kind) {
    return { owner, offset, kind,
      get pointer() { return owner[key(offset)]; }, set pointer(value) { owner[key(offset)] = value; },
      get count() { return signed(owner[key(offset + 4)]); }, set count(value) { owner[key(offset + 4)] = value; },
      get capacity() { return signed(owner[key(offset + 8)]); }, set capacity(value) { owner[key(offset + 8)] = value; },
    };
  }
  function storage(pointer, kind, count) {
    const stride = layout(kind).stride;
    if (pointer instanceof Uint8Array) {
      pointer = kind === "texture" ? nativeLnzClothingPointerView(pointer) : recordArrayView(pointer);
    }
    if (!Array.isArray(pointer) || !(pointer.backing instanceof Uint8Array) ||
        count < 0 || !Number.isSafeInteger(count) || count * stride > pointer.backing.length) fail(`allocated ${kind} vector backing`);
    const capacity = Math.floor(pointer.backing.length / stride);
    if (pointer.length < capacity) pointer.length = capacity;
    return pointer;
  }
  function item(pointer, kind, index) {
    if (!Number.isInteger(index) || index < 0) fail("nonnegative native vector index");
    pointer = storage(pointer, kind, index + 1);
    if (kind === "texture") return pointer[index];
    const stride = layout(kind).stride;
    const backing = pointer.backing.subarray(index * stride, (index + 1) * stride);
    if (!pointer[index] || pointer[index].backing?.buffer !== backing.buffer || pointer[index].backing.byteOffset !== backing.byteOffset) {
      pointer[index] = createNativeLnzClothingRecordStorage(backing, kind);
    }
    return pointer[index];
  }
  function freePointer(v) {
    if (!nil(v.pointer)) { call("freeNativePetConstruction", v.pointer); v.pointer = null; }
  }
  function initializeVector(v) {
    v.pointer = null; v.count = 0; v.capacity = 0;
    v.pointer = call("allocateNativePetConstruction", 0);
  }
  function destroyElements(pointer, kind, first, count) {
    if (count === 0) return;
    //519180 returns without dereferencing its arguments for trivial elements.
    if (!["texture", "flat", "added", "part"].includes(kind)) return;
    pointer = storage(pointer, kind, first + count);
    for (let index = first; index < first + count; index++) {
      if (kind === "texture") textures.clearSlot(pointer, index);
      else if (kind === "flat" || kind === "added") destroyVirtualRecord(item(pointer, kind, index));
      else if (kind === "part") freePointer(vector(item(pointer, kind, index), 0x24, "paint"));
    }
  }
  function destroyVector(v) {
    const pointer = v.pointer, count = v.count;
    destroyElements(pointer, v.kind, 0, count);
    freePointer(v);
  }
  function initializeRecord(row, kind) {
    const ready = [];
    try {
      if (kind === "flat" || kind === "added") {
        row.field4 = 0; row.field8.fill(0); row.field48.fill(0);
        initializeVector(vector(row, 0xd0, "texture")); ready.push([0xd0, "texture"]);
        row.field0 = NATIVE_CLOTHING_VTABLES.base;
        row.field4 = 0; row.field8.fill(0); row.field48.fill(0);
        row.fieldc8 = null; row.fieldcc = -1;
        if (kind === "flat") row.fielddc = -1;
        else {
          row.fielddc = 0; row.fielde0 = 256; row.fielde4 = 256;
          row.fielde8 = 0; row.fieldec = -1; row.fieldf0 = -1;
        }
      }
      for (const [offset, childKind] of layout(kind).vectors || []) {
        if (offset === 0xd0) continue;
        initializeVector(vector(row, offset, childKind)); ready.push([offset, childKind]);
      }
      if (kind === "flat" || kind === "added") row.field0 = NATIVE_CLOTHING_VTABLES[kind];
      if (kind === "added") {
        row.fieldc8 = null; row.fieldcc = -1;
        row.field10c = -1; row.field110 = -1; row.field120 = -1; row.field124 = -1;
      }
    } catch (error) {
      if (!Number.isInteger(error?.nativeCode)) throw error;
      for (const [offset, childKind] of ready.reverse()) {
        if (offset === 0xd0) row.field0 = NATIVE_CLOTHING_VTABLES.base;
        destroyVector(vector(row, offset, childKind));
      }
      throw error;
    }
    return row;
  }
  function initializeElements(pointer, kind, first, count) {
    if (count === 0) return;
    const stride = layout(kind).stride;
    pointer = storage(pointer, kind, 0);
    // Native memset precedes every element constructor. Retain stores made
    // before an invalid backing boundary and never wrap negative slice offsets.
    const bytes = byteView(pointer.backing), start = Math.imul(first, stride) | 0;
    const size = Math.imul(count, stride) >>> 0;
    let at = 0;
    for (; at + 4 <= size; at += 4) bytes.setInt32(start + at, 0, true);
    for (; at < size; at++) bytes.setUint8(start + at, 0);
    for (let index = first; index < first + count; index++) {
      if (kind === "texture") { pointer[index] = null; continue; }
      const row = item(pointer, kind, index);
      if (kind === "line") row.field28 = -1;
      else if (kind === "index") row.field0 = -1;
      else if (kind === "paint") { row.field50 = 244; row.field54 = 244; row.field68 = -1; }
      else initializeRecord(row, kind);
    }
  }
  function destroyRecord(row, kind) {
    const list = layout(kind).vectors;
    function remaining(index) {
      if (index < 0) return;
      const [offset, childKind] = list[index];
      if (offset === 0xd0) row.field0 = NATIVE_CLOTHING_VTABLES.base;
      try { destroyVector(vector(row, offset, childKind)); }
      catch (error) {
        if (Number.isInteger(error?.nativeCode)) remaining(index - 1);
        throw error;
      }
      remaining(index - 1);
    }
    remaining(list.length - 1);
  }
  function destroyVirtualRecord(row) {
    if (row.field0 === NATIVE_CLOTHING_VTABLES.flat) destroyRecord(row, "flat");
    else if (row.field0 === NATIVE_CLOTHING_VTABLES.added) destroyRecord(row, "added");
    else if (row.field0 === NATIVE_CLOTHING_VTABLES.base) destroyVector(vector(row, 0xd0, "texture"));
    else call("destroyNativeLnzClothingRecord", row, 0);
  }
  function copyBytes(to, from, start, end) {
    const destination = byteView(to.backing), source = byteView(from.backing);
    // Native rep movsd is forward, including overlapping caller-owned views.
    let offset = start;
    for (; offset + 4 <= end; offset += 4) destination.setInt32(offset, source.getInt32(offset, true), true);
    for (; offset < end; offset++) destination.setUint8(offset, source.getUint8(offset));
  }
  function copyElements(to, from, kind, count, containerCopy = false) {
    if (count === 0) return;
    to = storage(to, kind, count); from = storage(from, kind, count);
    for (let index = 0; index < count; index++) {
      if (kind === "texture") textures.copySlot(to, index, from, index);
      else copyRecord(item(to, kind, index), item(from, kind, index), kind, containerCopy);
    }
  }
  function reallocate(v, capacity, exact = false) {
    const previous = v.pointer;
    v.capacity = capacity;
    const allocated = call("allocateNativePetConstruction", Math.imul(capacity, layout(v.kind).stride) >>> 0);
    const initialCount = v.count;
    v.pointer = allocated;
    initializeElements(allocated, v.kind, 0, initialCount);
    const count = v.count, destination = v.pointer;
    if (v.kind === "part") {
      for (let index = 0; index < count; index++) {
        const to = item(destination, "part", index), from = item(previous, "part", index);
        copyBytes(to, from, 0, 0x24);
        const childCount = from.field28;
        resize(vector(to, 0x24, "paint"), childCount);
        const copiedCount = exact ? childCount : to.field28;
        copyElements(to.field24, from.field24, "paint", copiedCount);
      }
    } else copyElements(destination, previous, v.kind, count);
    destroyElements(previous, v.kind, 0, v.count);
    if (!nil(previous)) call("freeNativePetConstruction", previous);
  }
  function reserve(v, requested) {
    const capacity = v.capacity;
    if (requested <= capacity) return;
    reallocate(v, Math.max((capacity * 2) | 0, 1, requested));
  }
  function resize(v, count) {
    signed(count);
    if (count < 0) fail("nonnegative native vector extent");
    reserve(v, count);
    if (count > v.count) initializeElements(v.pointer, v.kind, v.count, count - v.count);
    else if (count < v.count) destroyElements(v.pointer, v.kind, count, v.count - count);
    v.count = count;
  }
  function copyVector(to, from) {
    resize(to, from.count);
    copyElements(to.pointer, from.pointer, to.kind, to.count);
  }
  function copyRecord(to, from, kind, containerCopy = false) {
    if (kind === "flat" || kind === "added") {
      copyBytes(to, from, 4, 0xc8);
      to.fieldc8 = from.fieldc8; to.fieldcc = from.fieldcc;
      copyVector(vector(to, 0xd0, "texture"), vector(from, 0xd0, "texture"));
      if (kind === "flat") to.fielddc = from.fielddc;
      else copyBytes(to, from, 0xdc, 0xf4);
      for (const [offset, childKind] of layout(kind).vectors.slice(1)) {
        if (offset === 0x114) { to.field10c = from.field10c; to.field110 = from.field110; }
        if (containerCopy && childKind === "ball") {
          //42db89/42bc2a retain source count; their pointer load also precedes
          // count publication. Other inline copy members use output count.
          const destination = vector(to, offset, childKind), source = vector(from, offset, childKind);
          const count = source.count;
          reserve(destination, count);
          if (count > destination.count) initializeElements(destination.pointer, childKind, destination.count, count - destination.count);
          else if (count < destination.count) destroyElements(destination.pointer, childKind, count, destination.count - count);
          const backing = destination.pointer;
          destination.count = count;
          copyElements(backing, source.pointer, childKind, count);
        } else copyVector(vector(to, offset, childKind), vector(from, offset, childKind));
      }
      if (kind === "added") { to.field120 = from.field120; to.field124 = from.field124; }
    } else if (kind === "part") {
      copyBytes(to, from, 0, 0x24);
      //42be80 retains the source count across allocation and publication.
      const count = from.field28;
      resize(vector(to, 0x24, "paint"), count);
      copyElements(to.field24, from.field24, "paint", count);
    } else if (kind === "paint") {
      copyBytes(to, from, 0, 0x45); copyBytes(to, from, 0x48, 0x70);
      copyBytes(to, from, 0x74, 0x78); copyBytes(to, from, 0x70, 0x74);
      copyBytes(to, from, 0x78, 0x8c);
    } else copyBytes(to, from, 0, layout(kind).stride);
    return to;
  }
  //4269d0 base copy plus the inline typed constructors42637e/426439.
  // Unlike assignment, each member allocates exact source-count capacity.
  // A member becomes unwind-owned only after its copy constructor returns.
  function copyConstructRecord(to, from, kind) {
    if (kind !== "flat" && kind !== "added") fail("typed clothing copy constructor");
    const ready = [];
    function member(offset, childKind) {
      const destination = vector(to, offset, childKind), source = vector(from, offset, childKind);
      destination.pointer = null;
      destination.count = source.count;
      const capacity = source.count;
      destination.capacity = capacity;
      const allocation = call("allocateNativePetConstruction", Math.imul(capacity, layout(childKind).stride) >>> 0);
      const initialCount = destination.count;
      destination.pointer = allocation;
      initializeElements(allocation, childKind, 0, initialCount);
      const count = destination.count, input = source.pointer, output = destination.pointer;
      if (childKind === "part") {
        for (let i = 0; i < count; i++) {
          const target = item(output, "part", i), previous = item(input, "part", i);
          copyBytes(target, previous, 0, 0x24);
          const paintCount = signed(previous.field28), paint = vector(target, 0x24, "paint");
          reserve(paint, paintCount);
          const oldCount = paint.count;
          if (paintCount > oldCount) initializeElements(paint.pointer, "paint", oldCount, paintCount - oldCount);
          else if (paintCount < oldCount) destroyElements(paint.pointer, "paint", paintCount, oldCount - paintCount);
          const pointer = paint.pointer;
          paint.count = paintCount;
          copyElements(pointer, previous.field24, "paint", paintCount);
        }
      } else copyElements(output, input, childKind, count);
    }
    try {
      copyBytes(to, from, 4, 0xc8);
      to.fieldc8 = from.fieldc8; to.fieldcc = from.fieldcc;
      member(0xd0, "texture");
      to.field0 = NATIVE_CLOTHING_VTABLES.base;
      ready.push([0xd0, "texture"]);
      if (kind === "flat") to.fielddc = from.fielddc;
      else copyBytes(to, from, 0xdc, 0xf4);
      for (const [offset, childKind] of layout(kind).vectors.slice(1)) {
        if (offset === 0x114) { to.field10c = from.field10c; to.field110 = from.field110; }
        member(offset, childKind);
        ready.push([offset, childKind]);
      }
      if (kind === "added") { to.field120 = from.field120; to.field124 = from.field124; }
      to.field0 = NATIVE_CLOTHING_VTABLES[kind];
      return to;
    } catch (error) {
      if (Number.isInteger(error?.nativeCode)) {
        for (const [offset, childKind] of ready.reverse()) {
          if (offset === 0xd0) to.field0 = NATIVE_CLOTHING_VTABLES.base;
          destroyVector(vector(to, offset, childKind));
        }
      }
      throw error;
    }
  }
  function removeFrom(v, category) {
    for (let index = 0; index < v.count; index++) {
      const row = item(v.pointer, v.kind, index);
      if (row.field4 !== category) continue;
      if (!nil(row.fieldc8)) fail("bound-pet clothing detach4290c6/429216 before record removal");
      destroyVirtualRecord(row);
      v.count = (v.count - 1) | 0;
      //4291b0/42931b are memmove, not copy construction. Preserve all pointer
      // identities in moved rows and leave the now-unused tail bytes untouched.
      for (let next = index; next < v.count; next++) {
        const destination = item(v.pointer, v.kind, next), source = item(v.pointer, v.kind, next + 1);
        destination.backing.set(source.backing);
        destination.field0 = source.field0; destination.fieldc8 = source.fieldc8;
        for (const [offset] of layout(v.kind).vectors) destination[key(offset)] = source[key(offset)];
      }
      break;
    }
  }
  function removeCategory(container, category) {
    signed(category);
    removeFrom(vector(container, 0, "flat"), category);
    removeFrom(vector(container, 0xc, "added"), category);
    return container;
  }
  function append(container, source) {
    removeCategory(container, source.field4);
    const kind = source.field0 === NATIVE_CLOTHING_VTABLES.flat ? "flat" :
      source.field0 === NATIVE_CLOTHING_VTABLES.added ? "added" : null;
    // Original two dynamic_cast calls accept neither type: removal still ran.
    if (kind === null) return;
    const v = vector(container, kind === "flat" ? 0 : 0xc, kind);
    reserve(v, (v.count + 1) | 0);
    const index = v.count;
    v.count = (index + 1) | 0;
    initializeElements(v.pointer, kind, index, 1);
    copyRecord(item(v.pointer, kind, index), source, kind);
  }
  function resetBinding(row) {
    if (world?.resetNativeLnzClothingBinding !== undefined ||
        ![NATIVE_CLOTHING_VTABLES.flat, NATIVE_CLOTHING_VTABLES.added, NATIVE_CLOTHING_VTABLES.base].includes(row.field0)) {
      return call("resetNativeLnzClothingBinding", row);
    }
    //426980/4269a0: virtual+4 only clears binding fields. No detach callback.
    row.fieldc8 = null; row.fieldcc = -1;
    if (row.field0 === NATIVE_CLOTHING_VTABLES.added) {
      row.field10c = -1; row.field110 = -1; row.field120 = -1; row.field124 = -1;
    }
  }
  function copyConstruct(container, source) {
    container = nativeLnzClothingAllocationView(container);
    source = nativeLnzClothingAllocationView(source);
    byteView(container?.backing, 0x218);
    if (!(container.field18 instanceof Uint8Array)) aliases(container, container.backing, [0, 0xc], [[0x18, 0x218]]);
    function copyMember(offset, kind) {
      const to = vector(container, offset, kind), from = vector(source, offset, kind);
      to.pointer = null;
      to.count = from.count;
      // Native reads the source count twice; capacity is exact, not doubled.
      const capacity = from.count;
      to.capacity = capacity;
      const allocation = call("allocateNativePetConstruction", Math.imul(capacity, layout(kind).stride) >>> 0);
      const initializedCount = to.count;
      to.pointer = allocation;
      initializeElements(allocation, kind, 0, initializedCount);
      const count = to.count, previous = from.pointer, destination = to.pointer;
      copyElements(destination, previous, kind, count, true);
    }
    let stage = -1;
    try {
      copyMember(0, "flat"); stage = 0;
      copyMember(0xc, "added"); stage = 1;
      container.field18.fill(0);
      // Each virtual call can mutate the actual count/pointer for the next row.
      for (const [offset, kind] of [[0, "flat"], [0xc, "added"]]) {
        const member = vector(container, offset, kind);
        for (let index = 0; index < member.count; index++) resetBinding(item(member.pointer, kind, index));
      }
      return container;
    } catch (error) {
      if (!Number.isInteger(error?.nativeCode)) throw error;
      // Two EH states cover only completed vectors. The currently failing
      // copy member and the caller's root allocation are not freed here.
      if (stage >= 1) {
        try { destroyVector(vector(container, 0xc, "added")); }
        catch (cleanup) {
          if (Number.isInteger(cleanup?.nativeCode)) destroyVector(vector(container, 0, "flat"));
          throw cleanup;
        }
      }
      if (stage >= 0) destroyVector(vector(container, 0, "flat"));
      throw error;
    }
  }
  function construct(container, section, species) {
    container = nativeLnzClothingAllocationView(container);
    byteView(container?.backing, 0x218); signed(species);
    // The low-level allocator may supply a generic object with its real bytes.
    // Install views on that same object; never replace its owned identity.
    if (!(container.field18 instanceof Uint8Array)) aliases(container, container.backing, [0, 0xc], [[0x18, 0x218]]);
    const completed = [];
    try {
      initializeVector(vector(container, 0, "flat")); completed.push([0, "flat"]);
      initializeVector(vector(container, 0xc, "added")); completed.push([0xc, "added"]);
      container.field18.fill(0);
      const removal = {};
      for (const [kind, name] of [["flat", "[Flat Clothing]"], ["added", "[Add Clothing]"]]) {
        if (!invoke(select, "select", section, name)) continue;
        for (let bytes = invoke(nextLine, "nextLine", section); bytes !== null; bytes = invoke(nextLine, "nextLine", section)) {
          // Local stack receiver. Its constructor writes every named byte;
          // unlike owned vector elements, this is not a native heap allocation.
          const temporary = createNativeLnzClothingRecordStorage(new Uint8Array(layout(kind).stride), kind);
          initializeRecord(temporary, kind);
          try {
            if (invoke(loadRow, "loadRow425a30", temporary, bytes, species, removal)) append(container, temporary);
            else {
              if (removal.value === undefined) fail("initialized425a30 removal output stack DWORD");
              if (signed(removal.value) > 0) removeCategory(container, removal.value);
            }
          } catch (error) {
            if (Number.isInteger(error?.nativeCode)) destroyRecord(temporary, kind);
            throw error;
          }
          destroyRecord(temporary, kind);
        }
      }
      return container;
    } catch (error) {
      if (Number.isInteger(error?.nativeCode)) {
        for (const [offset, kind] of completed.reverse()) destroyVector(vector(container, offset, kind));
      }
      throw error;
    }
  }
  function destroy(container, flags = 1) {
    container = nativeLnzClothingAllocationView(container);
    //474e90 captures each vector's count/pointer before its destructor loop.
    // Its sole unwind state destroys flat members if added destruction throws.
    byteView(container?.backing, 0x218);
    try { destroyVector(vector(container, 0xc, "added")); }
    catch (error) {
      if (Number.isInteger(error?.nativeCode)) destroyVector(vector(container, 0, "flat"));
      throw error;
    }
    destroyVector(vector(container, 0, "flat"));
    if (!Number.isInteger(flags) || flags < -0x80000000 || flags > 0xffffffff) fail("deleting destructor flags DWORD");
    if (flags & 1) call("freeNativePetConstruction", nativeLnzClothingAllocationOwner(container));
    return container;
  }
  function getSectionName(row) {
    const name = row.field0 === NATIVE_CLOTHING_VTABLES.flat ? "[Flat Clothing]" :
      row.field0 === NATIVE_CLOTHING_VTABLES.added ? "[Add Clothing]" : null;
    if (name === null) return call("getNativeClothingSectionName", row);
    return Uint8Array.from([...name].map(character => character.charCodeAt(0)).concat(0));
  }
  function loadSectionRow(row, section, library) {
    if (row.field0 === NATIVE_CLOTHING_VTABLES.flat) return call("loadNativeFlatClothingSection", row, section, library);
    if (row.field0 === NATIVE_CLOTHING_VTABLES.added) return call("loadNativeAddedClothingSection", row, section, library);
    return call("loadNativeClothingSection", row, section, library);
  }
  function clearVector(owner, offset, kind) {
    const v = vector(owner, offset, kind), count = v.count, pointer = v.pointer;
    destroyElements(pointer, kind, 0, count);
    v.count = 0;
    return owner;
  }
  function appendVector(owner, offset, kind) {
    const v = vector(owner, offset, kind);
    reserve(v, (v.count + 1) | 0);
    const index = v.count;
    //42d4b0/42d590 load the pointer after publishing the new count;
    //42ce00/42d290/42d740 retain the pointer from before that store.
    let pointer;
    if (kind !== "ball" && kind !== "index") pointer = v.pointer;
    v.count = (index + 1) | 0;
    if (kind === "ball" || kind === "index") pointer = v.pointer;
    initializeElements(pointer, kind, index, 1);
    return item(pointer, kind, index);
  }
  function shrinkVector(owner, offset, kind) {
    if (!["part", "line", "paint"].includes(kind)) fail("recovered exact-shrink vector type");
    const v = vector(owner, offset, kind), count = v.count;
    if (count < v.capacity) reallocate(v, count, true);
    return owner;
  }
  function textureVector(owner, offset = 0xd0) {
    return {
      get field0() { return owner[key(offset)]; }, set field0(value) { owner[key(offset)] = nativeLnzClothingPointerOwner(value); },
      get field4() { return owner[key(offset + 4)]; }, set field4(value) { owner[key(offset + 4)] = value; },
      get field8() { return owner[key(offset + 8)]; }, set field8(value) { owner[key(offset + 8)] = value; },
    };
  }
  //42cf70 part assignment and42b390 paint assignment retain the input count;
  // only the part destination pointer is captured before publishing that count.
  function assignVector(owner, offset, source, sourceOffset, kind) {
    if (kind !== "part" && kind !== "paint") fail("recovered part/paint vector assignment");
    const to = vector(owner, offset, kind), from = vector(source, sourceOffset, kind), count = from.count;
    reserve(to, count);
    const previous = to.count;
    if (count > previous) initializeElements(to.pointer, kind, previous, count - previous);
    else if (count < previous) destroyElements(to.pointer, kind, count, previous - count);
    let destination;
    if (kind === "part") destination = to.pointer;
    to.count = count;
    const input = from.pointer;
    if (kind === "paint") destination = to.pointer;
    copyElements(destination, input, kind, count);
    return owner;
  }
  //42b250 exact paint-vector copy constructor, including malloc(0).
  function copyConstructPaintVector(owner, offset, source, sourceOffset) {
    const to = vector(owner, offset, "paint"), from = vector(source, sourceOffset, "paint");
    to.pointer = null; to.count = from.count; to.capacity = from.count;
    const allocation = call("allocateNativePetConstruction", Math.imul(to.capacity, 0x90) >>> 0);
    const count = to.count; to.pointer = allocation;
    initializeElements(allocation, "paint", 0, count);
    const copied = to.count, input = from.pointer, output = to.pointer;
    copyElements(output, input, "paint", copied);
    return owner;
  }
  //427a6d..427adc: resize the saved line vector, then zero its complete span.
  function resizeZeroedBallVector(owner, offset, count) {
    signed(count);
    const v = vector(owner, offset, "ball");
    reserve(v, count);
    const previous = v.count;
    if (count > previous) initializeElements(v.pointer, "ball", previous, count - previous);
    const allocation = v.pointer;
    v.count = count;
    initializeElements(allocation, "ball", 0, count);
    return owner;
  }
  return { construct, copyConstruct, destroy, getSectionName, loadSectionRow, removeCategory, append,
    // These are actual native template operations, exposed for the separate
    // typed section parsers; offset/kind must match the receiver's native field.
    resizeVector: (owner, offset, kind, count) => resize(vector(owner, offset, kind), count),
    vectorEntry: (owner, offset, kind, index) => item(owner[key(offset)], kind, index),
    destroyRecord, copyRecord, copyConstructRecord, initializeRecord, clearVector, appendVector, shrinkVector, textureVector,
    destroyVector: (owner, offset, kind) => destroyVector(vector(owner, offset, kind)),
    copyVector: assignVector, copyConstructPaintVector, resizeZeroedBallVector,
  };
}
