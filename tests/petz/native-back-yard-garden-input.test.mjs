import assert from 'node:assert/strict';
import test from 'node:test';
import {allocateNativeAutomaticBytes, createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {drainTrialScene, removeTrialToy} from '../../web/petz/browser-asset-trial-cleanup.js';
import {createBrowserOptionPlatform} from '../../web/petz/browser-option-platform.js';
import {createNativeAdoptionStarterToyInitialization} from '../../web/petz/native-adoption-starter-toy-initialization.js';
import {createNativeAlpoDrawPoint} from '../../web/petz/native-alpo-draw-point.js';
import {createNativeAlpoEventSound} from '../../web/petz/native-alpo-event-sound.js';
import {createNativeAlpoGrabbed} from '../../web/petz/native-alpo-grabbed.js';
import {createNativeApplicationScalarOptions} from '../../web/petz/native-application-scalar-options.js';
import {createNativeAreaConstruction} from '../../web/petz/native-area-construction.js';
import {createNativeAreaRegistration} from '../../web/petz/native-area-registration.js';
import {createNativeBackYardConstruction, NATIVE_BACK_YARD_MODULE_SHA256} from '../../web/petz/native-back-yard-construction.js';
import {createNativeBackYardInitialization} from '../../web/petz/native-back-yard-initialization.js';
import {createNativeSpriteSeed} from '../../web/petz/native-sprite-seed.js';
import {createNativeBreedLoadInfo} from '../../web/petz/native-breed-load-info.js';
import {createNativeCaseConstruction} from '../../web/petz/native-case-construction.js';
import {constructNativeCursor} from '../../web/petz/native-cursor-construction.js';
import {createNativeFamilyRoomToyFactory} from '../../web/petz/native-family-room-toy-factory.js';
import {createNativeFamilyRoomToyInitialization} from '../../web/petz/native-family-room-toy-initialization.js';
import {createNativeFamilyRoomToyPhases} from '../../web/petz/native-family-room-toy-phases.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-family-room-toy-resource-inventory.js';
import {createNativeFilmstripFrames} from '../../web/petz/native-filmstrip-frames.js';
import {initializeNativeFilmstripCache} from '../../web/petz/native-filmstrip-loading.js';
import {bindNativeOberonGlobals, createNativeOberonConstruction, createNativeOberonStorage} from '../../web/petz/native-oberon-construction.js';
import {createNativeOptionStorage} from '../../web/petz/native-option-storage.js';
import {bindNativeSpriteReferenceGlobals, constructNativeSpriteReference, createNativeReferenceLink} from '../../web/petz/native-reference-link.js';
import {createNativeResourceLibrary} from '../../web/petz/native-resource-library.js';
import {createNativeSceneMembership} from '../../web/petz/native-scene-membership.js';
import {createNativeSharedWorldRouting} from '../../web/petz/native-shared-world-routing.js';
import {authoredNativeFilmstripGroups} from './authored-native-filmstrip.js';

const yardModule = {container: 'Area/Back Yard.env', sha256: NATIVE_BACK_YARD_MODULE_SHA256};
const encode = text => new TextEncoder().encode(text + '\0');
const scratch = (_actor, size) => allocateNativeAutomaticBytes(size);
const canHome = [600, 500], seedHome = [330, 220], lawn = [400, 560], pour = [424, 548];
const boxHome = [300, 230];
const frame = (left, top, width, height) => ({left, top, width, height});
const bounds = ({execution: s}) => [s.field140, s.field144, s.field148, s.field14c];
const dimensions = actor => {
  const [left, top, right, bottom] = bounds(actor);
  return [right - left, bottom - top];
};

function garden({withSeedBox = false, restored = false} = {}) {
  const heap = createNativeRuntimeMemory({allocateBytes: size => new Uint8Array(size)});
  const shell = {flag18: 0, flag2b: 0, flag2d: 0, flag2d0: 0, flag2d1: 0, flag2da: 0, flag2db: 0,
    field38: '', field278: 0, field378: 0, field4fc: 0, field288: 0, field28c: 0, field290: 1024, field294: 768,
    field2ac: {left: 0, top: 0, right: 1024, bottom: 768}};
  const entries = new Map(), registry = createBrowserOptionPlatform({namespace: 'authored-garden', storage: {
    getItem: key => entries.get(key) ?? null, setItem: (key, value) => entries.set(key, value),
  }});
  const moduleNamed = name => NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.find(module => module.container === `Toyz/${name}.toy`);
  const canModule = moduleNamed('Watering Can'), seedModule = moduleNamed('Daisy Seeds');
  assert.ok(canModule && seedModule);
  const canPose = frame(96, 66, 64, 48), seedPose = frame(124, 86, 8, 8);
  const boxPose = frame(104, 74, 48, 32);
  const sprout = frame(122, 78, 12, 16), grown = frame(120, 72, 16, 22);
  const packet = groups => ({bytes: authoredNativeFilmstripGroups(groups)});
  const canFilms = new Map([
    ['WCAN_X1', packet([
      ...['RestingA', 'GrabbedA', 'DroppedA'].map(name => [name, [canPose]]),
      ['PourA', [canPose, canPose]], ['PourB', [canPose, canPose]], ['PourC', [canPose]],
    ])],
    ['WCAN_X1_AWAY', packet([['AwayA', [canPose]]])],
  ]);
  const seedFilms = new Map([
    ['SBOX_D1', packet(['RestingA', 'GrabbedA', 'DroppedA'].map(name => [name, [boxPose]]))],
    ['SBOX_D1_AWAY', packet([['AwayA', [boxPose]]])],
    ['SEED_D1', packet([
      ...['RestingA', 'GrabbedA', 'DroppedA'].map(name => [name, [seedPose]]),
      ['UsedAF', [sprout]], ['UsedAE', [grown]],
    ])],
    ['SEED_D1_AWAY', packet([['AwayA', [seedPose]]])],
  ]);
  const manager = createNativeOberonStorage(heap, heap.registerStaticStorage(new Uint8Array(0x64)));
  const world = {
    ...heap.hostServices, ...registry.hostServices,
    global66a094: null, global66ab54: null, global66ac48: null,
    global663238: {field120: -1},
    getShell: () => shell, getShlGlobals: () => shell, getScriptCallbackGlobals: () => shell,
    getCursorSprite: () => cursor, getPettingScene: () => null,
    getNativeApplicationGlobals: () => ({field24: null}),
    getAlpoInitializationRegistry: () => ({actors: manager.field4c, count: manager.field50, minimumId: 100}),
    getReservedAlpoInitializationIds: () => ({entries: [], count: 0}),
    getNativeAlpoEventSoundStackBytes: scratch,
    getNativeAreaConstructionScratch: () => allocateNativeAutomaticBytes(52),
    getNativeBackYardInitializationStackBytes: scratch,
    getNativeFamilyRoomPhaseStackBytes: scratch,
    getNativeFilmstripStackBytes: allocateNativeAutomaticBytes,
    getNativeRegionAddStackBytes: allocateNativeAutomaticBytes,
    getNativeStarterToyAssetsScratch: scratch,
    resolveReferenceLinkHead: (actor, offset) => (actor.execution ?? actor)[`field${offset.toString(16)}`],
    mapNativeLoadInfoId: id => id,
    nextRandom: () => 0,
    updateInitGasGuage() {}, registerNativeExitHandler() {},
    resetNativeAlpoInputCursor() {}, setNativeAlpoInputCursor() {},
    loadNativeAlpoGlobalSound: () => 0,
    readNativeHostOption(_receiver, name, cell, size, type, readOnly) {
      assert.deepEqual([size, type], [4, 3]);
      cell.field0 = scalar.read(world.global6658d0, name, cell.field0, readOnly);
    },
    writeNativeHostOption(_receiver, name, cell, size, type) {
      assert.deepEqual([size, type], [4, 3]);
      scalar.write(world.global6658d0, name, cell.field0);
    },
    loadNativeStarterToyString(owner, id, target) {
      assert.equal(id, 1002);
      assert.ok(owner === canModule || owner === seedModule);
      target.set(encode(owner === canModule ? 'WCan_X1' : 'SBox_D1'));
    },
    loadNativeStarterToySounds() {}, loadNativeStarterToyBanner() {},
    getRawMemoryLibrary: library => libraries.clone(library),
    getRawMemoryLibraryHandles: library => libraries.handles(library),
    findResource(owner, name, type) {
      assert.equal(type.toLowerCase(), 'spr');
      assert.ok(owner === canModule || owner === seedModule);
      const resource = (owner === canModule ? canFilms : seedFilms).get(name.toUpperCase());
      assert.ok(resource, name);
      return resource;
    },
    sizeofResource: (_owner, resource) => resource.bytes.length,
    loadResource: (_owner, resource) => resource,
    lockResource: resource => resource.bytes,
    freeResource() {},
    // Held geometry runs as in AlpoSprite::RunUpdate. The loose actors rest at the authored positions.
    runNativeFamilyRoomToyBaseUpdate(actor) {
      updateChildren(actor.execution.field3430, 8);
      if (actor.execution.field3c38 === cursor) createNativeAlpoGrabbed(world).run(actor);
    },
  };
  world.castNativeHost = createNativeSharedWorldRouting(world, heap).hostServices.castNativeHost;
  const allocate = world.allocateNativePetConstruction, libraries = createNativeResourceLibrary(world);
  world.deleteRawMemoryLibrary = libraries.deleteLibrary;
  const scalar = createNativeApplicationScalarOptions(world);
  createNativeOberonConstruction(world).construct(manager);
  bindNativeOberonGlobals(world, manager);
  const areaRegistry = createNativeAreaRegistration(world), membership = createNativeSceneMembership(world);
  world.assignWorldSceneReference = areaRegistry.assign;
  bindNativeSpriteReferenceGlobals(world, constructNativeSpriteReference({}), constructNativeSpriteReference({}));
  world.global6658d0 = createNativeOptionStorage(world).initialize(heap.registerStaticStorage(new Uint8Array(0x3000)));
  createNativeAlpoEventSound(world).initialize(heap.registerStaticStorage(new Uint8Array(0x194)));
  initializeNativeFilmstripCache(world, heap);

  const area = createNativeBackYardConstruction(world).construct(allocate(0xd00), yardModule);
  const crib = createNativeAreaConstruction(world).constructCrib(allocate(0xaf4));
  for (const [room, title] of [[area, 'Back Yard'], [crib, 'Crib']]) {
    room.field32a.set(encode(title));
    room.field10c = 3;
    areaRegistry.add(manager, room);
  }
  areaRegistry.assign(manager.field4, area);
  areaRegistry.assign(manager.field14, area);
  if(restored)world.restoredRoomSet={'Back Yard':{}};
  createNativeBackYardInitialization(world).configureRegions(area);
  const cursor = world.global66a338 = constructNativeCursor(heap, allocate(0x3cdc), world);
  membership.addToCurrent(manager, cursor, -1);

  const factory = createNativeFamilyRoomToyFactory(world, heap), loadInfo = createNativeBreedLoadInfo(world);
  function download(module, name, selector) {
    const info = loadInfo.construct(allocate(0x430), 10100 + selector, name);
    info.field308 = selector;
    const library = libraries.constructSmall(libraries.allocateObject(0x1c), module, null);
    return factory.getSprite(module, info, library);
  }
  world.loadNativeHostToyDownload = (type, path, selector) => {
    assert.deepEqual([type, path, selector], [2, '\\Resource\\Toyz\\Daisy Seeds.toy', 1]);
    return download(seedModule, 'Daisy Seed', selector);
  };
  function add(module, name, selector, [x, y], width, height) {
    const actor = download(module, name, selector);
    createNativeAdoptionStarterToyInitialization(world).initialize(actor, 1, 0);
    membership.addToCurrent(manager, actor, -1);
    createNativeAlpoDrawPoint(actor, world).setDrawRect({field0: x - width / 2, field4: y - height / 2,
      field8: x + width / 2, fieldc: y + height / 2});
    return actor;
  }
  const can = add(canModule, 'Watering Can', 0, canHome, 64, 48);
  if (withSeedBox) world.global66ab54 = createNativeCaseConstruction(world).construct(allocate(0x43bc));
  const box = withSeedBox ? add(seedModule, 'Daisy Seeds', 0, boxHome, 48, 32) : null;
  const seed = withSeedBox ? null : add(seedModule, 'Daisy Seed', 1, seedHome, 8, 8);
  if (box) createNativeFamilyRoomToyInitialization(world).invoke(box, box.execution.field0, 0x1ac, 1);
  const phases = createNativeFamilyRoomToyPhases(world, updateChildren);
  function contents(host) {
    return Array.from({length: host.field114}, (_, index) => heap.readPointer(host.field110, index * 4)).filter(Boolean);
  }
  function updateChildren(host, slot) {
    for (const actor of contents(host)) {
      if (actor !== cursor) phases.invokeHost(actor, actor.execution.field3430.field0, slot);
    }
  }
  const links = createNativeReferenceLink(world), frames = createNativeFilmstripFrames(world);
  function step([x, y], down) {
    Object.assign(shell, {field300: shell.field2f8, field304: shell.field2fc, field2f8: x, field2fc: y,
      flag2db: shell.flag2da, flag2da: Number(down)});
    for (const slot of [0, 4, 8]) updateChildren(area, slot);
    if (world.global66a098.fieldc !== null) links.assign(world.global66a098, null);
  }
  return {heap, world, area, crib, cursor, can, seed, box, contents, step, registry,
    assertGroup(actor, name) {
      const film = actor.execution.field3c24, index = frames.find(film, name);
      assert.notEqual(index & 0xffff, 0xffff, name);
      assert.equal(film.field112, index, name);
    },
  };
}

test('authored Back Yard Daisy Seeds box refills when its seed is dragged onto the lawn', () => {
  const {heap, area, cursor, box, contents, step, assertGroup} = garden({withSeedBox: true});
  const host = box.execution.field3430;
  assert.equal(contents(host).length, 1);
  const [first] = contents(host);
  const planted = first.execution;
  assert.equal(planted.field3b64, host);
  assert.deepEqual(bounds(box), [276, 214, 324, 246]);
  const [left, top, right, bottom] = [planted.field3bb0, planted.field3bb4, planted.field3bb8, planted.field3bbc];
  assert.deepEqual([left, top, right, bottom], [276, 214, 324, 234]);

  const from = [300, 224];
  step(from, false);
  step(from, true);
  assert.equal(planted.field3c38, cursor);
  assert.equal(planted.field3b64, area);
  assert.equal(box.execution.field3c38, null);
  assertGroup(first, 'GrabbedA');
  assert.equal(contents(host).length, 1);
  const [replacement] = contents(host);
  assert.notEqual(replacement, first);
  assert.equal(replacement.execution.field3b64, host);
  assert.equal(replacement.execution.field3c38, null);

  step(lawn, true);
  step(lawn, false);
  assert.equal(planted.field3c38, null);
  assert.equal(planted.field3b64, area);
  assert.deepEqual(bounds(first), [396, 556, 404, 564]);
  assert.ok(planted.field3c84 > 1000, 'the extracted seed starts the regular rooting timer on release');
  assert.deepEqual(contents(host), [replacement]);
  assert.equal(box.execution.field3b64, area);
  assert.deepEqual(bounds(box), [276, 214, 324, 246]);
  assert.deepEqual(heap.stackDiagnostics(), {frames: 0, bytes: 0});
});

test('ending a toy-only Test Pen trial releases the packet and its seed before returning', async () => {
  for (const plant of [false, true]) {
    const {world, heap, area, crib, can, box, cursor, contents, step} = garden({withSeedBox: true});
    const queue = {field0: null, field4: 0, field8: 0};
    Object.assign(world, {
      retiringDormantRoom: true,
      removeNativeSceneActorGraphics() {},
      saveNativeAlpoHost4c18d0() {},
      getNativeResourceLibraryModuleQueue: () => queue,
      freeLibrary() {},
    });
    // Leave a normal toy outside the pen. The trial must not collect it.
    const manager = world.global66a810;
    createNativeSceneMembership(world).moveToArea(manager, can, crib, -1);
    const context = {world, heap, drive(task) { assert.ok(task.next().done); }};
    if (plant) {
      step([300, 224], false);
      step([300, 224], true);
      step(lawn, true);
      step(lawn, false);
    }
    const pending = removeTrialToy(context, box);
    await drainTrialScene(context, area, pending);
    assert.deepEqual(contents(area), [cursor]);
    assert.equal(manager.actorCount, 1);
    assert.equal(manager.actors[0], can);
    assert.deepEqual(contents(crib), [can]);
  }
});

test('native seed planting follows each Back Yard’s authored region 2',()=>{
 for(const restored of [false,true]){
  const {world,area}=garden({restored});
  const seeds=createNativeSpriteSeed(world);
  assert.equal(seeds.plantable(area,{field0:100,field4:283}),Number(!restored));
  assert.equal(seeds.plantable(area,{field0:100,field4:300}),1);
  assert.equal(seeds.plantable(area,{field0:100,field4:260}),0);
 }
});

test('authored Back Yard Watering Can helps a loose Daisy seed root and grow', () => {
  const {heap, area, cursor, can, seed, step, registry, assertGroup} = garden();
  const water = can.execution, plant = seed.execution;
  step(seedHome, false);
  step(seedHome, true);
  assert.equal(plant.field3c38, cursor);
  step(lawn, true);
  step(lawn, false);
  assert.equal(plant.field3c38, null);
  assert.equal(plant.field3b64, area);
  assert.deepEqual(bounds(seed), [396, 556, 404, 564]);
  assert.ok(plant.field3c84 > 1000, 'dropping the seed restarts the regular rooting timer');

  step(canHome, false);
  step(canHome, true);
  assert.equal(water.field3c38, cursor);
  step([400, 548], true);
  assert.equal(water.flag3c68, 0, 'overlapping the can body outside the pour band stays dry');
  assert.equal(plant.field3c80, 0);
  step(pour, true);
  assert.deepEqual(bounds(can), [392, 524, 456, 572]);
  assert.equal(water.flag3c68, 1);
  assertGroup(can, 'PourA');
  step(pour, true);
  assert.equal(plant.field3c80, 3);
  assert.ok(plant.field3c84 <= 320);
  step(canHome, true);
  step(canHome, true);
  assert.equal(water.flag3c68, 0);
  assertGroup(can, 'PourC');
  step(canHome, false);

  const wait = count => {
    for (let tick = 0; tick < count; tick++) step(canHome, false);
  };
  wait(plant.field3c84 - 1);
  assert.equal(plant.flag3c70, 0);
  wait(1);
  assert.equal(plant.flag3c68, 0);
  assert.equal(plant.flag3c70, 1);
  assert.equal(plant.field3c78, 5);
  assert.equal(plant.flag3667, 0);
  assert.equal(plant.field3b6c, -10000);
  assertGroup(seed, 'UsedAF');
  assert.deepEqual(dimensions(seed), [12, 16]);

  step(canHome, true);
  assert.equal(water.field3c38, cursor);
  step(pour, true);
  step(pour, true);
  assert.equal(plant.field3c80, 3);
  assert.ok(plant.field3c84 <= 320);
  step(canHome, true);
  step(canHome, false);
  wait(plant.field3c84 - 1);
  assert.equal(plant.field3c78, 5);
  wait(1);
  assert.equal(plant.field3c78, 4);
  assert.equal(plant.field3c7c, 20);
  assert.equal(plant.field3c80, 2);
  assertGroup(seed, 'UsedAE');
  assert.deepEqual(dimensions(seed), [16, 22]);
  assert.equal(plant.field3b64, area);
  assert.equal(water.field3c38, null);
  assert.deepEqual(registry.diagnostics(), {openKeys: 0});
  assert.deepEqual(heap.stackDiagnostics(), {frames: 0, bytes: 0});
});
