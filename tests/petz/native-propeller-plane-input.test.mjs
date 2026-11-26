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
import {createNativeBreedLoadInfo} from '../../web/petz/native-breed-load-info.js';
import {constructNativeCursor} from '../../web/petz/native-cursor-construction.js';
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
import {authoredNativeFilmstripGroups} from './authored-native-filmstrip.js';

const roomModule = {container: 'Area/Family Room.env', sha256: NATIVE_FAMILY_ROOM_MODULE_SHA256};
const planeModule = NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.find(module => module.container === 'Toyz/Propeller Plane.toy');
const encode = text => new TextEncoder().encode(text + '\0');
const scratch = (_actor, size) => allocateNativeAutomaticBytes(size);
const center = ({execution: s}) => [Math.trunc((s.field140 + s.field148) / 2), Math.trunc((s.field144 + s.field14c) / 2)];

function planeRoom() {
  const heap = createNativeRuntimeMemory({allocateBytes: size => new Uint8Array(size)});
  const entries = new Map(), registry = createBrowserOptionPlatform({namespace: 'authored-plane', storage: {
    getItem: key => entries.get(key) ?? null, setItem: (key, value) => entries.set(key, value),
  }});
  const shell = {flag18: 0, flag2b: 0, flag2d: 0, flag2d0: 0, flag2d1: 0, flag2da: 0, flag2db: 0,
    field38: '', field378: 0, field4fc: 0, field288: 0, field28c: 0, field290: 1024, field294: 768,
    field2b0: 0, field2b4: 1024, field2b8: 768, field2ac: {left: 0, top: 0, right: 1024, bottom: 768}};
  const pose = (width, height) => ({left: 128 - width / 2, top: 90 - height / 2, width, height});
  const rest = pose(48, 24), land = pose(44, 30);
  const packet = groups => ({bytes: authoredNativeFilmstripGroups(groups)});
  const flight = flightFrames => packet([
    ['RestingA', [rest]], ['GrabbedA', [rest]], ['DroppedA', [land]],
    ['FlyA', flightFrames], ['LandA', [land, rest]],
  ]);
  const resources = new Map([
    ['PLAN_B1', flight([pose(52, 22), pose(56, 20), pose(52, 22)])],
    ['PLAN_B1B', flight([pose(58, 18), pose(62, 16), pose(58, 18)])],
    ['PLAN_B1_AWAY', packet([['AwayA', [rest]]])],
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
    getNativeFamilyRoomPhaseStackBytes: scratch,
    getNativeFilmstripStackBytes: allocateNativeAutomaticBytes,
    getNativePropellerPlaneStackBytes: scratch,
    getNativeRegionAddStackBytes: allocateNativeAutomaticBytes,
    getNativeStarterToyAssetsScratch: scratch,
    resolveReferenceLinkHead: (actor, offset) => (actor.execution ?? actor)[`field${offset.toString(16)}`],
    mapNativeLoadInfoId: id => id,
    nextRandom: () => 0,
    registerNativeExitHandler() {}, updateInitGasGuage() {},
    resetNativeAlpoInputCursor() {}, setNativeAlpoInputCursor() {},
    loadNativeAlpoGlobalSound: () => 0,
    loadNativeStarterToySounds() {}, loadNativeStarterToyBanner() {},
    loadNativeStarterToyString(owner, id, target) {
      assert.equal(owner, planeModule);
      assert.equal(id, 1002);
      target.set(encode('Plan_B1'));
    },
    getRawMemoryLibrary: library => libraries.clone(library),
    getRawMemoryLibraryHandles: library => libraries.handles(library),
    findResource(owner, name, type) {
      assert.equal(owner, planeModule);
      assert.equal(type.toLowerCase(), 'spr');
      const resource = resources.get(name.toUpperCase());
      assert.ok(resource, name);
      return resource;
    },
    sizeofResource: (_owner, resource) => resource.bytes.length,
    loadResource: (_owner, resource) => resource,
    lockResource: resource => resource.bytes,
    freeResource() {},
    // The normal held path and the Plane's airborne motion both run. The
    // fixture keeps the loose Plane at its landing position after flight.
    runNativeFamilyRoomToyBaseUpdate(actor) {
      if (actor.execution.field3c38 === cursor) createNativeAlpoGrabbed(world).run(actor);
    },
  };
  const allocate = world.allocateNativePetConstruction, libraries = createNativeResourceLibrary(world);
  createNativeOberonConstruction(world).construct(manager);
  bindNativeOberonGlobals(world, manager);
  const areaRegistry = createNativeAreaRegistration(world), membership = createNativeSceneMembership(world);
  world.assignWorldSceneReference = areaRegistry.assign;
  bindNativeSpriteReferenceGlobals(world, constructNativeSpriteReference({}), constructNativeSpriteReference({}));
  world.global6658d0 = createNativeOptionStorage(world).initialize(heap.registerStaticStorage(new Uint8Array(0x3000)));
  createNativeAlpoEventSound(world).initialize(heap.registerStaticStorage(new Uint8Array(0x194)));
  initializeNativeFilmstripCache(world, heap);

  const room = createNativeFamilyRoomConstruction(world).construct(allocate(0xc8c), roomModule);
  const crib = createNativeAreaConstruction(world).constructCrib(allocate(0xaf4));
  for (const [area, title] of [[room, 'Family Room'], [crib, 'Crib']]) {
    area.field32a.set(encode(title));
    area.field10c = 3;
    areaRegistry.add(manager, area);
  }
  areaRegistry.assign(manager.field4, room);
  areaRegistry.assign(manager.field14, room);
  const cursor = world.global66a338 = constructNativeCursor(heap, allocate(0x3cdc), world);
  membership.addToCurrent(manager, cursor, -1);
  const info = createNativeBreedLoadInfo(world).construct(allocate(0x430), 10100, 'Propeller Plane');
  info.field308 = 0;
  const library = libraries.constructSmall(libraries.allocateObject(0x1c), planeModule, null);
  const plane = createNativeFamilyRoomToyFactory(world, heap).getSprite(planeModule, info, library);
  assert.ok(plane);
  createNativeAdoptionStarterToyInitialization(world).initialize(plane, 1, 0);
  membership.addToCurrent(manager, plane, -1);
  createNativeAlpoDrawPoint(plane, world).setDrawRect({field0: 276, field4: 338, field8: 324, fieldc: 362});

  const phases = createNativeFamilyRoomToyPhases(world, () => {});
  const links = createNativeReferenceLink(world), frames = createNativeFilmstripFrames(world);
  function step([x, y], down) {
    Object.assign(shell, {field300: shell.field2f8, field304: shell.field2fc, field2f8: x, field2fc: y,
      flag2db: shell.flag2da, flag2da: Number(down)});
    const host = plane.execution.field3430;
    for (const slot of [0, 4, 8]) phases.invokeHost(plane, host.field0, slot);
    if (world.global66a098.fieldc !== null) links.assign(world.global66a098, null);
  }
  return {heap, room, cursor, plane, step, registry,
    frameIndex(name) {
      const index = frames.find(plane.execution.field3c24, name);
      assert.notEqual(index & 0xffff, 0xffff, name);
      return index;
    },
  };
}

test('authored Propeller Plane flicks fly in either direction, land and return to physical play', () => {
  const {heap, room, cursor, plane, step, registry, frameIndex} = planeRoom();
  const s = plane.execution, bytes = heap.bytes(plane);
  const data = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const speed = () => data.getFloat64(0x3bd0, true);
  const width = () => s.field148 - s.field140;
  const originalId = s.field3694;
  const left = s.field3c84, right = s.field3c88;
  assert.notEqual(left, right);
  assert.equal(s.field3c24, left);
  assert.equal(s.flag3669, 1);
  const pickup = center(plane);
  step(pickup, false);
  step(pickup, true);
  assert.equal(s.field3c38, cursor);

  step([410, 350], false);
  assert.equal(s.field3c38, null);
  assert.equal(s.flag3669, 0);
  assert.equal(s.field3c24, right);
  assert.equal(speed(), 28);
  assert.equal(s.field3c24.field112, frameIndex('FlyA'));
  assert.equal(width(), 58);
  const [firstX] = center(plane);
  step([410, 350], false);
  assert.ok(center(plane)[0] > firstX);
  assert.equal(width(), 62);

  const landing = frameIndex('LandA'), resting = frameIndex('RestingA');
  let landed = false;
  for (let tick = 0; tick < 20 && s.field3c24.field112 !== resting; tick++) {
    step([410, 350], false);
    if (s.field3c24.field112 === landing) {
      landed = true;
      assert.equal(s.flag3669, 1);
      assert.equal(speed(), 16);
    }
  }
  assert.equal(landed, true);
  assert.equal(s.field3c24.field112, resting);

  step(center(plane), true);
  assert.equal(s.field3c38, cursor);
  step([700, 430], true);
  step([590, 430], false);
  assert.equal(s.flag3669, 0);
  assert.equal(s.field3c24, left);
  assert.equal(speed(), 28);
  assert.equal(s.field3c24.field112, frameIndex('FlyA'));
  assert.equal(width(), 52);
  const [leftwardX] = center(plane);
  step([590, 430], false);
  assert.ok(center(plane)[0] < leftwardX);

  step(center(plane), true);
  assert.equal(s.field3c38, cursor);
  step([540, 525], true);
  step([540, 525], false);
  assert.equal(s.field3c38, null);
  assert.equal(speed(), 0);
  assert.equal(s.flag3669, 1);
  step([540, 525], false);
  assert.equal(s.field3c24.field112, frameIndex('RestingA'));
  assert.equal(s.field3694, originalId);
  assert.equal(s.field3b64, room);
  assert.deepEqual(registry.diagnostics(), {openKeys: 0});
  assert.deepEqual(heap.stackDiagnostics(), {frames: 0, bytes: 0});
});
