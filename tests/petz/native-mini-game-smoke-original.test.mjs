import test from 'node:test';import assert from 'node:assert/strict';import {spawnSync} from 'node:child_process';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {initializeNativeFilmstripCache} from '../../web/petz/native-filmstrip-loading.js';
import {createNativeFilmstripFrames} from '../../web/petz/native-filmstrip-frames.js';
import {createNativeFilmstripPlayback} from '../../web/petz/native-filmstrip-playback.js';
import {createNativeMiniGameBase} from '../../web/petz/native-mini-game-base.js';
import {createNativeMiniGameInitialization,initializeNativeMiniGamePrizeNames} from '../../web/petz/native-mini-game-initialization.js';
import {NATIVE_AREA_TABLES} from '../../web/petz/native-area-construction.js';
import {authoredNativeFilmstripGroups} from './authored-native-filmstrip.js';

// Actual common owners/SPR playback. Admission and abstract game virtuals are
// isolated endpoints; this does not claim an initialized individual mini-game.
function playSmoke(resource){
 let loads=0,releases=0;
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(165)}),shell={flag18:0,flag2d:1,field278:1,field38:'',field368:0,field518:{},field528:[],field52c:0,field51c:[],field520:0},world={...heap.hostServices,global66a094:null,global66a810:{field4c:null,field50:0},getShlGlobals:()=>shell,getScriptCallbackGlobals:()=>null,getAlpoInitializationRegistry:()=>({actors:[],count:0,minimumId:100}),getRawMemoryErrorState:()=>({}),reportRawMemoryDiagnostic(){},updateInitGasGuage(){},getNativeFilmstripStackBytes:n=>new Uint8Array(n).fill(165),getNativeMiniGameBaseStackBytes:(_a,n)=>new Uint8Array(n).fill(165),getNativeMiniGameSmokeStackBytes:(_a,n)=>new Uint8Array(n).fill(165),getNativeMiniGameInitializationStackBytes:(_a,n)=>new Uint8Array(n).fill(165),mapNativeLoadInfoId:id=>id,
  findResource:(_module,name)=>{const key=typeof name==='string'?name:String.fromCharCode(...name).split('\0')[0];assert.equal(key.toUpperCase(),'SCARBSMOKE');return{bytes:resource};},
  sizeofResource:(_m,r)=>r.bytes.length,loadResource:(_m,r)=>{loads++;return r;},lockResource:r=>r.bytes,freeResource(){releases++;},
  registerNativeMiniGame(){},moveNativeMiniGameHere(){},registerNativeMiniGameSmoke(){},moveNativeMiniGameSmokeHere(){},
  invokeNativeMiniGameInitializationVirtual:(_a,_t,slot)=>assert.ok([0x1f4,0x304].includes(slot))};
 initializeNativeFilmstripCache(world,heap);
 initializeNativeMiniGamePrizeNames(world,heap);
 const base=createNativeMiniGameBase(world),actor=base.construct(world.allocateNativePetConstruction(0x428c),{});
 actor.execution.field3c64={field0:NATIVE_AREA_TABLES.root};
 assert.equal(createNativeMiniGameInitialization(world).initialize(actor),1);
 const child=actor.execution.field4278,s=child.execution,film=s.field3c24,shared=film.field148;
 assert.deepEqual([s.field3692,s.field3694,s.field3b6c,s.flag3b78,s.flag3c60],[209,4000,20000,1,0]);
 assert.equal(String.fromCharCode(...s.field3696).split('\0')[0],'ToyPuffSmoke');
 const group=createNativeFilmstripFrames(world).find(film,'smokeanim');
 assert.ok(group>=0);
 assert.equal(film.field114.words[0],group);
 assert.deepEqual([loads,releases],[1,1]);

 const playback=createNativeFilmstripPlayback(world),rect={field0:0,field4:0,field8:0,fieldc:0},visited=[];
 let updates=0;
 while(film.field114.field90>film.field114.field98){
  assert.ok(updates<1000);
  if(playback.step(film,rect))visited.push([film.field112,rect.field0,rect.field4,rect.field8,rect.fieldc]);
  updates++;
 }
 assert.equal(playback.step(film,rect),false);
 assert.equal(actor.execution.field4270,53+11);
 const before=heap.diagnostics().heapAllocations;
 base.deleteActor(actor);
 assert.throws(()=>heap.bytes(child));
 assert.throws(()=>heap.bytes(actor));
 assert.deepEqual([shared.field0,shared.field88],[0,0]);
 assert.ok(heap.diagnostics().heapAllocations<before);
 assert.deepEqual([heap.stackDiagnostics().frames,heap.diagnostics().globalAllocations,heap.diagnostics().globalLocks],[0,0,0]);
 return {visited,updates,remainingFilmCacheAllocations:heap.diagnostics().heapAllocations};
}

test('authored MiniGame smoke plays its named strip and retires with its owner',()=>{
 const frame=(left,top,width,height)=>({left,top,width,height});
 const {visited,updates}=playSmoke(authoredNativeFilmstripGroups([
  ['Idle',[frame(0,0,1,1)]],
  ['smokeanim',[frame(-2,-1,4,2),frame(-4,-2,8,4),frame(-3,-3,6,6)]],
 ]));
 assert.equal(updates,3);
 assert.deepEqual(visited,[[1,-2,-1,2,1],[2,-4,-2,4,2],[3,-3,-3,3,3]]);
});

test('original ScarbSmoke resource loads through common initialization, animates and retires with its MiniGame owner',{skip:!process.env.PETZ_GAME_DIR},context=>{
 const p=spawnSync(process.env.PETZ_TEST_PYTHON??'.venv/Scripts/python.exe',['-c',"import os,json,base64;from pathlib import Path;from server.petz.assets import PeFile;p=PeFile(Path(os.environ['PETZ_GAME_DIR'])/'Resource/Petz 5 Rez.dll');print(json.dumps(base64.b64encode(p.get('SPR','SCARBSMOKE')).decode()))"],{encoding:'utf8',maxBuffer:1024*1024});
 assert.equal(p.status,0,p.error?.message??p.stderr);
 const resource=new Uint8Array(Buffer.from(JSON.parse(p.stdout),'base64'));
 const {visited,updates,remainingFilmCacheAllocations}=playSmoke(resource),frames=new Set(visited.map(([index])=>index)).size;
 assert.ok(frames>1);
 context.diagnostic(JSON.stringify({ordinaryFilmUpdates:updates,frames,borrowedPrizeNames:53,abstractGameAndAdmissionEndpointsIsolated:true,remainingFilmCacheAllocations}));
});
