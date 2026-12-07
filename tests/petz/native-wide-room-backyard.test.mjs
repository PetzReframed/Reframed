import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeBackYardConstruction,nativeBackYardTables,NATIVE_BACK_YARD_MODULE_SHA256} from '../../web/petz/native-back-yard-construction.js';
import {createNativeBackYardInitialization} from '../../web/petz/native-back-yard-initialization.js';
import {constructNativeAdoptionReference} from '../../web/petz/native-adoption-sprite-construction.js';
import {createNativeAdoptionAreaInitialization} from '../../web/petz/native-adoption-area-initialization.js';
import {constructNativeSpriteReference} from '../../web/petz/native-reference-link.js';
import {createNativeAreaPermissions} from '../../web/petz/native-area-permissions.js';
import {createNativeSpriteSeed} from '../../web/petz/native-sprite-seed.js';
import {createNativeWideRoomRegions} from '../../web/petz/native-wide-room-regions.js';
import {createNativeAlpoPhysicsArea} from '../../web/petz/native-alpo-physics-area.js';
import {createNativeAreaLedgeRegistration} from '../../web/petz/native-area-ledge-registration.js';
import {createNativeSpriteBoundary} from '../../web/petz/native-sprite-boundary.js';
import {createNativeFamilyRoomPictureFrame,NATIVE_PICTURE_FRAME_MODULES} from '../../web/petz/native-family-room-picture-frame.js';
import {createNativePictureFrameInteractions} from '../../web/petz/native-picture-frame-interactions.js';
import {createNativeFamilyRoomToyConstruction} from '../../web/petz/native-family-room-toy-construction.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY as inventory} from '../../web/petz/native-family-room-toy-resource-inventory.js';

const contains=(rows,x,y)=>rows.some(([left,top,right,bottom])=>x>=left&&x<right&&y>=top&&y<bottom);
const ledgeRectangle=ledge=>[ledge.fieldc,ledge.field10,ledge.field14,ledge.field18];

function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),shell={field4fc:3,field368:0,field288:0,field28c:0,field290:1024,field294:768,
  field2ac:{left:-448,top:0,right:1472,bottom:1080},flag2d:1,flag2da:1,flag2db:0};
 const world={...heap.hostServices,getScriptCallbackGlobals:()=>shell,getShell:()=>shell,getShlGlobals:()=>shell,nextRandom:()=>0,
  getNativeAreaConstructionScratch:()=>new Uint8Array(52),getNativeRegionAddStackBytes:n=>new Uint8Array(n),
  getNativeBackYardInitializationStackBytes:(_a,n)=>new Uint8Array(n),getNativeAreaLedgeStackBytes:n=>new Uint8Array(n),
  getNativeAlpoPhysicsAreaStackBytes:(_a,n)=>new Uint8Array(n),restoredRoomSet:{'Back Yard':{}},
  global66a094:null,global66a810:{field4c:null,field50:0},global66a098:constructNativeSpriteReference({}),
  resolveReferenceLinkHead:(actor,offset)=>actor.execution[`field${offset.toString(16)}`]};
 Object.defineProperty(world,'global66a0a4',{get:()=>world.global66a098.fieldc});
 constructNativeAdoptionReference(heap,heap.registerStaticStorage(new Uint8Array(16)),world);
 const module={container:'Area/Back Yard.env',sha256:NATIVE_BACK_YARD_MODULE_SHA256};
 const permissions=createNativeAreaPermissions(world),seeds=createNativeSpriteSeed(world),api=createNativeWideRoomRegions(world);
 const data=raw=>{const bytes=heap.bytes(raw);return new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);};
 function makeArea(){
  const area=createNativeBackYardConstruction(world).construct(world.allocateNativePetConstruction(0xd00),module);
  const map=world.allocateNativePetConstruction(32),columns=world.allocateNativePetConstruction(128*4);
  for(let i=0;i<128;i++)data(columns).setInt32(i*4,280,true);
  data(map).setInt32(0x14,8,true);data(map).setInt32(0x10,128,true);heap.writePointer(map,0x18,columns);area.fieldc28=map;
  createNativeBackYardInitialization(world).configureRegions(area);return area;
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
 function addLedge(area,bounds,first=1,second=1){
  const initialization=createNativeAdoptionAreaInitialization(world),[field0,field4,field8,fieldc]=bounds;
  const ledge=initialization.constructLedge(world.allocateNativePetConstruction(48),{field0,field4,field8,fieldc},first,second);
  ledge.field0=nativeBackYardTables(module).ledge;initialization.appendLedge(area,ledge);return ledge;
 }
 function queryLedges(area){
  const physics=createNativeAlpoPhysicsArea(world),raw=world.allocateNativePetConstruction(12),views=createNativeHeapRecordViews(heap,raw);
  views.pointers.add(0);const vector=views.record(0,12);vector.field0=world.allocateNativePetConstruction(1);vector.field4=0;vector.field8=0;
  physics.invoke(area,area.field0,0xac,vector,0,0);
  const refs=Array.from({length:vector.field4},(_,i)=>{
   const v=createNativeHeapRecordViews(heap,vector.field0);for(const offset of[0,4,8,12])v.pointers.add(i*16+offset);
   return v.record(i*16,16);
  });
  return{refs,close(){for(const ref of refs)physics.destroy(ref);world.freeNativePetConstruction(vector.field0);world.freeNativePetConstruction(raw);}};
 }
 return{heap,world,shell,api,data,makeArea,region,rows,saved,unchanged,addLedge,queryLedges,plantable:(area,x,y)=>seeds.plantable(area,{field0:x,field4:y})};
}

