import {isNativeSceneAreaTable} from './native-scene-area-tables.js';
import {createNativeSceneAreaVirtuals} from './native-scene-area-virtuals.js';
import {isNativeNurseryAreaTable} from './native-nursery-construction.js';
import {createNativeNurseryInitialization} from './native-nursery-initialization.js';
import { nativeRuntimeMemoryFor } from '../shared/native-runtime-memory.js';
import { createNativeResourceLibrary } from './native-resource-library.js';
import { createNativeLoadStringA } from './native-load-string.js';
import { NATIVE_DOWNLOAD_AREA_TABLES, isNativeDownloadAreaDownloadTable, isNativeAdoptionAreaTable } from './native-download-area-construction.js';
import { createNativeDownloadAreaInitialization } from './native-download-area-initialization.js';
import { createNativeAdoptionAreaInitialization } from './native-adoption-area-initialization.js';
import {isNativeFamilyRoomAreaTable} from './native-family-room-construction.js';
import {createNativeFamilyRoomInitialization} from './native-family-room-initialization.js';
import {isNativeEditorAreaTable} from './native-editor-area-construction.js';
import {createNativeEditorAreaInitialization} from './native-editor-area-initialization.js';

// InitDownload4635d0 captures secondary+4. DoInitDownload4b0290 borrows its
// library, copies LoadInfo in forward DWORD order, builds paths, then calls+30.
export function createNativeDownloadAreaLoading(world) {
  const fail = name => { throw new Error(`Native DownloadArea loading requires ${name}.`); };
  const call = (name, ...args) => {
    if (typeof world[name] !== 'function') fail(name);
    const result = world[name].call(world, ...args); if (result?.then) fail(`synchronous ${name}`); return result;
  };
  function doInitialize(area, loadInfo, library) {
    const heap = nativeRuntimeMemoryFor(area); if (!heap) fail('shared Area allocation');
    const supplied = call('getNativeDownloadAreaLoadingScratch', area, 0x34), owner = nativeRuntimeMemoryFor(supplied);
    const owned = owner === null || owner === undefined;
    if (owned && (!(supplied instanceof Uint8Array) || supplied.length < 0x34)) fail('0x34 automatic bytes');
    if (!owned && (owner !== heap || heap.bytes(supplied).length < 0x34)) fail('automatic bytes in Area heap');
    const scratch = owned ? heap.registerStackStorage(supplied) : supplied;
    try { const result = doInitializeBody(area, loadInfo, library, scratch); if (owned) heap.releaseStackStorage(scratch); return result; }
    catch (error) { if (owned && Number.isInteger(error?.nativeCode)) heap.releaseStackStorage(scratch); throw error; }
  }
  function doInitializeBody(area, loadInfo, library, scratch) {
    const heap = nativeRuntimeMemoryFor(area);
    //4635f0 deliberately replaces the borrowed pointer without releasing it.
    area.fieldaec = library;
    const source = heap.bytes(loadInfo), target = heap.bytes(area);
    const input = new DataView(source.buffer, source.byteOffset, source.byteLength);
    const output = new DataView(target.buffer, target.byteOffset, target.byteLength);
    for (let i = 0; i < 0x430; i += 4) output.setUint32(0x228 + i, input.getUint32(i, true), true);
    const currentLibrary = area.fieldaec;
    const handles = currentLibrary === null || currentLibrary === 0 ? world.global663324 : createNativeResourceLibrary(world).handles(currentLibrary);
    if (handles === undefined) fail('global663324 default modules');
    const modules = nativeRuntimeMemoryFor(handles)?.pointerWords(handles) ?? handles;
    const name = heap.bytes(scratch);
    const length = world.loadNativeDownloadAreaString === undefined ? createNativeLoadStringA(world).loadStringA(modules[0], 1002, name, 50) : call('loadNativeDownloadAreaString', modules[0], 1002, name, 50);
    if (length <= 0) name[0] = 0;
    function path(offset, suffix) {
      let at = offset;
      const put = byte => { if (at >= target.length) fail('reached sprintf byte backing'); target[at++] = byte; };
      const literal = value => { for (const c of value) put(c.charCodeAt(0)); };
      const text = () => { for (let i=0; ;i++) { if(i >= name.length) fail('terminated Area name'); if(!name[i]) break; put(name[i]); } };
      literal('\\Art\\Sprites\\Area\\'); text(); literal('\\'); text(); literal(suffix); put(0);
    }
    path(0x6aa, '.bmp');
    if (target[0x694]) path(0x7ae, 'n.bmp');
    if (target[0x6a9]) path(0x8b2, 'r.bmp');
    const table = area.field0;
    if (world.invokeNativeDownloadAreaLoadingVirtual !== undefined) return call('invokeNativeDownloadAreaLoadingVirtual', area, table, 0x30);
    if (table === NATIVE_DOWNLOAD_AREA_TABLES.root) return createNativeDownloadAreaInitialization(world).initialize(area);
    if (isNativeSceneAreaTable(table)) return createNativeSceneAreaVirtuals(world).invoke(area, table, 0x30);
    if (isNativeNurseryAreaTable(table)) return createNativeNurseryInitialization(world).initialize(area);
    if (isNativeFamilyRoomAreaTable(table)) return createNativeFamilyRoomInitialization(world).initialize(area);
    if (isNativeEditorAreaTable(table)) return createNativeEditorAreaInitialization(world).initialize(area);
    if (isNativeAdoptionAreaTable(table)) return createNativeAdoptionAreaInitialization(world).initialize(area);
    return call('invokeUnknownNativeDownloadAreaLoadingVirtual', area, table, 0x30);
  }
  function initialize(area, loadInfo, library) {
    const member = area.fieldae8, captured = member.field0;
    if (!isNativeDownloadAreaDownloadTable(captured)) return call('invokeUnknownNativeDownloadVirtual', member, captured, 4, loadInfo, library);
    return doInitialize(area, loadInfo, library);
  }
  return { initialize, doInitialize };
}
