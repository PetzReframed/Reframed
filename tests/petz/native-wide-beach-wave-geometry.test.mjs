import assert from 'node:assert/strict';
import test from 'node:test';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage, createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeBeachProps, nativeBeachPropTables, nativeBeachPropView} from '../../web/petz/native-beach-props.js';
import {NATIVE_BEACH_MODULE_SHA256} from '../../web/petz/native-beach-construction.js';
import {NATIVE_AREA_TABLES} from '../../web/petz/native-area-construction.js';
import {createNativePetEventInsertion, nativePetEventRow} from '../../web/petz/native-pet-event-insertion.js';
import {createNativeFilmstripLoading, initializeNativeFilmstripCache} from '../../web/petz/native-filmstrip-loading.js';
import {createNativeWorldFramePublication} from '../../web/petz/native-world-frame-publication.js';
import {createNativeWorldFrameActorDrawing} from '../../web/petz/native-world-frame-actor-drawing.js';
import {createNativeSceneGraphicsRemoval} from '../../web/petz/native-scene-graphics-removal.js';
import {createNativeToyDrawing} from '../../web/petz/native-toy-drawing.js';
import {isWideBeachWave, wideBeachWaveBounds} from '../../web/petz/native-wide-beach-wave.js';
import {authoredNativeFilmstripGroups} from './authored-native-filmstrip.js';

const coords = rect => [rect.field0, rect.field4, rect.field8, rect.fieldc];
const put = (rect, values) => { [rect.field0, rect.field4, rect.field8, rect.fieldc] = values; };
const rect = values => { const result = {}; put(result, values); return result; };

function fixture({wide = true, restored = true} = {}) {
  const heap = createNativeRuntimeMemory({allocateBytes: size => new Uint8Array(size)});
  const module = {container: 'Area/Beach.env', sha256: NATIVE_BEACH_MODULE_SHA256};
  const shell = {flag18: 0, field38: '', field518: module, field528: [], field52c: 0, field51c: [], field520: 0};
  const bytes = authoredNativeFilmstripGroups([['PropA', [{left: -4, top: -2, width: 8, height: 4,
    encoding: 3, stream: Uint8Array.from([0xe0, ...Array(8 * 4 * 3).fill(43)])}]]]);
  const world = {
    ...heap.hostServices,
    wideRoomActive: () => wide,
    getShlGlobals: () => shell,
    getRawMemoryErrorState: () => ({code: 0, parameter: '', previousCode: 0}),
    getNativeFilmstripStackBytes: size => new Uint8Array(size),
    getNativeFrameActorDrawingStackBytes: size => new Uint8Array(size),
    getNativeFramePublicationStackBytes: size => new Uint8Array(size),
    updateInitGasGuage() {},
    findResource(owner, name, type) {
      assert.equal(owner, module);
      assert.equal(name.toUpperCase(), 'BEACH_WAVES');
      assert.equal(type.toLowerCase(), 'spr');
      return {bytes};
    },
    sizeofResource: (_owner, resource) => resource.bytes.length,
    loadResource: (_owner, resource) => resource,
    lockResource: resource => resource.bytes,
    freeResource() {},
  };
  if (restored) world.restoredRoomSet = {Beach: true};
  function alloc(size, pointers = []) {
    const raw = world.allocateNativePetConstruction(size), views = createNativeHeapRecordViews(heap, raw);
    for (const offset of pointers) views.pointers.add(offset);
    return {raw, views, record: views.record(0, size)};
  }
  const tables = nativeBeachPropTables(module), raw = world.allocateNativePetConstruction(0x3cdc);
  const actor = nativeBeachPropView(raw, 'bhwave'), views = createNativeHeapRecordViews(heap, raw);
  actor.execution.field0 = tables.wave;
  initializeNativeFilmstripCache(world, heap);
  const films = createNativeFilmstripLoading(world), film = films.construct(world.allocateNativePetConstruction(0x150), null);
  assert.equal(films.load(film, '\\Art\\Sprites\\Area\\Beach\\Beach_Waves.spr'), true);
  film.field112 = 0;
  actor.execution.field3c24 = film;
  const bounds = views.record(0x140, 16), dirty = views.record(0x17c, 16);
  put(bounds, [496, 598, 504, 602]);
  function region(owner, offset, rectangles = []) {
    for (const p of [0, 12, 44]) owner.views.pointers.add(offset + p);
    const result = owner.views.record(offset, 0x34), rows = alloc(512);
    result.field0 = rows.raw;
    result.field4 = rectangles.length;
    rectangles.forEach((values, index) => put(rows.views.record(index * 16, 16), values));
    return result;
  }
  return {heap, world, alloc, actor, raw, views, bounds, dirty, film, tables, region};
}

