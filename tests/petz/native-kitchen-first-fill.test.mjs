import assert from 'node:assert/strict';
import test from 'node:test';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorDeletion} from '../../web/petz/native-actor-deletion.js';
import {createNativeFamilyRoomToyConstruction} from '../../web/petz/native-family-room-toy-construction.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-family-room-toy-resource-inventory.js';
import {createNativeHostInitialization} from '../../web/petz/native-host-initialization.js';
import {createNativeKitchenConstruction, NATIVE_KITCHEN_MODULE_SHA256} from '../../web/petz/native-kitchen-construction.js';
import {createNativePetUtilitySprites} from '../../web/petz/native-pet-utility-sprites.js';

const catBowls = ['Green Cat Food Bowl', 'Brown Water Bowl'];
const dogBowls = ['Gray Dog Food Bowl', 'White Water Bowl'];
const option = "Host Kitchen's OnceOnly";

function kitchen() {
  const heap = createNativeRuntimeMemory({allocateBytes: size => new Uint8Array(size)});
  const shell = {flag2d: 1, field4fc: 3, field278: 0, field378: 0, field2ac: 10, field2b0: 20, field2b4: 730, field2b8: 570};
  const manager = {field4: {fieldc: null}, field34: [], field38: 0, field4c: null, field50: 0, field54: 0};
  // The room draws x then y. Each bowl constructor then draws its refill delay.
  const draws = [633, 81, 0, 1240, 139, 0, 1239, 140, 0, 919, 60, 0];
  const options = new Map(), writes = [];
  const modules = new Map([...catBowls, ...dogBowls].map(name => [name,
    NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.find(module => module.container === `Toyz/${name}.toy`)]));
  const world = {
    ...heap.hostServices,
    global66a810: manager,
    global66a094: null,
    getShlGlobals: () => shell,
    getShell: () => shell,
    getScriptCallbackGlobals: () => shell,
    getNativeAreaConstructionScratch: () => new Uint8Array(52),
    getNativeKitchenLifecycleStackBytes: (_host, size) => new Uint8Array(size),
    getNativeHostToyInitializationScratch: (_host, size) => new Uint8Array(size),
    resolveReferenceLinkHead: (actor, offset) => actor.execution[`field${offset.toString(16)}`],
    nextRandom() { assert.ok(draws.length, 'unexpected first-fill draw'); return draws.shift() * 4; },
    readNativeHostOption(_actor, key, cell, size, type) {
      assert.deepEqual([key, size, type], [option, 4, 3]);
      if (options.has(key)) cell.field0 = options.get(key);
    },
    writeNativeHostOption(_actor, key, cell, size, type) {
      assert.deepEqual([key, size, type], [option, 4, 3]);
      options.set(key, cell.field0);
      writes.push(cell.field0);
    },
    loadNativeHostToyDownload(type, path, selector) {
      assert.deepEqual([type, selector], [2, 0]);
      const filename = new TextDecoder().decode(path.subarray(0, path.indexOf(0)));
      const name = /^\\Resource\\Toyz\\(.+)\.toy$/.exec(filename)?.[1], module = modules.get(name);
      assert.ok(module, `unexpected Kitchen download ${filename}`);
      return createNativeFamilyRoomToyConstruction(world).construct(world.allocateNativePetConstruction(0x3c94), module);
    },
    invokeNativeStarterToyVirtual(actor, table, slot, first, second) {
      assert.equal(table, actor.execution.field0);
      assert.deepEqual([slot, first, second], [0x2d8, 1, 0]);
      // Supply a resting rectangle in place of the artwork from the toy packet.
      Object.assign(actor.execution, {field140: -8, field144: -4, field148: 8, field14c: 4});
      createNativePetUtilitySprites(actor, world).register(actor);
    },
    dispatchNativeAlpoDrawPoint(_actor, _table, slot) { assert.ok(slot === 0x4c || slot === 0x208); },
    removeNativeSceneActorGraphics() {},
  };
  const area = createNativeKitchenConstruction(world).construct(world.allocateNativePetConstruction(0xcc0),
    {container: 'Area/Kitchen.env', sha256: NATIVE_KITCHEN_MODULE_SHA256});
  area.field32a.set(new TextEncoder().encode('Kitchen\0'));
  manager.field4.fieldc = area;

  // Column 1 at the viewport centre sets the fill rectangle to [60, 450, 680, 520].
  const map = heap.registerStaticStorage(new Uint8Array(32));
  const horizon = heap.registerStaticStorage(new Uint8Array(12));
  const heights = new DataView(horizon.buffer);
  for (const [column, height] of [340, 400, 430].entries()) heights.setInt32(column * 4, height, true);
  new DataView(map.buffer).setInt32(0x14, 250, true);
  heap.writePointer(map, 0x18, horizon);
  area.fieldc28 = map;

  const actors = () => heap.pointerWords(area.field110).slice(0, area.field114).filter(Boolean);
  const stock = () => actors().map(({execution: state}) => [state.field0.module.container,
    state.field140, state.field144, state.field148, state.field14c]);
  function initialize(mode) {
    shell.field278 = mode;
    createNativeHostInitialization(area, world).init(area, 3, 0, 0);
    assert.equal(options.get(option), mode);
    assert.deepEqual(heap.stackDiagnostics(), {frames: 0, bytes: 0});
    const placed = actors();
    assert.equal(manager.field50, placed.length);
    assert.ok(placed.every(actor => actor.execution.field3b64 === area));
    return placed;
  }
  function retire() {
    for (const actor of actors()) createNativeActorDeletion(world).invoke(actor, actor.execution.field0, 0, 1);
    assert.equal(manager.field50, 0);
    assert.deepEqual(actors(), []);
    assert.deepEqual(heap.stackDiagnostics(), {frames: 0, bytes: 0});
  }
  return {draws, writes, stock, initialize, retire};
}

test('authored Kitchen first fill places species bowls and upgrades the stock once', () => {
  const rectangles = [[65, 457, 81, 465], [52, 515, 68, 523], [671, 446, 687, 454], [351, 506, 367, 514]];
  const rows = names => names.map((name, i) => [`Toyz/${name}.toy`, ...rectangles[i]]);
  for (const [mode, initial, added] of [[0, catBowls, dogBowls], [1, dogBowls, catBowls], [2, [...catBowls, ...dogBowls], []]]) {
    const {draws, writes, stock, initialize, retire} = kitchen();
    const original = initialize(mode);
    assert.deepEqual(stock(), rows(initial));
    const upgraded = initialize(2);
    assert.deepEqual(stock(), rows([...initial, ...added]));
    assert.deepEqual(upgraded.slice(0, original.length), original);
    assert.deepEqual(initialize(2), upgraded);
    assert.deepEqual(writes, [mode, 2, 2]);
    assert.deepEqual(draws, []);
    retire();
  }
});
