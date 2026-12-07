import assert from 'node:assert/strict';
import test from 'node:test';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeAreaConstruction} from '../../web/petz/native-area-construction.js';
import {initializeNativeFilmstripCache} from '../../web/petz/native-filmstrip-loading.js';
import {createNativeSouthSeasConstruction, NATIVE_SOUTH_SEAS_MODULE_SHA256} from '../../web/petz/native-south-seas-construction.js';
import {createNativeSouthSeasProps} from '../../web/petz/native-south-seas-props.js';
import {authoredNativeFilmstripGroups} from './authored-native-filmstrip.js';

// Scene > Disable Ship (docs petz/interface/scene-menu.md). While it is on, the ship's Start does
// nothing and a ship that is out goes to the Crib at its next update, as at the end of a voyage.
// Turned off again, the room's next Start sails the ship in from the first frame.
test('Disable Ship keeps the South Seas ship in the Crib, and the next Start after it sails in afresh', () => {
  const module = {container: 'Area/South Seas.env', sha256: NATIVE_SOUTH_SEAS_MODULE_SHA256};
  const frame = (left, top, width, height) => ({left, top, width, height});
  const packet = {bytes: authoredNativeFilmstripGroups([
    ['OnscreenA', [frame(0, 0, 0, 0), frame(0, 40, 60, 100), frame(100, 20, 96, 125)]],
    ['WaitA', [frame(100, 20, 96, 125)]],
    ['OffscreenA', [frame(100, 20, 96, 125), frame(0, 40, 60, 100), frame(0, 0, 0, 0)]],
  ])};
  const heap = createNativeRuntimeMemory({allocateBytes: size => new Uint8Array(size)});
  const manager = {field4: {fieldc: null}, field34: [], field38: 0, field4c: null, field50: 0, field54: 0};
  const shell = {flag18: 0, flag2b: 0, flag2d: 0, field38: '', field368: 0, field378: 0, field4fc: 3, field518: module,
    field2ac: {left: 0, top: 0, right: 1024, bottom: 768}};
  const gameplay = {disableShip: false};
  const world = {
    ...heap.hostServices,
    global66a810: manager,
    nativeGameplay: gameplay,
    getShlGlobals: () => shell,
    getShell: () => shell,
    getScriptCallbackGlobals: () => shell,
    getAlpoInitializationRegistry: () => ({actors: manager.field4c ?? [], count: manager.field50, minimumId: 100}),
    getReservedAlpoInitializationIds: () => ({entries: [], count: 0}),
    resolveReferenceLinkHead: (actor, offset) => actor.execution[`field${offset.toString(16)}`],
    getNativeAreaConstructionScratch: () => new Uint8Array(52),
    getNativeFilmstripStackBytes: size => new Uint8Array(size),
    getNativeSouthSeasPropsStackBytes: (_actor, size) => new Uint8Array(size),
    getRawMemoryErrorState: () => ({code: 0, parameter: '', previousCode: 0}),
    mapNativeLoadInfoId: id => id,
    nextRandom: () => assert.fail('Disable Ship makes no draw'),
    findResource(owner, name, type) {
      assert.equal(owner, module);
      assert.equal(name.toUpperCase(), 'PIRATESHIP');
      assert.equal(type.toLowerCase(), 'spr');
      return packet;
    },
    sizeofResource: (_owner, resource) => resource.bytes.length,
    loadResource: (_owner, resource) => resource,
    lockResource: resource => resource.bytes,
    freeResource() {},
    updateInitGasGuage() {},
    removeNativeSceneActorGraphics() {},
    dispatchNativeAlpoDrawPoint(_actor, _table, slot) { assert.ok(slot === 0x4c || slot === 0x208); },
  };
  initializeNativeFilmstripCache(world, heap);
  const area = createNativeSouthSeasConstruction(world).construct(world.allocateNativePetConstruction(0xcac), module);
  const crib = createNativeAreaConstruction(world).constructCrib(world.allocateNativePetConstruction(0xaf4));
  crib.field32a.set(new TextEncoder().encode('Crib\0'));
  manager.field34 = [{fieldc: area}, {fieldc: crib}];
  manager.field38 = 2;
  manager.field4.fieldc = world.global66a820 = area;

  const props = createNativeSouthSeasProps(world), ship = props.make(module), state = ship.execution;
  props.initArt(ship, 1000, null);
  const film = state.field3c24, token = heap.token(ship);
  const occupants = scene => heap.pointerWords(scene.field110).slice(0, scene.field114).filter(Boolean).map(actor => heap.token(actor));
  const where = () => occupants(area).includes(token) ? 'room' : occupants(crib).includes(token) ? 'Crib' : 'nowhere';
  const before = where();
  assert.notEqual(before, 'room', 'the loaded ship waits outside the room');

  gameplay.disableShip = true;
  state.field3c60 = 2;
  props.start(ship);
  assert.deepEqual([where(), state.field3c60], [before, 2], 'Start does nothing while the ship is disabled');

  gameplay.disableShip = false;
  props.start(ship);
  assert.deepEqual([where(), state.field3c60, film.field112], ['room', 0, 0], 'Start sails the ship in');
  for (shell.field368 = 1; shell.field368 <= 4; shell.field368++) props.shipAfterUpdate(ship);
  assert.equal(where(), 'room');

  gameplay.disableShip = true;
  props.shipAfterUpdate(ship);
  assert.equal(where(), 'Crib', 'a ship that is out goes to the Crib at its next update');
  props.start(ship);
  assert.equal(where(), 'Crib', 'and the room does not start it again');

  gameplay.disableShip = false;
  props.start(ship);
  assert.deepEqual([where(), state.field3c60, film.field112], ['room', 0, 0], 'turned off, the next Start sails in from the first frame');
});
