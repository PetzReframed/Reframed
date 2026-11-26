import assert from 'node:assert/strict';
import test from 'node:test';
import {allocateNativeAutomaticBytes, createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createBrowserOptionPlatform} from '../../web/petz/browser-option-platform.js';
import {createNativeAdoptionStarterToyInitialization} from '../../web/petz/native-adoption-starter-toy-initialization.js';
import {createNativeAlpoDrawPoint} from '../../web/petz/native-alpo-draw-point.js';
import {createNativeAlpoEventSound} from '../../web/petz/native-alpo-event-sound.js';
import {createNativeAlpoGrabbed} from '../../web/petz/native-alpo-grabbed.js';
import {createNativeAreaConstruction} from '../../web/petz/native-area-construction.js';
import {createNativeAreaRegistration} from '../../web/petz/native-area-registration.js';
import {createNativeBackYardConstruction, NATIVE_BACK_YARD_MODULE_SHA256} from '../../web/petz/native-back-yard-construction.js';
import {createNativeBreedLoadInfo} from '../../web/petz/native-breed-load-info.js';
import {constructNativeCursor} from '../../web/petz/native-cursor-construction.js';
import {createNativeFamilyRoomConstruction, NATIVE_FAMILY_ROOM_MODULE_SHA256} from '../../web/petz/native-family-room-construction.js';
import {createNativeFamilyRoomInitialization} from '../../web/petz/native-family-room-initialization.js';
import {createNativeFamilyRoomToyFactory} from '../../web/petz/native-family-room-toy-factory.js';
import {createNativeFamilyRoomToyPhases} from '../../web/petz/native-family-room-toy-phases.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-family-room-toy-resource-inventory.js';
import {createNativeFilmstripFrames} from '../../web/petz/native-filmstrip-frames.js';
import {initializeNativeFilmstripCache} from '../../web/petz/native-filmstrip-loading.js';
import {createNativeKitchenPropPhases} from '../../web/petz/native-kitchen-prop-phases.js';
import {nativeKitchenPropKind} from '../../web/petz/native-kitchen-prop-tables.js';
import {bindNativeOberonGlobals, createNativeOberonConstruction, createNativeOberonStorage} from '../../web/petz/native-oberon-construction.js';
import {createNativeOberonInitialization} from '../../web/petz/native-oberon-initialization.js';
import {createNativeOptionStorage} from '../../web/petz/native-option-storage.js';
import {bindNativeSpriteReferenceGlobals, constructNativeSpriteReference, createNativeReferenceLink} from '../../web/petz/native-reference-link.js';
import {createNativeSceneMembership} from '../../web/petz/native-scene-membership.js';
import {createNativeWorldUpdate} from '../../web/petz/native-world-update.js';
import {authoredNativeFilmstripGroups} from './authored-native-filmstrip.js';

const familyModule = {container: 'Area/Family Room.env', sha256: NATIVE_FAMILY_ROOM_MODULE_SHA256};
const yardModule = {container: 'Area/Back Yard.env', sha256: NATIVE_BACK_YARD_MODULE_SHA256};
const feederModule = NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.find(row => row.container === 'Toyz/Bird Feeder.toy');
const encode = name => new TextEncoder().encode(name + '\0');
const frame = (left, top, width, height) => ({left, top, width, height});
const bounds = actor => [0x140, 0x144, 0x148, 0x14c].map(offset => actor.execution[`field${offset.toString(16)}`]);

