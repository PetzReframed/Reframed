import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {NATIVE_FAMILY_ROOM_RESOURCE_INVENTORY} from '../../web/petz/native-family-room-resource-inventory.js';
import {createNativeResourceModuleRegistry, installRestoredFamilyRoomArt, registerNativeResourceModules,
  nativeDeferredResourceRows} from '../../web/petz/native-texture-resources.js';
import {validateRestoredFamilyRoomArt} from '../../web/petz/native-restored-family-room-art.js';
import {loadRestoredFamilyRoomArt} from '../../web/petz/browser-restored-family-room-art.js';

const {resources, ...family} = NATIVE_FAMILY_ROOM_RESOURCE_INVENTORY[0];
const directory = process.env.PETZ_RESTORED_ROOM_ART_DIR;
const parts = ['FIRE', 'LAIR_A', 'LAIR_B', 'SEAT', 'WINDOWA'];

test('Family Room art requires every distinct pinned resource and the canonical original module', async () => {
  const registry = createNativeResourceModuleRegistry();
  const [module] = registerNativeResourceModules(registry, [{module:family, resources:[]}]);
  await assert.rejects(installRestoredFamilyRoomArt(registry, {...family}, []), /foreign Family Room module/);
  const other = createNativeResourceModuleRegistry();
  const [wrong] = registerNativeResourceModules(other, [{module:{...family, size:family.size-1}, resources:[]}]);
  await assert.rejects(installRestoredFamilyRoomArt(other, wrong, []), /original Family Room module/);
  await assert.rejects(installRestoredFamilyRoomArt(registry, module, []), /Incomplete/);
  const row = {type:'FLH', name:'FAMILYROOM_SEAT', bytes:new Uint8Array(52)};
  await assert.rejects(validateRestoredFamilyRoomArt(Array(11).fill(row)), /Invalid/);
  await assert.rejects(validateRestoredFamilyRoomArt(Array(11).fill({...row,name:'FAMILYROOM_RAIN'})), /Invalid/);
  assert.equal(registry.hostServices.findResource(module, row.name, row.type), null);
});

test('restored art survives deferred scene registration and preserves prior handles and leases', {
  skip:!directory && 'Set PETZ_RESTORED_ROOM_ART_DIR to the exported Family Room folder.'
}, async () => {
  const image = await readFile(join(directory, 'FAMILYROOM.jxl'), 'base64');
  const recipe = JSON.parse(await readFile(join(directory, 'FAMILYROOM.json'), 'utf8'));
  const films = [];
  for (const part of parts) {
    const name = 'FAMILYROOM_' + part;
    for (const type of ['SPR','FLH']) {
      const encoded = await readFile(join(directory, name+'.'+type.toLowerCase()), 'base64');
      films.push({name,type,encoded});
    }
  }
  const rows = await loadRestoredFamilyRoomArt(async path => {
    assert.equal(path,'/api/restored-family-room-art');
    return {ok:true,json:async()=>({backdrop:{image,recipe},films})};
  });
  const registry = createNativeResourceModuleRegistry(), h = registry.hostServices;
  const seat = rows.find(r => r.name === 'FAMILYROOM_SEAT' && r.type === 'SPR');
  const original = name => resources.find(r => r.type === 'SPR' && r.name === name);
  const registered = [original(seat.name), original('FAMILYROOM_FIRE'), original('FAMILYROOM_RAIN')].map(metadata =>
    ({metadata, bytes:metadata.name === seat.name ? new Uint8Array(seat.bytes) : null}));
  const [module] = registerNativeResourceModules(registry, [{module:family, resources:registered}]);
  const oldSeat = h.findResource(module, seat.name, seat.type), lease = h.loadResource(module, oldSeat);
  const oldRain = h.findResource(module, 'FAMILYROOM_RAIN', 'SPR');
  const invalid = rows.map(row => ({...row, bytes:new Uint8Array(row.bytes)}));
  invalid.at(-1).bytes[0] ^= 1;
  await assert.rejects(installRestoredFamilyRoomArt(registry, module, invalid), /SHA-256/);
  assert.equal(h.findResource(module, 'FAMILYROOM', 'BMP'), null);
  assert.equal(h.findResource(module, seat.name, seat.type), oldSeat);
  await installRestoredFamilyRoomArt(registry, module, rows);
  const restored = h.findResource(module, seat.name, seat.type);
  await installRestoredFamilyRoomArt(registry, module, rows);
  assert.equal(h.findResource(module, seat.name, seat.type), restored);
  assert.notEqual(restored, oldSeat);
  assert.deepEqual(h.lockResource(lease), new Uint8Array(seat.bytes));
  assert.equal(h.sizeofResource(module, oldSeat), seat.bytes.length);
  assert.equal(h.findResource(module, 'FAMILYROOM_RAIN', 'SPR'), oldRain);
  assert.deepEqual(nativeDeferredResourceRows(registry, family.container).resources, registered.slice(1).map(r=>r.metadata));
  registerNativeResourceModules(registry, [{module:family, resources:registered}]);
  for (const {type, name, bytes} of rows) {
    const resource = h.findResource(module, name, type), expected = new Uint8Array(bytes);
    bytes[0] ^= 1;
    const loaded = h.loadResource(module, resource);
    assert.deepEqual(h.lockResource(loaded), expected);
    h.freeResource(loaded);
  }
  h.freeResource(lease);
  assert.equal(registry.diagnostics().outstandingLoads, 0);
});
