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
import {createNativeFamilyRoomConstruction,NATIVE_FAMILY_ROOM_MODULE_SHA256} from '../../web/petz/native-family-room-construction.js';
import {createNativeFamilyRoomInitialization} from '../../web/petz/native-family-room-initialization.js';
import {createNativeFamilyRoomPictureFrame,NATIVE_PICTURE_FRAME_MODULES} from '../../web/petz/native-family-room-picture-frame.js';
import {createNativePictureFrameInteractions} from '../../web/petz/native-picture-frame-interactions.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeAlpoPhysicsArea} from '../../web/petz/native-alpo-physics-area.js';
import {createNativeAreaLedgeRegistration} from '../../web/petz/native-area-ledge-registration.js';
import {createNativeSpriteBoundary} from '../../web/petz/native-sprite-boundary.js';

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
  getNativeAlpoPhysicsAreaStackBytes:(_a,n)=>new Uint8Array(n),getNativeAreaLedgeStackBytes:n=>new Uint8Array(n),
  getNativeSnowSpriteStackBytes:(_a,n)=>new Uint8Array(n),restoredRoomSet:{'Adoption Center':{},'Snow Scene':{}},
  global66a094:null,global66a810:{field4c:null,field50:0},global66a098:constructNativeSpriteReference({}),
  resolveReferenceLinkHead:(actor,offset)=>actor.execution[`field${offset.toString(16)}`]};
 Object.defineProperty(world,'global66a0a4',{get:()=>world.global66a098.fieldc});
 constructNativeAdoptionReference(heap,heap.registerStaticStorage(new Uint8Array(16)),world);
 const permissions=createNativeAreaPermissions(world),seeds=createNativeSpriteSeed(world),api=createNativeWideRoomRegions(world);
 const data=raw=>{const bytes=heap.bytes(raw);return new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);};
 function makeArea(snow=false){
  const area=snow==='family'?createNativeFamilyRoomConstruction(world).construct(world.allocateNativePetConstruction(0xc8c),{container:'Area/Family Room.env',sha256:NATIVE_FAMILY_ROOM_MODULE_SHA256}):
   snow?createNativeSnowSceneConstruction(world).construct(world.allocateNativePetConstruction(0xcf4),{container:'Area/Snow Scene.env',sha256:NATIVE_SNOW_SCENE_MODULE_SHA256}):
   createNativeDownloadAreaConstruction(world).constructAdoption(world.allocateNativePetConstruction(0xc84),adoptionModule);
  const map=world.allocateNativePetConstruction(32),columns=world.allocateNativePetConstruction(128*4);
  for(let i=0;i<128;i++)data(columns).setInt32(i*4,300,true);
  data(map).setInt32(0x14,8,true);data(map).setInt32(0x10,128,true);heap.writePointer(map,0x18,columns);area.fieldc28=map;
  if(snow==='family')createNativeFamilyRoomInitialization(world).configureRegions(area);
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
 assert.deepEqual(wideRoomRegionAdditions('p4-kitchen',3,[[241,0,356,64]],edge),[]);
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

test('restoring after native Snow ground retirement never touches its freed actor',()=>{
 const f=fixture(),area=f.makeArea(true),before=f.saved(area),baseline=f.heap.diagnostics(),snow=createNativeSnowSprite(f.world);
 const actor=snow.construct(f.world.allocateNativePetConstruction(0x3c74));area.fieldae4=actor;
 Object.assign(actor.execution,{field140:0,field144:300,field148:1024,field14c:768});
 f.api.apply(area,'p4-snowscene');area.fieldae4=null;snow.deleteActor(actor,1);
 assert.doesNotThrow(()=>f.api.restore());f.unchanged(area,before);assert.deepEqual(f.heap.diagnostics(),baseline);
});

test('debug geometry publishes the actual expanded native regions with the widescreen offset applied once',()=>{
 const f=fixture(),area=f.makeArea(),renderer=f.world.allocateNativePetConstruction(16),front=f.world.allocateNativePetConstruction(0xa0),source={};
 f.heap.writePointer(renderer,12,front);f.heap.writePointer(front,0x9c,source);f.data(front).setInt32(12,576,true);f.data(front).setInt32(16,128,true);
 Object.assign(f.world,{global668e30:renderer,global66a820:area,nextUnixTime:()=>0,nextRandom:()=>assert.fail('debug geometry must not draw random numbers')});
 Object.assign(f.shell,{field2bc:448,field2c0:0});
 const client={children:[],appendChild(node){this.children.push(node);},ownerDocument:{createElement(){return{dataset:{},style:{},setAttribute(){},remove(){}};}}};
 const canvas={width:1920,height:1080},records=[],debug=createBrowserDebugGeometry(f.world,{client:()=>client,canvas:()=>canvas,overlay:value=>records.push(value)});
 f.api.apply(area,'p4-adoptioncenter');const before=f.saved(area),baseline=f.heap.diagnostics();
 debug.display(canvas,{source,x:0,y:0,sourceX:128,sourceY:128});debug.set(true);
 const actual=records.at(-1).geometry.rects.filter(row=>row.label==='Region 2: Planting seeds').map(row=>[row.x,row.y,row.width,row.height]);
 const expected=f.rows(area,2).map(([left,top,right,bottom])=>[left+448,top,right-left,bottom-top]);
 assert.deepEqual(actual,expected);assert.ok(actual.some(([x,y,width])=>x===0&&y===320&&width===448));
 f.unchanged(area,before);assert.deepEqual(f.heap.diagnostics(),baseline);
 debug.dispose();f.api.restore();
});

test('restored wall additions follow only authored edge bands and stay above each side horizon',()=>{
 const cases=[
  ['p4-familyroom',[[0,0,243,140],[0,140,111,224],[0,224,82,289],[813,233,1024,289]],[-200,100],[1300,240],[1200,240]],
  ['p4-kitchen',[[241,0,356,64],[925,0,1024,75]],null,[1200,40],[-200,40]],
  ['p4-arabia',[[493,53,547,163],[1008,0,1023,315]],null,[1200,200],[-200,100]],
  ['p4-backyard',[[0,163,221,280],[881,147,964,255]],[-200,200],null,[1200,200]],
  ['p4-wildwest',[[280,38,376,246],[929,0,1023,152]],null,[1200,100],[-200,100]],
  ['p4-clothescloset',[[0,0,100,185],[0,185,104,307],[544,0,1024,50],[618,50,1024,105],[910,105,1024,155],[929,155,1024,237],[948,237,1024,307]],[-200,200],[1200,200],[1200,320]],
  ['p4-toycloset',[[0,0,70,55],[0,55,78,203],[0,203,82,327],[822,281,935,328]],[-200,200],null,[1200,200]],
 ];
 for(const [key,rows,left,right,excluded]of cases){
  const extra=wideRoomRegionAdditions(key,3,rows,{horizonLeft:300,horizonRight:300});
  for(const point of[left,right].filter(Boolean))assert.equal(contains(extra,...point),true,`${key} extends its edge wall`);
  assert.equal(contains(extra,...excluded),false,`${key} keeps fixture and window gaps`);
  for(const [x0,y0,x1,y1]of extra){assert.ok(x1<=0||x0>=1024);assert.ok(y0>=0&&y1<=300);assert.ok(x0<x1&&y0<y1);}
  assert.equal(contains(extra,-200,950),false);assert.equal(contains(extra,1200,950),false);
 }
 const clipped=wideRoomRegionAdditions('p4-clothescloset',3,[[0,0,100,307],[948,237,1024,307]],{horizonLeft:150,horizonRight:250});
 assert.equal(contains(clipped,-200,149),true);assert.equal(contains(clipped,-200,150),false);
 assert.equal(contains(clipped,1200,249),true);assert.equal(contains(clipped,1200,250),false);
});

test('overlapping wall edge bands are an exact disjoint union without extra mounting coverage',()=>{
 const extra=wideRoomRegionAdditions('p4-kitchen',3,[[0,0,100,100],[0,50,150,150],[0,180,120,220],[200,150,300,180]],{horizonLeft:200,horizonRight:200});
 assert.equal(extra.reduce((sum,[l,t,r,b])=>sum+(r-l)*(b-t),0),448*(150+20));
 for(let i=0;i<extra.length;i++)for(let j=i+1;j<extra.length;j++){
  const a=extra[i],b=extra[j];assert.equal(Math.max(a[0],b[0])<Math.min(a[2],b[2])&&Math.max(a[1],b[1])<Math.min(a[3],b[3]),false);
 }
 assert.equal(contains(extra,-200,120),true);assert.equal(contains(extra,-200,165),false);assert.equal(contains(extra,-200,190),true);
 assert.equal(contains(extra,1200,50),false,'interior patches do not create a right wall');
});

test('a native picture frame mounts on added Family Room walls while the extended window remains unmountable',()=>{
 const f=fixture(),area=f.makeArea('family'),picture=createNativeFamilyRoomPictureFrame(f.world),container='Toyz/Yellow Picture Frame.toy';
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
 const interactions=createNativePictureFrameInteractions(f.world),before=f.saved(area),nativeRows=f.rows(area,3),baseline=f.heap.diagnostics();
 const drop=(left,top,right,bottom,mounted)=>{
  Object.assign(s,{field140:left,field144:top,field148:right,field14c:bottom});
  interactions.dropped(actor,'DroppedA','RestingA');
  assert.equal(s.flag3669,Number(!mounted));assert.deepEqual(releases.at(-1),mounted?['MountedA','HangingA']:['DroppedA','RestingA']);
 };
 drop(-200,100,-180,120,false);assert.equal(f.api.apply(area,'p4-familyroom'),true);
 drop(-200,100,-180,120,true);drop(1200,240,1220,250,false);drop(1300,240,1320,250,true);
 drop(1200,270,1220,280,true);drop(1255,240,1275,250,false);drop(1200,270,1220,290,false);
 const expanded=f.rows(area,3),region=f.region(area,3),weights=f.data(region.fieldc);
 for(let y=0;y<768;y+=17)for(let x=0;x<1024;x+=17)assert.equal(contains(expanded,x,y),contains(nativeRows,x,y));
 for(const [index,[left,top,right,bottom]]of expanded.entries())assert.equal(weights.getInt32(index*4,true),(right-left)*(bottom-top));
 for(let index=0;index<area.field66c;index++)if(index!==3)assert.deepEqual(Uint8Array.from(f.heap.bytes(area.field668,index*52,52)),before[index].record);
 f.api.restore();f.unchanged(area,before);drop(-200,100,-180,120,false);assert.deepEqual(f.heap.diagnostics(),baseline);
 assert.equal(f.heap.stackDiagnostics().frames,0);
});
