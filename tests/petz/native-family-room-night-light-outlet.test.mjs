import {createNativeKitchenConstruction, NATIVE_KITCHEN_MODULE_SHA256} from '../../web/petz/native-kitchen-construction.js';
import {createNativeKitchenInitialization} from '../../web/petz/native-kitchen-initialization.js';
import {constructRestoredArea} from '../../web/petz/native-restored-areas.js';
import {createNativeRestoredClosets} from '../../web/petz/native-restored-closets.js';
import {isSavedOutletLight} from '../../web/petz/native-restored-room-outlets.js';
import assert from 'node:assert/strict';
import test from 'node:test';
import {allocateNativeAutomaticBytes, createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createBrowserOptionCheckpoint} from '../../web/petz/browser-option-checkpoint.js';
import {createBrowserOptionFilePlatform} from '../../web/petz/browser-option-file-platform.js';
import {createBrowserOptionPlatform} from '../../web/petz/browser-option-platform.js';
import {createBrowserWorldCheckpoint} from '../../web/petz/browser-world-checkpoint.js';
import {createNativeAdoptionStarterToyInitialization} from '../../web/petz/native-adoption-starter-toy-initialization.js';
import {createNativeAlpoDrawPoint} from '../../web/petz/native-alpo-draw-point.js';
import {createNativeAlpoEventSound} from '../../web/petz/native-alpo-event-sound.js';
import {createNativeAlpoGrabbed} from '../../web/petz/native-alpo-grabbed.js';
import {createNativeAreaAnimation} from '../../web/petz/native-area-animation.js';
import {createNativeAreaConstruction} from '../../web/petz/native-area-construction.js';
import {updateNativeAreaMediaState} from '../../web/petz/native-area-media-state.js';
import {updateNativeAreaMediaTransition} from '../../web/petz/native-area-media-transition.js';
import {createNativeAreaRegistration} from '../../web/petz/native-area-registration.js';
import {createNativeBreedLoadInfo, nativeLoadInfoRows} from '../../web/petz/native-breed-load-info.js';
import {constructNativeCursor} from '../../web/petz/native-cursor-construction.js';
import {createNativeDownloadLoading} from '../../web/petz/native-download-loading.js';
import {createNativeFamilyRoomConstruction, NATIVE_FAMILY_ROOM_MODULE_SHA256} from '../../web/petz/native-family-room-construction.js';
import {createNativeFamilyRoomInitialization} from '../../web/petz/native-family-room-initialization.js';
import {createNativeFamilyRoomToyFactory} from '../../web/petz/native-family-room-toy-factory.js';
import {createNativeFamilyRoomToyPhases} from '../../web/petz/native-family-room-toy-phases.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-family-room-toy-resource-inventory.js';
import {createNativeFilmstripFrames} from '../../web/petz/native-filmstrip-frames.js';
import {initializeNativeFilmstripCache} from '../../web/petz/native-filmstrip-loading.js';
import {createNativeGeneralOptions} from '../../web/petz/native-general-options.js';
import {createNativeHostSavedObjects} from '../../web/petz/native-host-saved-objects.js';
import {bindNativeOberonGlobals, createNativeOberonConstruction, createNativeOberonStorage} from '../../web/petz/native-oberon-construction.js';
import {createNativeOptionStorage} from '../../web/petz/native-option-storage.js';
import {bindNativeSpriteReferenceGlobals, constructNativeSpriteReference, createNativeReferenceLink} from '../../web/petz/native-reference-link.js';
import {createNativeResourceLibrary} from '../../web/petz/native-resource-library.js';
import {createNativeSceneMembership} from '../../web/petz/native-scene-membership.js';
import {createNativeSharedWorldRouting} from '../../web/petz/native-shared-world-routing.js';
import {createNativeShellStorage} from '../../web/petz/native-shell-construction.js';
import {createNativeToySceneMembership} from '../../web/petz/native-toy-scene-membership.js';
import {authoredNativeFilmstrip, authoredNativeFilmstripGroups} from './authored-native-filmstrip.js';

const familyModule = {container: 'Area/Family Room.env', sha256: NATIVE_FAMILY_ROOM_MODULE_SHA256};
const ansi = text => new TextEncoder().encode(text + '\0');
const scratch = (_actor, size) => allocateNativeAutomaticBytes(size);
const floor = [180, 260], outlet = [54, 260];
const bounds = actor => [0x140, 0x144, 0x148, 0x14c].map(offset => actor.execution[`field${offset.toString(16)}`]);