test('only the restored widescreen Beach wave expands about each rectangle center', () => {
  const f = fixture(), before = Uint8Array.from(f.heap.bytes(f.actor));
  assert.equal(isWideBeachWave(f.world, f.actor), true);
  assert.deepEqual(coords(wideBeachWaveBounds(f.world, f.actor, f.bounds)), [492, 598, 507, 602]);
  assert.deepEqual(coords(wideBeachWaveBounds(f.world, f.actor, rect([10, 20, 13, 24]))), [8, 20, 14, 24]);
  const previous = rect([96, 698, 104, 702]);
  assert.deepEqual(coords(wideBeachWaveBounds(f.world, f.actor, previous)), [92, 698, 107, 702]);
  assert.deepEqual(Uint8Array.from(f.heap.bytes(f.actor)), before, 'presentation bounds do not alter the native actor');
  for (const empty of [[0, 0, 0, 0], [5, 4, 5, 9], [1, 8, 7, 8]]) {
    const source = rect(empty);
    assert.equal(wideBeachWaveBounds(f.world, f.actor, source), source);
  }
  f.actor.execution.field0 = f.tables.cloud;
  assert.equal(isWideBeachWave(f.world, f.actor), false);
  assert.equal(wideBeachWaveBounds(f.world, f.actor, f.bounds), f.bounds);
  f.actor.execution.field0 = f.tables.wave;
  f.world.wideRoomActive = () => false;
  assert.equal(wideBeachWaveBounds(f.world, f.actor, f.bounds), f.bounds);
  f.world.wideRoomActive = () => true;
  delete f.world.restoredRoomSet;
  assert.equal(wideBeachWaveBounds(f.world, f.actor, f.bounds), f.bounds);
});

for (const wide of [false, true]) test(`${wide ? 'widescreen' : 'Classic'} wave wets pets within its visible water footprint`, () => {
  const f = fixture({wide}), area = f.alloc(0x118, [0, 0x110]).record;
  const petRaw = f.world.allocateNativePetConstruction(0x4be4);
  const pet = createNativeActorStorage(f.heap, petRaw, 'pet');
  const petBounds = createNativeHeapRecordViews(f.heap, petRaw).record(0x140, 16);
  area.field0 = NATIVE_AREA_TABLES.root;
  area.field110 = f.alloc(4).raw;
  area.field114 = 1;
  f.heap.writePointer(area.field110, 0, pet);
  Object.assign(pet.execution, {field0: {address: 0x5b88c0}, field3b64: area, flag1c8: 0});
  const events = pet.execution.field4b48;
  Object.assign(events, {field0: f.alloc(1).raw, field4: 0, field8: 0});
  const head = f.actor.execution.field3cd0;
  Object.assign(head, {field0: f.tables.waveHead, field4: head, field8: head});
  f.actor.execution.field130 = f.tables.waveVb;
  f.actor.execution.field3ca8 = 1;
  f.actor.execution.field3cac.fieldc = null;
  f.world.getShlGlobals().field368 = 20;
  Object.assign(f.world, {
    global66a820: area, global66acf8: null,
    getNativeBeachPropsStackBytes: (_actor, size) => new Uint8Array(size),
    nextRandom() { assert.fail('the non-crest wet check must not consume randomness'); },
    resolveReferenceLinkHead(target, offset) {
      assert.equal(target, f.actor);
      assert.equal(offset, 0x3cd0);
      return head;
    },
  });
  const beach = createNativeBeachProps(f.world), insertion = createNativePetEventInsertion(f.world);
  for (const [label, bounds, expected] of [
    ['left extension', [493, 599, 495, 601], Number(wide)],
    ['right extension', [505, 599, 507, 601], Number(wide)],
    ['native footprint', [499, 599, 501, 601], 1],
    ['outside visible water', [507, 599, 509, 601], 0],
  ]) {
    put(petBounds, bounds);
    beach.waveAfterUpdate(f.actor);
    assert.equal(events.field4, expected, label);
    if (expected) {
      const event = nativePetEventRow(events.field0);
      assert.equal(event.field4, 14);
      assert.equal(event.field8.fieldc, f.actor);
      assert.equal(event.field18.fieldc, null);
      insertion.destroy(event);
      events.field4 = 0;
    }
    assert.equal(head.field4, head, 'retiring the wet event releases its wave reference');
    assert.equal(head.field8, head);
    assert.deepEqual(coords(petBounds), bounds);
    assert.deepEqual(coords(f.bounds), [496, 598, 504, 602]);
    assert.deepEqual(f.heap.stackDiagnostics(), {frames: 0, bytes: 0});
  }
});

