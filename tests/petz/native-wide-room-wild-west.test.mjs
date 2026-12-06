import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeWildWestAreaConstruction,NATIVE_WILD_WEST_MODULE_SHA256} from '../../web/petz/native-wild-west-area-construction.js';
import {createNativeWildWestAreaInitialization} from '../../web/petz/native-wild-west-area-initialization.js';
import {createNativeAreaPermissions} from '../../web/petz/native-area-permissions.js';
import {createNativePetRestoredAdmission} from '../../web/petz/native-pet-restored-admission.js';
import {createNativeWideRoomRegions} from '../../web/petz/native-wide-room-regions.js';
import {createNativeHeapRecordViews,createNativeActorStorage,nativeActorRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeAlpoPhysicsArea} from '../../web/petz/native-alpo-physics-area.js';
import {createNativeAreaLedgeRegistration} from '../../web/petz/native-area-ledge-registration.js';
import {createNativeSpriteBoundary} from '../../web/petz/native-sprite-boundary.js';
import {wideRoomSurfaceHorizonSegments} from '../../web/petz/native-wide-room-surface-map.js';
import {createNativeAdoptionBallConstruction} from '../../web/petz/native-adoption-ball-construction.js';
import {NATIVE_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-toy-resource-inventory.js';
import {NATIVE_SPRITE_CONSTRUCTION_VTABLES} from '../../web/petz/native-sprite-construction.js';
import {createNativeBackYardConstruction,nativeBackYardTables,NATIVE_BACK_YARD_MODULE_SHA256} from '../../web/petz/native-back-yard-construction.js';
import {createNativeBackYardInitialization} from '../../web/petz/native-back-yard-initialization.js';
import {createNativeAdoptionAreaInitialization} from '../../web/petz/native-adoption-area-initialization.js';

const contains=(rows,x,y)=>rows.some(([left,top,right,bottom])=>x>=left&&x<right&&y>=top&&y<bottom);
const originalLedges=[[42,158,151,160],[175,158,265,162],[438,251,540,262],[541,251,818,270],[827,280,834,282],[198,237,256,245]];
const addedLedges=[[-400,178,-336,180],[-336,175,-272,177],[-272,172,-210,174],
 [-181,168,-121,170],[-121,165,-61,167],[-61,162,0,164]];
const floorBands=[[-448,-400,296],[-400,-336,292],[-336,-272,288],[-272,-216,284],[-216,-184,280],
 [-184,-112,276],[-112,-104,272],[-104,-64,328],[-64,-8,336],[-8,0,328],
 [1024,1056,376],[1056,1064,328],[1064,1096,312],[1096,1320,296],[1320,1472,304]];
const ledgeRectangle=ledge=>[ledge.fieldc,ledge.field10,ledge.field14,ledge.field18];

function fixture(restored=true){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
 const shell={field4fc:3,field2ac:{left:-448,top:0,right:1472,bottom:1080}};
 const world={...heap.hostServices,restoredRoomSet:restored?{'Wild West':{}}:{},getScriptCallbackGlobals:()=>shell,
  getShell:()=>shell,getShlGlobals:()=>shell,getNativeAreaConstructionScratch:()=>new Uint8Array(52),
  getNativeWildWestInitializationStackBytes:(_area,n)=>new Uint8Array(n),getNativeRegionAddStackBytes:n=>new Uint8Array(n),
  getNativeAreaLedgeStackBytes:n=>new Uint8Array(n),getNativeAlpoPhysicsAreaStackBytes:(_area,n)=>new Uint8Array(n),
  initializeNativeWildWestDownloadArea:()=>{}};
 const module={container:'Area/Wild West.env',sha256:NATIVE_WILD_WEST_MODULE_SHA256};
 const area=createNativeWildWestAreaConstruction(world).construct(world.allocateNativePetConstruction(0xcb0),module);
 const data=raw=>{const bytes=heap.bytes(raw);return new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);};
 const map=world.allocateNativePetConstruction(32),columns=world.allocateNativePetConstruction(128*4);
 // Authored edge columns retain their native heights even when added ground
 // follows the fence feet and building wall outside the original room.
 data(map).setInt32(0x14,8,true);data(map).setInt32(0x10,128,true);heap.writePointer(map,0x18,columns);
 for(let i=0;i<128;i++)data(columns).setInt32(i*4,i===127?376:328,true);
 area.fieldc28=map;const initialization=createNativeWildWestAreaInitialization(world);
 initialization.configureRegions(area);initialization.initialize(area);
 const permissions=createNativeAreaPermissions(world),floor=createNativePetRestoredAdmission(world),api=createNativeWideRoomRegions(world);
 const region=index=>permissions.invoke(area,area.field0,0xb0,index);
 const rows=index=>{const r=region(index),bytes=data(r.field0);return Array.from({length:r.field4},(_,i)=>[0,4,8,12].map(n=>bytes.getInt32(i*16+n,true)));};
 const snapshot=()=>Array.from({length:area.field66c},(_,index)=>{
  const r=region(index);return {record:Uint8Array.from(heap.bytes(area.field668,index*52,52)),rectangles:r.field0,weights:r.fieldc,
   rectangleBytes:Uint8Array.from(heap.bytes(r.field0)),weightBytes:Uint8Array.from(heap.bytes(r.fieldc))};
 });
 function unchanged(before){
  for(const [index,original]of before.entries()){
   const r=region(index);assert.ok(r.field0===original.rectangles);assert.ok(r.fieldc===original.weights);
   assert.deepEqual(Uint8Array.from(heap.bytes(area.field668,index*52,52)),original.record);
   assert.deepEqual(Uint8Array.from(heap.bytes(r.field0)),original.rectangleBytes);
   assert.deepEqual(Uint8Array.from(heap.bytes(r.fieldc)),original.weightBytes);
  }
 }
 return {heap,world,area,api,data,region,rows,snapshot,unchanged,columns,map,
  floorAt:x=>floor.floor(area,area.field0,{field0:x,field4:600})};
}

