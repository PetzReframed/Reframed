import { nativeRuntimeMemoryFor } from '../shared/native-runtime-memory.js';
import { createNativeHeapRecordViews } from './native-actor-storage.js';
import { createNativeResourceLibrary } from './native-resource-library.js';

// ENV GetSprite10003305/10003326 share the same eight-byte XDownload object.
// Its InitDownload4635d0 dispatches +4 to4635f0, which only stores the library.
const tables = new WeakMap(), known = new WeakSet();
const base = Object.freeze({ address: 0x5aa31c });
const digest = '45470f0ea8ee6fce089dea9f974d9d0c94667debed0165b18df5728168b7d1e6';
export function createNativeAdoptionDownloadObjects(world) {
  const fail = detail => { throw new Error(`Native Adoption download object requires ${detail}.`); };
  const call = (name, ...args) => {
    if (typeof world[name] !== 'function') fail(name);
    const result = world[name].call(world, ...args); if (result?.then) fail(`synchronous ${name}`); return result;
  };
  function table(module) {
    if (module?.container !== 'Area/Adoption Center.env' || module.sha256 !== digest) fail('verified canonical ENV module');
    if (!tables.has(module)) { const value = Object.freeze({ module, rva: 0x6114 }); tables.set(module, value); known.add(value); }
    return tables.get(module);
  }
  function construct(raw, module) {
    const heap = nativeRuntimeMemoryFor(raw); if (!heap || heap.bytes(raw).length !== 8) fail('actual eight-byte allocation');
    const targetTable = table(module), views = createNativeHeapRecordViews(heap, raw);
    views.pointers.add(0); views.pointers.add(4);
    const target = views.record(0,8); target.field0 = base; target.field4 = null; target.field0 = targetTable; return target;
  }
  function initialize(target, loadInfo, library) {
    const captured = target.field0;
    if (!known.has(captured)) return call('invokeUnknownNativeDownloadVirtual', target, captured, 4, loadInfo, library);
    target.field4 = library;
  }
  function getSprite(module, loadInfo, library) {
    table(module);
    const heap = nativeRuntimeMemoryFor(loadInfo); if (!heap) fail('live LoadInfo storage');
    const bytes = heap.bytes(loadInfo), selector = new DataView(bytes.buffer,bytes.byteOffset,bytes.length).getUint32(0x308,true);
    if (selector < 1 || selector > 4) fail('auxiliary selector1 through4');
    const raw = call('allocateNativePetConstruction',8);
    if (raw === null || raw === 0) {
      const state = call('getRawMemoryErrorState'); state.code=1; state.parameter='8';
      call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);
      throw Object.assign(new Error('Native auxiliary download allocation failure.'),{nativeCode:state.code,parameter:state.parameter});
    }
    nativeRuntimeMemoryFor(raw).bytes(raw).fill(0);
    const target = construct(raw,module); initialize(target,loadInfo,library); return target;
  }
  function destroy(target, flags=0) {
    const captured = target.field0;
    if (!known.has(captured)) return call('invokeUnknownNativeDownloadVirtual',target,captured,0,flags);
    target.field0 = base;
    const library = target.field4;
    if (library !== null && library !== 0) {
      if (world.deleteNativeAdoptionDownloadLibrary === undefined) createNativeResourceLibrary(world).deleteLibrary(library,1);
      else call('deleteNativeAdoptionDownloadLibrary',library,1);
      target.field4 = null;
    }
    if (flags & 1) call('freeNativePetConstruction',nativeRuntimeMemoryFor(target).owner(target));
    return target;
  }
  return { construct, initialize, getSprite, destroy };
}
