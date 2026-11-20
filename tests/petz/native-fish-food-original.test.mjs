import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {NativeRandom,nativeTimerRandomSeed} from '../../web/petz/goal-selection.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage,nativeActorRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeFilmstripLoading} from '../../web/petz/native-filmstrip-loading.js';
import {initializeNativeFilmstripCacheLifetime} from '../../web/petz/native-filmstrip-cache-destruction.js';
import {createNativeFilmstripPlayback} from '../../web/petz/native-filmstrip-playback.js';
import {createNativeTextureBitmap} from '../../web/petz/native-texture-bitmap.js';
import {createNativeApplicationSplashCrt} from '../../web/petz/native-application-splash-crt.js';
import {createNativeFishFood,NATIVE_FISH_FOOD} from '../../web/petz/native-fish-food.js';
import {nativeGoldfishBowlView} from '../../web/petz/native-goldfish-bowl.js';
import {nativeGoldfishInterface,nativeGoldfishInterfaceTable,NATIVE_GOLDFISH_MODULE} from '../../web/petz/native-goldfish-interface.js';

// Selected held-cursor/overlap boundaries isolate real Food animation and the
// real borrowed FishInterface. These records are not factory/gameplay evidence.
test('original Food film advances turnover, repeated feeding, reverse and dropped recovery with the actual FishInterface',context=>{
 const loaded=spawnSync('.venv/Scripts/python.exe',['-c',"from pathlib import Path;import base64;from server.petz.assets import PeFile;from tools.petz.assets.source import game_file;print(base64.b64encode(PeFile(game_file('Resource/Toyz/Fish Food.toy')).get('SPR','FOOD_F1')).decode())"],{encoding:'utf8',maxBuffer:2*1024*1024});assert.equal(loaded.status,0,loaded.stderr);
 const bytes=new Uint8Array(Buffer.from(loaded.stdout.trim(),'base64')),heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),resource={},exits=[],cursor={},sounds=[],random=new NativeRandom(nativeTimerRandomSeed(Date.now()>>>0));
 const world={nextRandom:()=>random.next(),...heap.hostServices,...createNativeApplicationSplashCrt().hostServices,registerNativeExitHandler:f=>exits.push(f),getShlGlobals:()=>({flag18:0,field38:'',field518:resource,field528:[],field52c:0,field51c:[],field520:0}),getRawMemoryErrorState:()=>({}),updateInitGasGuage(){},getNativeFilmstripStackBytes:n=>new Uint8Array(n),getNativeFilmstripCacheDestructionStackBytes:n=>new Uint8Array(n),getNativeFishFoodStackBytes:(_a,n)=>new Uint8Array(n).fill(0xa5),findResource:()=>({bytes}),sizeofResource:(_m,r)=>r.bytes.length,loadResource:(_m,r)=>r,lockResource:r=>r.bytes,freeResource(){},global66a810:{field4:{fieldc:{}}},getNativeCursorSprite4ba5a0:()=>cursor};
 initializeNativeFilmstripCacheLifetime(world,heap);const films=createNativeFilmstripLoading(world),film=films.construct(world.allocateNativePetConstruction(0x150),null);assert.equal(films.load(film,'Food_F1.spr'),true);
 const food=createNativeActorStorage(heap,world.allocateNativePetConstruction(NATIVE_FISH_FOOD.size),'alpo'),bowl=nativeGoldfishBowlView(world.allocateNativePetConstruction(0x3c8c)),fish=world.allocateNativePetConstruction(0x3db4),rect=nativeActorRecordViews(heap,food).record(0x140,16),bowlRect={field0:-200,field4:0,field8:200,fieldc:200};
 food.execution.field0={module:NATIVE_FISH_FOOD};food.execution.field3c24=film;bowl.execution.field0={module:NATIVE_GOLDFISH_MODULE};bowl.execution.field3c7c=fish;const member=nativeGoldfishInterface(bowl);member.field0=nativeGoldfishInterfaceTable(NATIVE_GOLDFISH_MODULE);heap.bytes(fish,0x3d9c,1)[0]=0;
 let overlap=true,steps=0,updates=0,refreshes=0;const seen=new Set(),frames=new Set(),play=createNativeFilmstripPlayback(world);
 world.castNativeFishFoodInterface=a=>a===bowl?member:null;
 world.enumerateNativeFishFoodScene=(_scene,out)=>{if(!overlap)return 0;world.freeNativePetConstruction(out.field0);out.field0=world.allocateNativePetConstruction(4);out.field4=out.field8=1;heap.writePointer(out.field0,0,bowl);return 1;};
 const api=createNativeFishFood(world,(a,_table,slot,...args)=>{if(slot===0x21c)return cursor;if(slot===0x20)return 1;if(slot===0x18c){assert.equal(args[0],2);return 52;}if(slot===0x28)return a===food?rect:bowlRect;if(slot===0x3c){args[0].field0=0;args[0].field4=0;return args[0];}if(slot===0x2a4){sounds.push(args[1]);return args[0];}if(slot===0x1f8){refreshes++;return;}assert.fail('unexpected slot '+slot.toString(16));});api.beforePublish(food);api.tail(food);
 Object.assign(rect,{field0:0,field4:0,field8:50,fieldc:50});play.selectNamed(film,'GrabbedA');
 const group=()=>String.fromCharCode(...film.field10.subarray(0,film.field10.indexOf(0)));
 const advance=()=>{api.runUpdate(food,()=>{if(play.step(film,rect)){steps++;frames.add(film.field112);}});updates++;seen.add(group());};
 while(sounds.length<2&&updates<300)advance();assert.equal(sounds.length,2);assert.ok(sounds.every(n=>n>=2&&n<=4));assert.equal(heap.bytes(fish,0x3d9c,1)[0],1);assert.equal(food.execution.flag3c68,1);assert.ok(seen.has('FeedStart')&&seen.has('Feed'),JSON.stringify([...seen]));
 overlap=false;while(food.execution.flag3c68&&updates<600)advance();assert.equal(food.execution.flag3c68,0);assert.equal(heap.bytes(fish,0x3d9c,1)[0],0);while(film.field114.field90>film.field114.field98&&updates<600)advance();assert.ok(seen.has('FeedStop'));assert.equal(group(),'GrabbedA');
 api.dropped(food);while(film.field114.field90>film.field114.field98&&updates<800)advance();assert.ok(seen.has('DroppedA'));assert.equal(group(),'RestingA');assert.ok(frames.size>10);assert.equal(refreshes,updates);assert.equal(heap.stackDiagnostics().frames,0);
 food.execution.field3c24=null;bowl.execution.field3c7c=null;for(const owner of[food,bowl,fish])world.freeNativePetConstruction(owner);createNativeTextureBitmap(world).destroy(film,1);exits[0]();assert.equal(heap.diagnostics().heapAllocations,0);assert.equal(heap.stackDiagnostics().frames,0);
 context.diagnostic(JSON.stringify({originalSprite:'FOOD_F1',updates,steps,distinctFrames:frames.size,groups:[...seen],soundEvents:sounds.length,scope:'selected held/overlap boundaries; actual film progression and FishInterface; no factory, audio playback or natural feeding claim'}));
});
