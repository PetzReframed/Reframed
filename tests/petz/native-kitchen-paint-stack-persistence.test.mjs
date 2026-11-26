import assert from 'node:assert/strict';
import test from 'node:test';
import {allocateNativeAutomaticBytes, createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createBrowserOptionPlatform} from '../../web/petz/browser-option-platform.js';
import {createBrowserWorldCheckpoint} from '../../web/petz/browser-world-checkpoint.js';
import {createNativeActorDeletion} from '../../web/petz/native-actor-deletion.js';
import {createNativeAlpoDrawPoint} from '../../web/petz/native-alpo-draw-point.js';
import {createNativeAlpoEventSound} from '../../web/petz/native-alpo-event-sound.js';
import {createNativeApplicationScalarOptions} from '../../web/petz/native-application-scalar-options.js';
import {createNativeAreaConstruction} from '../../web/petz/native-area-construction.js';
import {createNativeBreedLoadInfo, nativeLoadInfoRows} from '../../web/petz/native-breed-load-info.js';
import {createNativeFamilyRoomToyFactory} from '../../web/petz/native-family-room-toy-factory.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-family-room-toy-resource-inventory.js';
import {initializeNativeFilmstripCache} from '../../web/petz/native-filmstrip-loading.js';
import {createNativeHostSavedObjects} from '../../web/petz/native-host-saved-objects.js';
import {createNativeHostToyInitialization} from '../../web/petz/native-host-toy-initialization.js';
import {createNativeKitchenCabinet} from '../../web/petz/native-kitchen-cabinet.js';
import {createNativeKitchenConstruction, NATIVE_KITCHEN_MODULE_SHA256} from '../../web/petz/native-kitchen-construction.js';
import {createNativeKitchenLifecycle} from '../../web/petz/native-kitchen-lifecycle.js';
import {createNativeOberonStorage} from '../../web/petz/native-oberon-construction.js';
import {createNativeOptionStorage} from '../../web/petz/native-option-storage.js';
import {nativePersistentRetirement} from '../../web/petz/native-persistent-retirement.js';
import {createNativeResourceLibrary} from '../../web/petz/native-resource-library.js';
import {createNativeSceneMembership} from '../../web/petz/native-scene-membership.js';
import {createNativeSharedWorldRouting} from '../../web/petz/native-shared-world-routing.js';
import {createNativeToyUpdateVirtuals} from '../../web/petz/native-toy-update-virtuals.js';
import {authoredNativeFilmstripGroups} from './authored-native-filmstrip.js';

const kitchenModule = {container: 'Area/Kitchen.env', sha256: NATIVE_KITCHEN_MODULE_SHA256};
const paintModule = NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.find(row => row.container === 'Toyz/Paint Can.toy');
const paintPath = '\\Resource\\Toyz\\Paint Can.toy';
const cabinetPath = '\\Art\\Sprites\\Area\\Kitchen\\Kitchen_CabinetA.spr';
const cabinetName = 'Kitchen_Cabinet A';
const encode = name => new TextEncoder().encode(name + '\0');
const decode = bytes => new TextDecoder().decode(bytes.subarray(0, bytes.indexOf(0)));
const frame = (left, top, width, height) => ({left, top, width, height});
const words = bytes => new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
const dataRect = ({field0, field4, field8, fieldc}) => [field0, field4, field8, fieldc];
const bounds = actor => [0x140, 0x144, 0x148, 0x14c].map(offset => actor.execution[`field${offset.toString(16)}`]);