function nightLightRuntime(durable, name, stem, lightPrefix, roomName = 'Family Room', restored = false) {
  const heap = createNativeRuntimeMemory({allocateBytes: size => new Uint8Array(size)});
  const journal = createBrowserOptionCheckpoint({storage: durable, namespace: 'night-light'});
  const registry = createBrowserOptionPlatform({storage: journal.storage, namespace: 'night-light'});
  const files = createBrowserOptionFilePlatform({storage: journal.storage, namespace: 'night-light-files', keysDirectory: 'C:\\Petz\\Resource\\Keys'});
  const module = NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.find(row => row.container === `Toyz/${name}.toy`);
  assert.ok(module);
  const toyPath = `\\Resource\\Toyz\\${name}.toy`;
  const drawPose = {left: 116, top: 76, width: 24, height: 28};
  const groupNames = ['RestingA', 'GrabbedA', 'DroppedA', 'MountedA', 'HangingA',
    `${lightPrefix}off`, `${lightPrefix}on`, `${lightPrefix}onBright`];
  const resources = new Map([
    [stem, {bytes: authoredNativeFilmstripGroups(groupNames.map(group => [group, [drawPose]]))}],
    [`${stem}_AWAY`, {bytes: authoredNativeFilmstrip('AwayA', {frames: [drawPose]})}],
  ]);
  const shell = createNativeShellStorage(heap.registerStaticStorage(new Uint8Array(0x764)));
  shell.field38.set(ansi('C:\\Petz'));
  Object.assign(shell, {flag2c: 1, field30: 1, field278: 2, field4fc: 0,
    field288: 0, field28c: 0, field290: 1024, field294: 700});
  Object.assign(shell.field2ac, {left: 0, top: 0, right: 1024, bottom: 700});
  const screensaver = {flag10: 0};
  const pathBuffer = new Uint8Array(260);
  const manager = createNativeOberonStorage(heap, heap.registerStaticStorage(new Uint8Array(0x64)));
  const world = {
    ...heap.hostServices, ...registry.hostServices, ...files.hostServices,
    global66a094: null, global66ab54: null, global66ac48: null,
    global663238: {field120: -1},
    global668e30: heap.registerStaticStorage(new Uint8Array(0xbc)),
    getNativeRuntimeMemory: () => heap,
    getShell: () => shell, getShlGlobals: () => shell, getScriptCallbackGlobals: () => shell,
    getNativeShellGlobalStorage: () => ({global668a84: screensaver}),
    getCursorSprite: () => cursor, getPettingScene: () => null,
    getNativeApplicationGlobals: () => ({field24: null}),
    getAlpoInitializationRegistry: () => ({actors: manager.field4c, count: manager.field50, minimumId: 100}),
    getReservedAlpoInitializationIds: () => ({entries: [], count: 0}),
    getNativeAlpoEventSoundStackBytes: scratch,
    getNativeAreaConstructionScratch: () => allocateNativeAutomaticBytes(52),
    getNativeClockPropertyStackBytes: scratch,
    getNativeFamilyRoomInitializationScratch: scratch,
    getNativeFamilyRoomPhaseStackBytes: scratch,
    getNativeFamilyRoomToySoundStackBytes: scratch,
    getNativeFilmstripStackBytes: allocateNativeAutomaticBytes,
    getNativeHostLoadStackBytes: allocateNativeAutomaticBytes,
    getNativeKitchenInitializationStackBytes: scratch,
    getNativeHostSaveStackBytes: allocateNativeAutomaticBytes,
    getNativeNightLightStackBytes: scratch,
    getNativeRegionAddStackBytes: allocateNativeAutomaticBytes,
    getNativeStarterToyAssetsScratch: scratch,
    getNativeModulePathBuffer: () => pathBuffer,
    getLocalTime: bytes => new DataView(bytes.buffer).setUint16(8, 12, true),
    readNativeAreaHelpOption: (owner, key, value, size, type, readOnly) =>
      options.read(owner, key, new Uint8Array(value.buffer, value.byteOffset, value.byteLength), size, type, readOnly),
    checkDlgButton() {},
    resolveReferenceLinkHead: (actor, offset) => (actor.execution ?? actor)[`field${offset.toString(16)}`],
    mapNativeLoadInfoId: id => id,
    nextRandom: () => 12,
    updateInitGasGuage() {}, registerNativeExitHandler() {},
    resetNativeAlpoInputCursor() {}, setNativeAlpoInputCursor() {},
    loadNativeAlpoGlobalSound: () => 0,
    loadNativeStarterToySounds() {}, loadNativeStarterToyBanner() {},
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
    runNativeFamilyRoomToyBaseUpdate(actor) {
      if (actor.execution.field3c38 === cursor) createNativeAlpoGrabbed(world).run(actor);
    },
  };
  const allocate = world.allocateNativePetConstruction;
  const libraries = createNativeResourceLibrary(world);
  const factory = createNativeFamilyRoomToyFactory(world, heap);
  const options = createNativeOptionStorage(world);
  const membership = createNativeSceneMembership(world);
  createNativeOberonConstruction(world).construct(manager);
  bindNativeOberonGlobals(world, manager);
  world.castNativeHost = createNativeSharedWorldRouting(world, heap).hostServices.castNativeHost;
  const areaRegistry = createNativeAreaRegistration(world);
  world.assignWorldSceneReference = areaRegistry.assign;
  bindNativeSpriteReferenceGlobals(world, constructNativeSpriteReference({}), constructNativeSpriteReference({}));
  world.global6658d0 = options.initialize(heap.registerStaticStorage(new Uint8Array(0x3000)));
  createNativeAlpoEventSound(world).initialize(heap.registerStaticStorage(new Uint8Array(0x194)));
  initializeNativeFilmstripCache(world, heap);

  world.global66a348 = allocate(0x430);
  world.global66a34c = 1;
  const entry = createNativeBreedLoadInfo(world).construct(nativeLoadInfoRows(world.global66a348)[0], 10100, name);
  entry.field308 = 0;
  entry.field202.set(ansi(toyPath));

  world.restoredFamilyRoom = restored;
  if (restored) world.restoredRoomSet = {Kitchen: true};
  const kitchen = roomName === 'Kitchen';
  const closet = roomName.endsWith(' Closet');
  const area = closet ? constructRestoredArea(world, heap, {container: 'Area/' + roomName + '.env'}, roomName)
    : kitchen ? createNativeKitchenConstruction(world).construct(allocate(0xcc0), {container: 'Area/Kitchen.env', sha256: NATIVE_KITCHEN_MODULE_SHA256})
    : createNativeFamilyRoomConstruction(world).construct(allocate(0xc8c), familyModule);
  const crib = createNativeAreaConstruction(world).constructCrib(allocate(0xaf4));
  for (const [room, title] of [[area, roomName], [crib, 'Crib']]) {
    room.field9.set(ansi(title));
    room.field32a.set(ansi(title));
    room.field10c = 3;
    areaRegistry.add(manager, room);
  }
  area.flag8 = 1;
  areaRegistry.assign(manager.field4, area);
  areaRegistry.assign(manager.field14, area);
  if (closet) createNativeRestoredClosets(world).configureRegions(area, roomName);
  else if (kitchen) createNativeKitchenInitialization(world).configureRegions(area);
  else createNativeFamilyRoomInitialization(world).invoke(area, area.field0, 0xf4);
  const cursor = world.global66a338 = constructNativeCursor(heap, allocate(0x3cdc), world);
  membership.addToCurrent(manager, cursor, -1);

  const roomAnimation = createNativeAreaAnimation(world);
  area.field690 = roomAnimation.construct(allocate(0x24), area);
  // Finish the initial daytime background without loading or converting art.
  area.field9c0 = 2;
  updateNativeAreaMediaTransition(area, world);
  const generalOptions = createNativeGeneralOptions(world);
  const phases = createNativeFamilyRoomToyPhases(world, () => {});
  const links = createNativeReferenceLink(world), frames = createNativeFilmstripFrames(world);
  const phase = (actor, slot) => phases.invokeHost(actor, actor.execution.field3430.field0, slot);
  const updateLight = actor => {
    phase(actor, 4);
    phase(actor, 8);
  };
  const checkpoint = createBrowserWorldCheckpoint(world);
  return {
    heap, cursor, journal, registry, world,
    addLight() {
      const actor = createNativeDownloadLoading(world, heap).load(2, ansi(toyPath), 0);
      createNativeAdoptionStarterToyInitialization(world).initialize(actor, 1, 0);
      membership.addToCurrent(manager, actor, -1);
      const [x, y] = floor;
      createNativeAlpoDrawPoint(actor, world).setDrawRect({field0: x - 12, field4: y - 14, field8: x + 12, fieldc: y + 14});
      return actor;
    },
    step(actor, [x, y], down) {
      Object.assign(shell, {field300: shell.field2f8, field304: shell.field2fc, field2f8: x, field2fc: y,
        flag2db: shell.flag2da, flag2da: Number(down)});
      phase(actor, 0);
      updateLight(actor);
      if (world.global66a098.fieldc !== null) links.assign(world.global66a098, null);
    },
    setTime(actor, radio, night) {
      generalOptions.procedure(null, 0x111, radio, 0);
      roomAnimation.update(area.field690, area);
      updateNativeAreaMediaState(area);
      for (let frame = 0; area.field9c4 !== 0 && frame < 32; frame++) updateNativeAreaMediaTransition(area, world);
      assert.equal(area.field9c4, 0, 'room transition completed');
      assert.equal(area.flag220, Number(night));
      for (let frame = 0; frame < 6; frame++) updateLight(actor);
    },
    assertGroup(actor, name) {
      const strip = actor.execution.field3c24, group = frames.find(strip, name);
      assert.notEqual(group & 0xffff, 0xffff, name);
      assert.equal(strip.field112, group, name);
    },
    capture() { assert.equal(checkpoint.capture().captured, true); },
    assertPhysical(key, value) {
      const byte = Uint8Array.of(0xa5);
      assert.equal(options.read(world.global6658d0, key, byte, 1, 3, 0), true);
      assert.equal(byte[0], value);
    },
    restoreEmptyRoom() {
      createNativeHostSavedObjects(world).load(area);
      assert.deepEqual(heap.pointerWords(area.field110).slice(0,area.field114).filter(a => a && a !== cursor), []);
    },
    restoreLight() {
      createNativeHostSavedObjects(world).load(area);
      const members = heap.pointerWords(area.field110).slice(0, area.field114).filter(actor => actor && actor !== cursor);
      assert.equal(members.length, 1);
      assert.deepEqual(heap.pointerWords(manager.field4c).slice(0, manager.field50), members);
      assert.equal(members[0].execution.field3b64, area);
      const [actor] = members;
      phase(actor, 4);
      createNativeToySceneMembership(world).refresh(actor);
      return actor;
    },
  };
}

