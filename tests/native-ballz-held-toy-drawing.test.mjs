import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../web/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../web/native-actor-storage.js';
import {prepareNativeBallzStorage} from '../web/native-ballz-storage.js';
import {createNativeBallzDrawing} from '../web/native-ballz-drawing.js';
import {createNativeEnchantedBoxConstruction,nativeEnchantedBoxTables} from '../web/native-enchanted-box-construction.js';
import {NATIVE_ENCHANTED_BOX_RESOURCE_INVENTORY as boxes} from '../web/native-enchanted-box-resource-inventory.js';
import {createNativeLightFrameHost} from '../web/native-light-frame-host.js';

// A pet carrying a toy retains it in a ball; the Ballz loop (459140) calls the toy's +70. Every AlpoSprite
// class in Petz 5.exe and the Resource modules holds XSprite::DrawStacked 48d230 there, which calls
// this->+74(this+140, this+140, port, flags) (tests/test_native_held_sprite_drawing.py). Owner report
// RF-7B753E9C: carrying the Haunted Box stopped with "requires invokeNativeBallzDrawingVirtual for
// Toyz/Haunted Box.toy table 696c slot 70".
const row=container=>boxes.find(r=>r.container===container);
const stack=(_a,n)=>new Uint8Array(typeof _a==='number'?_a:n);
function world(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
 const services={...heap.hostServices,getNativeEnchantedBoxConstructionStackBytes:stack,getNativeEnchantedBoxDrawingStackBytes:stack,getNativeHauntedBoxStackBytes:stack,getNativeFrameActorDrawingStackBytes:n=>new Uint8Array(n)};
 return{heap,world:services};
}
// One ball whose model marks it as holding (+35cc) the toy in the BallState's retained row 0.
export function drawHeld(heap,world,toy,destination={}){
 const alloc=n=>world.allocateNativePetConstruction(n),record=n=>createNativeHeapRecordViews(heap,alloc(n)).record(0,n);
 const ballz=prepareNativeBallzStorage(heap,alloc(0xb220)),model=record(0x1e274),state=record(0x134),frame=record(0x550),shell=record(8),retained=record(0x20),refs=alloc(16),points=alloc(10);
 ballz.field184=model;ballz.field150=1;ballz.field10c0=0;ballz.field9a20[0]=0;Object.assign(model,{field874:-1,field878:-1,field894:-1,field8a0:-1,field8a4:-1,field8a8:-1,field8ac:-1});heap.bytes(model)[0x35cc]=1;
 heap.writePointer(frame,0x544,points);Object.defineProperty(frame,'field544',{get:()=>heap.readPointer(frame,0x544)});heap.writePointer(state,0xe4,retained);heap.writePointer(retained,0,refs);retained.field4=1;heap.writePointer(refs,12,toy);
 const frames=heap.stackDiagnostics().frames,saved=[world.getNativeBallzDrawingStackBytes,world.getNativeBallzDrawingCartesian,world.getShell];
 world.getNativeBallzDrawingStackBytes=n=>new Uint8Array(n);world.getNativeBallzDrawingCartesian=()=>frame;world.getShell=()=>shell;
 try{createNativeBallzDrawing(world).draw({},ballz,destination,{field0:0,field4:0,field8:50,fieldc:60},state);}
 finally{[world.getNativeBallzDrawingStackBytes,world.getNativeBallzDrawingCartesian,world.getShell]=saved;}
 assert.equal(heap.stackDiagnostics().frames,frames);
}
for(const [container,size] of [['Toyz/Haunted Box.toy',0x3cec],['Toyz/Enchanted Box.toy',0x3cfc]])
 test(`a pet carrying the ${container.slice(5,-4)} draws it through DrawStacked and its own +74`,()=>{
  const {heap,world:w}=world(),box=createNativeEnchantedBoxConstruction(w).construct(w.allocateNativePetConstruction(size),row(container)),s=box.execution,destination={},seen=[];
  assert.equal(s.field0,nativeEnchantedBoxTables(row(container)).root);
  Object.assign(s,{field140:11,field144:22,field148:33,field14c:44});
  //+74 (Enchanted Box 10002370, Haunted Box 100028d0): the inherited Alpo draw, then the lid button film
  w.drawNativeEnchantedBoxAlpo=(actor,clip,bounds,out,flags)=>seen.push([actor,[clip.field0,clip.field4,clip.field8,clip.fieldc],[bounds.field0,bounds.field4,bounds.field8,bounds.fieldc],out,flags]);
  drawHeld(heap,w,box,destination);
  assert.deepEqual(seen,[[box,[11,22,33,44],[11,22,33,44],destination,0]]);
 });

