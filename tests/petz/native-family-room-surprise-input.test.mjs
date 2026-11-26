import assert from 'node:assert/strict';
import test from 'node:test';
import {allocateNativeAutomaticBytes, createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createBrowserOptionPlatform} from '../../web/petz/browser-option-platform.js';
import {createNativeAdoptionStarterToyInitialization} from '../../web/petz/native-adoption-starter-toy-initialization.js';
import {createNativeAlpoDrawPoint} from '../../web/petz/native-alpo-draw-point.js';
import {createNativeAlpoEventSound} from '../../web/petz/native-alpo-event-sound.js';
import {createNativeAlpoGrabbed} from '../../web/petz/native-alpo-grabbed.js';
import {createNativeApplicationScalarOptions} from '../../web/petz/native-application-scalar-options.js';
import {createNativeAreaConstruction} from '../../web/petz/native-area-construction.js';
import {createNativeAreaRegistration} from '../../web/petz/native-area-registration.js';
import {createNativeBreedLoadInfo, nativeLoadInfoRows} from '../../web/petz/native-breed-load-info.js';
import {constructNativeCursor} from '../../web/petz/native-cursor-construction.js';
import {createNativeDownloadLoading} from '../../web/petz/native-download-loading.js';
import {createNativeFamilyRoomConstruction, NATIVE_FAMILY_ROOM_MODULE_SHA256} from '../../web/petz/native-family-room-construction.js';
import {createNativeFamilyRoomToyFactory} from '../../web/petz/native-family-room-toy-factory.js';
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
import {nativeSurpriseKind} from '../../web/petz/native-surprise.js';
import {createNativeWorldUpdate} from '../../web/petz/native-world-update.js';
import {authoredNativeFilmstripGroups} from './authored-native-filmstrip.js';

const encode = text => new TextEncoder().encode(text + '\0');
const scratch = (_actor, size) => allocateNativeAutomaticBytes(size);
const toyPath = '\\Resource\\Toyz\\Surprise.toy';
const roomModule = {container: 'Area/Family Room.env', sha256: NATIVE_FAMILY_ROOM_MODULE_SHA256};
const frame = (left, top, width, height) => ({left, top, width, height});
const bounds = ({execution: s}) => [s.field140, s.field144, s.field148, s.field14c];
const center = ([left, top, right, bottom]) => [Math.trunc((left + right) / 2), Math.trunc((top + bottom) / 2)];
const kindOf = actor => nativeSurpriseKind(actor.execution.field0);