for (const wide of [false, true]) test(`${wide ? 'widescreen' : 'Classic'} wave publication erases previous and current rectangles at their own positions`, () => {
  const f = fixture({wide}), renderer = f.alloc(0xbc, [0, 4, 8, 12]), shell = f.alloc(0x300).record;
  const screen = {field0: {}}, output = [], clears = [];
  renderer.record.fieldc = screen;
  renderer.record.fieldb8 = 0x3f800000;
  for (const offset of [0x14, 0x48, 0x7c]) f.region(renderer, offset);
  const owner = {views: f.views};
  f.region(owner, 0x160);
  f.region(owner, 0x194);
  put(f.views.record(0x150, 16), [96, 698, 104, 702]);
  Object.assign(f.actor.execution, {flag136: 1, flag137: 1, flag13d: 1, field138: 1});
  const vector = f.alloc(12, [0]).record;
  vector.field0 = f.alloc(4).raw;
  vector.field4 = 1;
  f.heap.writePointer(vector.field0, 0, f.actor);
  Object.assign(f.world, {
    global668e20: 0, global6443bc: 0x3f800000, global663500: {},
    getShell: () => shell,
    addNativeFramePublicationRegion(target, source) {
      const row = createNativeHeapRecordViews(f.heap, target.field0).record(target.field4 * 16, 16);
      put(row, coords(source));
      target.field4++;
    },
    invokeNativeFramePublicationVirtual(receiver, table, slot, ...args) {
      assert.equal(receiver, screen);
      assert.equal(table, screen.field0);
      assert.ok(slot === 0x20 || slot === 0x18);
      if (slot === 0x18) clears.push(coords(args[0]));
    },
    blitNativeFramePublicationSurface(_source, _destination, source) { output.push(coords(source)); },
  });
  createNativeWorldFramePublication(f.world).publish(renderer.raw, vector);
  const expected = wide ? [[92, 698, 107, 702], [492, 598, 507, 602]] : [[96, 698, 104, 702], [496, 598, 504, 602]];
  const unique = rows => [...new Map(rows.map(row => [row.join(','), row])).values()];
  assert.deepEqual(unique(clears), expected);
  assert.deepEqual(unique(output), expected);
  assert.deepEqual(coords(f.bounds), [496, 598, 504, 602]);
  assert.deepEqual(coords(f.views.record(0x150, 16)), [96, 698, 104, 702]);
  assert.deepEqual(f.heap.stackDiagnostics(), {frames: 0, bytes: 0});
});

