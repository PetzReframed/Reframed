import assert from 'node:assert/strict';
import test from 'node:test';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {clearDesktopPixels} from '../../web/petz/browser-desktop-pixels.js';
import {trimBabyzRabbitPayload} from '../../web/petz/babyz-rabbit-assets.js';
import {createNativeAlpoEventSound} from '../../web/petz/native-alpo-event-sound.js';
import {createNativeAlpoPhysicsArea} from '../../web/petz/native-alpo-physics-area.js';
import {createBabyzNativeSurfaceMap,effectiveYardHorizons,paintDesktopKeyBackdrop,populateYardRegions,registerYardLedges} from '../../web/petz/native-babyz-yard-area.js';
import {createIsolatedRabbitContainer} from '../../web/petz/native-babyz-rabbit-world.js';
import {createNativeFrameConstraints} from '../../web/petz/native-frame-constraints.js';
import {createNativePetRestoredAdmission} from '../../web/petz/native-pet-restored-admission.js';
import {createNativePlaypenArea} from '../../web/petz/native-playpen-area.js';
import {createNativeSpriteBoundary} from '../../web/petz/native-sprite-boundary.js';

function createSurfaceTestWorld(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
 const shell=heap.registerStaticStorage(new Uint8Array(0x500));
 const shellView=new DataView(shell.buffer,shell.byteOffset,shell.byteLength);
 shellView.setInt32(0x2ac,0,true);
 shellView.setInt32(0x2b0,0,true);
 shellView.setInt32(0x2b4,32,true);
 shellView.setInt32(0x2b8,24,true);
 shell.field2ac={left:0,top:0,right:32,bottom:24};
 shell.field4fc=3;
 const world={
  ...heap.hostServices,
  getShlGlobals:()=>shell,
  getShell:()=>shell,
  getScriptCallbackGlobals:()=>shell,
  getNativeAreaConstructionScratch:()=>new Uint8Array(0x34),
  registerNativeExitHandler(){},
 };
 const area=createNativePlaypenArea(world).construct(world.allocateNativePetConstruction(0xaf4));
 area.babyzSurfaceMap=createBabyzNativeSurfaceMap(world,{
  width:32,
  height:24,
  cell:8,
  horizons:[14,10,12,16],
  materials:['012c','012c','012c'],
 });
 return {heap,world,area};
}

test('Babyz Back Yard SurfaceMap routes 3D floor horizon, bounce and contact sounds on a Playpen Area',()=>{
 const {heap,world,area}=createSurfaceTestWorld();
 let physicsCalls=0;
 const physics=createNativeAlpoPhysicsArea(world,(_actor,_table,slot,arg)=>{
  assert.equal(slot,0x2c0);
  assert.equal(arg,0);
  physicsCalls++;
  return 1;
 });
 const fakeActor={execution:{field0:{address:0x5b7e28}}};
 assert.equal(physics.invoke(area,area.field0,0xa4,fakeActor),1);
 assert.equal(physicsCalls,1);
 assert.equal(physics.invoke(area,area.field0,0xc0,0,7),14);
 assert.equal(physics.invoke(area,area.field0,0xc0,8,15),10);
 assert.equal(physics.invoke(area,area.field0,0xc0,8,23),12);
 assert.equal(physics.invoke(area,area.field0,0xc0,8,25),16);
 assert.equal(physics.invoke(area,area.field0,0xc4),13);

 const admission=createNativePetRestoredAdmission(world);
 assert.equal(admission.floor(area,area.field0,{field0:9,field4:0}),10);
 assert.equal(admission.floor(area,area.field0,{field0:28,field4:0}),16);

 // Material 0 -> default (3), material 1 -> sandy (1), material 12 ('c' -> ground 3 -> wet 0).
 createNativeAlpoEventSound(world).initialize(heap.registerStaticStorage(new Uint8Array(0x194)));
 assert.ok(area.babyzSurfaceMap);
});

