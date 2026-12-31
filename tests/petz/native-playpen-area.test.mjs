import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {nativePlainHeapRecord} from '../../web/petz/native-actor-storage.js';
import {createNativeOberonStorage,createNativeOberonConstruction,bindNativeOberonGlobals,nativeOberonSceneReferences} from '../../web/petz/native-oberon-construction.js';
import {createNativeAreaStorage,NATIVE_AREA_TABLES} from '../../web/petz/native-area-construction.js';
import {NATIVE_REFERENCE_LINK_BASE_VTABLE} from '../../web/petz/native-reference-link.js';
import {createNativePlaypenArea,invokeNativePlaypenArea} from '../../web/petz/native-playpen-area.js';
import {NATIVE_PLAYPEN_AREA_TABLES as T,isNativePlaypenAreaTable} from '../../web/petz/native-playpen-area-tables.js';
import {createNativeAdoptionAreaLifecycle} from '../../web/petz/native-adoption-area-lifecycle.js';
import {createNativeOberonInitialization} from '../../web/petz/native-oberon-initialization.js';
import {createNativeWorldControllerDestruction} from '../../web/petz/native-world-controller-destruction.js';
import {castNativeStartupArea,castNativeStartupAlpoSprite} from '../../web/petz/native-pet-startup-world-references.js';
import {createNativeAreaWorldBoundary} from '../../web/petz/native-area-world-boundary.js';
import {createNativeAreaPermissions} from '../../web/petz/native-area-permissions.js';
import {createNativeOberonMenuBitmap} from '../../web/petz/native-oberon-menu-bitmap.js';
import {createNativeOberonAreaLoading} from '../../web/petz/native-oberon-area-loading.js';
import {createBrowserRuntimeFilesystem} from '../../web/petz/browser-runtime-filesystem.js';

// The Playpen (docs petz/world/playpen.md): Petz 4's Area_Playpen in Petz 5's Area slots.
const ansi=s=>Uint8Array.from(s+'\0',c=>c.charCodeAt(0)),text=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0)));
// The world of the special Area construction test (tests/petz/native-special-area-construction.test.mjs): a heap,
// the Host option store and an Oberon to register with.
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),options=new Map(),events=[];
 const world={...heap.hostServices,getNativeHostLoadStackBytes:n=>new Uint8Array(n).fill(0xa5),getPettingScene:()=>null,getNativeAreaConstructionScratch:()=>new Uint8Array(0x34).fill(0x7d),getScriptCallbackGlobals:()=>({field4fc:3,field278:0}),
  readNativeHostOption(_actor,key,cell){events.push(['read',key]);if(options.has(key))cell.field0=options.get(key);},
  writeNativeHostOption(_actor,key,cell){events.push(['write',key]);options.set(key,cell.field0);},
 };
 const manager=createNativeOberonStorage(heap,heap.registerStaticStorage(new Uint8Array(0x64)));bindNativeOberonGlobals(world,manager);createNativeOberonConstruction(world).construct(manager);
 return{heap,world,manager,options,events,api:createNativePlaypenArea(world)};
}
const playpen=f=>{const area=f.api.construct(f.world.allocateNativePetConstruction(0xaf4));invokeNativePlaypenArea(f.world,area,0x94);return area;};