for (const [name, stem, prefix] of [['Cat Night Light', 'CLOC_C2', 'catlight'], ['Paw Night Light', 'CLOC_P1', 'pawlight']]) {
  test(`authored Family Room ${name} mounts, changes with room lighting and restores from a checkpoint`, () => {
    const map = new Map();
    const durable = {getItem: key => map.get(key) ?? null, setItem: (key, value) => map.set(key, String(value)),
      removeItem: key => map.delete(key)};
    const original = nightLightRuntime(durable, name, stem, prefix);
    const light = original.addLight(), state = light.execution;
    const key = `${name} ${state.field3694}'s Physical`;
    original.step(light, floor, false);
    original.step(light, floor, true);
    assert.equal(state.field3c38, original.cursor);
    original.step(light, floor, false);
    original.assertGroup(light, `${prefix}off`);
    assert.equal(state.flag3669, 1);
    original.capture();
    original.assertPhysical(key, 1);

    original.step(light, floor, true);
    original.step(light, outlet, true);
    assert.deepEqual(bounds(light), [42, 246, 66, 274]);
    original.assertGroup(light, 'GrabbedA');
    assert.equal(state.flag3669, 1);
    original.step(light, outlet, false);
    assert.equal(state.field3c38, null);
    assert.equal(state.flag3669, 0);
    assert.equal(state.field3b6c, -50000);
    original.setTime(light, 0x4fb, false);
    original.assertGroup(light, `${prefix}on`);
    original.setTime(light, 0x4fa, true);
    original.assertGroup(light, `${prefix}onBright`);
    original.setTime(light, 0x4fb, false);
    original.assertGroup(light, `${prefix}on`);
    original.capture();
    original.assertPhysical(key, 0);
    assert.equal(original.journal.commit(), true);

    const fresh = nightLightRuntime(durable, name, stem, prefix);
    fresh.assertPhysical(key, 0);
    const restored = fresh.restoreLight(), saved = restored.execution;
    assert.equal(saved.field3694, state.field3694);
    assert.equal(saved.field399c, state.field399c);
    assert.deepEqual(bounds(restored), bounds(light));
    assert.equal(saved.flag3669, 0);
    assert.equal(saved.field3b6c, -50000);
    fresh.assertGroup(restored, 'HangingA');
    // The first room frame consumes the pending off frame before the outlet's lit frame.
    fresh.step(restored, outlet, false);
    fresh.step(restored, outlet, false);
    fresh.assertGroup(restored, `${prefix}on`);
    fresh.step(restored, outlet, true);
    fresh.step(restored, floor, true);
    fresh.step(restored, floor, false);
    assert.deepEqual(bounds(restored), [168, 246, 192, 274]);
    assert.equal(saved.flag3669, 1);
    assert.equal(saved.field3b6c, 0);
    fresh.assertGroup(restored, `${prefix}off`);
    fresh.capture();
    fresh.assertPhysical(key, 1);
    for (const runtime of [original, fresh]) {
      assert.deepEqual(runtime.registry.diagnostics(), {openKeys: 0});
      assert.deepEqual(runtime.heap.stackDiagnostics(), {frames: 0, bytes: 0});
    }
  });
}

