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
import {createNativeMrKnight} from '../../web/petz/native-mini-game-mr-knight.js';
import {createNativeMrKnightChildren} from '../../web/petz/native-mini-game-mr-knight-children.js';
import {NATIVE_AREA_TABLES} from '../../web/petz/native-area-construction.js';
import {NativeRandom} from '../../web/petz/goal-selection.js';
import {runNativeSynchronousTask} from '../../web/petz/native-runtime-continuation.js';
// Original Rez artwork and the real controller, game and children. A press on a button
// sprite through its own Host +0 RunClicks is the player's only input (the Shell press
// bytes and cursor point, as the original reads them); AlpoSprite::RunClicks, scene
// admission, audio output, toy-prize download and the castle's sleeping knight are
// isolated endpoints.
export const MR_KNIGHT_SPRITES=['SCARBSMOKE','KNIGHT','KNIGHT_ARM','KNIGHT_HEAD','MRKNIGHT_BLUE','MRKNIGHT_RED','MRKNIGHT_SCOREBOARD','PAPER','ROCK','SCISSOR'];
export const ROCK=1,PAPER=2,SCISSORS=3;
export function createOriginalMrKnightFixture(seed=1){
 const result=spawnSync('.venv/Scripts/python.exe',['-c',"import os,json,base64;from pathlib import Path;from server.petz.assets import PeFile;g=Path(os.environ['PETZ_GAME_DIR'])/'Resource';p=PeFile(g/'Petz 5 Rez.dll');print(json.dumps({n:base64.b64encode(p.get('SPR',n)).decode() for n in "+JSON.stringify(MR_KNIGHT_SPRITES)+"}))"],{encoding:'utf8',maxBuffer:32*1024*1024});assert.equal(result.status,0,result.stderr);
 const resources=Object.fromEntries(Object.entries(JSON.parse(result.stdout)).map(([k,v])=>[k,new Uint8Array(Buffer.from(v,'base64'))]));
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(165)}),loads=[],shell={flag18:0,flag2d:1,field278:1,field38:'',field368:0,field518:{},field528:[],field52c:0,field51c:[],field520:0,field2ac:{field0:0,field4:0,field8:1024,fieldc:768},field2b0:0,field2b4:1024,field2b8:768,field288:0,field28c:0,field290:1024,field294:768,flag2da:0,flag2db:0,field2f8:0,field2fc:0},random=new NativeRandom(seed>>>0),sounds=[],prizes=[];
 const zero=(_a,n)=>new Uint8Array(n);let updates=0;
 const world={...heap.hostServices,...createNativeApplicationSplashCrt().hostServices,global66a094:null,global66a088:{fieldc:null},global66a098:{fieldc:null},global66a810:{field4c:null,field50:0},getShlGlobals:()=>shell,getShell:()=>shell,getScriptCallbackGlobals:()=>null,getAlpoInitializationRegistry:()=>({actors:[],count:0,minimumId:100}),getRawMemoryErrorState:()=>({}),reportRawMemoryDiagnostic(){},updateInitGasGuage(){},getNativeFilmstripStackBytes:n=>new Uint8Array(n).fill(165),getNativeFilmstripFrameStackBytes:n=>new Uint8Array(n),getNativeFilmstripCacheDestructionStackBytes:n=>new Uint8Array(n),getNativeMiniGameBaseStackBytes:zero,getNativeMiniGameInitializationStackBytes:zero,getNativeMiniGameSmokeStackBytes:zero,getNativeMiniGameControllerStackBytes:zero,getNativeMiniGameSoundStackBytes:n=>new Uint8Array(n),getNativeMrKnightStackBytes:zero,getNativeMrKnightChildStackBytes:zero,getNativeWorldFrameOutputStackBytes:n=>new Uint8Array(n),getNativeRegionAddStackBytes:(...a)=>new Uint8Array(a[a.length-1]),mapNativeLoadInfoId:id=>id,
  findResource:(_module,name)=>{const text=typeof name==='string'?name:String.fromCharCode(...name).split('\0')[0],key=text.toUpperCase();loads.push(key);assert.ok(resources[key],key);return{bytes:resources[key]};},sizeofResource:(_m,r)=>r.bytes.length,loadResource:(_m,r)=>r,lockResource:r=>r.bytes,freeResource(){},
  registerNativeMrKnightChild(){},moveNativeMrKnightChildHere(){},registerNativeMiniGame(){},moveNativeMiniGameHere(){},registerNativeMiniGameSmoke(){},moveNativeMiniGameSmokeHere(){},
  invokeUnknownNativeMrKnightVirtual:(actor,table,slot,...args)=>{assert.equal(actor,area.field21c);assert.deepEqual([slot,...args],[0x2d8,1]);sleeping.push(updates);},
  nextRandom:()=>random.next(),playNativeMiniGameSound48c040:(_owner,out,id)=>{sounds.push(id);for(let i=0;i<5;i++)out[i]=0;},giveNativeMiniGamePrize:game=>{prizes.push({state:game.execution.field3c6c,player:game.execution.field42b8,knight:game.execution.field42bc});}};
 initializeNativeFilmstripCache(world,heap);initializeNativeMiniGamePrizeNames(world,heap);
 const exits=[];world.registerNativeExitHandler=f=>exits.push(f);world.loadNativeMiniGameSound48ba90=()=>1;createNativeMiniGameSound(world).initialize(heap.registerStaticStorage(new Uint8Array(0x144)));
 // The one admitted pet: an actual record with its PetzInfo statistics.
 const pet=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x4be4),'pet'),info=world.allocateNativePetConstruction(0x5bc80);heap.bytes(info).fill(0);Object.assign(pet.execution,{field0:{address:0x5b7e28},flag1c8:0,field4b64:info,field3c38:null,field140:480,field144:260,field148:540,field14c:320});
 const rows=world.allocateNativePetConstruction(4);heap.writePointer(rows,0,pet);world.global66a820={field110:rows,field114:1};
 // The Fantasy Castle's sleeping knight (Sprite_Armor) at Area +21c: the game's stop (5910d0) shows it again.
 const sleeping=[],area={field0:NATIVE_AREA_TABLES.root,field21c:{execution:{field0:{address:'SleepingKnight'}}}},controllerApi=createNativeMiniGameController(world),controller=controllerApi.construct(world.allocateNativePetConstruction(24),area),api=createNativeMrKnight(world),children=createNativeMrKnightChildren(world),play=createNativeFilmstripPlayback(world);
 const statistics=()=>{const d=new DataView(heap.bytes(info).buffer,heap.bytes(info).byteOffset);return{wins:d.getInt32(0x5bc54,true),played:d.getInt32(0x5bc58,true),bonezWins:d.getInt32(0x5bc4c,true),scarabWins:d.getInt32(0x5bc64,true)};};
 const field=(s,o)=>s['field'+o.toString(16)];
 const buttons=game=>{const s=game.execution;return{[ROCK]:s.field42a8,[PAPER]:s.field42ac,[SCISSORS]:s.field42a4};};
 const marks=game=>{const s=game.execution;return{blue:[0,1,2].map(i=>field(s,0x428c+i*4)),red:[0,1,2].map(i=>field(s,0x4298+i*4))};};
 function sceneChildren(game){const s=game.execution,m=marks(game);return[s.field4280,s.field4284,s.field4288,s.field42a8,s.field42ac,s.field42a4,s.field42b0,...m.blue,...m.red];}
 // A press on a button: the Shell's fresh-press bytes and cursor point at the button's centre, then
 // every button's own Host +0 RunClicks (58c830/58cb80/58cef0) in scene order; the press is released after.
 function press(game,choice){const r=buttons(game)[choice].execution;Object.assign(shell,{flag2da:1,flag2db:0,field2f8:(r.field140+r.field148)>>1,field2fc:(r.field144+r.field14c)>>1});
  for(const b of Object.values(buttons(game)))children.clicks(b,()=>{});Object.assign(shell,{flag2da:0,flag2db:0});}
 // One original tick: the player's input, the Area's +324 game update, then each child's Host +8
 // update (AlpoSprite::RunUpdate itself is the isolated scene endpoint), then films step.
 function tick(game,before){const g=game.execution;before?.();if(controller.field4!==game)return false;api.invoke(game,g.field0,0x324);updates++;if(controller.field4!==game)return false;
  for(const child of sceneChildren(game))runNativeSynchronousTask(children.hostUpdateTask(child,child.execution.field3430.field0,function*(){}));
  for(const child of[...sceneChildren(game),g.field4278]){const film=child.execution.field3c24;if(!film)continue;const q=film.field114;if(q.field98<q.field90)play.step(film,{});}return true;}
 function cleanup(){if(controller.field4)controllerApi.stop(controller);world.freeNativePetConstruction(controller);world.freeNativePetConstruction(rows);world.freeNativePetConstruction(info);world.freeNativePetConstruction(pet);for(const f of exits)f();createNativeFilmstripCacheDestruction(world).destroy(getNativeFilmstripCache(world));assert.deepEqual(heap.stackDiagnostics(),{frames:0,bytes:0});assert.deepEqual(heap.diagnostics(),{heapAllocations:0,globalAllocations:0,globalLocks:0,allocatedBytes:0});}
 return{heap,world,shell,resources,loads,api,children,area,controller,controllerApi,pet,info,sounds,prizes,sleeping,statistics,tick,press,buttons,marks,sceneChildren,get updates(){return updates;},start:()=>{controllerApi.start(controller,7);return controller.field4;},cleanup};
}