function surpriseRoom() {
  const module = NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.find(module => module.container === 'Toyz/Surprise.toy');
  assert.ok(module);
  const heap = createNativeRuntimeMemory({allocateBytes: size => new Uint8Array(size)});
  const entries = new Map(), registry = createBrowserOptionPlatform({namespace: 'authored-surprise', storage: {
    getItem: key => entries.get(key) ?? null, setItem: (key, value) => entries.set(key, value),
  }});
  const shell = {flag18: 0, flag2b: 0, flag2d: 0, flag2d0: 0, flag2d1: 0, flag2da: 0, flag2db: 0,
    field38: 'C:\\Petz', field278: 2, field368: 0, field378: 0, field4fc: 0,
    field288: 0, field28c: 0, field290: 1024, field294: 768,
    field2ac: {left: 0, top: 0, right: 1024, bottom: 768}};
  const resources = new Map();
  const stills = (names, pose) => names.map(name => [name, [pose]]);
  function film(stem, groups) { resources.set(stem, {bytes: authoredNativeFilmstripGroups(groups)}); }
  const presentPose = frame(78, 50, 100, 80), lidPose = frame(78, 79, 100, 22), makerPose = frame(114, 78, 28, 24);
  film('PRES_W1', stills(['RestingA', 'RestingB', 'GrabbedA', 'GrabbedB', 'DroppedA', 'DroppedB'], presentPose));
  film('PRES_W1_AWAY', stills(['AwayA', 'AwayB'], presentPose));
  film('PRES_W2', stills(['RestingA', 'GrabbedA', 'DroppedA'], lidPose));
  film('PRES_W2_AWAY', stills(['AwayA'], lidPose));
  film('BUBL_B1', [...stills(['RestingA', 'GrabbedA', 'DroppedA'], makerPose), ['UsedA', Array(32).fill(makerPose)]]);
  film('BUBL_B1_AWAY', stills(['AwayA'], makerPose));
  film('BUBL_B2', [['UsedD', [frame(126, 88, 4, 4), frame(125, 87, 6, 6)]]]);

  const manager = createNativeOberonStorage(heap, heap.registerStaticStorage(new Uint8Array(0x64)));
  const world = {
    ...heap.hostServices, ...registry.hostServices,
    global66a094: null, global66ab54: null, global66ac48: null, global66a678: 0,
    global663238: {field120: -1},
    getShell: () => shell, getShlGlobals: () => shell, getScriptCallbackGlobals: () => shell,
    getCursorSprite: () => cursor, getPettingScene: () => null,
    getNativeApplicationGlobals: () => ({field24: null}),
    getAlpoInitializationRegistry: () => ({actors: manager.field4c, count: manager.field50, minimumId: 100}),
    getReservedAlpoInitializationIds: () => ({entries: [], count: 0}),
    getNativeAlpoEventSoundStackBytes: scratch,
    getNativeAreaConstructionScratch: () => allocateNativeAutomaticBytes(52),
    getNativeFamilyRoomPhaseStackBytes: scratch,
    getNativeFilmstripStackBytes: allocateNativeAutomaticBytes,
    getNativeRegionAddStackBytes: allocateNativeAutomaticBytes,
    getNativeStarterToyAssetsScratch: scratch,
    getNativeSurpriseStackBytes: scratch,
    resolveReferenceLinkHead: (actor, offset) => (actor.execution ?? actor)[`field${offset.toString(16)}`],
    mapNativeLoadInfoId: id => id,
    nextRandom: () => 396,
    registerNativeExitHandler() {}, updateInitGasGuage() {}, removeNativeSceneActorGraphics() {},
    resetNativeAlpoInputCursor() {}, setNativeAlpoInputCursor() {},
    loadNativeAlpoGlobalSound: () => 0,
    readNativeHostOption(_receiver, name, cell, size, type, readOnly) {
      assert.deepEqual([size, type], [4, 3]);
      cell.field0 = scalars.read(world.global6658d0, name, cell.field0, readOnly);
    },
    writeNativeHostOption(_receiver, name, cell, size, type) {
      assert.deepEqual([size, type], [4, 3]);
      scalars.write(world.global6658d0, name, cell.field0);
    },
    loadNativeStarterToySounds() {}, loadNativeStarterToyBanner() {},
    loadNativeStarterToyString(owner, id, target) {
      assert.equal(owner, module);
      assert.equal(id, 1002);
      target.set(encode('Pres_W1'));
    },
    loadLibraryA(path) {
      assert.equal(path, `C:\\Petz${toyPath}`);
      return module;
    },
    getProcAddress: (owner, entry) => factory.getProcAddress(owner, entry),
    invokeNativeDownloadExport: (owner, entry, ...args) => factory.invokeExport(owner, entry, ...args),
    getRawMemoryLibrary: library => libraries.clone(library),
    getRawMemoryLibraryHandles: library => libraries.handles(library),
    findResource(owner, name, type) {
      assert.equal(owner, module);
      assert.equal(type.toLowerCase(), 'spr');
      const resource = resources.get(name.toUpperCase());
      assert.ok(resource, name);
      return resource;
    },
    sizeofResource: (_owner, resource) => resource.bytes.length,
    loadResource: (_owner, resource) => resource,
    lockResource: resource => resource.bytes,
    freeResource() {},
    // Keep native child traversal and held movement with the authored loose objects at rest.
    runNativeFamilyRoomToyBaseUpdate(actor) {
      roomUpdate.updateScenePhase(actor.execution.field3430, 8);
      if (actor.execution.field3c38 === cursor) createNativeAlpoGrabbed(world).run(actor);
    },
    dispatchWorldSpriteUpdate(actor, receiver, slot) {
      if (actor !== cursor) phases.invokeHost(actor, receiver.field0, slot);
    },
  };
  const allocate = world.allocateNativePetConstruction, libraries = createNativeResourceLibrary(world);
  const factory = createNativeFamilyRoomToyFactory(world, heap), scalars = createNativeApplicationScalarOptions(world);
  const roomUpdate = createNativeWorldUpdate(shell, world);
  const phases = createNativeFamilyRoomToyPhases(world, roomUpdate.updateScenePhase);
  createNativeOberonConstruction(world).construct(manager);
  bindNativeOberonGlobals(world, manager);
  world.castNativeHost = createNativeSharedWorldRouting(world, heap).hostServices.castNativeHost;
  const areaRegistry = createNativeAreaRegistration(world), membership = createNativeSceneMembership(world);
  world.assignWorldSceneReference = areaRegistry.assign;
  bindNativeSpriteReferenceGlobals(world, constructNativeSpriteReference({}), constructNativeSpriteReference({}));
  world.global6658d0 = createNativeOptionStorage(world).initialize(heap.registerStaticStorage(new Uint8Array(0x3000)));
  createNativeAlpoEventSound(world).initialize(heap.registerStaticStorage(new Uint8Array(0x194)));
  initializeNativeFilmstripCache(world, heap);

  const names = ['Surprise', 'Surprise Lid', 'Bubble Maker', 'Bubble'];
  world.global66a348 = allocate(names.length * 0x430);
  world.global66a34c = names.length;
  const loadInfo = createNativeBreedLoadInfo(world), rows = nativeLoadInfoRows(world.global66a348);
  names.forEach((name, selector) => {
    const info = loadInfo.construct(rows[selector], 10177 + selector, name);
    info.field308 = selector;
    info.field314 = selector === 0 ? 3 : 1;
    info.field202.set(encode(toyPath));
  });

  const area = createNativeFamilyRoomConstruction(world).construct(allocate(0xc8c), roomModule);
  const crib = createNativeAreaConstruction(world).constructCrib(allocate(0xaf4));
  for (const [room, title] of [[area, 'Family Room'], [crib, 'Crib']]) {
    room.field9.set(encode(title));
    room.field32a.set(encode(title));
    room.field10c = 3;
    areaRegistry.add(manager, room);
  }
  area.flag8 = 1;
  areaRegistry.assign(manager.field4, area);
  areaRegistry.assign(manager.field14, area);
  const cursor = world.global66a338 = constructNativeCursor(heap, allocate(0x3cdc), world);
  membership.addToCurrent(manager, cursor, -1);
  const present = createNativeDownloadLoading(world, heap).load(2, encode(toyPath), 0);
  createNativeAdoptionStarterToyInitialization(world).initialize(present, 1, 0);
  membership.addToCurrent(manager, present, -1);
  createNativeAlpoDrawPoint(present, world).setDrawRect({field0: 460, field4: 470, field8: 560, fieldc: 550});

  const links = createNativeReferenceLink(world), frames = createNativeFilmstripFrames(world);
  return {heap, area, cursor, present, registry,
    members: host => heap.pointerWords(host.field110).slice(0, host.field114).filter(Boolean),
    step([x, y], down) {
      Object.assign(shell, {field300: shell.field2f8, field304: shell.field2fc, field2f8: x, field2fc: y,
        flag2db: shell.flag2da, flag2da: Number(down), field368: shell.field368 + 1});
      for (const slot of [0, 4, 8]) roomUpdate.updateScenePhase(area, slot);
      if (world.global66a098.fieldc !== null) links.assign(world.global66a098, null);
    },
    assertGroup(actor, name) {
      const film = actor.execution.field3c24, index = frames.find(film, name);
      assert.notEqual(index & 0xffff, 0xffff, name);
      assert.equal(film.field112, index, name);
    },
  };
}

