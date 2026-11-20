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
import {createNativeScarabCrunch} from '../../web/petz/native-mini-game-scarab-crunch.js';
import {createNativeScarabCrunchChildren} from '../../web/petz/native-mini-game-scarab-crunch-children.js';
import {NATIVE_CURSOR_TABLES} from '../../web/petz/native-cursor-construction.js';
import {NATIVE_AREA_TABLES} from '../../web/petz/native-area-construction.js';
import {NativeRandom} from '../../web/petz/goal-selection.js';
import {runNativeSynchronousTask} from '../../web/petz/native-runtime-continuation.js';
// Original Rez/Arabia artwork and the real controller, game and children. The
// borrowed pet and cursor rectangles are the only input adapter; scene
// admission, audio output and toy-prize download are isolated endpoints.
export const SCARAB_CRUNCH_SPRITES=['SCARBSMOKE','COBRA','SCARAB','SCARABCRUNCH_UI_BACKGROUND','SCARABCRUNCH_UI_BUTTON','VASE1','VASE2','VASE3','VASE4'];
export function createOriginalScarabCrunchFixture(seed=1){
 const result=spawnSync('.venv/Scripts/python.exe',['-c',"import os,json,base64;from pathlib import Path;from server.petz.assets import PeFile;g=Path(os.environ['PETZ_GAME_DIR'])/'Resource';p=PeFile(g/'Petz 5 Rez.dll');a=PeFile(g/'Area/Arabia.env');r={n:base64.b64encode(p.get('SPR',n)).decode() for n in "+JSON.stringify(SCARAB_CRUNCH_SPRITES)+"};r['VASELIDS']=base64.b64encode(a.get('SPR','VASELIDS')).decode();print(json.dumps(r))"],{encoding:'utf8',maxBuffer:32*1024*1024});assert.equal(result.status,0,result.stderr);
 const resources=Object.fromEntries(Object.entries(JSON.parse(result.stdout)).map(([k,v])=>[k,new Uint8Array(Buffer.from(v,'base64'))]));
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(165)}),loads=[],shell={flag18:0,flag2d:1,field278:1,field38:'',field368:0,field518:{},field528:[],field52c:0,field51c:[],field520:0,field2ac:{field0:0,field4:0,field8:1024,fieldc:768},field2b0:0,field2b4:1024,field2b8:768,field288:0,field28c:0,field290:1024,field294:768},random=new NativeRandom(seed>>>0),sounds=[],prizes=[];
 const zero=(_a,n)=>new Uint8Array(n);
 const world={...heap.hostServices,...createNativeApplicationSplashCrt().hostServices,global66a094:null,global66a810:{field4c:null,field50:0},getShlGlobals:()=>shell,getShell:()=>shell,getScriptCallbackGlobals:()=>null,getAlpoInitializationRegistry:()=>({actors:[],count:0,minimumId:100}),getRawMemoryErrorState:()=>({}),reportRawMemoryDiagnostic(){},updateInitGasGuage(){},getNativeFilmstripStackBytes:n=>new Uint8Array(n).fill(165),getNativeFilmstripFrameStackBytes:n=>new Uint8Array(n),getNativeFilmstripCacheDestructionStackBytes:n=>new Uint8Array(n),getNativeMiniGameBaseStackBytes:zero,getNativeMiniGameInitializationStackBytes:zero,getNativeMiniGameSmokeStackBytes:zero,getNativeMiniGameControllerStackBytes:zero,getNativeMiniGameSoundStackBytes:n=>new Uint8Array(n),getNativeScarabCrunchStackBytes:zero,getNativeScarabCrunchChildStackBytes:zero,getNativeArabiaVaseLidStackBytes:zero,getNativeWorldFrameOutputStackBytes:n=>new Uint8Array(n),getNativeRegionAddStackBytes:(...a)=>new Uint8Array(a[a.length-1]),mapNativeLoadInfoId:id=>id,
  findResource:(_module,name)=>{const text=typeof name==='string'?name:String.fromCharCode(...name).split('\0')[0],key=text.toUpperCase();loads.push(key);assert.ok(resources[key],key);return{bytes:resources[key]};},sizeofResource:(_m,r)=>r.bytes.length,loadResource:(_m,r)=>r,lockResource:r=>r.bytes,freeResource(){},
  registerNativeScarabCrunchChild(){},moveNativeScarabCrunchChildHere(){},registerNativeArabiaVaseLid(){},moveNativeArabiaVaseLidHere(){},registerNativeMiniGame(){},moveNativeMiniGameHere(){},registerNativeMiniGameSmoke(){},moveNativeMiniGameSmokeHere(){},
  nextRandom:()=>random.next(),playNativeMiniGameSound48c040:(_owner,out,id)=>{sounds.push(id);for(let i=0;i<5;i++)out[i]=0;},giveNativeMiniGamePrize:game=>{prizes.push({state:game.execution.field3c6c,caught:game.execution.field4280.execution.field3c7c,misses:game.execution.field42bc});}};
 initializeNativeFilmstripCache(world,heap);initializeNativeMiniGamePrizeNames(world,heap);
 const exits=[];world.registerNativeExitHandler=f=>exits.push(f);world.loadNativeMiniGameSound48ba90=()=>1;createNativeMiniGameSound(world).initialize(heap.registerStaticStorage(new Uint8Array(0x144)));
 // The one admitted pet and the cursor sprite: actual records with their own rectangles.
 const pet=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x4be4),'pet'),info=world.allocateNativePetConstruction(0x5bc80);heap.bytes(info).fill(0);Object.assign(pet.execution,{field0:{address:0x5b7e28},flag1c8:0,field4b64:info,field3c38:null,field140:0,field144:0,field148:10,field14c:10});
 const cursor=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x3cdc),'alpo');Object.assign(cursor.execution,{field0:NATIVE_CURSOR_TABLES.root,field140:2000,field144:2000,field148:2001,field14c:2001});world.global66a338=cursor;world.getCursorSprite=()=>cursor;
 const rows=world.allocateNativePetConstruction(4);heap.writePointer(rows,0,pet);world.global66a820={field110:rows,field114:1};
 const area={field0:NATIVE_AREA_TABLES.root},controllerApi=createNativeMiniGameController(world),controller=controllerApi.construct(world.allocateNativePetConstruction(24),area),api=createNativeScarabCrunch(world),children=createNativeScarabCrunchChildren(world),play=createNativeFilmstripPlayback(world);
 const statistics=()=>{const d=new DataView(heap.bytes(info).buffer,heap.bytes(info).byteOffset);return{wins:d.getInt32(0x5bc64,true),played:d.getInt32(0x5bc68,true),prairieWins:d.getInt32(0x5bc5c,true),prairiePlayed:d.getInt32(0x5bc60,true)};};
 // One original tick: the Area's +324 game update, then each live child's Host +8 update in
 // scene order (AlpoSprite::RunUpdate itself is the isolated scene endpoint), then films step.
 const smokes=new Set();
 function sceneChildren(game){const s=game.execution,list=[];for(let o=0x4284;o<=0x42b4;o+=4)list.push(s['field'+o.toString(16)]);for(let o=0x42a4;o<0x42b4;o+=4){const smoke=s['field'+o.toString(16)].execution.field3c74;if(smoke)list.push(smoke);}const d=s.field4280.execution;for(let o=0x3c60;o<=0x3c78;o+=4)list.push(d['field'+o.toString(16)]);list.push(s.field4278);return list;}
 function tick(game,before){const g=game.execution;for(let o=0x42a4;o<0x42b4;o+=4){const smoke=g['field'+o.toString(16)]?.execution.field3c74;if(smoke)smokes.add(smoke);}api.invoke(game,g.field0,0x324);if(controller.field4!==game)return false;before?.();for(const child of sceneChildren(game)){const kind=child.execution.field0;if(kind===g.field4278.execution.field0||kind?.address===0x5c53f0)continue;runNativeSynchronousTask(children.hostUpdateTask(child,child.execution.field3430.field0,function*(){}));}
  for(let o=0x42a4;o<0x42b4;o+=4){const smoke=g['field'+o.toString(16)].execution.field3c74;if(smoke)smokes.add(smoke);}
  for(const child of[...sceneChildren(game),game]){const film=child.execution.field3c24;if(!film)continue;const q=film.field114;if(q.field98<q.field90)play.step(film,{});}return true;}
 // Catch smokes outlive their Scarab (587600 does not delete +3c74); the Area's exit owns them.
 const alive=a=>{try{heap.bytes(a);return true;}catch(e){if(!/freed/.test(e.message))throw e;return false;}};
 function cleanup(){if(controller.field4)controllerApi.stop(controller);for(const smoke of smokes)if(alive(smoke))children.invoke(smoke,smoke.execution.field0,0,1);world.freeNativePetConstruction(controller);world.freeNativePetConstruction(rows);world.freeNativePetConstruction(info);world.freeNativePetConstruction(pet);world.freeNativePetConstruction(cursor);for(const f of exits)f();createNativeFilmstripCacheDestruction(world).destroy(getNativeFilmstripCache(world));assert.deepEqual(heap.stackDiagnostics(),{frames:0,bytes:0});assert.deepEqual(heap.diagnostics(),{heapAllocations:0,globalAllocations:0,globalLocks:0,allocatedBytes:0});}
 return{heap,world,shell,resources,loads,api,children,area,controller,controllerApi,pet,cursor,info,sounds,prizes,statistics,tick,sceneChildren,smokes,alive,start:()=>{controllerApi.start(controller,4);return controller.field4;},cleanup};
}
