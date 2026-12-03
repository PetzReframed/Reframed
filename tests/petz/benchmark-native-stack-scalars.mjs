import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeTextureBitmapStorage} from '../../web/petz/native-texture-bitmap.js';
import {compressNativeStack} from '../../web/petz/native-stack-compress.js';

// node tests/petz/benchmark-native-stack-scalars.mjs HEAD
// Both revisions step 120 existing idle Filmstrips and compact real eight-word queues.
const revision = process.argv[2];
if (!revision || revision.startsWith('-')) throw Error('Supply a baseline revision.');
const root = new URL('../../', import.meta.url);
const stackPath = 'web/petz/native-stack-storage.js', stackUrl = new URL(stackPath,root);
const filmUrl = new URL('web/petz/native-filmstrip-playback.js',root);
const baseline = execFileSync('git',['show',revision+':'+stackPath],{cwd:fileURLToPath(root),encoding:'utf8'});
const film = await readFile(filmUrl,'utf8');
function asModule(source,url,stack) {
  const imports = source.replace(/(from\s+['"])(\.[^'"]+)(['"])/g, (_,a,path,b) =>
    a + (path==='./native-stack-storage.js' ? stack : new URL(path,url).href) + b);
  return 'data:text/javascript;base64,' + Buffer.from(imports).toString('base64');
}
async function fixture(stack) {
  const {nativeStackStorage} = await import(stack);
  const {createNativeFilmstripPlayback} = await import(asModule(film,filmUrl,stack));
  const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),allocate=heap.hostServices.allocateNativePetConstruction;
  const strips=Array.from({length:120},()=>{
    const bitmap=createNativeTextureBitmapStorage(allocate(0x150));
    bitmap.field114=nativeStackStorage(allocate(0xa4));
    return bitmap;
  });
  const queues=Array.from({length:8},()=>{
    const s=nativeStackStorage(allocate(0xa4));s.words=allocate(32);
    for(let i=0;i<8;i++)s.words[i]=i;
    return s;
  });
  const api=createNativeFilmstripPlayback({}),rect={};
  return {
    film(){for(let i=0;i<20;i++)for(const b of strips)api.step(b,rect);return strips[0].field118;},
    script(){for(let i=0;i<150;i++)for(const s of queues){s.field90=8;s.field98=3;compressNativeStack(s);}return queues[0].field90;},
  };
}
const lanes=[await fixture(asModule(baseline,stackUrl)),await fixture(stackUrl.href)];
for(const [work,expected] of [['film',1],['script',5]]) {
  for(const lane of lanes)for(let i=0;i<3;i++)assert.equal(lane[work](),expected);
  for(let round=0;round<8;round++){
    const ms=[];
    for(const index of round%2?[1,0]:[0,1]){
      const start=performance.now();const result=lanes[index][work]();ms[index]=performance.now()-start;
      assert.equal(result,expected);
    }
    console.log(JSON.stringify({work,round,baseline:ms[0],candidate:ms[1]}));
  }
}