function mountedFeeder() {
  const heap = createNativeRuntimeMemory({allocateBytes: size => new Uint8Array(size)});
  const shell = {flag18: 0, flag2b: 0, flag2d: 0, flag2d0: 0, flag2d1: 0, flag2da: 0, flag2db: 0,
    field38: '', field378: 0, field4fc: 3, field518: feederModule,
    field288: 0, field28c: 0, field290: 1024, field294: 700,
    field2ac: {left: 0, top: 0, right: 1024, bottom: 700}};
  const entries = new Map(), registry = createBrowserOptionPlatform({namespace: 'authored-feeder', storage: {
    getItem: key => entries.get(key) ?? null, setItem: (key, value) => entries.set(key, value),
  }});
  const feederPose = frame(104, 49, 48, 82), birdPose = frame(0, 0, 8, 6);
  const packet = groups => ({bytes: authoredNativeFilmstripGroups(groups)});
  const resources = new Map([
    ['CLOC_B1', packet(['RestingA', 'GrabbedA', 'DroppedA', 'MountedA', 'HangingA'].map(name => [name, [feederPose]]))],
    ['CLOC_B1_AWAY', packet([['AwayA', [feederPose]]])],
    ['BIRDFEEDERBIRD', packet([
      ['HumBirdLftAnim', [birdPose, birdPose]], ['HumBirdRtAnim', [birdPose, birdPose]],
    ])],
  ]);
  const arrivals = [], filmLoads = [];
  const actorScratch = (_actor, size) => allocateNativeAutomaticBytes(size);
  const world = {
    ...heap.hostServices, ...registry.hostServices,
    global66a094: null, global66ab54: null, global66ac48: null,
    global663238: {field120: -1},
    getShell: () => shell, getShlGlobals: () => shell, getScriptCallbackGlobals: () => shell,
    getCursorSprite: () => cursor,
    getPettingScene: () => null,
    getNativeApplicationGlobals: () => ({field24: null}),
    getAlpoInitializationRegistry: () => ({actors: manager.field4c, count: manager.field50, minimumId: 100}),
    getReservedAlpoInitializationIds: () => ({entries: [], count: 0}),
    getNativeAreaConstructionScratch: () => allocateNativeAutomaticBytes(52),
    getNativeAlpoEventSoundStackBytes: actorScratch,
    getNativeBirdFeederStackBytes: actorScratch,
    getNativeClockPropertyStackBytes: actorScratch,
    getNativeFamilyRoomInitializationScratch: actorScratch,
    getNativeFamilyRoomPhaseStackBytes: actorScratch,
    getNativeFilmstripStackBytes: allocateNativeAutomaticBytes,
    getNativeOberonAreaRequestStackBytes: allocateNativeAutomaticBytes,
    getNativeRegionAddStackBytes: allocateNativeAutomaticBytes,
    getNativeResourceLibraryModuleQueue: () => ({field4: 0}),
    resolveReferenceLinkHead: (actor, offset) => (actor.execution ?? actor)[`field${offset.toString(16)}`],
    mapNativeLoadInfoId: id => id,
    nextRandom: () => 12,
    updateInitGasGuage() {}, registerNativeExitHandler() {}, removeNativeSceneActorGraphics() {},
    resetNativeAlpoInputCursor() {}, setNativeAlpoInputCursor() {},
    loadNativeAlpoGlobalSound: () => 0,
    loadNativeBirdFeederBanner() {}, loadNativeBirdFeederSounds() {},
    findResource(owner, name, type) {
      assert.equal(owner, feederModule);
      assert.equal(type.toLowerCase(), 'spr');
      const key = name.toUpperCase(), resource = resources.get(key);
      assert.ok(resource, key);
      filmLoads.push(key);
      return resource;
    },
    sizeofResource: (_owner, resource) => resource.bytes.length,
    loadResource: (_owner, resource) => resource,
    lockResource: resource => resource.bytes,
    freeResource() {},
    runNativeFamilyRoomToyBaseUpdate(actor) {
      if (actor.execution.field3c38 === cursor) createNativeAlpoGrabbed(world).run(actor);
    },
    // The headless entry service supplies cursor placement at the media boundary.
    enterNativeArea4aefd0(area) {
      assert.equal(manager.field4.fieldc, area);
      arrivals.push(area);
      membership.moveToArea(manager, cursor, area, -1);
    },
  };
  const allocate = world.allocateNativePetConstruction, membership = createNativeSceneMembership(world);
  const manager = createNativeOberonStorage(heap, heap.registerStaticStorage(new Uint8Array(0x64)));
  createNativeOberonConstruction(world).construct(manager);
  bindNativeOberonGlobals(world, manager);
  const areaRegistry = createNativeAreaRegistration(world);
  world.assignWorldSceneReference = areaRegistry.assign;
  bindNativeSpriteReferenceGlobals(world, constructNativeSpriteReference({}), constructNativeSpriteReference({}));
  world.global6658d0 = createNativeOptionStorage(world).initialize(heap.registerStaticStorage(new Uint8Array(0x3000)));
  createNativeAlpoEventSound(world).initialize(heap.registerStaticStorage(new Uint8Array(0x194)));
  initializeNativeFilmstripCache(world, heap);
  const family = createNativeFamilyRoomConstruction(world).construct(allocate(0xc8c), familyModule);
  const yard = createNativeBackYardConstruction(world).construct(allocate(0xd00), yardModule);
  const crib = createNativeAreaConstruction(world).constructCrib(allocate(0xaf4));
  for (const [area, name] of [[family, 'Family Room'], [yard, 'Back Yard'], [crib, 'Crib']]) {
    area.field32a.set(encode(name));
    area.field10c = 3;
    areaRegistry.add(manager, area);
  }
  areaRegistry.assign(manager.field4, family);
  areaRegistry.assign(manager.field14, family);
  createNativeFamilyRoomInitialization(world).invoke(family, family.field0, 0xf4);
  const cursor = world.global66a338 = constructNativeCursor(heap, allocate(0x3cdc), world);
  membership.addToCurrent(manager, cursor, -1);

  const info = createNativeBreedLoadInfo(world).construct(allocate(0x430), 10100, 'Bird Feeder');
  info.field308 = 0;
  const feeder = createNativeFamilyRoomToyFactory(world, heap).getSprite(feederModule, info, null);
  createNativeAdoptionStarterToyInitialization(world).initialize(feeder, 1, 0);
  membership.addToCurrent(manager, feeder, -1);
  createNativeAlpoDrawPoint(feeder, world).setDrawRect({field0: 426, field4: 359, field8: 474, fieldc: 441});
  const state = feeder.execution, phases = createNativeFamilyRoomToyPhases(world, () => {});
  const links = createNativeReferenceLink(world), frames = createNativeFilmstripFrames(world);
  const phase = slot => phases.invokeHost(feeder, state.field3430.field0, slot);
  const step = (x, y, left) => {
    Object.assign(shell, {field300: shell.field2f8, field304: shell.field2fc, field2f8: x, field2fc: y,
      flag2db: shell.flag2da, flag2da: Number(left)});
    phase(0);
    phase(4);
    phase(8);
    if (world.global66a098.fieldc !== null) links.assign(world.global66a098, null);
  };
  step(450, 400, false);
  step(450, 400, true);
  assert.equal(state.field3c38, cursor);
  step(450, 55, true);
  assert.deepEqual(bounds(feeder), [426, 14, 474, 96]);
  step(450, 55, false);
  step(450, 55, false);
  assert.equal(world.global66a088.fieldc, null);
  assert.equal(state.flag3669, 0);
  assert.equal(state.field3c24.field112, frames.find(state.field3c24, 'HangingA'));
  const birds = [state.field3c9c, state.field3ca0];
  assert.ok(birds.every(bird => bird && nativeKitchenPropKind(bird.execution.field0) === 'feederbird'));
  const ids = birds.map(bird => bird.execution.field3694);
  assert.equal(new Set(ids).size, 2);
  const members = area => heap.pointerWords(area.field110).slice(0, area.field114).filter(Boolean);
  const registered = () => heap.pointerWords(manager.field4c).slice(0, manager.field50);
  const birdPhases = createNativeKitchenPropPhases(world, () => {});
  const fly = bird => {
    const host = bird.execution.field3430;
    birdPhases.invokeHost(bird, host.field0, 4);
    birdPhases.invokeHost(bird, host.field0, 8);
  };
  return {heap, world, shell, registry, manager, family, yard, cursor, feeder, birds, ids,
    members, registered, fly, step, arrivals, filmLoads};
}

