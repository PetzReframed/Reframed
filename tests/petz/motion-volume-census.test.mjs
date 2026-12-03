import test from 'node:test';
import assert from 'node:assert/strict';
import installMotionVolumeCensus from './motion-volume-census.mjs';

test('motion census counts ink, both endpoints, visible bytes and unique backing stores', () => {
  const width = 6, height = 3, pixels = width * height;
  const buffer = new ArrayBuffer(7 * pixels);
  const mask = new Uint8Array(buffer, 0, pixels);
  mask[1] = 1; mask[7] = 1; mask[9] = 255;
  const layer = {left: 2, top: 0, width, height, dx: -3, dy: 1, z: 7, moving: true, mask,
    color: new Uint8Array(buffer, pixels, 3 * pixels), under: new Uint8Array(buffer, 4 * pixels)};
  const patch = {x: -2, y: 1, width: 10, height: 5, owner: new Uint16Array(50), layers: [layer]};
  const canvas = {width: 5, height: 5}, capture = {take(c, param) {
    assert.equal(this, capture);assert.equal(c, canvas);assert.equal(param, 11);return patch;
  }};
  const original = capture.take, stop = installMotionVolumeCensus(capture, 1);
  assert.equal(capture.take(canvas, 11), patch);assert.equal(capture.take, original);
  const {patches: [row], calls, error} = stop();
  assert.equal(error, null);assert.equal(calls, 1);assert.equal(row.layers[0].changed, 3);
  assert.deepEqual([row.layers[0].rows, row.layers[0].columns, row.layers[0].inkPixels], [2, 2, 6]);
  assert.deepEqual(row.layerSweep, [-3, 1, 6, 5]);assert.deepEqual(row.inkSweep, [-2, 1, 4, 4]);
  assert.deepEqual([row.fullBaseBytes, row.visibleBaseBytes, row.cropBaseBytes, row.cropVisibleBaseBytes],
    [200, 80, 72, 48]);
  assert.deepEqual([row.planeBytes, row.cropPlaneBytes, row.extraUnderlayCopyBytes, row.ownerAndLayerBackingBytes],
    [126, 42, 18, 226]);
});

test('empty publications count as calls and a dense moving plane can retain its underlay', () => {
  const canvas = {width: 2, height: 2}, layer = {left: 0, top: 0, width: 2, height: 2,
    moving: true, z: 1, dx: 1, dy: 0, mask: new Uint8Array(4).fill(1), color: new Uint8Array(12), under: new Uint8Array(12)};
  const patch = {x: 0, y: 0, width: 2, height: 2, owner: new Uint16Array(4), layers: [layer]};
  const capture = {take: visible => visible ? patch : null}, original = capture.take;
  const stop = installMotionVolumeCensus(capture, 4);
  assert.equal(capture.take(null), null);assert.equal(capture.take(canvas), patch);
  const result = stop();assert.equal(capture.take, original);assert.equal(result.calls, 2);
  assert.equal(result.patches[0].cropPlaneBytes, 28);assert.equal(result.patches[0].extraUnderlayCopyBytes, 0);
  assert.equal(stop().calls, 2);
});

test('overlapping endpoints form one patch and stationary layer buffers count once', () => {
  const canvas = {width: 10, height: 1};
  const l = {left: 4, top: 0, width: 2, height: 1, dx: -2, dy: 0, z: 1, moving: true,
    mask: Uint8Array.of(1,0), color: new Uint8Array(6), under: new Uint8Array(6)};
  const patch = {x: 0, y: 0, width: 10, height: 1, owner: new Uint16Array(10),
    layers: [l, {...l, left: 6, dx: -3, z: 2}, {...l, left: 0, moving: false, z: 3}]};
  const capture = {take: () => patch}, stop = installMotionVolumeCensus(capture, 2);
  capture.take(canvas);
  const {patches: [row]} = stop();
  assert.equal(row.layers.length, 2);assert.deepEqual(row.inkSweep, [2,0,7,1]);
  assert.equal(row.cropBaseBytes, 20);assert.equal(row.planeBytes, 28);assert.equal(row.staticPlaneBytes, 14);
  assert.equal(row.ownerAndLayerBackingBytes, 34);
});