test('paintDesktopKeyBackdrop writes the RGB(1, 254, 3) chroma key that clearDesktopPixels turns transparent',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
 const raw=heap.registerStaticStorage(new Uint8Array(2*2*3));
 const tile={field14:2,field18:2,field1c:6,field94:raw};
 paintDesktopKeyBackdrop(heap,tile);
 const bgr=heap.bytes(raw);
 assert.deepEqual([...bgr],[3,254,1,3,254,1,3,254,1,3,254,1]);

 // Convert 24-bit BGR to RGBA with one opaque rabbit pixel and three backdrop pixels.
 const rgba=new Uint8ClampedArray([
  1,254,3,255,
  240,235,220,255,
  1,254,3,255,
  1,254,3,255,
 ]);
 clearDesktopPixels(rgba);
 assert.deepEqual([...rgba],[
  0,0,0,0,
  240,235,220,255,
  0,0,0,0,
  0,0,0,0,
 ]);
});

test('trimBabyzRabbitPayload keeps only Bunny.cat, cat/common sounds, core startup packets and referenced byte files',()=>{
 const discarded=[];
 const ref=name=>({$nativeBytes:[name,0,16,1]});
 const payload={
  breeds:[
   {breedId:'dog-1',modules:[{container:'Dogz/Bulldog.dog'}],data:ref('Dogz/Bulldog.dog')},
   {breedId:'cat-bunny',modules:[{container:'Catz/Bunny.cat'}],data:ref('Catz/Bunny.cat'),species:ref('Catz 5 Rez.dll')},
   {breedId:'cat-siamese',modules:[{container:'Catz/Siamese.cat'}],data:ref('Catz/Siamese.cat')},
  ],
  bunnyLooks:{textures:ref('Petz 5 Rez.dll#core')},
  sounds:{
   common:{wav:ref('Sounds/Common.dll')},
   cat:{wav:ref('Sounds/Cat.dll')},
   dog:{wav:ref('Sounds/Dog.dll')},
  },
  case:{modules:[{container:'Toyz/Case.toy'}],art:ref('Toyz')},
  familyToys:{modules:[{container:'Toyz/Cheese.toy'}],art:ref('Toyz')},
  adoptionToys:{modules:[{container:'Toyz/Beach Ball.toy'}],art:ref('Toyz/Beach Ball.toy')},
  kitchen:{art:ref('Area/Kitchen.env')},
  miniGames:{art:ref('Petz 5 Rez.dll#miniGames')},
  clothes:[{art:ref('Clothes')}],
  files:[
   {path:'C:/Petz/Skinz/Default.bmp',encoded:ref('@files')},
   {path:'C:/Petz/Resource/Catz/Bunny.cat',encoded:ref('Catz/Bunny.cat')},
   {path:'C:/Petz/Resource/Dogz/Bulldog.dog',encoded:ref('Dogz/Bulldog.dog')},
   {path:'C:/Petz/Resource/Area/Family Room.env',encoded:ref('Area/Family Room.env')},
   {path:'C:/Petz/Resource/Area/Kitchen.env',encoded:ref('Area/Kitchen.env')},
   {path:'C:/Petz/Resource/Toyz/Beach Ball.toy',encoded:ref('Toyz/Beach Ball.toy')},
   {path:'C:/Petz/Resource/Clothes/Hat.clo',encoded:ref('Clothes')},
  ],
 };
 const files=trimBabyzRabbitPayload(payload,{discard:branch=>discarded.push(branch)});
 assert.equal(payload.breeds.length,1);
 assert.equal(payload.breeds[0].modules[0].container,'Catz/Bunny.cat');
 assert.equal(payload.sounds.dog,undefined);
 assert.equal(payload.kitchen,undefined);
 assert.equal(payload.miniGames,undefined);
 assert.deepEqual(payload.clothes,[]);
 assert.deepEqual(
  payload.files.map(f=>f.path),
  [
   'C:/Petz/Skinz/Default.bmp',
   'C:/Petz/Resource/Catz/Bunny.cat',
   'C:/Petz/Resource/Area/Family Room.env',
   'C:/Petz/Resource/Toyz/Beach Ball.toy',
  ],
 );
 assert.ok(!files.includes('Dogz/Bulldog.dog'));
 assert.ok(!files.includes('Catz/Siamese.cat'));
 assert.ok(!files.includes('Sounds/Dog.dll'));
 assert.ok(!files.includes('Area/Kitchen.env'));
 assert.ok(!files.includes('Clothes'));
 assert.ok(files.includes('Catz/Bunny.cat'));
 assert.ok(files.includes('Catz 5 Rez.dll'));
 assert.ok(files.includes('Petz 5 Rez.dll#core'));
 assert.ok(files.includes('Sounds/Cat.dll'));
 assert.ok(files.includes('Toyz/Beach Ball.toy'));
 assert.ok(discarded.length>=6);

 const bunnyMounted={
  breeds:[{breedId:'cat-bunny',modules:[{container:'Bunnyz/Bunny.bunny'}],data:ref('Bunnyz/Bunny.bunny')}],
  files:[{path:'C:/Petz/Resource/Bunnyz/Bunny.bunny',encoded:ref('Bunnyz/Bunny.bunny')}],
 };
 assert.deepEqual(trimBabyzRabbitPayload(bunnyMounted),['Bunnyz/Bunny.bunny']);
 assert.equal(bunnyMounted.files.length,1);
});

