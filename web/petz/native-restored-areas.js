import {NATIVE_AREA_TABLES, createNativeAreaStorage} from './native-area-construction.js';
import {createNativeDownloadAreaConstruction} from './native-download-area-construction.js';
import {createNativeDownloadAreaLoading} from './native-download-area-loading.js';
import {createNativeResourceLibrary} from './native-resource-library.js';
import {createNativeBreedLoadInfo, nativeLoadInfoRows} from './native-breed-load-info.js';
import {restoredExclusiveRooms, restoredAreaTables} from './native-restored-area-tables.js';

export function constructRestoredArea(world, heap, module, name) {
  const tables = restoredAreaTables(name, module);
  const transition = name.endsWith('Trn');
  const raw = world.allocateNativePetConstruction(transition ? 0xc90 : 0xc78);
  heap.bytes(raw).fill(0);
  const area = createNativeAreaStorage(heap, raw, transition ? 'restoredTransition' : 'download');
  const head = transition ? area.fieldc84 : area.fieldc6c;
  area.field4 = tables.vb;
  head.field4 = head;
  head.field8 = head;
  head.field0 = NATIVE_AREA_TABLES.linkHead;
  createNativeDownloadAreaConstruction(world).construct(area, 0);
  area.field0 = tables.root;
  area.fieldae8.field0 = tables.download;
  area.fieldc18.field0 = tables.banner;
  head.field0 = tables.head;
  if (transition) {
    area.fieldc6c = 1;
    area.fieldc74 = 80;
    area.fieldc78 = 40;
  }
  return area;
}

export function registerRestoredAreas(world, heap) {
  const libraries = createNativeResourceLibrary(world);
  const loadInfo = createNativeBreedLoadInfo(world, heap);
  for (const name of restoredExclusiveRooms) {
    const module = world.restoredRoomModule(name);
    const path = '\\Resource\\' + module.container.replaceAll('/', '\\');
    const acquired = world.loadLibraryExA('C:\\Petz' + path, null, 2);
    if (acquired !== module) throw new Error('Could not acquire restored room ' + name);
    const library = libraries.constructSmall(libraries.allocateObject(0x1c), module, null);
    const rows = {field0: null, field4: 0, field8: 0};
    let area;
    try {
      if (!loadInfo.parse(rows, 4, path, library) || !rows.field4)
        throw new Error('Invalid restored room LoadInfo for ' + name);
      area = constructRestoredArea(world, heap, module, name);
      createNativeDownloadAreaLoading(world).initialize(area, nativeLoadInfoRows(rows.field0)[0], library);
    } finally {
      if (rows.field0) world.freeNativePetConstruction(rows.field0);
      if (!area) libraries.deleteLibrary(library, 1);
    }
  }
}
