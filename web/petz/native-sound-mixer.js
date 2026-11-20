import { NativeSoundNameError } from "./native-sound-names.js";
import { nativeRuntimeMemoryFor } from '../shared/native-runtime-memory.js';
import { createNativeHeapRecordViews } from './native-actor-storage.js';

// Mixer storage42ec40; stop42ed80; destruction42ece0 and deleting wrappers
//42ecc0/48bd20. Device/thread/COM calls remain explicit synchronous services.
// All global cells and the80-entry buffer pool belong to the caller. Neither
// projection nor cleanup invents an initialized device or clears native padding.
const prepared = new WeakSet();
const pools = new WeakMap();
const fail = detail => { throw new Error(`Native sound mixer requires ${detail}.`); };
const nil = value => value === null || value === 0;
const key = offset => `field${offset.toString(16)}`;
function memory(value) {
  const heap = nativeRuntimeMemoryFor(value);
  if (!heap) fail('shared heap storage');
  return heap;
}
function data(value) {
  const bytes = memory(value).bytes(value);
  return new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
}
export function createNativeSoundMixerStorage(raw) {
  const heap = memory(raw);
  if (heap.bytes(raw).length !== 0x29c) fail('exact mixer allocation');
  if (prepared.has(raw)) return raw;
  for (const at of [0, 0x64, 0x84, 0x8c, 0x90, 0x94, 0x298]) {
    Object.defineProperty(raw, key(at), { enumerable: true,
      get: () => data(raw).getInt32(at, true), set: value => data(raw).setInt32(at, value, true) });
  }
  Object.defineProperty(raw, 'flag68', { enumerable: true,
    get: () => data(raw).getUint8(0x68), set: value => data(raw).setUint8(0x68, value) });
  Object.defineProperty(raw, 'field6a', { enumerable: true,
    get: () => data(raw).getUint16(0x6a, true), set: value => data(raw).setUint16(0x6a, value, true) });
  Object.defineProperty(raw, 'field88', { enumerable: true,
    get: () => heap.readPointer(raw, 0x88), set: value => heap.writePointer(raw, 0x88, value) });
  for (const [at, size] of [[4, 96], [0x6c, 24]]) Object.defineProperty(raw, key(at), {
    enumerable: true, get: () => heap.bytes(raw, at, size),
  });
  // Each read still checks the live allocation (heap.bytes); the pointer
  // array over those 64 fixed slots reads and writes the heap and is built once.
  for (const at of [0x98, 0x198]) {
    let words = null;
    Object.defineProperty(raw, key(at), {
      enumerable: true, get: () => { const bytes = heap.bytes(raw, at, 256); return words ??= heap.pointerWords(bytes); },
    });
  }
  prepared.add(raw);
  return raw;
}

export function createNativeSoundBufferPool(raw) {
  const heap = memory(raw);
  if (heap.bytes(raw).length !== 80 * 0x15c) fail('complete80-entry buffer pool');
  if (pools.has(raw)) return pools.get(raw);
  const { record, pointers } = createNativeHeapRecordViews(heap, raw), result = [];
  for (let index = 0; index < 80; index++) {
    // Full static records start65b398; lifecycle loops point at their+128
    // DirectSound member65b4c0. The final member ends at662058, not662180.
    const offset = index * 0x15c + 0x128;
    pointers.add(offset); pointers.add(offset + 0x28);
    result.push(record(offset, 0x34));
  }
  pools.set(raw, result);
  return result;
}

