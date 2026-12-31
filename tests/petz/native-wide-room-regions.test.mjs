import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeDownloadAreaConstruction} from '../../web/petz/native-download-area-construction.js';
import {constructNativeAdoptionReference} from '../../web/petz/native-adoption-sprite-construction.js';
import {createNativeAdoptionAreaInitialization} from '../../web/petz/native-adoption-area-initialization.js';
import {createNativeAreaPermissions} from '../../web/petz/native-area-permissions.js';
import {createNativeSpriteSeed} from '../../web/petz/native-sprite-seed.js';
import {createNativeSnowSceneConstruction,NATIVE_SNOW_SCENE_MODULE_SHA256} from '../../web/petz/native-snow-scene-construction.js';
import {createNativeSnowSceneInitialization} from '../../web/petz/native-snow-scene-initialization.js';
import {createNativeSnowSprite} from '../../web/petz/native-snow-sprite.js';
import {constructNativeSpriteReference} from '../../web/petz/native-reference-link.js';
import {createNativeWideRoomRegions,wideRoomRegionAdditions} from '../../web/petz/native-wide-room-regions.js';
import {createBrowserDebugGeometry} from '../../web/petz/browser-debug-geometry.js';
import {regionOutlines} from '../../web/petz/browser-debug-region-outlines.js';
import {createNativeFamilyRoomConstruction,NATIVE_FAMILY_ROOM_MODULE_SHA256} from '../../web/petz/native-family-room-construction.js';
import {createNativeCaseGeometry,NATIVE_CASE_TOY_PREDICATE} from '../../web/petz/native-case-geometry.js';
import {createNativeWorldUpdate} from '../../web/petz/native-world-update.js';
import {createNativeWorldFrameOutput,nativeWorldFrameOutputVector} from '../../web/petz/native-world-frame-output.js';
import {createNativeOberonStorage} from '../../web/petz/native-oberon-construction.js';
import {createNativeAreaActivation} from '../../web/petz/native-area-activation.js';
import {createNativeFamilyRoomInitialization} from '../../web/petz/native-family-room-initialization.js';
import {createNativeFamilyRoomPictureFrame,NATIVE_PICTURE_FRAME_MODULES} from '../../web/petz/native-family-room-picture-frame.js';
import {createNativePictureFrameInteractions} from '../../web/petz/native-picture-frame-interactions.js';
import {createNativeSimpleClock} from '../../web/petz/native-simple-clock.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-family-room-toy-resource-inventory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeAlpoPhysicsArea,NATIVE_LEDGE_REFERENCE_TABLE} from '../../web/petz/native-alpo-physics-area.js';
import {createNativeAreaLedgeRegistration} from '../../web/petz/native-area-ledge-registration.js';
import {createNativeSpriteBoundary} from '../../web/petz/native-sprite-boundary.js';
import {constructNativeStateMachine,createNativePetState} from '../../web/petz/native-pet-state.js';
import {createNativePetStateOnLedge} from '../../web/petz/native-pet-state-on-ledge.js';
import {createNativeGoalTokens} from '../../web/petz/native-petting-cleanup.js';
import {constructRestoredArea} from '../../web/petz/native-restored-areas.js';
import {createNativeRestoredClosets} from '../../web/petz/native-restored-closets.js';
import {createNativeBeachConstruction,NATIVE_BEACH_MODULE_SHA256} from '../../web/petz/native-beach-construction.js';
import {createNativeBeachInitialization} from '../../web/petz/native-beach-initialization.js';
import {createNativePlanSunYourself} from '../../web/petz/native-plan-sun-yourself.js';
import {createNativeNurseryConstruction,NATIVE_NURSERY_MODULE_SHA256} from '../../web/petz/native-nursery-construction.js';
import {createNativeNurseryInitialization} from '../../web/petz/native-nursery-initialization.js';
import {createNativePlanRunAround} from '../../web/petz/native-plan-run-around.js';
import {createNativePlanRollOnGround} from '../../web/petz/native-plan-roll-on-ground.js';
import {createNativeKitchenConstruction,NATIVE_KITCHEN_MODULE_SHA256} from '../../web/petz/native-kitchen-construction.js';
import {createNativeKitchenInitialization} from '../../web/petz/native-kitchen-initialization.js';
import {createNativePetRestoredAdmission} from '../../web/petz/native-pet-restored-admission.js';
import {createNativeAreaSurfaceMap} from '../../web/petz/native-area-surface-map.js';
import {wideRoomSurfaceHorizonSegments} from '../../web/petz/native-wide-room-surface-map.js';

const adoptionModule={container:'Area/Adoption Center.env',sha256:'45470f0ea8ee6fce089dea9f974d9d0c94667debed0165b18df5728168b7d1e6'};
const contains=(rows,x,y)=>rows.some(([left,top,right,bottom])=>x>=left&&x<right&&y>=top&&y<bottom);
const rectangle=s=>[s.field140,s.field144,s.field148,s.field14c];

function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),shell={field4fc:3,field368:0,field288:0,field28c:0,field290:1024,field294:768,
  field2ac:{left:-448,top:0,right:1472,bottom:1080},flag2d:1,flag2da:1,flag2db:0,field2f8:-200,field2fc:500,field300:-200,field304:500};
 const world={...heap.hostServices,getScriptCallbackGlobals:()=>shell,getShell:()=>shell,getShlGlobals:()=>shell,
  getNativeAreaConstructionScratch:()=>new Uint8Array(52),getNativeRegionAddStackBytes:n=>new Uint8Array(n),
  getNativeAdoptionAreaScratch:(_a,n)=>new Uint8Array(n),getNativeSnowSceneInitializationStackBytes:(_a,n)=>new Uint8Array(n),
  getNativeFamilyRoomInitializationScratch:(_a,n)=>new Uint8Array(n),restoredFamilyRoom:true,
  getNativeBeachInitializationStackBytes:(_a,n)=>new Uint8Array(n),nextRandom:()=>0,
  getNativeNurseryInitializationStackBytes:(_a,n)=>new Uint8Array(n),
  getNativeKitchenInitializationStackBytes:(_a,n)=>new Uint8Array(n),
  getNativeAlpoPhysicsAreaStackBytes:(_a,n)=>new Uint8Array(n),getNativeAreaLedgeStackBytes:n=>new Uint8Array(n),
  getNativeSnowSpriteStackBytes:(_a,n)=>new Uint8Array(n),restoredRoomSet:{'Adoption Center':{},'Snow Scene':{},Beach:{},Kitchen:{}},
  global66a094:null,global66a810:{field4c:null,field50:0},global66a098:constructNativeSpriteReference({}),
  resolveReferenceLinkHead:(actor,offset)=>actor.execution[`field${offset.toString(16)}`]};
 Object.defineProperty(world,'global66a0a4',{get:()=>world.global66a098.fieldc});
 constructNativeAdoptionReference(heap,heap.registerStaticStorage(new Uint8Array(16)),world);
 const permissions=createNativeAreaPermissions(world),seeds=createNativeSpriteSeed(world),api=createNativeWideRoomRegions(world);
 const data=raw=>{const bytes=heap.bytes(raw);return new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);};
 function makeArea(snow=false){
  const area=snow==='family'?createNativeFamilyRoomConstruction(world).construct(world.allocateNativePetConstruction(0xc8c),{container:'Area/Family Room.env',sha256:NATIVE_FAMILY_ROOM_MODULE_SHA256}):
   snow==='toy'?constructRestoredArea(world,heap,{container:'Area/Toy Closet.env'},'Toy Closet'):
   snow==='beach'?createNativeBeachConstruction(world).construct(world.allocateNativePetConstruction(0xcb4),{container:'Area/Beach.env',sha256:NATIVE_BEACH_MODULE_SHA256}):
   snow==='nursery'?createNativeNurseryConstruction(world).construct(world.allocateNativePetConstruction(0xc84),{container:'Area/Nursery.env',sha256:NATIVE_NURSERY_MODULE_SHA256}):
   snow==='kitchen'?createNativeKitchenConstruction(world).construct(world.allocateNativePetConstruction(0xcc0),{container:'Area/Kitchen.env',sha256:NATIVE_KITCHEN_MODULE_SHA256}):
   snow?createNativeSnowSceneConstruction(world).construct(world.allocateNativePetConstruction(0xcf4),{container:'Area/Snow Scene.env',sha256:NATIVE_SNOW_SCENE_MODULE_SHA256}):
   createNativeDownloadAreaConstruction(world).constructAdoption(world.allocateNativePetConstruction(0xc84),adoptionModule);
  const map=world.allocateNativePetConstruction(32),columns=world.allocateNativePetConstruction(128*4);
  const kitchenStart=[392,392,392,392,392,392,392,392,384,376,376,368,368,360,360,360];
  for(let i=0;i<128;i++)data(columns).setInt32(i*4,snow==='toy'?328:snow==='kitchen'?(kitchenStart[i]??352):300,true);
  data(map).setInt32(0x14,8,true);data(map).setInt32(0x10,128,true);heap.writePointer(map,0x18,columns);area.fieldc28=map;
  if(snow==='family')createNativeFamilyRoomInitialization(world).configureRegions(area);
  else if(snow==='toy')createNativeRestoredClosets(world).configureRegions(area,'Toy Closet');
  else if(snow==='beach')createNativeBeachInitialization(world).configureRegions(area);
  else if(snow==='nursery'){
   const nursery=createNativeNurseryInitialization(world);
   for(let i=0;i<128;i++)data(columns).setInt32(i*4,i>=59&&i<70?432:i===70?440:i>=90&&i<101?504:512,true);
   world.initializeNativeNurseryDownloadArea=()=>{};
   nursery.initialize(area);nursery.configureRegions(area);
  }
  else if(snow==='kitchen')createNativeKitchenInitialization(world).configureRegions(area);
  else if(snow)createNativeSnowSceneInitialization(world).configureRegions(area);
  else createNativeAdoptionAreaInitialization(world).configureRegions(area);
  return area;
 }
 const region=(area,index)=>permissions.invoke(area,area.field0,0xb0,index);
 const rows=(area,index)=>{const r=region(area,index),d=data(r.field0);return Array.from({length:r.field4},(_,i)=>[0,4,8,12].map(n=>d.getInt32(i*16+n,true)));};
 const saved=area=>Array.from({length:area.field66c},(_,index)=>{
  const r=region(area,index);return{record:Uint8Array.from(heap.bytes(area.field668,index*52,52)),rects:r.field0,weights:r.fieldc,
   rectBytes:Uint8Array.from(heap.bytes(r.field0)),weightBytes:Uint8Array.from(heap.bytes(r.fieldc))};
 });
 function unchanged(area,before){
  for(const [index,value]of before.entries()){
   const r=region(area,index);assert.ok(r.field0===value.rects);assert.ok(r.fieldc===value.weights);
   assert.deepEqual(Uint8Array.from(heap.bytes(area.field668,index*52,52)),value.record);
   assert.deepEqual(Uint8Array.from(heap.bytes(r.field0)),value.rectBytes);assert.deepEqual(Uint8Array.from(heap.bytes(r.fieldc)),value.weightBytes);
  }
 }
 return{heap,world,shell,api,data,makeArea,region,rows,saved,unchanged,plantable:(area,x,y)=>seeds.plantable(area,{field0:x,field4:y})};
}

