import assert from 'node:assert/strict';import {spawnSync} from 'node:child_process';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {initializeNativeFilmstripCache,getNativeFilmstripCache} from '../../web/petz/native-filmstrip-loading.js';
import {createNativeFilmstripCacheDestruction} from '../../web/petz/native-filmstrip-cache-destruction.js';
import {createNativeFilmstripPlayback} from '../../web/petz/native-filmstrip-playback.js';
import {createNativeApplicationSplashCrt} from '../../web/petz/native-application-splash-crt.js';
import {createNativeMiniGameSound} from '../../web/petz/native-mini-game-sound.js';
import {initializeNativeMiniGamePrizeNames} from '../../web/petz/native-mini-game-initialization.js';
import {createNativeMiniGameController} from '../../web/petz/native-mini-game-controller.js';
import {createNativeMrBonez} from '../../web/petz/native-mini-game-mr-bonez.js';
import {createNativeMrBonezChildren} from '../../web/petz/native-mini-game-mr-bonez-children.js';
import {NATIVE_CURSOR_TABLES} from '../../web/petz/native-cursor-construction.js';
import {NATIVE_AREA_TABLES} from '../../web/petz/native-area-construction.js';
import {NativeRandom} from '../../web/petz/goal-selection.js';
import {runNativeSynchronousTask} from '../../web/petz/native-runtime-continuation.js';
// Original Rez artwork and the real controller, game and children. The borrowed
// pet's rectangle is the only input adapter; the local clock advances one second
// per 20 updates (the original's update rate); scene admission, audio output,
// toy-prize download and the Area's sleeping Mr Bonez are isolated endpoints.
export const MR_BONEZ_SPRITES=['SCARBSMOKE','MRBONEZ','MRBONEZ_TILES','MRBONEZ_NOTES'];
export function createOriginalMrBonezFixture(seed=1){
 const result=spawnSync('.venv/Scripts/python.exe',['-c',"import os,json,base64;from pathlib import Path;from server.petz.assets import PeFile;g=Path(os.environ['PETZ_GAME_DIR'])/'Resource';p=PeFile(g/'Petz 5 Rez.dll');print(json.dumps({n:base64.b64encode(p.get('SPR',n)).decode() for n in "+JSON.stringify(MR_BONEZ_SPRITES)+"}))"],{encoding:'utf8',maxBuffer:32*1024*1024});assert.equal(result.status,0,result.stderr);
 const resources=Object.fromEntries(Object.entries(JSON.parse(result.stdout)).map(([k,v])=>[k,new Uint8Array(Buffer.from(v,'base64'))]));
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(165)}),loads=[],shell={flag18:0,flag2d:1,field278:1,field38:'',field368:0,field518:{},field528:[],field52c:0,field51c:[],field520:0,field2ac:{field0:0,field4:0,field8:1024,fieldc:768},field2b0:0,field2b4:1024,field2b8:768,field288:0,field28c:0,field290:1024,field294:768},random=new NativeRandom(seed>>>0),sounds=[],prizes=[],shown=[];
 const zero=(_a,n)=>new Uint8Array(n);let updates=0;
 const world={...heap.hostServices,...createNativeApplicationSplashCrt().hostServices,global66a094:null,global66a810:{field4c:null,field50:0},getShlGlobals:()=>shell,getShell:()=>shell,getScriptCallbackGlobals:()=>null,getAlpoInitializationRegistry:()=>({actors:[],count:0,minimumId:100}),getRawMemoryErrorState:()=>({}),reportRawMemoryDiagnostic(){},updateInitGasGuage(){},getNativeFilmstripStackBytes:n=>new Uint8Array(n).fill(165),getNativeFilmstripFrameStackBytes:n=>new Uint8Array(n),getNativeFilmstripCacheDestructionStackBytes:n=>new Uint8Array(n),getNativeMiniGameBaseStackBytes:zero,getNativeMiniGameInitializationStackBytes:zero,getNativeMiniGameSmokeStackBytes:zero,getNativeMiniGameControllerStackBytes:zero,getNativeMiniGameSoundStackBytes:n=>new Uint8Array(n),getNativeMrBonezStackBytes:zero,getNativeMrBonezChildStackBytes:zero,getNativeWorldFrameOutputStackBytes:n=>new Uint8Array(n),getNativeRegionAddStackBytes:(...a)=>new Uint8Array(a[a.length-1]),mapNativeLoadInfoId:id=>id,
  findResource:(_module,name)=>{const text=typeof name==='string'?name:String.fromCharCode(...name).split('\0')[0],key=text.toUpperCase();loads.push(key);assert.ok(resources[key],key);return{bytes:resources[key]};},sizeofResource:(_m,r)=>r.bytes.length,loadResource:(_m,r)=>r,lockResource:r=>r.bytes,freeResource(){},
  registerNativeMrBonezChild(){},moveNativeMrBonezChildHere(){},registerNativeMiniGame(){},moveNativeMiniGameHere(){},registerNativeMiniGameSmoke(){},moveNativeMiniGameSmokeHere(){},
  getLocalTime:bytes=>{const d=new DataView(bytes.buffer,bytes.byteOffset,16),seconds=Math.floor(updates/20);bytes.fill(0);d.setUint16(0,2026,true);d.setUint16(2,10,true);d.setUint16(6,31,true);d.setUint16(8,12,true);d.setUint16(10,Math.floor(seconds/60)%60,true);d.setUint16(12,seconds%60,true);},
  invokeUnknownNativeMrBonezVirtual:(actor,table,slot,...args)=>{assert.equal(actor,area.field21c);assert.deepEqual([slot,...args],[0x2d8,1]);sleeping.push(updates);},
  nextRandom:()=>random.next(),playNativeMiniGameSound48c040:(_owner,out,id)=>{sounds.push(id);for(let i=0;i<5;i++)out[i]=0;},giveNativeMiniGamePrize:game=>{prizes.push({state:game.execution.field3c6c,round:game.execution.field4288});}};
 initializeNativeFilmstripCache(world,heap);initializeNativeMiniGamePrizeNames(world,heap);
 const exits=[];world.registerNativeExitHandler=f=>exits.push(f);world.loadNativeMiniGameSound48ba90=()=>1;createNativeMiniGameSound(world).initialize(heap.registerStaticStorage(new Uint8Array(0x144)));
 // The one admitted pet and the cursor sprite: actual records with their own rectangles.
 const pet=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x4be4),'pet'),info=world.allocateNativePetConstruction(0x5bc80);heap.bytes(info).fill(0);Object.assign(pet.execution,{field0:{address:0x5b7e28},flag1c8:0,field4b64:info,field3c38:null,field140:480,field144:260,field148:540,field14c:320});
 const cursor=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x3cdc),'alpo');Object.assign(cursor.execution,{field0:NATIVE_CURSOR_TABLES.root,field140:2000,field144:2000,field148:2001,field14c:2001});world.global66a338=cursor;world.getCursorSprite=()=>cursor;
 const rows=world.allocateNativePetConstruction(4);heap.writePointer(rows,0,pet);world.global66a820={field110:rows,field114:1};
 // The Haunted Mansion's sleeping Mr Bonez at Area +21c: the game's stop (5910d0) shows it again.
 const sleeping=[],area={field0:NATIVE_AREA_TABLES.root,field21c:{execution:{field0:{address:'SleepingMrBonez'}}}},controllerApi=createNativeMiniGameController(world),controller=controllerApi.construct(world.allocateNativePetConstruction(24),area),api=createNativeMrBonez(world),children=createNativeMrBonezChildren(world),play=createNativeFilmstripPlayback(world);
 const statistics=()=>{const d=new DataView(heap.bytes(info).buffer,heap.bytes(info).byteOffset);return{wins:d.getInt32(0x5bc4c,true),played:d.getInt32(0x5bc50,true),scarabWins:d.getInt32(0x5bc64,true),scarabPlayed:d.getInt32(0x5bc68,true)};};
 const tiles=game=>[0,1,2,3,4,5].map(i=>game.execution['field'+(0x42a4+i*4).toString(16)]);
 function sceneChildren(game){const s=game.execution;return[...tiles(game),s.field42c0,s.field42bc];}
 // One original tick: the Area's +324 game update, then each child's Host +8 update in scene
 // order (AlpoSprite::RunUpdate itself is the isolated scene endpoint), then films step. A player
 // watches the tiles: a tile that lights up is the next colour of the shown sequence.
 let lit=new Set();
 function tick(game,before){const g=game.execution,round=g.field4288;api.invoke(game,g.field0,0x324);updates++;if(controller.field4!==game)return false;
  const now=new Set(tiles(game).filter(t=>t.execution.flag3c64&255).map(t=>t.execution.field3c60));for(const colour of now)if(!lit.has(colour))shown.push({round,colour});lit=now;
  before?.();for(const child of sceneChildren(game))runNativeSynchronousTask(children.hostUpdateTask(child,child.execution.field3430.field0,function*(){}));
  for(const child of[...sceneChildren(game),g.field4278]){const film=child.execution.field3c24;if(!film)continue;const q=film.field114;if(q.field98<q.field90)play.step(film,{});}return true;}
 // Place the pet's centre on a point (the original reads the pet's +34 centre point).
 const place=(x,y)=>Object.assign(pet.execution,{field140:x-30,field144:y-30,field148:x+30,field14c:y+30});
 const tileCentre=colour=>{const r=[[356,400,454,442],[590,645,766,745],[275,645,424,745],[60,500,172,560],[563,400,680,442],[836,500,980,560]][colour];return[(r[0]+r[2])>>1,(r[1]+r[3])>>1];};
 function cleanup(){if(controller.field4)controllerApi.stop(controller);world.freeNativePetConstruction(controller);world.freeNativePetConstruction(rows);world.freeNativePetConstruction(info);world.freeNativePetConstruction(pet);world.freeNativePetConstruction(cursor);for(const f of exits)f();createNativeFilmstripCacheDestruction(world).destroy(getNativeFilmstripCache(world));assert.deepEqual(heap.stackDiagnostics(),{frames:0,bytes:0});assert.deepEqual(heap.diagnostics(),{heapAllocations:0,globalAllocations:0,globalLocks:0,allocatedBytes:0});}
 return{heap,world,shell,resources,loads,api,children,area,controller,controllerApi,pet,cursor,info,sounds,prizes,shown,sleeping,statistics,tick,tiles,place,tileCentre,sceneChildren,get updates(){return updates;},start:()=>{controllerApi.start(controller,3);return controller.field4;},cleanup};
}
