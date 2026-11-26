import assert from 'node:assert/strict';
import test from 'node:test';
import {allocateNativeAutomaticBytes, createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createBrowserOptionPlatform} from '../../web/petz/browser-option-platform.js';
import {createNativeActorDeletion} from '../../web/petz/native-actor-deletion.js';
import {createNativeAlpoDrawPoint} from '../../web/petz/native-alpo-draw-point.js';
import {createNativeAlpoEventSound} from '../../web/petz/native-alpo-event-sound.js';
import {createNativeApplicationScalarOptions} from '../../web/petz/native-application-scalar-options.js';
import {createNativeAreaConstruction} from '../../web/petz/native-area-construction.js';
import {createNativeBreedLoadInfo, nativeLoadInfoRows} from '../../web/petz/native-breed-load-info.js';
import {createNativeCaseConstruction} from '../../web/petz/native-case-construction.js';
import {createNativeCaseHostAdd} from '../../web/petz/native-case-host-add.js';
import {createNativeCasePhases} from '../../web/petz/native-case-phases.js';
import {constructNativeCursor} from '../../web/petz/native-cursor-construction.js';
import {createNativeFamilyRoomConstruction, NATIVE_FAMILY_ROOM_MODULE_SHA256} from '../../web/petz/native-family-room-construction.js';
import {createNativeFamilyRoomToyFactory} from '../../web/petz/native-family-room-toy-factory.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-family-room-toy-resource-inventory.js';
import {createNativeFilmstripLoading, initializeNativeFilmstripCache} from '../../web/petz/native-filmstrip-loading.js';
import {createNativeHostInitialization} from '../../web/petz/native-host-initialization.js';
import {createNativeHostObjectSaving} from '../../web/petz/native-host-object-saving.js';
import {createNativeHostToyInitialization} from '../../web/petz/native-host-toy-initialization.js';
import {createNativeMarbleVase} from '../../web/petz/native-marble-vase.js';
import {createNativeOberonStorage} from '../../web/petz/native-oberon-construction.js';
import {createNativeOptionStorage} from '../../web/petz/native-option-storage.js';
import {createNativeOptionWriting} from '../../web/petz/native-option-writing.js';
import {createNativePetUtilitySprites} from '../../web/petz/native-pet-utility-sprites.js';
import {bindNativeSpriteReferenceGlobals, constructNativeSpriteReference} from '../../web/petz/native-reference-link.js';
import {createNativeResourceLibrary} from '../../web/petz/native-resource-library.js';
import {createNativeSceneMembership} from '../../web/petz/native-scene-membership.js';
import {createNativeSharedWorldRouting} from '../../web/petz/native-shared-world-routing.js';
import {authoredNativeFilmstripGroups} from './authored-native-filmstrip.js';

const roomModule = {container: 'Area/Family Room.env', sha256: NATIVE_FAMILY_ROOM_MODULE_SHA256};
const encode = value => new TextEncoder().encode(value + '\0');
const decode = bytes => new TextDecoder().decode(bytes.subarray(0, bytes.indexOf(0)));
const view = bytes => new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
const frame = (left, top, width, height) => ({left, top, width, height});
const vasePath = '\\Resource\\Toyz\\Marble Vase.toy';

