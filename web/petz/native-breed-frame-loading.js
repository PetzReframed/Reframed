import { createNativeHeapRecordViews } from './native-actor-storage.js';
import { nativeRuntimeMemoryFor } from '../shared/native-runtime-memory.js';
import { createNativeBallzHeader } from './native-ballz-header.js';
import { createNativeFrameDataDestruction } from './native-frame-data-destruction.js';
import { createNativeRawFrameHost } from './native-raw-frame-groups.js';
import { createNativeRawMemory } from './native-raw-memory.js';
import { createNativeReferenceLink } from './native-reference-link.js';
import { createNativeResourceLibrary } from './native-resource-library.js';

// LoadBreedFrames4534e0 -> supplementary XBallzData453070/452af0.
// The original main BHD remains owned by Ballz. The supplementary node is
// linked into its ring only after actual BHD loading and ball-count equality.
const nil = value => value === null || value === 0;
const fail = name => { throw new Error(`Native breed frame loading requires ${name}.`); };
const table = value => typeof value === 'number' ? value : value?.address;
export function createNativeBreedFrameLoading(world) {
  const call = (name, ...args) => {
    if (typeof world[name] !== 'function') fail(name);
    const value = world[name].call(world, ...args); if (value?.then) fail(`synchronous ${name}`); return value;
  };
  const heap = value => { const memory = nativeRuntimeMemoryFor(value); if (!memory) fail('shared heap receiver'); memory.bytes(value); return memory; };
  const allocate = size => {
    const raw = call('allocateNativePetConstruction', Math.max(size, 1));
    if (nil(raw)) { call('reportNativeBreedFrameAllocationFailure', size); fail('non-returning PetzNew failure'); }
    heap(raw).bytes(raw).fill(0); return raw;
  };
  const rawHost = createNativeRawFrameHost(world), rawMemory = createNativeRawMemory(world);
  function destroy(node, flags = 1) {
    if (table(node.field0) !== 0x5a94d4) return call('invokeNativeBreedFrameVirtual', node, node.field0, 8, flags);
    const services = {
      getFrameDataNode: (_, value) => { heap(value); return value; },
      lockFrameDataMemory: (_, value, a, b) => rawHost.hostServices.lockRawFrameMemory(null, value, a, b),
      unlockFrameDataMemory: (_, value) => rawMemory.unlock(value),
      destroyFrameDataCache: (_, value, flag) => rawHost.memoryHostServices.destroyRawMemory(value, flag),
      // +164 is the BHD XMemory; +10 is the toy library cloned by the constructor
      // (both deleted through virtual +0, 452c71..452c94), as XMemory deletion does its +1c.
      destroyFrameDataMemory: (_, value, flag) => value === node.field10
        ? (world.deleteRawMemoryLibrary === undefined ? createNativeResourceLibrary(world).deleteLibrary(value, flag) : call('deleteRawMemoryLibrary', value, flag))
        : nativeRuntimeMemoryFor(value) ? rawHost.memoryHostServices.destroyRawMemory(value, flag) : call('deleteRawMemoryLibrary', value, flag),
      freeFrameDataAllocation: (_, value) => call('freeNativePetConstruction', value),
      freeFrameDataNode: (_, value) => call('freeNativePetConstruction', value),
    };
    return createNativeFrameDataDestruction(null, services).destroy(node, flags);
  }
  function construct(raw, owner, library) {
    const memory = heap(raw), views = createNativeHeapRecordViews(memory, raw);
    for (const offset of [4, 8, 12, 16, 0x138, 0x144, 0x164]) views.pointers.add(offset);
    const node = views.record(0, 0x168);
    views.embed(node, 'field14', memory.bytes(raw, 0x14, 0x104));
    views.embed(node, 'field118', memory.bytes(raw, 0x118, 0x20));
    node.field0 = 0x5a76ac; node.field8 = node; node.field4 = node;
    let first = false, second = false;
    try {
      node.field138 = null; node.field13c = 0; node.field140 = 0; node.field138 = allocate(0); first = true;
      node.field144 = null; node.field148 = 0; node.field14c = 0; node.field144 = allocate(0); second = true;
      node.field0 = 0x5a94d4; node.fieldc = owner;
      node.field10 = nil(library) ? null : call('getRawMemoryLibrary', library);
      node.field14[0] = 0; node.field118[0] = 0;
      node.field150 = 0; node.field158 = 0; node.field154 = 0; node.field15c = 0;
      node.field160 = -1; node.field164 = null; return node;
    } catch (error) {
      if (Number.isInteger(error?.nativeCode)) {
        if (second) { call('freeNativePetConstruction', node.field144); node.field144 = null; }
        if (first) { call('freeNativePetConstruction', node.field138); node.field138 = null; }
        node.field0 = 0x5a76ac;
      }
      throw error;
    }
  }
  function bytes(value) {
    if (typeof value === 'string') {
      const chars = [...value.split('\0')[0]];
      if (chars.some(c => c.charCodeAt(0) > 255)) fail('ANSI path');
      return Uint8Array.from(chars.map(c => c.charCodeAt(0)).concat(0));
    }
    const raw = nativeRuntimeMemoryFor(value)?.bytes(value) ?? value;
    if (!(raw instanceof Uint8Array)) fail('path pointer');
    const end = raw.indexOf(0); if (end < 0) fail('terminated path'); return raw.subarray(0, end + 1);
  }
  function copy(destination, offset, source) {
    const view = new DataView(destination.buffer, destination.byteOffset, destination.length);
    for (let i = 0; i < source.length; i++) view.setUint8(offset + i, source[i]);
  }
  function text(raw) { return String.fromCharCode(...bytes(raw).subarray(0, bytes(raw).length - 1)); }
  function create(owner, path, library) {
    const memory = heap(owner), scratch = call('getNativeBreedFrameStackBytes', 0x208);
    const stack = memory.registerStackStorage(scratch);
    let node = null, pending = null;
    const source = bytes(path);
    // Stack buffers are adjacent: basename[-228], directory[-124].
    copy(scratch, 0x104, source);
    const directory = scratch.subarray(0x104);
    for (const separator of [92, 47]) {
      const live = bytes(directory), index = live.lastIndexOf(separator);
      if (index >= 0) directory[index + 1] = 0;
    }
    let name = source, slash = name.lastIndexOf(92);
    if (slash >= 0 && slash + 1 < name.length - 1) name = name.subarray(slash + 1);
    copy(scratch, 0, name);
    const basename = scratch.subarray(0, 0x104), dot = bytes(basename).lastIndexOf(46);
    if (dot >= 0) basename[dot] = 0;
    try {
      pending = allocate(0x168); node = construct(pending, owner.fieldc, library); pending = null;
      node.fieldc.field184 = owner.fieldc.field184;
      copy(memory.bytes(node), 0x14, bytes(directory)); copy(memory.bytes(node), 0x118, bytes(basename));
      createNativeBallzHeader(null, world).load(node);
      if (owner.field150 !== node.field150) {
        call('reportRawMemoryDiagnostic', 0x6444a8, text(directory), 0x3ff);
        const errorState = call('getRawMemoryErrorState'); errorState.parameter = text(directory).slice(0, 1023); errorState.code = 9;
        call('reportRawMemoryDiagnostic', 0x63ac58, 0x63fb90, 0x2e5, 9);
        throw Object.assign(new Error('Native breed frame ball-count mismatch'), { nativeCode: call('getRawMemoryErrorState').code });
      }
      const target = owner.field4, captured = node.field0;
      if (table(captured) === 0x5a94d4) createNativeReferenceLink(world).link(node, target);
      else call('invokeNativeBreedFrameVirtual', node, captured, 4, target);
      memory.releaseStackStorage(stack); return node;
    } catch (error) {
      if (!Number.isInteger(error?.nativeCode)) throw error;
      if (pending) call('freeNativePetConstruction', pending);
      if (node) destroy(node, 1);
      call('reportRawMemoryDiagnostic', 0x63fe10, text(directory), text(basename));
      const state = call('getRawMemoryErrorState');
      call('reportRawMemoryDiagnostic', 0x63ac58, 0x63fb90, 0x2ec, state.code);
      memory.releaseStackStorage(stack);
      throw Object.assign(new Error('Native breed frame load failed'), { nativeCode: call('getRawMemoryErrorState').code });
    }
  }
  function load(owner, path) {
    if (nil(path)) path = owner.field184.field34ac;
    const previous = owner.field178;
    if (!nil(previous)) { destroy(previous, 1); owner.field178 = null; }
    const library = owner.field10;
    owner.field178 = create(owner, path, library);
  }
  return { construct, create, load, destroy };
}