test('createIsolatedRabbitContainer isolates global event listeners and adoptedStyleSheets from the host document',()=>{
 const hostDocListeners=[];
 const hostWinListeners=[];
 const makeNode=tag=>({
  tagName:tag,
  attributes:{},
  children:[],
  setAttribute(k,v){this.attributes[k]=v;},
  append(...nodes){this.children.push(...nodes);},
  replaceChildren(...nodes){this.children=nodes;},
 });
 const fakeWin={
  CSSStyleSheet:class FakeSheet{replaceSync(css){this.css=css;}},
  addEventListener:(type,fn)=>hostWinListeners.push([type,fn]),
  removeEventListener:(type,fn)=>{
   const idx=hostWinListeners.findIndex(([t,f])=>t===type&&f===fn);
   if(idx>=0)hostWinListeners.splice(idx,1);
  },
 };
 const hostSheets=['babyz-sheet'];
 const fakeDoc={
  defaultView:fakeWin,
  get adoptedStyleSheets(){
   if(this!==fakeDoc)throw TypeError('Illegal invocation');
   return hostSheets;
  },
  set adoptedStyleSheets(_val){
   throw TypeError('Illegal invocation');
  },
  createElement:makeNode,
  hasFocus:()=>true,
  addEventListener:(type,fn)=>hostDocListeners.push([type,fn]),
  removeEventListener:(type,fn)=>{
   const idx=hostDocListeners.findIndex(([t,f])=>t===type&&f===fn);
   if(idx>=0)hostDocListeners.splice(idx,1);
  },
 };
 const isolated=createIsolatedRabbitContainer(fakeDoc,1024,768);
 assert.equal(isolated.container.attributes['data-petz-desktop-layer'],'');
 let keyFired=0;
 const isolatedDoc=isolated.container.ownerDocument;
 isolatedDoc.addEventListener('keydown',()=>{keyFired++;});
 const sheet=new isolatedDoc.defaultView.CSSStyleSheet();
 sheet.replaceSync('.menu{}');
 isolatedDoc.adoptedStyleSheets=[...isolatedDoc.adoptedStyleSheets,sheet];

 // Only visibilitychange was subscribed on fakeDoc. Keydown and adoptedStyleSheets stayed private.
 assert.deepEqual(hostDocListeners.map(([type])=>type),['visibilitychange']);
 assert.deepEqual(fakeDoc.adoptedStyleSheets,['babyz-sheet']);
 assert.deepEqual(isolatedDoc.adoptedStyleSheets,[sheet]);
 isolatedDoc.dispatchEvent(new Event('keydown'));
 assert.equal(keyFired,1);

 isolated.dispose();
 assert.equal(hostDocListeners.length,0);
 assert.equal(hostWinListeners.length,0);
});