test('authored Family Room Surprise opens for its Bubble Maker and closes with the same lid', () => {
  const {heap, area, cursor, present, registry, members, step, assertGroup} = surpriseRoom();
  const state = present.execution, host = state.field3430;
  step([850, 650], false);
  const [maker, lid] = ['bubblemaker', 'surpriselid'].map(kind => members(host).find(actor => kindOf(actor) === kind));
  assert.ok(maker && lid, 'native OnceOnly fills both child selectors');
  assert.equal(host.field10c, 0);
  assertGroup(present, 'RestingA');
  assert.equal(lid.execution.field3b64, host);
  assert.equal(maker.execution.field3b64, host);

  const withdraw = (actor, destination) => {
    const pickup = center(bounds(actor));
    step(pickup, false);
    step(pickup, true);
    assert.equal(actor.execution.field3c38, cursor);
    assert.equal(state.field3c38, null);
    step(destination, true);
    step(destination, false);
    assert.equal(actor.execution.field3c38, null);
    assert.equal(actor.execution.field3b64, area);
    assert.equal(members(area).filter(member => member === actor).length, 1);
  };
  withdraw(lid, [700, 620]);
  assert.equal(host.field10c, 3);
  assert.deepEqual(members(host), [maker]);
  assertGroup(present, 'RestingB');

  withdraw(maker, [220, 620]);
  assert.deepEqual(members(host), []);
  const bubbles = members(area).filter(actor => kindOf(actor) === 'bubble');
  assert.ok(bubbles.length > 0, 'the real Bubble Maker produces a bubble while the present is open');
  assert.ok(bubbles.every(actor => actor.execution.field399c === 3 && actor.execution.flag366a === 0));

  const pickup = center(bounds(lid));
  step(pickup, false);
  step(pickup, true);
  assert.equal(lid.execution.field3c38, cursor);
  const band = [state.field3c68, state.field3c6c, state.field3c70, state.field3c74];
  const seal = center(band);
  step(seal, true);
  step(seal, false);
  step(seal, false);
  assert.equal(host.field10c, 0);
  assertGroup(present, 'RestingA');
  assert.deepEqual(members(host), [lid]);
  assert.equal(lid.execution.field3b64, host);
  assert.equal(lid.execution.field3c38, null);
  assert.deepEqual(bounds(lid).slice(0, 2), bounds(present).slice(0, 2));
  assert.equal(maker.execution.field3b64, area);
  assert.ok(!members(area).includes(lid));
  assert.deepEqual(registry.diagnostics(), {openKeys: 0});
  assert.deepEqual(heap.stackDiagnostics(), {frames: 0, bytes: 0});
});