test('authored mounted Bird Feeder retains both registered birds across native room travel', () => {
  const {heap, world, shell, registry, manager, family, yard, cursor, feeder, birds, ids,
    members, registered, fly, arrivals, filmLoads} = mountedFeeder();
  const state = feeder.execution;
  const assertKept = () => {
    assert.deepEqual([state.field3c9c, state.field3ca0], birds);
    assert.deepEqual(registered(), [feeder, ...birds]);
    assert.equal(state.field3b64, family);
    for (const bird of birds) {
      assert.ok(members(family).includes(bird));
      assert.equal(bird.execution.field3b64, family);
      assert.equal(bird.execution.flag3c7d, 0);
    }
  };
  assertKept();

  const travel = createNativeOberonInitialization(world), update = createNativeWorldUpdate(shell, world);
  assert.equal(travel.request(manager, encode('Back Yard')), yard);
  assert.equal(update.transitionOrPause(), true);
  assert.equal(world.global66a820, yard);
  assert.deepEqual(members(yard), [cursor]);
  assertKept();
  const before = birds.map(bounds);
  assert.equal(travel.request(manager, encode('Family Room')), family);
  assert.equal(update.transitionOrPause(), true);
  assert.equal(world.global66a820, family);
  assert.deepEqual(arrivals, [yard, family]);
  assertKept();

  for (const bird of birds) fly(bird);
  assert.notDeepEqual(birds.map(bounds), before);
  assert.deepEqual(birds.map(bird => bird.execution.field3694), ids);
  assertKept();
  assert.deepEqual(filmLoads, ['CLOC_B1', 'CLOC_B1_AWAY', 'BIRDFEEDERBIRD']);
  assert.deepEqual(registry.diagnostics(), {openKeys: 0});
  assert.deepEqual(heap.stackDiagnostics(), {frames: 0, bytes: 0});
});

