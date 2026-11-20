import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeFilmstripLoading,initializeNativeFilmstripCache} from '../../web/petz/native-filmstrip-loading.js';
import {createNativeFilmstripFrames} from '../../web/petz/native-filmstrip-frames.js';

// This is resource inspection, not selected-group gameplay evidence.
test('original PirateShip film exposes the three lifecycle groups and their actual endpoint geometry',{skip:!process.env.PETZ_GAME_DIR},context=>{
 const result=spawnSync('.venv/Scripts/python.exe',['-c',"import os,base64;from pathlib import Path;from server.petz.assets import PeFile;print(base64.b64encode(PeFile(Path(os.environ['PETZ_GAME_DIR'])/'Resource'/'Area'/'South Seas.env').get('SPR','PIRATESHIP')).decode())"],{encoding:'utf8',maxBuffer:16*1024*1024});assert.equal(result.status,0,result.stderr);
 const bytes=new Uint8Array(Buffer.from(result.stdout.trim(),'base64')),heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),resource={},world={...heap.hostServices,getShlGlobals:()=>({flag18:0,field38:'',field518:resource,field528:[],field52c:0,field51c:[],field520:0}),getRawMemoryErrorState:()=>({}),updateInitGasGuage(){},getNativeFilmstripStackBytes:n=>new Uint8Array(n).fill(0xa5),findResource:()=>({bytes}),sizeofResource:(_m,r)=>r.bytes.length,loadResource:(_m,r)=>r,lockResource:r=>r.bytes,freeResource(){},nextRandom:()=>assert.fail('resource inspection must not consume CRT draws')};
 initializeNativeFilmstripCache(world,heap);const films=createNativeFilmstripLoading(world),film=films.construct(world.allocateNativePetConstruction(0x150),null);assert.equal(films.load(film,'PirateShip.spr'),true);
 const frames=createNativeFilmstripFrames(world),shared=film.field148,groups=heap.pointerWords(shared.field84).slice(0,shared.field88).map(row=>({name:String.fromCharCode(...row.field10.subarray(0,row.field10.indexOf(0))),first:row.field14,count:row.field1c}));
 const selected=['OnscreenA','WaitA','OffscreenA'].map(name=>{const row=groups.find(row=>row.name===name);assert.ok(row,name);const rect=index=>{const out={};frames.rectangle(film,out,index);return [out.field0,out.field4,out.field8,out.fieldc];};return{...row,startRect:rect(row.first),endRect:rect(row.first+row.count-1)};});
 const visible=Array.from({length:101},(_,i)=>i).filter(i=>{const r=frames.rectangle(film,{},i);return r.field8>r.field0&&r.fieldc>r.field4;});assert.deepEqual(visible,Array.from({length:78},(_,i)=>i+16));context.diagnostic('Original visible frame range16..93;0..15 and94..100 are blank.');context.diagnostic(JSON.stringify(selected));assert.deepEqual(selected,[{name:'OnscreenA',first:0,count:51,startRect:[0,0,0,0],endRect:[209,20,308,145]},{name:'WaitA',first:51,count:10,startRect:[214,20,310,145],endRect:[215,20,311,145]},{name:'OffscreenA',first:61,count:40,startRect:[215,20,311,145],endRect:[0,0,0,0]}]);assert.equal(heap.stackDiagnostics().frames,0);
});
