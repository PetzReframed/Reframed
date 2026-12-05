import {nativeSnowSceneTables,NATIVE_SNOW_SCENE_MODULE_SHA256} from '../../web/petz/native-snow-scene-construction.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeOberonStorage,createNativeOberonConstruction,bindNativeOberonGlobals,nativeOberonSceneReferences} from '../../web/petz/native-oberon-construction.js';
import {createNativeOberonInitialization} from '../../web/petz/native-oberon-initialization.js';
import {createNativeAreaStorage} from '../../web/petz/native-area-construction.js';
import {NATIVE_DOWNLOAD_AREA_TABLES} from '../../web/petz/native-download-area-construction.js';
import {nativeEditorAreaTables} from '../../web/petz/native-editor-area-construction.js';
import {nativeFamilyRoomTables,NATIVE_FAMILY_ROOM_MODULE_SHA256} from '../../web/petz/native-family-room-construction.js';
import {registerNativeSceneAreaTables} from '../../web/petz/native-scene-area-tables.js';

const bytes=s=>Uint8Array.from([...s].map(c=>c.charCodeAt(0)).concat(0));
const text=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0)));
function scene(name){const head={};head.field4=head;head.field8=head;return{field0:{name},field4:{field4:0x10},field14:head,field32a:bytes(name)};}
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),events=[],exits=[];
 const world={...heap.hostServices,registerNativeExitHandler:f=>exits.push(f),getPettingScene:()=>null};
 const manager=createNativeOberonStorage(heap,heap.registerStaticStorage(new Uint8Array(0x64)));bindNativeOberonGlobals(world,manager);createNativeOberonConstruction(world).initialize();
 const fallback=scene('Family Room'),adoption=scene('Adoption Center'),editor=scene('Editor'),other=scene('Beach');
 const shell={field378:0,field380:[],field374:[]};world.getShlGlobals=()=>shell;
 const rows=values=>{const raw=world.allocateNativePetConstruction(values.length*16),refs=nativeOberonSceneReferences(raw);values.forEach((value,i)=>{refs[i].fieldc=value;});manager.field34=raw;manager.field38=values.length;return refs;};
 rows([fallback,adoption,editor,other]);
 world.invokeNativeOberonAreaVirtual=(area,table,slot)=>events.push(['virtual',area,table,slot]);world.global6696c0=19;
 Object.assign(world,{
  getNativeOberonInitializationStackBytes:n=>new Uint8Array(n).fill(0xa5),
  getNativeOberonAreaRequestStackBytes:n=>new Uint8Array(n).fill(0xa5),
  startNativeOberonCrib:()=>events.push(['crib']),startNativeOberonCase:()=>events.push(['case']),startNativeOberonHart:()=>events.push(['hart']),
  constructNativeOberonCursor:(raw,flag)=>{assert.equal(flag,1);assert.ok(raw.every(x=>x===0));events.push(['cursor-construct',raw]);return{raw};},
  initializeNativeOberonCursor:(actor,id)=>events.push(['cursor-init',actor,id]),
  constructNativeOberonBanner4b3d10:(raw,flag)=>{assert.equal(flag,1);events.push(['banner-construct',raw]);return{raw};},
  initializeNativeOberonBanner4b3f10:(actor,id)=>events.push(['banner-init',actor,id]),
  constructNativeOberonUtility:(raw,flag)=>{assert.equal(flag,1);events.push(['utility-construct',raw]);return{raw};},
  initializeNativeOberonUtility:(actor,id,name)=>events.push(['utility-init',actor,id,text(name)]),
  mapNativeLoadInfoId:id=>{events.push(['unique',id]);return 1007;},
  loadNativeOberonArea463600:(type,path,selector)=>{events.push(['load',type,path,selector]);return path.includes('Family Room')?fallback:path.includes('Adoption')?adoption:editor;},
  castNativeOberonDownloadArea:(area,from,to)=>{assert.equal(from,'XDownload');assert.equal(to,'Area');return area;},
  constructNativeOberonScreenSaver4b2580:(raw,flag)=>{assert.equal(raw.length,0xb34);assert.equal(flag,1);return scene('ScreenSaver');},
  constructNativeOberonTransitory4ccef6:raw=>{assert.equal(raw.length,0xb08);return scene('Transitory');},
  constructNativeOberonPlaypen:raw=>{assert.equal(raw.length,0xaf4);events.push(['playpen']);return scene('Playpen');}, //port addition: a base Area's size
  loadNativeOberonAreas4ce860:m=>{assert.equal(m,manager);events.push(['catalog']);},
  buildNativeOberonGotoMenu408db0:owner=>{assert.equal(owner,world.global658868);events.push(['menu']);},
  readNativeOberonAreaOption478100:(owner,key,out,n,flag)=>{assert.equal(key,"Oberon's Area");assert.equal(n,256);assert.equal(flag,0);assert.equal(text(out),'Family Room');assert.ok(out.subarray(12).every(x=>x===0));events.push(['option']);out.set(bytes('Beach'));return 1;},
 });
 return{heap,world,manager,events,rows,shell,fallback,other,adoption,editor,ops:createNativeOberonInitialization(world)};
}
test('startup preserves original actor order, global publication, area loads and saved-scene activation',()=>{
 const f=fixture();f.ops.initialize(f.manager);
 // The port's Playpen is built and initialized after the Desktop area, before the custom scenes load (the catalog).
 assert.deepEqual(f.events.map(e=>e[0]),['crib','case','hart','cursor-construct','unique','cursor-init','banner-construct','unique','banner-init','utility-construct','unique','utility-init','load','load','load','virtual','virtual','playpen','virtual','catalog','menu','option','virtual']);
 assert.deepEqual(f.events.filter(e=>e[0]==='load').map(e=>e.slice(1)),[...['Family Room','Adoption Center','Editor'].map(name=>[4,`\\Resource\\Area\\${name}.env`,0])]);
 assert.equal(f.world.global66a800,f.editor);assert.equal(f.manager.field4.fieldc,f.other);assert.equal(f.manager.field14.fieldc,f.other);
 assert.deepEqual(f.events.filter(e=>e[0]==='virtual').map(e=>e[3]),[0x94,0x94,0x94,0x70]);
 assert.equal(text(f.events.filter(e=>e[0]==='virtual')[2][1].field32a),'Playpen');
 assert.equal(f.events.find(e=>e[0]==='utility-init')[3],'Empty');assert.equal(f.heap.stackDiagnostics().frames,0);
 assert.equal(f.other.field14.field4,f.manager.field14);assert.equal(f.manager.field14.field4,f.manager.field4);assert.equal(f.manager.field4.field4,f.other.field14);
});
test('ID callbacks may replace published globals before their initializers reload them',()=>{
 const f=fixture(),replacement={id:'live cursor'};let calls=0;
 f.world.mapNativeLoadInfoId=()=>{if(++calls===1)f.world.global66a338=replacement;return calls+1000;};
 f.ops.initialize(f.manager);assert.deepEqual(f.events.find(e=>e[0]==='cursor-init').slice(1),[replacement,1001]);
});
test('saved nursery always uses Family Room even after successful locale translation',()=>{
 const f=fixture(),crib=scene('Crib');f.rows([crib]);f.shell.field378=1;f.shell.field380=['NURSERY'];f.shell.field374=['Crib'];
 f.world.readNativeOberonAreaOption478100=(_o,_k,out)=>out.set(bytes('Nursery'));
 f.ops.initialize(f.manager);assert.equal(f.manager.field4.fieldc,f.fallback);assert.equal(f.events.at(-1)[1],f.fallback);
});
test('scene selection is case sensitive, skips holes and falls back when no matching name exists',()=>{
 for(const values of [[null,scene('beach')],[],[null]]){const f=fixture();f.rows(values);f.ops.select(f.manager,f.fallback,bytes('Beach'),bytes('Beach'));assert.equal(f.manager.field14.fieldc,f.fallback);}
});

