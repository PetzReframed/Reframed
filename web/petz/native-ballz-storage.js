import { createNativeHeapRecordViews, nativeActorRetainedView } from "./native-actor-storage.js";
import { createNativeWordArray, nativeRuntimeMemoryFor, nativeRuntimeAttachments, nativeRuntimeSpan, nativeRuntimePointerGetter } from "../shared/native-runtime-memory.js";
import { createNativeBallFrameStorage } from "./native-ball-frame-construction.js";
import { registerNativeCartesianFrameStorage } from "./native-cartesian-pose-cache.js";
import { createNativeCartesianRecordStorage } from "./native-cartesian-buffers.js";

// Projections of453920/4542e0 storage only. Decorating the original allocation
// preserves the constructor's SAME receiver, intrusive links and free identity.
// Untouched bytes stay supplied allocator bytes; pointers use the shared heap.
const prepared = new WeakSet(), words = new WeakMap(), decorations = new WeakMap(), WORDS = Symbol("Ballz DWORD view");
const field = offset => `field${offset.toString(16)}`;
// memory.bytes(allocation) where only its lifetime check matters. For a base
// allocation, while the heap's bytes() is the one its span was made under,
// that is the span's freed check (the same failure); otherwise bytes() itself.
function lifetimeCheck(memory, allocation) {
  const span = nativeRuntimeSpan(allocation), own = span !== null && span.bytes === allocation ? memory.bytes : null;
  if (own === null) return () => { memory.bytes(allocation); };
  const life = span.life, access = span.access;
  return () => { if (memory.bytes !== own) memory.bytes(allocation); else if (life.freed) access(); };
}
function decorate(raw, view, names, pointers = null) {
  const memory = nativeRuntimeMemoryFor(raw), getters = new Map(), live = lifetimeCheck(memory, raw);
  Object.defineProperty(raw, "backing", { value: view.backing ?? raw, configurable: true });
  for (const name of names) {
    // A declared pointer in the Ballz record stays a pointer. Embedded
    // records such as +168 have their own property over the same offset.
    const offset = pointers && parseInt(name.slice(5), 16);
    const read = pointers && pointers.has(offset) && !Object.hasOwn(view, name)
      ? nativeRuntimePointerGetter(memory, raw, offset) : null;
    Object.defineProperty(raw, name, {
      configurable: true, enumerable: true,
      get: read ? () => { live(); return read(); } : () => { live(); return view[name]; },
      set(value) { live(); view[name] = value; },
    });
    getters.set(name, Object.getOwnPropertyDescriptor(raw, name).get);
  }
  decorations.set(raw, getters);
}
// True while each named property of a decorated allocation is still the
// decorating accessor, so reading it is a pure lifetime-checked projection
// read. Validated raw-byte paths use this before hoisting such reads.
export function nativeBallzAccessorsIntact(allocation, names) {
  const getters = decorations.get(allocation);
  if (!getters) return false;
  for (const name of names) {
    const get = getters.get(name);
    if (!get || Object.getOwnPropertyDescriptor(allocation, name)?.get !== get) return false;
  }
  return true;
}

export function prepareNativeBallzStorage(memory, allocation) {
  if (prepared.has(allocation)) return allocation;
  const { record, embed, backing, pointers } = createNativeHeapRecordViews(memory, allocation);
  const node = record(0, 0xb220, { bytes: [0x9c8, 0x78e8] });
  for (const offset of [0, 4, 8, 0xc, 0x10, 0x138, 0x144, 0x164, 0x168, 0x16c, 0x170,
    0x178, 0x17c, 0x180, 0x184, 0x10cc, 0x10d0, 0x10d4, 0x10d8, 0x10dc, 0x7b30, 0x7b34]) pointers.add(offset);
  const names = new Set([0, 4, 8, 0xc, 0x10, 0x138, 0x13c, 0x140, 0x144, 0x148, 0x14c,
    0x150, 0x154, 0x158, 0x15c, 0x160, 0x164, 0x174, 0x178, 0x17c, 0x180, 0x184,
    0x9c8, 0x10c0, 0x10c4, 0x10c8, 0x10dc, 0x10e0, 0x10e4, 0x78e8, 0x7b28, 0x7b2c,
    0x7b30, 0x7b34, 0x9214, 0x9a18, 0x9a1c].map(field));
  const member = (offset, value) => { embed(node, field(offset), value); names.add(field(offset)); };
  const ints = (offset, count) => new Int32Array(backing.buffer, backing.byteOffset + offset, count);
  member(0x14, backing.subarray(0x14, 0x118)); member(0x118, backing.subarray(0x118, 0x138));
  member(0x168, record(0x168, 16));
  member(0x10cc, memory.pointerWords(backing, 0x10cc, 4));
  member(0x78e9, backing.subarray(0x78e9, 0x7ae9));
  for (const [offset, count] of [[0x188, 512], [0x988, 16], [0x9cc, 445], [0x7aec, 15],
    [0x9218, 512], [0x9a20, 512], [0xa220, 512], [0xaa20, 512]]) member(offset, ints(offset, count));
  // UpdateFudgers485dc2 reads group1..15 as scalar DWORDs; construction and
  // morphology use the vector at+988. Both projections share those exact cells.
  for (let group = 1; group <= 15; group++) names.add(field(0x988 + group * 4));
  member(0x10e8, Array.from({ length: 512 }, (_, index) => {
    const offset = 0x10e8 + index * 0x34, row = record(offset, 0x34);
    for (const relative of [0x10, 0x1c, 0x28]) embed(row, field(relative), ints(offset + relative, 3));
    return row;
  }));
  member(0x7b38, Array.from({ length: 445 }, (_, index) => ints(0x7b38 + index * 12, 3)));
  decorate(allocation, node, names, backing === allocation && nativeRuntimeSpan(allocation)?.memory === memory ? pointers : null);
  prepared.add(allocation); return allocation;
}