test('restored Adoption native regions and seed planting include added grass while preserving the original center and path',()=>{
 const f=fixture(),area=f.makeArea(),before=f.saved(area),original=new Map([0,2,8].map(index=>[index,f.rows(area,index)])),baseline=f.heap.diagnostics();
 assert.equal(f.plantable(area,-200,500),0);assert.equal(f.api.apply(area,'p4-adoptioncenter'),true);
 for(const index of[0,2,8]){
  const rows=f.rows(area,index),r=f.region(area,index),weights=f.data(r.fieldc);
  for(const [x,y]of[[-200,500],[1200,500],[-200,950],[1200,950],[100,950],[900,950],[600,950]])assert.equal(contains(rows,x,y),true,`region ${index} includes added grass at ${x},${y}`);
  assert.equal(contains(rows,600,790),false,`region ${index} preserves the path's last stone`);
  assert.equal(contains(rows,-200,200),false);assert.equal(contains(rows,1200,200),false);
  for(let y=0;y<768;y+=17)for(let x=0;x<1024;x+=17)assert.equal(contains(rows,x,y),contains(original.get(index),x,y),`region ${index} preserves original membership at ${x},${y}`);
  for(const bounds of original.get(index))assert.ok(rows.some(row=>row.every((v,i)=>v===bounds[i])),'authored rectangles remain exact');
  assert.equal(r.field4,r.field10);assert.ok(r.field8>=r.field4);assert.ok(r.field14>=r.field10);
  for(const [i,[left,top,right,bottom]]of rows.entries())assert.equal(weights.getInt32(i*4,true),(right-left)*(bottom-top));
  assert.deepEqual([r.field1c,r.field20,r.field24,r.field28],[Math.min(...rows.map(r=>r[0])),Math.min(...rows.map(r=>r[1])),Math.max(...rows.map(r=>r[2])),Math.max(...rows.map(r=>r[3]))]);
 }
 for(const [x,y,expected]of[[-200,500,1],[1200,500,1],[100,950,1],[900,950,1],[600,790,0],[600,950,1],[-200,200,0],[400,500,0]])assert.equal(f.plantable(area,x,y),expected);
 for(const index of[3,5,9,11,12,13])assert.deepEqual(Uint8Array.from(f.heap.bytes(area.field668,index*52,52)),before[index].record,'fixed targets remain native');
 f.api.restore();f.unchanged(area,before);assert.deepEqual(f.heap.diagnostics(),baseline);assert.equal(f.plantable(area,-200,500),0);
 assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('lighting changes are idempotent and room, edition and Classic changes restore original buffers without leaks',()=>{
 const f=fixture(),first=f.makeArea(),second=f.makeArea(),firstBefore=f.saved(first),secondBefore=f.saved(second),baseline=f.heap.diagnostics();
 assert.equal(f.api.apply(first,'p4-adoptioncenter'),true);const wide=f.saved(first),allocated=f.heap.diagnostics();
 for(const key of['p4-adoptioncentern','p4-adoptioncenterr','p4-adoptioncenter']){
  assert.equal(f.api.apply(first,key),true);f.unchanged(first,wide);assert.deepEqual(f.heap.diagnostics(),allocated);
 }
 assert.equal(f.api.apply(second,'p4-adoptioncenter'),true);f.unchanged(first,firstBefore);
 assert.equal(f.api.apply(second,'adoptioncenter'),false);f.unchanged(second,secondBefore);assert.deepEqual(f.heap.diagnostics(),baseline);
 for(let i=0;i<3;i++){f.api.apply(first,'p4-adoptioncenter');f.api.restore();f.api.restore();f.unchanged(first,firstBefore);assert.deepEqual(f.heap.diagnostics(),baseline);}
});

test('custom region modifiers, shelves and sprite grab rectangles keep their original geometry',()=>{
 const f=fixture(),area=f.makeArea(),modifier={field0:{address:1}},region=f.region(area,2);region.field2c=modifier;
 const ledges=createNativeAdoptionAreaInitialization(f.world),ledge=ledges.constructLedge(f.world.allocateNativePetConstruction(48),{field0:100,field4:400,field8:150,fieldc:402},1,1);
 ledges.appendLedge(area,ledge);
 const actor=createNativeSnowSprite(f.world).construct(f.world.allocateNativePetConstruction(0x3c74)),s=actor.execution;
 Object.assign(s,{field140:30,field144:40,field148:65,field14c:75,field3bb0:29,field3bb4:39,field3bb8:66,field3bbc:76});
 const before=f.saved(area),ledgeBytes=Uint8Array.from(f.heap.bytes(ledge)),actorBytes=Uint8Array.from(f.heap.bytes(actor)),baseline=f.heap.diagnostics();
 f.api.apply(area,'p4-adoptioncenter');
 assert.deepEqual(Uint8Array.from(f.heap.bytes(area.field668,2*52,52)),before[2].record);assert.ok(f.region(area,2).field2c===modifier);
 assert.deepEqual(Uint8Array.from(f.heap.bytes(ledge)),ledgeBytes);assert.deepEqual(Uint8Array.from(f.heap.bytes(actor)),actorBytes);
 assert.equal(area.field65c,1);assert.ok(f.heap.readPointer(area.field658,0)===ledge);
 f.api.restore();f.unchanged(area,before);assert.deepEqual(f.heap.diagnostics(),baseline);
});

function adoptionWall(f,area){
 const initialization=createNativeAdoptionAreaInitialization(f.world);
 const ledge=initialization.constructLedge(f.world.allocateNativePetConstruction(48),{field0:720,field4:191,field8:975,fieldc:193},1,1);
 initialization.appendLedge(area,ledge);return ledge;
}

function queryLedges(f,area){
 const api=createNativeAlpoPhysicsArea(f.world),raw=f.world.allocateNativePetConstruction(12),views=createNativeHeapRecordViews(f.heap,raw);
 views.pointers.add(0);const vector=views.record(0,12);
 vector.field0=f.world.allocateNativePetConstruction(1);vector.field4=0;vector.field8=0;
 api.invoke(area,area.field0,0xac,vector,0,0);
 const rows=Array.from({length:vector.field4},(_,i)=>{
  const rows=createNativeHeapRecordViews(f.heap,vector.field0);for(const offset of[0,4,8,12])rows.pointers.add(i*16+offset);
  return rows.record(i*16,16);
 });
 return{rows,close(){for(const row of rows)api.destroy(row);f.world.freeNativePetConstruction(vector.field0);f.world.freeNativePetConstruction(raw);}};
}

const ledgeRectangle=ledge=>[ledge.fieldc,ledge.field10,ledge.field14,ledge.field18];

test('native Adoption ledge queries reach both wall wings without crossing the building and bushes',()=>{
 const f=fixture(),area=f.makeArea(),original=adoptionWall(f,area),before=f.saved(area),bounds=ledgeRectangle(original);
 const initial=queryLedges(f,area);assert.deepEqual(initial.rows.map(row=>ledgeRectangle(row.fieldc)),[[720,191,975,193]]);initial.close();
 f.api.apply(area,'p4-adoptioncenter');
 const held=queryLedges(f,area),wide=held.rows.map(row=>row.fieldc),added=wide.find(ledge=>ledge!==original);
 assert.equal(wide.length,2);assert.ok(wide[0]===original);assert.deepEqual(ledgeRectangle(original),[720,191,1472,193]);
 assert.deepEqual(ledgeRectangle(added),[-448,191,40,193]);assert.equal(added.flag28,1);assert.equal(added.flag29,1);
 const wallRows=wide.map(ledgeRectangle);
 for(const x of[-447,-200,0,39,720,1200,1471])assert.equal(contains(wallRows,x,192),true);
 for(const [x,y]of[[-449,192],[40,192],[400,192],[719,192],[1472,192],[-200,190],[1200,193]])assert.equal(contains(wallRows,x,y),false);
 const allocated=f.heap.diagnostics(),wideRegions=f.saved(area);
 for(const key of['p4-adoptioncentern','p4-adoptioncenterr','p4-adoptioncenter']){
  assert.equal(f.api.apply(area,key),true);assert.equal(area.field65c,2);assert.ok(f.heap.readPointer(area.field658,4)===added);
  assert.deepEqual(f.heap.diagnostics(),allocated);f.unchanged(area,wideRegions);
 }
 const boundaries=createNativeSpriteBoundary(f.world),registration=createNativeAreaLedgeRegistration(f.world);
 const other=boundaries.construct(f.world.allocateNativePetConstruction(48),{field0:500,field4:450,field8:550,fieldc:452},1,1);
 registration.add(area,other);const otherBytes=Uint8Array.from(f.heap.bytes(other));
 f.api.restore();f.unchanged(area,before);assert.deepEqual(ledgeRectangle(original),bounds);
 assert.equal(area.field65c,2);assert.ok(f.heap.readPointer(area.field658,0)===original);assert.ok(f.heap.readPointer(area.field658,4)===other);
 assert.deepEqual(Uint8Array.from(f.heap.bytes(other)),otherBytes);
 assert.ok(held.rows[0].fieldc===original);assert.equal(held.rows[1].fieldc,null,'destroying the added wall invalidates retained native query references');
 held.close();const stable=f.heap.diagnostics();
 for(let i=0;i<3;i++){
  f.api.apply(area,'p4-adoptioncenter');assert.equal(area.field65c,3);f.api.restore();f.api.restore();
  assert.equal(area.field65c,2);assert.ok(f.heap.readPointer(area.field658,4)===other);assert.deepEqual(f.heap.diagnostics(),stable);
 }
 const remaining=queryLedges(f,area);assert.deepEqual(remaining.rows.map(row=>ledgeRectangle(row.fieldc)),[bounds,[500,450,550,452]]);remaining.close();
 assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('Adoption travel retains and reuses both native wall supports until Classic restoration',()=>{
 const f=fixture(),area=f.makeArea(),other=f.makeArea('family'),original=adoptionWall(f,area);
 const before=f.saved(area),otherBefore=f.saved(other),bounds=ledgeRectangle(original);
 f.api.apply(area,'p4-adoptioncenter');const held=queryLedges(f,area),added=held.rows[1].fieldc;
 const retained=()=>{
  assert.equal(area.field65c,2);assert.ok(f.heap.readPointer(area.field658,0)===original);assert.ok(f.heap.readPointer(area.field658,4)===added);
  assert.ok(held.rows[0].fieldc===original);assert.ok(held.rows[1].fieldc===added);
  assert.deepEqual(ledgeRectangle(original),[720,191,1472,193]);assert.deepEqual(ledgeRectangle(added),[-448,191,40,193]);
 };
 retained();f.api.leave();f.unchanged(area,before);retained();
 f.api.apply(other,'p4-familyroom');f.api.leave();f.unchanged(other,otherBefore);retained();
 const stable=f.heap.diagnostics();
 for(const key of['p4-adoptioncentern','p4-adoptioncenterr','p4-adoptioncenter']){
  assert.equal(f.api.apply(area,key),true);retained();assert.equal(f.plantable(area,-200,500),1);
  f.api.leave();f.unchanged(area,before);retained();assert.equal(f.plantable(area,-200,500),0);
  assert.deepEqual(f.heap.diagnostics(),stable,'travel reuses the wall objects and releases temporary region buffers');
 }
 f.api.restore();f.unchanged(area,before);f.unchanged(other,otherBefore);
 assert.equal(area.field65c,1);assert.ok(f.heap.readPointer(area.field658,0)===original);assert.deepEqual(ledgeRectangle(original),bounds);
 assert.ok(held.rows[0].fieldc===original);assert.equal(held.rows[1].fieldc,null,'Classic invalidates the retired wall reference');
 held.close();const restored=f.heap.diagnostics();f.api.restore();assert.deepEqual(f.heap.diagnostics(),restored);
 assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('Classic, stock edition and room changes retire only the added Adoption wall and clear its retained references',()=>{
 const f=fixture(),first=f.makeArea(),second=f.makeArea(),firstWall=adoptionWall(f,first),secondWall=adoptionWall(f,second);
 const original=[720,191,975,193],beforeFirst=f.saved(first),beforeSecond=f.saved(second);
 for(const change of[()=>f.api.restore(),()=>f.api.apply(first,'adoptioncenter'),()=>f.api.apply(second,'p4-adoptioncenter')]){
  f.api.apply(first,'p4-adoptioncenter');const held=queryLedges(f,first),added=held.rows.find(row=>row.fieldc!==firstWall);
  change();assert.equal(first.field65c,1);assert.ok(f.heap.readPointer(first.field658,0)===firstWall);
  assert.deepEqual(ledgeRectangle(firstWall),original);assert.equal(added.fieldc,null);f.unchanged(first,beforeFirst);
  held.close();f.api.restore();assert.equal(second.field65c,1);assert.deepEqual(ledgeRectangle(secondWall),original);f.unchanged(second,beforeSecond);
 }
 const baseline=f.heap.diagnostics();
 for(let i=0;i<3;i++){
  f.api.apply(first,'p4-adoptioncenter');f.api.apply(second,'p4-adoptioncenter');f.api.apply(second,'adoptioncenter');
  assert.deepEqual(f.heap.diagnostics(),baseline);assert.equal(first.field65c,1);assert.equal(second.field65c,1);
 }
 assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('restoring wall ledges exits removed wing perches and keeps center perches and unrelated goals',()=>{
 const f=fixture(),area=f.makeArea(),original=adoptionWall(f,area),physics=createNativeAlpoPhysicsArea(f.world),transitions=[];
 f.world.global66a820=area;
 Object.assign(f.world,{nextMilliseconds:()=>170,
  petStateMachineNewState:(actor,state)=>createNativePetState(actor,f.world).baseNewState(state),
  dispatchPetStateTask:function*(actor,machine,enter,exit){
   transitions.push([actor,machine.field4,enter,exit]);
   if(machine.field4===48)return yield* createNativePetStateOnLedge(f.world).executeTask(actor,enter,exit);
   assert.equal(machine.field4,0);
  },
 });
 function pet(){
  const actor=createNativeActorStorage(f.heap,f.world.allocateNativePetConstruction(0x4be4),'pet'),s=actor.execution;
  actor.kind='pet';actor.id=1;actor.guidHex='0'.repeat(32);s.field0={address:0x5b88c0};s.field3b64=area;
  constructNativeStateMachine(actor.stateMachine);
  for(const ref of[s.field495c,s.field4bb0])Object.assign(ref,{field0:NATIVE_LEDGE_REFERENCE_TABLE,field4:ref,field8:ref,fieldc:null});
  const tokens=createNativeGoalTokens(actor,f.world),goals=Array.from({length:10},()=>{
   const goal=tokens.constructGoal({});
   Object.defineProperty(goal.field40,'fieldcc',{get:()=>goal.field40.fieldc0.fieldc});
   return goal;
  });
  s.field3d50={field0:{address:0x5bf1ec},field10:actor,field14:goals,field18:10};
  return actor;
 }
 const perched=pet(),approaching=pet(),pending=pet(),rightWing=pet(),unrelated=pet(),actors=[perched,approaching,pending,rightWing,unrelated];
 const rows=f.world.allocateNativePetConstruction(actors.length*4);
 actors.forEach((actor,index)=>f.heap.writePointer(rows,index*4,actor));area.field110=rows;area.field114=actors.length;
 f.api.apply(area,'p4-adoptioncenter');const added=f.heap.readPointer(area.field658,4),addedOwner=f.heap.owner(added);
 function goal(actor,index,id,ledge=null){
  const row=actor.execution.field3d50.field14[index];row.field4=id;row.field34=1;row.field38=50;
  if(ledge){row.field40.field4=5;row.field40.field34=1;row.field40.field38=8;physics.assign(row.field40.fieldc0,ledge);}
 }
 function perch(actor,ledge,x){
  const s=actor.execution;actor.stateMachine.field4=48;physics.assign(s.field495c,ledge);physics.assign(s.field4bb0,ledge);
  s.field140=x-20;s.field148=x+20;s.field144=151;s.field14c=211;
  s.field367c=ledge;s.flag3ea0=1;ledge.field2c++;
 }
 goal(perched,0,5,added);goal(perched,1,72);perch(perched,added,-200);
 goal(approaching,0,5,added);goal(approaching,1,73);
 goal(pending,0,72);goal(pending,1,5,added);goal(pending,2,73);goal(pending,3,5,added);
 goal(rightWing,0,5,original);goal(rightWing,1,74);perch(rightWing,original,1200);
 goal(unrelated,0,5,original);perch(unrelated,original,800);
 let retired=false;const free=f.world.freeNativePetConstruction;
 f.world.freeNativePetConstruction=raw=>{
  if(f.heap.owner(raw)===addedOwner){
   retired=true;assert.equal(f.data(added).getInt32(0x2c,true),0,'the real OnLedge exit releases occupancy before the Boundary is freed');
   assert.equal(perched.execution.field367c,null);assert.equal(perched.stateMachine.field4,0);assert.equal(approaching.stateMachine.field4,0);
   for(const actor of[perched,approaching,pending]){
    assert.notEqual(actor.execution.field4968,added);assert.notEqual(actor.execution.field4bbc,added);
    for(const row of actor.execution.field3d50.field14)assert.notEqual(row.field40.fieldcc,added);
   }
  }
  free(raw);
 };
 f.api.restore();assert.equal(retired,true);assert.equal(perched.execution.flag3ea0,0);
 assert.equal(rightWing.stateMachine.field4,0);assert.equal(rightWing.execution.field367c,null);assert.equal(rightWing.execution.field4968,null);
 assert.equal(rightWing.execution.field4bbc,null);assert.equal(rightWing.execution.flag3ea0,0);
 const ids=actor=>actor.execution.field3d50.field14.filter(row=>row.field4!==-1).map(row=>row.field4);
 assert.deepEqual(ids(perched),[72]);assert.deepEqual(ids(approaching),[73]);assert.deepEqual(ids(pending),[72,73]);assert.deepEqual(ids(rightWing),[74]);
 assert.equal(transitions.filter(([actor,state,enter,exit])=>actor===perched&&state===48&&!enter&&exit).length,1);
 assert.equal(transitions.filter(([actor,state,enter,exit])=>actor===rightWing&&state===48&&!enter&&exit).length,1);
 assert.equal(transitions.some(([actor])=>actor===pending||actor===unrelated),false,'queued goals and the surviving wall do not disturb unrelated current states');
 assert.equal(unrelated.stateMachine.field4,48);assert.ok(unrelated.execution.field367c===original);assert.equal(original.field2c,1);
 assert.ok(unrelated.execution.field3d50.field14[0].field40.fieldcc===original);
 for(const actor of[perched,rightWing])assert.doesNotThrow(()=>createNativePetState(actor,f.world).updateState());
 assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('soil plots, island water, sky strips and fixed object targets retain their distinct extension rules',()=>{
 const edge={horizonLeft:280,horizonRight:280};
 let extra=wideRoomRegionAdditions('p4-backyard',0,[[50,325,260,455]],edge);
 assert.equal(contains(extra,-200,350),true);for(const [x,y]of[[-200,500],[1200,350],[100,950]])assert.equal(contains(extra,x,y),false);
 const shore=[[50,334,131,605],[131,277,302,617],[302,312,555,628],[555,275,835,667],[835,264,1023,435],[835,540,1023,703]];
 extra=wideRoomRegionAdditions('p4-southseas',0,shore,edge);
 for(const [x,y]of[[-200,400],[1200,350],[1200,600]])assert.equal(contains(extra,x,y),true);
 for(const [x,y]of[[-200,650],[1200,480],[100,950],[900,950]])assert.equal(contains(extra,x,y),false);
 extra=wideRoomRegionAdditions('p4-beach',6,[[0,0,1024,75]],edge);
 assert.equal(contains(extra,-200,40),true);assert.equal(contains(extra,1200,40),true);assert.equal(contains(extra,-200,100),false);assert.equal(contains(extra,100,40),false);
 for(const index of[3,5,9,11,12,13])assert.deepEqual(wideRoomRegionAdditions('p4-adoptioncenter',index,[[0,0,1024,768]],edge),[]);
 assert.deepEqual(wideRoomRegionAdditions('p4-kitchen',3,[[241,0,356,64]],edge),
  [[-448,0,-176,268],[-176,0,0,152],[1024,0,1120,74],[1120,0,1184,146],[1184,0,1472,263]]);
 assert.deepEqual(wideRoomRegionAdditions('custom-room',0,[[0,300,1024,768]],edge),[]);
});

test('native snowball ground accepts a drag in an added wing and restores its exact Classic bounds',()=>{
 const f=fixture(),area=f.makeArea(true),snow=createNativeSnowSprite(f.world),actor=snow.construct(f.world.allocateNativePetConstruction(0x3c74)),s=actor.execution;
 Object.assign(s,{field140:0,field144:300,field148:1024,field14c:768,field3b64:area});area.fieldae4=actor;f.world.global66a820=area;
 const before=f.saved(area),baseline=f.heap.diagnostics();
 assert.equal(snow.dragged(actor),false);assert.equal(s.flag3c60,0);
 assert.equal(f.api.apply(area,'p4-snowscene'),true);assert.deepEqual(rectangle(s),[-448,300,1472,1080]);
 assert.equal(snow.dragged(actor),false);assert.equal(s.flag3c60,1);f.shell.field300=-230;
 assert.equal(snow.dragged(actor),true);
 f.api.restore();assert.deepEqual(rectangle(s),[0,300,1024,768]);f.unchanged(area,before);assert.deepEqual(f.heap.diagnostics(),baseline);
 assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('Beach sunbathing keeps its original rug while rolling and running can choose added sand',()=>{
 const f=fixture(),area=f.makeArea('beach'),before=f.saved(area),sunRows=f.rows(area,7),baseline=f.heap.diagnostics();
 assert.deepEqual(sunRows,[[175,300,625,425]]);assert.equal(f.api.apply(area,'p4-beach'),true);f.world.global66a820=area;
 assert.deepEqual(f.rows(area,7),sunRows);
 assert.deepEqual(Uint8Array.from(f.heap.bytes(area.field668,7*52,52)),before[7].record,'sunbathing storage and cached bounds stay exact');
 for(const index of[0,4,8]){
  assert.equal(contains(f.rows(area,index),-200,500),true);assert.equal(contains(f.rows(area,index),1200,500),true);
  assert.equal(contains(f.rows(area,index),500,950),true);
 }
 for(const [x,y]of[[-200,350],[1200,350],[500,950]])assert.equal(contains(f.rows(area,7),x,y),false);
 const actor=createNativeActorStorage(f.heap,f.world.allocateNativePetConstruction(0x4be4),'pet'),s=actor.execution,walks=[];
 s.field0={address:0x5b88c0};
 const dispatch=(owner,_table,slot,...args)=>{
  assert.ok(owner===actor);if(slot===0x740)return;if(slot===0x6b4){walks.push(args);return;}assert.fail(`Unexpected ground activity slot ${slot}`);
 };
 Object.assign(f.world,{invokeNativeSunYourselfPlanVirtual:dispatch,invokeNativeRollOnGroundPlanVirtual:dispatch});
 const chosen=()=>[s.field4b78,s.field4b7c,s.field4b80,s.field4b84];
 for(const samples of[[4,0,0],[8,1000,2000],[12,32764,32764]]){
  const draws=[...samples];f.world.nextRandom=()=>{assert.ok(draws.length);return draws.shift();};
  createNativePlanSunYourself(f.world).execute(actor,{field4:95,field34:0,field38:0});
  assert.deepEqual(chosen(),sunRows[0]);const [x,y]=walks.at(-1);assert.ok(x>=175&&x<=625&&y>=300&&y<=425);assert.equal(draws.length,0);
 }
 const draws=[4,0,0];f.world.nextRandom=()=>{assert.ok(draws.length);return draws.shift();};
 createNativePlanRollOnGround(f.world).execute(actor,{field4:73,field34:0,field38:0});
 assert.deepEqual(chosen(),[-448,450,0,1080]);assert.deepEqual(walks.at(-1),[-448,450]);assert.equal(draws.length,0);
 f.world.freeNativePetConstruction(f.heap.owner(actor));f.api.restore();f.unchanged(area,before);
 assert.deepEqual(f.heap.diagnostics(),baseline);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('the wide Nursery gives Run Around one clear floor across the visible room and restores Classic',()=>{
 const f=fixture(),area=f.makeArea('nursery'),map=area.fieldc28;
 f.world.global66a820=area;
 const before=f.saved(area),baseline=f.heap.diagnostics(),admission=createNativePetRestoredAdmission(f.world);
 const floor=x=>admission.floor(area,area.field0,{field0:x,field4:500}),surface=createNativeAreaSurfaceMap(f.world);
 const fixed=()=>{
  assert.deepEqual(f.rows(area,13),[[507,367,553,426]]);
  assert.equal(area.field65c,2);
  assert.deepEqual([0,1].map(i=>{
   const ledge=f.heap.readPointer(area.field658,i*4);
   return [ledge.fieldc,ledge.field10,ledge.field14,ledge.field18];
  }),[[710,299,840,304],[150,348,375,353]]);
 };
 const running=(left,top,right,bottom)=>{
  const r=f.region(area,4);
  assert.deepEqual(f.rows(area,4),[[left,top,right,bottom]]);
  assert.deepEqual([r.field1c,r.field20,r.field24,r.field28],[left,top,right,bottom]);
  assert.equal(r.field10,1);
  assert.equal(f.data(r.fieldc).getInt32(0,true),(right-left)*(bottom-top));
  fixed();
 };
 assert.deepEqual(f.rows(area,4),[[75,350,950,650]]);
 assert.equal(f.api.apply(area,'nursery'),true);
 running(-373,512,1398,962);
 for(const [x,y]of[[-448,440],[63,440],[64,512],[463,512],[464,440],[530,440],[631,440],[632,512],
  [760,504],[911,512],[912,496],[959,496],[960,440],[1471,440]])assert.equal(floor(x),y,`Nursery floor at ${x}`);
 assert.equal(surface.lowestHorizon(map,-448,63),440);assert.equal(surface.lowestHorizon(map,63,64),512);
 const allocated=f.heap.diagnostics();
 assert.equal(f.api.apply(area,'nurseryn'),true);
 Object.assign(f.shell.field2ac,{left:-442,top:0,right:1465,bottom:888});
 assert.equal(f.api.fit(),true);running(-367,512,1391,770);
 const actor=createNativeActorStorage(f.heap,f.world.allocateNativePetConstruction(0x4be4),'pet'),s=actor.execution;
 s.field0={address:0x5b88c0};s.field3d50={field0:{address:0x5bf1ec}};
 f.world.invokeNativeRunAroundPlanManagerVirtual=(_manager,_table,slot)=>assert.equal(slot,0x68);
 createNativePlanRunAround(f.world).execute(actor,{field4:74,field34:0,field38:0});
 assert.deepEqual([s.field4b78,s.field4b7c,s.field4b80,s.field4b84],[-367,512,1391,770]);
 f.world.freeNativePetConstruction(f.heap.owner(actor));
 Object.assign(f.shell.field2ac,{left:62,top:0,right:962,bottom:600});
 assert.equal(f.api.fit(),true);running(137,512,888,556);
 assert.equal(f.api.fit(),false);
 f.shell.field2ac.bottom=500;assert.equal(f.api.fit(),true);
 assert.deepEqual(f.rows(area,4),[]);
 const empty=f.region(area,4);
 assert.deepEqual([empty.field10,empty.field1c,empty.field20,empty.field24,empty.field28],[0,0,0,0,0]);
 f.shell.field2ac.bottom=768;assert.equal(f.api.fit(),true);running(137,512,888,650);
 assert.deepEqual(f.heap.diagnostics(),allocated);
 f.api.restore();f.unchanged(area,before);fixed();
 assert.equal(floor(63),512);assert.equal(floor(530),432);
 assert.deepEqual(wideRoomSurfaceHorizonSegments(map),[]);
 assert.deepEqual(f.heap.diagnostics(),baseline);
});

test('the wide Nursery overlay follows the running floor and keeps the night-light on the wall',()=>{
 const f=fixture(),area=f.makeArea('nursery');
 f.api.apply(area,'nurseryn');
 const geometry=debugGeometry(f,area);
 assert.deepEqual(geometry.rects.filter(r=>r.kind==='region').map(r=>[r.label,r.x,r.y,r.width,r.height]),
  [['Region 4: Running',75,512,1771,450],['Region 13: Night-light outlet',955,367,46,59]]);
 const horizon=geometry.polygons.find(p=>p.label==='Floor horizon').points;
 assert.deepEqual(horizon[0],[0,440]);assert.deepEqual(horizon.at(-1),[1920,440]);
 f.api.restore();
});

test('added floor and sky regions keep to the part of a cropped wide room the window shows, and follow its resizes',()=>{
 // A 1500 by 800 window shows native x -238..1262 and rows 0..778 of the widescreen Beach.
 const f=fixture(),area=f.makeArea('beach'),before=f.saved(area),baseline=f.heap.diagnostics();
 const original=new Map([0,4,6,8].map(index=>[index,f.rows(area,index)])),full={...f.shell.field2ac},crop={left:-238,top:0,right:1262,bottom:778};
 const added=index=>f.rows(area,index).slice(original.get(index).length);
 const within=(rows,{left,top,right,bottom})=>rows.every(([l,t,r,b])=>l>=left&&t>=top&&r<=right&&b<=bottom&&l<r&&t<b);
 Object.assign(f.shell.field2ac,crop);
 assert.equal(f.api.apply(area,'p4-beach'),true);f.world.global66a820=area;
 for(const index of[0,4,6,8]){
  const rows=f.rows(area,index),r=f.region(area,index),weights=f.data(r.fieldc);
  assert.deepEqual(rows.slice(0,original.get(index).length),original.get(index),`region ${index} keeps its authored rectangles`);
  assert.ok(added(index).length>0&&within(added(index),crop),`region ${index} adds only terrain the window shows`);
  assert.equal(r.field4,r.field10);assert.ok(r.field8>=r.field4);assert.ok(r.field14>=r.field10);
  for(const [i,[left,top,right,bottom]]of rows.entries())assert.equal(weights.getInt32(i*4,true),(right-left)*(bottom-top));
  assert.deepEqual([r.field1c,r.field20,r.field24,r.field28],[Math.min(...rows.map(r=>r[0])),Math.min(...rows.map(r=>r[1])),Math.max(...rows.map(r=>r[2])),Math.max(...rows.map(r=>r[3]))]);
 }
 // The roll that walked to the wide room's left edge in the full window now stops at the visible one.
 const actor=createNativeActorStorage(f.heap,f.world.allocateNativePetConstruction(0x4be4),'pet'),s=actor.execution,walks=[];
 s.field0={address:0x5b88c0};
 f.world.invokeNativeRollOnGroundPlanVirtual=(owner,_table,slot,...args)=>{
  assert.ok(owner===actor);if(slot===0x740)return;if(slot===0x6b4){walks.push(args);return;}assert.fail(`Unexpected ground activity slot ${slot}`);
 };
 const draws=[4,0,0];f.world.nextRandom=()=>{assert.ok(draws.length);return draws.shift();};
 createNativePlanRollOnGround(f.world).execute(actor,{field4:73,field34:0,field38:0});
 assert.deepEqual([s.field4b78,s.field4b7c,s.field4b80,s.field4b84],[-238,450,0,778]);assert.deepEqual(walks.at(-1),[-238,450]);
 f.world.freeNativePetConstruction(f.heap.owner(actor));
 // A window that shows the whole wide room gives the whole added terrain back, in the same storage.
 const fitted=f.heap.diagnostics();
 Object.assign(f.shell.field2ac,full);assert.equal(f.api.fit(),true);
 for(const index of[0,4,8])assert.equal(contains(added(index),-440,1070),true,`region ${index} reaches the wide room's corner again`);
 assert.equal(contains(added(6),-440,40),true);assert.deepEqual(f.heap.diagnostics(),fitted);
 // A window narrower than the original room hides both wings and the added floor.
 Object.assign(f.shell.field2ac,{left:62,top:0,right:962,bottom:600});assert.equal(f.api.fit(),true);
 for(const index of[0,4,6,8])assert.deepEqual(f.rows(area,index),original.get(index));
 assert.equal(f.api.fit(),false,'unchanged bounds keep the fitted regions');
 f.api.restore();f.unchanged(area,before);assert.equal(f.api.fit(),false,'Classic has nothing to fit');
 assert.deepEqual(f.heap.diagnostics(),baseline);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('restoring after native Snow ground retirement never touches its freed actor',()=>{
 const f=fixture(),area=f.makeArea(true),before=f.saved(area),baseline=f.heap.diagnostics(),snow=createNativeSnowSprite(f.world);
 const actor=snow.construct(f.world.allocateNativePetConstruction(0x3c74));area.fieldae4=actor;
 Object.assign(actor.execution,{field140:0,field144:300,field148:1024,field14c:768});
 f.api.apply(area,'p4-snowscene');area.fieldae4=null;snow.deleteActor(actor,1);
 assert.doesNotThrow(()=>f.api.restore());f.unchanged(area,before);assert.deepEqual(f.heap.diagnostics(),baseline);
});

function debugGeometry(f,area){
 const renderer=f.world.allocateNativePetConstruction(16),front=f.world.allocateNativePetConstruction(0xa0),source={};
 f.heap.writePointer(renderer,12,front);f.heap.writePointer(front,0x9c,source);f.data(front).setInt32(12,576,true);f.data(front).setInt32(16,128,true);
 Object.assign(f.world,{global668e30:renderer,global66a820:area,nextUnixTime:()=>0,nextRandom:()=>assert.fail('debug geometry must not draw random numbers')});
 Object.assign(f.shell,{field2bc:448,field2c0:0});
 const client={children:[],appendChild(node){this.children.push(node);},ownerDocument:{createElement(){return{dataset:{},style:{},setAttribute(){},remove(){}};}}};
 const canvas={width:1920,height:1080},records=[],debug=createBrowserDebugGeometry(f.world,{client:()=>client,canvas:()=>canvas,overlay:value=>records.push(value)});
 debug.display(canvas,{source,x:0,y:0,sourceX:128,sourceY:128});debug.set(true);
 const {geometry}=records.at(-1);
 debug.dispose();f.world.global668e30=null;
 f.world.freeNativePetConstruction(front);f.world.freeNativePetConstruction(renderer);
 return geometry;
}

test('debug geometry publishes the actual expanded native regions with the widescreen offset applied once',()=>{
 const f=fixture(),area=f.makeArea();
 adoptionWall(f,area);
 f.api.apply(area,'p4-adoptioncenter');const before=f.saved(area),baseline=f.heap.diagnostics();
 const geometry=debugGeometry(f,area);
 const actual=geometry.polygons.filter(row=>row.label==='Region 2: Planting seeds').map(row=>row.points);
 const expected=regionOutlines(f.rows(area,2)).filter(row=>!row.hole).map(row=>row.points.map(([x,y])=>[x+448,y]));
 assert.deepEqual(actual,expected);assert.ok(actual.flat().some(([x,y])=>x===0&&y===320));
 assert.deepEqual(geometry.rects.filter(row=>/^Ledge [12]$/.test(row.label)).map(row=>[row.label,row.x,row.y,row.width,row.height]),
  [['Ledge 1',1168,191,752,2],['Ledge 2',0,191,488,2]]);
 f.unchanged(area,before);assert.deepEqual(f.heap.diagnostics(),baseline);
 f.api.restore();
});

test('restored wall additions preserve fixture gaps and stay above each side horizon',()=>{
 const cases=[
  ['p4-familyroom',[[0,0,243,140],[0,140,111,224],[0,224,82,289],[813,233,1024,289]],[-200,100],[1200,100],[1030,100]],
  ['p4-kitchen',[[241,0,356,64],[925,0,1024,75]],[-200,100],[1200,100],[-150,200]],
  ['p4-arabia',[[493,53,547,163],[1008,0,1023,315]],null,[1200,200],[-200,100]],
  ['p4-backyard',[[0,163,221,280],[881,147,964,255]],[-200,200],[1200,200],[1218,200]],
  ['p4-wildwest',[[280,38,376,246],[929,0,1023,152]],null,[1200,100],[-200,100]],
  ['p4-clothescloset',[[0,0,100,185],[0,185,104,307],[544,0,1024,50],[618,50,1024,105],[910,105,1024,155],[929,155,1024,237],[948,237,1024,307]],[-200,200],[1200,200],[1200,320]],
  ['p4-toycloset',[[0,0,70,55],[0,55,78,203],[0,203,82,327],[822,281,935,328]],[-200,200],[1200,200],[1030,200]],
 ];
 for(const [key,rows,left,right,excluded]of cases){
  const extra=wideRoomRegionAdditions(key,3,rows,{horizonLeft:300,horizonRight:300});
  for(const point of[left,right].filter(Boolean))assert.equal(contains(extra,...point),true,`${key} extends its edge wall`);
  assert.equal(contains(extra,...excluded),false,`${key} keeps fixture and window gaps`);
  for(const [x0,y0,x1,y1]of extra){if(key!=='p4-backyard')assert.ok(x1<=0||x0>=1024);assert.ok(y0>=0&&y1<=300);assert.ok(x0<x1&&y0<y1);}
  assert.equal(contains(extra,-200,950),false);assert.equal(contains(extra,1200,950),false);
 }
 const clipped=wideRoomRegionAdditions('p4-clothescloset',3,[[0,0,100,307],[948,237,1024,307]],{horizonLeft:150,horizonRight:250});
 assert.equal(contains(clipped,-200,149),true);assert.equal(contains(clipped,-200,150),false);
 assert.equal(contains(clipped,1200,249),true);assert.equal(contains(clipped,1200,250),false);
 const toyRows=[[0,0,70,55],[0,55,78,203],[0,203,82,327],[822,281,935,328]];
 for(const [horizon,bottom]of[[150,150],[328,327],[0,327]]){
  const extra=wideRoomRegionAdditions('p4-toycloset',3,toyRows,{horizonRight:horizon});
  assert.equal(contains(extra,1200,bottom-1),true);assert.equal(contains(extra,1200,bottom),false);
  assert.equal(contains(extra,1030,100),false);assert.equal(contains(extra,1040,100),true);
 }
});

test('overlapping wall edge bands are an exact disjoint union without extra mounting coverage',()=>{
 const extra=wideRoomRegionAdditions('p4-arabia',3,[[0,0,100,100],[0,50,150,150],[0,180,120,220],[200,150,300,180]],{horizonLeft:200,horizonRight:200});
 assert.equal(extra.reduce((sum,[l,t,r,b])=>sum+(r-l)*(b-t),0),448*(150+20));
 for(let i=0;i<extra.length;i++)for(let j=i+1;j<extra.length;j++){
  const a=extra[i],b=extra[j];assert.equal(Math.max(a[0],b[0])<Math.min(a[2],b[2])&&Math.max(a[1],b[1])<Math.min(a[3],b[3]),false);
 }
 assert.equal(contains(extra,-200,120),true);assert.equal(contains(extra,-200,165),false);assert.equal(contains(extra,-200,190),true);
 assert.equal(contains(extra,1200,50),false,'interior patches do not create a right wall');
});

test('Family Room changes hide a mounted School Clock outside the wall and publish it again at its exact position',()=>{
 const f=fixture(),{world,heap,shell}=f,wide=f.makeArea('family');
 world.restoredFamilyRoom=false;
 const small=f.makeArea('family'),manager=createNativeOberonStorage(heap,world.allocateNativePetConstruction(0x64));
 manager.field58=world.allocateNativePetConstruction(1);manager.field5c=0;manager.field60=0;
 world.getNativeSimpleClockStackBytes=(_a,n)=>new Uint8Array(n);
 world.getNativeWorldFrameOutputStackBytes=n=>new Uint8Array(n);
 const frames=createNativeWorldFrameOutput(world),output=nativeWorldFrameOutputVector(manager);
 const module=NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.find(row=>row.container==='Toyz/School Clock.toy');
 const actor=createNativeSimpleClock(world).construct(world.allocateNativePetConstruction(0x3c8c),module),s=actor.execution;
 const original=[1060,65,1154,159];
 [s.field140,s.field144,s.field148,s.field14c]=original;
 Object.assign(s,{flag3669:0,flag3665:1,field3c38:null});
 function enter(area){
  if(world.global66a820)world.global66a820.field114=0;
  world.global66a820=area;s.field3b64=area;
  area.field110=world.allocateNativePetConstruction(4);heap.writePointer(area.field110,0,actor);area.field114=1;
  createNativeAreaActivation(world).finalize(manager);
 }
 const shown=()=>frames.collect(output,0x10);
 let clicks=0;
 world.global66a678=0;
 world.dispatchWorldSpriteUpdate=()=>{clicks++;};
 const room=createNativeWorldUpdate(shell,world);
 enter(wide);f.api.apply(wide,'p4-familyroom');assert.equal(shown(),1);
 shell.field2ac.right=1110;f.api.fit();assert.equal(shown(),0,'a partial clock is hidden');
 shell.field2ac.right=1472;f.api.fit();assert.equal(shown(),1);
 f.api.restore();
 Object.assign(shell.field2ac,{left:0,right:1024,bottom:768});enter(small);
 assert.equal(shown(),0);assert.deepEqual(rectangle(s),original);
 small.flag8=1;small.field10c=3;
 room.updateScenePhase(small,0);assert.equal(clicks,0,'hidden decorations cannot claim clicks');
 const predicate={field0:NATIVE_CASE_TOY_PREDICATE,fieldc:0};
 assert.equal(createNativeCaseGeometry(world).enumerateToys(small,output,predicate,0x10),1,'the Host save query retains the hidden clock');
 assert.equal(heap.readPointer(output.field0,0),actor);
 Object.assign(shell.field2ac,{left:-448,right:1472,bottom:1080});enter(wide);
 f.api.apply(wide,'p4-familyroom');assert.equal(shown(),1);assert.deepEqual(rectangle(s),original);
 wide.flag8=1;wide.field10c=3;
 room.updateScenePhase(wide,0);assert.equal(clicks,1,'the clock accepts clicks again');
 f.api.restore();
 [s.field140,s.field144,s.field148,s.field14c]=[777,65,871,159];
 enter(small);assert.equal(shown(),0,'the right side crosses the window inside the Classic client');
 s.flag3669=1;assert.equal(shown(),1,'a loose clock is never hidden by the wall rule');
});

test('native clocks and picture frames mount above the Family Room right strip without covering the relocated window or trim',()=>{
 const f=fixture(),area=f.makeArea('family'),picture=createNativeFamilyRoomPictureFrame(f.world),container='Toyz/Yellow Picture Frame.toy';
 const actor=picture.construct(f.world.allocateNativePetConstruction(0x402c),{container,sha256:NATIVE_PICTURE_FRAME_MODULES[container].sha256}),actors=[actor],releases=[];
 const virtual=(target,_table,slot,...args)=>{
   assert.ok(actors.includes(target));const s=target.execution;
   if(slot===0x28)return{field0:s.field140,field4:s.field144,field8:s.field148,fieldc:s.field14c};
   if(slot===0x174){s.flag3669=args[0];return;}
   if(slot===0x2a8)return;
   assert.fail(`Unexpected mounting interaction slot ${slot}`);
 };
 Object.assign(f.world,{getNativePictureFrameStackBytes:(_a,n)=>new Uint8Array(n),getNativeSimpleClockStackBytes:(_a,n)=>new Uint8Array(n),
  releaseNativePictureFrame:(target,first,second)=>releases.push([target,first,second]),
  releaseNativeSimpleClock:(target,first,second)=>releases.push([target,first,second]),invokeNativePictureFrameInteractionVirtual:virtual,
 });
 const clocks=createNativeSimpleClock(f.world,virtual),module=NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.find(row=>row.container==='Toyz/School Clock.toy');
 const clock=clocks.construct(f.world.allocateNativePetConstruction(0x3c8c),module);actors.push(clock);
 for(const target of actors)target.execution.field3b64=area;f.world.global66a820=area;
 const interactions=createNativePictureFrameInteractions(f.world),before=f.saved(area),nativeRows=f.rows(area,3),baseline=f.heap.diagnostics();
 const drop=(target,bounds,mounted)=>{
  const s=target.execution;[s.field140,s.field144,s.field148,s.field14c]=bounds;
  (target===actor?interactions:clocks).dropped(target,'DroppedA','RestingA');
  assert.equal(s.flag3669,Number(!mounted),`mounting ${bounds}`);assert.ok(releases.at(-1)[0]===target);
  assert.deepEqual(releases.at(-1).slice(1),mounted?['MountedA','HangingA']:['DroppedA','RestingA']);
 };
 for(const target of actors){drop(target,[-200,100,-180,120],false);drop(target,[1300,100,1320,120],false);drop(target,[900,100,920,120],false);}
 assert.equal(f.api.apply(area,'p4-familyroom'),true);
 const active=f.saved(area),allocated=f.heap.diagnostics();
 for(const key of['p4-familyroom','p4-familyroomn','p4-familyroomr']){
  assert.equal(f.api.apply(area,key),true);
  for(const target of actors){
   for(const bounds of[[-200,100,-180,120],[1040,0,1060,20],[1100,50,1120,70],[1200,100,1220,120],[1300,100,1320,120],[1452,210,1472,230],[1024,233,1044,253],[1200,240,1220,250],[1255,100,1275,120],[1200,270,1220,280],[780,100,800,120]])drop(target,bounds,true);
   for(const bounds of[[1024,100,1036,120],[1028,100,1050,120],[1039,100,1059,120],[1024,225,1036,240],[1300,-1,1320,19],[1453,100,1473,120],[1300,289,1320,309],[1200,270,1220,290],[900,100,920,120]])drop(target,bounds,false);
  }
  // Pictures reserve seven pixels for their hanging clearance, while clocks
  // test their exact rectangle against the same native mounting region.
  drop(actor,[1300,283,1320,289],false);drop(clock,[1300,283,1320,289],true);
  f.unchanged(area,active);assert.deepEqual(f.heap.diagnostics(),allocated);
 }
 const expanded=f.rows(area,3),region=f.region(area,3),weights=f.data(region.fieldc);
 assert.deepEqual(expanded.slice(0,nativeRows.length),nativeRows);
 assert.deepEqual(Uint8Array.from(f.heap.bytes(before[3].rects)),before[3].rectBytes);
 assert.deepEqual(Uint8Array.from(f.heap.bytes(before[3].weights)),before[3].weightBytes);
 for(let y=0;y<768;y+=17)for(let x=0;x<1024;x+=17)assert.equal(contains(expanded,x,y),contains(nativeRows,x,y));
 for(const [index,[left,top,right,bottom]]of expanded.entries())assert.equal(weights.getInt32(index*4,true),(right-left)*(bottom-top));
 const additions=expanded.slice(nativeRows.length);
 for(const [left,,right]of additions)assert.ok(right<=0||left>=1024);
 assert.deepEqual(additions.filter(row=>row[0]>=1024),[[1024,233,1472,289],[1040,0,1472,233]],'only the completed window and its shadow exclude the added right wall');
 for(let i=0;i<additions.length;i++)for(let j=i+1;j<additions.length;j++){
  const a=additions[i],b=additions[j];assert.equal(Math.max(a[0],b[0])<Math.min(a[2],b[2])&&Math.max(a[1],b[1])<Math.min(a[3],b[3]),false,'added coverage cannot be counted twice by native mounting');
 }
 for(let index=0;index<area.field66c;index++)if(index!==3)assert.deepEqual(Uint8Array.from(f.heap.bytes(area.field668,index*52,52)),before[index].record);
 f.api.restore();f.unchanged(area,before);
 for(const target of actors){drop(target,[-200,100,-180,120],false);drop(target,[1300,100,1320,120],false);drop(target,[780,100,800,120],true);drop(target,[900,100,920,120],false);}
 assert.deepEqual(f.heap.diagnostics(),baseline);
 assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('a native picture frame mounts on the added Toy Closet wallpaper without covering plant leaves, trim or floor',()=>{
 const f=fixture(),area=f.makeArea('toy'),picture=createNativeFamilyRoomPictureFrame(f.world),container='Toyz/Yellow Picture Frame.toy';
 const actor=picture.construct(f.world.allocateNativePetConstruction(0x402c),{container,sha256:NATIVE_PICTURE_FRAME_MODULES[container].sha256}),s=actor.execution;
 s.field3b64=area;f.world.global66a820=area;
 const releases=[];Object.assign(f.world,{getNativePictureFrameStackBytes:(_a,n)=>new Uint8Array(n),
  releaseNativePictureFrame:(_actor,first,second)=>releases.push([first,second]),
  invokeNativePictureFrameInteractionVirtual:(target,_table,slot,...args)=>{
   assert.ok(target===actor);
   if(slot===0x28)return{field0:s.field140,field4:s.field144,field8:s.field148,fieldc:s.field14c};
   if(slot===0x174){s.flag3669=args[0];return;}
   if(slot===0x2a8)return;
   assert.fail(`Unexpected picture interaction slot ${slot}`);
  },
 });
 const interactions=createNativePictureFrameInteractions(f.world),before=f.saved(area),nativeRows=Array.from({length:area.field66c},(_,index)=>f.rows(area,index));
 const baseline=f.heap.diagnostics(),drop=(bounds,mounted)=>{
  [s.field140,s.field144,s.field148,s.field14c]=bounds;interactions.dropped(actor,'DroppedA','RestingA');
  assert.equal(s.flag3669,Number(!mounted));assert.deepEqual(releases.at(-1),mounted?['MountedA','HangingA']:['DroppedA','RestingA']);
 };
 assert.deepEqual(nativeRows[5],[[900,380,1020,430]]);assert.deepEqual(nativeRows[13],[[788,272,833,330]]);
 drop([1200,100,1220,120],false);assert.equal(f.api.apply(area,'p4-toycloset'),true);
 for(const bounds of[[1200,100,1220,120],[1200,8,1220,20],[1200,300,1220,318],[1040,100,1060,120],[1024,0,1035,8],[1025,312,1035,320],[-200,200,-180,220]])drop(bounds,true);
 for(const bounds of[[1025,100,1035,115],[1035,100,1045,115],[1025,305,1035,314],[1200,327,1220,337],[1200,315,1220,325],[1200,500,1220,520],[-200,320,-180,330]])drop(bounds,false);
 for(let index=0;index<area.field66c;index++){
  const rows=f.rows(area,index);
  assert.deepEqual(rows.slice(0,nativeRows[index].length),nativeRows[index],'authored rows retain their exact center geometry');
  assert.deepEqual(Uint8Array.from(f.heap.bytes(before[index].rects)),before[index].rectBytes,'original rectangle storage is untouched');
  assert.deepEqual(Uint8Array.from(f.heap.bytes(before[index].weights)),before[index].weightBytes,'original weighting storage is untouched');
  if(index!==3)assert.deepEqual(Uint8Array.from(f.heap.bytes(area.field668,index*52,52)),before[index].record,'all other regions, including stool and outlet, remain exact');
  else{
   const additions=rows.slice(nativeRows[index].length);
   for(const [left,,right]of additions)assert.ok(right<=0||left>=1024,'mounting additions cannot change the original center');
   assert.deepEqual(additions.filter(row=>row[2]<=0),[[-448,0,0,327]],'the existing left wall extension is unchanged');
   const weights=f.data(f.region(area,3).fieldc);
   for(const [i,[left,top,right,bottom]]of rows.entries())assert.equal(weights.getInt32(i*4,true),(right-left)*(bottom-top));
  }
 }
 f.api.restore();f.unchanged(area,before);drop([1200,100,1220,120],false);drop([-200,200,-180,220],false);
 assert.deepEqual(f.heap.diagnostics(),baseline);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('native Kitchen mounting and floor queries follow added wallpaper and appliance silhouettes',()=>{
 const f=fixture(),area=f.makeArea('kitchen'),picture=createNativeFamilyRoomPictureFrame(f.world),container='Toyz/Yellow Picture Frame.toy';
 const actor=picture.construct(f.world.allocateNativePetConstruction(0x402c),{container,sha256:NATIVE_PICTURE_FRAME_MODULES[container].sha256}),s=actor.execution;
 s.field3b64=area;f.world.global66a820=area;
 const releases=[];Object.assign(f.world,{getNativePictureFrameStackBytes:(_a,n)=>new Uint8Array(n),
  releaseNativePictureFrame:(_actor,first,second)=>releases.push([first,second]),
  invokeNativePictureFrameInteractionVirtual:(target,_table,slot,...args)=>{
   assert.ok(target===actor);
   if(slot===0x28)return{field0:s.field140,field4:s.field144,field8:s.field148,fieldc:s.field14c};
   if(slot===0x174){s.flag3669=args[0];return;}
   if(slot===0x2a8)return;
   assert.fail(`Unexpected picture interaction slot ${slot}`);
  },
 });
 const interactions=createNativePictureFrameInteractions(f.world),admission=createNativePetRestoredAdmission(f.world),surface=createNativeAreaSurfaceMap(f.world);
 const floor=x=>admission.floor(area,area.field0,{field0:x,field4:500});
 const before=f.saved(area),nativeRows=Array.from({length:area.field66c},(_,index)=>f.rows(area,index)),map=area.fieldc28;
 const mapBytes=Uint8Array.from(f.heap.bytes(map)),horizon=f.heap.readPointer(map,24),horizonBytes=Uint8Array.from(f.heap.bytes(horizon)),baseline=f.heap.diagnostics();
 const drop=(bounds,mounted)=>{
  [s.field140,s.field144,s.field148,s.field14c]=bounds;interactions.dropped(actor,'DroppedA','RestingA');
  assert.equal(s.flag3669,Number(!mounted));assert.deepEqual(releases.at(-1),mounted?['MountedA','HangingA']:['DroppedA','RestingA']);
 };
 assert.deepEqual(nativeRows[4],[],'the original restored Kitchen has no running region to extend');
 assert.equal(floor(-200),392);assert.equal(floor(1200),352);drop([-250,100,-230,120],false);
 assert.equal(f.api.apply(area,'p4-kitchen'),true);
 assert.deepEqual(wideRoomSurfaceHorizonSegments(map),[[-448,-176,280],[-176,128,352],[1024,1184,352],[1184,1472,274]]);
 for(const bounds of[[-250,100,-230,120],[-250,240,-230,260],[-150,100,-130,140],[1050,20,1070,60],[1140,100,1160,130],[1250,200,1270,250]])drop(bounds,true);
 for(const bounds of[[-250,260,-230,270],[-150,160,-130,180],[-185,160,-165,180],[1050,80,1070,100],[1130,150,1150,170],[1175,160,1195,180],[1250,255,1270,265],[1250,400,1270,420]])drop(bounds,false);
 for(const [x,expected]of[[-448,280],[-177,280],[-176,352],[-1,352],[0,352],[63,352],[64,352],[127,352],[128,352],[1016,352],[1023,352],[1024,352],[1183,352],[1184,274],[1471,274]])assert.equal(floor(x),expected,`Kitchen floor at ${x}`);
 assert.equal(surface.lowestHorizon(map,-448,-177),280);assert.equal(surface.lowestHorizon(map,-200,-100),352);
 assert.equal(surface.lowestHorizon(map,-1,128),352);assert.equal(surface.lowestHorizon(map,1184,1471),274);
 for(let x=128;x<1024;x++)assert.equal(floor(x),f.data(horizon).getInt32(Math.trunc(x/8)*4,true));
 for(let index=0;index<area.field66c;index++){
  const rows=f.rows(area,index);assert.deepEqual(rows.slice(0,nativeRows[index].length),nativeRows[index]);
  assert.deepEqual(Uint8Array.from(f.heap.bytes(before[index].rects)),before[index].rectBytes);
  assert.deepEqual(Uint8Array.from(f.heap.bytes(before[index].weights)),before[index].weightBytes);
  if(index!==3)assert.deepEqual(Uint8Array.from(f.heap.bytes(area.field668,index*52,52)),before[index].record);
 }
 assert.deepEqual(Uint8Array.from(f.heap.bytes(map)),mapBytes);assert.deepEqual(Uint8Array.from(f.heap.bytes(horizon)),horizonBytes);
 const allocated=f.heap.diagnostics();
 for(const key of['p4-kitchenn','p4-kitchen']){assert.equal(f.api.apply(area,key),true);assert.equal(floor(-100),352);assert.deepEqual(f.heap.diagnostics(),allocated);}
 f.api.restore();f.unchanged(area,before);assert.deepEqual(wideRoomSurfaceHorizonSegments(map),[]);
 assert.equal(floor(-100),392);assert.equal(floor(1200),352);drop([-250,100,-230,120],false);
 for(let x=0;x<128;x++)assert.equal(floor(x),f.data(horizon).getInt32(Math.trunc(x/8)*4,true),'Classic restores the original refrigerator floor columns');
 assert.deepEqual(f.heap.diagnostics(),baseline);assert.equal(f.heap.stackDiagnostics().frames,0);
});

// The dishwasher stands across the old left edge. The Petz 4 picture shows a sliver of it, and the
// wide picture the whole top, from the wall behind it (row 145) to its front edge (row 167).
test('the widescreen Petz 4 Kitchen has a ledge on the dishwasher top, level with the counter ledges',()=>{
 const f=fixture(),area=f.makeArea('kitchen');
 f.world.initializeNativeKitchenDownloadArea=()=>{};f.shell.field278=1;
 createNativeKitchenInitialization(f.world).initialize(area);
 const ledges=()=>Array.from({length:area.field65c},(_,i)=>{const ledge=f.heap.readPointer(area.field658,i*4);return [ledge.fieldc,ledge.field10,ledge.field14,ledge.field18,ledge.flag28,ledge.flag29];});
 const authored=ledges(),counter=authored.find(row=>row[0]===275),baseline=f.heap.diagnostics();
 assert.deepEqual(authored.map(row=>row.slice(0,4)),[[728,88,891,93],[275,150,425,165],[620,150,930,165]]);
 assert.equal(f.api.apply(area,'p4-kitchen'),true);
 // Inside the top's slanted ends at every row, and with the counter ledge's own flags.
 assert.deepEqual(ledges(),[...authored,[-148,150,5,165,counter[4],counter[5]]]);
 const added=f.heap.readPointer(area.field658,12);
 for(const key of['p4-kitchenn','p4-kitchen']){assert.equal(f.api.apply(area,key),true);assert.ok(f.heap.readPointer(area.field658,12)===added,'day and night keep one ledge');assert.equal(area.field65c,4);}
 // Leaving the room keeps the ledge for the things resting on it, and coming back takes it up again.
 f.api.leave();assert.equal(area.field65c,4);assert.equal(f.api.apply(area,'p4-kitchen'),true);assert.ok(f.heap.readPointer(area.field658,12)===added);assert.equal(area.field65c,4);
 f.api.restore();assert.deepEqual(ledges(),authored,'Classic removes it');assert.deepEqual(f.heap.diagnostics(),baseline);
 assert.equal(f.api.apply(area,'kitchen'),false);assert.deepEqual(ledges(),authored,'the Petz 5 Kitchen has no added ledge');
 assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('Kitchen floor profiles restore on room and edition changes without changing native surface storage',()=>{
 const f=fixture(),first=f.makeArea('kitchen'),second=f.makeArea('kitchen'),beforeFirst=f.saved(first),beforeSecond=f.saved(second),baseline=f.heap.diagnostics();
 const admission=createNativePetRestoredAdmission(f.world),floor=(area,x)=>admission.floor(area,area.field0,{field0:x,field4:500});
 f.api.apply(first,'p4-kitchen');assert.equal(floor(first,-200),280);assert.equal(floor(second,-200),392);
 f.api.apply(second,'p4-kitchen');assert.equal(floor(first,-200),392);assert.equal(floor(second,-200),280);f.unchanged(first,beforeFirst);
 assert.equal(f.api.apply(second,'kitchen'),false);assert.equal(floor(second,-200),392);f.unchanged(second,beforeSecond);
 assert.deepEqual(wideRoomSurfaceHorizonSegments(first.fieldc28),[]);assert.deepEqual(wideRoomSurfaceHorizonSegments(second.fieldc28),[]);
 assert.deepEqual(f.heap.diagnostics(),baseline);
});