test('SetArea translates the requested name and changes pending ownership without activation or current-scene mutation',()=>{
 const f=fixture();f.ops.assign(f.manager.field4,f.fallback);f.shell.field378=1;f.shell.field380=['STRAND'];f.shell.field374=['Beach'];
 assert.equal(f.ops.request(f.manager,'strand'),f.other);assert.equal(f.manager.field4.fieldc,f.fallback);assert.equal(f.manager.field14.fieldc,f.other);assert.equal(f.events.length,0);
 assert.equal(f.ops.request(f.manager,'beach'),null);assert.equal(f.other.field14.field4,f.other.field14);assert.equal(f.manager.field14.fieldc,null);assert.equal(f.manager.field4.fieldc,f.fallback);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('SetArea reports each request result to the page loading indicator after the queue is assigned',()=>{
 const f=fixture(),seen=[];f.ops.assign(f.manager.field4,f.fallback);f.shell.field378=1;f.shell.field380=['STRAND'];f.shell.field374=['Beach'];
 f.world.nativeSceneRequested=scene=>seen.push([scene,f.manager.field14.fieldc,f.heap.stackDiagnostics().frames]);
 assert.equal(f.ops.request(f.manager,'strand'),f.other);assert.equal(f.ops.request(f.manager,'beach'),null);
 assert.deepEqual(seen,[[f.other,f.other,0],[null,null,0]]);
});

function travelScene(name,canonical=name){
 const area=scene(name);area.field0=registerNativeSceneAreaTables(canonical,{root:{},download:{},banner:{}}).root;return area;
}

test('skip travel intros follows all five restored aliases and reads the toggle on each queued request',()=>{
 for(const [requested,canonical,destinationName]of[
  ['ArabiaTrn','ArabiaTrn','Arabia'],['CircusTrn','Gypsy CircusTrn','Circus'],
  ['Snow SceneTrn','Snow SceneTrn','Snow Scene'],['South SeasTrn','South Seas IslandTrn','South Seas'],
  ['Wild WestTrn','Wild WestTrn','Wild West'],
 ]){
  const f=fixture(),intro=travelScene(canonical),destination=travelScene(destinationName),seen=[];
  f.world.restoredRoomSet={};f.world.nativeGameplay={skipTravelIntros:false};
  f.rows([null,intro,destination,f.fallback]);f.ops.assign(f.manager.field4,f.fallback);
  const observe=kind=>selected=>seen.push([kind,selected,f.manager.field14.fieldc,f.manager.field4.fieldc,f.heap.stackDiagnostics().frames]);
  f.world.nativePetNameTags={sceneRequested:observe('tags')};f.world.nativeSceneRequested=observe('page');
  let previous=null;
  for(const enabled of[false,true,false]){
   f.world.nativeGameplay.skipTravelIntros=enabled;seen.length=0;
   const expected=enabled?destination:intro;
   assert.equal(f.ops.request(f.manager,requested),expected,`${requested}, skip=${enabled}`);
   assert.equal(f.manager.field14.fieldc,expected);assert.equal(f.manager.field4.fieldc,f.fallback);
   assert.deepEqual(seen,[['tags',expected,expected,f.fallback,0],['page',expected,expected,f.fallback,0]]);
   if(previous!==null)assert.equal(previous.field14.field4,previous.field14,'the previous pending scene reference detaches');
   previous=expected;
   assert.deepEqual(f.events,[],'requesting travel must not activate or exit a scene');
   assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
  }
 }
});

test('skip travel intros keeps the canonical introduction when its final destination is absent',()=>{
 const f=fixture(),intro=travelScene('Gypsy CircusTrn'),seen=[];
 f.world.restoredRoomSet={};f.world.nativeGameplay={skipTravelIntros:true};f.rows([null,intro]);
 f.ops.assign(f.manager.field4,f.fallback);f.world.nativeSceneRequested=selected=>seen.push([selected,f.manager.field14.fieldc]);
 assert.equal(f.ops.request(f.manager,'CircusTrn'),intro);
 assert.equal(f.manager.field14.fieldc,intro);assert.equal(f.manager.field4.fieldc,f.fallback);
 assert.deepEqual(seen,[[intro,intro]]);assert.deepEqual(f.events,[]);
 assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});

test('skip travel intros does not infer a transition from a custom scene name ending in Trn',()=>{
 for(const custom of[scene('CustomTrn'),travelScene('CustomTrn','Beach')]){
  const f=fixture(),destination=scene('Custom');f.world.restoredRoomSet={};f.world.nativeGameplay={skipTravelIntros:true};
  f.rows([custom,destination]);f.ops.assign(f.manager.field4,f.fallback);
  assert.equal(f.ops.request(f.manager,'CustomTrn'),custom);
  assert.equal(f.manager.field14.fieldc,custom);assert.equal(f.manager.field4.fieldc,f.fallback);
  assert.deepEqual(f.events,[]);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
 }
});

test('skip travel intros resolves a localized request before restored and destination name aliases',()=>{
 const f=fixture(),intro=travelScene('Gypsy CircusTrn'),destination=travelScene('Circus'),seen=[];
 f.world.restoredRoomSet={};f.world.nativeGameplay={skipTravelIntros:true};f.rows([intro,destination]);
 f.shell.field378=1;f.shell.field380=['VOYAGE DU CIRQUE'];f.shell.field374=['CircusTrn'];
 f.ops.assign(f.manager.field4,f.fallback);f.world.nativeSceneRequested=selected=>seen.push(selected);
 assert.equal(f.ops.request(f.manager,'Voyage du Cirque'),destination);
 assert.equal(f.manager.field14.fieldc,destination);assert.equal(f.manager.field4.fieldc,f.fallback);
 assert.deepEqual(seen,[destination]);assert.deepEqual(f.events,[]);
 assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});

test('SetArea skips holes, captures search count/backing, and reloads the selected pointer from the live vector',()=>{
 const f=fixture(),matching=scene('Beach');f.rows([null,matching]);Object.defineProperty(matching,'field32a',{get(){f.rows([null,f.adoption]);return bytes('Beach');}});
 assert.equal(f.ops.request(f.manager,'Beach'),f.adoption);assert.equal(f.manager.field14.fieldc,f.adoption);f.rows([]);assert.equal(f.ops.request(f.manager,'Beach'),null);assert.equal(f.adoption.field14.field4,f.adoption.field14);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('SetArea returns the live pending pointer after its captured reference-link callback and unwinds native errors',()=>{
 const f=fixture();f.manager.field14.field0={foreign:true};f.world.invokeNativeOberonSceneReferenceVirtual=(ref,table,slot,head)=>{assert.equal(slot,4);assert.equal(head,f.other.field14);ref.fieldc=f.adoption;};assert.equal(f.ops.request(f.manager,'Beach'),f.adoption);
 f.world.invokeNativeOberonSceneReferenceVirtual=()=>{throw Object.assign(Error('native link'),{nativeCode:9});};assert.throws(()=>f.ops.request(f.manager,'Beach'),e=>e.nativeCode===9);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('selection scans captured backing but reloads manager vector after the first matching name',()=>{
 const f=fixture(),matching=scene('Beach');f.rows([matching]);
 Object.defineProperty(matching,'field32a',{get(){f.rows([f.adoption]);return bytes('Beach');}});
 f.ops.select(f.manager,f.fallback,bytes('Beach'),bytes('Beach'));assert.equal(f.manager.field4.fieldc,f.adoption);
});
test('native selected-area failure detaches both refs, preserves error history and activates fallback once',()=>{
 const f=fixture();f.world.invokeNativeOberonAreaVirtual=(area,_table,slot)=>{assert.equal(slot,0x70);f.events.push(['enter',area]);if(area===f.other){f.world.global6696c0=73;throw Object.assign(Error('native activation'),{nativeCode:9});}};
 f.ops.select(f.manager,f.fallback,bytes('Beach'),bytes('Beach'));
 assert.deepEqual(f.events.map(e=>e[1]),[f.other,f.fallback]);assert.equal(f.world.global6696c4,73);assert.equal(f.world.global6696c0,0);
 assert.equal(f.other.field14.field4,f.other.field14);assert.equal(f.manager.field4.fieldc,f.fallback);assert.equal(f.manager.field14.fieldc,f.fallback);
});
test('host errors and fallback activation failures propagate without a second attempt',()=>{
 for(const native of [false,true]){const f=fixture(),error=Object.assign(Error('activation'),native?{nativeCode:8}:{});let calls=0;f.world.invokeNativeOberonAreaVirtual=()=>{calls++;throw error;};
  if(native)f.rows([]);assert.throws(()=>f.ops.select(f.manager,f.fallback,bytes('Beach'),bytes('Beach')),e=>e===error);assert.equal(calls,1);assert.equal(f.world.global6696c0,19);
 }
});
test('constructor native unwind frees only unfinished root; initializer failure retains published actor',()=>{
 for(const constructing of [false,true]){const f=fixture(),error=Object.assign(Error('cursor'),{nativeCode:8}),freed=[],free=f.world.freeNativePetConstruction;f.world.freeNativePetConstruction=p=>{freed.push(p);free(p);};
  f.world[constructing?'constructNativeOberonCursor':'initializeNativeOberonCursor']=()=>{throw error;};
  assert.throws(()=>f.ops.initialize(f.manager),e=>e===error);assert.equal(freed.length,Number(constructing));assert.equal(f.heap.stackDiagnostics().frames,0);assert.ok(!f.events.some(e=>e[0]==='banner-construct'));
  if(!constructing)assert.ok(f.heap.bytes(f.world.global66a338.raw));
 }
});
test('failed Area cast reports exact path/code and throws the live diagnostic error before publishing editor',()=>{
 const f=fixture(),error={};let loaded=0;f.world.castNativeOberonDownloadArea=area=>++loaded===2?null:area;f.world.getRawMemoryErrorState=()=>error;
 f.world.reportRawMemoryDiagnostic=(...args)=>{assert.deepEqual(args,[0x63ac58,0x6497f0,0x2f8,6]);assert.equal(error.parameter,'\\Resource\\Area\\Adoption Center.env');assert.equal(error.code,6);error.code=91;};
 assert.throws(()=>f.ops.initialize(f.manager),e=>e.nativeCode===91);assert.equal(f.world.global66a800,undefined);assert.equal(f.heap.stackDiagnostics().frames,0);assert.ok(!f.events.some(e=>e[0]==='catalog'));
});
test('translation captures CRT import while observing live source/target/count and preserves trailing bytes',()=>{
 const f=fixture(),out=new Uint8Array(256).fill(0xa5);out.set(bytes('display'));f.shell.field378=2;f.shell.field380=['a','b'];f.shell.field374=['wrong','Beach'];const seen=[];
 f.world.compareNativeAreaNames=function(left,right){assert.equal(this,f.world);seen.push([left,right]);f.world.compareNativeAreaNames=()=>{throw Error('reloaded');};if(right==='a'){f.shell.field380=['a','changed'];return 1;}f.shell.field374[1]='Found';return 0;};
 assert.equal(f.ops.translate(f.shell,out),1);assert.deepEqual(seen,[['display','a'],['display','changed']]);assert.equal(text(out),'Found');assert.equal(out[8],0xa5);
 assert.equal(f.ops.translate(f.shell,null),0);
});
test('download RTTI recovers the actual shared Area owner and rejects foreign captured tables',()=>{
 const f=fixture();
 for(const [size,layout,tables] of [[0xcc8,'circus',nativeCircusAreaTables({container:'Area/Circus.env',sha256:NATIVE_CIRCUS_MODULE_SHA256})],[0xcf4,'snowScene',nativeSnowSceneTables({container:'Area/Snow Scene.env',sha256:NATIVE_SNOW_SCENE_MODULE_SHA256})],[0x102c,'editor',nativeEditorAreaTables({container:'Area/Editor.env',sha256:'7b0584743d79996b72d035d32c6709caa25522cc533efd23267b2387a0c7c7ba'})],[0xc78,'download',NATIVE_DOWNLOAD_AREA_TABLES],[0xc8c,'familyRoom',nativeFamilyRoomTables({container:'Area/Family Room.env',sha256:NATIVE_FAMILY_ROOM_MODULE_SHA256})]]){
  const raw=f.world.allocateNativePetConstruction(size),area=createNativeAreaStorage(f.heap,raw,layout);area.field0=tables.root;area.fieldae8.field0=tables.download;
  assert.equal(f.ops.castDownload(area.fieldae8),area);assert.equal(f.heap.owner(area),raw);
  area.fieldae8.field0={address:0x123450};assert.throws(()=>f.ops.castDownload(area.fieldae8),/castUnknownNativeOberonDownloadArea/);
 }
 assert.equal(f.ops.castDownload(null),null);assert.throws(()=>f.ops.castDownload({field0:NATIVE_DOWNLOAD_AREA_TABLES.download}),/castUnknownNativeOberonDownloadArea/);
});
import {nativeCircusAreaTables,NATIVE_CIRCUS_MODULE_SHA256} from '../../web/petz/native-circus-area-construction.js';
