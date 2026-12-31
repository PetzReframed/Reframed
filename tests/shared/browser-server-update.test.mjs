import test from 'node:test';
import assert from 'node:assert/strict';
import {watchServerUpdate, showFloatingUpdateNotice} from '../../web/shared/browser-server-update.js';

function fakeEnv({protocol = 'https:', desktop = false, hidden = false, onLine = true} = {}) {
 const timers = new Map();
 let nextId = 1, clock = 1_000_000;
 const docListeners = new Map(), winListeners = new Map();
 const listen = map => (type, fn) => {
  if (!map.has(type)) map.set(type, new Set());
  map.get(type).add(fn);
 };
 const unlisten = map => (type, fn) => map.get(type)?.delete(fn);
 const emit = (map, type, event = {}) => {
  for (const fn of [...(map.get(type) ?? [])]) fn(event);
 };
 const doc = {
  hidden,
  addEventListener: listen(docListeners),
  removeEventListener: unlisten(docListeners),
 };
 const view = {
  __REFRAMED_DESKTOP__: desktop,
  location: {protocol},
  document: doc,
  navigator: {onLine},
  addEventListener: listen(winListeners),
  removeEventListener: unlisten(winListeners),
  setTimeout(fn, delay) {
   const id = nextId++;
   timers.set(id, {fn, delay});
   return id;
  },
  clearTimeout(id) {
   timers.delete(id);
  },
 };
 return {
  doc,
  view,
  timers,
  now: () => clock,
  advance(ms) { clock += ms; },
  emitDoc: (type, event) => emit(docListeners, type, event),
  emitWin: (type, event) => emit(winListeners, type, event),
  async runNextTimer() {
   const [id, entry] = timers.entries().next().value ?? [];
   assert.ok(entry, 'expected a scheduled timer');
   timers.delete(id);
   entry.fn();
   await Promise.resolve();
   await Promise.resolve();
  },
 };
}

test('watchServerUpdate notifies once when only the current game version changes', async () => {
 const env = fakeEnv();
 const responses = [
  {ok: true, json: async () => ({petz: 'aaaa', oddballz: '1111', babyz: 'xxxx'})},
  // Another game updates: Petz must stay silent.
  {ok: true, json: async () => ({petz: 'aaaa', oddballz: '2222', babyz: 'yyyy'})},
  // Transient server restart failure: ignored silently.
  {ok: false, status: 503, json: async () => ({})},
  // Petz itself updates: notify once and stop polling.
  {ok: true, json: async () => ({petz: 'bbbb', oddballz: '2222', babyz: 'yyyy'})},
 ];
 const updates = [];
 let reachable = 0, calls = 0;
 const watcher = watchServerUpdate({
  view: env.view,
  game: 'petz',
  intervalMs: 1000,
  jitterMs: 0,
  timeoutMs: 0,
  now: env.now,
  fetch: async (url, init) => {
   calls++;
   assert.equal(url, '/api/version');
   assert.equal(init.cache, 'no-store');
   return responses.shift();
  },
  onReachable: () => { reachable++; },
  onUpdate: event => updates.push(event),
 });
 await watcher.check();
 assert.equal(calls, 1);
 assert.equal(reachable, 1);
 assert.deepEqual(updates, []);

 // Other games changing do not notify Petz.
 await env.runNextTimer();
 assert.equal(calls, 2);
 assert.equal(reachable, 2);
 assert.deepEqual(updates, []);

 // Server 503 during restart is ignored and polling continues.
 await env.runNextTimer();
 assert.equal(calls, 3);
 assert.equal(reachable, 2);
 assert.deepEqual(updates, []);

 // Target game changes: notifies once and stops future timers.
 await env.runNextTimer();
 assert.equal(calls, 4);
 assert.equal(reachable, 3);
 assert.deepEqual(updates, [{game: 'petz', from: 'aaaa', to: 'bbbb'}]);
 assert.equal(env.timers.size, 0);
 assert.equal(await watcher.check(), false);
 assert.equal(calls, 4);
});