export function createNativeSoundMixer(world) {
  const call = (name, ...args) => {
    if (typeof world?.[name] !== 'function') fail(name);
    const result = world[name].call(world, ...args);
    if (result && typeof result.then === 'function') fail(`synchronous ${name}`);
    return result;
  };
  const globals = () => {
    const value = call('getNativeSoundMixerGlobals');
    if (!value || typeof value !== 'object') fail('live mixer globals');
    return value;
  };
  const integer = value => {
    if (!Number.isInteger(value) || value < -0x80000000 || value > 0xffffffff) fail('DWORD');
    return value;
  };
  const slot = (values, index) => {
    if (!Array.isArray(values) || index >= values.length) fail('backed handle or buffer slot');
    const value = values[index];
    if (value === undefined) fail('explicit slot value');
    return value;
  };
  function com(receiver, offset, ...args) {
    if (!receiver || typeof receiver !== 'object' || receiver.field0 === undefined) fail('COM receiver and vtable');
    return call('invokeNativeSoundBuffer', receiver, receiver.field0, offset, ...args);
  }
  //42eeb0..42f37b, including Exceptf catch42f340. The second GetCaps
  //4327b0 uses caller-supplied uninitialized96-byte scratch (only dwSize is
  //stored locally). Descriptor/wave storage is fully initialized by native code.
  // CoCreateInstance and CreateSoundBuffer receive live {.value} output cells.
  //4098f0 and HRESULT diagnostic432c10 have no externally observable work.
  function initialize(mixer, window, cooperativeLevel) {
    if (nativeRuntimeMemoryFor(mixer)) mixer = createNativeSoundMixerStorage(mixer);
    const g = globals();
    const explicit = value => {
      if (value === undefined || typeof value === 'boolean') fail('explicit native pointer');
      return value;
    };
    const hresult = value => integer(value) | 0;
    const nativeError = (line, operation) => {
      const error = new NativeSoundNameError(`Sound mixer ${operation} failed.`);
      error.sourceLine = line; throw error;
    };
    const checked = (value, line, operation) => {
      if (hresult(value) !== 0) nativeError(line, operation);
    };
    const output = name => Object.defineProperty({}, 'value', {
      enumerable: true, get: () => g[name], set: value => { g[name] = explicit(value); },
    });
    // Original initializes the critical section before entering its catch region.
    if (nil(explicit(g.field6620b0))) call('initializeCriticalSection', g.field662070);
    try {
      if (!nil(explicit(mixer.field88))) stop(mixer);
      for (let index = 0; index < 64; index++) {
        const event = explicit(call('createEvent', null, true, true, null));
        mixer.field198[index] = event;
        if (nil(event)) nativeError(0xcb, `completion event ${index}`);
      }
      mixer.field88 = explicit(call('createEvent', null, true, false, null));
      if (nil(mixer.field88)) nativeError(0xd2, 'stop event');
      if (nil(explicit(g.field6620b0))) {
        if (hresult(call('coInitialize', null)) < 0) nativeError(0xdb, 'CoInitialize');
        checked(call('coCreateInstance',
          Uint8Array.from([0x46,0xd9,0xd4,0x47,0xe8,0x62,0xcf,0x11,0x93,0xbc,0x44,0x45,0x53,0x54,0,0]),
          null, 1,
          Uint8Array.from([0x83,0xfa,0x9a,0x27,0x81,0x49,0xce,0x11,0xa5,0x21,0,0x20,0xaf,0x0b,0xe5,0x60]),
          output('field6620b0')), 0xdf, 'CoCreateInstance');
        checked(com(g.field6620b0, 0x28, null), 0xe1, 'Initialize');
        checked(com(g.field6620b0, 0x10, mixer.field4), 0xe6, 'GetCaps');
        //4327b0 rereads the global and does not query a now-null device.
        if (!nil(explicit(g.field6620b0))) {
          const scratch = call('getNativeSoundMixerCapsScratch');
          if (!(scratch instanceof Uint8Array) || scratch.length !== 96) fail('uninitialized96-byte diagnostic caps scratch');
          const heap = nativeRuntimeMemoryFor(mixer);
          const frame = heap ? heap.registerStackStorage(scratch) : scratch;
          try {
            const data = new DataView(frame.buffer, frame.byteOffset, frame.byteLength);
            data.setUint32(0, 96, true);
            checked(com(g.field6620b0, 0x10, frame), 0x63b, 'diagnostic GetCaps');
            // Native reads these fields for diagnostics even though4098f0 is RET.
            for (let offset = 0; offset < 96; offset += 4) data.getUint32(offset, true);
          } finally { if (heap) heap.releaseStackStorage(frame); }
        }
        checked(com(g.field6620b0, 0x18, window, cooperativeLevel), 0xea, 'SetCooperativeLevel');
        const caps = mixer.field4;
        if (!(caps instanceof Uint8Array) || caps.length < 96) fail('mixer caps bytes');
        const bits = (new DataView(caps.buffer, caps.byteOffset, caps.byteLength).getUint32(4, true) & 8) ? 16 : 8;
        const wave = new Uint8Array(18), w = new DataView(wave.buffer);
        w.setUint16(0, 1, true); w.setUint16(2, 2, true); w.setUint32(4, 22050, true);
        mixer.field6a = bits;
        w.setUint16(12, bits >>> 2, true); w.setUint16(14, bits, true);
        w.setUint32(8, 22050 * (bits >>> 2), true);
        const descriptor = new Uint8Array(20), d = new DataView(descriptor.buffer);
        d.setUint32(0, 20, true); d.setUint32(4, 0x81, true);
        const heap = nativeRuntimeMemoryFor(mixer);
        if (heap) { heap.registerStackStorage(wave); heap.registerStackStorage(descriptor); }
        try {
          checked(com(g.field6620b0, 0xc, descriptor, output('field662058'), null), 0xfe, 'CreateSoundBuffer');
          checked(com(g.field662058, 0x38, wave), 0x101, 'SetFormat');
          checked(com(g.field662058, 0x30, 0, 0, 1), 0x106, 'Play');
        } finally {
          if (heap) { heap.releaseStackStorage(descriptor); heap.releaseStackStorage(wave); }
        }
      }
    } catch (error) {
      if (!(error instanceof NativeSoundNameError)) throw error;
      mixer.flag68 = 0; return false;
    }
    mixer.flag68 = 1; return true;
  }
  function stop(mixer) {
    if (nativeRuntimeMemoryFor(mixer)) mixer = createNativeSoundMixerStorage(mixer);
    const g = globals();
    if (mixer.field88 === undefined) fail('stop-event pointer');
    if (!nil(mixer.field88)) {
      call('enterCriticalSection', g.field662070);
      call('setEvent', mixer.field88);
      call('leaveCriticalSection', g.field662070);
      const events = mixer.field198;
      const result = call('waitForMultipleObjects', 64, events, true, 2000);
      if (result === 0x102) {
        const threads = mixer.field98;
        for (let index = 0; index < 64; index++) {
          const thread = slot(threads, index);
          //4098f0 diagnostics are RET; preserve the subsequent handle reload.
          if (!nil(thread)) call('terminateThread', slot(threads, index), -3);
        }
      }
      for (let index = 0; index < 64; index++) {
        call('closeHandle', slot(events, index));
        events[index] = 0;
      }
      call('closeHandle', mixer.field88);
      mixer.field88 = 0;
    }
    call('enterCriticalSection', g.field662070);
    const buffers = g.field65b4c0;
    for (let index = 0; index < (integer(g.field65b390) >>> 0); index++) {
      const buffer = slot(buffers, index);
      // Native compares the DWORD association without dereferencing an old
      // mixer. Stopped pool slots intentionally retain that pointer value.
      const heap = nativeRuntimeMemoryFor(buffer);
      const same = heap ? data(buffer).getUint32(0x28, true) === heap.token(mixer) : buffer.field28 === mixer;
      if (same) {
        const target = buffer.field0;
        if (target === undefined) fail('buffer pointer');
        if (!nil(target)) com(target, 0x48);
        buffer.flag30 = 0;
        buffer.flag30 = 0;
        buffer.field14 = -1;
      }
    }
    call('leaveCriticalSection', g.field662070);
  }
  function destroy(mixer) {
    if (nativeRuntimeMemoryFor(mixer)) mixer = createNativeSoundMixerStorage(mixer);
    const active = integer(mixer.flag68);
    mixer.field0 = 0x5a8a1c;
    if (active !== 0) stop(mixer);
    const g = globals();
    if (integer(g.field662060) === 1) {
      // Native releases all80 pool entries, independently of live count.
      const buffers = g.field65b4c0;
      for (let index = 0; index < 80; index++) {
        const buffer = slot(buffers, index), target = buffer.field0;
        if (target === undefined) fail('buffer pointer');
        //4098f0 is RET; the Release receiver is loaded again afterward.
        if (!nil(target)) com(buffer.field0, 8);
      }
      if (g.field6620b0 === undefined) fail('device pointer');
      if (!nil(g.field6620b0)) com(g.field6620b0, 8);
      g.field65b390 = 0;
      g.field6620b0 = 0;
      g.field662058 = 0;
      call('coUninitialize');
      if (integer(mixer.flag68) !== 0) call('deleteCriticalSection', g.field662070);
    }
    mixer.flag68 = 0;
    g.field662060 = (integer(g.field662060) - 1) | 0;
  }
  function deleteMixer(mixer, flags = 1) {
    integer(flags);
    destroy(mixer);
    if (flags & 1) call('freeNativePetConstruction', mixer);
    return mixer;
  }
  return { initialize, stop, destroy, deleteMixer };
}