test('authored Bird Feeder pickup lets both birds finish departure and retire their owners', () => {
  const {heap, world, family, cursor, feeder, birds, members, registered, fly, step} = mountedFeeder();
  const state = feeder.execution;
  for (let tick = 0; tick < 70 && !birds.every(bird => bird.execution.flag3c7c); tick++) {
    for (const bird of birds) fly(bird);
  }
  assert.ok(birds.every(bird => bird.execution.flag3c7c === 1), 'both birds reach their orbit before pickup');
  assert.deepEqual(registered(), [feeder, ...birds]);
  const owners = birds.flatMap(bird => [heap.owner(bird), heap.owner(bird.execution.field3c24)]);

  step(450, 55, true);
  assert.equal(state.field3c38, cursor);
  assert.equal(world.global66a088.fieldc, feeder);
  assert.deepEqual([state.field3c9c, state.field3ca0], [null, null]);
  assert.ok(birds.every(bird => bird.execution.flag3c7d === 1));
  assert.deepEqual(registered(), [feeder, ...birds], 'pickup leaves both flying until the native off-screen check');

  for (let tick = 0; tick < 100; tick++) {
    const flying = registered().filter(actor => birds.includes(actor));
    if (flying.length === 0) break;
    for (const bird of flying) fly(bird);
  }
  assert.deepEqual(registered(), [feeder]);
  assert.deepEqual(new Set(members(family)), new Set([cursor, feeder]));
  for (const owner of owners) assert.throws(() => heap.bytes(owner), /freed/);
  assert.deepEqual(heap.stackDiagnostics(), {frames: 0, bytes: 0});
});
