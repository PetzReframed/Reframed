import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {performance} from 'node:perf_hooks';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeWorldRendererSurfaces} from '../../web/petz/native-world-renderer-surfaces.js';

const root=new URL('../../',import.meta.url);
const relative='web/petz/native-screen-surface.js',file=new URL(relative,root);
const git=(...args)=>execFileSync('git',args,{cwd:fileURLToPath(root),encoding:'utf8'}).trimEnd();
const sha=value=>createHash('sha256').update(value).digest('hex');
const revision=process.argv[2]??'HEAD';
const baseline=git('show',revision+':'+relative);
const working=(await readFile(file,'utf8')).trimEnd();
if(baseline===working)throw Error('Baseline and working initializer source match.');
async function load(source){
 const absolute=source.replace(/from (['"])(\.[^'"]+)\1/g,(_,quote,path)=>'from '+quote+new URL(path,file).href+quote);
 return (await import('data:text/javascript;base64,'+Buffer.from(absolute).toString('base64'))).createNativeScreenSurface;
}
const builders={head:await load(baseline),working:await load(working)};
function fixture(builder){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)});
 const world={...heap.hostServices},alloc=n=>world.allocateNativePetConstruction(n);
 world.global663328=alloc(96);world.global663530=alloc(8385);world.global66561c=0;
 let state=0x37b9,draws=0;
 world.nextRandom=()=>{draws++;state=(Math.imul(state,214013)+2531011)>>>0;return (state>>>16)&32767;};
 const api=builder(world);api.constructGlobals(world.global663328);
 // Prepare the global byte tables once. The timed call expands them into a surface's eight WORD tables.
 api.buildTables();world.global66561c=1;
 const surface=createNativeWorldRendererSurfaces(world).constructSurface(alloc(0xac));
 function vectors(storage,base){
  const view=createNativeHeapRecordViews(heap,storage);
  return Array.from({length:8},(_,i)=>{const at=base+i*12;view.pointers.add(at);return view.record(at,12);});
 }
 const inputs=vectors(world.global663328,0),outputs=vectors(surface,0x2c);
 function checksum(list){
  const hash=createHash('sha256');
  for(const v of list){hash.update(v.field4+','+v.field8+';');hash.update(heap.bytes(v.field0));}
  return hash.digest('hex');
 }
 return {inputs:checksum(inputs),mask:sha(heap.bytes(world.global663530)),draws,run(stride){
  surface.field1c=stride;
  const start=performance.now();api.initializeNativeScreenSurface464790(surface);
  const ms=performance.now()-start;
  if(draws!==8385*7)throw Error('Unexpected CRT draws');
  return {ms,output:checksum(outputs)};
 }};
}
const lane={head:fixture(builders.head),working:fixture(builders.working)};
for(const key of ['inputs','mask','draws'])if(lane.head[key]!==lane.working[key])throw Error('Source mismatch '+key);
const pairs=[];
for(let round=0;round<8;round++){
 const warmup=round<2,order=round%2?['working','head']:['head','working'];
 // Both orders run at each stride across the measurement rounds.
 const stride=[3072,4104,3072,4104][Math.floor(round/2)%4];
 const record={round,warmup,stride,order};
 for(const key of order)record[key]=lane[key].run(stride);
 if(record.head.output!==record.working.output)throw Error('Output mismatch at round '+round);
 pairs.push(record);
}
const samples=pairs.filter(row=>!row.warmup);
function median(key){const sorted=samples.map(row=>row[key].ms).sort((a,b)=>a-b);return (sorted[2]+sorted[3])/2;}
const result={commit:git('rev-parse',revision),node:process.version,headHash:sha(baseline),workingHash:sha(working),
 inputHash:lane.head.inputs,maskHash:lane.head.mask,draws:lane.head.draws,pairs,medianMs:{head:median('head'),working:median('working')}};
console.log(JSON.stringify(result,null,2));