test('the Playpen is a base Area with its own tables, named "Playpen" and registered by its RealInitArea, as Petz 4 builds it',()=>{
 const f=fixture(),raw=f.world.allocateNativePetConstruction(0xaf4),area=f.api.construct(raw),head=area.fieldae8;
 assert.equal(area.field0,T.root);assert.equal(area.field4,T.vbtable);assert.equal(head.field0,T.head);assert.equal(head.field4,head);
 assert.equal(area.field66c,31);assert.equal(area.field670,31);assert.equal(area.flag8,0);assert.equal(text(area.field32a),'');
 invokeNativePlaypenArea(f.world,area,0x94);
 assert.equal(text(area.field32a),'Playpen');assert.equal(text(area.field9),'Playpen');assert.equal(area.flag8,1);
 assert.equal(f.manager.field38,1);assert.equal(f.manager.sceneReferences[0].fieldc,area);assert.equal(head.field4,f.manager.sceneReferences[0]);
 // The Host options of its name, and the toys kept under it (Host::LoadToyz), as for every Area.
 assert.deepEqual(f.events.map(e=>e[1]),["Host Playpen's OnceOnly","Host Playpen's OnceOnly","Host Playpen's ListSize"]);
 assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('a native failure of the base Area body leaves the Playpen head unlinked; another failure keeps it',()=>{
 for(const native of [false,true]){
  const f=fixture(),raw=f.world.allocateNativePetConstruction(0xaf4),failure=Object.assign(Error('base'),native?{nativeCode:5}:{});let area;
  f.world.constructNativePlaypenAreaBase=(value,flag)=>{assert.equal(flag,0);area=value;throw failure;};
  assert.throws(()=>f.api.construct(raw),e=>e===failure);const head=area.fieldae8;
  assert.equal(head.field4,head);assert.equal(head.field0.address,native?NATIVE_REFERENCE_LINK_BASE_VTABLE.address:NATIVE_AREA_TABLES.linkHead.address);
 }
});
test('the Playpen answers the base Area slots it keeps and the window sizes of Petz 4\'s Area_Playpen',()=>{
 const shell={flag2c:1,field29c:10,field2a0:20,field2a4:1034,field2a8:762},world={getShlGlobals:()=>shell},area={field0:T.root};
 assert.equal(invokeNativePlaypenArea(world,area,0x54),2);
 for(const slot of [0x3c,0x40,0xfc])assert.equal(invokeNativePlaypenArea(world,area,slot),1,slot.toString(16));
 assert.equal(invokeNativePlaypenArea(world,area,0x44),1);shell.flag2c=0;assert.equal(invokeNativePlaypenArea(world,area,0x44),0);
 for(const slot of [0x58,0x8c,0x90])assert.equal(invokeNativePlaypenArea(world,area,slot),undefined,slot.toString(16));
 const size=(slot,w,h,...rest)=>{const a={field0:w},b={field0:h};invokeNativePlaypenArea(world,area,slot,a,b,...rest);return[a.field0,b.field0];};
 assert.deepEqual(size(0x50,0,0),[560,440],'GetMinWindowSizeAbsolute');
 assert.deepEqual(size(0x48,0,0),[560,440],'GetMinWindowSize: 560 by 440 inside a larger work area');
 shell.field2a4=410;shell.field2a8=320;assert.deepEqual(size(0x48,0,0),[400,300],'and the work area when it is smaller');
 // GetMaxWindowSize 4acac0: at most the work area. AdjustMaximizedOrigin 4acb30: the work area's corner.
 assert.deepEqual(size(0x4c,0x7fffffff,0x7fffffff),[400,300]);assert.deepEqual(size(0x4c,300,200),[300,200]);
 assert.deepEqual(size(0x60,0,0,100,100),[10,20]);
 assert.throws(()=>invokeNativePlaypenArea(world,area,0x123),/Unknown Playpen Area slot \+123/);
});
test('entering and leaving run the base Area entry and exit, with the stage hook around them',()=>{
 const events=[],area={field0:T.root},world={enterNativeArea4aefd0:a=>events.push(['enter',a]),exitNativeArea4af3c0:a=>events.push(['exit',a])};
 invokeNativePlaypenArea(world,area,0x70);invokeNativePlaypenArea(world,area,0x74);assert.deepEqual(events,[['enter',area],['exit',area]],'no host sizes the stage yet');
 world.setNativePlaypenStage=active=>events.push(['stage',active]);events.length=0;
 invokeNativePlaypenArea(world,area,0x70);invokeNativePlaypenArea(world,area,0x74);
 assert.deepEqual(events,[['stage',true],['enter',area],['exit',area],['stage',false]]);
 // The world update's scene change reaches it through the Area lifecycle dispatcher (old +74, new +70).
 events.length=0;const lifecycle=createNativeAdoptionAreaLifecycle(world);lifecycle.invoke(area,area.field0,0x74);lifecycle.invoke(area,area.field0,0x70);
 assert.deepEqual(events,[['exit',area],['stage',false],['stage',true],['enter',area]]);
});
// The base entry ends in FixSpritesOffscreen (4ce3a0); during the Playpen's entry it holds the toys kept there and the
// pets brought along to the client of the stage just applied (docs petz/world/playpen.md#a-smaller-playpen), and only
// then.
test('the Playpen\'s entry holds its toys and pets to the client of its stage; its exit does not',()=>{
 const seen=[],area={field0:T.root},world={enterNativeArea4aefd0:()=>seen.push(['enter',world.nativePlaypenResize]),exitNativeArea4af3c0:()=>seen.push(['exit',world.nativePlaypenResize])};
 invokeNativePlaypenArea(world,area,0x78);invokeNativePlaypenArea(world,area,0x7c);
 assert.deepEqual(seen,[['enter',true],['exit',false]]);
 // A failing entry does not leave the flag set.
 world.enterNativeArea4aefd0=()=>{throw Object.assign(Error('native'),{nativeCode:6});};
 assert.throws(()=>invokeNativePlaypenArea(world,area,0x78),/native/);assert.equal(world.nativePlaypenResize,false);
});
test('a start whose saved room is the Playpen enters it, as Oberon::Init 4ccac0 enters the saved room',()=>{
 const f=fixture(),area=playpen(f),entered=[];f.world.enterNativeArea4aefd0=a=>entered.push(a);f.world.getShlGlobals=()=>({field378:0,field380:[],field374:[]});
 createNativeOberonInitialization(f.world).select(f.manager,{fallback:true},ansi('Playpen'),ansi('Playpen'));
 assert.deepEqual(entered,[area]);assert.equal(f.manager.field4.fieldc,area);assert.equal(f.manager.field14.fieldc,area);
});
test('quitting in the Playpen leaves it through its exit and keeps "Playpen" as the room of the next start',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices},events=[];
 const manager=createNativeOberonStorage(heap,heap.registerStaticStorage(new Uint8Array(0x64)));world.global66a810=manager;world.global6658d0={};
 world.getNativeWorldControllerRetirementStackBytes=n=>new Uint8Array(n).fill(0xa5);
 const area=createNativeAreaStorage(heap,world.allocateNativePetConstruction(0xaf4),'area');area.field0=T.root;heap.bytes(area,0x32a,8).set(ansi('Playpen'));heap.writePointer(manager,0x10,area);
 world.exitNativeArea4af3c0=a=>{assert.equal(a,area);events.push('exit');};
 world.writeNativeShellOption477ab0=(_owner,key,bytes,size,type)=>events.push([key,text(bytes.subarray(0,size)),type]);
 world.deleteNativeWorldAreaVector4cf1f0=(_storage,count)=>{assert.equal(count,0);events.push('retire');};
 createNativeWorldControllerDestruction(world).retireWorld(manager);
 assert.deepEqual(events,['exit',["Oberon's Area",'Playpen',1],'retire']);assert.deepEqual(heap.stackDiagnostics(),{frames:0,bytes:0});
});
test('the checkpoint, the Host casts, the world boundary and the walls take the Playpen for a base Area',()=>{
 const area={field0:T.root};
 // browser-world-checkpoint.js saves every registered Area that castNativeStartupArea answers with itself.
 assert.equal(castNativeStartupArea(area,{}),area);assert.equal(castNativeStartupAlpoSprite(area,()=>assert.fail('an Area table is known')),null);
 assert.ok(isNativePlaypenAreaTable(T.root));assert.ok(!isNativePlaypenAreaTable({...T.root}),'by identity, not by a copy');
 const out={};createNativeAreaWorldBoundary({getShlGlobals:()=>({field2ac:{field0:0,field4:0,field8:1024,fieldc:742}})}).invoke(area,T.root,out);
 assert.deepEqual([out.field0,out.field4,out.field8,out.fieldc],[-200,-200,1224,942],'Area::GetWorldBoundary 4aeab0: the client and 200 more');
 assert.equal(createNativeAreaPermissions({}).invoke(area,T.root,0xec,0),0,'no climbable walls yet');
});
test('the Go To row of the Playpen gets its icon as the base Area does: \\Art\\Sprites\\Area\\Icon_Playpen.bmp',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),seen=[],area=createNativeAreaStorage(heap,heap.hostServices.allocateNativePetConstruction(0xaf4),'area');area.field0=T.root;
 const world={...heap.hostServices,getNativeOberonMenuBitmapStackBytes:n=>new Uint8Array(n),loadNativeGotoIcon45fce0:(path,library,flag)=>{seen.push([text(path),library,flag]);return null;},replaceNativeGotoIcon4601e0:()=>{},createNativeGotoIcon460110:()=>({icon:true})};
 assert.deepEqual(createNativeOberonMenuBitmap(world).icon(area,ansi('Playpen')),{icon:true});
 assert.deepEqual(seen,[['\\Art\\Sprites\\Area\\Icon_Playpen.bmp',null,1]]);assert.equal(heap.stackDiagnostics().frames,0);
});
test('LoadBackground (4ae1b0) tiles \\Resource\\Wallpaper\\<Shell +3f4>.bmp; a wallpaper it cannot load gives the Logo and the name "Logo"',()=>{
 for(const [name,missing] of [['Bricks',false],['Gone',true],['Hidden',false]]){
  const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),events=[],raw=heap.hostServices.allocateNativePetConstruction(0x600),shell=nativePlainHeapRecord(heap,raw,0,0x600,[0x518]);
  shell.field518={module:true};heap.bytes(shell,0x3f4,0x104).set(ansi(name));
  const world={...heap.hostServices,getShlGlobals:()=>shell,global668e30:heap.registerStaticStorage(new Uint8Array(0xbc)),global6696c0:14,global6696c4:0,
   constructNativeAreaBitmap434980:(p,libraries)=>{events.push(['construct',libraries]);return{film:p};},
   loadNativeAreaBitmap4361b0:(film,path,...flags)=>{events.push(['load',text(path),...flags]);if(text(path).endsWith('Gone.bmp'))throw Object.assign(Error('missing'),{nativeCode:14});return true;},
   setNativeAreaMediaBackdrop48df40:(stage,film)=>events.push(['tile',stage===world.global668e30,Boolean(film.film)]),
   destroyNativeBitmap:(film,flags)=>events.push(['destroy',flags]),
   loadNativeShellString441950:(module,id,out,size)=>{events.push(['string',module===shell.field518,id,size]);out.set(ansi('Logo'));}};
  if(name==='Hidden')world.nativeContentSwitch={has:(folder,file)=>folder==='wallpapers'&&file==='Hidden.bmp'};
  const before=heap.diagnostics().heapAllocations;invokeNativePlaypenArea(world,{field0:T.root},0x9c);
  const loads=missing?[['load','\\Resource\\Wallpaper\\Gone.bmp',0,1,1],['load','\\Resource\\Wallpaper\\Logo.bmp',0,1,1],['string',true,0x1b5a,0x104]]:[['load','\\Resource\\Wallpaper\\'+(name==='Hidden'?'Logo':name)+'.bmp',0,1,1]];
  assert.deepEqual(events,[['construct',null],...loads,['tile',true,true],['destroy',0]],name);
  assert.equal(text(heap.bytes(shell,0x3f4,0x104)),missing?'Logo':name);assert.deepEqual([world.global6696c0,world.global6696c4],missing?[0,14]:[14,0]);
  assert.equal(heap.diagnostics().heapAllocations,before,'the local filmstrip is freed');assert.equal(heap.stackDiagnostics().frames,0);
 }
});
// A custom scene named "Playpen" (port rule, docs petz/world/playpen.md): the Playpen, registered before the custom scenes
// load, keeps the name; the file stays the player's, and the check the Editor's Save and Local Files make keeps the name
// from a playscene.
test('a custom scene file named Playpen is not loaded beside the Playpen, and no playscene can take the name',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),put=(b,s)=>b.set(ansi(s));
 const world={...heap.hostServices,getNativeOberonAreaLoadingStackBytes:n=>new Uint8Array(n).fill(0xcc),getShlGlobals:()=>({field378:0}),global66a57c:0,global66a800:{field0:{address:0x5ac808}}},alloc=n=>world.allocateNativePetConstruction(n);
 const manager=createNativeOberonStorage(heap,alloc(0x64));world.global66a810=manager;
 const refs=nativeOberonSceneReferences(manager.field34=alloc(16)),area=alloc(0x400);put(heap.bytes(area,0x32a,50),'Playpen');refs[0].fieldc=area;manager.field38=1;
 const list=alloc(0x228),rows=alloc(2*0x208);heap.writePointer(list,4,rows);['Playpen.env','Garden.env'].forEach((name,i)=>put(heap.bytes(rows,i*0x208,260),name));world.global66a360=list;world.global66a368=2;
 const loaded=[];world.invokeNativeOberonAreaApplicationVirtual=(_application,_table,slot,name)=>{assert.equal(slot,0x98);loaded.push(text(heap.bytes(name)));};
 createNativeOberonAreaLoading(world).load(manager);assert.deepEqual(loaded,['Garden']);
 const fs=createBrowserRuntimeFilesystem({files:[],directories:['C:\\Petz','C:\\Petz\\Resource','C:\\Petz\\Resource\\Area'],currentDirectory:'C:\\Petz'});
 for(const name of ['Playpen.env','playpen.ENV','PLAYPENtrn.env'])assert.equal(fs.isReadOnlyPlayscenePath('C:\\Petz\\Resource\\Area\\'+name),true,name);
 for(const name of ['Playpen Two.env','My Playpen.env'])assert.equal(fs.isReadOnlyPlayscenePath('C:\\Petz\\Resource\\Area\\'+name),false,name);
 assert.equal(fs.isReadOnlyPlayscenePath('C:\\Petz\\Resource\\Playpen.env'),false,'a playscene lives in the Area folder');
});
// The same name in another letter case (port addition in 4ce860, docs petz/world/playpen.md#a-playscene-named-playpen):
// the byte-exact search passes over "Playpen" alone, so the load itself leaves out every other case of the name.
test('a custom scene named Playpen in another letter case is not loaded either; a longer name is',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),put=(b,s)=>b.set(ansi(s));
 const world={...heap.hostServices,getNativeOberonAreaLoadingStackBytes:n=>new Uint8Array(n).fill(0xcc),getShlGlobals:()=>({field378:0}),global66a57c:0,global66a800:{field0:{address:0x5ac808}}},alloc=n=>world.allocateNativePetConstruction(n);
 const manager=createNativeOberonStorage(heap,alloc(0x64));world.global66a810=manager;
 const refs=nativeOberonSceneReferences(manager.field34=alloc(16)),area=alloc(0x400);put(heap.bytes(area,0x32a,50),'Playpen');refs[0].fieldc=area;manager.field38=1;
 const files=['playpen.env','PLAYPEN.env','PlayPen.env','Garden.env','Playpens.env','Play pen.env'];
 const list=alloc(0x228),rows=alloc(files.length*0x208);heap.writePointer(list,4,rows);files.forEach((name,i)=>put(heap.bytes(rows,i*0x208,260),name));world.global66a360=list;world.global66a368=files.length;
 const loaded=[];world.invokeNativeOberonAreaApplicationVirtual=(_application,_table,slot,name)=>{assert.equal(slot,0x98);loaded.push(text(heap.bytes(name)));};
 createNativeOberonAreaLoading(world).load(manager);assert.deepEqual(loaded,['Garden','Playpens','Play pen']);
});
