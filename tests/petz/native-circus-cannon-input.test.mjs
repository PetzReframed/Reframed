import assert from 'node:assert/strict';
import test from 'node:test';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorDeletion} from '../../web/petz/native-actor-deletion.js';
import {createNativeAreaConstruction} from '../../web/petz/native-area-construction.js';
import {createNativeCircusAreaConstruction, NATIVE_CIRCUS_MODULE_SHA256} from '../../web/petz/native-circus-area-construction.js';
import {createNativeFamilyRoomToyConstruction, nativeFamilyRoomToyKind} from '../../web/petz/native-family-room-toy-construction.js';
import {createNativeFamilyRoomToyPhases} from '../../web/petz/native-family-room-toy-phases.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-family-room-toy-resource-inventory.js';
import {createNativeFilmstripFrames} from '../../web/petz/native-filmstrip-frames.js';
import {createNativeFilmstripLoading, initializeNativeFilmstripCache} from '../../web/petz/native-filmstrip-loading.js';
import {createNativeHostInitialization} from '../../web/petz/native-host-initialization.js';
import {createNativePetUtilitySprites} from '../../web/petz/native-pet-utility-sprites.js';
import {bindNativeSpriteReferenceGlobals, constructNativeSpriteReference} from '../../web/petz/native-reference-link.js';
import {createNativeSceneMembership} from '../../web/petz/native-scene-membership.js';
import {createNativeSharedWorldRouting} from '../../web/petz/native-shared-world-routing.js';
import {createNativeToyUpdateVirtuals} from '../../web/petz/native-toy-update-virtuals.js';
import {authoredNativeFilmstripGroups} from './authored-native-filmstrip.js';

const circusModule = {container: 'Area/Circus.env', sha256: NATIVE_CIRCUS_MODULE_SHA256};
const toyModule = name => NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.find(row => row.container === `Toyz/${name}.toy`);
const frame = (left, top, width, height) => ({left, top, width, height});
const bounds = ({field140, field144, field148, field14c}) => [field140, field144, field148, field14c];
const queued = film => film.field114.field90 - film.field114.field98;

