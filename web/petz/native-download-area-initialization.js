import {isNativeSceneAreaTable} from './native-scene-area-tables.js';
import {createNativeSceneAreaVirtuals} from './native-scene-area-virtuals.js';
import {isNativeNurseryAreaTable} from './native-nursery-construction.js';
import {createNativeNurseryInitialization} from './native-nursery-initialization.js';
import { nativeRuntimeMemoryFor } from '../shared/native-runtime-memory.js';
import { createNativeHeapRecordViews } from './native-actor-storage.js';
import { createNativeResourceLibrary } from './native-resource-library.js';
import { createNativeLoadStringA } from './native-load-string.js';
import { createNativeSoundStartup } from './native-sound-startup.js';
import { createNativeBannerLoading } from './native-banner-loading.js';
import { createNativeAreaSurfaceMap } from './native-area-surface-map.js';
import { createNativeAreaRegistration } from './native-area-registration.js';
import { createNativeHostInitialization } from './native-host-initialization.js';
import { createNativeHostSavedObjects } from './native-host-saved-objects.js';
import { NATIVE_DOWNLOAD_AREA_TABLES, isNativeAdoptionAreaTable } from './native-download-area-construction.js';
import { createNativeAreaInitialization } from './native-area-initialization.js';
import { createNativeAdoptionAreaInitialization } from './native-adoption-area-initialization.js';
import {isNativeFamilyRoomAreaTable} from './native-family-room-construction.js';
import {createNativeFamilyRoomInitialization} from './native-family-room-initialization.js';
import {isNativeEditorAreaTable} from './native-editor-area-construction.js';

