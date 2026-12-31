import {nativeRuntimeMemoryFor,nativeRuntimeSpan} from '../shared/native-runtime-memory.js';

const bitmapViews = new WeakSet();
const bitmapSpans = new WeakMap();
export function nativeTextureBitmapSpan(backing) {
  const entry = bitmapSpans.get(backing);
  if (entry === undefined) return null;
  if (entry.span === undefined) {
    const found = nativeRuntimeSpan(backing);
    entry.span = found !== null && found.bytes === backing && !(backing.byteOffset & 3) ? found : null;
  }
  return entry.span;
}
export function createNativeTextureBitmapStorage(backing) {
  if (!(backing instanceof Uint8Array) || backing.length !== 0x150) throw new Error("Native texture bitmap requires allocated 0x150-byte bitmap.");
  const heap = nativeRuntimeMemoryFor(backing);
  if (heap) {
    heap.bytes(backing);
    if (bitmapViews.has(backing)) return backing;
    // Bitmap and DIB scalars share a view, but reload the heap and its three arguments on every access.
    // A private byte view reports zero length if its storage detaches or
    // shrinks below the cached range, so construction still faults as usual.
    let range, view;
    const data = () => {
      const raw = heap.bytes(backing), buffer = raw.buffer, offset = raw.byteOffset, length = raw.byteLength;
      if (range && range.buffer === buffer && range.byteOffset === offset && range.byteLength === length && length > 0) return view;
      const result = new DataView(buffer, offset, length);
      if (raw === backing && Number.isInteger(offset) && Number.isInteger(length) && length > 0) {
        range = new Uint8Array(buffer, offset, length); view = result;
      }
      return result;
    };
    // Acquire the direct heap span lazily on first field access so no DataView
    // is built during storage decoration.
    const entry = { span: undefined };
    let span = undefined, resolveWord = null, writeSlot = null;
    const getSpan = () => {
      if (span === undefined) {
        const found = entry.span !== undefined ? entry.span : nativeRuntimeSpan(backing);
        span = entry.span = found !== null && found.bytes === backing && !(backing.byteOffset & 3) ? found : null;
        if (span !== null) {
          resolveWord = span.resolveWord ?? span.resolvePointer;
          writeSlot = span.writeSlot ?? null;
        }
      }
      return span;
    };
    const pointerGet = offset => () => {
      const s = span === undefined ? getSpan() : span;
      if (s !== null && s.direct()) { if (s.life.freed) s.access(); return resolveWord(s.data.getUint32(offset, true)); }
      return heap.readPointer(backing, offset);
    };
    const pointerSet = offset => value => {
      const s = span === undefined ? getSpan() : span;
      if (s !== null && s.direct() && writeSlot !== null) { if (s.life.freed) s.access(); writeSlot(offset, value); return; }
      heap.writePointer(backing, offset, value);
    };
    const int32Get = offset => () => {
      const s = span === undefined ? getSpan() : span;
      if (s !== null && s.direct()) { if (s.life.freed) s.access(); return s.data.getInt32(offset, true); }
      return data().getInt32(offset, true);
    };
    const int32Set = offset => value => {
      const s = span === undefined ? getSpan() : span;
      if (s !== null && s.direct()) { if (s.life.freed) s.access(); s.data.setInt32(offset, value, true); }
      else data().setInt32(offset, value, true);
    };
    const uint16Get = offset => () => {
      const s = span === undefined ? getSpan() : span;
      if (s !== null && s.direct()) { if (s.life.freed) s.access(); return s.data.getUint16(offset, true); }
      return data().getUint16(offset, true);
    };
    const uint16Set = offset => value => {
      const s = span === undefined ? getSpan() : span;
      if (s !== null && s.direct()) { if (s.life.freed) s.access(); s.data.setUint16(offset, value, true); }
      else data().setUint16(offset, value, true);
    };
    const uint8Get = offset => () => {
      const s = span === undefined ? getSpan() : span;
      if (s !== null && s.direct()) { if (s.life.freed) s.access(); return s.data.getUint8(offset); }
      return data().getUint8(offset);
    };
    const uint8Set = offset => value => {
      const s = span === undefined ? getSpan() : span;
      if (s !== null && s.direct()) { if (s.life.freed) s.access(); s.data.setUint8(offset, value); }
      else data().setUint8(offset, value);
    };
    const dib = { backing: heap.bytes(backing, 0x11c, 0x28) };
    heap.bindView(dib, heap.owner(backing));
    Object.defineProperty(backing, "field11c", { value: dib, enumerable: true });
    const path = heap.bytes(backing, 0x10, 0x100);
    Object.defineProperty(backing, "field10", { enumerable: true, get: () => {
      const s = span === undefined ? getSpan() : span;
      if (s !== null && s.direct()) { if (s.life.freed) s.access(); return path; }
      heap.bytes(backing); return path;
    } });
    for (const offset of [0, 4, 8, 0x114, 0x148]) Object.defineProperty(backing, `field${offset.toString(16)}`, {
      enumerable: true, get: pointerGet(offset), set: pointerSet(offset),
    });
    for (const [offset, width] of [[0xc, 4], [0x110, 1], [0x112, 2], [0x118, 1]]) Object.defineProperty(backing, `field${offset.toString(16)}`, {
      enumerable: true,
      get: width === 4 ? int32Get(offset) : width === 2 ? uint16Get(offset) : uint8Get(offset),
      set: width === 4 ? int32Set(offset) : width === 2 ? uint16Set(offset) : uint8Set(offset),
    });
    Object.defineProperty(dib, "fieldc", { enumerable: true, get: pointerGet(0x128), set: pointerSet(0x128) });
    for (const offset of [0, 4, 8, 0x10, 0x14, 0x18, 0x1c, 0x20, 0x21, 0x24]) {
      const small = offset === 0x20 || offset === 0x21;
      const at = 0x11c + offset;
      Object.defineProperty(dib, `field${offset.toString(16)}`, { enumerable: true,
        get: small ? uint8Get(at) : int32Get(at),
        set: small ? uint8Set(at) : int32Set(at),
      });
    }
    bitmapSpans.set(backing, entry);
    bitmapViews.add(backing); return backing;
  }
  const view = new DataView(backing.buffer, backing.byteOffset, backing.byteLength);
  const bitmap = { field10: backing.subarray(0x10, 0x110), field11c: {} };
  for (const [offset, width] of [[0xc, 4], [0x110, 1], [0x112, 2], [0x118, 1]]) {
    Object.defineProperty(bitmap, `field${offset.toString(16)}`, { enumerable: true,
      get: () => width === 4 ? view.getInt32(offset, true) : width === 2 ? view.getUint16(offset, true) : view.getUint8(offset),
      set: value => width === 4 ? view.setInt32(offset, value, true) : width === 2 ? view.setUint16(offset, value, true) : view.setUint8(offset, value),
    });
  }
  for (const offset of [0, 4, 8, 0x10, 0x14, 0x18, 0x1c, 0x20, 0x21, 0x24]) {
    const small = offset === 0x20 || offset === 0x21;
    Object.defineProperty(bitmap.field11c, `field${offset.toString(16)}`, { enumerable: true,
      get: () => small ? view.getUint8(0x11c + offset) : view.getInt32(0x11c + offset, true),
      set: value => small ? view.setUint8(0x11c + offset, value) : view.setInt32(0x11c + offset, value, true),
    });
  }
  return bitmap;
}