// A pet's carried child gets +10c (47f510), which forwards the hold point through live +40. The Enchanted
// Box's +40 is its own 100012a0 (native-enchanted-box-drawing.js setDrawPoint): it centres its +28 draw
// rectangle on the point through +2c and dirties through +4c. The Haunted Box keeps AlpoSprite 4a82b0.
test('a pet carrying the Enchanted Box moves it through its own +40 100012a0 from +10c',()=>{
 const {heap,world:w}=world(),box=createNativeEnchantedBoxConstruction(w).construct(w.allocateNativePetConstruction(0x3cfc),row('Toyz/Enchanted Box.toy')),s=box.execution;
 Object.assign(s,{field140:10,field144:20,field148:30,field14c:60});
 const out={},result=createNativeLightFrameHost(w).invoke(box,s.field0,0x40,out,100,200);
 assert.deepEqual([s.field140,s.field144,s.field148,s.field14c],[90,180,110,220]);
 assert.equal(result,out);assert.deepEqual([out.field0,out.field4],[100,200]);
 // ScriptSprite PopScriptOnHoldPoint's setHoldPoint reaches the same +40.
 createNativeLightFrameHost(w).hostServices.setHoldPoint(box,{},40,50);
 assert.deepEqual([s.field140,s.field144,s.field148,s.field14c],[30,30,50,70]);
});

