import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {prepareNativeBallzStorage} from '../../web/petz/native-ballz-storage.js';
import {createNativeBallzDrawing} from '../../web/petz/native-ballz-drawing.js';
import {createNativeEnchantedBoxConstruction,nativeEnchantedBoxTables} from '../../web/petz/native-enchanted-box-construction.js';
import {NATIVE_ENCHANTED_BOX_RESOURCE_INVENTORY as boxes} from '../../web/petz/native-enchanted-box-resource-inventory.js';
import {createNativeLightFrameHost} from '../../web/petz/native-light-frame-host.js';

// A pet carrying a toy retains it in a ball; the Ballz loop (459140) calls the toy's +70. Every AlpoSprite
// class in Petz 5.exe and the Resource modules holds XSprite::DrawStacked 48d230 there, which calls
// this->+74(this+140, this+140, port, flags) (tests/petz/test_native_held_sprite_drawing.py). Owner report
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

// Every holdable class the port constructs: each Family Room toy module and its dispensed treat, mist or
// crumb, picture frame, ball, chew, disc, doll, Plush, bottle, feather, bug, hoop, EdibleSprite, garment,
// both boxes, the caught Mouse and every pet. The PE audit is tests/petz/test_native_held_sprite_drawing.py.
async function holdable(){
 const {readFileSync}=await import('node:fs'),{default:path}=await import('node:path');
 const {nativeLoadInfoStorage}=await import('../../web/petz/native-breed-load-info.js'),{createNativeFamilyRoomToyFactory}=await import('../../web/petz/native-family-room-toy-factory.js');
 const {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY:rooms}=await import('../../web/petz/native-family-room-toy-resource-inventory.js');
 const {createNativeAdoptionBallConstruction}=await import('../../web/petz/native-adoption-ball-construction.js'),{createNativeAdoptionStarterToyConstruction}=await import('../../web/petz/native-adoption-starter-toy-construction.js');
 const {NATIVE_TOY_RESOURCE_INVENTORY:toys}=await import('../../web/petz/native-toy-resource-inventory.js'),{createNativeMouseSpriteConstruction}=await import('../../web/petz/native-mouse-sprite-construction.js');
 const {createNativeGarmentSprite}=await import('../../web/petz/native-garment-sprite.js'),{NATIVE_GARMENT_MODULES}=await import('../../web/petz/native-garment-factory.js');
 const {createNativeBreedStartupValues,NATIVE_BREED_STARTUP_EVIDENCE}=await import('../../web/petz/native-breed-startup-values.js'),{createNativeActorStorage}=await import('../../web/petz/native-actor-storage.js');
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
 return{heap,w,held,scripts,hands,createNativeActorStorage};
}
test('every holdable class the port constructs draws held through DrawStacked and its own +74',async()=>{
 const {heap,w,held,scripts}=await holdable();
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

// Pet/Mouse ShiftSprite (47f4a0): the carrier's +3c, then the carried child's +10c (47f510 forwards through
// its +40), and for the held child +28, then the carrier's +48 and +44. A constructed Mouse carries each class
// (as tests/petz/native-mouse-shift-fixture.js arranges it); every class must move to the hold point.
test('every holdable class the port constructs is carried through the ShiftSprite update',async()=>{
 const {heap,w,held}=await holdable();
 const {createNativeShiftSpriteUpdate}=await import('../../web/petz/native-shift-sprite-update.js'),{createNativeTextureBitmapStorage}=await import('../../web/petz/native-texture-bitmap.js'),{createNativeMouseSpriteConstruction}=await import('../../web/petz/native-mouse-sprite-construction.js');
 w.getShell=()=>({field288:0,field28c:0,field290:1024,field294:768});
 const failures=[];
 for(const [name,child] of held){
  const carrier=createNativeMouseSpriteConstruction(w).construct(w.allocateNativePetConstruction(0x3dd4)),s=carrier.execution,c=child.execution;
  const film=createNativeTextureBitmapStorage(w.allocateNativePetConstruction(0x150));film.fieldc=2;film.field11c.field4=100;film.field11c.field0=80;film.field112=0;
  Object.assign(s,{field330c:child,field3310:0,field3c24:film,field140:10,field144:20,field148:110,field14c:100,field32fc:child});
  Object.assign(c,{field3310:-1,field140:0,field144:0,field148:40,field14c:60});
  try{createNativeShiftSpriteUpdate(w).updateShiftSprite(carrier);}catch(e){failures.push(`${name}: ${e.message}`);continue;}
  if(c.field140===0&&c.field144===0)failures.push(`${name}: not moved`);
 }
 assert.deepEqual(failures,[]);
});

// The player tugging a toy out of a pet's mouth (51e910): the pet asks IsPet (+26c → the held sprite's +10:
// 4cfdb0 for a pet, 4b2670 for every other class), and on release the held sprite's +224 AttachedToGrabbing
// 4a88b0 hands it to the cursor (+220) at the mouse point (+40).
test('every holdable class the port constructs can be tugged out of a pet\'s mouth',async()=>{
 const {heap,w,held,createNativeActorStorage}=await holdable();
 const {createNativePetUserTugging}=await import('../../web/petz/native-pet-user-tugging.js'),{constructNativeSpriteReference}=await import('../../web/petz/native-reference-link.js');
 w.global66a088=constructNativeSpriteReference({}); //the cursor's interaction reference
 w.resolveReferenceLinkHead=(a,o)=>a.execution['field'+o.toString(16)];
 const {constructNativeCursor}=await import('../../web/petz/native-cursor-construction.js');w.global66a338=constructNativeCursor(heap,w.allocateNativePetConstruction(0x3cdc),w);
 const pet=createNativeActorStorage(heap,w.allocateNativePetConstruction(0x4be4),'pet'),petTable={address:0x5b88c0};pet.execution.field0=petTable;
 const tug=createNativePetUserTugging(w),failures=[];
 for(const [name,a] of held){const s=a.execution,isPet=!!s.field0.address&&[0x5b7e28,0x5b88c0,0x5b92d8].includes(s.field0.address)||/\.(cat|dog)$/.test(name);
  try{if(tug.invoke(pet,petTable,0x26c,a)!==isPet)failures.push(`${name}: IsPet`);if(!isPet){Object.assign(s,{field140:0,field144:0,field148:40,field14c:60});tug.invoke(a,s.field0,0x224);if(s.field3c38!==w.global66a338)failures.push(`${name}: not handed to the cursor`);}}
  catch(e){failures.push(`${name}: ${e.message}`);}}
 assert.deepEqual(failures,[]);
});

// A tug-of-war over the toy in a pet's mouth (State 59, 57bb40, entered by the press above): each update its
// TuggeeDraw (57d030) sets the toy at the mouth (+38 SetDrawPoint 4a80a0), a yank asks the toy's +18c(5)
// (GetAdjValue 4206c0) and hands it to the hand (+224 4a88b0). Before, a ball, chew, disc, doll, Plush, Bone,
// Stick, Tug Toy, Milk Bottle, Auto-Rolling Ball or box stopped the game at the first +38.
test('every toy a pet carries answers the tug-of-war virtuals +38, +18c and +224',async()=>{
 const {heap,w,held}=await holdable();
 const {createNativePetState59}=await import('../../web/petz/native-pet-state59.js'),{constructNativeSpriteReference}=await import('../../web/petz/native-reference-link.js'),{constructNativeCursor}=await import('../../web/petz/native-cursor-construction.js');
 const {nativeFamilyRoomToyKind}=await import('../../web/petz/native-family-room-toy-construction.js'),{nativeAdoptionBallKind}=await import('../../web/petz/native-adoption-ball-construction.js'),{nativeStarterToyKind}=await import('../../web/petz/native-adoption-starter-toy-construction.js'),{isNativeEnchantedBoxTable}=await import('../../web/petz/native-enchanted-box-construction.js'),{NATIVE_MOUSE_SPRITE_TABLES}=await import('../../web/petz/native-mouse-sprite-construction.js');
 w.global66a088=constructNativeSpriteReference({});w.resolveReferenceLinkHead=(a,o)=>a.execution['field'+o.toString(16)];w.global66a338=constructNativeCursor(heap,w.allocateNativePetConstruction(0x3cdc),w);
 const carried=t=>nativeFamilyRoomToyKind(t)||nativeAdoptionBallKind(t)||isNativeEnchantedBoxTable(t)||['milk','bone','stick','tug','autoroll'].includes(nativeStarterToyKind(t))||t===NATIVE_MOUSE_SPRITE_TABLES.root;
 const state=createNativePetState59(w),failures=[],tested=[];
 for(const [name,a] of held){const s=a.execution;if(!carried(s.field0))continue;tested.push(name);
  try{Object.assign(s,{field140:0,field144:0,field148:40,field14c:60});state.invoke(a,s.field0,0x38,{field0:0,field4:0},300,200);if((s.field140+s.field148)>>1!==300||(s.field144+s.field14c)>>1!==200)failures.push(`${name}: +38`);
   if(!Number.isInteger(state.invoke(a,s.field0,0x18c,5)))failures.push(`${name}: +18c`);state.invoke(a,s.field0,0x224);if(s.field3c38!==w.global66a338)failures.push(`${name}: +224`);}
  catch(e){failures.push(`${name}: ${e.message}`);}}
 assert.ok(['Tennis Ball','Chewy Sneaker','Tug Toy','Bone','Dogz Plush','Green Flying Disk','Mouse'].every(n=>tested.includes(n)),tested.join());
 assert.deepEqual(failures,[]);
});

// The hand dragging a toy (AlpoSprite grabbed update 4a7780, +1a0 of every class): with the grip set it asks
// the toy's +40 at the mouse point, otherwise its +34 then +38 (SetDrawPoint 4a80a0).
test('every holdable class the port constructs can be dragged by the hand',async()=>{
 const {w,held}=await holdable();
 const {createNativeAlpoGrabbed}=await import('../../web/petz/native-alpo-grabbed.js');
 w.global663238={field120:-1};const failures=[];
 for(const [name,a] of held.filter(([n])=>!/\.(cat|dog)$|^[0-9a-f]+$/.test(n)))for(const grip of [1,0]){const s=a.execution; //a pet is lifted by its scruff (State 9)
Object.assign(s,{field140:0,field144:0,field148:40,field14c:60,flag3bac:grip,flag3bc0:0});
  try{createNativeAlpoGrabbed(w).invoke(a,s.field0,0x1a0);if(grip&&(s.field140+s.field148)>>1!==300&&!/Nest Bed|Wicker Basket|Mouse/.test(name))failures.push(`${name}: not at the mouse point`);}
  catch(e){failures.push(`${name} ${grip}: ${e.message}`);}}
 assert.deepEqual(failures,[]);
});

// Releasing a dragged toy over the open Case (Case +1a4 4e2560 drop test): the toy's +34 midpoint,
// +144 GetCaseable 4205b0 and +210 4a8620 are the same bodies in every class.
test('every holdable toy the port constructs can be dropped on the Case',async()=>{
 const {heap,w,held}=await holdable();
 const {createNativeCaseConstruction}=await import('../../web/petz/native-case-construction.js'),{createNativeCaseDropTarget}=await import('../../web/petz/native-case-drop-target.js');
 const frames=heap.stackDiagnostics().frames,box=createNativeCaseConstruction(w).construct(w.allocateNativePetConstruction(0x43bc)),c=box.execution,api=createNativeCaseDropTarget(w),failures=[];
 Object.assign(c,{field140:0,field144:0,field148:200,field14c:200,field3de8:0,field3dec:0,field3df0:200,field3df4:200});
 w.getShlGlobals=()=>({field2f8:500,field2fc:500,flag2c:0,flag2d:1,field30:1});
 for(const [name,a] of held.filter(([n])=>!/\.(cat|dog)$|^[0-9a-f]+$/.test(n))){const s=a.execution;Object.assign(s,{field140:20,field144:20,field148:40,field14c:40});if(s.field3430)s.field3430.flag8=0;
  try{api.accept(box,a);}catch(e){failures.push(`${name}: ${e.message}`);}}
 assert.deepEqual(failures,[]);assert.equal(heap.stackDiagnostics().frames,frames);
});

// A pet's PickUpSprite plan (562960) clearing its special target asks the target's +0c GetIsChrz through the
// ssBringProp owner router: CharacterSprite 4cfdb0 (true) for the pets and the Mouse, 4b2670 for every other class.
test('every holdable class the port constructs answers a pickup plan\'s GetIsChrz',async()=>{
 const {w,held}=await holdable();
 const {createNativePlanSSBringProp}=await import('../../web/petz/native-plan-ss-bring-prop.js'),plan=createNativePlanSSBringProp(w),failures=[];
 for(const [name,a] of held){const chrz=/\.(cat|dog)$|^[0-9a-f]+$|^Mouse$/.test(name)?1:0;
  try{const value=plan.ownerVirtual(a,a.execution.field0,0xc);if(value!==chrz)failures.push(`${name}: ${value}`);}catch(e){failures.push(`${name}: ${e.message}`);}}
 assert.deepEqual(failures,[]);
});

// A pet that ran off screen with a toy switches it for a Stick or a Bone (PlanSwitchSprite 56c210, phase 48): it asks
// the toy it held +18c(4) and, unless that is 100, deletes it through the toy's own +6c(1) (56c51d..56c538). +6c is
// AlpoSprite 4a85e0 in every class but the pets (4d3cd0) and Sprite_Spra/Sprite_Danc (499cc0)
// (tests/petz/test_native_held_sprite_drawing.py). Owner report RF-FECCA378: the plan's router had no +6c for a toy and
// the game stopped with "Native ssBringProp plan requires invokeUnknownNativeSSBringPropOwnerVirtual".
test('every holdable toy the port constructs is deleted through its own +6c when a pet switches it for a Stick or a Bone',async()=>{
 const {w,held}=await holdable();
 const {createNativePlanSwitchSprite}=await import('../../web/petz/native-plan-switch-sprite.js'),plan=createNativePlanSwitchSprite(w),failures=[];
 for(const [name,a] of held.filter(([n])=>!/\.(cat|dog)$|^[0-9a-f]+$/.test(n))){const s=a.execution;s.flag1c8=0;
  try{if(typeof plan.ownerVirtual(a,s.field0,0x18c,4)!=='number')failures.push(`${name}: +18c`);const deleted=plan.ownerVirtual(a,s.field0,0x6c,1);
   if(deleted!==1||(s.flag1c8&255)!==1)failures.push(`${name}: ${deleted} ${s.flag1c8}`);}
  catch(e){failures.push(`${name}: ${e.message}`);}}
 assert.deepEqual(failures,[]);
});