// DownloadArea::RealInitArea4b0060..4b0285, with the recovered ENV+f4 override.
export function createNativeDownloadAreaInitialization(world) {
  const fail = name => { throw new Error(`Native DownloadArea initialization requires ${name}.`); };
  const call = (name, ...args) => {
    if (typeof world[name] !== 'function') fail(name);
    const result = world[name].call(world, ...args); if (result?.then) fail(`synchronous ${name}`); return result;
  };
  const use = (name, fallback, ...args) => world[name] === undefined ? fallback(...args) : call(name, ...args);
  const nil = value => value === null || value === 0;
  function invoke(area, captured, slot, ...args) {
    if (world.invokeNativeDownloadAreaVirtual !== undefined) return call('invokeNativeDownloadAreaVirtual', area, captured, slot, ...args);
    if (captured !== NATIVE_DOWNLOAD_AREA_TABLES.root && !isNativeAdoptionAreaTable(captured) && !isNativeFamilyRoomAreaTable(captured) && !isNativeEditorAreaTable(captured) && !isNativeNurseryAreaTable(captured) && !isNativeSceneAreaTable(captured)) fail('captured DownloadArea table');
    if (slot === 0x4c) return createNativeAreaInitialization(world).maximum(area, ...args);
    if (slot === 0x34) return createNativeAreaInitialization(world).rectangle(area, ...args);
    if (slot === 0xc) return createNativeHostSavedObjects(world).load(area);
    if (slot === 0xf4 && captured === NATIVE_DOWNLOAD_AREA_TABLES.root) return;
    if (slot === 0xf4 && isNativeEditorAreaTable(captured)) return;
    if (slot === 0xf4 && isNativeAdoptionAreaTable(captured)) return createNativeAdoptionAreaInitialization(world).configureRegions(area);
    if (slot === 0xf4 && isNativeSceneAreaTable(captured)) return createNativeSceneAreaVirtuals(world).invoke(area, captured, slot, ...args);
    if (slot === 0xf4 && isNativeNurseryAreaTable(captured)) return createNativeNurseryInitialization(world).configureRegions(area);
    if (slot === 0xf4 && isNativeFamilyRoomAreaTable(captured)) return createNativeFamilyRoomInitialization(world).configureRegions(area);
    return call('invokeUnknownNativeDownloadAreaVirtual', area, captured, slot, ...args);
  }
  function initialize(area, transition = false) {
    const heap = nativeRuntimeMemoryFor(area); if (!heap) fail('shared Area allocation');
    const supplied = call('getNativeDownloadAreaInitializationScratch', area, 0x20c), owner = nativeRuntimeMemoryFor(supplied);
    const owned = owner === null || owner === undefined;
    if (owned && (!(supplied instanceof Uint8Array) || supplied.length < 0x20c)) fail('0x20c automatic bytes');
    if (!owned && (owner !== heap || heap.bytes(supplied).length < 0x20c)) fail('automatic bytes in Area heap');
    const raw = owned ? heap.registerStackStorage(supplied) : supplied;
    try { const result = initializeBody(area, raw, transition); if (owned) heap.releaseStackStorage(raw); return result; }
    catch (error) { if (owned && Number.isInteger(error?.nativeCode)) heap.releaseStackStorage(raw); throw error; }
  }
  function initializeBody(area, raw, transition) {
    const heap = nativeRuntimeMemoryFor(area);
    const bytes = heap.bytes(raw);
    const views = createNativeHeapRecordViews(heap, raw), name = bytes.subarray(8, 0x108), path = bytes.subarray(0x108);
    name.fill(0); path.fill(0, 0, 260);
    const library = area.fieldaec;
    const handles = nil(library) ? world.global663324 : createNativeResourceLibrary(world).handles(library);
    if (handles === undefined) fail('global663324 default module vector');
    const pointerHeap = nativeRuntimeMemoryFor(handles);
    const modules = pointerHeap ? pointerHeap.pointerWords(handles) : handles;
    const loaded = use('loadNativeDownloadAreaString', (module, id, output, size) => createNativeLoadStringA(world).loadStringA(module, id, output, size), modules[0], 1002, name, 256);
    if (loaded <= 0) name[0] = 0;
    function format(prefix, suffix) {
      let at = 0x108;
      const put = byte => { if (at >= bytes.length) fail('reached sprintf byte backing'); bytes[at++] = byte; };
      const literal = text => { for (const ch of text) put(ch.charCodeAt(0)); };
      const copyName = () => { for (let i = 0; ; i++) { if (i >= name.length) fail('terminated Area name'); const byte = name[i]; if (!byte) break; put(byte); } };
      literal('\\Art\\Sprites\\Area\\'); copyName(); literal('\\'); literal(prefix); copyName(); literal(suffix); put(0);
      return path;
    }
    const sound = area.fieldae8, soundActor = { execution: sound, backing: sound.backing };
    heap.bindView(soundActor, heap.owner(sound));
    use('loadNativeDownloadAreaSounds', (owner, value) => createNativeSoundStartup(owner, world).load(value), soundActor, format('Sounds_Area_', '.txt'));
    if (!transition) {
      const banner = area.fieldc18;
      use('loadNativeDownloadAreaBanner', (owner, member, table, value, output) => createNativeBannerLoading(world).loadNativeDownloadAreaBanner(owner, member, table, value, output),
        area, banner, banner.field0, format('BEvent_', '.txt'), createNativeHeapRecordViews(heap, area).record(0xc1c, 12));
      format('', '.srf');
      const allocation = call('allocateNativePetConstruction', 0x20);
      if (nil(allocation)) {
        const state = call('getRawMemoryErrorState'); state.parameter = '32'; state.code = 1;
        call('reportRawMemoryDiagnostic', 0x63ac58, 0x640a98, 0x16f, 1);
        throw Object.assign(new Error('Native SurfaceMap allocation failed.'), { nativeCode: state.code, parameter: state.parameter });
      }
      heap.bytes(allocation).fill(0);
      let map;
      try { map = use('constructNativeDownloadAreaSurfaceMap', (owner, value, libraries) => createNativeAreaSurfaceMap(world).construct(owner, value, libraries), allocation, path, area.fieldaec); }
      catch (error) { if (Number.isInteger(error?.nativeCode)) call('freeNativePetConstruction', allocation); throw error; }
      area.fieldc28 = map;
    }
    const rect = world.global66a0c8; if (!rect) fail('live global66a0c8 rectangle');
    if (rect.field0 >= rect.field8 || rect.field4 >= rect.fieldc) {
      const table = area.field0, width = views.record(4, 4), height = views.record(0, 4);
      width.field0 = 0x7fffffff; height.field0 = 0x7fffffff;
      invoke(area, table, 0x4c, width, height);
      const x = width.field0, y = height.field0;
      rect.field0 = 0; rect.field4 = 0; rect.field8 = x; rect.fieldc = y;
      invoke(area, area.field0, 0x34, "DownloadArea's AreaRect", rect);
    }
    use('registerNativeDownloadArea', owner => createNativeAreaRegistration(world).add(world.global66a810, owner), area);
    use('initializeNativeDownloadAreaHost', owner => createNativeHostInitialization(owner, world).init(owner, 3, 0, 0), area);
    invoke(area, area.field0, 0xf4);
    if (!transition) invoke(area, area.field0, 0xc);
  }
  return { initialize };
}
