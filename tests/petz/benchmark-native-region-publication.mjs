import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {allocateNativeAutomaticBytes, createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeShellStorage} from '../../web/petz/native-shell-construction.js';
import {createNativeWorldFramePublication} from '../../web/petz/native-world-frame-publication.js';

// node tests/petz/benchmark-native-region-publication.mjs
// Test experiment only. Bound the cost of the shell extent reads within a complete region publication.
// The candidate knows the fixture's private shell and heap. A shipping helper
// would also have to identify the projection and support replaced heap methods.
const moduleUrl = new URL('../../web/petz/native-region-add.js', import.meta.url);
const original = await readFile(moduleUrl, 'utf8');
function inject(source, marker, code) {
  assert.equal(source.split(marker).length, 2, marker);
  return source.replace(marker, code + marker);
}
async function regionModule({candidate = false, census = false} = {}) {
  let source = original.replace(/(from ')(\.\.[^']+)/g, (_, prefix, path) => prefix + new URL(path, moduleUrl).href);
  if (candidate) source = inject(source, 'return Math.imul((shell.field294', `
    if (shell === world.fixtureShell) {
      const d = dwords(shell);
      return Math.imul((d.getInt32(0x294, true) - d.getInt32(0x28c, true)) | 0,
                       (d.getInt32(0x290, true) - d.getInt32(0x288, true)) | 0);
    }
    `);
  if (census) {
    source = inject(source, 'const memory = nativeRuntimeMemoryFor(target);', 'world.census.adds++;');
    source = inject(source, 'const at = i * 16, e0', 'world.census.rows++;');
    source = inject(source, 'add(target, { field0:', 'world.census.recursive++;');
  }
  return (await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'))).createNativeRegionAdd;
}

function fixture(create, audit) {
  const allocations = [], events = [], census = {adds:0, rows:0, recursive:0, shellCalls:0};
  const memory = createNativeRuntimeMemory({allocateBytes(size) {
    const b = new Uint8Array(size);
    if (audit) allocations.push(b);
    return b;
  }});
  const world = {...memory.hostServices, census, global6443bc:0x3f800000, global668e20:7,
    getNativeFramePublicationStackBytes:allocateNativeAutomaticBytes, getNativeRegionAddStackBytes:allocateNativeAutomaticBytes,
    invokeNativeFramePublicationVirtual(){}, drawNativeFramePublicationActor(){},
    blitNativeFramePublicationSurface(_from, _to, rect) {
      if (audit) events.push([rect.field0, rect.field4, rect.field8, rect.fieldc]);
    }};
  if (audit) {
    const free = world.freeNativePetConstruction;
    world.freeNativePetConstruction = raw => {events.push(['free', allocations.indexOf(raw)]); return free(raw);};
  }
  const alloc = world.allocateNativePetConstruction;
  const shell = createNativeShellStorage(alloc(0x764));
  shell.field290 = 1024; shell.field294 = 768;
  world.fixtureShell = shell;
  world.getShell = () => {if (audit) census.shellCalls++; return shell;};
  world.addNativeFramePublicationRegion = create(world).add;
  const api = createNativeWorldFramePublication(world);
  function region(views, at, capacity) {
    for (const p of [0,12,44]) views.pointers.add(at + p);
    const r = views.record(at, 0x34);
    r.field0 = alloc(16 * capacity); r.fieldc = alloc(4 * capacity);
    r.field8 = r.field14 = capacity; r.field18 = 2000;
    return r;
  }
  const renderer = alloc(0xbc), views = createNativeHeapRecordViews(memory, renderer);
  for (const p of [0,4,8,12]) views.pointers.add(p);
  const state = views.record(0, 0xbc);
  state.fieldc = {field0:{}}; state.fieldb8 = 0x3f800000;
  for (const at of [0x14,0x48,0x7c]) region(views, at, 50);
  // A deterministic synthetic layout of 120 moving rain particles and eight
  // moving pets. Each presents its old and new screen rectangle in scene order.
  const actors = Array.from({length:128}, (_, i) => {
    const raw = alloc(0x1c8), views = createNativeHeapRecordViews(memory, raw);
    const s = views.record(0, 0x1c8), dirty = [region(views, 0x160, 1), region(views, 0x194, 1)];
    s.flag136 = s.flag137 = s.flag13c = 1;
    const x = i * 127 % 910, y = i * 79 % 640, pet = i % 16 === 0;
    return {raw, s, dirty, x, y, w:pet ? 86 : 3, h:pet ? 74 : 14};
  });
  const vector = {field4:actors.length, field0:alloc(actors.length * 4)};
  actors.forEach((a,i) => memory.writePointer(vector.field0, i * 4, a.raw));
  return {
    frame(index) {
      for (const {s, dirty, x, y, w, h} of actors) {
        for (const r of dirty) r.field4 = r.field10 = r.field1c = r.field20 = r.field24 = r.field28 = 0;
        const top = y + index % 7 * 5;
        s.field150 = x; s.field154 = top; s.field158 = x + w; s.field15c = top + h;
        s.field140 = x + 1; s.field144 = top + 5; s.field148 = x + 1 + w; s.field14c = top + 5 + h;
      }
      api.publish(renderer, vector);
    },
    snapshot() {
      const hash = createHash('sha256');
      for (const b of allocations) {hash.update(String(b.length) + ':'); hash.update(b);}
      return {heap:hash.digest('hex'), events, census, diagnostics:memory.diagnostics(), stack:memory.stackDiagnostics()};
    }
  };
}

const measured = [];
for (const candidate of [false,true]) {
  const checked = fixture(await regionModule({candidate, census:true}), true);
  for (let frame = 0; frame < 3; frame++) checked.frame(frame);
  const observation = checked.snapshot();
  if (candidate) assert.deepEqual(observation, measured[0].observation);
  measured.push({candidate, observation, lane:fixture(await regionModule({candidate}), false)});
}
console.log(JSON.stringify({frames:3, ...measured[0].observation.census, heap:measured[0].observation.heap}));
for (const {lane} of measured) for (let i=0;i<6;i++) lane.frame(i);
for (let round=0;round<8;round++) {
  const ms = {};
  for (const {candidate, lane} of round % 2 ? [...measured].reverse() : measured) {
    const start = performance.now();
    for (let i=0;i<6;i++) lane.frame(i);
    ms[candidate ? 'candidate' : 'baseline'] = performance.now() - start;
  }
  console.log(JSON.stringify({round, frames:6, ms}));
}
