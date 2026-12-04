import {isNativeNurseryBannerTable,isNativeNurseryDownloadTable} from './native-nursery-construction.js';
import { createNativeAreaConstruction, createNativeAreaStorage, NATIVE_AREA_TABLES } from './native-area-construction.js';
import { nativeRuntimeMemoryFor } from '../shared/native-runtime-memory.js';
import { createNativeReferenceLink, NATIVE_REFERENCE_LINK_BASE_VTABLE } from './native-reference-link.js';
import { assignNativeAdoptionReference } from './native-adoption-sprite-construction.js';
import {isNativeFamilyRoomBannerTable,isNativeFamilyRoomDownloadTable} from './native-family-room-construction.js';
import {isNativeEditorBannerTable,isNativeEditorDownloadTable} from './native-editor-area-construction.js';
import {isNativeSceneBannerTable,isNativeSceneDownloadTable} from './native-scene-area-tables.js';

// DownloadArea4afae0..4afc39; embedded SoundAble48b9b0 and XDownload463560.
// ENV Area_Adpt10002610..100026fd, also inlined by its GetSprite export.
const table = address => Object.freeze({ address });
export const NATIVE_DOWNLOAD_AREA_TABLES = Object.freeze({
  root: table(0x5b5a7c), download: table(0x5b5a70), banner: table(0x5b5a60), head: table(0x5b5a50),
  vb: Object.freeze({ address: 0x5b5bb4, field0: -4, field4: 0xc68 }),
});
const environments = new WeakMap(), knownRoots = new WeakSet(), knownBanners = new WeakSet(), knownDownloads = new WeakSet();
export const isNativeAdoptionAreaTable = value => knownRoots.has(value);
export const isNativeDownloadAreaBannerTable = value => value === NATIVE_DOWNLOAD_AREA_TABLES.banner || knownBanners.has(value) || isNativeFamilyRoomBannerTable(value) || isNativeEditorBannerTable(value) || isNativeNurseryBannerTable(value) || isNativeSceneBannerTable(value);
export const isNativeDownloadAreaDownloadTable = value => value === NATIVE_DOWNLOAD_AREA_TABLES.download || knownDownloads.has(value) || isNativeFamilyRoomDownloadTable(value) || isNativeEditorDownloadTable(value) || isNativeNurseryDownloadTable(value) || isNativeSceneDownloadTable(value);
export function nativeAdoptionAreaTables(module) {
    if (module?.container !== 'Area/Adoption Center.env' || module?.sha256 !== '45470f0ea8ee6fce089dea9f974d9d0c94667debed0165b18df5728168b7d1e6') (()=>{throw Error('Native Adoption Area requires verified module.');})();
    let tables = environments.get(module);
    if (!tables) {
      const opaque = rva => Object.freeze({ module, rva });
      tables = { root: opaque(0x5cc0), download: opaque(0x5cb4), banner: opaque(0x5ca4), head: opaque(0x5c94),
        vb: Object.freeze({ module, rva: 0x5df8, field0: -4, field4: 0xc74 }) };
      environments.set(module, tables); knownRoots.add(tables.root); knownBanners.add(tables.banner); knownDownloads.add(tables.download);
    }
    return tables;
}
export function createNativeDownloadAreaConstruction(world) {
  const fail = name => { throw new Error(`Native DownloadArea construction requires ${name}.`); };
  const call = (name, ...args) => {
    if (typeof world[name] !== 'function') fail(name);
    const result = world[name].call(world, ...args); if (result?.then) fail(`synchronous ${name}`); return result;
  };
  const nil = value => value === null || value === 0;
  function allocateEmpty() {
    const owner = call('allocateNativePetConstruction', 1);
    if (!nil(owner)) { nativeRuntimeMemoryFor(owner).bytes(owner).fill(0); return owner; }
    const state = call('getRawMemoryErrorState'); state.parameter = '0'; state.code = 1;
    call('reportRawMemoryDiagnostic', 0x63ac58, 0x640a98, 0x16f, 1);
    throw Object.assign(new Error('Native DownloadArea allocation failed.'), { nativeCode: state.code, parameter: state.parameter });
  }
  function destroySound(sound) {
    sound.field0 = table(0x5ab380);
    for (const offset of [0x24,0x20,0x28]) {
      const name = `field${offset.toString(16)}`, owner = sound[name];
      if (!nil(owner)) { call('destroyNativeDownloadAreaSoundMember', owner, owner.field0, 1); sound[name] = null; }
    }
    sound.field0 = table(0x5aa31c);
    if (!nil(sound.field4)) call('destroyNativeDownloadAreaLibrary', sound.field4, 1);
  }
  function destroyHead(head) {
    const links = createNativeReferenceLink(world); head.field0 = NATIVE_AREA_TABLES.linkHead;
    while (head.field4 !== head) call('unlinkReferenceLink', head.field4, head.field4.field0);
    head.field0 = NATIVE_REFERENCE_LINK_BASE_VTABLE; links.detach(head);
  }
  function construct(area, virtualBase = 1) {
    const heap = nativeRuntimeMemoryFor(area); if (!heap) fail('shared allocation');
    if (area instanceof Uint8Array) area = createNativeAreaStorage(heap, area, 'download');
    let head;
    if (virtualBase !== 0) {
      area.field4 = NATIVE_DOWNLOAD_AREA_TABLES.vb; head = area.fieldc6c;
      head.field8 = head; head.field4 = head; head.field0 = NATIVE_AREA_TABLES.linkHead;
    }
    try { createNativeAreaConstruction(world).construct(area, 0); }
    catch (error) { if (Number.isInteger(error?.nativeCode) && head) destroyHead(head); throw error; }
    const sound = area.fieldae8;
    sound.field0 = table(0x5aa31c); sound.field4 = null; sound.field0 = table(0x5ab380);
    sound.flag18 = 0;
    for (const offset of [0x1c, 0x20, 0x28, 0x24]) sound[`field${offset.toString(16)}`] = 0;
    sound.flag2c = 0; sound.fieldc = 0; sound.field10 = 0; sound.flag14 = 0; sound.field8 = 100;
    area.fieldc1c = null; area.fieldc20 = 0; area.fieldc24 = 0;
    //PetzNew(0) still owns one zeroed byte. Later vector growth preserves it.
    try { area.fieldc1c = allocateEmpty(); }
    catch (error) {
      if (Number.isInteger(error?.nativeCode)) {
        destroySound(sound); createNativeAreaConstruction(world).destroyConstructed(area);
        if (head) destroyHead(head);
      }
      throw error;
    }
    area.fieldc18.field0 = table(0x5b5814);
    const vb = area.field4;
    area.field0 = NATIVE_DOWNLOAD_AREA_TABLES.root;
    sound.field0 = NATIVE_DOWNLOAD_AREA_TABLES.download; area.fieldc18.field0 = NATIVE_DOWNLOAD_AREA_TABLES.banner;
    area[`field${(vb.field4 + 4).toString(16)}`].field0 = NATIVE_DOWNLOAD_AREA_TABLES.head;
    for (const [offset, value] of [[0xc28,0],[0xc2c,0],[0xc30,1],[0xc34,2],[0xc38,0],[0xc3c,0],
      [0xc40,0],[0xc44,5],[0xc48,0],[0xc4c,0],[0xc50,0],[0xc54,0],[0xc58,1],[0xc5c,3],
      [0xc60,0],[0xc64,0],[0xc68,0],[0x65c,0],[0x674,0]]) area[`field${offset.toString(16)}`] = value;
    return area;
  }
  function constructAdoption(raw, module) {
    const tables = nativeAdoptionAreaTables(module);
    const area = createNativeAreaStorage(nativeRuntimeMemoryFor(raw), raw, 'adoption'), head = area.fieldc78;
    area.field4 = tables.vb; head.field8 = head; head.field4 = head; head.field0 = NATIVE_AREA_TABLES.linkHead;
    try { construct(area, 0); }
    catch (error) { if (Number.isInteger(error?.nativeCode)) destroyHead(head); throw error; }
    area.field0 = tables.root; area.fieldae8.field0 = tables.download;
    area.fieldc18.field0 = tables.banner; head.field0 = tables.head;
    if (!world.global66aac0) fail('constructed global66aac0');
    assignNativeAdoptionReference(world.global66aac0, null, world);
    area.fieldc74 = 0;
    if (!world.restoredRoomSet?.['Adoption Center']) {
      area.flag694 = 1;
      area.flag6a9 = 1;
    }
    area.flag9bc = 1;
    area.flag9bd = 1;
    return area;
  }
  return { construct, constructAdoption };
}