function kitchenWithCabinet(storage, seedCabinet, restoreRoom = false) {
  const heap = createNativeRuntimeMemory({allocateBytes: size => new Uint8Array(size)});
  const shell = {
    flag18: 0, flag2b: 0, flag2c: 1, flag2d: 0, field30: 1, field38: 'C:\\Petz',
    field278: 2, field378: 0, field4fc: 3, field518: kitchenModule,
    field288: 0, field28c: 0, field290: 1024, field294: 700,
    field2ac: {left: 0, top: 0, right: 1024, bottom: 700},
  };
  const registry = createBrowserOptionPlatform({storage, namespace: 'kitchen-paint-stack'});
  const manager = createNativeOberonStorage(heap, heap.registerStaticStorage(new Uint8Array(0x64)));
  const canPose = frame(120, 78, 16, 24), brushPose = frame(124, 85, 8, 10);
  const repeated = pose => Array(6).fill(pose);
  const packet = (owner, groups) => ({owner, bytes: authoredNativeFilmstripGroups(groups)});
  const resources = new Map([
    ['KITCHEN_CABINETA', packet(kitchenModule, [
      ['DoorA', [frame(100, 200, 120, 120)]], ['OpenA', [frame(100, 200, 20, 100)]],
      ['ShutA', [frame(200, 200, 20, 100)]], ['ToyzA', [frame(120, 220, 90, 90)]],
    ])],
    ['PCAN_X1', packet(paintModule, [['RestingA', [canPose]], ['RestingB', [canPose]]])],
    ['PCAN_X1_AWAY', packet(paintModule, [['AwayA', repeated(canPose)], ['AwayB', repeated(canPose)]])],
    ['PBRU_X1', packet(paintModule, [['RestingA', [brushPose]]])],
    ['PBRU_X1_AWAY', packet(paintModule, [['AwayA', repeated(brushPose)]])],
  ]);
  const exported = [], colorReads = [];
  const settings = {global668a84: {flag10: 0}};
  const actorScratch = (_actor, size) => allocateNativeAutomaticBytes(size);
  const world = {
    ...heap.hostServices,
    ...registry.hostServices,
    global66a810: manager,
    global66a094: null,
    global66ab54: null,
    get global66a85c() { return manager.field4c; },
    get global66a860() { return manager.field50; },
    getShell: () => shell,
    getShlGlobals: () => shell,
    getScriptCallbackGlobals: () => shell,
    getNativeShellGlobalStorage: () => settings,
    getAlpoInitializationRegistry: () => ({actors: manager.field4c, count: manager.field50, minimumId: 100}),
    getReservedAlpoInitializationIds: () => ({entries: [], count: 0}),
    getNativeAreaConstructionScratch: () => allocateNativeAutomaticBytes(52),
    getNativeAlpoEventSoundStackBytes: actorScratch,
    getNativeFamilyRoomPhaseStackBytes: actorScratch,
    getNativeFilmstripStackBytes: allocateNativeAutomaticBytes,
    getNativeHostLoadStackBytes: allocateNativeAutomaticBytes,
    getNativeHostSaveStackBytes: allocateNativeAutomaticBytes,
    getNativeHostToyInitializationScratch: actorScratch,
    getNativeKitchenCabinetStackBytes: actorScratch,
    getNativePaintBrushStackBytes: actorScratch,
    getNativePaintCanStackBytes: actorScratch,
    getNativePaintLifecycleStackBytes: actorScratch,
    getNativePaintModuleStackBytes: actorScratch,
    getNativeRegionAddStackBytes: allocateNativeAutomaticBytes,
    getNativeSpriteColorRemapStackBytes: allocateNativeAutomaticBytes,
    resolveReferenceLinkHead: (actor, offset) => (actor.execution ?? actor)[`field${offset.toString(16)}`],
    mapNativeLoadInfoId: id => id,
    nextRandom: () => 12,
    updateInitGasGuage() {},
    registerNativeExitHandler() {},
    removeNativeSceneActorGraphics() {},
    loadNativeKitchenCabinetSounds() {},
    loadNativeAlpoGlobalSound: () => 0,
    loadNativeStarterToySounds() {},
    loadNativeStarterToyBanner() {},
    loadNativeStarterToyString(module, id, out) {
      assert.equal(module, paintModule);
      assert.equal(id, 1002);
      out.set(encode('PCan_X1'));
    },
    loadLibraryA(path) {
      assert.equal(path, 'C:\\Petz' + paintPath);
      return paintModule;
    },
    getProcAddress: (module, name) => factory.getProcAddress(module, name),
    invokeNativeDownloadExport(module, entry, info, library) {
      assert.equal(module, paintModule);
      assert.equal(entry.name, 'GetSprite');
      exported.push(info.field308);
      return factory.invokeExport(module, entry, info, library);
    },
    getRawMemoryLibrary: library => libraries.clone(library),
    getRawMemoryLibraryHandles: library => libraries.handles(library),
    deleteRawMemoryLibrary: (library, flags) => libraries.deleteLibrary(library, flags),
    queueNativeResourceLibraryModule(module) { assert.equal(module, paintModule); },
    findResource(owner, name, type) {
      assert.equal(type.toLowerCase(), 'spr');
      const resource = resources.get(name.toUpperCase());
      assert.equal(resource?.owner, owner, name);
      return resource;
    },
    sizeofResource: (_owner, resource) => resource.bytes.length,
    loadResource: (_owner, resource) => resource,
    lockResource: resource => resource.bytes,
    freeResource() {},
    regQueryValueExA(handle, name, reserved, type, destination, size) {
      const status = registry.hostServices.regQueryValueExA(handle, name, reserved, type, destination, size);
      if (status === 0 && name.endsWith("'s Paint Color")) colorReads.push([name, words(destination).getInt32(0, true)]);
      return status;
    },
    readNativeHostOption(_receiver, key, cell, size, type, readOnly) {
      assert.deepEqual([size, type], [4, 3]);
      cell.field0 = scalar.read(world.global6658d0, key, cell.field0, readOnly);
    },
    writeNativeHostOption(_receiver, key, cell, size, type) {
      assert.deepEqual([size, type], [4, 3]);
      scalar.write(world.global6658d0, key, cell.field0);
    },
  };
  const allocate = world.allocateNativePetConstruction;
  const scalar = createNativeApplicationScalarOptions(world), options = createNativeOptionStorage(world);
  world.global6658d0 = options.initialize(heap.registerStaticStorage(new Uint8Array(0x3000)));
  if (seedCabinet) scalar.write(world.global6658d0, `Host ${cabinetName} 5000's OnceOnly`, 2);
  const libraries = createNativeResourceLibrary(world), factory = createNativeFamilyRoomToyFactory(world, heap);
  const {castNativeHost, initNativeHostOptions} = createNativeSharedWorldRouting(world, heap).hostServices;
  Object.assign(world, {castNativeHost, initNativeHostOptions});
  initializeNativeFilmstripCache(world, heap);
  createNativeAlpoEventSound(world).initialize(heap.registerStaticStorage(new Uint8Array(0x194)));
  world.global66a348 = allocate(2 * 0x430);
  world.global66a34c = 2;
  const info = createNativeBreedLoadInfo(world), rows = nativeLoadInfoRows(world.global66a348);
  for (const [selector, name] of ['Paint Can', 'Paint Brush'].entries()) {
    const row = info.construct(rows[selector], 10034 + selector, name);
    row.field308 = selector;
    row.field314 = selector === 0 ? 3 : 1;
    row.field202.set(encode(paintPath));
  }
  const kitchen = createNativeKitchenConstruction(world).construct(allocate(0xcc0), kitchenModule);
  const crib = createNativeAreaConstruction(world).constructCrib(allocate(0xaf4));
  kitchen.field9.set(encode('Kitchen'));
  kitchen.field32a.set(encode('Kitchen'));
  crib.field32a.set(encode('Crib'));
  kitchen.field10c = 3;
  manager.field34 = [{fieldc: kitchen}, {fieldc: crib}];
  manager.field38 = 2;
  manager.field4.fieldc = world.global66a820 = kitchen;
  if (restoreRoom) {
    kitchen.flag8 = 1;
    createNativeHostSavedObjects(world).load(kitchen);
  }
  const cabinets = createNativeKitchenCabinet(world);
  const cabinet = kitchen.fieldc6c = cabinets.construct(allocate(0x3cd4), kitchenModule);
  // Load the cabinet's own saved inventory through the initializer's HostLoad.
  cabinets.initialize(cabinet, 5000, cabinetName, 0, null, cabinetPath, 3, 3, '');
  createNativeSceneMembership(world).addToCurrent(manager, cabinet, -1);

  const hostOf = actor => actor.execution.field3430;
  const children = host => heap.pointerWords(host.field110).slice(0, host.field114);
  const read = (key, size) => {
    const result = new Uint8Array(size);
    assert.equal(options.read(world.global6658d0, key, result, size, 3, 0), true, key);
    return result;
  };
  return {heap, world, manager, shell, kitchen, crib, cabinets, cabinet, hostOf, children,
    read, exported, colorReads, registry};
}

