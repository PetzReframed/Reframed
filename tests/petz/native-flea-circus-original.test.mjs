import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage,nativeActorRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeFilmstripLoading} from '../../web/petz/native-filmstrip-loading.js';
import {initializeNativeFilmstripCacheLifetime} from '../../web/petz/native-filmstrip-cache-destruction.js';
import {createNativeFilmstripPlayback} from '../../web/petz/native-filmstrip-playback.js';
import {createNativeTextureBitmap} from '../../web/petz/native-texture-bitmap.js';
import {createNativeApplicationSplashCrt} from '../../web/petz/native-application-splash-crt.js';
import {createNativeFleaCircus,NATIVE_FLEA_CIRCUS as D} from '../../web/petz/native-flea-circus.js';

test('original Flea Circus plays both complete 41-frame acts and restores resting grabability',context=>{
 const loaded=spawnSync('.venv/Scripts/python.exe',['-c',"import base64;from pathlib import Path;from server.petz.assets import PeFile;from tools.petz.assets.source import game_file;print(base64.b64encode(PeFile(game_file('Resource/Toyz/Flea Circus.toy')).get('SPR','FLEA_X1')).decode())"],{encoding:'utf8',maxBuffer:2*1024*1024});assert.equal(loaded.status,0,loaded.stderr);
 const bytes=new Uint8Array(Buffer.from(loaded.stdout.trim(),'base64')),heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),exits=[],sounds=[],shell={flag18:0,field368:20,field38:'',field518:{},field528:[],field52c:0,field51c:[],field520:0};
 const world={...heap.hostServices,...createNativeApplicationSplashCrt().hostServices,registerNativeExitHandler:f=>exits.push(f),getShlGlobals:()=>shell,nextRandom:()=>0,getRawMemoryErrorState:()=>({}),updateInitGasGuage(){},getNativeFilmstripStackBytes:n=>new Uint8Array(n),getNativeFilmstripCacheDestructionStackBytes:n=>new Uint8Array(n),getNativeFleaCircusStackBytes:(_a,n)=>new Uint8Array(n).fill(0xa5),findResource:()=>({bytes}),sizeofResource:(_m,r)=>r.bytes.length,loadResource:(_m,r)=>r,lockResource:r=>r.bytes,freeResource(){}};
 initializeNativeFilmstripCacheLifetime(world,heap);const films=createNativeFilmstripLoading(world),play=createNativeFilmstripPlayback(world),film=films.construct(world.allocateNativePetConstruction(0x150),null);assert.equal(films.load(film,'Flea_X1.spr'),true);
 const actor=createNativeActorStorage(heap,world.allocateNativePetConstruction(D.size),'alpo'),s=actor.execution,rect=nativeActorRecordViews(heap,actor).record(0x140,16);s.field0={module:D};s.field3c24=film;
 const api=createNativeFleaCircus(world,(_a,_t,slot,...args)=>{assert.equal(slot,0x2a4);sounds.push(args.slice(1));});api.tail(actor);play.selectNamed(film,'RestingA');api.runUpdate(actor,()=>play.step(film,rect));assert.deepEqual(sounds,[[0,0,100,0,0]]);shell.field368=21;
 const group=()=>String.fromCharCode(...film.field10.subarray(0,film.field10.indexOf(0))),frames=new Set();let steps=0,active=0,returns=0,previous=-1;
 for(let i=0;i<100;i++){api.runUpdate(actor,()=>{if(play.step(film,rect))steps++;});if(group()==='AnimatingA'){assert.equal(s.flag3667,0);frames.add(film.field112);active++;if(film.field112<previous)returns++;previous=film.field112;}}
 assert.equal(frames.size,41);assert.ok(active>=82);assert.equal(returns,1);assert.equal(group(),'RestingA');assert.equal(s.flag3667,1);assert.equal(sounds.length,1);assert.equal(heap.stackDiagnostics().frames,0);
 s.field3c24=null;world.freeNativePetConstruction(actor);createNativeTextureBitmap(world).destroy(film,1);for(const exit of exits)exit();assert.equal(heap.diagnostics().heapAllocations,0);assert.equal(heap.stackDiagnostics().frames,0);
 context.diagnostic(JSON.stringify({steps,active,distinctActFrames:frames.size,repeatedAct:returns,sounds:sounds.length,scope:'selected clock/RNG trigger; actual original film queue, grabability and cleanup; no natural-trigger or audio-device claim'}));
});