// Numeric vector cells must not pass through pointer-token resolution.
// An unpublished vector's ordinary accessors would set these same four bytes
// to zero for each word. Published arrays may have observable extended slots.
const zeroVectorBytes = Uint8Array.prototype.fill;
export function tryZeroNativeBallzDwords(allocation, start, end) {
  if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end < start || end > 1048576) return false;
  const span = nativeRuntimeSpan(allocation);
  if (!span || span.bytes !== allocation || (span.length & 3) || end > span.length / 4 ||
      Object.getPrototypeOf(allocation) !== Uint8Array.prototype || Object.hasOwn(allocation, "length") ||
      Object.hasOwn(allocation, "buffer") || Object.hasOwn(allocation, "byteLength") || Object.hasOwn(allocation, "byteOffset") ||
      !(span.data.buffer instanceof ArrayBuffer) || span.data.buffer.resizable ||
      nativeRuntimeAttachments(allocation)?.[WORDS] !== undefined || words.has(allocation)) return false;
  if (start < end) zeroVectorBytes.call(allocation, 0, start * 4, end * 4);
  return true;
}

function dwordStorage(allocation) {
  const memory = nativeRuntimeMemoryFor(allocation);
  if (!memory) return null;
  // Kept as an attachment of the allocation when it has them: as a WeakMap
  // entry, a vector's element closures were marked in each mark-compact's
  // serial ephemeron fixpoint.
  const slot = nativeRuntimeAttachments(allocation), known = slot?.[WORDS];
  if (known !== undefined) return known;
  if (words.has(allocation)) return words.get(allocation);
  const bytes = memory.bytes(allocation);
  if (bytes.length % 4) throw new Error("Native Ballz storage requires DWORD vector backing.");
  const data = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), live = lifetimeCheck(memory, allocation);
  const result = {
    memory, length: bytes.length / 4, array: null,
    read(offset) { live(); return data.getInt32(offset, true); },
    write(offset, value) { live(); data.setInt32(offset, value, true); },
  };
  if (slot) slot[WORDS] = result; else words.set(allocation, result);
  return result;
}

export function nativeBallzDwords(allocation) {
  const view = dwordStorage(allocation);
  if (!view) return allocation;
  return view.array ??= createNativeWordArray(view.memory, view.length, view.read, view.write);
}

// Loading and validating an SCP pool only touches its signed words. Playback
// builds its own stack view. Publish the Ballz array only when requested,
// retaining any extended slots a callback added before validation.
export function nativeBallzDwordAccessor(allocation, word) {
  const view = dwordStorage(allocation);
  if (!view) return (index, value) => word(allocation, index, value);
  return (index, value) => {
    if (view.array || !Number.isInteger(index) || index < 0 || index >= view.length) {
      return word(nativeBallzDwords(allocation), index, value);
    }
    if (value === undefined) return view.read(index * 4);
    view.write(index * 4, value);
  };
}

export function nativeBallzFrameStorage(allocation) {
  const memory = nativeRuntimeMemoryFor(allocation);
  if (!memory || prepared.has(allocation)) return allocation;
  const bytes = memory.bytes(allocation), frame = createNativeBallFrameStorage(bytes);
  Object.defineProperty(frame, "field544", { enumerable: true,
    get: nativeRuntimePointerGetter(memory, allocation, 0x544),
    set: value => memory.writePointer(allocation, 0x544, value) });
  decorate(allocation, frame, Object.keys(frame));
  registerNativeCartesianFrameStorage(allocation, nativeRuntimeSpan(allocation));
  frame.state.backing = frame.state.bytes; memory.bindView(frame.state, allocation);
  prepared.add(allocation); return allocation;
}

export function nativeBallzRetainedStorage(allocation) {
  const value = nativeActorRetainedView(allocation), memory = nativeRuntimeMemoryFor(value);
  if (memory && value.pointerToken === undefined) value.pointerToken = memory.token(value);
  return value;
}

export function nativeBallzCartesianStorage(allocation) {
  const memory = nativeRuntimeMemoryFor(allocation);
  if (!memory || prepared.has(allocation)) return allocation;
  const value = createNativeCartesianRecordStorage(memory.bytes(allocation), true);
  decorate(allocation, value, ["bytes", "points", "rotations", "trailingBytes"]);
  prepared.add(allocation); return allocation;
}
