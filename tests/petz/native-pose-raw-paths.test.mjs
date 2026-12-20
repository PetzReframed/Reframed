// Differential gate for the validated raw-byte paths of pose geometry: initial
// frame sizing, frame bounds, frame pose (added and head loops) and raw frame
// composition (base copy, difference and size-change output loops). Each case
// runs twice on identical seeded heap fixtures: once on canonical storage (the
// raw paths) and once with one decorating accessor replaced by an equivalent
// wrapper, which fails validation and runs the checked code. Bytes of every
// allocation, the pose state and any error message must match.
import test from "node:test";
import assert from "node:assert/strict";
import {existsSync,readFileSync} from 'node:fs';
import {decodeRawFrameDirectory} from '../../web/petz/raw-frame-directory.js';
import { createNativeRuntimeMemory } from "../../web/shared/native-runtime-memory.js";
import { prepareNativeBallzStorage, nativeBallzFrameStorage, nativeBallzCartesianStorage,
  nativeBallzAccessorsIntact } from "../../web/petz/native-ballz-storage.js";
import { nativeCartesianRecordData } from "../../web/petz/native-cartesian-buffers.js";
import { createNativeLnzStorage } from "../../web/petz/native-lnz-storage.js";
import { createNativeCartesianPoseState } from "../../web/petz/native-cartesian-pose-cache.js";
import { createCachedRawFrameStorage, createNativeRawFrameStorage, nativeRawFrameStorageData } from "../../web/petz/native-raw-frame-storage.js";
import { createNativeDynamicBallSizes } from "../../web/petz/native-dynamic-ball-sizes.js";
import { createNativeInitialFrameSizing } from "../../web/petz/native-initial-frame-sizing.js";
import { createNativeFrameBounds } from "../../web/petz/native-frame-bounds.js";
import { createNativeFramePose } from "../../web/petz/native-frame-pose.js";
import {updateNativeLnzBallGroups} from '../../web/petz/native-lnz-ball-groups.js';
import { createNativeRawFrameComposition } from "../../web/petz/native-raw-frame-composition.js";

