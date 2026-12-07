import assert from 'node:assert/strict';
import test from 'node:test';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage, createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createBrowserSurfacePlatform} from '../../web/petz/browser-surface-platform.js';
import {createBrowserDebugGeometry} from '../../web/petz/browser-debug-geometry.js';
import {constructNativeWorldRenderer} from '../../web/petz/native-world-renderer-construction.js';
import {createNativeWorldRendererSurfaces} from '../../web/petz/native-world-renderer-surfaces.js';
import {initializeNativeRendererMargin} from '../../web/petz/native-renderer-margin-initialization.js';
import {invokeNativeFramePublicationVirtual} from '../../web/petz/native-surface-virtuals.js';
import {createNativeSurfaceFill} from '../../web/petz/native-surface-fill.js';
import {createNativeSurfaceBlit} from '../../web/petz/native-surface-blit.js';

const rectangle = ([field0, field4, field8, fieldc]) => ({field0, field4, field8, fieldc});
const actorBounds = [20, 40, 44, 58], color = [211, 57, 109];

function fixture({wide, sourceOrigin, displayOrigin}) {
  const heap = createNativeRuntimeMemory({allocateBytes: size => new Uint8Array(size)});
  const canvas = {width: 640, height: 240}, pixels = new Uint8ClampedArray(canvas.width * canvas.height * 4);
  const context = {
    canvas,
    createImageData: (width, height) => ({width, height, data: new Uint8ClampedArray(width * height * 4)}),
    putImageData(image, x, y) {
      for (let row = 0; row < image.height; row++) {
        pixels.set(image.data.subarray(row * image.width * 4, (row + 1) * image.width * 4), ((y + row) * canvas.width + x) * 4);
      }
    },
  };
  let debug;
  const writes = [], records = [];
  const platform = createBrowserSurfacePlatform(heap, {wasm: null, maxPixelBytes: 4 * 1024 * 1024,
    onDisplayWrite(target, write) { writes.push(write); debug.display(target, write); },
  });
  const world = {...heap.hostServices, ...platform.hostServices}, alloc = size => world.allocateNativePetConstruction(size);
  const shell = {field298: 24, field2bc: wide ? 448 : 0, field2c0: 0};
  Object.assign(world, {getShell: () => shell, getShlGlobals: () => shell, wideRoomActive: () => wide,
    getNativeSurfaceBlitStackBytes: size => new Uint8Array(size),
    getNativeSurfaceFillStackBytes: size => new Uint8Array(size),
  });
  const window = {};
  platform.bindWindow(window, context);
  world.global6626b0 = world.getDC(window);
  world.global6626b4 = world.createCompatibleDC(world.global6626b0);
  world.global6626b8 = world.createCompatibleDC(world.global6626b0);
  world.global662cb0 = alloc(1064);
  const info = new DataView(world.global662cb0.buffer, world.global662cb0.byteOffset, 1064);
  info.setUint32(0, 40, true); info.setUint16(12, 1, true);
  heap.bytes(world.global662cb0).set([color[2], color[1], color[0], 0], 44);
  initializeNativeRendererMargin(world);
  world.global668e30 = constructNativeWorldRenderer(alloc(0xbc), world);
  const surfaces = createNativeWorldRendererSurfaces(world), bitmaps = [];
  function surface(width, height, origin) {
    const result = surfaces.constructSurface(alloc(0xac));
    surfaces.initializeSurface(result, rectangle([0, 0, width, height]), 24, 0, 1, 0);
    invokeNativeFramePublicationVirtual(world, result, result.field0, 0x20, ...origin);
    bitmaps.push(result.field9c);
    return result;
  }
  const front = surface(896, 496, sourceOrigin), display = surfaces.constructSurface(alloc(0xac));
  Object.assign(display, {flag4: 1, field14: canvas.width, field18: canvas.height});
  invokeNativeFramePublicationVirtual(world, display, display.field0, 0x20, ...displayOrigin);
  world.global668e30.fieldc = front;
  world.global663500 = display;

  const pet = createNativeActorStorage(heap, alloc(0x4be4), 'pet');
  Object.assign(pet.execution, {field0: {address: 0x5b88c0}, flag3667: 1,
    field140: actorBounds[0], field144: actorBounds[1], field148: actorBounds[2], field14c: actorBounds[3]});
  const areaRaw = alloc(0xaf4), areaViews = createNativeHeapRecordViews(heap, areaRaw);
  for (const offset of [0x110, 0x658, 0x668]) areaViews.pointers.add(offset);
  const area = areaViews.record(0, 0xaf4);
  area.field110 = alloc(4); area.field114 = 1; heap.writePointer(area.field110, 0, pet);
  world.global66a820 = area;
  const client = {appendChild() {}, ownerDocument: {createElement: () => ({dataset: {}, style: {}, setAttribute() {}, remove() {}})}};
  debug = createBrowserDebugGeometry(world, {client: () => client, canvas: () => canvas, overlay: record => records.push(record)});
  const fills = createNativeSurfaceFill(world), blits = createNativeSurfaceBlit(world);
  const blit = (bounds = actorBounds, source = front) => blits.blit(source, display, rectangle(bounds), rectangle(bounds), 0);
  function paint() {
    heap.bytes(front.field94).fill(0);
    // Fill's +1 edges cancel GDI Rectangle's NULL_PEN shrink.
    fills.fill(front, rectangle(actorBounds), 1);
  }
  function pictureBounds() {
    let left = canvas.width, top = canvas.height, right = 0, bottom = 0, count = 0;
    for (let y = 0; y < canvas.height; y++) for (let x = 0; x < canvas.width; x++) {
      const offset = (y * canvas.width + x) * 4;
      if (pixels[offset] !== color[0] || pixels[offset + 1] !== color[1] || pixels[offset + 2] !== color[2]) continue;
      assert.equal(pixels[offset + 3], 255);
      left = Math.min(left, x); top = Math.min(top, y); right = Math.max(right, x + 1); bottom = Math.max(bottom, y + 1); count++;
    }
    return {bounds: [left, top, right, bottom], count};
  }
  function outline() {
    const hit = records.at(-1).geometry.rects.find(row => row.kind === 'hit');
    assert.ok(hit);
    return [hit.x, hit.y, hit.x + hit.width, hit.y + hit.height];
  }
  function assertAligned() {
    const actual = pictureBounds();
    assert.equal(actual.count, (actorBounds[2] - actorBounds[0]) * (actorBounds[3] - actorBounds[1]));
    assert.deepEqual(outline(), actual.bounds, 'native bounds surround the pixels published by the actual blit');
    assert.deepEqual(heap.stackDiagnostics(), {frames: 0, bytes: 0});
  }
  function dispose() {
    debug.dispose();
    for (const bitmap of bitmaps) assert.equal(world.deleteObject(bitmap), true);
    world.deleteDC(world.global6626b4); world.deleteDC(world.global6626b8);
    assert.equal(world.releaseDC(window, world.global6626b0), 1);
    platform.unbindWindow(window);
    assert.deepEqual(platform.diagnostics(), {ownedBitmaps: 0, ownedBytes: 0});
  }
  return {heap, world, shell, debug, front, display, records, writes, paint, blit, surface, outline, pictureBounds, assertAligned, dispose, canvas};
}

