import assert from 'node:assert/strict';
import test from 'node:test';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorDeletion} from '../../web/petz/native-actor-deletion.js';
import {createNativeAdoptionBallConstruction} from '../../web/petz/native-adoption-ball-construction.js';
import {createNativeAreaConstruction} from '../../web/petz/native-area-construction.js';
import {createNativeFamilyRoomToyConstruction} from '../../web/petz/native-family-room-toy-construction.js';
import {createNativeFamilyRoomToyPhases} from '../../web/petz/native-family-room-toy-phases.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-family-room-toy-resource-inventory.js';
import {createNativeFilmstripFrames} from '../../web/petz/native-filmstrip-frames.js';
import {createNativeFilmstripLoading, initializeNativeFilmstripCache} from '../../web/petz/native-filmstrip-loading.js';
import {createNativeHostInitialization} from '../../web/petz/native-host-initialization.js';
import {createNativePetUtilitySprites} from '../../web/petz/native-pet-utility-sprites.js';
import {bindNativeSpriteReferenceGlobals, constructNativeSpriteReference, createNativeReferenceLink} from '../../web/petz/native-reference-link.js';
import {createNativeSceneMembership} from '../../web/petz/native-scene-membership.js';
import {createNativeSharedWorldRouting} from '../../web/petz/native-shared-world-routing.js';
import {createNativeSouthSeasConstruction, NATIVE_SOUTH_SEAS_MODULE_SHA256} from '../../web/petz/native-south-seas-construction.js';
import {createNativeSouthSeasLifecycle} from '../../web/petz/native-south-seas-lifecycle.js';
import {NATIVE_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-toy-resource-inventory.js';
import {createNativeToyUpdateVirtuals} from '../../web/petz/native-toy-update-virtuals.js';
import {createNativeTreasureChest} from '../../web/petz/native-treasure-chest.js';
import {authoredNativeFilmstripGroups} from './authored-native-filmstrip.js';

const areaModule = {container: 'Area/South Seas.env', sha256: NATIVE_SOUTH_SEAS_MODULE_SHA256};
const chestModule = NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.find(row => row.container === 'Toyz/Treasure Chest.toy');
const ballModule = NATIVE_TOY_RESOURCE_INVENTORY.find(row => row.container === 'Toyz/Jingle Ball.toy');
const frame = (left, top, width, height) => ({left, top, width, height});
const queued = film => film.field114.field90 - film.field114.field98;

test('authored South Seas Treasure Chest latch opens and closes through the native timed frames', () => {
  const closed = frame(-50, -30, 100, 60), open = frame(-50, -50, 100, 80);
  const packet = {bytes: authoredNativeFilmstripGroups([
    ['RestingA', [closed]], ['LatchLoc', [frame(-8, 0, 16, 10)]], ['ContainArea', [frame(-35, -12, 70, 30)]],
    ['OpenA', [closed, open, open, open]], ['CloseA', [open, open, open, closed, closed, closed]],
  ])};
  const heap = createNativeRuntimeMemory({allocateBytes: size => new Uint8Array(size)});
  const manager = {field4: {fieldc: null}, field34: [], field38: 0, field4c: null, field50: 0, field54: 0};
  const shell = {flag18: 0, flag2d: 1, flag2da: 0, flag2db: 0, flag2d0: 0, field38: '', field378: 0, field4fc: 3,
    field2ac: {left: 10, top: 20, right: 730, bottom: 570}, field2b0: 20, field2b4: 730, field2b8: 570,
    field278: 2, field518: chestModule};
  const draws = [260, 23, 1, 0], cues = [];
  const world = {
    ...heap.hostServices,
    global66a810: manager,
    global66a338: {},
    getShlGlobals: () => shell,
    getShell: () => shell,
    getScriptCallbackGlobals: () => shell,
    getNativeApplicationGlobals: () => ({field24: null}),
    getNativeAreaConstructionScratch: () => new Uint8Array(52),
    getNativeFilmstripStackBytes: size => new Uint8Array(size),
    getNativeSouthSeasLifecycleStackBytes: (_area, size) => new Uint8Array(size),
    getNativeTreasureChestStackBytes: (_actor, size) => new Uint8Array(size),
    getRawMemoryErrorState: () => ({code: 0, parameter: '', previousCode: 0}),
    resolveReferenceLinkHead: (actor, offset) => actor.execution[`field${offset.toString(16)}`],
    nextRandom() { assert.ok(draws.length, 'unexpected Chest RNG draw'); return draws.shift() * 4; },
    findResource(owner, name, type) {
      assert.equal(owner, chestModule);
      assert.equal(name.toUpperCase(), 'TCST_X1');
      assert.equal(type.toLowerCase(), 'spr');
      return packet;
    },
    sizeofResource: (_module, resource) => resource.bytes.length,
    loadResource: (_module, resource) => resource,
    lockResource: resource => resource.bytes,
    freeResource() {},
    updateInitGasGuage() {},
    readNativeHostOption() {},
    writeNativeHostOption() {},
    saveNativeAlpoHost4c18d0() {},
    removeNativeSceneActorGraphics() {},
    runNativeFamilyRoomToyBaseUpdate() {},
    dispatchNativeAlpoDrawPoint(_actor, _table, slot) { assert.ok(slot === 0x4c || slot === 0x208); },
    loadNativeSouthSeasToy(type, path, selector) {
      assert.deepEqual([type, selector], [2, 0]);
      assert.equal(new TextDecoder().decode(path.subarray(0, path.indexOf(0))), '\\Resource\\Toyz\\Treasure Chest.toy');
      return createNativeFamilyRoomToyConstruction(world).construct(allocate(0x3c8c), chestModule);
    },
    invokeNativeStarterToyVirtual(actor, table, slot, ...args) {
      if (slot !== 0x2d8) return toyVirtual(actor, table, slot, ...args);
      assert.equal(table.module, chestModule);
      assert.deepEqual(args, [1, 0]);
      const state = actor.execution, film = films.construct(allocate(0x150), null);
      assert.equal(films.load(film, '\\Art\\Sprites\\Toyz\\Tcst_X1\\Tcst_X1.spr'), true);
      state.field3c24 = film;
      Object.assign(state, {field140: -50, field144: -30, field148: 50, field14c: 30, field3694: 110});
      state.field3696.set(new TextEncoder().encode('Treasure Chest\0'));
      createNativeHostInitialization(actor, world).init(state.field3430, 0, 0, 0);
      createNativePetUtilitySprites(actor, world).register(actor);
    },
    invokeNativeFamilyRoomToyUpdateVirtual(actor, table, slot, ...args) {
      if (slot === 0x2a4) { cues.push(args[1]); return args[0]; }
      return toyVirtual(actor, table, slot, ...args);
    },
  };
  bindNativeSpriteReferenceGlobals(world, constructNativeSpriteReference({}), constructNativeSpriteReference({}));
  world.castNativeHost = createNativeSharedWorldRouting(world, heap).hostServices.castNativeHost;
  initializeNativeFilmstripCache(world, heap);
  const allocate = world.allocateNativePetConstruction, toyVirtual = createNativeToyUpdateVirtuals(world);
  const films = createNativeFilmstripLoading(world);
  const area = createNativeSouthSeasConstruction(world).construct(allocate(0xcac), areaModule);
  const crib = createNativeAreaConstruction(world).constructCrib(allocate(0xaf4));
  crib.field32a.set(new TextEncoder().encode('Crib\0'));
  manager.field34 = [{fieldc: area}, {fieldc: crib}];
  manager.field38 = 2;
  manager.field4.fieldc = world.global66a820 = area;
  const map = heap.registerStaticStorage(new Uint8Array(32));
  const horizon = heap.registerStaticStorage(new Uint8Array(12));
  new DataView(map.buffer).setInt32(0x14, 250, true);
  new DataView(horizon.buffer).setInt32(4, 400, true);
  heap.writePointer(map, 0x18, horizon);
  area.fieldc28 = map;

  const lifecycle = createNativeSouthSeasLifecycle(world), chest = lifecycle.makeThemedToy(area, '\\Resource\\Toyz\\Treasure Chest.toy');
  const state = chest.execution, film = state.field3c24, host = state.field3430;
  const ball = createNativeAdoptionBallConstruction(world).construct(allocate(0x3c7c), 'star', ballModule);
  Object.assign(ball.execution, {field140: 318, field144: 469, field148: 330, field14c: 483, field3ae4: 10});
  const membership = createNativeSceneMembership(world);
  createNativePetUtilitySprites(ball, world).register(ball);
  membership.addToCurrent(manager, ball, -1);
  const phases = createNativeFamilyRoomToyPhases(world, () => {}), frames = createNativeFilmstripFrames(world);
  const chestApi = createNativeTreasureChest(world), links = createNativeReferenceLink(world);
  const phase = slot => phases.invokeHost(chest, host.field0, slot);
  const press = (x, y, previous = 0) => {
    Object.assign(shell, {field2f8: x, field2fc: y, flag2da: 1, flag2db: previous});
    phase(0);
    // World update clears each tick's pointer claim after dispatch and publication.
    const claimed = world.global66a098.fieldc;
    if (claimed !== null) links.assign(world.global66a098, null);
    return claimed;
  };
  const update = () => { phase(4); phase(8); };
  const policy = () => [host.field10c, state.field3c68, state.flag3667];
  const acceptsBall = () => toyVirtual(chest, state.field0, 0x1a4, ball);
  assert.equal(area.fieldc90.fieldc, chest);
  assert.equal(state.field3b64, area);
  update();
  assert.equal(queued(film), 0);
  assert.deepEqual(policy(), [0, -1, 1]);
  assert.deepEqual(chestApi.frameRect(chest, {}, 'LatchLoc', true), {field0: 312, field4: 473, field8: 328, fieldc: 483});
  assert.equal(acceptsBall(), 0);

  assert.equal(press(380, 478), null);
  assert.equal(press(320, 478, 1), chest, 'inherited input claims the pointer without changing the latch');
  assert.deepEqual(policy(), [0, -1, 1]);
  press(320, 478);
  assert.deepEqual(policy(), [0, 3, 0]);
  assert.equal(queued(film), 4);
  update();
  assert.equal(film.field112, frames.find(film, 'OpenA'));
  update();
  assert.deepEqual(policy(), [0, 1, 0]);
  assert.equal(acceptsBall(), 0);
  update();
  assert.deepEqual(policy(), [2, -1, 0]);
  press(320, 478);
  assert.equal(queued(film), 1, 'a new press cannot close the chest while the opening frames remain');
  update();
  press(328, 478);
  assert.deepEqual(policy(), [2, -1, 0], 'the right edge of the latch is outside');
  assert.equal(acceptsBall(), 2);
  assert.equal(chestApi.moveInside(chest, ball), 1);
  assert.equal(ball.execution.field3b64, host);
  assert.equal(heap.readPointer(host.field110, 0), ball);

  press(320, 478);
  assert.deepEqual(policy(), [2, 4, 0]);
  assert.equal(queued(film), 6);
  update();
  assert.equal(film.field112, frames.find(film, 'CloseA'));
  update();
  update();
  assert.deepEqual(policy(), [2, 1, 0]);
  update();
  assert.deepEqual(policy(), [0, -1, 1]);
  assert.deepEqual([ball.execution.field3b64, heap.readPointer(host.field110, 0)], [host, ball]);
  assert.equal(acceptsBall(), 0);
  update();
  update();
  assert.equal(queued(film), 0);
  assert.deepEqual(cues, [3, 0]);
  assert.deepEqual(draws, []);

  membership.moveToArea(manager, ball, area, -1);
  lifecycle.killThemedToy(area);
  assert.equal(area.fieldc90.fieldc, null);
  assert.equal(state.field3b64, crib);
  assert.equal(state.flag1c8, 1);
  const deletion = createNativeActorDeletion(world);
  deletion.invoke(chest, state.field0, 0, 1);
  deletion.invoke(ball, ball.execution.field0, 0, 1);
  assert.equal(manager.field50, 0);
  assert.throws(() => heap.bytes(film), /has not been freed/);
  assert.deepEqual(heap.stackDiagnostics(), {frames: 0, bytes: 0});
});
