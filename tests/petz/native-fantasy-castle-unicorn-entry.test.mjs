import assert from 'node:assert/strict';
import test from 'node:test';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorDeletion} from '../../web/petz/native-actor-deletion.js';
import {createNativeAdoptionBallConstruction} from '../../web/petz/native-adoption-ball-construction.js';
import {createNativeAdoptionStarterToyInitialization} from '../../web/petz/native-adoption-starter-toy-initialization.js';
import {createNativeAreaConstruction} from '../../web/petz/native-area-construction.js';
import {createNativeFantasyCastleConstruction, NATIVE_FANTASY_CASTLE_MODULE_SHA256} from '../../web/petz/native-fantasy-castle-construction.js';
import {createNativeFilmstripFrames} from '../../web/petz/native-filmstrip-frames.js';
import {createNativeFilmstripLoading, initializeNativeFilmstripCache} from '../../web/petz/native-filmstrip-loading.js';
import {createNativePetUpdatePhases} from '../../web/petz/native-pet-update-phases.js';
import {createNativePetUtilitySprites} from '../../web/petz/native-pet-utility-sprites.js';
import {createNativeSceneAreaVirtuals} from '../../web/petz/native-scene-area-virtuals.js';
import {nativeStackStorage} from '../../web/petz/native-stack-storage.js';
import {NATIVE_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-toy-resource-inventory.js';
import {createNativeToyUpdateVirtuals} from '../../web/petz/native-toy-update-virtuals.js';
import {authoredNativeFilmstripGroups} from './authored-native-filmstrip.js';

const castleModule = {container: 'Area/Fantasy Castle.env', sha256: NATIVE_FANTASY_CASTLE_MODULE_SHA256};
const unicornModule = NATIVE_TOY_RESOURCE_INVENTORY.find(row => row.container === 'Toyz/Unicorn.toy');
const frame = (left, top, width, height) => ({left, top, width, height});

test('authored Castle entry makes its Unicorn visible and grabbable from the Crib on each visit', () => {
  const heap = createNativeRuntimeMemory({allocateBytes: size => new Uint8Array(size)});
  const manager = {field4: {fieldc: null}, field34: [], field38: 0, field4c: null, field50: 0, field54: 0};
  const shell = {flag18: 0, flag2d: 0, field38: '', field378: 0, field4fc: 3, field518: unicornModule,
    field2ac: 10, field2b0: 20, field2b4: 730, field2b8: 570};
  const packets = new Map([
    ['CHEW_U1', [['unicornGrabstill', [frame(-6, -3, 12, 6)]], ['unicornReststill', [frame(-12, -8, 24, 16)]]]],
    ['CHEW_U1_AWAY', [['AwayA', Array.from({length: 5}, () => frame(-4, -3, 8, 6))]]],
  ].map(([name, groups]) => [name, authoredNativeFilmstripGroups(groups)]));
  // Dogz draws only the point. Both first draws odd for the Unicorn.
  const draws = [260, 23, 5, 340, 50], requested = [];
  const world = {
    ...heap.hostServices,
    global66a810: manager,
    global66a094: null,
    global66a338: null,
    getShlGlobals: () => shell,
    getShell: () => shell,
    getScriptCallbackGlobals: () => shell,
    getNativeAreaConstructionScratch: () => new Uint8Array(52),
    getNativeFantasyCastleLifecycleStackBytes: (_area, size) => new Uint8Array(size),
    getNativeHostToyInitializationScratch: (_area, size) => new Uint8Array(size),
    getNativeFilmstripStackBytes: size => new Uint8Array(size),
    getRawMemoryErrorState: () => ({code: 0, parameter: '', previousCode: 0}),
    resolveReferenceLinkHead: (actor, offset) => actor.execution[`field${offset.toString(16)}`],
    nextRandom() { assert.ok(draws.length, 'unexpected Castle RNG draw'); return draws.shift() * 4; },
    findResource(module, name, type) {
      assert.equal(module, unicornModule);
      assert.equal(type.toLowerCase(), 'spr');
      const bytes = packets.get(name.toUpperCase());
      assert.ok(bytes, name);
      return {bytes};
    },
    sizeofResource: (_module, resource) => resource.bytes.length,
    loadResource: (_module, resource) => resource,
    lockResource: resource => resource.bytes,
    freeResource() {},
    updateInitGasGuage() {},
    notifyNativeAlpoDestruction4cefd0() {},
    removeNativeSceneActorGraphics() {},
    dispatchNativeAlpoDrawPoint(_actor, _table, slot) { assert.ok(slot === 0x4c || slot === 0x208); },
    loadNativeHostToyDownload(type, path, selector) {
      assert.deepEqual([type, selector], [2, 0]);
      const decoded = new TextDecoder().decode(path.subarray(0, path.indexOf(0)));
      assert.equal(decoded, '\\Resource\\Toyz\\Unicorn.toy');
      const actor = createNativeAdoptionBallConstruction(world).construct(allocate(0x3c74), 'ragdoll', unicornModule);
      requested.push(actor);
      return actor;
    },
    invokeNativeStarterToyVirtual(actor, table, slot, first, second) {
      if (slot !== 0x2d8) return starter.invoke(actor, table, slot, first, second);
      assert.equal(table.module, unicornModule);
      assert.deepEqual([first, second], [1, 0]);
      const s = actor.execution;
      // Supply authored films instead of the installed download's initialization payload.
      s.field3c24 = loadFilm('Chew_U1');
      s.field3c60 = loadFilm('Chew_U1_Away');
      s.field3ad4 = s.field3ad8 = -1;
      history(actor);
      createNativePetUtilitySprites(actor, world).register(actor);
      assert.equal(s.field3b64, crib);
    },
  };
  initializeNativeFilmstripCache(world, heap);
  const allocate = world.allocateNativePetConstruction, films = createNativeFilmstripLoading(world);
  const starter = createNativeAdoptionStarterToyInitialization({...world, invokeNativeStarterToyVirtual: undefined});
  const castle = createNativeFantasyCastleConstruction(world).construct(allocate(0xca8), castleModule);
  const crib = createNativeAreaConstruction(world).constructCrib(allocate(0xaf4));
  crib.field32a.set(new TextEncoder().encode('Crib\0'));
  castle.field32a.set(new TextEncoder().encode('Fantasy Castle\0'));
  manager.field34 = [{fieldc: castle}, {fieldc: crib}];
  manager.field38 = 2;

  function loadFilm(name) {
    const film = films.construct(allocate(0x150), null);
    assert.equal(films.load(film, `\\Art\\Sprites\\Toyz\\Chew_U1\\${name}.spr`), true);
    return film;
  }
  function history(actor) {
    createNativePetUpdatePhases(actor, world, (host, slot) => {
      assert.equal(host, actor.execution.field3430);
      assert.equal(slot, 4);
    }).runHistoryPhase();
  }

  const map = heap.registerStaticStorage(new Uint8Array(32));
  const horizon = heap.registerStaticStorage(new Uint8Array(12));
  const heights = new DataView(horizon.buffer);
  for (const [column, height] of [340, 400, 430].entries()) heights.setInt32(column * 4, height, true);
  new DataView(map.buffer).setInt32(0x14, 250, true);
  heap.writePointer(map, 0x18, horizon);
  castle.fieldc28 = map;

  const scene = createNativeSceneAreaVirtuals(world), toyVirtual = createNativeToyUpdateVirtuals(world);
  const frames = createNativeFilmstripFrames(world);
  const occupants = host => heap.pointerWords(host.field110).slice(0, host.field114).filter(Boolean);
  for (const [mode, expected] of [[1, [308, 465, 332, 481]], [2, [388, 492, 412, 508]]]) {
    shell.field278 = mode;
    manager.field4.fieldc = world.global66a820 = castle;
    scene.invoke(castle, castle.field0, 0x8c);
    const toy = requested.at(-1), s = toy.execution, table = s.field0;
    const main = s.field3c24, away = s.field3c60, awayQueue = nativeStackStorage(away.field114);
    assert.equal(castle.fieldc8c.fieldc, toy);
    assert.equal(s.field3b64, castle);
    assert.deepEqual(occupants(castle), [toy]);
    assert.deepEqual(occupants(crib), []);
    assert.equal(manager.field50, 1);
    const awayState = [awayQueue.field90, awayQueue.field98, away.field112];
    assert.equal(awayState[0] - awayState[1], 5);
    const remainingDraws = draws.length;
    history(toy);
    toyVirtual(toy, table, 0x1f8);
    assert.equal(draws.length, remainingDraws);
    assert.equal(main.field112, frames.find(main, 'unicornReststill'));
    assert.deepEqual([awayQueue.field90, awayQueue.field98, away.field112], awayState);
    assert.deepEqual([s.field140, s.field144, s.field148, s.field14c], expected);
    const grab = toyVirtual(toy, table, 0x228);
    assert.deepEqual([grab.field0, grab.field4, grab.field8, grab.fieldc], expected);

    scene.invoke(castle, castle.field0, 0x90);
    assert.equal(castle.fieldc8c.fieldc, null);
    assert.equal(s.field3b64, crib);
    assert.equal(s.flag1c8, 1);
    assert.deepEqual(occupants(castle), []);
    createNativeActorDeletion(world).invoke(toy, table, 0, 1);
    assert.deepEqual(occupants(crib), []);
    assert.equal(manager.field50, 0);
    for (const owner of [toy, main, away]) assert.throws(() => heap.bytes(owner), /has not been freed/);
    assert.deepEqual(heap.stackDiagnostics(), {frames: 0, bytes: 0});
  }
  assert.equal(requested.length, 2);
  assert.notEqual(requested[0], requested[1]);
  assert.deepEqual(draws, []);
});
