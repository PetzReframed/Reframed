// Worker functions sent to the page are released when the page collects its
// stub, unless the worker sent the function again meanwhile; a page object
// release already worked this way in the other direction. The last case runs
// seeded call sequences that keep every stub alive against the former code
// (browser-remote-objects-reference.js) and requires identical results.
import test from 'node:test';
import assert from 'node:assert/strict';
import v8 from 'node:v8';
import vm from 'node:vm';
import * as NEW from '../../web/petz/browser-remote-objects.js';
import * as OLD from './browser-remote-objects-reference.js';

v8.setFlagsFromString('--expose-gc');
const gc = vm.runInNewContext('gc');
const collect = async () => { for (let i = 0; i < 6; i++) { gc(); await new Promise(resolve => setImmediate(resolve)); } };

function pair(M = NEW) {
  let worker, page, depth = 0; const posted = [];
  page = M.createBrowserRemotePageObjects({ nested: message => worker.invoke(message), isServing: () => depth > 0, post: message => posted.push(message), awaitEvent: () => true });
  worker = M.createBrowserRemoteWorkerObjects({ call: message => { depth++; try { return JSON.parse(JSON.stringify(page.handle(JSON.parse(JSON.stringify(message))))); } finally { depth--; } } });
  const target = { held: null, take(fn) { this.held = fn; }, drop() { this.held = null; }, peek(fn) { return typeof fn; }, fire(v) { return this.held(v); } };
  const remote = worker.proxy(page.register(target));
  // Deliver the page's posted releases to the worker, as the worker's message handler does.
  const deliver = () => { const releases = posted.splice(0).filter(m => m.r !== undefined); for (const m of releases) worker.invoke(m); return releases; };
  return { worker, page, target, remote, posted, deliver };
}
const idOf = (worker, fn) => worker.encode(fn).i;

test('a function the page no longer holds is released by the worker', async () => {
  const f = pair(); let calls = 0; const fn = v => { calls++; return v * 2; };
  f.remote.take(fn); assert.equal(f.remote.fire(4), 8);
  const id = f.target.held.__workerFunction; f.remote.drop(); await collect();
  const releases = f.deliver(); assert.deepEqual(releases, [{ w: id, r: 1 }]);
  assert.throws(() => f.worker.invoke({ w: id, t: { $: 'u' }, g: [] }), /Unknown worker function handle/, 'the worker no longer holds it');
  f.remote.take(fn); assert.equal(f.remote.fire(5), 10, 'sending it again holds it again under the same id');
  assert.equal(f.target.held.__workerFunction, id); assert.equal(calls, 2);
});

test('a released function becomes collectable in the worker', async () => {
  const f = pair(); let ref;
  (() => { const fn = () => 1; ref = new WeakRef(fn); f.remote.take(fn); })();
  f.remote.drop(); await collect(); assert.equal(f.deliver().length, 1); await collect();
  assert.equal(ref.deref(), undefined);
});

test('a page that still holds the stub sends no release', async () => {
  const f = pair(), fn = v => v + 1; f.remote.take(fn); await collect();
  assert.equal(f.deliver().length, 0); assert.equal(f.remote.fire(1), 2);
});

test('a late release keeps a function the worker sent again before the release arrived', async () => {
  const f = pair(), fn = v => v - 1; f.remote.take(fn); const id = f.target.held.__workerFunction;
  f.remote.drop(); await collect(); assert.deepEqual(f.posted, [{ w: id, r: 1 }], 'release in flight');
  f.remote.take(fn); assert.equal(f.remote.fire(10), 9, 'the new copy built a fresh stub');
  f.deliver(); assert.equal(f.remote.fire(11), 10, 'the in-flight copy keeps the function');
  f.remote.drop(); await collect(); assert.deepEqual(f.deliver(), [{ w: id, r: 1 }]);
  assert.throws(() => f.worker.invoke({ w: id, t: { $: 'u' }, g: [] }), /Unknown worker function handle/, 'the last release frees it');
});

test('every copy the page received is counted in its release', async () => {
  const f = pair(), fn = () => 0; for (let i = 0; i < 3; i++) f.remote.peek(fn);
  const id = idOf(f.worker, fn); f.remote.peek(fn); await collect();
  // peek(fn) four times through the proxy and one encode here: five copies sent, four received.
  assert.deepEqual(f.deliver(), [{ w: id, r: 4 }]);
  assert.doesNotThrow(() => f.worker.invoke({ w: id, t: { $: 'u' }, g: [] }), 'the unreceived copy keeps it');
  f.worker.invoke({ w: id, r: 1 }); assert.throws(() => f.worker.invoke({ w: id, t: { $: 'u' }, g: [] }), /Unknown worker function handle/);
});

test('a copy decoded after collection but before the callback joins the next release', async () => {
  const f = pair(), fn = () => 7; f.remote.peek(fn); const id = idOf(f.worker, fn);
  // A new job: the first stub is no longer kept alive by its creating job.
  await new Promise(resolve => setImmediate(resolve));
  gc(); let again = f.page.decode({ $: 'w', i: id });
  await collect(); assert.equal(f.deliver().length, 0, 'the old stub is gone but a new one is live');
  again(); assert.equal(f.posted.at(-1).w, id, 'the live stub posts its call');
  // Two copies sent (peek, encode) and two received (peek, decode).
  again = null; await collect(); assert.deepEqual(f.deliver(), [{ w: id, r: 2 }]);
  assert.throws(() => f.worker.invoke({ w: id, t: { $: 'u' }, g: [] }), /Unknown worker function handle/);
});

test('without stubs being collected, seeded call sequences match the former code', () => {
  for (let seed = 1; seed <= 150; seed++) {
    const run = M => {
      let s = seed; const random = () => (s = (Math.imul(s, 1103515245) + 12345) >>> 0) / 4294967296;
      const f = pair(M), fns = Array.from({ length: 4 }, (_, i) => v => `${i}:${v}`), stubs = [], out = [];
      for (let step = 0; step < 40; step++) {
        const r = random(), fn = fns[Math.floor(random() * fns.length)];
        try {
          if (r < 0.3) { f.remote.take(fn); stubs.push(f.target.held); out.push(['take', f.target.held.__workerFunction]); }
          else if (r < 0.5) out.push(['fire', f.target.held ? f.remote.fire(step) : null]);
          else if (r < 0.65) out.push(['peek', f.remote.peek(fn)]);
          else if (r < 0.8) { const stub = f.page.decode(f.worker.encode(fn)); stubs.push(stub); out.push(['stub', stub(step), stubs.indexOf(stub)]); }
          else if (r < 0.9) { const stub = stubs[Math.floor(random() * stubs.length)]; out.push(['posted', stub ? (stub('p'), f.posted.length) : null]); }
          else out.push(['invoke', f.worker.invoke({ w: 1 + Math.floor(random() * 6), t: { $: 'u' }, g: [step] })]);
        } catch (error) { out.push(['error', error.message]); }
      }
      out.push(['messages', JSON.stringify(f.posted)]);
      return out;
    };
    assert.deepEqual(run(NEW), run(OLD), `seed ${seed}`);
  }
});