for (const [room, socket] of [['Clothes Closet', [724, 281]], ['Toy Closet', [810, 301]]]) {
  for (const [name, stem, prefix] of [['Cat Night Light','CLOC_C2','catlight'], ['Paw Night Light','CLOC_P1','pawlight']]) {
    test(room + ' accepts ' + name + ' at its painted outlet and releases it elsewhere', () => {
      const session = nightLightRuntime({getItem: () => null, setItem() {}, removeItem() {}}, name, stem, prefix, room);
      const light = session.addLight();
      session.step(light, floor, false);
      session.step(light, floor, true);
      session.step(light, socket, true);
      session.step(light, socket, false);
      assert.equal(light.execution.flag3669, 0);
      assert.equal(light.execution.field3b6c, -50000);
      for (let i = 0; i < 6; i++) session.step(light, socket, false);
      session.assertGroup(light, prefix + 'on');
      session.step(light, socket, true);
      session.step(light, floor, true);
      session.step(light, floor, false);
      assert.equal(light.execution.flag3669, 1);
      for (let i = 0; i < 6; i++) session.step(light, floor, false);
      session.assertGroup(light, prefix + 'off');
    });
  }
}

test('older mounted light records match only the original outlet in their own room', () => {
  const row = new Uint8Array(0x2b4), data = new DataView(row.buffer);
  row.set(ansi('C:\\Petz\\Resource\\Toyz\\Paw Night Light.toy'));
  for (const [room, other, x, y] of [['Family Room','Kitchen',54,260], ['Kitchen','Family Room',791,126]]) {
    [x-12,y-14,x+12,y+14].forEach((n,i) => data.setInt32(0x210+i*4,n,true));
    assert.equal(isSavedOutletLight(room,row),true);
    assert.equal(isSavedOutletLight(other,row),false);
    assert.equal(isSavedOutletLight('Toy Closet',row),false);
  }
  row.fill(0,0,260);row.set(ansi('Tennis Ball.toy'));
  assert.equal(isSavedOutletLight('Kitchen',row),false);
});

for (const [room, socket] of [['Family Room', outlet], ['Kitchen', [791, 126]]]) {
  test(room + ' keeps a Petz 5 mounted light across an empty Petz 4 room save', () => {
    const map = new Map();
    const storage = {getItem: k => map.get(k) ?? null, setItem: (k,v) => map.set(k,v), removeItem: k => map.delete(k)};
    const open = restored => nightLightRuntime(storage,'Paw Night Light','CLOC_P1','pawlight',room,restored);
    const classic = open(false), light = classic.addLight();
    classic.step(light, floor, false);
    classic.step(light, floor, true);
    classic.step(light, socket, true);
    classic.step(light, socket, false);
    classic.capture();
    assert.equal(classic.journal.commit(),true);
    const earlier = open(true);
    earlier.restoreEmptyRoom();
    earlier.capture();
    earlier.journal.commit();
    const again = open(false), mounted = again.restoreLight();
    assert.equal(mounted.execution.flag3669,0);
    assert.deepEqual(bounds(mounted),bounds(light));
  });
}
