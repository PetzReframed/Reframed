import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {createNativeRuntimeMemory} from '../web/native-runtime-memory.js';
import {createNativeActorStorage,nativeActorRecordViews} from '../web/native-actor-storage.js';
import {createNativeFilmstripLoading} from '../web/native-filmstrip-loading.js';
import {initializeNativeFilmstripCacheLifetime} from '../web/native-filmstrip-cache-destruction.js';
import {createNativeFilmstripPlayback} from '../web/native-filmstrip-playback.js';
import {createNativeFilmstripFrames} from '../web/native-filmstrip-frames.js';
import {createNativeTextureBitmap} from '../web/native-texture-bitmap.js';
import {createNativeApplicationSplashCrt} from '../web/native-application-splash-crt.js';
import {createNativeGoldfishBowl,nativeGoldfishBowlView} from '../web/native-goldfish-bowl.js';
// Explicitly selected animation groups; actual original SPR decode/playback and
// complete GetPlayArea2840 are used. This is not mouse/Host admission evidence.
test('original Bowl animated masks translate every selected frame and retire film/cache ownership',context=>{
 const loaded=spawnSync('.venv/Scripts/python.exe',['-c',"from pathlib import Path;import base64;from petz.assets import PeFile;from tools.petz.assets.source import game_file;print(base64.b64encode(PeFile(game_file('Resource/Toyz/Goldfish Bowl.toy')).get('SPR','FISH_G1')).decode())"],{encoding:'utf8',maxBuffer:2*1024*1024});assert.equal(loaded.status,0,loaded.stderr);const bytes=new Uint8Array(Buffer.from(loaded.stdout.trim(),'base64')),h=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),resource={},exits=[],world={...h.hostServices,...createNativeApplicationSplashCrt().hostServices,registerNativeExitHandler:f=>exits.push(f),getShlGlobals:()=>({flag18:0,field38:'',field518:resource,field528:[],field52c:0,field51c:[],field520:0}),getRawMemoryErrorState:()=>({}),updateInitGasGuage(){},getNativeFilmstripStackBytes:n=>new Uint8Array(n),getNativeFilmstripCacheDestructionStackBytes:n=>new Uint8Array(n),getNativeGoldfishBowlStackBytes:(_a,n)=>new Uint8Array(n).fill(0xa5),findResource:()=>({bytes}),sizeofResource:(_m,r)=>r.bytes.length,loadResource:(_m,r)=>r,lockResource:r=>r.bytes,freeResource(){}};
 initializeNativeFilmstripCacheLifetime(world,h);const films=createNativeFilmstripLoading(world),film=films.construct(world.allocateNativePetConstruction(0x150),null);assert.equal(films.load(film,'Fish_G1.spr'),true);const a=nativeGoldfishBowlView(createNativeActorStorage(h,world.allocateNativePetConstruction(0x3c8c),'alpo'));a.execution.field3c24=film;const rect=nativeActorRecordViews(h,a).record(0x140,16);Object.assign(rect,{field0:100,field4:200,field8:100,fieldc:200});const api=createNativeGoldfishBowl(world,(_a,_t,slot)=>{assert.equal(slot,0x28);return rect;}),play=createNativeFilmstripPlayback(world),frames=createNativeFilmstripFrames(world);let steps=0;
 for(const name of['GrabbedA','DroppedA','RestingA','FlipSplashA']){play.reset(film,0);play.selectNamed(film,name);const base=frames.find(film,name),mask=frames.find(film,name.slice(0,-1)+'M');assert.ok(base>=0&&mask>=0);while(play.step(film,rect)){const normal=frames.rectangle(film,{},film.field112),target=frames.rectangle(film,{},mask+film.field112-base),x=rect.field0-normal.field0,y=rect.field4-normal.field4;const expected={field0:target.field0+x,field4:target.field4+y,field8:target.field8+x,fieldc:target.fieldc+y};assert.deepEqual(api.playArea(a,{}),expected);assert.ok(++steps<500);}}
 assert.equal(steps,44);a.execution.field3c24=null;world.freeNativePetConstruction(a);createNativeTextureBitmap(world).destroy(film,1);exits[0]();assert.equal(h.diagnostics().heapAllocations,0);assert.equal(h.stackDiagnostics().frames,0);context.diagnostic(JSON.stringify({originalSprite:'FISH_G1',selectedGroups:4,matchingMaskFrames:steps,scope:'original art and geometry, no actor construction or admission'}));
});