test('expanded Back Yard regions preserve authored exclusions except the added right fence panel and restore exact buffers',()=>{
 const f=fixture(),area=f.makeArea(),before=f.saved(area),indices=[0,2,3,4,8];
 const original=new Map(indices.map(index=>[index,f.rows(area,index)])),baseline=f.heap.diagnostics();
 assert.equal(f.plantable(area,100,350),1);assert.equal(f.plantable(area,800,300),0);
 assert.equal(f.api.apply(area,'p4-backyard'),true);
 for(const index of indices){
  const rows=f.rows(area,index),region=f.region(area,index),weights=f.data(region.fieldc);
  for(const authored of original.get(index))assert.ok(rows.some(row=>row.every((value,offset)=>value===authored[offset])));
  for(let y=0;y<768;y+=17)for(let x=0;x<1024;x+=17){
   const newPanel=index===3&&x>=984&&y>=134&&y<250;
   assert.equal(contains(rows,x,y),contains(original.get(index),x,y)||newPanel,`region ${index} retains center eligibility at ${x},${y}`);
  }
  assert.equal(region.field4,region.field10);assert.ok(region.field8>=region.field4);assert.ok(region.field14>=region.field10);
  for(const [i,[left,top,right,bottom]]of rows.entries())assert.equal(weights.getInt32(i*4,true),(right-left)*(bottom-top));
  assert.deepEqual([region.field1c,region.field20,region.field24,region.field28],[Math.min(...rows.map(row=>row[0])),Math.min(...rows.map(row=>row[1])),Math.max(...rows.map(row=>row[2])),Math.max(...rows.map(row=>row[3]))]);
 }
 for(const index of[5,9,11,12,13])assert.deepEqual(Uint8Array.from(f.heap.bytes(area.field668,index*52,52)),before[index].record);
 assert.equal(f.plantable(area,100,350),1);assert.equal(f.plantable(area,800,300),0);
 const active=f.saved(area),allocated=f.heap.diagnostics();
 for(const key of['p4-backyardn','p4-backyardr','p4-backyard']){
  assert.equal(f.api.apply(area,key),true);f.unchanged(area,active);assert.deepEqual(f.heap.diagnostics(),allocated);
 }
 f.api.restore();f.unchanged(area,before);assert.deepEqual(f.heap.diagnostics(),baseline);
 assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('native planting covers added soil and lawn while every seed family still rejects the fence and sky',()=>{
 const f=fixture(),area=f.makeArea(),before=f.saved(area);f.world.global66a820=area;
 for(const [x,y]of[[-400,900],[-200,700],[-50,600],[1200,600]])assert.equal(f.plantable(area,x,y),0);
 f.api.apply(area,'p4-backyard');
 const allowed=[[-400,900],[-200,700],[-50,600],[100,450],[1100,400],[1400,1000],[600,950]];
 const forbidden=[[-400,150],[-200,250],[1100,200],[1400,100],[800,300],[-449,700],[1472,700]];
 for(const [x,y]of allowed)assert.equal(f.plantable(area,x,y),1,`soil or lawn accepts a seed at ${x},${y}`);
 for(const [x,y]of forbidden)assert.equal(f.plantable(area,x,y),0,`fence, fixture or sky rejects a seed at ${x},${y}`);
 for(let y=350;y<1080;y+=100)for(let x=-440;x<0;x+=80)assert.equal(f.plantable(area,x,y),1);
 const construction=createNativeFamilyRoomToyConstruction(f.world),groups=[];
 f.world.selectNativeToyFilmstrip4351a0=(_film,name)=>groups.push(name);
 const seedNames=['Carrot Seeds','Carnation Seeds','Rose Seeds','Violet Seeds','Daisy Seeds','Tulip Seeds','Exotic Seeds I','Exotic Seeds II','Sunflower Seeds'];
 for(const name of seedNames){
  const module=inventory.find(row=>row.container===`Toyz/${name}.toy`);assert.ok(module,`${name} is in the canonical catalog`);
  const actor=construction.construct(f.world.allocateNativePetConstruction(name==='Carrot Seeds'?0x3ca4:0x3c9c),module,true),s=actor.execution;
  s.field3c24={field114:{field90:0,field98:0},field112:0};
  const seeds=createNativeSpriteSeed(f.world,(target,_table,slot,...args)=>{
   assert.ok(target===actor);
   if(slot===0x21c)return s.field3c38;
   if(slot===0x2f0)return seeds.setLive(actor);
   if(slot===0x34){args[0].field0=(s.field140+s.field148)/2;args[0].field4=(s.field144+s.field14c)/2;return args[0];}
   assert.fail(`Unexpected seed rooting slot ${slot}`);
  });
  for(const [points,expected]of[[forbidden,0],[allowed,1]])for(const [x,y]of points){
   Object.assign(s,{field3b64:area,field3c38:null,field140:x-1,field144:y-1,field148:x+1,field14c:y+1,
    flag3c68:1,flag3c70:0,field3c84:1,field3c78:s.field3c74,field3c80:0});
   groups.length=0;seeds.afterHistory(actor);
   assert.equal(s.flag3c70,expected,`${name} rooting at ${x},${y}`);assert.equal(s.flag3c68,1-expected);
   assert.equal(groups.length,expected,'only actual rooting queues a growth frame');
  }
 }
 f.api.restore();f.unchanged(area,before);
 for(const [x,y]of[[-400,900],[-200,700],[-50,600],[1200,600]])assert.equal(f.plantable(area,x,y),0);
 assert.equal(f.plantable(area,100,450),1);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('native picture frames mount on the added fence panels but never across posts or beyond panel edges',()=>{
 const f=fixture(),area=f.makeArea(),container='Toyz/Yellow Picture Frame.toy';
 const actor=createNativeFamilyRoomPictureFrame(f.world).construct(f.world.allocateNativePetConstruction(0x402c),{container,sha256:NATIVE_PICTURE_FRAME_MODULES[container].sha256}),s=actor.execution;
 s.field3b64=area;f.world.global66a820=area;const releases=[];
 Object.assign(f.world,{getNativePictureFrameStackBytes:(_a,n)=>new Uint8Array(n),
  releaseNativePictureFrame:(_actor,first,second)=>releases.push([first,second]),
  invokeNativePictureFrameInteractionVirtual:(target,_table,slot,...args)=>{
   assert.ok(target===actor);
   if(slot===0x28)return{field0:s.field140,field4:s.field144,field8:s.field148,fieldc:s.field14c};
   if(slot===0x174){s.flag3669=args[0];return;}
   if(slot===0x2a8)return;
   assert.fail(`Unexpected picture interaction slot ${slot}`);
  }});
 const picture=createNativePictureFrameInteractions(f.world),before=f.saved(area),baseline=f.heap.diagnostics();
 const drop=(bounds,mounted)=>{
  [s.field140,s.field144,s.field148,s.field14c]=bounds;picture.dropped(actor,'DroppedA','RestingA');
  assert.equal(s.flag3669,Number(!mounted));assert.deepEqual(releases.at(-1),mounted?['MountedA','HangingA']:['DroppedA','RestingA']);
 };
 drop([-400,190,-380,210],false);drop([1000,140,1020,160],false);f.api.apply(area,'p4-backyard');
 for(const bounds of[[-400,190,-380,210],[-230,190,-210,210],[1000,140,1020,160],[1100,140,1120,160],[1240,140,1260,160]])drop(bounds,true);
 for(const bounds of[[-270,190,-250,210],[-280,190,-240,210],[-15,190,5,210],[-400,275,-380,285],
  [970,140,990,160],[1212,145,1225,155],[1205,145,1235,155],[1450,140,1460,160],[1100,125,1120,135],[1100,245,1120,255]])drop(bounds,false);
 const walls=f.rows(area,3);
 for(const [x,y]of[[-300,200],[-200,200],[1000,150],[1300,150]])assert.equal(contains(walls,x,y),true);
 for(const [x,y]of[[-260,200],[-10,200],[1218,180],[1460,180]])assert.equal(contains(walls,x,y),false);
 f.api.restore();f.unchanged(area,before);drop([-400,190,-380,210],false);drop([1000,140,1020,160],false);
 assert.deepEqual(f.heap.diagnostics(),baseline);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('native fence ledges extend on both sides while Classic restoration retains the original and later dynamic owners',()=>{
 const f=fixture(),area=f.makeArea(),original=f.addLedge(area,[40,147,480,152]),window=f.addLedge(area,[675,90,765,105],0,1);
 const before=f.saved(area),windowBytes=Uint8Array.from(f.heap.bytes(window)),originalTable=original.field0;
 f.api.apply(area,'p4-backyard');assert.equal(area.field65c,3);
 assert.ok(original.field0===originalTable);assert.deepEqual(ledgeRectangle(original),[-448,147,480,152]);assert.equal(original.flag28,1);assert.equal(original.flag29,1);
 assert.deepEqual(ledgeRectangle(window),[675,90,765,105]);assert.equal(window.flag28,0);assert.equal(window.flag29,1);
 const held=f.queryLedges(area),added=held.refs.map(ref=>ref.fieldc).find(ledge=>ledge!==original&&ledge!==window);
 const addedRef=held.refs.find(ref=>ref.fieldc===added);
 assert.ok(added);assert.deepEqual(ledgeRectangle(added),[984,120,1472,125]);assert.equal(added.flag28,1);assert.equal(added.flag29,1);
 const wideRows=held.refs.map(ref=>ledgeRectangle(ref.fieldc));
 for(const [x,y]of[[-400,149],[0,149],[470,149],[1000,122],[1400,122]])assert.equal(contains(wideRows,x,y),true);
 for(const [x,y]of[[500,149],[800,122],[980,122],[1472,122]])assert.equal(contains(wideRows,x,y),false);
 const allocated=f.heap.diagnostics();for(const key of['p4-backyardn','p4-backyardr','p4-backyard']){
  f.api.apply(area,key);assert.equal(area.field65c,3);assert.deepEqual(f.heap.diagnostics(),allocated);
 }
 const boundary=createNativeSpriteBoundary(f.world),registration=createNativeAreaLedgeRegistration(f.world);
 const dynamic=boundary.construct(f.world.allocateNativePetConstruction(48),{field0:600,field4:450,field8:650,fieldc:452},1,1);
 registration.add(area,dynamic);const dynamicBytes=Uint8Array.from(f.heap.bytes(dynamic));
 f.api.restore();f.unchanged(area,before);assert.deepEqual(ledgeRectangle(original),[40,147,480,152]);assert.equal(area.field65c,3);
 assert.deepEqual(Array.from({length:area.field65c},(_,index)=>f.heap.readPointer(area.field658,index*4)),[original,window,dynamic]);
 assert.equal(addedRef.fieldc,null,'retiring the added fence clears its retained query reference');
 assert.ok(held.refs[0].fieldc===original);assert.ok(held.refs[1].fieldc===window);
 assert.deepEqual(Uint8Array.from(f.heap.bytes(dynamic)),dynamicBytes);held.close();assert.deepEqual(Uint8Array.from(f.heap.bytes(window)),windowBytes);
 const stable=f.heap.diagnostics();
 for(let i=0;i<3;i++){
  f.api.apply(area,'p4-backyard');assert.equal(area.field65c,4);f.api.apply(area,'backyard');f.api.restore();
  assert.equal(area.field65c,3);assert.deepEqual(ledgeRectangle(original),[40,147,480,152]);f.unchanged(area,before);assert.deepEqual(f.heap.diagnostics(),stable);
 }
 const remaining=f.queryLedges(area);assert.deepEqual(remaining.refs.map(ref=>ledgeRectangle(ref.fieldc)),[[40,147,480,152],[675,90,765,105],[600,450,650,452]]);remaining.close();
 assert.equal(f.heap.stackDiagnostics().frames,0);
});
