import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {readFile} from 'node:fs/promises';
import {loadRestoredRoomSet} from '../../web/petz/browser-restored-room-set.js';
import {restoredRoomInventory} from '../../web/petz/native-restored-room-inventory.js';
import {createNativeResourceModuleRegistry, installRestoredRoomSet, registerNativeResourceModules, prepareRestoredRoomSet, setNativeRoomResourceProfile}
  from '../../web/petz/native-texture-resources.js';

const root = new URL('../../resources/restored-rooms/', import.meta.url);
const prefix = '/petz/restored-rooms/';
const present = existsSync(new URL('rooms.json', root));

test('the restored room loader rejects a missing first resource and the registry rejects an incomplete set', async () => {
  const registry = createNativeResourceModuleRegistry();
  await assert.rejects(installRestoredRoomSet(registry, {}), /Incomplete restored room set/);
  let calls = 0;
  await assert.rejects(loadRestoredRoomSet(async () => {
    calls++;
    return new Response(null, {status:404});
  }, {retryDelays: [0, 0]}), /HTTP 404/);
  assert.equal(calls, 2, '404 fails immediately without retrying either parallel startup file');

  let transientCalls = 0;
  await assert.rejects(loadRestoredRoomSet(async () => {
    transientCalls++;
    return new Response(null, {status:503});
  }, {retryDelays: [0, 0]}), /HTTP 503/);
  assert.ok(transientCalls >= 3, '503 retries across retryDelays before rejecting');
});

test('the shipped rooms open with their verified backdrops, props and surface maps', {
  skip:!present && 'The converted room assets are absent from this checkout.'
}, async () => {
  const requested = new Set();
  const set = await loadRestoredRoomSet(async path => {
    assert.ok(path.startsWith(prefix));
    assert.ok(!requested.has(path), path);
    requested.add(path);
    return new Response(await readFile(new URL(path.slice(prefix.length),root)));
  });
  const index = JSON.parse(await readFile(new URL('rooms.json',root),'utf8'));
  assert.deepEqual(Object.keys(set).sort(),index.map(r=>r.room).sort());
  assert.equal(index.length,17);
  assert.equal(index.filter(r=>r.surface).length,9);
  assert.equal(index.reduce((sum,r)=>sum+r.films.length,0),44);
  for (const row of index) {
    const art = set[row.room];
    assert.equal(art.day.name,row.backdrop);
    assert.deepEqual(art.props.map(p=>p.type+':'+p.name).sort(),
      row.films.flatMap(name=>['SPR:'+name,'FLH:'+name]).sort());
    assert.equal(art.surface?.name,row.surface);
  }

  const registry = createNativeResourceModuleRegistry(), host = registry.hostServices;
  const pin = restoredRoomInventory['Adoption Center'].module;
  const module = {container:pin[0],size:pin[1],sha256:pin[2]};
  const native = [{metadata:{type:'BMP',name:'ADOPTIONCENTER'},bytes:Uint8Array.of(7)}];
  registerNativeResourceModules(registry,[{module,resources:native}]);
  const old = host.findResource(module,'ADOPTIONCENTER','BMP'), lease = host.loadResource(module,old);
  const corrupt = set['Wild WestTrn'].surface.bytes;
  corrupt[0] ^= 1;
  await assert.rejects(installRestoredRoomSet(registry,set), /SHA-256 mismatch/);
  assert.equal(host.findResource(module,'ADOPTIONCENTER','BMP'),old);
  assert.equal(registry.restoredRoomModule('Toy Closet'),null);
  corrupt[0] ^= 1;
  await prepareRestoredRoomSet(registry,set);
  assert.equal(host.findResource(module,'ADOPTIONCENTER','BMP'),old);
  assert.equal(registry.restoredRoomModule('Toy Closet'),null);
  setNativeRoomResourceProfile(registry,'restored');
  assert.equal(registry.restoredRoomModule('Adoption Center'),module);
  for (const stem of ['ADPT','ADPTDOOR','ADPTICON_CATF','ADPTICON_CATM','ADPTICON_DOGF','ADPTICON_DOGM']) {
    const resource = host.findResource(module,stem,'SPR');
    assert.equal(resource?.sha256,restoredRoomInventory['Adoption Center'].props['SPR:'+stem][1]);
  }
  assert.equal(registry.restoredRoomModule('missing'),null);
  const originals = Object.entries(restoredRoomInventory).filter(([,pin])=>pin.sourceModule);
  assert.equal(originals.length,7);
  let recordings = 0;
  for (const [name,pin] of originals) {
    const handle = registry.restoredRoomModule(name), [container,size,sha256] = pin.sourceModule;
    assert.deepEqual(handle,{container,size,sha256});
    const room = set[name];
    for (const row of [room.day,room.surface,...room.props,...room.resources]) {
      const resource = host.findResource(handle,row.name,row.type);
      assert.equal(resource.container,container);
      const loaded = host.loadResource(handle,resource);
      assert.deepEqual(host.lockResource(loaded),row.bytes);
      host.freeResource(loaded);
      if (row.type==='WAV') recordings++;
    }
    assert.equal(host.findResource(handle,1003,10).type,'10');
    assert.equal(host.findResource(handle,63,6).type,'6');
  }
  assert.equal(recordings,80);
  const circus = registry.restoredRoomModule('Gypsy CircusTrn');
  assert.equal(host.findResource(circus,'ORGAN01','WAV').sha256,
    '8326387bd8597e514c776ab21fe10562e6cc0e2699364733f73400ef371b20cb');
  assert.equal(host.lockResource(lease)[0],7);
  host.freeResource(lease);
  assert.notEqual(host.findResource(module,'ADOPTIONCENTER','BMP'),old);
  assert.equal(host.findResource(module,'ADOPTIONCENTER','SRF').sha256,restoredRoomInventory['Adoption Center'].surface[1]);

  // The Kitchen's first scene packet can arrive after profile installation.
  const kitchen = restoredRoomInventory.Kitchen.module;
  const scene = {container:kitchen[0],size:kitchen[1],sha256:kitchen[2]};
  assert.throws(()=>registerNativeResourceModules(registry,[{module:{...scene,size:1},resources:[]}]), /original module/);
  registerNativeResourceModules(registry,[{module:scene,resources:[]}]);
  const sink = set.Kitchen.props.find(row=>row.name==='KITCHEN_SINK' && row.type==='SPR');
  const before = sink.bytes[0];
  sink.bytes[0] ^= 1;
  const restoredSink = host.loadResource(scene,host.findResource(scene,sink.name,sink.type));
  assert.equal(host.lockResource(restoredSink)[0],before);
  const restoredResource=host.findResource(scene,sink.name,sink.type);
  setNativeRoomResourceProfile(registry,'classic');
  assert.equal(registry.restoredRoomModule('Toy Closet'),null);
  assert.equal(host.findResource(scene,sink.name,sink.type),null);
  assert.equal(host.findResource(module,'ADOPTIONCENTER','BMP'),old);
  assert.equal(host.sizeofResource(scene,restoredResource),sink.bytes.length);
  assert.equal(host.lockResource(restoredSink)[0],before);
  setNativeRoomResourceProfile(registry,'restored');
  assert.equal(host.findResource(scene,sink.name,sink.type),restoredResource);
  host.freeResource(restoredSink);
  assert.equal(registry.diagnostics().outstandingLoads,0);
});
