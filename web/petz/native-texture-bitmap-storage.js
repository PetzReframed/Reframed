import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';

const bitmapViews = new WeakSet();
export function createNativeTextureBitmapStorage(backing) {
  if (!(backing instanceof Uint8Array) || backing.length !== 0x150) throw new Error("Native texture bitmap requires allocated 0x150-byte bitmap.");
  const heap = nativeRuntimeMemoryFor(backing);
  if (heap) {
    heap.bytes(backing);
    if (bitmapViews.has(backing)) return backing;
    const data = () => { const raw = heap.bytes(backing); return new DataView(raw.buffer, raw.byteOffset, raw.byteLength); };
    // Reload the heap and its three view arguments on each DIB scalar access.
    // A private byte view reports zero length if its storage detaches or
    // shrinks below the cached range, so construction still faults as usual.
    let range, view;
    const dibData = () => {
      const raw = heap.bytes(backing), buffer = raw.buffer, offset = raw.byteOffset, length = raw.byteLength;
      if (range && range.buffer === buffer && range.byteOffset === offset && range.byteLength === length && length > 0) return view;
      const result = new DataView(buffer, offset, length);
      if (raw === backing && Number.isInteger(offset) && Number.isInteger(length) && length > 0) {
        range = new Uint8Array(buffer, offset, length); view = result;
      }
      return result;
    };
    const dib = { backing: heap.bytes(backing, 0x11c, 0x28) };
    heap.bindView(dib, heap.owner(backing));
    Object.defineProperty(backing, "field11c", { value: dib, enumerable: true });
    const path = heap.bytes(backing, 0x10, 0x100);
    Object.defineProperty(backing, "field10", { enumerable: true, get: () => { heap.bytes(backing); return path; } });
    for (const offset of [0, 4, 8, 0x114, 0x148]) Object.defineProperty(backing, `field${offset.toString(16)}`, {
      enumerable: true, get: () => heap.readPointer(backing, offset), set: value => heap.writePointer(backing, offset, value),
    });
    for (const [offset, width] of [[0xc, 4], [0x110, 1], [0x112, 2], [0x118, 1]]) Object.defineProperty(backing, `field${offset.toString(16)}`, {
      enumerable: true,
      get: () => width === 4 ? data().getInt32(offset, true) : width === 2 ? data().getUint16(offset, true) : data().getUint8(offset),
      set: value => width === 4 ? data().setInt32(offset, value, true) : width === 2 ? data().setUint16(offset, value, true) : data().setUint8(offset, value),
    });
    Object.defineProperty(dib, "fieldc", { enumerable: true,
      get: () => heap.readPointer(backing, 0x128), set: value => heap.writePointer(backing, 0x128, value),
    });
    for (const offset of [0, 4, 8, 0x10, 0x14, 0x18, 0x1c, 0x20, 0x21, 0x24]) {
      const small = offset === 0x20 || offset === 0x21;
      Object.defineProperty(dib, `field${offset.toString(16)}`, { enumerable: true,
        get: () => small ? dibData().getUint8(0x11c + offset) : dibData().getInt32(0x11c + offset, true),
        set: value => small ? dibData().setUint8(0x11c + offset, value) : dibData().setInt32(0x11c + offset, value, true),
      });
    }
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
