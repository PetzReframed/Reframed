import {restoredRoomInventory} from './native-restored-room-inventory.js';
import {registerNativeSceneAreaTables} from './native-scene-area-tables.js';

export const restoredExclusiveRooms = Object.freeze(Object.keys(restoredRoomInventory)
  .filter(name => restoredRoomInventory[name].sourceModule));
// The closets have fixed commands in the restored Go To menu. The remaining
// names are stock Petz 5 rooms without a Petz 4 counterpart.
const omittedRestoredMenuRows = new Set([
  'Clothes Closet', 'Toy Closet', 'Salon', 'AsianTemple', 'Asian Temple', 'Haunted Mansion', 'Fantasy Castle',
]);
export const omitRestoredMenuRow = name => omittedRestoredMenuRows.has(name);

const byModule = new WeakMap();
const byHead = new WeakMap();

export function restoredAreaTables(name, module) {
  if (byModule.has(module)) return byModule.get(module);
  if (!restoredExclusiveRooms.includes(name) || module.container !== restoredRoomInventory[name].sourceModule[0])
    throw new Error('Restored room tables require their original room module.');
  const transition = name.endsWith('Trn');
  const headOffset = transition ? 0xc84 : 0xc6c;
  const table = role => Object.freeze({module, role});
  const tables = Object.freeze({root: table('area'), download: table('download'), banner: table('banner'),
    head: table('head'), vb: Object.freeze({module, field0: -4, field4: headOffset - 4})});
  registerNativeSceneAreaTables(name, tables);
  byModule.set(module, tables);
  byHead.set(tables.head, {type: 'restored', offset: headOffset, tables, name});
  return tables;
}

export const restoredAreaHead = table => byHead.get(table);

export function restoredTravelName(name) {
  if (name === 'CircusTrn') return 'Gypsy CircusTrn';
  if (name === 'South SeasTrn') return 'South Seas IslandTrn';
  return name;
}

export function restoredTravelLabel(name) {
  if (name === 'Circus') return 'Gypsy Circus';
  if (name === 'South Seas') return 'South Seas Island';
  return name;
}

export function nativeTravelLabel(name) {
  if (name === 'Gypsy Circus') return 'Circus';
  if (name === 'South Seas Island') return 'South Seas';
  return name;
}