test('authored filled Vase returns through the Case and the same catalog entry produces an empty Vase', () => {
  const heap = createNativeRuntimeMemory({allocateBytes: size => new Uint8Array(size)});
  const shell = {flag18: 0, flag2b: 0, flag2c: 1, flag2d: 0, field30: 1, field38: 'C:\\Petz', field278: 2,
    field378: 0, field4fc: 3, field518: roomModule, field288: 0, field28c: 0, field290: 1024, field294: 700,
    field2ac: {left: 0, top: 0, right: 1024, bottom: 700}};
  const entries = new Map();
  const registry = createBrowserOptionPlatform({namespace: 'vase-case', storage: {
    getItem: key => entries.get(key) ?? null, setItem: (key, value) => entries.set(key, value),
  }});
  const manager = createNativeOberonStorage(heap, heap.registerStaticStorage(new Uint8Array(0x64)));
  const modules = [['Marble Vase', 'Vase_M1'], ['Flowers', 'Bowl_F1']].map(([name, stem]) => ({
    name, stem, owner: NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.find(row => row.container === `Toyz/${name}.toy`),
  }));
  const resources = new Map();
  function packet(owner, name, groups) { resources.set(name, {owner, bytes: authoredNativeFilmstripGroups(groups)}); }
  for (const {owner, stem, name} of modules) {
    const upper = stem.toUpperCase(), pose = name === 'Marble Vase' ? frame(108, 65, 40, 50) : frame(120, 80, 16, 20);
    packet(owner, upper, [['RestingA', [pose]]]);
    packet(owner, `${upper}_AWAY`, [['AwayA', Array(6).fill(pose)]]);
  }
  packet(roomModule, 'AUTHORED_CASE', [
    ['OpenA', [frame(100, 350, 240, 140)]], ['ToyzA', [frame(120, 370, 180, 90)]],
  ]);
  const exports = [];
  const actorScratch = (_actor, size) => allocateNativeAutomaticBytes(size);
  const world = {
    ...heap.hostServices, ...registry.hostServices,
    global66a810: manager, global66a094: null, global66a0a4: null, global663238: {field120: -1},
    get global66a85c() { return manager.field4c; },
    get global66a860() { return manager.field50; },
    getShell: () => shell, getShlGlobals: () => shell, getScriptCallbackGlobals: () => shell,
    getCursorSprite: () => cursor,
    getNativeShellGlobalStorage: () => ({global668a84: {flag10: 0}}),
    getAlpoInitializationRegistry: () => ({actors: manager.field4c, count: manager.field50, minimumId: 100}),
    getReservedAlpoInitializationIds: () => ({entries: [], count: 0}),
    getNativeAreaConstructionScratch: () => allocateNativeAutomaticBytes(52),
    getNativeAlpoEventSoundStackBytes: actorScratch,
    getNativeCaseGeometryStackBytes: allocateNativeAutomaticBytes,
    getNativeCaseInputStackBytes: allocateNativeAutomaticBytes,
    getNativeFilmstripStackBytes: allocateNativeAutomaticBytes,
    getNativeHostSaveStackBytes: allocateNativeAutomaticBytes,
    getNativeHostToyInitializationScratch: actorScratch,
    getNativeMarbleVaseStackBytes: actorScratch,
    getNativeRegionAddStackBytes: allocateNativeAutomaticBytes,
    getNativeStarterToyAssetsScratch: actorScratch,
    resolveReferenceLinkHead: (actor, offset) => (actor.execution ?? actor)[`field${offset.toString(16)}`],
    mapNativeLoadInfoId: id => id,
    nextRandom: () => 12,
    updateInitGasGuage() {}, registerNativeExitHandler() {},
    removeNativeSceneActorGraphics() {}, loadNativeAlpoGlobalSound: () => 0,
    resetNativeAlpoInputCursor() {}, setNativeAlpoInputCursor() {},
    loadNativeStarterToySounds() {},
    loadNativeStarterToyBanner(_actor, _member, _table, _path, banner) {
      banner.field0 = allocate(576);
      banner.field4 = 576;
    },
    loadNativeStarterToyString(owner, id, destination) {
      assert.equal(id, 1002);
      destination.set(encode(modules.find(module => module.owner === owner).stem));
    },
    loadLibraryA(path) {
      const module = modules.find(entry => path === `C:\\Petz\\Resource\\Toyz\\${entry.name}.toy`);
      assert.ok(module, path);
      return module.owner;
    },
    getProcAddress: (owner, name) => factory.getProcAddress(owner, name),
    invokeNativeDownloadExport(owner, entry, info, library) {
      assert.equal(entry.name, 'GetSprite');
      exports.push(owner.container);
      return factory.invokeExport(owner, entry, info, library);
    },
    getRawMemoryLibrary: library => libraries.clone(library),
    getRawMemoryLibraryHandles: library => libraries.handles(library),
    deleteRawMemoryLibrary: (library, flags) => libraries.deleteLibrary(library, flags),
    queueNativeResourceLibraryModule(owner) { assert.ok(modules.some(entry => entry.owner === owner)); },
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
    readNativeHostOption(_receiver, name, cell, size, type, readOnly) {
      assert.deepEqual([size, type], [4, 3]);
      cell.field0 = scalar.read(world.global6658d0, name, cell.field0, readOnly);
    },
    writeNativeHostOption(_receiver, name, cell, size, type) {
      assert.deepEqual([size, type], [4, 3]);
      scalar.write(world.global6658d0, name, cell.field0);
    },
  };
  const allocate = world.allocateNativePetConstruction, libraries = createNativeResourceLibrary(world);
  const factory = createNativeFamilyRoomToyFactory(world, heap), scalar = createNativeApplicationScalarOptions(world);
  const settings = createNativeOptionStorage(world), writer = createNativeOptionWriting(world);
  world.global6658d0 = settings.initialize(heap.registerStaticStorage(new Uint8Array(0x3000)));
  world.castNativeHost = createNativeSharedWorldRouting(world, heap).hostServices.castNativeHost;
  bindNativeSpriteReferenceGlobals(world, constructNativeSpriteReference({}), constructNativeSpriteReference({}));
  createNativeAlpoEventSound(world).initialize(heap.registerStaticStorage(new Uint8Array(0x194)));
  initializeNativeFilmstripCache(world, heap);
  const room = createNativeFamilyRoomConstruction(world).construct(allocate(0xc8c), roomModule);
  const crib = createNativeAreaConstruction(world).constructCrib(allocate(0xaf4));
  room.field32a.set(encode('Family Room'));
  crib.field32a.set(encode('Crib'));
  room.field10c = 3;
  manager.field4.fieldc = world.global66a820 = room;
  manager.field34 = [{fieldc: room}, {fieldc: crib}];
  manager.field38 = 2;
  const cursor = world.global66a338 = constructNativeCursor(heap, allocate(0x3cdc), world);
  world.global647d28 = heap.registerStaticStorage(new Uint8Array(576));
  const suitcase = world.global66ab54 = createNativeCaseConstruction(world).construct(allocate(0x43bc));
  const state = suitcase.execution, caseHost = state.field3430;
  state.field3694 = 201;
  state.field3696.set(encode('Case'));
  createNativeHostInitialization(suitcase, world).init(caseHost, 0, 1, 9);
  createNativePetUtilitySprites(suitcase, world).register(suitcase);
  createNativeSceneMembership(world).addToCurrent(manager, suitcase, -1);
  const films = createNativeFilmstripLoading(world), caseFilm = state.field3c24 = films.construct(allocate(0x150), null);
  assert.equal(films.load(caseFilm, '\\Art\\Sprites\\Authored_Case.spr'), true);
  caseFilm.field112 = 0;
  Object.assign(state, {field140: 100, field144: 350, field148: 340, field14c: 490,
    field3bb0: 100, field3bb4: 350, field3bb8: 110, field3bbc: 370,
    field3de8: 120, field3dec: 370, field3df0: 300, field3df4: 460});
  for (const [index, value] of [120, 370, 180, 400].entries()) view(heap.bytes(state.field3e0c)).setInt32(index * 4, value, true);

  const info = createNativeBreedLoadInfo(world);
  world.global66a348 = allocate(2 * 0x430);
  world.global66a34c = 2;
  const rows = nativeLoadInfoRows(world.global66a348);
  for (const [index, {name}] of modules.entries()) {
    const row = info.construct(rows[index], 10100 + index, name);
    row.field308 = 0;
    row.field314 = 3;
    row.field202.set(encode(`\\Resource\\Toyz\\${name}.toy`));
  }
  world.freeNativePetConstruction(state.field3dc8);
  state.field3dc8 = allocate(0x430);
  heap.bytes(state.field3dc8).set(heap.bytes(world.global66a348, 0, 0x430));
  state.field3dcc = state.field3dd0 = 1;
  scalar.write(world.global6658d0, 'Case ListSize', 1);
  writer.write(world.global6658d0, 'Case NameInfo', rows[0].field202, 260, 3);
  const originalCatalog = heap.bytes(state.field3dc8).slice();

  const placement = createNativeHostToyInitialization(world);
  const vase = placement.initialize(room, encode('Marble Vase'), 0, {field0: 520, field4: 430});
  const flower = placement.initialize(room, encode('Flowers'), 0, {field0: 520, field4: 412});
  createNativeAlpoDrawPoint(vase, world).setDrawRect({field0: 500, field4: 405, field8: 540, fieldc: 455});
  createNativeAlpoDrawPoint(flower, world).setDrawRect({field0: 512, field4: 402, field8: 528, fieldc: 422});
  const vaseApi = createNativeMarbleVase(world), vaseHost = vase.execution.field3430, id = vase.execution.field3694;
  vaseApi.fixRects(vase, 1);
  assert.equal(vaseApi.dropTest(vase, flower), 2);
  assert.equal(vaseApi.moveInside(vase, flower, null), 1);
  assert.equal(vaseHost.field114, 1);
  assert.equal(heap.readPointer(vaseHost.field110, 0), flower);
  assert.equal(flower.execution.field3b64, vaseHost);
  createNativeHostObjectSaving(world).save(vaseHost, 1);
  const key = suffix => `Host Marble Vase ${id}'s ${suffix}`;
  const read = (name, bytes) => settings.read(world.global6658d0, name, bytes, bytes.length, 3, 0);
  const flowerRow = new Uint8Array(0x2b4);
  assert.equal(read(key('AlpoInfo'), flowerRow), true);
  assert.equal(view(flowerRow).getInt16(0x20c, true), flower.execution.field3694);

  const retired = [vase, flower].map(actor => heap.owner(actor));
  assert.equal(createNativeCaseHostAdd(world).add(caseHost, vase, null), 1);
  assert.equal(vase.execution.flag1c8, 1);
  assert.equal(vase.execution.field3b64, crib);
  assert.equal(state.field43a0, 1);
  assert.equal(view(heap.bytes(state.field439c)).getUint16(0, true), id);
  const deletion = createNativeActorDeletion(world);
  deletion.invoke(vase, vase.execution.field0, 0, 1);
  assert.equal(flower.execution.flag1c8, 1);
  assert.equal(flower.execution.field3b64, crib);
  deletion.invoke(flower, flower.execution.field0, 0, 1);
  for (const owner of retired) assert.throws(() => heap.bytes(owner), /freed/);
  assert.equal(read(key('ListSize'), new Uint8Array(4)), false);
  assert.equal(read(key('AlpoInfo'), new Uint8Array(0x2b4)), false);
  assert.equal(manager.field50, 1);

  Object.assign(shell, {field2f8: 150, field2fc: 385, flag2da: 1, flag2db: 0, flag2d0: 0});
  createNativeCasePhases(world, () => {}).invokeHost(suitcase, caseHost.field0, 0);
  assert.equal(manager.field50, 2);
  const replacement = heap.pointerWords(manager.field4c).slice(0, manager.field50).find(actor => actor !== suitcase);
  assert.ok(replacement);
  assert.notEqual(replacement, vase);
  assert.equal(replacement.execution.field0.module, modules[0].owner);
  assert.equal(replacement.execution.field3694, id);
  assert.equal(replacement.execution.field3c38, cursor);
  assert.equal(replacement.execution.field3b64, room);
  assert.equal(replacement.execution.field3430.field114, 0);
  assert.equal(view(heap.bytes(state.field3e24)).getInt32(0, true), 14);
  assert.deepEqual(exports, ['Toyz/Marble Vase.toy', 'Toyz/Flowers.toy', 'Toyz/Marble Vase.toy']);
  assert.deepEqual(heap.bytes(state.field3dc8), originalCatalog);
  assert.equal(scalar.read(world.global6658d0, 'Case ListSize', -1, 0), 1);
  const names = new Uint8Array(260);
  assert.equal(read('Case NameInfo', names), true);
  assert.equal(decode(names), vasePath);
  assert.deepEqual(registry.diagnostics(), {openKeys: 0});
  assert.deepEqual(heap.stackDiagnostics(), {frames: 0, bytes: 0});
});
