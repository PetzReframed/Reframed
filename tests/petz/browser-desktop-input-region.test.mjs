import assert from 'node:assert/strict';
import test from 'node:test';
import {desktopInputRects, startDesktopInputRegion} from '../../web/petz/browser-desktop-input-region.js';

test('Desktop background clicks pass through while the Case, actors and open controls accept input', () => {
  const width = 8, height = 4;
  const pixels = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < pixels.length; i += 4) pixels.set([1, 254, 3, 255], i);
  for (const x of [1, 2, 5]) for (const y of [2, 3]) pixels.set([128, 64, 32, 255], (y * width + x) * 4);
  pixels.set([220, 22, 52, 0], 16);
  const regions = desktopInputRects(pixels, width, height, 80, 40, [
    {left: -5, top: -4, right: 31, bottom: 5}, {left: 100, top: 0, right: 120, bottom: 8},
  ]);
  assert.deepEqual(regions, [[0, 0, 40, 10], [10, 20, 20, 20], [50, 20, 10, 20]]);
});

test('a fragmented scene stays within the native region limit and retains every occupied cell', () => {
  const width = 160, height = 120;
  const pixels = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++)
    if ((x + y) % 2) pixels[(y * width + x) * 4 + 3] = 255;
  const regions = desktopInputRects(pixels, width, height, width, height, []);
  assert.ok(regions.length <= 512);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++)
    if ((x + y) % 2) assert.ok(regions.some(([l,t,w,h]) => l <= x && x < l+w && t <= y && y < t+h));
});

test('Linux sends only changed regions, waits for a reply and cancels on scene exit', async () => {
  const calls = [];
  const data = new Uint8ClampedArray(160 * 120 * 4);
  const context = {clearRect() {}, drawImage() {}, getImageData: () => ({data})};
  const stage = {width: 100, height: 100, getBoundingClientRect: () => ({left: 0, top: 0, width: 100, height: 100})};
  const doc = {createElement: () => ({getContext: () => context}), querySelectorAll: () => []};
  const workspace = {ownerDocument: doc, querySelector: () => stage};
  let timer, reply;
  const view = {innerWidth: 100, innerHeight: 100,
    setTimeout(fn) { timer = fn; return 1; }, clearTimeout() { timer = null; },
    fetch(path, options) { calls.push({path, options}); return new Promise(resolve => { reply = resolve; }); }};
  function runTimer() { const run = timer; timer = null; return run(); }
  const stop = startDesktopInputRegion(workspace, view);
  const first = runTimer();
  assert.equal(timer, null);
  assert.equal(calls[0].path, '/__desktop/background/input');
  assert.deepEqual(JSON.parse(calls[0].options.body), {width: 100, height: 100, rects: []});
  reply({ok: true});
  await first;
  await runTimer();
  assert.equal(calls.length, 1);
  data[3] = 255;
  const second = runTimer();
  assert.equal(calls.length, 2);
  stop();
  assert.equal(calls[1].options.signal.aborted, true);
  reply({ok: true});
  await second;
  assert.equal(timer, null);
});

test('Windows refreshes its visual region faster and includes scaled movement headroom', async () => {
  const pixels = new Uint8ClampedArray(320 * 240 * 4);
  pixels[(120 * 320 + 160) * 4 + 3] = 255;
  const sample = {getContext: () => ({clearRect() {}, drawImage() {}, getImageData: () => ({data: pixels})})};
  const gear={dataset:{petzMenuToggle:'true'},getClientRects:()=>[{}],
    getBoundingClientRect:()=>({left:2,top:455,right:22,bottom:478})};
  const doc = {querySelectorAll: () => [gear], createElement: () => sample};
  const stage = {width: 320, height: 240, getBoundingClientRect: () => ({left: 0, top: 0, width: 640, height: 480})};
  const workspace = {ownerDocument: doc, querySelector: () => stage};
  let timer, delay, payload;
  const view = {__REFRAMED_WIN32_WINDOW_REGION__: true, innerWidth: 640, innerHeight: 480,
    getComputedStyle:()=>({visibility:'visible'}),
    setTimeout(fn, ms) { timer = fn; delay = ms; return 1; }, clearTimeout() {},
    async fetch(_, request) { payload = JSON.parse(request.body); return {ok: true}; }};
  const stop = startDesktopInputRegion(workspace, view);
  await timer();
  assert.deepEqual([sample.width, sample.height, delay], [320, 240, 24]);
  assert.deepEqual(payload.rects, [[304, 224, 34, 34],[2,455,20,23]]);
  stop();
});