test('watchServerUpdate skips desktop builds and file:// pages', async () => {
 for (const options of [{desktop: true, protocol: 'https:'}, {desktop: false, protocol: 'file:'}]) {
  const env = fakeEnv(options);
  let calls = 0;
  const watcher = watchServerUpdate({
   view: env.view,
   game: 'babyz',
   fetch: async () => { calls++; return {ok: true, json: async () => ({babyz: '1'})}; },
  });
  await watcher.check();
  assert.equal(calls, 0);
  assert.equal(env.timers.size, 0);
 }
});

test('watchServerUpdate checks on visibility return after gap and on online recovery', async () => {
 const env = fakeEnv();
 let version = 'v1', fail = false, calls = 0;
 const updates = [];
 const watcher = watchServerUpdate({
  view: env.view,
  game: 'oddballz',
  intervalMs: 300_000,
  jitterMs: 0,
  minFocusGapMs: 60_000,
  timeoutMs: 0,
  now: env.now,
  fetch: async () => {
   calls++;
   if (fail) throw new TypeError('offline');
   return {ok: true, json: async () => ({oddballz: version})};
  },
  onUpdate: event => updates.push(event),
 });
 await watcher.check();
 assert.equal(calls, 1);

 // Returning before minFocusGapMs does not immediately re-fetch.
 env.advance(10_000);
 env.emitDoc('visibilitychange');
 await Promise.resolve();
 assert.equal(calls, 1);

 // Returning after minFocusGapMs checks again.
 env.advance(60_000);
 fail = true;
 env.emitDoc('visibilitychange');
 await Promise.resolve();
 await Promise.resolve();
 assert.equal(calls, 2);
 assert.deepEqual(updates, []);

 // Coming back online checks immediately even before minFocusGapMs.
 fail = false;
 version = 'v2';
 env.emitWin('online');
 await Promise.resolve();
 await Promise.resolve();
 assert.equal(calls, 3);
 assert.deepEqual(updates, [{game: 'oddballz', from: 'v1', to: 'v2'}]);
 watcher.stop();
});

test('showFloatingUpdateNotice creates one CSP-safe toast and hides it after duration', () => {
 const timers = new Map();
 let nextId = 1;
 const elements = [];
 const view = {
  setTimeout(fn, delay) { const id = nextId++; timers.set(id, {fn, delay}); return id; },
  clearTimeout(id) { timers.delete(id); },
 };
 const body = {
  children: [],
  append(node) { this.children.push(node); },
 };
 const doc = {
  defaultView: view,
  body,
  querySelector(selector) {
   if (selector === '[data-server-update-notice="true"]') return elements.find(e => e.dataset.serverUpdateNotice === 'true') ?? null;
   return null;
  },
  createElement(tag) {
   const node = {tag, style: {}, dataset: {}, attributes: {}, hidden: false, setAttribute(k, v) { this.attributes[k] = v; }};
   elements.push(node);
   return node;
  },
 };

 showFloatingUpdateNotice(doc, 'Update ready.', {duration: 15000});
 assert.equal(body.children.length, 1);
 const toast = body.children[0];
 assert.equal(toast.textContent, 'Update ready.');
 assert.equal(toast.hidden, false);
 assert.equal(toast.attributes.role, 'status');
 assert.equal(toast.attributes['aria-live'], 'polite');
 assert.equal(toast.style.pointerEvents, 'none');
 assert.equal(timers.size, 1);

 // Showing again reuses the same node and resets its timer.
 showFloatingUpdateNotice(doc, 'Update still ready.', {duration: 5000});
 assert.equal(body.children.length, 1);
 assert.equal(toast.textContent, 'Update still ready.');
 assert.equal(timers.size, 1);
 const [id, entry] = timers.entries().next().value;
 assert.equal(entry.delay, 5000);
 timers.delete(id);
 entry.fn();
 assert.equal(toast.hidden, true);
});