test('authored Circus Cannon takes a Confetti Ball, plays its burst after a fuse click and resets after cooldown', () => {
  const body = frame(0, 0, 40, 40);
  const packets = new Map([
    ['CNON_C1', [
      ['RestingA', [body]], ['LoadLoc', [frame(10, 10, 6, 6)]], ['FuseLoc', [frame(3, 2, 8, 6)]],
      ['LaunchLoc', [frame(25, 15, 4, 6)]], ['Fire', [body, body]], ['Launch', [body, body]],
    ]],
    ['CONF_X1', [['RestingA', [frame(-4, -4, 8, 8)]]]],
    ['CONF_X1_EXPLODE', [['ExplodeA', [frame(-9, -9, 18, 18), frame(-11, -11, 22, 22)]]]],
  ].map(([name, groups]) => [name, authoredNativeFilmstripGroups(groups)]));
  const heap = createNativeRuntimeMemory({allocateBytes: size => new Uint8Array(size)});
  const manager = {field4: {fieldc: null}, field34: [], field38: 0, field4c: null, field50: 0, field54: 0};
  const shell = {flag18: 0, flag2d: 1, flag2da: 0, flag2db: 0, field38: '',
    field278: 2, field378: 0, field4fc: 3, field518: circusModule};
  const cues = [], impulses = [], draws = [1, 100, 15, 3, 0];
  const world = {
    ...heap.hostServices,
    global66a810: manager,
    getShlGlobals: () => shell,
    getScriptCallbackGlobals: () => shell,
    getNativeApplicationGlobals: () => ({field24: null}),
    getNativeAreaConstructionScratch: () => new Uint8Array(52),
    getNativeCannonStackBytes: (_actor, size) => new Uint8Array(size),
    getNativeConfettiStackBytes: (_actor, size) => new Uint8Array(size),
    getNativeFilmstripStackBytes: size => new Uint8Array(size),
    getRawMemoryErrorState: () => ({code: 0, parameter: '', previousCode: 0}),
    resolveReferenceLinkHead: (actor, offset) => actor.execution[`field${offset.toString(16)}`],
    nextRandom() { assert.ok(draws.length, 'unexpected Circus RNG draw'); return draws.shift() * 4; },
    findResource(owner, name, type) {
      assert.equal(owner, circusModule);
      assert.equal(type.toLowerCase(), 'spr');
      const bytes = packets.get(name.toUpperCase());
      assert.ok(bytes, name);
      return {bytes};
    },
    sizeofResource: (_owner, resource) => resource.bytes.length,
    loadResource: (_owner, resource) => resource,
    lockResource: resource => resource.bytes,
    freeResource() {},
    updateInitGasGuage() {},
    readNativeHostOption() {},
    writeNativeHostOption() {},
    saveNativeAlpoHost4c18d0() {},
    removeNativeSceneActorGraphics() {},
    runNativeFamilyRoomToyBaseUpdate() {},
    dispatchNativeAlpoDrawPoint(_actor, _table, slot) { assert.ok(slot === 0x4c || slot === 0x208); },
  };
  bindNativeSpriteReferenceGlobals(world, constructNativeSpriteReference({}), constructNativeSpriteReference({}));
  world.castNativeHost = createNativeSharedWorldRouting(world, heap).hostServices.castNativeHost;
  const toyVirtual = createNativeToyUpdateVirtuals(world);
  // Keep the toy lifecycle and playback active while recording the external audio and physics calls.
  function dispatch(actor, table, slot, ...args) {
    if (slot === 0x2a4) {
      cues.push([nativeFamilyRoomToyKind(table), args[1]]);
      return args[0];
    }
    if (slot === 0x2c0) {
      impulses.push([actor, args[0], bounds(actor.execution)]);
      return;
    }
    return toyVirtual(actor, table, slot, ...args);
  }
  world.invokeNativeCannonVirtual = dispatch;
  world.invokeNativeConfettiVirtual = dispatch;
  initializeNativeFilmstripCache(world, heap);
  const allocate = world.allocateNativePetConstruction;
  const area = createNativeCircusAreaConstruction(world).construct(allocate(0xcc8), circusModule);
  const crib = createNativeAreaConstruction(world).constructCrib(allocate(0xaf4));
  crib.field32a.set(new TextEncoder().encode('Crib\0'));
  manager.field34 = [{fieldc: area}, {fieldc: crib}];
  manager.field38 = 2;
  manager.field4.fieldc = world.global66a820 = area;

  const actors = createNativeFamilyRoomToyConstruction(world), membership = createNativeSceneMembership(world);
  const cannon = actors.construct(allocate(0x3c84), toyModule('Circus Cannon'));
  const ball = actors.construct(allocate(0x3c9c), toyModule('Confetti Ball'));
  const c = cannon.execution, b = ball.execution;
  const films = createNativeFilmstripLoading(world);
  function loadFilm(name) {
    const film = films.construct(allocate(0x150), null);
    assert.equal(films.load(film, `\\Art\\Sprites\\Toyz\\${name}.spr`), true);
    return film;
  }
  const cannonFilm = c.field3c24 = loadFilm('Cnon_C1');
  const restingFilm = b.field3c24 = loadFilm('Conf_X1');
  const burstFilm = b.field3c7c = loadFilm('Conf_X1_Explode');
  Object.assign(c, {field3694: 101, field140: 100, field144: 200, field148: 140, field14c: 240});
  Object.assign(b, {field3694: 102, field140: 112, field144: 209, field148: 120, field14c: 217});
  c.field3696.set(new TextEncoder().encode('Circus Cannon\0'));
  createNativeHostInitialization(cannon, world).init(c.field3430, 3, 0, 0);
  for (const actor of [cannon, ball]) {
    createNativePetUtilitySprites(actor, world).register(actor);
    membership.addToCurrent(manager, actor, -1);
  }
  const frames = createNativeFilmstripFrames(world);
  const phases = createNativeFamilyRoomToyPhases(world, () => {});
  const host = (actor, slot, ...args) => phases.invokeHost(actor, actor.execution.field3430.field0, slot, ...args);
  const update = actor => { host(actor, 4); host(actor, 8); };
  const press = (x, y, previous = 0) => {
    Object.assign(shell, {field2f8: x, field2fc: y, flag2da: 1, flag2db: previous});
    host(cannon, 0);
  };
  const children = parent => heap.pointerWords(parent.field110).slice(0, parent.field114).filter(Boolean);

  // The Crib-to-room transfer queues RestingA before the player can load the cannon.
  update(cannon);
  assert.equal(cannonFilm.field112, frames.find(cannonFilm, 'RestingA'));
  assert.equal(queued(cannonFilm), 0);
  assert.equal(toyVirtual(cannon, c.field0, 0x1a4, ball), 0, 'the right edge of LoadLoc is outside');
  toyVirtual(ball, b.field0, 0x38, {}, 113, 213);
  assert.equal(toyVirtual(cannon, c.field0, 0x1a4, ball), 2);
  assert.equal(host(cannon, 0x14, ball, null), 1);
  assert.equal(c.field3c68, 1);
  assert.equal(b.field3b64, c.field3430);
  assert.deepEqual(children(c.field3430), [ball]);

  press(140, 205);
  press(106, 205, 1);
  assert.equal(c.field3c68, 1, 'outside and held presses do not light the fuse');
  assert.equal(world.global66a098.fieldc, null);
  press(106, 205);
  assert.equal(c.field3c68, 2);
  assert.equal(world.global66a098.fieldc, cannon);
  assert.equal(queued(cannonFilm), 2);
  update(cannon);
  assert.equal(cannonFilm.field112, frames.find(cannonFilm, 'Fire'));
  update(cannon);
  assert.equal(b.field3b64, c.field3430, 'the ball stays seated through both fuse frames');
  update(cannon);
  assert.deepEqual([c.field3c68, c.field3c6c], [5, 40]);
  assert.equal(cannonFilm.field112, frames.find(cannonFilm, 'Launch'));
  assert.equal(b.field3b64, area);
  assert.deepEqual(children(c.field3430), []);
  assert.deepEqual(impulses, [[ball, 1, [123, 214, 131, 222]]]);

  update(ball);
  assert.equal(b.field3c78, 2);
  assert.equal(b.field3c24, burstFilm);
  assert.throws(() => heap.bytes(restingFilm), /has not been freed/);
  assert.deepEqual(bounds(b), [118, 209, 136, 227]);
  update(ball);
  assert.deepEqual(bounds(b), [116, 207, 138, 229]);
  update(ball);
  assert.equal(b.flag1c8, 1);
  assert.equal(b.field3b64, crib);
  assert.deepEqual(cues, [['confetti', 1], ['cannon', 3], ['confetti', 2]]);
  assert.deepEqual(draws, []);
  for (let tick = 1; tick < 40; tick++) update(cannon);
  assert.deepEqual([c.field3c68, c.field3c6c], [5, 1]);
  update(cannon);
  assert.equal(c.field3c68, 4);
  assert.equal(cannonFilm.field112, frames.find(cannonFilm, 'RestingA'));

  const deletion = createNativeActorDeletion(world);
  deletion.invoke(ball, b.field0, 0, 1);
  deletion.invoke(cannon, c.field0, 0, 1);
  assert.ok(!world.global66a098.fieldc);
  assert.equal(manager.field50, 0);
  assert.deepEqual(children(area), []);
  assert.deepEqual(children(crib), []);
  for (const owner of [cannon, cannonFilm, ball, burstFilm]) assert.throws(() => heap.bytes(owner), /has not been freed/);
  assert.deepEqual(heap.stackDiagnostics(), {frames: 0, bytes: 0});
});
