import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {nativeStackStorage} from '../../web/petz/native-stack-storage.js';
import {createNativeToySceneMembership} from '../../web/petz/native-toy-scene-membership.js';
import {NATIVE_WEATHER_PARTICLE_TABLES} from '../../web/petz/native-weather-particles.js';

// node tests/petz/benchmark-native-filmstrip-bitmap.mjs HEAD
// Each timed block runs 64 updates of 120 Filmstrips. Queues and expected
// state are prepared outside the timer. Both lanes share the same stack code.
const revision=process.argv[2];
if(!revision||revision.startsWith('-'))throw Error('Supply a baseline revision.');
const root=new URL('../../',import.meta.url), storagePath='web/petz/native-texture-bitmap-storage.js';
const storageUrl=new URL(storagePath,root),framesUrl=new URL('native-filmstrip-frames.js',storageUrl);
const playbackUrl=new URL('native-filmstrip-playback.js',storageUrl);
const baseline=execFileSync('git',['show',revision+':'+storagePath],{cwd:fileURLToPath(root),encoding:'utf8'});
function url(source,base,rewrite={}) {
  const resolved=source.replace(/(from\s+['"])(\.[^'"]+)(['"])/g,(_,a,p,b)=>a+(rewrite[p]??new URL(p,base).href)+b);
  return 'data:text/javascript;base64,'+Buffer.from(resolved).toString('base64');
}
async function lane(storage) {
  const frames=url(await readFile(framesUrl,'utf8'),framesUrl,{'./native-texture-bitmap-storage.js':storage});
  const playback=url(await readFile(playbackUrl,'utf8'),playbackUrl,{'./native-texture-bitmap.js':storage,'./native-filmstrip-frames.js':frames});
  const {createNativeTextureBitmapStorage}=await import(storage);
  const {createNativeFilmstripPlayback}=await import(playback);
  const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),alloc=heap.hostServices.allocateNativePetConstruction;
  const world={...heap.hostServices},film=createNativeFilmstripPlayback(world);
  world.stepNativeToyFilmstrip435da0=film.step;
  const membership=createNativeToySceneMembership(world);
  const actors=Array.from({length:120},(_,i)=>{
    const b=createNativeTextureBitmapStorage(alloc(0x150)),s=nativeStackStorage(alloc(0xa4));
    const width=4+i%17, height=3+i%11, x=i*2, y=i+3;
    b.field114=s;s.words=alloc(64*4);
    const words=s.words;
    for(let n=0;n<64;n++)words[n]=1+(n+i)%3;
    b.fieldc=2;b.field11c.field0=height;b.field11c.field4=width;b.field148={field88:1,field84:[{field14:0,field1c:4}]};
    return {execution:{field0:NATIVE_WEATHER_PARTICLE_TABLES.rain.root,field3c24:b,field140:x,field144:y,field148:x+width,field14c:y+height},
      s,b,x,y,width,height,rect:{field0:x,field4:y,field8:x+width,fieldc:y+height}};
  });
  return {
    reset(work){
      for(const a of actors){a.s.field90=work==='dib'?64:0;a.s.field98=0;a.b.field118=0;a.b.field112=0;}
    },
    refresh(){for(let tick=0;tick<64;tick++)for(const a of actors){a.execution.flag3690=1;membership.refresh(a);}},
    dib(){for(let tick=0;tick<64;tick++)for(const a of actors)film.step(a.b,a.rect);},
    check(work){
      // Each DIB has fixed dimensions. Frame selection changes its signed WORD,
      // but its fixed rectangle keeps its center and the 64 queued steps consume all words.
      for(const [i,a] of actors.entries()){
        assert.equal(a.s.field98,work==='dib'?64:0);
        assert.equal(a.b.field112,work==='dib'?1+(63+i)%3:0);
        assert.equal(a.b.field118,1);
        if(work==='refresh')assert.equal(a.execution.flag3690,0);
        assert.deepEqual(a.rect,{field0:a.x,field4:a.y,field8:a.x+a.width,fieldc:a.y+a.height});
      }
    },
  };
}
const current=await readFile(storageUrl,'utf8');
const lanes=[await lane(url(baseline,storageUrl)),await lane(url(current,storageUrl))];
const median=xs=>{const ordered=[...xs].sort((a,b)=>a-b);return (ordered[4]+ordered[5])/2;};
for(const work of ['refresh','dib']){
  for(const run of lanes){for(let n=0;n<4;n++){run.reset(work);run[work]();}run.check(work);}
  const pairs=[];
  for(let round=0;round<10;round++){
    const ms=[];
    for(const k of round%2?[1,0]:[0,1]){
      lanes[k].reset(work);
      const start=performance.now();lanes[k][work]();ms[k]=performance.now()-start;
      lanes[k].check(work);
    }
    pairs.push(ms);
  }
  console.log(JSON.stringify({work,updates:64,actors:120,pairs,
    medianPairedRatio:median(pairs.map(([a,b])=>b/a)),candidateFaster:pairs.filter(([a,b])=>b<a).length}));
}
