// node tests/petz/benchmark-native-whisker-record-cache.mjs [--allocations] [--control]
// Count cache outcomes for whisker raster only. Instrumentation runs outside timing lanes.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {performance} from 'node:perf_hooks';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeBallzWhiskers} from '../../web/petz/native-ballz-whiskers.js';

const moduleBase = new URL('../../web/petz/', import.meta.url);
const dataUrl = source => 'data:text/javascript;base64,' + Buffer.from(source).toString('base64');
function replaceOnce(source, before, after) {
  assert.equal(source.split(before).length, 2, 'Source anchor changed: ' + before);
  return source.replace(before, after);
}
async function moduleSource(file, replacements = {}) {
  const url = new URL(file, moduleBase);
  return (await readFile(url, 'utf8')).replace(/(from\s*['"])(\.[^'"]+)(['"])/g,
    (_, open, relative, close) => open + (replacements[relative] ?? new URL(relative, url).href) + close);
}
let storage = await moduleSource('native-actor-storage.js');
storage = replaceOnce(storage, 'let layouts = plainRecords.get(owner)?.get(offset);',
  'const ownerOffsets = plainRecords.get(owner); let layouts = ownerOffsets?.get(offset);');
storage = replaceOnce(storage, 'if (cached && cached.slots.size === cached.size && plainShape(cached)) return cached.record;',
  `let outcome;
   if (!cached) outcome = !ownerOffsets ? 'ownerMiss' : !layouts ? 'offsetMiss' : 'layoutMiss';
   else if (cached.slots.size !== cached.size) outcome = 'changedSlots';
   else if (!plainShape(cached)) outcome = 'changedShape';
   else outcome = 'hit';
   rowCounts[length][outcome]++;
   if (outcome === 'hit') return cached.record;`);
storage += `
  const emptyCounts = () => ({ownerMiss:0,offsetMiss:0,layoutMiss:0,changedSlots:0,changedShape:0,hit:0});
  export let rowCounts;
  export function resetCounts(){rowCounts={32:emptyCounts(),160:emptyCounts()};}
  resetCounts();`;
const storageUrl = dataUrl(storage);
const counted = await import(storageUrl);
const {createNativeBallzWhiskers: measured} = await import(dataUrl(await moduleSource('native-ballz-whiskers.js',
  {'./native-actor-storage.js':storageUrl})));

function fixture(factory, offsets) {
  const heap = createNativeRuntimeMemory({allocateBytes: n => new Uint8Array(n)});
  const alloc = heap.hostServices.allocateNativePetConstruction, palette = alloc(1024);
  for (let c = 1; c <= 12; c++) palette.set([c, 31+c, 90+c], c*4);
  const api = factory({global662cd8: palette}), pixels = [], surfaces = [];
  const owner = alloc(offsets*0xac), views = createNativeHeapRecordViews(heap, owner);
  for (let i = 0; i < offsets; i++) {
    const at = i*0xac, image = alloc(32*24*3);
    views.pointers.add(at); views.pointers.add(at+0x94);
    const surface = views.record(at, 0xac);
    Object.assign(surface, {field0:{address:0x5aa34c},fieldc:0,field10:0,field14:32,field18:24,field1c:96,field94:image});
    pixels.push(image); surfaces.push(surface);
  }
  function draw(ticks) {
    for (let t = 0; t < ticks; t++) for (let pet = 0; pet < 12; pet++) {
      const s = surfaces[pet % offsets], start = {field0:8+pet,field4:10};
      for (const x of [3, 9, 20, -1]) api.raster(s,start,{field0:x,field4:4+(t%12)},pet+1);
    }
  }
  return {heap,owner,pixels,draw};
}
for (const offsets of [1, 2]) {
  counted.resetCounts();
  const base = fixture(createNativeBallzWhiskers, offsets), probe = fixture(measured, offsets);
  base.draw(60); probe.draw(60);
  for (let i = 0; i < offsets; i++) assert.deepEqual(probe.pixels[i], base.pixels[i]);
  const {32:bounds,160:virtual} = counted.rowCounts;
  assert.deepEqual(bounds, {ownerMiss:1,offsetMiss:offsets-1,layoutMiss:0,changedSlots:0,changedShape:0,hit:2880-offsets});
  assert.deepEqual(virtual, {ownerMiss:0,offsetMiss:0,layoutMiss:offsets,changedSlots:0,changedShape:0,hit:6480-offsets});
  console.log(JSON.stringify({workload:'whisker raster',ticks:60,pets:12,surfaceOffsets:offsets,layouts:counted.rowCounts}));
}

