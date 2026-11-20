import { createNativeHeapRecordViews } from './native-actor-storage.js';
import { nativeRuntimeMemoryFor } from '../shared/native-runtime-memory.js';

// XSprite43a7d0 constructor,43a830 destructor and43b040 binary loader.
// field0 is scalar metadata; the object has no vtable. Frames are copied as
// six DWORDs, with the original vector growth and write-before-copy ordering.
// Input is the live pointer into an SPR resource, never a decoded substitute.
// fail, bytes and copy do not depend on the world, so one closure of each
// serves every instance: per-instance closures made copy's shared optimized
// code deoptimize at its byte tail on each new instance (about 30 times per
// 150 updates).
const fail = detail => { throw new Error(`Native sprite loading requires ${detail}.`); };
const bytes = value => {
  const heap = nativeRuntimeMemoryFor(value);
  const result = heap ? heap.bytes(value) : value;
  if (!(result instanceof Uint8Array)) fail('live byte backing');
  return result;
};
function copy(target, start, source, offset, count) {
  const to = bytes(target), from = bytes(source);
  const d = new DataView(to.buffer, to.byteOffset, to.length);
  const s = new DataView(from.buffer, from.byteOffset, from.length);
  let index = 0;
  // MOVSD loads a whole DWORD before storing, including overlapping inputs.
  for (; index + 4 <= count; index += 4) d.setUint32(start + index, s.getUint32(offset + index, true), true);
  for (; index < count; index++) {
    if (offset + index >= from.length || start + index >= to.length) fail('reached copy byte');
    to[start + index] = from[offset + index];
  }
}
export function createNativeSpriteLoading(world) {
  const nil = value => value === null || value === 0;
  const call = (name, ...args) => {
    if (typeof world[name] !== 'function') fail(name);
    const result = world[name].call(world, ...args);
    if (result?.then) fail(`synchronous ${name}`);
    return result;
  };
  function allocate(size) {
    const value = call('allocateNativePetConstruction', Math.max(size >>> 0, 1));
    if (nil(value)) {
      // PetzNew463ff0 reports, sets6696c0 and throws ErrorType. The platform
      // boundary must perform that failure path; it cannot report success.
      call('reportNativeSpriteAllocationFailure', size >>> 0);
      fail('non-returning PetzNew failure');
    }
    bytes(value).fill(0);
    return value;
  }
  function storage(raw) {
    const heap = nativeRuntimeMemoryFor(raw);
    if (!heap || heap.bytes(raw).length !== 0x28) fail('shared heap 0x28-byte XSprite');
    const views = createNativeHeapRecordViews(heap, heap.owner(raw));
    for (const offset of [8, 0x10, 0x18, 0x24]) views.pointers.add(offset);
    return views.record(0, 0x28, { bytes: [0xc] });
  }
  function construct(raw) {
    const sprite = storage(raw);
    sprite.field18 = null; sprite.field1c = 0; sprite.field20 = 0;
    sprite.field18 = allocate(0);
    sprite.field10 = null; sprite.field24 = null; sprite.fieldc = 0;
    sprite.field8 = null; sprite.field4 = 0; sprite.field1c = 0;
    return sprite;
  }
  function clear(sprite) {
    if (!nil(sprite.field10)) call('freeNativePetConstruction', sprite.field10);
    sprite.field10 = null;
    if (!nil(sprite.field24)) call('freeNativePetConstruction', sprite.field24);
    sprite.field24 = null; sprite.fieldc = 0;
    if (!nil(sprite.field8)) call('freeNativePetConstruction', sprite.field8);
    sprite.field8 = null; sprite.field4 = 0; sprite.field1c = 0;
  }
  function destroy(sprite) {
    const releaseVector = () => {
      if (!nil(sprite.field18)) { call('freeNativePetConstruction', sprite.field18); sprite.field18 = null; }
    };
    try { clear(sprite); }
    catch (error) { if (Number.isInteger(error?.nativeCode)) releaseVector(); throw error; }
    releaseVector();
  }
  function load(sprite, source) {
    clear(sprite);
    const input = bytes(source), view = new DataView(input.buffer, input.byteOffset, input.length);
    let cursor = 0;
    const nameLength = view.getUint8(cursor++);
    if (nameLength !== 0) {
      sprite.field10 = allocate(nameLength + 1);
      copy(sprite.field10, 0, source, cursor, nameLength + 1);
      cursor += nameLength + 1;
    }
    sprite.field0 = view.getInt32(cursor, true); cursor += 4;
    const count = view.getUint32(cursor, true); cursor += 4;
    for (let i = 0; i < count; i++) {
      const needed = (sprite.field1c + 1) | 0;
      if (needed > sprite.field20) {
        const previous = sprite.field18;
        sprite.field20 = Math.max(needed, Math.max(1, sprite.field20 << 1));
        const allocation = allocate(Math.imul(sprite.field20, 24));
        sprite.field18 = allocation;
        const active = sprite.field1c;
        bytes(allocation).fill(0, 0, Math.imul(active, 24));
        if (active > 0) copy(sprite.field18, 0, previous, 0, Math.imul(active, 24));
        if (!nil(previous)) call('freeNativePetConstruction', previous);
      }
      const oldCount = sprite.field1c, target = sprite.field18;
      sprite.field1c = (oldCount + 1) | 0;
      const start = Math.imul(oldCount, 24);
      const dest = bytes(target), d = new DataView(dest.buffer, dest.byteOffset, dest.length);
      for (let j = 0; j < 24; j += 4) d.setUint32(start + j, 0, true);
      copy(target, start, source, cursor, 24); cursor += 24;
    }
    sprite.field4 = view.getInt32(cursor, true);
    if (sprite.field4 !== 0) {
      sprite.field8 = allocate(sprite.field4);
      copy(sprite.field8, 0, source, cursor + 4, sprite.field4 >>> 0);
    }
    return true;
  }
  return { construct, load, destroy };
}
