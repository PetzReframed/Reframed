// Frozen copy of web/petz/native-stack-storage.js before the record-layer pass (2026-11-02), for tests/petz/native-record-layer-fast.test.mjs.
import { nativeRuntimeMemoryFor, nativeRuntimeSpan, nativeRuntimeAttachments } from "./native-runtime-memory-record-reference.js";

// Explicit Stack48d4d0 storage, never selected by the platform allocator.
// Native pointers remain in +08/+30 tables and +9c; numeric Array views let
// instruction consumers read/write the same allocated DWORD bytes.
const stacks = new WeakSet(), wordViews = new WeakMap(), baseViews = new WeakMap(), viewBases = new WeakMap();
// The caches are attachments of their key (nativeRuntimeAttachments) when it
// has them, else WeakMap entries; a word view keeps an element closure pair
// per DWORD, so as ephemerons they were much of each mark-compact's final pause.
const WORDS = Symbol("stack words"), BASE = Symbol("stack words base"), SPAN = Symbol("stack words span");
function cached(map, key, value) { const known = nativeRuntimeAttachments(value)?.[key]; return known !== undefined ? known : map.get(value); }
function cache(map, key, value, item) { const slot = nativeRuntimeAttachments(value); if (slot) slot[key] = item; else map.set(value, item); }
export const NATIVE_STACK_VTABLE = Object.freeze({ address: 0x5ab464 });
export function nativeStackWords(allocation) {
  // The view of a live base allocation, while the heap's methods are its own:
  // the owner, freed and alignment checks below would pass and return it.
  const known = cached(baseViews, BASE, allocation);
  if (known !== undefined && !known.base.life.freed && known.base.direct()) return known.view;
  const heap = nativeRuntimeMemoryFor(allocation);
  if (!heap) return allocation;
  const bytes = heap.bytes(allocation);
  if (bytes.byteLength % 4 || bytes.byteOffset % 4) throw new Error("Native stack storage requires aligned DWORD backing.");
  const words = cached(wordViews, WORDS, allocation);
  if (words !== undefined) return words;
  const view = new Array(bytes.byteLength / 4);
  // A base allocation keeps its owner: while the heap's methods are its own,
  // heap.bytes(bytes, i * 4, 4) is the owner's freed check and those bytes.
  const span = nativeRuntimeSpan(bytes), base = span !== null && span.bytes === bytes ? span : null;
  Object.defineProperty(view, "backing", { value: bytes });
  for (let i = 0; i < view.length; i++) Object.defineProperty(view, i, {
    enumerable: true,
    get: () => { if (base?.direct()) { base.access(); return base.data.getInt32(i * 4, true); } const raw = heap.bytes(bytes, i * 4, 4); return new DataView(raw.buffer, raw.byteOffset, 4).getInt32(0, true); },
    set: value => { if (base?.direct()) { base.access(); base.data.setInt32(i * 4, value, true); return; } const raw = heap.bytes(bytes, i * 4, 4); new DataView(raw.buffer, raw.byteOffset, 4).setInt32(0, value, true); },
  });
  heap.bindView(view, heap.owner(allocation)); cache(wordViews, WORDS, allocation, view);
  if (base !== null && allocation === bytes) cache(baseViews, BASE, allocation, { view, base });
  if (base !== null) cache(viewBases, SPAN, view, base);
  return view;
}

// For a view built above over a base allocation, its span: while base.direct()
// is true, view[i] is base.access() then base.data.getInt32(i * 4, true), so a
// hot reader may do that without the element accessor. Null for other values.
export function nativeStackWordsSpan(view) { return cached(viewBases, SPAN, view) ?? null; }

export function nativeStackStorage(allocation) {
  const heap = nativeRuntimeMemoryFor(allocation);
  if (!heap || stacks.has(allocation)) return allocation;
  const bytes = heap.bytes(allocation);
  if (bytes.byteLength < 0xa4) throw new Error("Native stack storage requires 0xa4 allocated bytes.");
  const words = nativeStackWords(allocation);
  for (const offset of [4, 0x58, 0x84, 0x88, 0x8c, 0x90, 0x94, 0x98, 0xa0]) {
    Object.defineProperty(allocation, `field${offset.toString(16)}`, {
      enumerable: true, get: () => words[offset / 4], set: value => { words[offset / 4] = value; },
    });
  }
  Object.defineProperty(allocation, "field0", {
    enumerable: true, get: () => heap.readPointer(allocation, 0), set: value => heap.writePointer(allocation, 0, value),
  });
  Object.defineProperty(allocation, "words", {
    enumerable: true, get: () => nativeStackWords(heap.readPointer(allocation, 0x9c)),
    set: value => heap.writePointer(allocation, 0x9c, value),
  });
  for (const [name, offset] of [["savedStates", 8], ["savedWords", 0x30]]) {
    Object.defineProperty(allocation, name, { value: heap.pointerWords(allocation, offset, 10) });
  }
  Object.defineProperty(allocation, "savedPositions", { value: nativeStackWords(bytes.subarray(0x5c, 0x84)) });
  stacks.add(allocation);
  return allocation;
}

// Runtime slots contain actual pointers. Legacy serialized trace inputs retain
// their explicit registry IDs until they enter the native runtime.
export function resolveNativeStack(records, reference) {
  return nativeRuntimeMemoryFor(reference) ? nativeStackStorage(reference) : records?.stacks?.[reference];
}