function identity(actor) {
  const state = actor.execution;
  return {name: decode(state.field3696), id: state.field3694, selector: state.field399c,
    module: state.field0.module, properties: Array.from({length: 37}, (_, index) => state[`field${(0x3ac4 + 4 * index).toString(16)}`])};
}

function expectGeometry(fixture, can, brush) {
  const {heap, cabinet} = fixture, state = cabinet.execution, paint = can.execution;
  assert.deepEqual(dataRect({field0: paint.field3c68, field4: paint.field3c6c, field8: paint.field3c70, fieldc: paint.field3c74}),
    [157, 251, 173, 281]);
  assert.deepEqual(bounds(can), [157, 251, 173, 275]);
  assert.deepEqual(bounds(brush), [161, 261, 169, 271]);
  const offsets = words(heap.bytes(state.field3cb4, 4 * 8, 8));
  assert.deepEqual([offsets.getInt32(0, true), offsets.getInt32(4, true)], [0, -5]);
  const assist = brush.execution;
  assert.deepEqual([assist.field3bb0, assist.field3bb4, assist.field3bb8, assist.field3bbc], [157, 251, 173, 281]);
}

test('authored Kitchen cabinet restores its Paint Can and Brush with native color and placement', () => {
  const entries = new Map();
  const storage = {getItem: key => entries.get(key) ?? null, setItem: (key, value) => entries.set(key, value)};
  const source = kitchenWithCabinet(storage, true);
  const {heap, world, kitchen, crib, cabinet, cabinets, hostOf, children} = source;
  const can = createNativeHostToyInitialization(world).initialize(kitchen, encode('Paint Can'), 0, {field0: 165, field4: 265});
  const [brush] = children(hostOf(can));
  assert.equal(brush.execution.field3b64, hostOf(can));
  assert.deepEqual(source.exported, [0, 1]);
  createNativeAlpoDrawPoint(brush, world).setDrawRect({field0: 161, field4: 260, field8: 169, fieldc: 270});
  assert.equal(cabinets.moveInside(hostOf(cabinet), can, null), 1);
  const update = createNativeToyUpdateVirtuals(world);
  assert.equal(update(can, can.execution.field0, 0x2f0, 4), 4);
  assert.deepEqual([can.execution.field3c7c, brush.execution.field3c6c], [4, 4]);
  assert.equal(children(hostOf(cabinet))[4], can);
  expectGeometry(source, can, brush);
  const original = [can, brush].map(identity);
  const [canName, brushName] = original.map(({name, id}) => `${name} ${id}`);
  const colors = [canName, brushName].map(name => `${name}'s Paint Color`);

  const retired = [cabinet, can, brush].map(actor => heap.owner(actor));
  const remove = actor => createNativeActorDeletion(world).invoke(actor, actor.execution.field0, 0, 1);
  createNativeKitchenLifecycle(world).killTemp(kitchen);
  assert.equal(kitchen.fieldc6c, null);
  assert.equal(can.execution.field3b64, crib);
  assert.equal(nativePersistentRetirement(can), true);
  remove(can);
  assert.equal(brush.execution.field3b64, crib);
  assert.equal(nativePersistentRetirement(brush), true);
  remove(brush);
  assert.equal(source.shell.flag2d, 0, 'this is an ordinary room exit');
  assert.equal(source.manager.field50, 0);
  for (const owner of retired) assert.throws(() => heap.bytes(owner), /freed/);
  for (const key of colors) assert.deepEqual(source.read(key, 4), Uint8Array.of(4, 0, 0, 0));
  for (const [hostName, actor] of [[`${cabinetName} 5000`, original[0]], [canName, original[1]]]) {
    assert.equal(words(source.read(`Host ${hostName}'s ListSize`, 4)).getInt32(0, true), 1);
    const row = words(source.read(`Host ${hostName}'s AlpoInfo`, 0x2b4));
    assert.deepEqual([row.getInt32(0x208, true), row.getInt16(0x20c, true)], [actor.selector, actor.id]);
  }

  const restored = kitchenWithCabinet(storage, false), nextCabinet = restored.cabinet;
  const cabHost = restored.hostOf(nextCabinet), cells = restored.children(cabHost);
  assert.equal(cells.length, 9);
  const nextCan = cells[4], canHost = restored.hostOf(nextCan), inner = restored.children(canHost);
  assert.deepEqual(cells.filter(Boolean), [nextCan]);
  assert.equal(inner.length, 1);
  const [nextBrush] = inner;
  assert.notEqual(restored.heap, heap);
  assert.notEqual(nextCan, can);
  assert.notEqual(nextBrush, brush);
  assert.equal(nextCan.execution.field3b64, cabHost);
  assert.equal(nextBrush.execution.field3b64, canHost);
  assert.deepEqual([nextCan, nextBrush].map(identity), original);
  assert.deepEqual([nextCan.execution.field3c7c, nextBrush.execution.field3c6c], [4, 4]);
  assert.deepEqual(restored.colorReads, colors.map(key => [key, 4]));
  assert.deepEqual(restored.exported, [0, 1], 'HostLoad restores the saved Brush once');
  assert.equal(restored.manager.field50, 3);
  expectGeometry(restored, nextCan, nextBrush);
  for (const runtime of [source, restored]) {
    assert.deepEqual(runtime.registry.diagnostics(), {openKeys: 0});
    assert.deepEqual(runtime.heap.stackDiagnostics(), {frames: 0, bytes: 0});
  }
});