for (const wide of [false, true]) test(`${wide ? 'widescreen' : 'Classic'} wave drawing and motion observation use the visible frame bounds`, () => {
  const f = fixture({wide}), regionOwner = f.alloc(0x34), destination = {}, paint = [], motion = [], sprites = [];
  const region = f.region(regionOwner, 0, [[-448, 0, 1472, 1080]]);
  put(f.dirty, [96, 698, 104, 702]);
  const drawing = createNativeToyDrawing(f.world);
  let finishes = 0;
  Object.assign(f.world, {
    nativeFrameMotion: {
      before(actor, target, bounds) { assert.equal(actor, f.actor); assert.equal(target, destination); motion.push(['before', coords(bounds)]); },
      after(actor, target, combined, bounds) { assert.equal(actor, f.actor); assert.equal(target, destination); motion.push(['after', coords(combined), coords(bounds)]); },
      sprite(...args) { sprites.push(args); },
    },
    drawNativeBitmap(film, frame, target, bounds, clip) {
      assert.equal(target, destination);
      paint.push({film, frame, bounds: coords(bounds), clip: coords(clip)});
    },
    invokeNativeFramePublicationVirtual(actor, table, slot, ...args) {
      assert.equal(actor, f.actor);
      assert.equal(table, f.tables.wave);
      if (slot === 0x50) { finishes++; return; }
      assert.equal(slot, 0x74);
      return drawing.drawAlpo(actor, ...args);
    },
  });
  createNativeWorldFrameActorDrawing(f.world).draw(null, f.actor, destination, region);
  const bounds = wide ? [492, 598, 507, 602] : [496, 598, 504, 602];
  const combined = wide ? [92, 598, 507, 702] : [96, 598, 504, 702];
  assert.deepEqual(motion, [['before', combined], ['after', combined, bounds]]);
  assert.equal(paint.length, 1);
  assert.deepEqual(paint[0].bounds, bounds);
  assert.deepEqual(paint[0].clip, combined);
  assert.equal(finishes, 1);
  assert.equal(sprites.length, wide ? 0 : 1, 'a stretched frame must not advertise the original unscaled sprite origin');
  if (wide) {
    assert.notEqual(paint[0].film, f.film);
    const descriptor = paint[0].film.field148.field84[0].field18;
    const view = new DataView(descriptor.buffer, descriptor.byteOffset, descriptor.byteLength);
    assert.equal(view.getUint16(10, true), 15);
    assert.equal(view.getUint16(8, true), 4);
  } else assert.equal(paint[0].film, f.film);
  assert.deepEqual(coords(f.bounds), [496, 598, 504, 602]);
  assert.deepEqual(f.heap.stackDiagnostics(), {frames: 0, bytes: 0});
});

for (const wide of [false, true]) for (const background of [false, true]) {
  test(`${wide ? 'widescreen' : 'Classic'} wave retirement clears all previous ${background ? 'background' : 'foreground'} damage before another surge`, () => {
    const f = fixture({wide}), renderer = f.alloc(0xbc), additions = [];
    f.region(renderer, 0x14);
    f.region(renderer, 0x48);
    const history = f.region({views: f.views}, 0x194, [[196, 720, 204, 724], [1196, 710, 1204, 714]]);
    f.region({views: f.views}, 0x160);
    put(f.views.record(0x150, 16), [96, 698, 104, 702]);
    put(f.bounds, [1296, 598, 1304, 602]);
    put(f.dirty, [96, 598, 1304, 724]);
    f.actor.execution.flag136 = Number(background);
    const storedRows = history.field0;
    f.world.global668e30 = renderer.raw;
    f.world.addNativeFramePublicationRegion = (target, rectangle) => {
      const offset = f.heap.bytes(target).byteOffset - f.heap.bytes(renderer.raw).byteOffset;
      additions.push([offset, coords(rectangle)]);
      assert.deepEqual(coords(f.views.record(0x150, 16)), [96, 698, 104, 702], 'damage is queued before the old rectangle is cleared');
    };
    createNativeSceneGraphicsRemoval(f.world).remove(f.actor);
    const expected = wide
      ? [[92, 698, 107, 702], [192, 720, 207, 724], [1192, 710, 1207, 714]]
      : [[96, 698, 104, 702], [196, 720, 204, 724], [1196, 710, 1204, 714]];
    assert.deepEqual(additions, expected.map(value => [background ? 0x14 : 0x48, value]));
    assert.deepEqual(coords(f.views.record(0x150, 16)), [0, 0, 0, 0]);
    assert.deepEqual(coords(f.dirty), [0, 0, 0, 0]);
    assert.deepEqual(coords(f.bounds), [1296, 598, 1304, 602], 'a different surge location does not move old damage');
    assert.equal(history.field4, 0);
    assert.equal(history.field0, storedRows);
    assert.equal(f.heap.bytes(storedRows).length, 512);
  });
}