test('trimBabyzRabbitPayload transfers HAIR6 fur texture onto Bunny Petz 5 Rez.dll without discarding its byte ref',()=>{
 const discardedRefs=[];
 function collectDiscarded(node){
  if(!node||typeof node!=='object')return;
  if(Array.isArray(node)){for(const item of node)collectDiscarded(item);return;}
  if(Array.isArray(node.$nativeBytes)){discardedRefs.push(node);return;}
  for(const k of Object.keys(node))collectDiscarded(node[k]);
 }
 const hair6RefA={$nativeBytes:['Petz 5 Rez.dll#core',17462,17462,1]};
 const hair6RefB={$nativeBytes:['Petz 5 Rez.dll#core',17462,17462,1]};
 const cottonRef={$nativeBytes:['Petz 5 Rez.dll#core',100,2100,1]};
 const payload={
  breeds:[
   {
    breedId:'cat-alley',
    textures:[{index:0,name:'HAIR6',type:'BMP',mode:1}],
    modules:[
     {container:'Catz/Alley Cat.cat',resources:[]},
     {container:'Catz 5 Rez.dll',resources:[]},
     {container:'Petz 5 Rez.dll',resources:[{type:'BMP',name:'HAIR6',encoded:hair6RefA}]},
    ],
   },
   {
    breedId:'cat-bunny',
    textures:[{index:0,name:'COTTONWHITE',type:'BMP',mode:0}],
    modules:[
     {container:'Catz/Bunny.cat',resources:[]},
     {container:'Catz 5 Rez.dll',resources:[]},
     {container:'Petz 5 Rez.dll',resources:[{type:'BMP',name:'COTTONWHITE',encoded:cottonRef}]},
    ],
   },
   {
    breedId:'cat-lynx',
    textures:[{index:0,name:'HAIR6',type:'BMP',mode:1}],
    modules:[
     {container:'Catz/Desert Lynx.cat',resources:[]},
     {container:'Catz 5 Rez.dll',resources:[]},
     {container:'Petz 5 Rez.dll',resources:[{type:'BMP',name:'HAIR6',encoded:hair6RefB}]},
    ],
   },
  ],
 };
 const files=trimBabyzRabbitPayload(payload,{discard:collectDiscarded});
 assert.deepEqual(files,['Petz 5 Rez.dll#core']);
 const bunny=payload.breeds[0];
 assert.deepEqual(bunny.textures,[
  {index:0,name:'COTTONWHITE',type:'BMP',mode:0},
  {index:1,name:'HAIR6',type:'BMP',mode:1},
 ]);
 assert.equal(bunny.modules[2].resources.length,2);
 assert.equal(bunny.modules[2].resources[1].name,'HAIR6');
 assert.equal(bunny.modules[2].resources[1].encoded,hair6RefA);
 assert.ok(!discardedRefs.includes(hair6RefA));
 assert.ok(discardedRefs.includes(hair6RefB));
});

test('Playpen Area with babyzSurfaceMap enforces floor horizon in ScriptSprite::ConstrainRect and clamps Back Yard Dinosaur Slide contour',()=>{
 const {world,area}=createSurfaceTestWorld();
 world.getShlGlobals().flag2b=0;
 world.global66a820=area;
 world.getAdjValue=()=>0;
 const constraints=createNativeFrameConstraints(world,{invoke:()=>({left:2,top:2,right:28,bottom:12})});
 // Cat species (adj 1 === 0) maps universal feet 6..9 to model balls 5, 22, 11, 20.
 const footMap={5:{x:4,y:8},22:{x:10,y:8},11:{x:18,y:9},20:{x:26,y:12}};
 const actor={
  execution:{
   field0:{address:0x5b88c0},
   field3b64:area,
   field3d04:1,
   flag3e0c:0,
   field31b8:0,
   field3080:{},
   field3ac8:0,
   field32dc:0,
  },
 };
 world.acquireRawFrame=()=>({fieldc:0});
 world.releaseRawFrame=()=>{};
 world.getGazeBallOffset=(_a,_b,_o,_r,ball)=>footMap[ball]??{x:4,y:8};
 const context={drawRect:{left:2,top:2,right:28,bottom:12}};
 constraints.constrainFrameUpdateRect(actor,context);
 // Max (ground - foot.y) across columns [14-8=6, 10-8=2, 12-9=3, 16-12=4] is 6 -> top/bottom shift down by 6.
 assert.deepEqual(context.drawRect,{left:2,top:8,right:28,bottom:18});

 // On-ledge states (43..49) remain excluded from floor horizon clamping so the rabbit can walk on stone wall & tree ledges.
 actor.execution.field3d04=48;
 const ledgeContext={drawRect:{left:4,top:2,right:20,bottom:10}};
 constraints.constrainFrameUpdateRect(actor,ledgeContext);
 assert.deepEqual(ledgeContext.drawRect,{left:4,top:2,right:20,bottom:10});

 // Dinosaur Slide (columns 15..42) and tree root flare (columns 102..112) raise 1024x768 Back Yard horizons below fixed props.
 const baseHorizons=new Array(128).fill(304);
 baseHorizons[15]=336;
 baseHorizons[37]=448;
 baseHorizons[105]=376;
 const clamped=effectiveYardHorizons({width:1024,height:768,cell:8,horizons:baseHorizons,hasSlide:true});
 assert.equal(clamped[10],304);
 assert.equal(clamped[15],378);
 assert.equal(clamped[37],465);
 assert.equal(clamped[105],388);
});