test('authored Kitchen checkpoint keeps both paint stacks after saved IDs collide', () => {
  const entries = new Map(), storage = {getItem: key => entries.get(key) ?? null, setItem: (key, value) => entries.set(key, value)};
  const live = kitchenWithCabinet(storage, true);
  const {world, manager, kitchen, cabinet, cabinets, hostOf, children} = live;
  kitchen.flag8 = 1;
  const can = createNativeHostToyInitialization(world).initialize(kitchen, encode('Paint Can'), 0, {field0: 165, field4: 265});
  const [brush] = children(hostOf(can));
  assert.equal(cabinets.moveInside(hostOf(cabinet), can, null), 1);
  const update = createNativeToyUpdateVirtuals(world);
  update(can, can.execution.field0, 0x190, 26, 31);
  update(brush, brush.execution.field0, 0x190, 26, 42);
  update(can, can.execution.field0, 0x2f0, 3);
  update(brush, brush.execution.field0, 0x2ec, 11);

  const checkpoint = createBrowserWorldCheckpoint(world);
  const saved = [can, brush].map(identity);
  const names = pair => pair.map(({name, id}) => `${name} ${id}`);
  const colors = pair => [pair[0].execution.field3c7c, pair[1].execution.field3c6c];
  const colorKey = name => `${name}'s Paint Color`;
  const assertOptions = (runtime, pair, palette) => {
    for (const [index, name] of names(pair.map(identity)).entries()) {
      assert.equal(words(runtime.read(colorKey(name), 4)).getInt32(0, true), palette[index]);
    }
    const [parent] = names(pair.map(identity));
    assert.equal(words(runtime.read(`Host ${parent}'s ListSize`, 4)).getInt32(0, true), 1);
    const row = words(runtime.read(`Host ${parent}'s AlpoInfo`, 0x2b4));
    assert.deepEqual([row.getInt32(0x208, true), row.getInt16(0x20c, true)], [1, identity(pair[1]).id]);
  };
  const assertMembership = (runtime, pair, parent) => {
    assert.equal(pair[0].execution.field3b64, parent);
    assert.ok(runtime.children(parent).includes(pair[0]));
    assert.deepEqual(runtime.children(runtime.hostOf(pair[0])), [pair[1]]);
    assert.equal(pair[1].execution.field3b64, runtime.hostOf(pair[0]));
  };

  assert.equal(checkpoint.capture().captured, true);
  assertOptions(live, [can, brush], [3, 11]);
  createNativeSceneMembership(world).moveToArea(manager, can, kitchen, -1);
  assert.deepEqual(children(hostOf(cabinet)).filter(Boolean), []);
  update(can, can.execution.field0, 0x190, 26, 51);
  update(brush, brush.execution.field0, 0x190, 26, 52);
  update(can, can.execution.field0, 0x2f0, 9);
  const occupied = [can, brush].map(identity);
  assert.deepEqual(occupied.map(({id}) => id), saved.map(({id}) => id));

  live.colorReads.length = 0;
  createNativeHostSavedObjects(world).load(hostOf(cabinet));
  const [restoredCan] = children(hostOf(cabinet)).filter(Boolean), [restoredBrush] = children(hostOf(restoredCan));
  const restored = [restoredCan, restoredBrush], ids = [...occupied, ...restored.map(identity)].map(({id}) => id);
  assert.equal(new Set(ids).size, 4);
  assert.deepEqual(restored.map((actor, i) => ({...identity(actor), id: saved[i].id})), saved);
  assert.deepEqual(live.colorReads, names(saved).map((name, i) => [colorKey(name), [3, 11][i]]));
  assert.deepEqual(colors(restored), [3, 3], 'Brush Added uses the restored Can color');
  assert.deepEqual([can, brush].map(identity), occupied);
  assert.deepEqual(colors([can, brush]), [9, 9]);
  assertMembership(live, [can, brush], kitchen);
  assertMembership(live, restored, hostOf(cabinet));

  assert.equal(checkpoint.capture().captured, true);
  assertOptions(live, [can, brush], [9, 9]);
  assertOptions(live, restored, [3, 3]);
  const fresh = kitchenWithCabinet(storage, false, true);
  const roomCan = fresh.children(fresh.kitchen).find(actor => actor !== fresh.cabinet);
  const [cabinetCan] = fresh.children(fresh.hostOf(fresh.cabinet)).filter(Boolean);
  const roomPair = [roomCan, fresh.children(fresh.hostOf(roomCan))[0]];
  const cabinetPair = [cabinetCan, fresh.children(fresh.hostOf(cabinetCan))[0]];
  assert.notEqual(roomCan, can);
  assert.notEqual(cabinetCan, restoredCan);
  assert.deepEqual(roomPair.map(identity), occupied);
  assert.deepEqual(cabinetPair.map(identity), restored.map(identity));
  assert.deepEqual(colors(roomPair), [9, 9]);
  assert.deepEqual(colors(cabinetPair), [3, 3]);
  assertMembership(fresh, roomPair, fresh.kitchen);
  assertMembership(fresh, cabinetPair, fresh.hostOf(fresh.cabinet));
  for (const runtime of [live, fresh]) {
    assert.deepEqual(runtime.registry.diagnostics(), {openKeys: 0});
    assert.deepEqual(runtime.heap.stackDiagnostics(), {frames: 0, bytes: 0});
  }
});
