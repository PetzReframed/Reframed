import assert from 'node:assert/strict';import {spawnSync} from 'node:child_process';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage,nativeActorRecordViews,createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {initializeNativeFilmstripCache,getNativeFilmstripCache} from '../../web/petz/native-filmstrip-loading.js';
import {createNativeFilmstripCacheDestruction} from '../../web/petz/native-filmstrip-cache-destruction.js';
import {createNativeFilmstripPlayback} from '../../web/petz/native-filmstrip-playback.js';
import {createNativeApplicationSplashCrt} from '../../web/petz/native-application-splash-crt.js';
import {createNativeMiniGameSound} from '../../web/petz/native-mini-game-sound.js';
import {createNativeMiniGameSmoke} from '../../web/petz/native-mini-game-smoke.js';
import {initializeNativeMiniGamePrizeNames} from '../../web/petz/native-mini-game-initialization.js';
import {createNativeMiniGameController} from '../../web/petz/native-mini-game-controller.js';
import {createNativeObstacleCourse} from '../../web/petz/native-mini-game-obstacle-course.js';
import {createNativeObstacleCourseChildren,NATIVE_OBSTACLE_COURSE_CHILD_TABLES as C} from '../../web/petz/native-mini-game-obstacle-course-children.js';
import {NATIVE_AREA_TABLES} from '../../web/petz/native-area-construction.js';
import {NativeRandom} from '../../web/petz/goal-selection.js';
import {runNativeSynchronousTask} from '../../web/petz/native-runtime-continuation.js';
// Original Rez artwork with the real controller, game and children. The player's input is a press
// through a button's or the selector's own Host +0 RunClicks (the Shell press byte and cursor point,
// as the original reads them). The pet is an isolated record: a test sets what the pet does (its
// rectangle, whose centre is +34, its ledge +367c and its action +4b30); the browser check plays the
// course with the real pet. The local clock (GetLocalTime) advances one second every 20 updates.
// AlpoSprite::RunClicks/RunUpdate, scene admission, audio output, the prize download, the Gold Hoop
// toy module and the temple's sleeping monkey are isolated endpoints.
export const OBSTACLE_COURSE_SPRITES=['SCARBSMOKE','MONKEY','OBSTACLE_COURSE','OC_BRIDGEBUTTON','OC_POLES_BUTTON','OC_TABLE_BUTTON','OC_HOOP_BUTTON','OC_SELECTOR_BKGD'];
export const BRIDGE=0,SLALOM=1,TABLE=2,HOOP=3;
export function createOriginalObstacleCourseFixture(seed=1){
 const result=spawnSync('.venv/Scripts/python.exe',['-c',"import os,json,base64;from pathlib import Path;from server.petz.assets import PeFile;g=Path(os.environ['PETZ_GAME_DIR'])/'Resource';p=PeFile(g/'Petz 5 Rez.dll');print(json.dumps({n:base64.b64encode(p.get('SPR',n)).decode() for n in "+JSON.stringify(OBSTACLE_COURSE_SPRITES)+"}))"],{encoding:'utf8',maxBuffer:64*1024*1024});assert.equal(result.status,0,result.stderr);
 const resources=Object.fromEntries(Object.entries(JSON.parse(result.stdout)).map(([k,v])=>[k,new Uint8Array(Buffer.from(v,'base64'))]));
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(165)}),loads=[],shell={flag18:0,flag2d:1,field278:1,field38:'',field368:0,field518:{},field528:[],field52c:0,field51c:[],field520:0,field2ac:{field0:0,field4:0,field8:1024,fieldc:768},field2b0:0,field2b4:1024,field2b8:768,field288:0,field28c:0,field290:1024,field294:768,flag2da:0,flag2db:0,field2f8:0,field2fc:0},random=new NativeRandom(seed>>>0),sounds=[],prizes=[],toyCalls=[];
 const zero=(_a,n)=>new Uint8Array(n);let updates=0;const clock={hour:10,minute:20,second:5};
 const world={...heap.hostServices,...createNativeApplicationSplashCrt().hostServices,global66a094:null,global66a088:{fieldc:null},global66a098:{fieldc:null},global66a810:{field4c:null,field50:0},getShlGlobals:()=>shell,getShell:()=>shell,getScriptCallbackGlobals:()=>null,getAlpoInitializationRegistry:()=>({actors:[],count:0,minimumId:100}),getRawMemoryErrorState:()=>({}),reportRawMemoryDiagnostic(){},updateInitGasGuage(){},getNativeFilmstripStackBytes:n=>new Uint8Array(n).fill(165),getNativeFilmstripFrameStackBytes:n=>new Uint8Array(n),getNativeFilmstripCacheDestructionStackBytes:n=>new Uint8Array(n),getNativeMiniGameBaseStackBytes:zero,getNativeMiniGameInitializationStackBytes:zero,getNativeMiniGameSmokeStackBytes:zero,getNativeMiniGameControllerStackBytes:zero,getNativeMiniGameSoundStackBytes:n=>new Uint8Array(n),getNativeObstacleCourseStackBytes:zero,getNativeObstacleCourseChildStackBytes:zero,getNativeWorldFrameOutputStackBytes:n=>new Uint8Array(n),getNativeRegionAddStackBytes:(...a)=>new Uint8Array(a[a.length-1]),getNativeAreaLedgeStackBytes:n=>new Uint8Array(n),mapNativeLoadInfoId:id=>id,
  getLocalTime:bytes=>{const d=new DataView(bytes.buffer,bytes.byteOffset,16);d.setUint16(0,2026,true);d.setUint16(2,10,true);d.setUint16(6,31,true);d.setUint16(8,clock.hour,true);d.setUint16(10,clock.minute,true);d.setUint16(12,clock.second,true);d.setUint16(14,0,true);},
  findResource:(_module,name)=>{const text=typeof name==='string'?name:String.fromCharCode(...name).split('\0')[0],key=text.toUpperCase();loads.push(key);assert.ok(resources[key],key);return{bytes:resources[key]};},sizeofResource:(_m,r)=>r.bytes.length,loadResource:(_m,r)=>r,lockResource:r=>r.bytes,freeResource(){},
  registerNativeObstacleCourseChild(){},moveNativeObstacleCourseChildHere(){},registerNativeMiniGame(){},moveNativeMiniGameHere(){},registerNativeMiniGameSmoke(){},moveNativeMiniGameSmokeHere(){},
  invokeUnknownNativeObstacleCourseVirtual:(actor,table,slot,...args)=>{assert.equal(actor,area.field21c);assert.deepEqual([slot,...args],[0x2d8,1]);sleeping.push(updates);},
  // The Gold Hoop download: a toy record standing for Toyz/Gold Hoop.toy; its virtuals and Area moves are recorded.
  loadNativeObstacleCourseToy:(selector,path,flag)=>{const text=String.fromCharCode(...path).split('\0')[0];const toy=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x3c74),'alpo');toy.execution.field0={address:'GoldHoop'};toy.execution.flag365d=1;toy.execution.field3c38=null;toyCalls.push({load:[selector,text,flag]});toys.push(toy);return toy;},
  castNativeHostToyDownload:(loaded,from,to)=>{toyCalls.push({cast:[from,to]});return loaded;},
  invokeNativeObstacleCourseToyVirtual:(toy,table,slot,...args)=>{toyCalls.push({slot,args:slot===0x38?args.slice(1):args});},
  moveNativeObstacleCourseToyToArea:(toy,target)=>{assert.equal(target,area);toyCalls.push({moved:toy.execution.flag365d});},
  removeNativeObstacleCourseToyFromArea:(target,toy)=>{assert.equal(target,area);toyCalls.push({removed:true});},
  deleteNativeObstacleCourseToy:toy=>{toyCalls.push({deleted:true});deletedToys.push(toy);world.freeNativePetConstruction(toy);},
  nextRandom:()=>random.next(),playNativeMiniGameSound48c040:(_owner,out,id)=>{sounds.push(id);for(let i=0;i<5;i++)out[i]=0;},
  giveNativeMiniGamePrize:game=>{prizes.push({state:game.execution.field3c6c,passed:game.execution.field4298});createNativeMiniGameSmoke(world).setVisible(game.execution.field4278,1);}};
 const toys=[],deletedToys=[];
 initializeNativeFilmstripCache(world,heap);initializeNativeMiniGamePrizeNames(world,heap);
 const exits=[];world.registerNativeExitHandler=f=>exits.push(f);world.loadNativeMiniGameSound48ba90=()=>1;createNativeMiniGameSound(world).initialize(heap.registerStaticStorage(new Uint8Array(0x144)));
 // The one pet: an actual record with its PetzInfo statistics, rectangle (centre +34), ledge and action.
 const pet=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x4be4),'pet'),info=world.allocateNativePetConstruction(0x5bc80);heap.bytes(info).fill(0);nativeActorRecordViews(heap,pet).pointers.add(0x367c);Object.assign(pet.execution,{field0:{address:0x5b7e28},flag1c8:0,field4b64:info,field3c38:null,field367c:null,field4b30:0});
 const place=(x,y)=>Object.assign(pet.execution,{field140:x-30,field144:y-30,field148:x+30,field14c:y+30});place(160,700);
 const rows=world.allocateNativePetConstruction(4);heap.writePointer(rows,0,pet);world.global66a820={field110:rows,field114:1};
 // The temple's sleeping monkey (Sprite_SleepingMonkey) at Area +21c; the Area's ledge vector at +658.
 const areaRaw=world.allocateNativePetConstruction(0xd00);heap.bytes(areaRaw).fill(0);const areaViews=createNativeHeapRecordViews(heap,areaRaw);for(const o of[0,0x21c,0x658])areaViews.pointers.add(o);const area=areaViews.record(0,0xd00);
 const monkey=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x3c6c),'alpo');monkey.execution.field0={address:'SleepingMonkey'};area.field0=NATIVE_AREA_TABLES.root;area.field21c=monkey;area.field658=null;area.field65c=0;area.field660=0;
 const sleeping=[],controllerApi=createNativeMiniGameController(world),controller=controllerApi.construct(world.allocateNativePetConstruction(24),area),api=createNativeObstacleCourse(world),children=createNativeObstacleCourseChildren(world),play=createNativeFilmstripPlayback(world);
 const statistics=()=>{const d=new DataView(heap.bytes(info).buffer,heap.bytes(info).byteOffset);return{wins:d.getInt32(0x5bc44,true),played:d.getInt32(0x5bc48,true),knightWins:d.getInt32(0x5bc54,true),scarabWins:d.getInt32(0x5bc64,true)};};
 const buttons=game=>{const s=game.execution.field4280.execution;return[0,1,2,3].map(i=>s['field'+(0x3c64+i*4).toString(16)]);};
 const centre=a=>{const r=a.execution;return[(r.field140+r.field148)>>1,(r.field144+r.field14c)>>1];};
 // A press: the Shell's press byte and cursor point, then the selector's and each button's own Host +0
 // RunClicks in scene order; the press is released after.
 function press(game,[x,y]){Object.assign(shell,{flag2da:1,flag2db:0,field2f8:x,field2fc:y});const sel=game.execution.field4280;children.clicks(sel,()=>{});for(const b of buttons(game))if(game.execution.field4280===sel)children.clicks(b,()=>{});Object.assign(shell,{flag2da:0,flag2db:0});}
 const pressButton=(game,index)=>press(game,centre(buttons(game)[index]));
 // Scene order (AddAlpo/MoveAlpoToHere order): the selector, its buttons, the monkey, then the obstacle
 // (a slalom's poles before it).
 function sceneChildren(game){const g=game.execution,list=[g.field4280,...buttons(game),g.field4284];const o=g.field4288;if(o){if(o.execution.field0===C.slalom.root)for(let i=0;i<3;i++)list.push(o.execution['field'+(0x3c68+i*4).toString(16)]);list.push(o);}return list;}
 // One original tick: the player's input, each child's Host +8 update from the last scene child to
 // the first (Host::RunUpdate; a removed child leaves a null slot; AlpoSprite::RunUpdate itself is the
 // isolated endpoint), the Area's +324 game update, then films step and the clock advances.
 function tick(game,before){const g=game.execution;before?.();if(controller.field4!==game)return false;
  const obstacle=g.field4288,list=sceneChildren(game),obstacleParts=obstacle?list.slice(6):[];
  for(const child of list.reverse()){if(controller.field4!==game)return false;if(obstacleParts.includes(child)&&g.field4288!==obstacle)continue;
   const kind=Object.keys(C).find(k=>C[k].root===child.execution.field0);runNativeSynchronousTask(children.hostUpdateTask(child,C[kind].host,function*(){}));}
  if(controller.field4!==game)return false;api.invoke(game,g.field0,0x324);updates++;if(updates%20===0&&!clock.hold){clock.second++;if(clock.second===60){clock.second=0;clock.minute=(clock.minute+1)%60;}}if(controller.field4!==game)return false;
  for(const child of[g.field4284,g.field4278]){const film=child.execution.field3c24;if(!film)continue;const q=film.field114;if(q.field98<q.field90)play.step(film,{});}return true;}
 function run(game,until,limit=4000,before=null){let n=0;while(controller.field4===game&&!until(game.execution)&&n<limit){tick(game,before);n++;}assert.ok(n<limit,'timed out');return n;}
 function cleanup(){if(controller.field4)controllerApi.stop(controller);world.freeNativePetConstruction(controller);world.freeNativePetConstruction(rows);world.freeNativePetConstruction(info);world.freeNativePetConstruction(pet);
  // The bridge and table ledges the original leaks are freed by the port's exit handlers below; a Gold Hoop
  // still in the Area when the game was stopped explicitly is freed here.
  for(const t of toys)if(!deletedToys.includes(t))world.freeNativePetConstruction(t);if(area.field658)world.freeNativePetConstruction(area.field658);world.freeNativePetConstruction(monkey);world.freeNativePetConstruction(areaRaw);
  for(const f of exits)f();createNativeFilmstripCacheDestruction(world).destroy(getNativeFilmstripCache(world));assert.deepEqual(heap.stackDiagnostics(),{frames:0,bytes:0});assert.deepEqual(heap.diagnostics(),{heapAllocations:0,globalAllocations:0,globalLocks:0,allocatedBytes:0});}
 return{heap,world,shell,clock,resources,loads,api,children,area,controller,controllerApi,pet,info,sounds,prizes,sleeping,toyCalls,toys,statistics,tick,run,press,pressButton,buttons,centre,place,sceneChildren,get updates(){return updates;},start:()=>{controllerApi.start(controller,1);return controller.field4;},cleanup};
}