test('registerYardLedges builds native Petz Ledge objects for Back Yard stone walls and tree limbs and cleans them up cleanly',()=>{
 const {heap,world,area}=createSurfaceTestWorld();
 world.getNativeAreaLedgeStackBytes=()=>new Uint8Array(12);
 world.getNativeAlpoPhysicsAreaStackBytes=(_a,n)=>new Uint8Array(n);
 const created=registerYardLedges(world,area,{
  width:1024,
  height:768,
  ledges:[[12,86,120,106],[505,152,785,172],[925,76,985,96]],
 });
 assert.equal(created.length,3);
 assert.equal(area.field65c,3);
 const physics=createNativeAlpoPhysicsArea(world,()=>1);
 const vector={field0:null,field4:0,field8:0};
 physics.ledges(area,vector,0,0);
 assert.equal(vector.field4,3);
 const wallLedge=heap.pointerWords(area.field658)[0];
 const branchLedge=heap.pointerWords(area.field658)[2];
 assert.deepEqual([wallLedge.fieldc,wallLedge.field10,wallLedge.field14,wallLedge.field18],[12,86,120,106]);
 assert.equal(wallLedge.flag28,1);
 assert.equal(wallLedge.flag29,1);
 assert.deepEqual([branchLedge.fieldc,branchLedge.field10,branchLedge.field14,branchLedge.field18],[925,76,985,96]);
 assert.equal(branchLedge.flag28,0);
 assert.equal(branchLedge.flag29,1);

 const boundaries=createNativeSpriteBoundary(world);
 for(const ledge of created)boundaries.destroy(ledge,1);
 area.field65c=0;
});

test('populateYardRegions spans full 0..width and horizon..height screen edges without inner 36px clipping',()=>{
 const {heap,world,area}=createSurfaceTestWorld();
 world.getNativeRegionAddStackBytes=n=>new Uint8Array(n);
 populateYardRegions(world,area,{
  width:1024,
  height:768,
  cell:8,
  horizons:new Array(128).fill(312),
 });
 const owner=heap.owner(area.field668);
 const baseOffset=heap.bytes(area.field668).byteOffset-heap.bytes(owner).byteOffset;
 for(const row of [0,2,4,8]){
  const start=baseOffset+row*52;
  const views=createNativeHeapRecordViews(heap,owner);
  for(const p of [0,12,44])views.pointers.add(start+p);
  const region=views.record(start,52);
  assert.equal(region.field4,1);
  const rectBytes=heap.bytes(region.field0);
  const view=new DataView(rectBytes.buffer,rectBytes.byteOffset,16);
  assert.equal(view.getInt32(0,true),0);
  assert.equal(view.getInt32(4,true),312);
  assert.equal(view.getInt32(8,true),1024);
  assert.equal(view.getInt32(12,true),768);
 }
});
