import { installNativeWordArray, nativeRuntimeWordBinder, nativeRuntimeMemoryFor, nativeRuntimeSpan, nativeRuntimeAttachments } from "../shared/native-runtime-memory.js";

// Explicit Stack48d4d0 storage, never selected by the platform allocator.
// Native pointers remain in +08/+30 tables and +9c; numeric Array views let
// instruction consumers read/write the same allocated DWORD bytes.
const stacks = new WeakMap(), wordViews = new WeakMap(), baseViews = new WeakMap(), viewBases = new WeakMap();
// The caches are attachments of their key (nativeRuntimeAttachments) when it
// has them, else WeakMap entries.
const WORDS = Symbol("stack words"), BASE = Symbol("stack words base"), SPAN = Symbol("stack words span");
const STACK_HEAP = Symbol("stack heap"), STACK_STATE = Symbol("stack storage state");
function cached(map, key, value) { const known = nativeRuntimeAttachments(value)?.[key]; return known !== undefined ? known : map.get(value); }
function cache(map, key, value, item) { const slot = nativeRuntimeAttachments(value); if (slot) slot[key] = item; else map.set(value, item); }
function stackHeap(stack) { return cached(stacks, STACK_HEAP, stack); }
const TYPED_ARRAY = Object.getPrototypeOf(Uint8Array.prototype);
const typedBuffer = Object.getOwnPropertyDescriptor(TYPED_ARRAY, "buffer").get;
const typedBytes = Object.getOwnPropertyDescriptor(TYPED_ARRAY, "byteLength").get;
const resizableBuffer = Object.getOwnPropertyDescriptor(ArrayBuffer.prototype, "resizable")?.get;
const growableBuffer = typeof SharedArrayBuffer === "function"
  ? Object.getOwnPropertyDescriptor(SharedArrayBuffer.prototype, "growable")?.get : undefined;
function fixedUint8(bytes) {
  if (!(bytes instanceof Uint8Array)) return false;
  const buffer = typedBuffer.call(bytes);
  if (buffer instanceof ArrayBuffer) return !resizableBuffer?.call(buffer);
  return typeof SharedArrayBuffer === "function" && buffer instanceof SharedArrayBuffer && !growableBuffer?.call(buffer);
}
class StackWordCells {
  constructor(heap, bytes, span, base) {
    this.heap = heap;
    this.bytes = bytes;
    this.span = span;
    this.base = base;
  }
  cell(offset) {
    const raw = this.heap.bytes(this.bytes, offset, 4);
    return new DataView(raw.buffer, raw.byteOffset, 4);
  }
  read(offset) {
    const span = this.span;
    if (span !== null && span.direct()) {
      if (this.base) {
        if (span.life.freed) span.access();
        return span.data.getInt32(offset, true);
      }
      if (!span.life.freed && offset + 4 <= typedBytes.call(this.bytes)) {
        return span.data.getInt32(span.offset + offset, true);
      }
    }
    return this.cell(offset).getInt32(0, true);
  }
  write(offset, value) {
    const span = this.span;
    if (span !== null && span.direct()) {
      if (this.base) {
        if (span.life.freed) span.access();
        span.data.setInt32(offset, value, true);
        return;
      }
      if (!span.life.freed && offset + 4 <= typedBytes.call(this.bytes)) {
        span.data.setInt32(span.offset + offset, value, true);
        return;
      }
    }
    this.cell(offset).setInt32(0, value, true);
  }
}
export const NATIVE_STACK_VTABLE = Object.freeze({ address: 0x5ab464 });
// A filmstrip or action often reads only a handful of words. Bind the view at
// its usual time, but defer indexed properties until the first public Array access.
const pending = new WeakMap();
function expose(known) {
  const { view, cells } = known;
  installNativeWordArray(cells.heap, view, cells);
  pending.delete(view);
  known.cells = null;
  return view;
}
export function nativeStackWords(allocation) { return lookup(allocation, false); }
export function nativePlaybackWords(allocation) { return lookup(allocation, true); }
export function exposePlaybackWords(words) {
  const known = pending.get(words);
  return known ? expose(known) : words;
}
export function readPlaybackWord(words, index) {
  const cells = pending.get(words)?.cells;
  if (cells && index >= 0 && index < words.length) return cells.read(index * 4);
  return words[index];
}
function lookup(allocation, playback) {
  // The view of a live base allocation, while the heap's methods are its own:
  // the owner, freed and alignment checks below would pass and return it.
  const known = cached(baseViews, BASE, allocation);
  if (known !== undefined && !known.base.life.freed && known.base.direct()) return known.cells && !playback ? expose(known) : known.view;
  const heap = nativeRuntimeMemoryFor(allocation);
  if (!heap) return allocation;
  const bytes = heap.bytes(allocation);
  if (bytes.byteLength % 4 || bytes.byteOffset % 4) throw new Error("Native stack storage requires aligned DWORD backing.");
  const words = cached(wordViews, WORDS, allocation);
  if (words !== undefined) return known?.cells && !playback ? expose(known) : words;
  // A base allocation keeps its owner: while the heap's methods are its own,
  // heap.bytes(bytes, i * 4, 4) is the owner's freed check and those bytes.
  const span = nativeRuntimeSpan(bytes), base = span !== null && span.bytes === bytes ? span : null;
  const directSpan = base !== null ? base : (span !== null && fixedUint8(bytes) ? span : null);
  const view = new Array(bytes.byteLength / 4);
  const wordCells = new StackWordCells(heap, bytes, directSpan, base !== null);
  const bind = heap.bindView;
  let cells = null;
  if (playback && base !== null && allocation === bytes && nativeRuntimeWordBinder(heap, bind)) {
    cells = wordCells;
  } else installNativeWordArray(heap, view, wordCells);
  Object.defineProperty(view, "backing", { value: bytes });
  Reflect.apply(bind, heap, [view, heap.owner(allocation)]); cache(wordViews, WORDS, allocation, view);
  if (base !== null && allocation === bytes) {
    const entry = { view, base, cells };
    cache(baseViews, BASE, allocation, entry);
    if (cells) pending.set(view, entry);
  }
  if (base !== null) cache(viewBases, SPAN, view, base);
  return view;
}

