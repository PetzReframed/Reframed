import {createNativeOptionStorage} from './native-option-storage.js';

export const familyRoomOutlet = Object.freeze([32, 234, 77, 292]);
export const kitchenOutlet = Object.freeze([769, 97, 814, 155]);

function rowString(row, offset) {
  const bytes = row.subarray(offset, offset + 260);
  const end = bytes.indexOf(0);
  return String.fromCharCode(...(end < 0 ? bytes : bytes.subarray(0, end)));
}

export function isOutletLightRow(roomName, row) {
  if (roomName !== 'Family Room' && roomName !== 'Kitchen') return false;
  const file = rowString(row, 0).replaceAll('\\', '/').split('/').pop().toLowerCase();
  return file === 'cat night light.toy' || file === 'paw night light.toy';
}

// Host save rows hold position and identity. Clocks store their mounted
// state separately under the saved toy name and signed Alpo ID.
export function isSavedOutletLight(roomName, row, world) {
  if (!isOutletLightRow(roomName, row)) return false;
  const data = new DataView(row.buffer, row.byteOffset, row.byteLength);
  if (world?.global6658d0) {
    const key = rowString(row, 0x104) + ' ' + data.getInt16(0x20c, true) + "'s Physical";
    const physical = new Uint8Array(1);
    if (createNativeOptionStorage(world).read(world.global6658d0, key, physical, 1, 3, 1)) return physical[0] === 0;
  }
  // Older households can lack the Physical option. Match their draw point
  // against the same half-open rectangle the original update uses to mount.
  const outlet = roomName === 'Family Room' ? familyRoomOutlet : kitchenOutlet;
  const x = (data.getInt32(0x210, true) + data.getInt32(0x218, true)) / 2;
  const y = (data.getInt32(0x214, true) + data.getInt32(0x21c, true)) / 2;
  return x >= outlet[0] && y >= outlet[1] && x < outlet[2] && y < outlet[3];
}