for (const scenario of [
  {name: 'Classic', wide: false, sourceOrigin: [128, 128], displayOrigin: [0, 0]},
  {name: 'widescreen', wide: true, sourceOrigin: [576, 128], displayOrigin: [448, 0]},
  {name: 'nonstandard surface origins', wide: true, sourceOrigin: [607, 83], displayOrigin: [431, 11]},
]) test(`${scenario.name} debug bounds match real pixels across partial dirty blits`, () => {
  const f = fixture(scenario);
  try {
    f.paint();
    f.blit([20, 40, 31, 58]);
    f.debug.set(true);
    assert.equal(f.pictureBounds().count, 11 * 18);
    const first = f.outline();
    f.blit([31, 40, 44, 58]);
    assert.deepEqual(f.outline(), first, 'dirty rectangle origins do not move the geometry');
    assert.equal(f.writes.length, 2);
    f.assertAligned();
    f.blit();
    f.assertAligned();
  } finally { f.dispose(); }
});

test('foreign bitmap writes cannot replace the last published geometry mapping', () => {
  const f = fixture({wide: true, sourceOrigin: [576, 128], displayOrigin: [448, 0]});
  try {
    f.paint(); f.blit(); f.debug.set(true); f.assertAligned();
    const original = f.outline(), before = f.records.length;
    const foreign = f.surface(8, 8, [0, 0]);
    f.blit([0, 0, 4, 4], foreign);
    assert.equal(f.records.length, before, 'an unrelated bitmap must not publish a geometry snapshot');
    invokeNativeFramePublicationVirtual(f.world, f.front, f.front.field0, 0x20, 601, 141);
    invokeNativeFramePublicationVirtual(f.world, f.display, f.display.field0, 0x20, 470, 9);
    f.shell.field2bc = 470; f.shell.field2c0 = 9;
    f.debug.set(false); f.debug.set(true);
    assert.deepEqual(f.outline(), original, 'an immediate toggle retains the mapping of the displayed frame');
    f.assertAligned();
    f.paint();
    f.blit([-470, -9, f.canvas.width - 470, f.canvas.height - 9]);
    assert.notDeepEqual(f.outline(), original);
    f.assertAligned();
  } finally { f.dispose(); }
});
