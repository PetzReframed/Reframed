import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {readFile} from 'node:fs/promises';
import {loadRestoredRoomSet} from '../../web/petz/browser-restored-room-set.js';
import {restoredRoomInventory} from '../../web/petz/native-restored-room-inventory.js';
import {
  createNativeResourceModuleRegistry, installRestoredRoomSet,
  registerNativeResourceModules, setNativeRoomResourceProfile,
} from '../../web/petz/native-texture-resources.js';

const root = new URL('../../resources/restored-rooms/', import.meta.url);
const prefix = '/petz/restored-rooms/';

test('the restored island keeps its verified scenery and the canonical ship across deferred loading and profile changes', {
  skip:!existsSync(new URL('rooms.json',root)) && 'The converted room assets are absent from this checkout.'
}, async () => {
  const set = await loadRestoredRoomSet(async path => {
    assert.ok(path.startsWith(prefix));
    return new Response(await readFile(new URL(path.slice(prefix.length),root)));
  });
  const registry = createNativeResourceModuleRegistry(), host = registry.hostServices;
  const room = set['South Seas Island'], pin = restoredRoomInventory['South Seas Island'];
  const [container,size,sha256] = pin.module, module = {container,size,sha256};
  const ship = {type:'SPR',name:'PIRATESHIP'}, background = {type:'BMP',name:'SOUTHSEAS'};
  const source = Uint8Array.of(19,83,7), original = source.slice();
  registerNativeResourceModules(registry,[{module,resources:[
    {metadata:ship,bytes:null}, {metadata:background,bytes:Uint8Array.of(4)},
  ]}]);

  // An omitted override must still pass verification before any profile installs.
  const archived = room.props.find(row=>row.type==='SPR' && row.name==='PIRATESHIP');
  archived.bytes[0] ^= 1;
  await assert.rejects(installRestoredRoomSet(registry,set), /SHA-256 mismatch/);
  assert.equal(registry.restoredRoomModule('South Seas Island'),null);
  assert.equal(host.findResource(module,'SOUTHSEAS','BMP'),background);
  archived.bytes[0] ^= 1;

  await installRestoredRoomSet(registry,set);
  assert.equal(registry.restoredRoomModule('South Seas Island'),module);
  assert.equal(host.findResource(module,'PIRATESHIP','SPR'),ship);
  assert.throws(()=>host.loadResource(module,ship), /deferred resource/);
  const scenery = host.findResource(module,'SOUTHSEAS','BMP');
  assert.equal(scenery.sha256,pin.bitmap[1]);
  assert.equal(host.findResource(module,'PIRATESHIP','FLH').sha256,pin.props['FLH:PIRATESHIP'][1]);

  registerNativeResourceModules(registry,[{module:{...module},resources:[{metadata:ship,bytes:source}]}]);
  const lease = host.loadResource(module,host.findResource(module,'PIRATESHIP','SPR'));
  assert.deepEqual(host.lockResource(lease),original);
  for (const profile of ['classic','restored']) {
    setNativeRoomResourceProfile(registry,profile);
    assert.equal(host.findResource(module,'PIRATESHIP','SPR'),ship);
    assert.equal(host.findResource(module,'SOUTHSEAS','BMP'),profile==='classic'?background:scenery);
    assert.deepEqual(host.lockResource(lease),original);
  }
  assert.deepEqual(source,original);
  host.freeResource(lease);
  assert.equal(registry.diagnostics().outstandingLoads,0);
});
