import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeFilmstripLoading} from '../../web/petz/native-filmstrip-loading.js';
import {initializeNativeFilmstripCacheLifetime} from '../../web/petz/native-filmstrip-cache-destruction.js';
import {createNativeTextureBitmap} from '../../web/petz/native-texture-bitmap.js';
import {createNativeApplicationSplashCrt} from '../../web/petz/native-application-splash-crt.js';
import {createNativeFilmstripColorRemap} from '../../web/petz/native-filmstrip-color-remap.js';
test('four original Paint films remap every indexed literal and restore their exact source bytes with native cleanup',context=>{
 const loaded=spawnSync('.venv/Scripts/python.exe',['-c',"import json,base64;from pathlib import Path;from server.petz.assets import PeFile;from tools.petz.assets.source import game_file;p=PeFile(game_file('Resource/Toyz/Paint Can.toy'));print(json.dumps({r.name:base64.b64encode(p.get('SPR',r.name)).decode() for r in p.resources if r.kind=='SPR'}))"],{encoding:'utf8',maxBuffer:1024*1024});assert.equal(loaded.status,0,loaded.stderr);const resources=Object.fromEntries(Object.entries(JSON.parse(loaded.stdout)).map(([n,b])=>[n,new Uint8Array(Buffer.from(b,'base64'))]));
 const h=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),exits=[],w={...h.hostServices,...createNativeApplicationSplashCrt().hostServices,registerNativeExitHandler:f=>exits.push(f),getShlGlobals:()=>({flag18:0,field38:'',field518:{},field528:[],field52c:0,field51c:[],field520:0}),getRawMemoryErrorState:()=>({}),updateInitGasGuage(){},getNativeFilmstripStackBytes:n=>new Uint8Array(n),getNativeFilmstripCacheDestructionStackBytes:n=>new Uint8Array(n),getNativeSpriteColorRemapStackBytes:n=>new Uint8Array(n),findResource:(_m,n)=>resources[String(n).toUpperCase()]?{bytes:resources[String(n).toUpperCase()]}:null,sizeofResource:(_m,r)=>r.bytes.length,loadResource:(_m,r)=>r,lockResource:r=>r.bytes,freeResource(){}};
 initializeNativeFilmstripCacheLifetime(w,h);const loader=createNativeFilmstripLoading(w),remap=createNativeFilmstripColorRemap(w),films=[];let sprites=0,changed=0;
 for(const name of Object.keys(resources)){const film=loader.construct(w.allocateNativePetConstruction(0x150),null);assert.equal(loader.load(film,name+'.spr'),true);films.push(film);const children=h.pointerWords(film.field148.field84,0,film.field148.field88),originals=children.map(s=>new Uint8Array(h.bytes(s.field8)));remap.remap(film,80,20,10);
  for(let i=0;i<children.length;i++){const s=children[i],before=originals[i],after=h.bytes(s.field8);sprites++;assert.deepEqual(h.bytes(s.field24),before);for(let p=0;p<after.length;p++)if(after[p]!==before[p]){changed++;assert.ok(before[p]>=80&&before[p]<90);assert.equal(after[p],before[p]-60);}}
  remap.remap(film,80,130,10);remap.remap(film,80,80,10);for(let i=0;i<children.length;i++)assert.deepEqual(h.bytes(children[i].field8),originals[i]);
 }
 assert.equal(films.length,4);assert.ok(changed>100);for(const film of films)createNativeTextureBitmap(w).destroy(film,1);exits[0]();assert.equal(h.diagnostics().heapAllocations,0);assert.equal(h.stackDiagnostics().frames,0);context.diagnostic(JSON.stringify({films:films.length,sprites,changedLiteralBytes:changed,scope:'original artwork remapping and cleanup, no actor or player input claim'}));
});