// Reload +9c on every operation. Non-native stacks retain their public
// property getter. Published views retain their actual indexed properties.
function playbackWords(stack, index) {
  const heap = stackHeap(stack);
  return heap ? lookup(heap.readPointer(stack, 0x9c), Number.isInteger(index)) : stack.words;
}
export function appendNativeFilmstripWord(stack, position, frame) {
  const words = playbackWords(stack, position);
  if (!Array.isArray(words) || position < 0 || position >= words.length) return false;
  const cells = pending.get(words)?.cells;
  if (cells) cells.write(position * 4, frame);
  else words[position] = frame;
  return true;
}
export function readNativeFilmstripWord(stack, index) {
  return readPlaybackWord(playbackWords(stack, index), index);
}

// For a view built above over a base allocation, its span: while base.direct()
// is true, view[i] is base.access() then base.data.getInt32(i * 4, true), so a
// hot reader may do that without the element accessor. Null for other values.
export function nativeStackWordsSpan(view) { return cached(viewBases, SPAN, view) ?? null; }

class StackStorageState {
  constructor(allocation, heap, bytes, base) {
    this.allocation = allocation;
    this.heap = heap;
    this.bytes = bytes;
    this.base = base;
  }
  cell(offset) {
    const raw = this.heap.bytes(this.bytes, offset, 4);
    return new DataView(raw.buffer, raw.byteOffset, 4);
  }
  read(offset) {
    const base = this.base;
    if (base?.direct()) { if (base.life.freed) base.access(); return base.data.getInt32(offset, true); }
    return this.cell(offset).getInt32(0, true);
  }
  write(offset, value) {
    const base = this.base;
    if (base?.direct()) { if (base.life.freed) base.access(); base.data.setInt32(offset, value, true); }
    else this.cell(offset).setInt32(0, value, true);
  }
  getField0() { return this.heap.readPointer(this.allocation, 0); }
  setField0(value) { this.heap.writePointer(this.allocation, 0, value); }
  getWords() { return nativeStackWords(this.heap.readPointer(this.allocation, 0x9c)); }
  setWords(value) { this.heap.writePointer(this.allocation, 0x9c, value); }
}
const stackScalarDescriptors = [4, 0x58, 0x84, 0x88, 0x8c, 0x90, 0x94, 0x98, 0xa0].map(offset => [
  `field${offset.toString(16)}`,
  {
    enumerable: true,
    get() { return this[STACK_STATE].read(offset); },
    set(value) { this[STACK_STATE].write(offset, value); },
  },
]);
const stackField0Descriptor = {
  enumerable: true,
  get() { return this[STACK_STATE].getField0(); },
  set(value) { this[STACK_STATE].setField0(value); },
};
const stackWordsDescriptor = {
  enumerable: true,
  get() { return this[STACK_STATE].getWords(); },
  set(value) { this[STACK_STATE].setWords(value); },
};

export function nativeStackStorage(allocation) {
  const heap = nativeRuntimeMemoryFor(allocation);
  if (!heap || stackHeap(allocation) !== undefined) return allocation;
  const bytes = heap.bytes(allocation);
  if (bytes.byteLength < 0xa4) throw new Error("Native stack storage requires 0xa4 allocated bytes.");
  const span = nativeRuntimeSpan(bytes), base = span !== null && span.bytes === bytes ? span : null;
  if (!base?.direct()) heap.bytes(allocation);
  if (bytes.byteLength % 4 || bytes.byteOffset % 4) throw new Error("Native stack storage requires aligned DWORD backing.");
  Object.defineProperty(allocation, STACK_STATE, { value: new StackStorageState(allocation, heap, bytes, base) });
  for (let i = 0; i < stackScalarDescriptors.length; i++) {
    const [name, descriptor] = stackScalarDescriptors[i];
    Object.defineProperty(allocation, name, descriptor);
  }
  Object.defineProperty(allocation, "field0", stackField0Descriptor);
  Object.defineProperty(allocation, "words", stackWordsDescriptor);
  Object.defineProperty(allocation, "savedStates", { value: heap.pointerWords(allocation, 8, 10) });
  Object.defineProperty(allocation, "savedWords", { value: heap.pointerWords(allocation, 0x30, 10) });
  Object.defineProperty(allocation, "savedPositions", { value: nativeStackWords(bytes.subarray(0x5c, 0x84)) });
  cache(stacks, STACK_HEAP, allocation, heap);
  return allocation;
}

// Runtime slots contain actual pointers. Legacy serialized trace inputs retain
// their explicit registry IDs until they enter the native runtime.
export function resolveNativeStack(records, reference) {
  return nativeRuntimeMemoryFor(reference) ? nativeStackStorage(reference) : records?.stacks?.[reference];
}
