import assert from 'node:assert/strict';
import test from 'node:test';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeAlpoIdAllocation} from '../../web/petz/native-alpo-id-allocation.js';
import {createNativeAreaConstruction} from '../../web/petz/native-area-construction.js';
import {createNativeBeachConstruction, nativeBeachTables, NATIVE_BEACH_MODULE_SHA256} from '../../web/petz/native-beach-construction.js';
import {createNativeBeachProps} from '../../web/petz/native-beach-props.js';
import {createNativeFilmstripFrames} from '../../web/petz/native-filmstrip-frames.js';
import {initializeNativeFilmstripCache} from '../../web/petz/native-filmstrip-loading.js';
import {createNativeSceneAreaVirtuals} from '../../web/petz/native-scene-area-virtuals.js';
import {authoredNativeFilmstripGroups} from './authored-native-filmstrip.js';

test('authored Beach entry loads its temporary props and starts a fresh wave on return', () => {
  const heap = createNativeRuntimeMemory({allocateBytes: size => new Uint8Array(size)});
  const module = {container: 'Area/Beach.env', sha256: NATIVE_BEACH_MODULE_SHA256};
  const frame = (left, top, width, height) => ({left, top, width, height});
  const resources = new Map([
    ['BEACHCLOUDS', [['Cloud1A', [frame(0, 0, 9, 4)]], ['Cloud2A', [frame(-2, 0, 11, 5)]]]],
    ['BEACHPLANES', [['planeright', [frame(-3, -2, 13, 5)]], ['planeleft', [frame(2, -2, 13, 5)]]]],
    ['BEACHWAVES', [['PropA', [frame(-4, -2, 8, 4), frame(-6, -3, 12, 6), frame(-3, -1, 6, 2)]]]],
  ].map(([name, groups]) => [name, {name, bytes: authoredNativeFilmstripGroups(groups)}]));
  const manager = {field4: {fieldc: null}, field34: [], field38: 0, field4c: null, field50: 0, field54: 0};
  const shell = {flag18: 0, flag2b: 0, flag2d: 0, field38: '', field378: 0, field4fc: 3, field518: module,
    field2ac: {left: 0, top: 0, right: 1024, bottom: 700}};
  const loaded = [], released = [], toyRequests = [];
  // Gulls, then Crab/shell/toy choices and the wave group for each visit.
  const draws = [33, 30, 30, 0, 0, 30, 30, 1, 0];
  const world = {
    ...heap.hostServices,
    global66a810: manager,
    global66a094: null,
    getShlGlobals: () => shell,
    getShell: () => shell,
    getScriptCallbackGlobals: () => shell,
    getAlpoInitializationRegistry: () => ({actors: manager.field4c ?? [], count: manager.field50, minimumId: 100}),
    getReservedAlpoInitializationIds: () => ({entries: [], count: 0}),
    resolveReferenceLinkHead: (actor, offset) => actor.execution[`field${offset.toString(16)}`],
    getNativeAreaConstructionScratch: () => new Uint8Array(52),
    getNativeBeachLifecycleStackBytes: (_area, size) => new Uint8Array(size),
    getNativeBeachPropsStackBytes: (_actor, size) => new Uint8Array(size),
    getNativeFilmstripStackBytes: size => new Uint8Array(size),
    getRawMemoryErrorState: () => ({code: 0, parameter: '', previousCode: 0}),
    mapNativeLoadInfoId: id => createNativeAlpoIdAllocation(null, world).getUniqueId(id),
    nextRandom() { assert.ok(draws.length, 'unexpected Beach RNG draw'); return draws.shift() * 4; },
    findResource(owner, name, type) {
      assert.equal(owner, module);
      assert.equal(type.toLowerCase(), 'spr');
      const resource = resources.get(name.toUpperCase());
      assert.ok(resource, name);
      return resource;
    },
    sizeofResource: (_owner, resource) => resource.bytes.length,
    loadResource(_owner, resource) { loaded.push(resource.name); return resource; },
    lockResource: resource => resource.bytes,
    freeResource: resource => released.push(resource.name),
    loadNativeBeachToy(type, path, selector) {
      assert.deepEqual([type, selector], [2, 0]);
      toyRequests.push(new TextDecoder().decode(path.subarray(0, -1)));
      return null;
    },
    updateInitGasGuage() {},
    notifyNativeAlpoDestruction4cefd0() {},
    removeNativeSceneActorGraphics() {},
    dispatchNativeAlpoDrawPoint(_actor, _table, slot) { assert.ok(slot === 0x4c || slot === 0x208); },
  };
  initializeNativeFilmstripCache(world, heap);
  const area = createNativeBeachConstruction(world).construct(world.allocateNativePetConstruction(0xcb4), module);
  const crib = createNativeAreaConstruction(world).constructCrib(world.allocateNativePetConstruction(0xaf4));
  crib.field32a.set(new TextEncoder().encode('Crib\0'));
  manager.field34 = [{fieldc: area}, {fieldc: crib}];
  manager.field38 = 2;

  // Four 256-pixel columns cover the authored room even when the saver client is wider.
  const map = heap.registerStaticStorage(new Uint8Array(32));
  const horizon = heap.registerStaticStorage(new Uint8Array(16));
  const height = new DataView(horizon.buffer);
  for (let column = 0; column < 4; column++) height.setInt32(column * 4, 310 + column, true);
  new DataView(map.buffer).setInt32(0x10, 4, true);
  new DataView(map.buffer).setInt32(0x14, 256, true);
  heap.writePointer(map, 0x18, horizon);
  area.fieldc28 = map;

  const tables = nativeBeachTables(module), dispatcher = createNativeSceneAreaVirtuals(world);
  const props = createNativeBeachProps(world), frames = createNativeFilmstripFrames(world);
  const occupants = scene => heap.pointerWords(scene.field110).slice(0, scene.field114).filter(Boolean).map(actor => heap.token(actor));
  const slots = ['fieldc94', 'fieldc98', 'fieldc9c', 'fieldca0'];
  function visit() {
    manager.field4.fieldc = world.global66a820 = area;
    dispatcher.invoke(area, area.field0, 0x8c);
    const actors = slots.map(slot => area[slot]);
    const tokens = actors.map(actor => heap.token(actor));
    const states = actors.map(actor => actor.execution), films = states.map(state => state.field3c24);
    assert.equal(new Set(tokens).size, 4);
    assert.deepEqual(states.map(state => state.field0), [tables.cloud, tables.cloud, tables.plane, tables.wave]);
    assert.deepEqual(states.map(state => state.field3694), [1000, 1001, 1002, 1003]);
    assert.deepEqual(heap.pointerWords(manager.field4c).slice(0, manager.field50).map(actor => heap.token(actor)), tokens);
    assert.deepEqual(occupants(crib), tokens);
    assert.deepEqual(occupants(area), []);
    assert.ok(films.every(film => film.fieldc === 1));
    assert.equal(films[0].field148, films[1].field148);
    assert.equal(films[0].field148.field0, 2);
    for (const [i, names] of [['Cloud1A', 'Cloud2A'], ['Cloud1A', 'Cloud2A'], ['planeright', 'planeleft'], ['PropA']].entries()) {
      assert.deepEqual(names.map(name => frames.find(films[i], name)), names.map((_, index) => index));
    }

    const wave = states[3];
    assert.deepEqual([wave.field3acc, wave.field3c64, wave.field3b6c], [0x24, 1, -50000]);
    props.invoke(actors[3], tables.wave, 0x2dc, 1);
    assert.deepEqual(occupants(crib), tokens.slice(0, 3));
    assert.deepEqual(occupants(area), tokens.slice(3));
    assert.deepEqual([wave.field140, wave.field144, wave.field148, wave.field14c, wave.field3ca8], [-4, -2, 4, 2, 1]);

    const sharedData = films.map(film => film.field148);
    dispatcher.invoke(area, area.field0, 0x90);
    assert.deepEqual(slots.map(slot => area[slot]), Array(4).fill(null));
    assert.equal(manager.field50, 0);
    assert.deepEqual(occupants(crib), []);
    assert.deepEqual(occupants(area), []);
    for (const owner of [...actors, ...films]) assert.throws(() => heap.bytes(owner), /has not been freed/);
    assert.ok(sharedData.every(data => data.field0 === 0 && data.field88 === 0));
    assert.deepEqual(heap.stackDiagnostics(), {frames: 0, bytes: 0});
    manager.field4.fieldc = world.global66a820 = null;
    return actors;
  }

  const first = visit();
  shell.field2ac.right = 2560;
  shell.field2ac.bottom = 1440;
  const second = visit();
  assert.equal(dispatcher.invoke(area, area.field0, 0xbc, {field0: 1280, field4: 720}), 313);
  assert.equal(dispatcher.invoke(area, area.field0, 0xbc, {field0: 512, field4: 720}), 312);
  assert.ok(second.every(actor => !first.includes(actor)));
  assert.deepEqual(toyRequests, ['\\Resource\\Toyz\\Beach Ball.toy', '\\Resource\\Toyz\\Fish Bone.toy']);
  assert.deepEqual(loaded, [...resources.keys(), ...resources.keys()]);
  assert.deepEqual(released, loaded);
  assert.deepEqual(draws, []);
});