function queryLedges(f){
 const api=createNativeAlpoPhysicsArea(f.world),raw=f.world.allocateNativePetConstruction(12),views=createNativeHeapRecordViews(f.heap,raw);
 views.pointers.add(0);const vector=views.record(0,12);
 vector.field0=f.world.allocateNativePetConstruction(1);vector.field4=0;vector.field8=0;
 api.invoke(f.area,f.area.field0,0xac,vector,0,0);
 const rows=Array.from({length:vector.field4},(_,i)=>{
  const views=createNativeHeapRecordViews(f.heap,vector.field0);for(const offset of[0,4,8,12])views.pointers.add(i*16+offset);
  return views.record(i*16,16);
 });
 return {rows,close(){for(const row of rows)api.destroy(row);f.world.freeNativePetConstruction(vector.field0);f.world.freeNativePetConstruction(raw);}};
}

test('restored Wild West floor queries and activities follow the added fence and building footprints',()=>{
 const f=fixture(),before=f.snapshot(),original=new Map([0,8].map(index=>[index,f.rows(index)]));
 assert.equal(f.floorAt(-200),328);assert.equal(f.floorAt(1200),376);
 assert.equal(f.api.apply(f.area,'p4-wildwest'),true);
 assert.deepEqual(wideRoomSurfaceHorizonSegments(f.map),floorBands);
 for(const [left,right,height]of floorBands)for(const x of[left,Math.floor((left+right)/2),right-1]){
  assert.equal(f.floorAt(x),height,`native floor at ${x} follows the added ground`);
 }
 for(let x=0;x<1024;x+=8)assert.equal(f.floorAt(x),x===1016?376:328,'authored floor columns stay intact');
 for(const index of[0,8]){
  const rows=f.rows(index),record=f.region(index),weights=f.data(record.fieldc);
  for(const [left,right,height]of floorBands)for(const x of[left,Math.floor((left+right)/2),right-1]){
   assert.equal(contains(rows,x,height),true,`region ${index} starts at floor ${x},${height}`);
   assert.equal(contains(rows,x,height-1),false,`region ${index} excludes the fence or wall at ${x},${height-1}`);
  }
  for(const [x,y]of[[-200,350],[1200,400],[-200,1079],[1200,1079],[500,900]]){
   assert.equal(contains(rows,x,y),true,`region ${index} includes walkable added street at ${x},${y}`);
  }
  for(const [x,y]of[[-449,500],[1472,500],[500,1080]]){
   assert.equal(contains(rows,x,y),false,`region ${index} excludes outside ground at ${x},${y}`);
  }
  for(let y=0;y<768;y+=19)for(let x=0;x<1024;x+=19){
   assert.equal(contains(rows,x,y),contains(original.get(index),x,y),`region ${index} preserves center ${x},${y}`);
  }
  for(const [i,row]of original.get(index).entries())assert.deepEqual(rows[i],row);
  assert.equal(record.field4,record.field10);
  for(const [i,[left,top,right,bottom]]of rows.entries())assert.equal(weights.getInt32(i*4,true),(right-left)*(bottom-top));
 }
 assert.deepEqual(Uint8Array.from(f.heap.bytes(f.area.field668,5*52,52)),before[5].record,'the two original fixed region-5 strips stay intact');
 f.api.restore();f.unchanged(before);assert.deepEqual(wideRoomSurfaceHorizonSegments(f.map),[]);
 assert.equal(f.floorAt(-200),328);assert.equal(f.floorAt(1200),376);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('Wild West lighting reuse and Classic or edition changes preserve and restore the original region storage',()=>{
 const f=fixture(),before=f.snapshot(),columns=Uint8Array.from(f.heap.bytes(f.columns));
 // Native vector capacity remains reusable after its first expansion.
 f.api.apply(f.area,'p4-wildwest');f.api.restore();const baseline=f.heap.diagnostics();
 f.api.apply(f.area,'p4-wildwest');const wide=f.snapshot(),allocated=f.heap.diagnostics();
 for(const key of['p4-wildwestn','p4-wildwest']){
  assert.equal(f.api.apply(f.area,key),true);f.unchanged(wide);assert.deepEqual(f.heap.diagnostics(),allocated);
 }
 assert.deepEqual(Uint8Array.from(f.heap.bytes(f.columns)),columns,'region changes do not rewrite the native surface map');
 assert.equal(f.api.apply(f.area,'wildwest'),false);f.unchanged(before);assert.deepEqual(f.heap.diagnostics(),baseline);
 for(let pass=0;pass<3;pass++){
  f.api.apply(f.area,'p4-wildwest');f.api.restore();f.api.restore();f.unchanged(before);assert.deepEqual(f.heap.diagnostics(),baseline);
 }
});

test('Wild West native ledge queries expose added fence supports while preserving all original ledges',()=>{
 const f=fixture(),initial=queryLedges(f),original=initial.rows.map(row=>row.fieldc);
 assert.deepEqual(original.map(ledgeRectangle),originalLedges);initial.close();
 f.api.apply(f.area,'p4-wildwest');const held=queryLedges(f),added=held.rows.slice(original.length).map(row=>row.fieldc),rectangles=added.map(ledgeRectangle);
 assert.equal(held.rows.length,12);assert.deepEqual(rectangles,addedLedges);
 for(const [i,ledge]of original.entries())assert.ok(held.rows[i].fieldc===ledge);
 assert.deepEqual(original.map(ledgeRectangle),originalLedges);
 for(const ledge of added){
  assert.equal(ledge.flag28,1);assert.equal(ledge.flag29,1);
  assert.ok(ledge.field14-ledge.fieldc>=50,'fence spans retain normal-width native perch behavior');
 }
 for(const [left,top,right,bottom]of addedLedges){
  assert.equal(contains(rectangles,Math.floor((left+right)/2),top),true);
  assert.equal(contains(rectangles,Math.floor((left+right)/2),bottom),false);
 }
 for(const x of[-448,-420,-209,-200,-182,0,20]){
  assert.equal(rectangles.some(([left,,right])=>x>=left&&x<right),false,'posts and the original center are not added fence supports');
 }
 const allocated=f.heap.diagnostics();f.api.apply(f.area,'p4-wildwestn');assert.deepEqual(f.heap.diagnostics(),allocated);
 for(const [i,ledge]of [...original,...added].entries())assert.ok(f.heap.readPointer(f.area.field658,i*4)===ledge);
 f.api.restore();assert.equal(f.area.field65c,6);assert.deepEqual(original.map(ledgeRectangle),originalLedges);
 for(const [i,reference]of held.rows.entries())assert.ok(reference.fieldc===(i<6?original[i]:null));
 held.close();assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('Wild West Classic restoration disposes only added supports and retains later dynamic ledges',()=>{
 const f=fixture(),before=f.snapshot(),boundaries=createNativeSpriteBoundary(f.world),registration=createNativeAreaLedgeRegistration(f.world);
 f.api.apply(f.area,'p4-wildwest');const held=queryLedges(f),original=held.rows.slice(0,6).map(row=>row.fieldc);
 const dynamic=boundaries.construct(f.world.allocateNativePetConstruction(48),{field0:600,field4:500,field8:660,fieldc:504},1,1);
 registration.add(f.area,dynamic);const bytes=Uint8Array.from(f.heap.bytes(dynamic));
 assert.equal(f.api.apply(f.area,'wildwest'),false);f.unchanged(before);assert.equal(f.area.field65c,7);
 for(const [i,ledge]of [...original,dynamic].entries())assert.ok(f.heap.readPointer(f.area.field658,i*4)===ledge);
 assert.deepEqual(Uint8Array.from(f.heap.bytes(dynamic)),bytes);
 for(const ref of held.rows.slice(6))assert.equal(ref.fieldc,null,'retired fence boundaries invalidate native query references');
 held.close();const baseline=f.heap.diagnostics();
 for(let i=0;i<3;i++){
  f.api.apply(f.area,'p4-wildwest');assert.equal(f.area.field65c,13);f.api.restore();f.api.restore();
  assert.equal(f.area.field65c,7);assert.ok(f.heap.readPointer(f.area.field658,24)===dynamic);assert.deepEqual(f.heap.diagnostics(),baseline);
 }
 const remaining=queryLedges(f);assert.deepEqual(remaining.rows.map(row=>ledgeRectangle(row.fieldc)),[...originalLedges,[600,500,660,504]]);remaining.close();
 assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('stock Wild West keeps its pump ledge and native floor profile',()=>{
 const f=fixture(false),before=f.snapshot(),initial=queryLedges(f),original=initial.rows[0].fieldc;
 assert.deepEqual(initial.rows.map(row=>ledgeRectangle(row.fieldc)),[[75,380,300,690]]);initial.close();
 assert.equal(f.api.apply(f.area,'wildwest'),false);assert.equal(f.area.field65c,1);assert.ok(f.heap.readPointer(f.area.field658,0)===original);
 f.unchanged(before);assert.deepEqual(wideRoomSurfaceHorizonSegments(f.map),[]);
});

function mountedBall(f,ledge,x){
 const module=NATIVE_TOY_RESOURCE_INVENTORY.find(row=>row.container==='Toyz/Rubber Star Ball.toy');
 const actor=createNativeAdoptionBallConstruction(f.world).construct(f.world.allocateNativePetConstruction(0x3c7c),'star',module),s=actor.execution;
 nativeActorRecordViews(f.heap,actor).pointers.add(0x367c);
 Object.assign(s,{field3b64:f.area,field140:x-8,field148:x+8,field144:ledge.field10-16,field14c:ledge.field18,
  field367c:ledge,field3680:ledge.fieldc,field3684:ledge.field10,field3688:ledge.field14,field368c:ledge.field18,
  field3c00:x-8,field3c04:ledge.field10-16,field3c08:x+8,field3c0c:ledge.field18,field3c10:2,flag3c14:0});
 const data=f.data(actor);data.setFloat64(0x3bd0,7,true);data.setFloat64(0x3bd8,0.3,true);
 return actor;
}

function addSceneActors(f,actors){
 const raw=f.world.allocateNativePetConstruction(actors.length*4);
 actors.forEach((actor,i)=>f.heap.writePointer(raw,i*4,actor));
 f.world.freeNativePetConstruction(f.area.field110);f.area.field110=raw;f.area.field114=actors.length;f.area.field118=actors.length;
}

function smallSprite(f){
 const actor=createNativeActorStorage(f.heap,f.world.allocateNativePetConstruction(0x1d8),'sprite');
 actor.execution.field0=NATIVE_SPRITE_CONSTRUCTION_VTABLES.root;return actor;
}

function assertDetachedBall(f,actor){
 const s=actor.execution;assert.equal(s.field367c,null);
 assert.deepEqual([s.field3680,s.field3684,s.field3688,s.field368c],[0,0,0,0]);
 assert.equal(s.field3c10,0);assert.equal(f.data(actor).getFloat64(0x3bd0,true),0);
 assert.equal(f.data(actor).getFloat64(0x3bd8,true),Math.PI/2);
 assert.equal(s.flag3c14,1,'the next physics update refreshes physical bounds after Classic position recovery');
}

test('removing Wild West fence supports releases ordinary toy mounts before freeing native boundaries',()=>{
 const f=fixture();f.api.apply(f.area,'p4-wildwest');const held=queryLedges(f),original=held.rows.slice(0,6).map(row=>row.fieldc),added=held.rows.slice(6).map(row=>row.fieldc);
 const mounted=added.map(ledge=>mountedBall(f,ledge,Math.floor((ledge.fieldc+ledge.field14)/2)));
 const center=mountedBall(f,original[0],90),unrelated=mountedBall(f,original[1],200),small=smallSprite(f);
 addSceneActors(f,[...mounted,center,unrelated,small]);
 const untouched=[center,unrelated,small].map(actor=>Uint8Array.from(f.heap.bytes(actor))),owners=new Map(added.map((ledge,i)=>[f.heap.owner(ledge),mounted[i]])),retired=new Set();
 const free=f.world.freeNativePetConstruction;
 f.world.freeNativePetConstruction=raw=>{
  const owner=f.heap.owner(raw),actor=owners.get(owner);
  if(actor){assertDetachedBall(f,actor);retired.add(owner);}
  free(raw);
 };
 f.api.restore();assert.equal(retired.size,6);
 for(const actor of mounted)assertDetachedBall(f,actor);
 for(const [i,actor]of[center,unrelated,small].entries())assert.deepEqual(Uint8Array.from(f.heap.bytes(actor)),untouched[i]);
 for(const reference of held.rows.slice(6))assert.equal(reference.fieldc,null);
 held.close();assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('shrinking the Back Yard fence releases wing toys and preserves center toys and unrelated actors',()=>{
 const f=fixture(),module={container:'Area/Back Yard.env',sha256:NATIVE_BACK_YARD_MODULE_SHA256};
 f.world.restoredRoomSet['Back Yard']={};f.world.getNativeBackYardInitializationStackBytes=(_area,n)=>new Uint8Array(n);
 f.area=createNativeBackYardConstruction(f.world).construct(f.world.allocateNativePetConstruction(0xd00),module);f.area.fieldc28=f.map;
 createNativeBackYardInitialization(f.world).configureRegions(f.area);
 const initialize=createNativeAdoptionAreaInitialization(f.world),original=[];
 for(const [bounds,flag]of[[[40,147,480,152],1],[[675,90,765,105],0]]){
  const [field0,field4,field8,fieldc]=bounds,ledge=initialize.constructLedge(f.world.allocateNativePetConstruction(48),{field0,field4,field8,fieldc},flag,1);
  ledge.field0=nativeBackYardTables(module).ledge;initialize.appendLedge(f.area,ledge);original.push(ledge);
 }
 f.api.apply(f.area,'p4-backyard');const held=queryLedges(f),added=held.rows[2].fieldc;
 assert.deepEqual(ledgeRectangle(original[0]),[-448,147,480,152]);
 const outside=mountedBall(f,original[0],-100),center=mountedBall(f,original[0],100),removed=mountedBall(f,added,1000),unrelated=mountedBall(f,original[1],720),small=smallSprite(f);
 addSceneActors(f,[outside,center,removed,unrelated,small]);
 const untouched=[center,unrelated,small].map(actor=>Uint8Array.from(f.heap.bytes(actor))),owner=f.heap.owner(added),free=f.world.freeNativePetConstruction;let retired=false;
 f.world.freeNativePetConstruction=raw=>{
  if(f.heap.owner(raw)===owner){assertDetachedBall(f,removed);retired=true;}
  free(raw);
 };
 f.api.restore();assert.equal(retired,true);assertDetachedBall(f,outside);assertDetachedBall(f,removed);
 assert.deepEqual(ledgeRectangle(original[0]),[40,147,480,152]);assert.equal(f.area.field65c,2);
 for(const [i,actor]of[center,unrelated,small].entries())assert.deepEqual(Uint8Array.from(f.heap.bytes(actor)),untouched[i]);
 assert.ok(held.rows[0].fieldc===original[0]);assert.equal(held.rows[2].fieldc,null);
 held.close();assert.equal(f.heap.stackDiagnostics().frames,0);
});
