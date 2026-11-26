import { nativeByteDataView, nativeRuntimeMemoryFor } from '../shared/native-runtime-memory.js';
import { createNativeTextureBitmapStorage } from './native-texture-bitmap-storage.js';

// Filmstrip435010,435080,4391e0,434fe0,4354d0; XSprite43a8f0.
// Frame data remain the original six-DWORD rows copied by43b040.
export function createNativeFilmstripFrames(world) {
  const fail = name => { throw new Error(`Native filmstrip frames requires ${name}.`); };
  const call = (name, ...args) => {
    if (typeof world[name] !== 'function') fail(name);
    const result = world[name].call(world, ...args);
    if (result?.then) fail(`synchronous ${name}`);
    return result;
  };
  const strip = value => value instanceof Uint8Array ? createNativeTextureBitmapStorage(value) : value;
  const word = value => (value << 16) >> 16;
  function vector(shared) {
    const pointer = shared.field84, heap = nativeRuntimeMemoryFor(pointer);
    return heap ? heap.pointerWords(pointer, 0, Math.floor(heap.bytes(pointer).length / 4)) : pointer;
  }
  // A string name's bytes depend only on the string and compare only reads
  // them, so each converted name is kept (a failing name fails each time).
  const names = new Map();
  function ansi(value) {
    if (typeof value === 'string') {
      let known = names.get(value);
      if (known === undefined) {
        const terminator = value.indexOf('\0');
        const length = terminator < 0 ? value.length : terminator;
        known = new Uint8Array(length + 1);
        for (let i = 0; i < length; i++) {
          const code = value.charCodeAt(i);
          if (code > 255) fail('ANSI name');
          known[i] = code;
        }
        if (names.size < 256) names.set(value, known);
      }
      return known;
    }
    const heap = nativeRuntimeMemoryFor(value), bytes = heap ? heap.bytes(value) : value;
    if (!(bytes instanceof Uint8Array)) fail('terminated name bytes');
    return bytes;
  }
  function compare(left, right) {
    if (world.compareNativeFilmstripFrameNames) return call('compareNativeFilmstripFrameNames', left, right);
    const a = ansi(left), b = ansi(right);
    for (let i = 0; ; i++) {
      if (i >= a.length || i >= b.length) fail('reached terminated name byte');
      let x = a[i], y = b[i];
      if (x > 127 || y > 127) return call('compareNativeFilmstripFrameNames', left, right);
      if (x >= 65 && x <= 90) x += 32;
      if (y >= 65 && y <= 90) y += 32;
      if (x !== y || x === 0) return x - y;
    }
  }
  // Speed (port): with the port's own comparison (no
  // compareNativeFilmstripFrameNames) a scan runs no other code and writes
  // nothing, so the count, the vector and each entry are read once: every
  // reload would return the value first read. A non-ASCII name still fails
  // through the missing service at the same entry.
  function findDword(value, name) {
    const shared = strip(value).field148;
    if (name === null || name === 0) return -1;
    if (!world.compareNativeFilmstripFrameNames) {
      const count = shared.field88 >>> 0;
      if (count === 0) return -1;
      const entries = vector(shared);
      for (let i = 0; i < count; i++) {
        const entry = entries[i];
        if (compare(entry.field10, name) === 0) return entry.field14;
      }
      return -1;
    }
    for (let i = 0; i < (shared.field88 >>> 0); i++) {
      if (compare(vector(shared)[i].field10, name) === 0) return vector(shared)[i].field14;
    }
    return -1;
  }
  const find = (value, name) => word(findDword(value, name));
  // The scan only reads, so the vector is read once (see findDword).
  function readSelectedFrame(shared, index, read, output) {
    const count = shared.field88 >>> 0;
    let next = 1;
    const entries = vector(shared);
    // Native unsigned comparisons, even for a negative input in4354d0.
    while (next < count && (index >>> 0) >= (entries[next].field14 >>> 0)) next++;
    const sprite = entries[next - 1];
    if (!sprite) fail('reached XSprite entry');
    const valid = next !== count || (index >>> 0) < ((sprite.field14 + sprite.field1c) >>> 0);
    return read(sprite, (index - sprite.field14) | 0, valid, output);
  }
  function frameRectangle(sprite, index, valid, output) {
    if (!valid) return write(output, 0, 0, 0, 0);
    const pointer = sprite.field18, heap = nativeRuntimeMemoryFor(pointer);
    const bytes = heap ? heap.bytes(pointer) : pointer;
    if (!(bytes instanceof Uint8Array)) fail('live XSprite frame bytes');
    const ordinary = heap && Object.getPrototypeOf(bytes) === Uint8Array.prototype &&
      !Object.hasOwn(bytes, 'buffer') && !Object.hasOwn(bytes, 'byteOffset') &&
      !Object.hasOwn(bytes, 'byteLength') && !Object.hasOwn(bytes, 'length') &&
      bytes.buffer instanceof ArrayBuffer && !bytes.buffer.resizable;
    const data = ordinary ? nativeByteDataView(bytes) : new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
    const at = Math.imul(index, 24);
    const x = data.getInt16(at, true), y = data.getInt16(at + 2, true);
    // Capture both dimensions before a RECT setter can modify the frame table.
    const right = (x + data.getUint16(at + 10, true)) | 0, bottom = (y + data.getUint16(at + 8, true)) | 0;
    return write(output, x, y, right, bottom);
  }
  function write(output, x, y, right, bottom) {
    output.field0 = x; output.field4 = y; output.field8 = right; output.fieldc = bottom;
    return output;
  }
  function rectangleWithIndex(value, output, index, named) {
    const s = strip(value);
    if (s.fieldc === 2) {
      const dib = s.field11c;
      return write(output, 0, 0, dib && typeof dib === 'object' ? dib.field4 : s.field120,
        dib && typeof dib === 'object' ? dib.field0 : dib);
    }
    if (s.fieldc !== 1) {
      // These modes copy uninitialized original stack bytes, not a zero RECT.
      const raw = call('getNativeFilmstripFrameStackBytes', named ? 0x18 : 0x24);
      if (!(raw instanceof Uint8Array) || raw.length !== (named ? 0x18 : 0x24)) fail('actual frame stack bytes');
      const data = new DataView(raw.buffer, raw.byteOffset, raw.length), offset = named ? 8 : 4;
      return write(output, data.getInt32(offset, true), data.getInt32(offset + 4, true),
        data.getInt32(offset + 8, true), data.getInt32(offset + 12, true));
    }
    return readSelectedFrame(s.field148, Math.max(word(index), 0), frameRectangle, output);
  }
  const rectangle = (value, output, index) => rectangleWithIndex(value, output, index, false);
  const namedRectangle = (value, output, name) => rectangleWithIndex(value, output, findDword(value, name), true);
  function select(value, index) {
    const s = strip(value), stack = s.field114;
    stack.field98 = 0; stack.field90 = 0; s.field112 = word(index);
  }
  function remainingFrames(sprite, relative, valid) {
    return valid ? (sprite.field1c - relative) | 0 : 1;
  }
  function count(value, index) {
    return readSelectedFrame(strip(value).field148, word(index), remainingFrames);
  }
  return { find, rectangle, namedRectangle, select, count };
}