function random(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const int = (next, low, high) => low + Math.floor(next() * (high - low + 1));

// A Ballz receiver, BallFrameEx, Cartesian records, LnZ parameters, a pose
// state and raw frames, all filled from one seed. options adjust the shape.
function fixture(seed, options = {}) {
  const next = random(seed), allocations = [];
  const memory = createNativeRuntimeMemory({ allocateBytes(size) {
    const raw = new Uint8Array(size===options.sharedCartesianBytes?new SharedArrayBuffer(size):size);
    for (let i = 0; i < size; i++) raw[i] = int(next, 0, 255);
    allocations.push(raw); return raw;
  } });
  const allocate = memory.hostServices.allocateNativePetConstruction;
  const base = options.base ?? int(next, 4, 20), added = options.added ?? int(next, 0, 6);
  const capacity = options.capacity ?? base + added + int(next, 0, 3);
  const node = prepareNativeBallzStorage(memory, allocate(0xb220));
  const frame = nativeBallzFrameStorage(allocate(0x550));
  const cartesian = nativeBallzCartesianStorage(allocate(capacity * 10));
  const lnz = createNativeLnzStorage(memory, allocate(0x1e274));
  node.field150 = base; node.field10c0 = added; node.field184 = lnz; frame.field544 = cartesian;
  for (let i = 0; i < 16; i++) node.field9cc[i] = options.activity?.[i] ?? int(next, -1, 2);
  for (let i = 0; i < 64; i++) { node.field188[i] = int(next, 0, 80); node.field9218[i] = int(next, -10, 10); }
  for (let i = 0; i < 16; i++) for (let axis = 0; axis < 3; axis++) node.field7b38[i][axis] = next() < 0.5 ? 0 : int(next, -40, 40);
  for (let i = 0; i < 64; i++) lnz.field74[i] = options.areas?.[i] ?? int(next, 0, 20);
  for (let i = 0; i < 64; i++) lnz.field35cc[i] = next() < 0.8 ? 0 : 1;
  for (let i = 0; i < 16; i++) lnz.field15110[i * 14] = options.parent ?? int(next, 0, base - 1);
  lnz.field87c = options.pivot ?? int(next, 0, base - 1); lnz.field323c = int(next, 0, 1); lnz.field1b268 = 0;
  const data = new DataView(cartesian.bytes.buffer, cartesian.bytes.byteOffset, cartesian.bytes.byteLength);
  for (let ball = 0; ball < capacity; ball++) for (let axis = 0; axis < 3; axis++) data.setInt16(ball * 10 + axis * 2, int(next, -900, 900), true);
  const words = new Uint32Array(77);
  for (let i = 0; i < 77; i++) words[i] = int(next, -60, 60) >>> 0;
  const state = createNativeCartesianPoseState(words);
  state.field14 = int(next, 200, 300); state.field3c = int(next, 200, 300); state.field50 = 1;
  if (options.auxiliary === false) for (const name of ["fielda4", "fielda8", "fieldac", "fieldb0"]) state[name] = 0;
  for (const [name, value] of Object.entries(options.state ?? {})) state[name] = value;
  const frames = [0, 1, 2].map(() => {
    const balls = Math.max(1, base), raw = createNativeRawFrameStorage(allocate(14 + balls * 10 + 2 + 16), balls);
    raw.sizeChangeCount = int(next, 0, 3);
    for (let i = 0; i < raw.sizeChangeCount; i++) raw.sizeChanges[i] = { ball: int(next, 0, balls - 1), delta: int(next, -4, 4) };
    return raw;
  });
  const scratch = allocate(14 + base * 10 + 2 + 4 * 64);
  node.field7b34 = scratch;
  if (options.gate) { lnz.field89e = 1; lnz.field880 = 0; lnz.field884 = 1; lnz.field888 = 2; } else lnz.field89e = 0;
  return { memory, allocations, node, frame, cartesian, lnz, state, frames, scratch, count: options.count ?? base + added };
}
// Replace one decorating accessor with an equivalent wrapper: the raw paths
// must decline it and the checked code must run.
function checked(f, target = f.node, name = "field150") {
  const prior = Object.getOwnPropertyDescriptor(target, name);
  Object.defineProperty(target, name, { configurable: true, enumerable: true,
    get() { return prior.get.call(this); }, set(value) { prior.set.call(this, value); } });
}
function snapshot(f) {
  return { bytes: f.allocations.map(raw => Buffer.from(raw).toString("hex")), state: [...f.state.words] };
}
function outcome(f, run) {
  try { run(f); return { error: null, ...snapshot(f) }; }
  catch (error) { return { error: error.message, ...snapshot(f) }; }
}
function compare(seed, options, run, mutate = () => {}) {
  const fast = fixture(seed, options), slow = fixture(seed, options);
  mutate(fast); mutate(slow); checked(slow);
  // Count lifetime-checked byte reads to show which path ran.
  const counts = [fast, slow].map(f => { let n = 0; const bytes = f.memory.bytes; f.memory.bytes = (...a) => { n++; return bytes.apply(f.memory, a); }; return () => n; });
  const a = outcome(fast, run), b = outcome(slow, run);
  assert.deepEqual(a, b, `seed ${seed}`);
  return { error: a.error, fastReads: counts[0](), checkedReads: counts[1]() };
}
const world = f => ({ getRawFrameNode: () => f.node });
const sizing = f => createNativeInitialFrameSizing({}, world(f)).apply("node", f.state, f.frame, f.count);
const bounds = f => createNativeFrameBounds({}, world(f)).apply("node", f.state, f.frame, f.count);

test('native Pig walk bounds validate complete Cartesian capacity without a second ball traversal',async t=>{
  const asset=path=>new URL('../../resources/petz/'+path,import.meta.url);
  const header=asset('species/dogz/animations/DOG.bhd'),breed=asset('breeds/pigz/Pig/lnz/PG.lnz');
  if(![header,breed].every(existsSync)){t.skip('requires the original Dog animation and Pig definition');return;}
  const directory=decodeRawFrameDirectory(readFileSync(header)),group=directory.groupEnds.findIndex(end=>end>3397);
  assert.ok(group>=0&&directory.groupEnds[group]>3405);assert.equal(directory.ballCount,67);
  const frameFile=asset(`species/dogz/animations/DOG${group}.bdt`);
  if(!existsSync(frameFile)){t.skip('requires original Dog walking frame data');return;}
  const data=readFileSync(frameFile),lnz=readFileSync(breed,'latin1');
  const section=name=>lnz.split('['+name+']')[1].split(/\r?\n\[/)[0].split(/\r?\n/).filter(line=>/^\s*-?\d/.test(line));
  const omissions=section('Omissions').map(line=>parseInt(line,10));
  const balls=section('Ballz Info');
  const module=new URL('../../web/petz/native-frame-bounds.js',import.meta.url);
  const source=readFileSync(module,'utf8').replace(/from "(\.\/[^"\n]+)"/g,(_,name)=>`from "${new URL(name,module)}"`)
    .replace('ball < count; ball++) {','ball < count; ball++) { visits.validation++;')
    .replace('ball < capturedCount; ball++) {','ball < capturedCount; ball++) { visits.bounds++;');
  const observed=await import('data:text/javascript;base64,'+Buffer.from('export const visits={validation:0,bounds:0};\n'+source).toString('base64'));
  const fast=fixture(17,{base:67,added:0,capacity:67}),slow=fixture(17,{base:67,added:0,capacity:67});
  checked(slow);
  for(const f of [fast,slow]){
    f.lnz.field35cc.fill(0);for(const i of omissions)if(i<67)f.lnz.field35cc[i]=1;
    for(let i=0;i<67;i++)f.frame.field144[i]=Math.trunc((directory.sizes[i]+Number(balls[i].trim().split(/[\s,]+/)[5]))/2);
  }
  const api=observed.createNativeFrameBounds({},world(fast));
  for(const offset of directory.frameOffsets.slice(3397,3406)){
    const records=data.subarray(offset+14,offset+14+670);assert.equal(records.length,670);
    fast.cartesian.bytes.set(records);slow.cartesian.bytes.set(records);
    api.apply('node',fast.state,fast.frame,67);bounds(slow);
    assert.deepEqual(fast.state.words,slow.state.words);assert.deepEqual([...fast.frame],[...slow.frame]);
  }
  assert.deepEqual(observed.visits,{validation:0,bounds:9*67});
});
const pose = f => createNativeFramePose({}, world(f)).apply("node", f.state, f.frame, f.frames[0], f.count);
function projectionFrame(rows, checkedTable = false, capacity = 90) {
  const base = 67, added = capacity - base, f = fixture(91, {base, added, capacity});
  const rules = f.lnz.field1b270;
  rules.set(rows.flat());
  f.lnz.field1b268 = 1; f.lnz.field1b26c = rows.length;
  for (let i = 0; i < added; i++) {
    f.node.field9cc[i] = 1; f.lnz.field15110[i * 14] = i;
    f.node.field7b38[i].set([i - 8, 7, -4]);
  }
  f.lnz.field74.fill(0); f.state.field54 = f.state.field58 = f.state.field5c = 0;
  if (checkedTable) Object.defineProperty(f.lnz, 'field1b270', {get: () => rules});
  return f;
}
function applyProjectionFrame(f) {
  createNativeFramePose({}, world(f)).apply('node', f.state, f.frame, f.frames[0], f.count, f.state.words);
}
test('native projection chains preserve signed rounding, skipped base pairs and the written prefix on invalid indices', () => {
  const rules = [[-1, 4, 50], [3, 67, -173], [67, 68, 0x7fffffff], [68, 68, -100], [68, 7, 400]];
  const prefix = projectionFrame(rules);
  applyProjectionFrame(prefix);
  for (const rows of [rules, [...rules, [67, 200, 55]], [...rules, [-1, 70, 20]]]) {
    const fast = projectionFrame(rows), reference = projectionFrame(rows, true);
    const a = outcome(fast, applyProjectionFrame), b = outcome(reference, applyProjectionFrame);
    assert.deepEqual(a, b);
    assert.equal(a.error !== null, rows.length > rules.length);
    assert.deepEqual(fast.cartesian.bytes.slice(), prefix.cartesian.bytes.slice());
  }
});
test('native projection chains retain live rule changes when the table aliases the Cartesian destination', () => {
  const rows = [[70, 1, 0], [0, 67, 100]], frames = [projectionFrame(rows), projectionFrame(rows)];
  for (const [i, f] of frames.entries()) {
    // Projecting ball 1 writes offsets 10..15, including the next anchor at 12.
    const bytes = f.cartesian.bytes, rules = new Int32Array(bytes.buffer, bytes.byteOffset, 6);
    rules.set(rows.flat());
    f.node.field10c0 = 0;
    f.cartesian.points[70][1] = 127;
    f.cartesian.points[70][2] = 0;
    Object.defineProperty(f.lnz, 'field1b270', i ? {get: () => rules} : {value: rules});
  }
  const fast = outcome(frames[0], applyProjectionFrame), reference = outcome(frames[1], applyProjectionFrame);
  assert.deepEqual(fast, reference);
  assert.equal(frames[0].lnz.field1b270[3], 127);
  assert.match(fast.error, /points\[127\]/);
});

function breedProjectionRows(name, file) {
  const asset = new URL('../../resources/petz/breeds/' + name + '/lnz/' + file + '.lnz', import.meta.url);
  if (!existsSync(asset)) return null;
  const section = readFileSync(asset, 'latin1').match(/^\s*\[Project Ball\][^\n]*\n([^[]*)/im)[1];
  return section.split(/\r?\n/).map(line => line.split(';')[0].trim()).filter(Boolean)
    .map(line => line.split(/[\s,]+/).map(Number));
}
const projectionBreeds = [['pigz/Pig', 'PG', 36, 6], ['catz/Tabby', 'TA', 39, 34]];
test('Pig and Tabby projection rules use the private Cartesian records and match checked geometry', t => {
  for (const [name, file, count, expectedApplied] of projectionBreeds) {
    const rows = breedProjectionRows(name, file);
    if (!rows) { t.skip('requires the tracked Pig and Tabby projection definitions'); return; }
    assert.equal(rows.length, count);
    const applied = rows.filter(([a,b]) => a >= 67 || b >= 67).length;
    assert.equal(applied, expectedApplied);
    const capacity = 1 + Math.max(...rows.map(([a,b]) => Math.max(a,b)));
    const frames = [projectionFrame(rows, false, capacity), projectionFrame(rows, true, capacity)];
    const reads = frames.map(f => {
      const buffer = f.cartesian.bytes.buffer, read = DataView.prototype.getInt16;
      let count = 0;
      try {
        DataView.prototype.getInt16 = function(...args) { if (this.buffer === buffer) count++; return read.apply(this,args); };
        applyProjectionFrame(f);
      } finally { DataView.prototype.getInt16 = read; }
      return count;
    });
    assert.deepEqual(snapshot(frames[0]), snapshot(frames[1]));
    assert.equal(reads[1] - reads[0], 3 * applied, 'one redundant coordinate read per written axis');
  }
});
test('benchmark Pig and Tabby pose projections against a Git revision', {skip: !process.env.PETZ_PROJECTION_BASELINE}, async () => {
  const {execFileSync} = await import('node:child_process');
  const {fileURLToPath} = await import('node:url');
  const root = new URL('../../', import.meta.url), path = 'web/petz/native-frame-pose.js';
  const revision = process.env.PETZ_PROJECTION_BASELINE;
  const prior = execFileSync('git', ['show', revision + ':' + path], {cwd: fileURLToPath(root), encoding: 'utf8'});
  const source = prior.replace(/from (['"])(\.[^'"]+)\1/g, (_, quote, relative) =>
    'from ' + quote + new URL(relative, new URL(path, root)).href + quote);
  const baseline = (await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'))).createNativeFramePose;
  for (const [name, file, ruleCount, applied] of projectionBreeds) {
    const rows = breedProjectionRows(name, file);
    assert.ok(rows, 'requires the tracked ' + name + ' definition');
    const capacity = 1 + Math.max(...rows.map(([a,b]) => Math.max(a,b)));
    const frames = [projectionFrame(rows, false, capacity), projectionFrame(rows, false, capacity)];
    const apis = [baseline, createNativeFramePose].map((create, i) => create({}, world(frames[i])));
    const times = [[], []];
    for (let round = 0; round < 11; round++) {
      for (const i of round % 2 ? [1,0] : [0,1]) {
        const f = frames[i], start = performance.now();
        for (let n = 0; n < 100; n++) apis[i].apply('node', f.state, f.frame, f.frames[0], f.count, f.state.words);
        if (round >= 4) times[i].push(performance.now() - start);
      }
      assert.deepEqual(snapshot(frames[0]), snapshot(frames[1]));
    }
    const median = samples => samples.slice().sort((a,b) => a-b)[3];
    console.log(JSON.stringify({breed: name, revision, ruleCount, applied, posesPerBatch: 100,
      baselineMs: median(times[0]), workingMs: median(times[1]), samplesMs: times}));
  }
});
test('shared Cartesian head rotations keep live neck reads and neutral writes',()=>{
 const f=fixture(17,{base:4,added:0,capacity:4,sharedCartesianBytes:40,pivot:1,areas:[8,0,8,0]});
 const buffer=f.cartesian.bytes.buffer;assert.ok(buffer instanceof SharedArrayBuffer);
 const read=DataView.prototype.getInt16,write=DataView.prototype.setInt16;
 for(const yaw of [0,32]){
  f.state.field54=yaw;f.state.field58=0;f.state.field5c=0;
  const reads=[],writes=[];
  try{
   DataView.prototype.getInt16=function(at,...rest){if(this.buffer===buffer)reads.push(at);return read.call(this,at,...rest);};
   DataView.prototype.setInt16=function(at,...rest){if(this.buffer===buffer)writes.push(at);return write.call(this,at,...rest);};
   createNativeFramePose({},world(f)).apply('node',f.state,f.frame,f.frames[0],4,f.state.words);
  }finally{DataView.prototype.getInt16=read;DataView.prototype.setInt16=write;}
  assert.deepEqual(reads,[10,12,14,0,2,4,10,12,14,20,22,24]);
  assert.deepEqual(writes,[0,2,4,20,22,24]);
 }
});
test('Pig walking head rotations skip neutral Cartesian writes and read the private neck pivot once per turned pose',t=>{
 const asset=path=>new URL('../../resources/petz/'+path,import.meta.url);
 const master=asset('species/dogz/lnz/DOGMASTER.lnz'),header=asset('species/dogz/animations/DOG.bhd');
 if(![master,header].every(existsSync)){t.skip('requires the original Dog anatomy and walking clip used by Pig');return;}
 const directory=decodeRawFrameDirectory(readFileSync(header)),group=directory.groupEnds.findIndex(end=>end>3397);
 const frames=asset('species/dogz/animations/DOG'+group+'.bdt');
 if(!existsSync(frames)){t.skip('requires the original Dog walking clip used by Pig');return;}
 const pivot=Number(readFileSync(master,'latin1').match(/^\s*(\d+)\s+neck\b/im)[1]);
 const count=directory.ballCount;assert.equal(count,67);assert.equal(pivot,54);
 const anatomy={field18:2,field8:count,fieldc:0,field74:new Int32Array(count),field10014:new Int32Array(48)};
 updateNativeLnzBallGroups(anatomy);assert.ok(anatomy.field70>20);
 const fast=fixture(5,{base:count,added:0,pivot}),slow=fixture(5,{base:count,added:0,pivot});checked(slow);
 const data=readFileSync(frames);
 for(const [step,angle] of [0,16].entries()){
  const start=directory.frameOffsets[3397+step]+14,records=data.subarray(start,start+count*10);
  for(const f of [fast,slow]){
   f.lnz.field74.set(anatomy.field74);f.cartesian.bytes.set(records);
   f.state.field54=angle;f.state.field58=-angle;f.state.field5c=angle;
  }
  const run=f=>createNativeFramePose({},world(f)).apply('node',f.state,f.frame,f.frames[0],count,f.state.words);
  run(slow);
  const buffer=fast.cartesian.bytes.buffer,read=DataView.prototype.getInt16,write=DataView.prototype.setInt16;
  let reads=0,writes=0;
  try{
   DataView.prototype.getInt16=function(...args){if(this.buffer===buffer)reads++;return read.apply(this,args);};
   DataView.prototype.setInt16=function(...args){if(this.buffer===buffer)writes++;return write.apply(this,args);};
   run(fast);
  }finally{DataView.prototype.getInt16=read;DataView.prototype.setInt16=write;}
  assert.deepEqual(fast.cartesian.bytes,slow.cartesian.bytes);
  if(angle)assert.notDeepEqual(Buffer.from(fast.cartesian.bytes.subarray(0,count*10)),records);
  assert.deepEqual([reads,writes],angle?[3+anatomy.field70*3,anatomy.field70*3]:[0,0]);
 }
});
// Blend frames 1 and 2 at the given weight; alignment supplies the angle.
function blend(weight, angle) {
  return f => {
    const acquire = { 1: f.frames[1], 2: f.frames[2] };
    const host = { getRawFrameNode: () => f.node, acquireRawFrame: (_a, _k, index) => acquire[index], releaseRawFrame() {},
      getRawFrameAlignment: () => angle };
    const state = { field0: 1, field8c: 2, field90: weight, field94: 7, field98: -3, field9c: 11 };
    createNativeRawFrameComposition({}, host).generateBlendFrame("node", f.frames[0], state);
  };
}
function diff(flag) {
  return f => {
    const acquire = { 1: f.frames[1], 2: f.frames[2] };
    const host = { getRawFrameNode: () => f.node, acquireRawFrame: (_a, _k, index) => acquire[index], releaseRawFrame() {} };
    createNativeRawFrameComposition({}, host).generateDiffFrame("node", f.frames[0], 1, 2, flag);
  };
}

// A cached 67-ball frame builds a table and its alias vector on the first indexed row read.
function countBallTables(run) {
  const original = globalThis.Array;
  let tables = 0;
  try {
    globalThis.Array = new Proxy(original, { construct(target, args, newTarget) {
      if (args.length === 1 && args[0] === 67) tables++;
      return Reflect.construct(target, args, newTarget);
    } });
    run();
  } finally { globalThis.Array = original; }
  return tables;
}

test("packed Cartesian poses defer the rotation and trailing tables until their first use", () => {
  const heap = createNativeRuntimeMemory({allocateBytes: size => new Uint8Array(size)});
  const bytes = heap.hostServices.allocateNativePetConstruction(670);
  const freeze = Object.freeze;
  let tables = 0;
  try {
    Object.freeze = value => {
      if (Array.isArray(value) && value.length === 67) tables++;
      return freeze(value);
    };
    const frame = nativeBallzCartesianStorage(bytes);
    const data = nativeCartesianRecordData(frame.points);
    data.setInt16(660, -42, true);
    data.setUint8(667, 255);
    data.setUint8(669, 253);
    assert.equal(frame.points[66][0], -42);
    assert.equal(tables, 1);
    const rotation = frame.rotations[66];
    assert.equal(rotation[1], -1);
    assert.equal(frame.rotations[66], rotation);
    rotation[2] = 254;
    assert.equal(data.getInt8(668), -2);
    assert.equal(tables, 2);
    assert.equal(frame.trailingBytes[66], 253);
    frame.trailingBytes[66] = 258;
    assert.equal(data.getUint8(669), 2);
    assert.equal(tables, 3);
    assert.ok(Object.isFrozen(frame.rotations) && Object.isFrozen(rotation));
    assert.throws(() => { frame.rotations[66] = [1, 2, 3]; }, TypeError);
  } finally { Object.freeze = freeze; }
});

test("a replacement Cartesian table survives a write before the first read", () => {
  const heap = createNativeRuntimeMemory({allocateBytes: size => new Uint8Array(size)});
  const frame = nativeBallzCartesianStorage(heap.hostServices.allocateNativePetConstruction(10));
  const replacement = [[1, 2, 3]];
  frame.rotations = replacement;
  frame.trailingBytes = null;
  assert.equal(frame.rotations, replacement);
  assert.equal(frame.trailingBytes, null);
});

test("automatic tilt reads live signed rotations without building the cached frame's ball tables", () => {
  const f = fixture(5, {base: 67, added: 0, state: {field50: 0, field40: 0}});
  f.lnz.field74.fill(0);
  f.node.field9a18 = 12;
  f.lnz.field878 = 66;
  const raw = f.frames[0] = createCachedRawFrameStorage(f.frames[0].bytes, 67);
  const at = 20 + 66 * 10;
  raw.bytes.set([0, -64, 0], at);
  assert.equal(countBallTables(() => pose(f)), 0);
  assert.equal(f.state.field4c, 12);
  raw.bytes[at + 1] = 0;
  assert.equal(countBallTables(() => pose(f)), 0);
  assert.equal(f.state.field4c, 6);
  assert.equal(countBallTables(() => raw.rotations[66]), 2);
  f.lnz.field878 = 67;
  assert.throws(() => pose(f), /rotations\[67\]/);
});

test("tongue differences read the live pivot without materializing cached input rows", () => {
  const f = fixture(5, {base: 67, added: 0, gate: true});
  for (const raw of f.frames) raw.bytes.fill(0);
  f.frames[0].points[0] = [10, 20, 30];
  f.frames[0].rotations[0] = [-7, 8, -9];
  f.frames[0].trailingBytes[0] = 199;
  f.frames[2].points[0] = [100, 0, 0];
  f.frames[2].points[1] = [10, -20, 30];
  f.frames[2].sizeChangeCount = 1;
  f.frames[2].sizeChanges[0] = {ball: 1, delta: 1};
  diff(false)(f); // Warm the reusable scratch frame and its aliases before counting input tables.
  f.frames = f.frames.map(raw => createCachedRawFrameStorage(raw.bytes, 67));
  const output = createNativeRawFrameStorage(f.scratch, 67);
  assert.equal(countBallTables(() => diff(true)(f)), 0);
  assert.deepEqual([...output.points[1]], [20, 0, 60]);
  assert.deepEqual([...output.rotations[1]], [-7, 8, -9]);
  assert.equal(output.trailingBytes[1], 199);
  // With the base on scratch, the ordinary displacement has already moved the pivot 100 along X.
  f.scratch.set(f.frames[0].bytes);
  f.frames[0] = createCachedRawFrameStorage(f.scratch, 67);
  diff(true)(f);
  assert.deepEqual([...output.points[1]], [120, 0, 60]);
  f.lnz.field880 = 67;
  assert.throws(() => diff(true)(f), /points\[67\]/);
  assert.equal(output.points[0][0], 210, "the ordinary displacement survives the invalid pivot");
});

test("packed difference-frame wraps signed coordinates independently on authored frames", () => {
  for (const flag of [false, true]) {
    const fast = fixture(8, {base: 2, added: 0}), slow = fixture(8, {base: 2, added: 0});
    checked(slow);
    for (const f of [fast, slow]) {
      for (const frame of f.frames) frame.sizeChangeCount = 0;
      f.frames[0].points[0] = [32767, -32768, 19];
      f.frames[1].points[0] = [-32768, 32767, -32000];
      f.frames[2].points[0] = [32767, -32768, 32000];
      diff(flag)(f);
    }
    assert.deepEqual(fast.scratch, slow.scratch);
    if (flag) {
      const frame = createNativeRawFrameStorage(fast.scratch, 2);
      assert.deepEqual([...frame.points[0]], [32766, -32767, -1517]);
    }
  }
});

test("packed difference-frame coordinates match stock Dog walking bytes", t => {
  const asset = name => new URL('../../resources/petz/species/dogz/animations/'+name,import.meta.url);
  if (!existsSync(asset('DOG.bhd'))) return t.skip('requires original Dog BHD');
  const directory=decodeRawFrameDirectory(readFileSync(asset('DOG.bhd')));
  const group=directory.groupEnds.findIndex(end=>end>3398), filename='DOG'+group+'.bdt';
  if (!existsSync(asset(filename))) return t.skip('requires original Dog walking group');
  const bdt=readFileSync(asset(filename)), count=directory.ballCount;
  for(const flag of [false,true]){
    const fast=fixture(8,{base:count,added:0}),slow=fixture(8,{base:count,added:0});
    checked(slow);
    for(const f of [fast,slow]){
      for(const [i,frame] of f.frames.entries()){
        const offset=directory.frameOffsets[i===2?3398:3397];
        frame.bytes.set(bdt.subarray(offset,offset+14+count*10));
        frame.sizeChangeCount=0;
      }
      diff(flag)(f);
    }
    assert.deepEqual(fast.scratch,slow.scratch);
  }
});

test("difference-frame decorated coordinates retain the original six input reads per ball", () => {
  const f=fixture(3,{base:2,added:0}), reads=[];
  for(const [i,frame] of f.frames.entries()){
    frame.sizeChangeCount=0;
    if(i===0)continue;
    const data=nativeRawFrameStorageData(frame).data;
    data.getInt16=function(at,little){
      if(at>=14 && at<34)reads.push([i,at]);
      return DataView.prototype.getInt16.call(this,at,little);
    };
  }
  diff(true)(f);
  assert.deepEqual(reads,[[1,14],[2,14],[2,16],[2,18],[1,16],[1,18],[1,24],[2,24],[2,26],[2,28],[1,26],[1,28]]);
});
test("difference frames publish only occupied size ranges and avoid empty scratch allocation", () => {
  for (const sparse of [false,true]) {
    const fast=fixture(5,{base:67,added:0}), slow=fixture(5,{base:67,added:0});
    checked(slow);
    for (const f of [fast,slow]) {
      for (const frame of f.frames) frame.sizeChangeCount=0;
      if (sparse) {
        f.frames[2].sizeChangeCount=3;
        f.frames[2].sizeChanges[0]={ball:65,delta:3};
        f.frames[2].sizeChanges[1]={ball:61,delta:8};
        f.frames[2].sizeChanges[2]={ball:65,delta:-3};
      }
    }
    diff(true)(slow);
    const original=globalThis.Int32Array;
    let accumulators=0;
    try {
      globalThis.Int32Array=new Proxy(original,{construct(type,args) {
        if(args.length===1 && args[0]===512)accumulators++;
        return Reflect.construct(type,args);
      }});
      diff(true)(fast);
    } finally { globalThis.Int32Array=original; }
    assert.deepEqual(fast.scratch,slow.scratch);
    const trailer=new DataView(fast.scratch.buffer,fast.scratch.byteOffset+14+67*10);
    assert.equal(trailer.getInt16(0,true),sparse?1:0);
    if(sparse)assert.deepEqual([trailer.getInt16(2,true),trailer.getInt16(4,true)],[61,8]);
    assert.equal(accumulators,0); // The preceding checked call warmed the shared private table if needed.
  }
});
test("dynamic sizes preserve chained radius changes and partial writes on invalid references", () => {
  for (const last of [14, -1, 512]) {
    const make = () => {
      const f = fixture(5, { base: 12, added: 4 });
      f.frames[0].sizeChangeCount = 0;
      f.lnz.field8a0 = f.lnz.field8a4 = -1;
      f.lnz.field15108 = 1;
      f.state.field3c = 256;
      f.frame.field144.fill(4);
      for (const [i, ref] of [0, 12, 13, last].entries()) {
        f.lnz.field15110[i * 14 + 13] = ref;
        f.node.field188[12 + i] = 10;
      }
      return f;
    };
    const fast = make(), slow = make();
    const run = f => createNativeDynamicBallSizes({}, world(f)).apply(
      f.node, f.state, f.frames[0], f.frame.field144, f === fast ? f.state.words : null);
    const result = outcome(fast, run);
    assert.deepEqual(result, outcome(slow, run));
    assert.equal(Boolean(result.error), last === 512);
    assert.deepEqual([...fast.frame.field144.slice(12, 16)], [14, 24, 34, last === 14 ? 44 : 4]);
  }
});

test("canonical storage is recognised and replaced accessors are not", () => {
  const f = fixture(1);
  assert.equal(nativeBallzAccessorsIntact(f.node, ["field150", "field184"]), true);
  assert.equal(nativeBallzAccessorsIntact(f.frame, ["field544", "field144"]), true);
  assert.equal(nativeBallzAccessorsIntact(f.cartesian, ["points"]), true);
  assert.ok(nativeCartesianRecordData(f.cartesian.points) instanceof DataView);
  assert.equal(nativeCartesianRecordData([]), null);
  assert.equal(nativeRawFrameStorageData(f.frames[0]).ballCount, f.node.field150);
  assert.equal(nativeBallzAccessorsIntact({}, ["field150"]), false);
  assert.equal(nativeBallzAccessorsIntact(f.node, ["field150", "notDecorated"]), false);
  checked(f);
  assert.equal(nativeBallzAccessorsIntact(f.node, ["field150"]), false);
});

test("raw sizing, bounds, pose and composition match the checked code on seeded fixtures", () => {
  for (let seed = 1; seed <= 60; seed++) {
    const options = { activity: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1].map((v, i) => (seed + i) % 3 ? v : 0) };
    for (const run of [sizing, bounds, pose, diff(seed & 1), diff(!(seed & 1)), blend(seed * 7 % 140 - 20, seed % 3 ? seed * 13 % 256 : 0)]) {
      const result = compare(seed, { ...options, gate: seed % 4 === 0 }, run);
      assert.equal(result.error, null, `seed ${seed}`);
      assert.ok(result.fastReads < result.checkedReads, `raw path taken for seed ${seed}`);
    }
  }
});

test("checked failures and partial writes are identical", () => {
  // An inactive added ball before any active one: initialScratchZ is required.
  const inactive = compare(5, { base: 0, added: 4, activity: [0, 1, 1, 1] }, sizing);
  assert.match(inactive.error, /initialScratchZ/);
  // A captured count beyond the record capacity fails mid-loop.
  for (const run of [sizing, bounds, pose]) {
    assert.match(compare(7, { base: 6, added: 0, capacity: 6, count: 8, areas: Array(64).fill(8) }, run).error ?? "", /points|activity|radii|body areas/);
  }
  // Out-of-range head angles fail inside the head loop after earlier writes.
  assert.match(compare(9, { areas: Array(64).fill(8), state: { field5c: 300 } }, pose).error, /head roll/);
  // Out-of-range rotation angles fail inside the sizing loop.
  assert.match(compare(11, { state: { field40: 400 } }, sizing).error, /Actor rotation/);
  // An area outside the head-flag table.
  assert.match(compare(13, { areas: [3, 25, ...Array(62).fill(8)] }, pose).error, /head flags/);
  // A parent outside the record capacity.
  assert.match(compare(15, { added: 3, activity: [1, 1, 1], parent: 400 }, pose).error, /points/);
  // A freed receiver fails at the first checked access on both paths.
  for (const run of [sizing, bounds, pose, diff(false), blend(30, 5)]) {
    const result = compare(17, {}, run, f => f.memory.hostServices.freeNativePetConstruction(f.node));
    assert.match(result.error, /freed/);
  }
});

test('partial Cartesian bounds allow omitted trailing balls and fault at the first visible missing record',()=>{
  for(const lastVisible of [false,true]){
    const actual=compare(19,{base:6,added:0,capacity:4},bounds,f=>{
      f.lnz.field35cc.fill(0,0,4);f.lnz.field35cc[4]=1;f.lnz.field35cc[5]=lastVisible?0:1;
    });
    if(lastVisible)assert.match(actual.error,/points\[5\]/);
    else assert.equal(actual.error,null);
  }
});

for(const field of ['record buffer','backing resizable'])test(`frame bounds do not consult a shadow ${field} getter`,()=>{
  const reads=[];
  const actual=compare(21,{base:6,added:0,capacity:6},bounds,f=>{
    const data=nativeCartesianRecordData(f.cartesian.points),buffer=data.buffer;
    const onView=field==='record buffer';
    Object.defineProperty(onView?data:buffer,onView?'buffer':'resizable',{configurable:true,get(){
      reads.push(field);f.lnz.field35cc[0]=1;return onView?buffer:false;
    }});
    f.lnz.field35cc[0]=0;
  });
  assert.equal(actual.error,null);assert.deepEqual(reads,[]);
});

test("aliased scratch and raw frames take the checked composition code", () => {
  for (const run of [diff(false), diff(true), blend(40, 9)]) {
    const result = compare(21, {}, run, f => {
      const alias = createNativeRawFrameStorage(f.scratch, f.node.field150);
      f.frames[1] = alias;
    });
    assert.equal(result.error, null);
  }
});
