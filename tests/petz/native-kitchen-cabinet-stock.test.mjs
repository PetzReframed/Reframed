import assert from 'node:assert/strict';
import test from 'node:test';
import {allocateNativeAutomaticBytes, createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeAdoptionStarterToyConstruction} from '../../web/petz/native-adoption-starter-toy-construction.js';
import {createNativeAlpoEventSound} from '../../web/petz/native-alpo-event-sound.js';
import {createNativeAlpoGrabbed} from '../../web/petz/native-alpo-grabbed.js';
import {constructNativeCursor} from '../../web/petz/native-cursor-construction.js';
import {createNativeFamilyRoomToyConstruction} from '../../web/petz/native-family-room-toy-construction.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-family-room-toy-resource-inventory.js';
import {createNativeFamilyRoomToyPhases} from '../../web/petz/native-family-room-toy-phases.js';
import {createNativeFilmstripFrames} from '../../web/petz/native-filmstrip-frames.js';
import {createNativeFilmstripLoading, initializeNativeFilmstripCache} from '../../web/petz/native-filmstrip-loading.js';
import {createNativeHostInitialization} from '../../web/petz/native-host-initialization.js';
import {createNativeKitchenCabinet} from '../../web/petz/native-kitchen-cabinet.js';
import {createNativeKitchenConstruction, NATIVE_KITCHEN_MODULE_SHA256} from '../../web/petz/native-kitchen-construction.js';
import {createNativePetUtilitySprites} from '../../web/petz/native-pet-utility-sprites.js';
import {bindNativeSpriteReferenceGlobals, constructNativeSpriteReference, createNativeReferenceLink} from '../../web/petz/native-reference-link.js';
import {createNativeSceneMembership} from '../../web/petz/native-scene-membership.js';
import {createNativeSharedWorldRouting} from '../../web/petz/native-shared-world-routing.js';
import {createNativeTextureBitmapStorage} from '../../web/petz/native-texture-bitmap-storage.js';
import {NATIVE_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-toy-resource-inventory.js';
import {authoredNativeFilmstripGroups} from './authored-native-filmstrip.js';

const module = {container: 'Area/Kitchen.env', sha256: NATIVE_KITCHEN_MODULE_SHA256};
const grids = [[3, 3], [2, 1], [2, 1], [2, 2], [2, 2]];
const stock = [
  [[0, 'Milk Bottle', 0], [2, 'Cheese', 0], [4, 'Plate of Leftovers', null]],
  [[0, 'Flea Spray Bottle', null]],
  [],
  [[1, 'Bone', 1]],
  [[1, 'Chicken Treat Box', 1], [2, 'Fish Treat Box', 0]],
];
const familySizes = {
  'Cheese': 0x3c74, 'Plate of Leftovers': 0x3c94, 'Flea Spray Bottle': 0x3c7c,
  'Chicken Treat Box': 0x3c84, 'Fish Treat Box': 0x3c84,
};
const starterKinds = {'Milk Bottle': 'milk', Bone: 'bone'};
const encode = text => new TextEncoder().encode(text + '\0');
const decode = bytes => new TextDecoder().decode(bytes.subarray(0, bytes.indexOf(0)));
const data = bytes => new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

function setFilmRows(film, groups) {
  let first = 0;
  const rows = groups.map(([name, x, y, width, height, count = 1]) => {
    const bytes = new Uint8Array(24 * count), view = data(bytes);
    for (let row = 0; row < count; row++) {
      const at = 24 * row;
      view.setInt16(at, x, true);
      view.setInt16(at + 2, y, true);
      view.setUint16(at + 8, height, true);
      view.setUint16(at + 10, width, true);
    }
    const result = {field10: name, field14: first, field1c: count, field18: bytes};
    first += count;
    return result;
  });
  Object.assign(film, {fieldc: 1, field112: 0, field114: {}, field148: {field84: rows, field88: rows.length}});
}

function cabinetStock(mode) {
  const heap = createNativeRuntimeMemory({allocateBytes: size => new Uint8Array(size)});
  const shell = {field278: mode, field378: 0, field4fc: 3, flag2da: 0, flag2db: 0};
  const manager = {field4: {fieldc: null}, field34: [], field38: 0, field4c: null, field50: 0, field54: 0};
  const options = new Map(), downloads = [], events = [], foley = [];
  const world = {
    ...heap.hostServices,
    global66a810: manager,
    global66ab54: null,
    global66a088: {fieldc: null},
    global66a098: {fieldc: null},
    getShlGlobals: () => shell,
    getScriptCallbackGlobals: () => shell,
    getNativeAreaConstructionScratch: () => new Uint8Array(52),
    getNativeKitchenCabinetStackBytes: (_actor, size) => new Uint8Array(size),
    getNativeHostLoadStackBytes: size => new Uint8Array(size),
    resolveReferenceLinkHead: (actor, offset) => actor.execution[`field${offset.toString(16)}`],
    nextRandom: () => 12,
    mapNativeLoadInfoId: id => id,
    initNativeKitchenCabinetAlpo4a6e00(actor, info) {
      actor.execution.field3694 = info.field0;
      actor.execution.field3696.set(info.field330);
    },
    constructNativePetz5Filmstrip: createNativeTextureBitmapStorage,
    loadNativePetz5Filmstrip(film, path) {
      assert.match(path, /^\\Art\\Sprites\\Area\\Kitchen\\Kitchen_Cabinet[A-E]\.spr$/);
      setFilmRows(film, [['DoorA', 100, 200, 120, 120], ['OpenA', 100, 200, 20, 100],
        ['ShutA', 200, 200, 20, 100], ['ToyzA', 120, 220, 90, 90]]);
    },
    loadNativeKitchenCabinetSounds() {},
    readNativeShellOption477e40(_owner, key, cell, size, type) {
      assert.match(decode(key), /^Kitchen_Cabinet [A-E] 500[0-4]'s Openness$/);
      assert.deepEqual([size, type], [4, 3]);
      data(cell).setInt32(0, 0, true);
    },
    readNativeHostOption(_owner, key, cell, size, type) {
      assert.match(key, /^Host Kitchen_Cabinet [A-E] 500[0-4]'s (OnceOnly|ListSize)$/);
      assert.deepEqual([size, type], [4, 3]);
      if (options.has(key)) cell.field0 = options.get(key);
    },
    writeNativeHostOption(_owner, key, cell, size, type) {
      assert.match(key, /^Host Kitchen_Cabinet [A-E] 500[0-4]'s OnceOnly$/);
      assert.deepEqual([size, type], [4, 3]);
      options.set(key, cell.field0);
    },
    loadNativeHostToyDownload(type, path, selector) {
      assert.deepEqual([type, selector], [2, 0]);
      const name = /^\\Resource\\Toyz\\(.+)\.toy$/.exec(decode(path))?.[1];
      assert.ok(Object.hasOwn(familySizes, name) || Object.hasOwn(starterKinds, name), decode(path));
      downloads.push(name);
      const container = `Toyz/${name}.toy`;
      if (Object.hasOwn(starterKinds, name)) {
        const source = NATIVE_TOY_RESOURCE_INVENTORY.find(row => row.container === container);
        return createNativeAdoptionStarterToyConstruction(world).construct(world.allocateNativePetConstruction(0x3cb4), starterKinds[name], source);
      }
      const source = NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.find(row => row.container === container);
      return createNativeFamilyRoomToyConstruction(world).construct(world.allocateNativePetConstruction(familySizes[name]), source);
    },
    invokeNativeStarterToyVirtual(actor, table, slot, first, second) {
      assert.equal(table, actor.execution.field0);
      assert.deepEqual([slot, first, second], [0x2d8, 1, 0]);
      const away = {};
      setFilmRows(away, [['AwayA', -6, -4, 12, 8, 6]]);
      actor.execution.field3c60 = away;
      createNativePetUtilitySprites(actor, world).register(actor);
    },
    dispatchNativeAlpoDrawPoint(_actor, _table, slot) { assert.ok(slot === 0x4c || slot === 0x208); },
    runNativeKitchenCabinetBaseInput() {},
    getNativeApplicationGlobals: () => ({field24: null}),
    getEmptySprite: () => ({}),
    playNativeKitchenCabinetSound4a8c90: (_actor, _sound, id) => foley.push(id),
    notifyNativeKitchenCabinetEvent4cefd0: event => events.push(event),
  };
  createNativeSharedWorldRouting(world, heap).install();
  const allocate = world.allocateNativePetConstruction;
  const kitchen = createNativeKitchenConstruction(world).construct(allocate(0xcc0), module);
  manager.field4.fieldc = kitchen;
  const api = createNativeKitchenCabinet(world);
  const cabinets = grids.map(([columns, rows], index) => {
    const letter = 'ABCDE'[index], actor = api.construct(allocate(0x3cd4), module);
    api.invoke(actor, actor.execution.field0, 0x2d8, 5000 + index, `Kitchen_Cabinet ${letter}`, index, null,
      `\\Art\\Sprites\\Area\\Kitchen\\Kitchen_Cabinet${letter}.spr`, columns, rows, '');
    createNativeSceneMembership(world).addToCurrent(manager, actor, -1);
    return actor;
  });
  const contents = actor => {
    const host = actor.execution.field3430;
    return heap.pointerWords(host.field110).slice(0, host.field114);
  };
  const clickDoor = (x, y, index = 1) => {
    Object.assign(shell, {flag2da: 1, field2f8: x, field2fc: y});
    const actor = cabinets[index];
    api.runHost(actor, actor.execution.field3430.field0, 0, () => {});
  };
  return {heap, world, manager, shell, kitchen, api, cabinets, contents, options, downloads, clickDoor, events, foley};
}

test('authored Kitchen cabinets stock their fixed cells and keep the same toys through door clicks and upgrades', () => {
  for (const initialMode of [0, 1, 2]) {
    const f = cabinetStock(initialMode);
    const assertStock = mode => {
      let toys = 0;
      const registered = f.heap.pointerWords(f.manager.field4c).slice(0, f.manager.field50);
      for (const [index, actor] of f.cabinets.entries()) {
        const [columns, rows] = grids[index], host = actor.execution.field3430;
        assert.deepEqual([actor.execution.field3c90, actor.execution.field3c94, host.flag109, host.field114], [columns, rows, 1, columns * rows]);
        assert.equal(f.options.get(`Host Kitchen_Cabinet ${'ABCDE'[index]} 500${index}'s OnceOnly`), mode);
        const occupants = f.contents(actor);
        const expected = stock[index].filter(([, , species]) => species === null || mode === 2 || species === mode);
        const present = occupants.flatMap((toy, cell) => toy ? [[cell, toy.execution.field0.module.container]] : []);
        assert.deepEqual(present, expected.map(([cell, name]) => [cell, `Toyz/${name}.toy`]));
        for (const [cell] of expected) {
          const toy = occupants[cell], s = toy.execution;
          assert.equal(s.field3b64, host);
          assert.equal(s.field3b74, cell);
          assert.ok(registered.includes(toy));
          const width = 90 / columns, height = 90 / rows;
          const cx = Math.trunc(120 + (cell % columns + 0.5) * width);
          const bottom = 215 + (Math.floor(cell / columns) + 1) * height;
          assert.deepEqual([s.field140, s.field144, s.field148, s.field14c], [cx - 6, bottom - 8, cx + 6, bottom]);
          toys++;
        }
      }
      assert.equal(f.manager.field50, toys + f.cabinets.length);
      assert.deepEqual(f.heap.stackDiagnostics(), {frames: 0, bytes: 0});
    };
    assertStock(initialMode);
    const original = f.cabinets.map(f.contents);
    const door = f.cabinets[1].execution;
    f.clickDoor(105, 210);
    assert.equal(door.field353c, 2);
    f.clickDoor(205, 210);
    assert.equal(door.field353c, 0);
    assert.deepEqual(f.events, [0x11, 0x12]);
    assert.deepEqual(f.foley, [3, 4]);
    assert.deepEqual(f.cabinets.map(f.contents), original);
    const host = door.field3430, before = f.downloads.length;
    assert.equal(f.api.invokeHost(host, host.field0, 0x24, 'Flea Spray Bottle', 0, 0), null);
    assert.equal(f.downloads.length, before);
    assert.equal(f.contents(f.cabinets[1])[0], original[1][0]);

    f.shell.field278 = 2;
    for (const actor of f.cabinets) createNativeHostInitialization(actor, f.world).initOptions(actor.execution.field3430);
    assertStock(2);
    assert.equal(f.downloads.length, 7);
    for (const [index, occupants] of original.entries()) {
      for (const [cell, toy] of occupants.entries()) if (toy) assert.equal(f.contents(f.cabinets[index])[cell], toy);
    }
  }
});

test('authored Kitchen Cheese leaves cabinet cell two on pickup and stays in the room after release', () => {
  const f = cabinetStock(0), {heap, world, kitchen, manager, shell} = f;
  const cabinet = f.cabinets[0], initial = f.contents(cabinet), cheese = initial[2], state = cheese.execution;
  assert.equal(state.field0.module.container, 'Toyz/Cheese.toy');
  assert.equal(state.field3b64, cabinet.execution.field3430);
  const cheeseModule = state.field0.module;
  const pose = {left: 122, top: 86, width: 12, height: 8};
  const packet = {bytes: authoredNativeFilmstripGroups(['RestingA', 'GrabbedA', 'DroppedA'].map(name => [name, [pose]]))};
  const cursors = [], events = [];
  Object.assign(shell, {
    flag18: 0, flag2d0: 0, flag2d1: 0, field38: '', field518: cheeseModule,
    field2ac: {left: 0, top: 0, right: 1024, bottom: 700},
    field288: 0, field28c: 0, field290: 1024, field294: 700,
  });
  kitchen.field10c = 3;
  Object.assign(world, {
    global66a820: kitchen,
    global663238: {field120: -1},
    getShell: () => shell,
    getNativeFilmstripStackBytes: allocateNativeAutomaticBytes,
    getNativeRegionAddStackBytes: allocateNativeAutomaticBytes,
    getNativeAlpoEventSoundStackBytes: (_actor, size) => allocateNativeAutomaticBytes(size),
    findResource(owner, name, type) {
      assert.equal(owner, cheeseModule);
      assert.equal(name.toUpperCase(), 'FOOD_C1');
      assert.equal(type.toLowerCase(), 'spr');
      return packet;
    },
    sizeofResource: (_owner, resource) => resource.bytes.length,
    loadResource: (_owner, resource) => resource,
    lockResource: resource => resource.bytes,
    freeResource() {},
    updateInitGasGuage() {},
    registerNativeExitHandler() {},
    loadNativeAlpoGlobalSound: () => 0,
    resetNativeAlpoInputCursor(_manager, a, b) { cursors.push(['reset', a, b]); },
    setNativeAlpoInputCursor(_manager, type) { cursors.push(['set', type]); },
    notifyNativeToyPickup(event, actor, cursor) { events.push([event, actor, cursor]); },
    removeNativeSceneActorGraphics() {},
    runNativeFamilyRoomToyBaseUpdate(actor) {
      if (actor.execution.field3c38 === world.global66a338) createNativeAlpoGrabbed(world).run(actor);
    },
  });
  // The shelf fixture has finished constructing the toys. Use live geometry during interaction.
  delete world.invokeNativeStarterToyVirtual;
  delete world.dispatchNativeAlpoDrawPoint;
  bindNativeSpriteReferenceGlobals(world, constructNativeSpriteReference({}), constructNativeSpriteReference({}));
  createNativeAlpoEventSound(world).initialize(heap.registerStaticStorage(new Uint8Array(0x194)));
  const allocate = world.allocateNativePetConstruction, cursor = constructNativeCursor(heap, allocate(0x3cdc), world);
  world.global66a338 = cursor;
  initializeNativeFilmstripCache(world, heap);
  const films = createNativeFilmstripLoading(world), film = films.construct(allocate(0x150), null);
  assert.equal(films.load(film, '\\Art\\Sprites\\Toyz\\Food_C1\\Food_C1.spr'), true);
  state.field3c24 = film;
  const frames = createNativeFilmstripFrames(world), phases = createNativeFamilyRoomToyPhases(world, () => {});
  const links = createNativeReferenceLink(world);
  const phase = slot => phases.invokeHost(cheese, state.field3430.field0, slot);
  const step = (x, y, pressed, previous) => {
    Object.assign(shell, {field300: shell.field2f8, field304: shell.field2fc, field2f8: x, field2fc: y,
      flag2da: pressed, flag2db: previous});
    phase(0);
    phase(4);
    phase(8);
    if (world.global66a098.fieldc !== null) links.assign(world.global66a098, null);
  };
  const belongsToRoom = () => {
    assert.equal(state.field3b64, kitchen);
    assert.equal(heap.pointerWords(kitchen.field110).slice(0, kitchen.field114).filter(actor => actor === cheese).length, 1);
    assert.equal(heap.pointerWords(manager.field4c).slice(0, manager.field50).filter(actor => actor === cheese).length, 1);
    assert.deepEqual(f.contents(cabinet), initial.map(actor => actor === cheese ? null : actor));
  };

  f.clickDoor(105, 210, 0);
  assert.equal(cabinet.execution.field353c, 2);
  const x = Math.trunc((state.field140 + state.field148) / 2), y = Math.trunc((state.field144 + state.field14c) / 2);
  step(x, y, 1, 0);
  assert.equal(state.field3c38, cursor);
  assert.equal(world.global66a088.fieldc, cheese);
  belongsToRoom();
  assert.equal(film.field112, frames.find(film, 'GrabbedA'));
  assert.deepEqual(events, [[2, cheese, cursor]]);

  step(610, 500, 1, 1);
  assert.deepEqual([state.field140, state.field144, state.field148, state.field14c], [604, 496, 616, 504]);
  assert.equal(state.field3c38, cursor);
  step(613, 504, 0, 1);
  assert.equal(state.field3c38, null);
  assert.equal(world.global66a088.fieldc, null);
  assert.equal(data(heap.bytes(cheese)).getFloat64(0x3bd0, true), 5);
  assert.equal(film.field112, frames.find(film, 'DroppedA'));
  step(613, 504, 0, 0);
  assert.equal(film.field112, frames.find(film, 'RestingA'));
  assert.equal(state.flag1c8, 0);
  belongsToRoom();
  assert.deepEqual(events, [[2, cheese, cursor], [3, cheese, cursor]]);
  assert.deepEqual(cursors, [['reset', 0, 0], ['set', state.field366c], ['set', 0]]);
  assert.deepEqual(heap.stackDiagnostics(), {frames: 0, bytes: 0});
});