// Every holdable class the port constructs (each Family Room toy module and its dispensed treat, mist or
// crumb, picture frame, ball, chew, disc, doll, Plush, bottle, feather, bug, hoop, EdibleSprite, garment,
// both boxes, the caught Mouse and every pet) drawn held through the production routing. The PE audit of
// +70/+74 is tests/test_native_held_sprite_drawing.py.
test('every holdable class the port constructs draws held through DrawStacked and its own +74',async()=>{
 const {readFileSync}=await import('node:fs'),{default:path}=await import('node:path');
 const {nativeLoadInfoStorage}=await import('../web/native-breed-load-info.js'),{createNativeFamilyRoomToyFactory}=await import('../web/native-family-room-toy-factory.js');
 const {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY:rooms}=await import('../web/native-family-room-toy-resource-inventory.js');
 const {createNativeAdoptionBallConstruction}=await import('../web/native-adoption-ball-construction.js'),{createNativeAdoptionStarterToyConstruction}=await import('../web/native-adoption-starter-toy-construction.js');
 const {NATIVE_TOY_RESOURCE_INVENTORY:toys}=await import('../web/native-toy-resource-inventory.js'),{createNativeMouseSpriteConstruction}=await import('../web/native-mouse-sprite-construction.js');
 const {createNativeGarmentSprite}=await import('../web/native-garment-sprite.js'),{NATIVE_GARMENT_MODULES}=await import('../web/native-garment-factory.js');
 const {createNativeBreedStartupValues,NATIVE_BREED_STARTUP_EVIDENCE}=await import('../web/native-breed-startup-values.js'),{createNativeActorStorage}=await import('../web/native-actor-storage.js');
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),scripts=[],hands=[];
 const services={...heap.hostServices,global66a094:null,global66a338:{cursor:true},nextRandom:()=>4,nextUnixTime:()=>1,getNativeNullSprite:()=>null,getShlGlobals:()=>({flag2c:0,flag2d:1,field2f8:300,field2fc:200,field30:1}),getNativeShellGlobalStorage:()=>({global668a84:{flag10:0}}),
  localtime:()=>({field0:0,field4:15,field8:3}),drawNativeBitmap:()=>{},drawNativeClockHand:(...a)=>hands.push(a), //the fixture's port is no pixel surface
  drawNativeBallz459140:actor=>scripts.push(actor)}; //a held pet, Mouse or EdibleSprite draws its own Ballz (481bb0)
 services.global66a810={field4c:null,field50:0,field4:{fieldc:null}};
 const w=new Proxy(services,{get:(t,k)=>k in t?t[k]:typeof k==='string'&&/^getNative.*StackBytes$/.test(k)?stack:undefined});
 const held=[],alloc=n=>w.allocateNativePetConstruction(n),toy=c=>toys.find(r=>r.container===`Toyz/${c}.toy`);
 const factory=createNativeFamilyRoomToyFactory(w,heap),info=nativeLoadInfoStorage(alloc(0x430));heap.bytes(info).fill(0);
 for(const m of rooms)for(const selector of [0,1,2,3]){info.field0=11000;info.field308=selector;let a=null;try{a=factory.getSprite(m,info,null);}catch(e){if(selector===0&&m.container!=='Toyz/Snow Globe.toy')throw e;} //Snow Globe GetSprite reads a scene this fixture has not
  if(a?.execution&&!held.some(([,b])=>b.execution.field0===a.execution.field0))held.push([`${m.container} ${selector}`,a]);}
 const balls=createNativeAdoptionBallConstruction(w);
 for(const [kind,size,...names] of [['star',0x3c7c,'Rubber Star Ball','Hair Ball','Tennis Ball','Jingle Ball','Soccer Ball','Rubber Duo Ball','Red And Yellow Circus Ball','Striped Circus Ball'],['yarn',0x3cdc,'Yarn Ball'],['chew',0x3c74,'Chewy Sneaker','Leprechaun','Wool Chew Doll'],['toss',0x3ccc,'Green Flying Disk','Yellow Flying Disk'],['beach',0x3c84,'Beach Ball'],['ragdoll',0x3c74,'Scarecrow Ragdoll','Unicorn'],['plush',0x3cb4,'Catz Plush'],['plush',0x3cac,'Dogz Plush','Parrot Plush'],['boom',0x3cd4,'Red Boomerang'],['crab',0x3c8c,'Hermit Crab'],['bttl',0x3c7c,'Green Message Bottle','Clear Message Bottle','Brown Message Bottle'],['fthr',0x3c74,'Purple Feather','Red Feather','Blue Feather'],['fbug',0x3c94,'Mosquito','Beetle','Blue Butterfly','Red Butterfly'],['hoop',0x3c74,'Gold Hoop','Silver Hoop'],['flag',0x3c84,'Pirate Flag'],['snwb',0x3cac,'Snowballz']])
  for(const name of names)held.push([name,balls.construct(alloc(size),kind,toy(name))]);
 const starters=createNativeAdoptionStarterToyConstruction(w);
 for(const [kind,name] of [['bone',null],['milk',null],['stick',null],['tug',null],['dirt',null],['bone','Bone'],['bone','Fish Bone'],['milk','Milk Bottle'],['stick','Stick'],['stick','Driftwood'],['tug','Tug Toy'],['autoroll','Auto-Rolling Ball']])
  held.push([name??kind,starters.construct(alloc(kind==='autoroll'?0x3d1c:0x3cb4),kind,name?toy(name):null)]);
 for(const [container,size] of [['Toyz/Haunted Box.toy',0x3cec],['Toyz/Enchanted Box.toy',0x3cfc]])held.push([container,createNativeEnchantedBoxConstruction(w).construct(alloc(size),row(container))]);
 held.push(['Mouse',createNativeMouseSpriteConstruction(w).construct(alloc(0x3dd4))]);
 info.field308=0;for(const m of NATIVE_GARMENT_MODULES)held.push([m.container,createNativeGarmentSprite(w).construct(m,m,info,null)]);
 const pet=(name,table)=>{const a=createNativeActorStorage(heap,alloc(0x4be4),'pet');a.execution.field0=table;a.execution.flag4918=1;a.execution.field3080={};held.push([name,a]);};
 for(const address of [0x5b7e28,0x5b88c0,0x5b92d8])pet(address.toString(16),{address});
 for(const e of NATIVE_BREED_STARTUP_EVIDENCE){const folder=e.name.endsWith('.cat')?'Catz':'Dogz',module={container:`${folder}/${e.name}`},bytes=new Uint8Array(readFileSync(path.join(process.env.PETZ_GAME_DIR,'Resource',folder,e.name)));
  const {vtable}=await createNativeBreedStartupValues(module,bytes,w);assert.equal(vtable.rva,e.vtableRva);pet(e.name,vtable);}
 const tables=new Set(),failures=[],drew=[],filmless=[];
 for(const [name,a] of held){const s=a.execution;tables.add(s.field0);Object.assign(s,{field140:1,field144:2,field148:3,field14c:4});const before=scripts.length;
  //Sprite_Bask Draw 493ac0 reads its film's group and the Cuckoo Clock's Draw 10001600 its film frame; this fixture loads no film
  try{drawHeld(heap,w,a);}catch(e){if(/Nest Bed|Wicker Basket/.test(name)&&/native-sprite-bask\.js:\d+:\d+\)\n\s+at Object\.draw /.test(e.stack)||/Cuckoo Clock/.test(name)&&/\n\s+at clockDraw \(/.test(e.stack)){filmless.push(name);continue;}
   failures.push(`${name}: ${e.message}`);continue;}
  if(scripts.length!==before)drew.push(name);}
 assert.deepEqual(failures,[]);assert.deepEqual(filmless,['Toyz/Cuckoo Clock.toy 0','Toyz/Nest Bed.toy 0','Toyz/Wicker Basket.toy 0']);
 //ScriptSprite::Draw 481bb0 over its own Ballz: the EdibleSprites, the Mouse, every Sprite_Clot_More and every pet
 assert.equal(drew.length,133);assert.equal(drew.filter(n=>n.startsWith('Clothes/')).length,85);
 assert.equal(tables.size,held.length);assert.equal(held.length,431); //417 Petz 5 classes of the audit and 14 Petz 4 toys
});
