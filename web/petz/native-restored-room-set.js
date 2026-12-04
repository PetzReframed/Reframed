import {restoredRoomInventory} from './native-restored-room-inventory.js';

export async function verifyRestoredRoomBytes(bytes, pin, label) {
  if (!(bytes instanceof Uint8Array) || bytes.length !== pin[0]) throw Error('Invalid restored room size: ' + label);
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  if (Array.from(digest, byte => byte.toString(16).padStart(2,'0')).join('') !== pin[1]) {
    throw Error('Restored room SHA-256 mismatch: ' + label);
  }
}

// Capture every row before the first await. The registry owns the verified
// copies even when a caller rewrites its room set while verification is pending.
export async function verifyRestoredRoomSet(roomSet) {
  const rooms = Object.entries(restoredRoomInventory);
  if (!roomSet || Object.keys(roomSet).length !== rooms.length) throw Error('Incomplete restored room set.');
  const staged = new Map(), jobs = [];
  for (const [name, inventory] of rooms) {
    const art = Object.hasOwn(roomSet,name) && roomSet[name], props = Object.entries(inventory.props);
    if (!art || art.day?.type !== 'BMP' || art.day.name !== inventory.day ||
        !Array.isArray(art.props) || art.props.length !== props.length) throw Error('Incomplete restored room: ' + name);
    const rows = new Map();
    function capture(row,pin) {
      const {type, name:stem, bytes:input} = row, key = type + ':' + stem;
      if (!pin || rows.has(key) || typeof type !== 'string' || typeof stem !== 'string' ||
          !(input instanceof Uint8Array) || input.length !== pin[0]) throw Error('Invalid restored room resource: ' + key);
      const resource = Object.freeze({type, name:stem, language:'1033', offset:null, size:pin[0], sha256:pin[1],
        container:(inventory.module ?? inventory.sourceModule)[0], restored:'Petz 4 ' + name});
      const bytes = new Uint8Array(input);
      rows.set(key, {resource, bytes});
      jobs.push({bytes, pin, label:name + '/' + key});
    }
    capture(art.day,inventory.bitmap);
    for (const row of art.props) {
      const key = row.type + ':' + row.name;
      capture(row, Object.hasOwn(inventory.props,key) && inventory.props[key]);
    }
    if (inventory.surface) {
      if (art.surface?.type !== 'SRF' || art.surface.name !== inventory.day) throw Error('Missing restored surface map: ' + name);
      capture(art.surface,inventory.surface);
    } else if (art.surface !== undefined) throw Error('Unexpected restored surface map: ' + name);
    const extras = Object.keys(inventory.extra ?? {});
    if (inventory.extra) {
      if (!Array.isArray(art.resources) || art.resources.length !== extras.length) throw Error('Incomplete room module: ' + name);
      for (const row of art.resources) {
        const key = row.type + ':' + row.name;
        capture(row, Object.hasOwn(inventory.extra,key) && inventory.extra[key].raw);
      }
    } else if (art.resources !== undefined) throw Error('Unexpected room module: ' + name);
    if (rows.size !== extras.length + props.length + 1 + Number(Boolean(inventory.surface))) throw Error('Incomplete restored room: ' + name);
    staged.set(name,rows);
  }
  for (const {bytes,pin,label} of jobs) await verifyRestoredRoomBytes(bytes,pin,label);
  return staged;
}