// Validate invalidation classification separately, without counting setup as gameplay.
const probe=fixture(measured,1);
probe.draw(1);
const scalar=counted.nativePlainHeapRecord(probe.heap,probe.owner,0,32);
const surface=counted.nativePlainHeapRecord(probe.heap,probe.owner,0,160,[0,0x94]);
scalar.field4={address:0x1234}; // promote an unused scalar to a pointer
Object.defineProperty(surface,'annotation',{value:true}); // invalidate only the public shape
counted.resetCounts();probe.draw(1);
assert.equal(counted.rowCounts[32].changedSlots,1);
assert.equal(counted.rowCounts[160].changedShape,1);
console.log(JSON.stringify({workload:'deliberate invalidation',layouts:counted.rowCounts}));

// A/B uses the original storage module in both lanes, without counters. Keep
// the two exact variants available whether or not production adopts the change.
const declaration='const scalarPointers=Object.freeze([]),surfacePointers=Object.freeze([0,0x94]);';
let original=await moduleSource('native-ballz-whiskers.js');
if(original.includes(declaration)){
  original=replaceOnce(original,declaration,'');
  original=replaceOnce(original,'ptrs=scalarPointers','ptrs=[]');
  original=replaceOnce(original,'record(surface,0xa0,surfacePointers)','record(surface,0xa0,[0,0x94])');
}
let proposed=declaration+'\n'+replaceOnce(original,'ptrs=[]','ptrs=scalarPointers');
proposed=replaceOnce(proposed,'record(surface,0xa0,[0,0x94])','record(surface,0xa0,surfacePointers)');
const control=process.argv.includes('--control');
const factories=await Promise.all([original,control?original:proposed].map(async(source,lane)=>
  (await import(dataUrl(source)+'#lane'+lane)).createNativeBallzWhiskers));
async function sampledRasterBytes(run){
  const {Session}=await import('node:inspector/promises'),session=new Session();
  session.connect();
  try{
    await session.post('HeapProfiler.startSampling',{samplingInterval:4096,includeObjectsCollectedByMajorGC:true,includeObjectsCollectedByMinorGC:true});
    run(120);
    const {profile}=await session.post('HeapProfiler.stopSampling');
    function underRaster(node,inside){
      inside ||= node.callFrame.functionName==='raster';
      return (inside?node.selfSize:0)+(node.children??[]).reduce((sum,c)=>sum+underRaster(c,inside),0);
    }
    return underRaster(profile.head,false);
  }finally{session.disconnect();}
}
const median=a=>[...a].sort((x,y)=>x-y)[a.length>>1];
for(const offsets of [1,2]){
  const lanes=factories.map(make=>fixture(make,offsets)),ms=[[],[]],ratios=[];
  for(let round=0;round<12;round++){
    const row=[];
    for(const i of round%2?[1,0]:[0,1]){
      for(const pixels of lanes[i].pixels)pixels.fill(0);
      const start=performance.now();lanes[i].draw(60);row[i]=performance.now()-start;
    }
    for(let surface=0;surface<offsets;surface++)assert.deepEqual(lanes[0].pixels[surface],lanes[1].pixels[surface]);
    if(round>=4){ms[0].push(row[0]);ms[1].push(row[1]);ratios.push(row[1]/row[0]);}
  }
  let allocations;
  if(process.argv.includes('--allocations')){
    allocations=[[],[]];
    for(let round=0;round<2;round++)for(const i of round?[1,0]:[0,1]){
      allocations[i].push(await sampledRasterBytes(lanes[i].draw));
    }
  }
  console.log(JSON.stringify({workload:'paired whisker raster',control,surfaceOffsets:offsets,ticksPerBlock:60,
    baselineMs:median(ms[0]),comparisonMs:median(ms[1]),pairedRatio:median(ratios),sampledRasterBytesPer120Ticks:allocations}));
}
