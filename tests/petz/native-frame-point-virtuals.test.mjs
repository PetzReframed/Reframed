import {NATIVE_BANNER_SPRITE_TABLES} from '../../web/petz/native-banner-sprite-construction.js';
import {nativePictureFrameTables} from '../../web/petz/native-family-room-picture-frame.js';
import {NATIVE_CASE_TABLES} from '../../web/petz/native-case-construction.js';
import {NATIVE_WEATHER_PARTICLE_TABLES} from '../../web/petz/native-weather-particles.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeFramePointVirtuals} from '../../web/petz/native-frame-point-virtuals.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {NATIVE_UTILITY_SPRITE_VTABLES} from '../../web/petz/native-pet-utility-sprites.js';
import {nativeFamilyRoomToyTables} from '../../web/petz/native-family-room-toy-construction.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-family-room-toy-resource-inventory.js';
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
 const make=table=>{const raw=heap.hostServices.allocateNativePetConstruction(0x4be4),actor=createNativeActorStorage(heap,raw,'pet');actor.execution.field0=table;return actor;};
 const actor=make({address:0x5b7e28}),target=make(NATIVE_UTILITY_SPRITE_VTABLES.root),world={};
 return {heap,actor,target,world,api:createNativeFramePointVirtuals(world)};
}
test('read-only bounds capture the member and keep its live edge order across nested calls',()=>{
 const f=fixture(),reads=[];
 const table=f.actor.execution.field0,inner={field140:9};
 const actor={execution:{
  get field140(){reads.push('left');actor.execution=inner;return f.api.readRect(actor,table).left;},
  get field144(){reads.push('top');return this.field148+1;},
  field148:12,field14c:17
 }};
 const outer=actor.execution,rect=f.api.readRect(actor,table);
 assert.deepEqual(reads,[]);
 assert.equal(rect.left,9);
 outer.field148=15;
 assert.deepEqual([rect.top,rect.right,rect.bottom],[16,15,17]);
 assert.deepEqual(reads,['left','top']);
 const unknown={},custom={left:6};
 f.world.invokeUnknownNativeFramePointVirtual=(receiver,captured,slot)=>{
  assert.equal(receiver,actor);assert.equal(captured,unknown);assert.equal(slot,0x28);
  return custom;
 };
 assert.equal(f.api.readRect(actor,unknown),custom);
});
test('hold point reads target live rectangle and uses wrapped signed midpoint, including negative odd sums',()=>{
 const f=fixture(),s=f.target.execution;
 Object.assign(s,{field140:-6,field148:1,field144:-4,field14c:1});
 assert.deepEqual(f.api.getFrameUpdateHoldPoint(f.actor,f.target),{x:-2,y:-1});
 Object.assign(s,{field140:2147483647,field148:2147483647,field144:-2147483648,field14c:-1});
 assert.deepEqual(f.api.getFrameUpdateHoldPoint(f.actor,f.target),{x:-1,y:1073741823});
 s.field148=1;assert.equal(f.api.getFrameUpdateHoldPoint(f.actor,f.target).x,-1073741824);
});
test('both comparisons dispatch real owner and target rectangles with signed equality semantics',()=>{
 const f=fixture();f.actor.execution.field14c=-1;f.target.execution.field14c=7;
 assert.equal(f.api.frameUpdateCompare58(f.actor,f.target),1);assert.equal(f.api.frameUpdateCompare54(f.actor,f.target),0);
 f.actor.execution.field14c=7;
 assert.equal(f.api.frameUpdateCompare58(f.actor,f.target),0);assert.equal(f.api.frameUpdateCompare54(f.actor,f.target),0);
 f.actor.execution.field14c=2147483647;f.target.execution.field14c=-2147483648;
 assert.equal(f.api.frameUpdateCompare54(f.actor,f.target),1);
});
test('target rectangle remains live and owner table is reloaded after target virtual',()=>{
 const f=fixture(),targetTable={address:11},ownerTable={address:12},events=[],rect={bottom:20};
 f.target.execution.field0=targetTable;
 f.world.invokeUnknownNativeFramePointVirtual=(receiver,table,slot)=>{
  events.push([receiver,table,slot]);
  if(receiver===f.target){f.actor.execution.field0=ownerTable;return rect;}
  rect.bottom=-20;return {bottom:0};
 };
 //The +54 implementation was selected before target+28 changes the owner table.
 assert.equal(f.api.frameUpdateCompare54(f.actor,f.target),1);
 assert.deepEqual(events,[[f.target,targetTable,0x28],[f.actor,ownerTable,0x28]]);
});
test('unknown target never gets a guessed root implementation',()=>{
 const f=fixture();f.target.execution.field0={address:0x123456};
 assert.throws(()=>f.api.getFrameUpdateHoldPoint(f.actor,f.target),/invokeUnknownNativeFramePointVirtual/);
 const events=[];f.world.invokeUnknownNativeFramePointVirtual=(...args)=>{events.push(args);return {x:3,y:4};};
 assert.deepEqual(f.api.getFrameUpdateHoldPoint(f.actor,f.target),{x:3,y:4});
 assert.equal(events[0][0],f.target);assert.equal(events[0][2],0x34);
});

test('original Family toy hold points use inherited34 only for verified module identities',()=>{
 const f=fixture();Object.assign(f.target.execution,{field140:-6,field148:1,field144:12,field14c:15});
 for(const container of ['Toyz/Cuckoo Clock.toy','Toyz/White Pillow.toy','Toyz/Blue Pillow.toy','Toyz/Wool Scratching Post.toy','Toyz/Blue Dog Brush.toy']){
  const source=NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.find(row=>row.container===container),table=nativeFamilyRoomToyTables({container,sha256:source.sha256}).root;
  f.target.execution.field0=table;assert.deepEqual(f.api.getFrameUpdateHoldPoint(f.actor,f.target),{x:-2,y:13});
  // A forged module digest is not a verified table (an equal copy denotes the same vtable).
  f.target.execution.field0={...table,module:{...table.module,sha256:'0'.repeat(64)}};assert.throws(()=>f.api.getFrameUpdateHoldPoint(f.actor,f.target),/invokeUnknownNativeFramePointVirtual/);
 }
});
test('c4 runs complete gaze calculation and mutates real aim channels',()=>{
 const f=fixture(),s=f.actor.execution;
 s.field3080={fieldc:{field184:{field87c:3}}};s.field303c=10;s.field3044=0;s.field32dc=0;s.flag3048=0;
 f.actor.fudgers['0x408'].field14=-80;f.actor.fudgers['0x408'].field18=80;
 const events=[];
 f.world.getGazeDrawRect=actor=>{assert.equal(actor,f.actor);events.push('rect');return {left:0,top:0,right:100,bottom:100};};
 f.world.getGazeBallOffset=(actor,resource,base,rect,ball)=>{assert.equal(resource,s.field3080);assert.equal(base,0x31b8);assert.equal(ball,3);events.push('offset');return {x:100,y:0};};
 f.api.frameUpdatePointC4(f.actor,{x:0,y:0},0);
 assert.deepEqual(events,['rect','offset']);
 assert.equal(f.actor.fudgers['0x408'].field10,60);assert.equal(f.actor.fudgers['0x4c0'].field10,0);
 assert.equal(f.actor.fudgers['0x910'].field10,-10);assert.equal(s.field3240,1);
 f.api.frameUpdatePointC4(f.actor,null,0);assert.equal(f.actor.fudgers['0x408'].field10,0);
});

test('nested gaze commands keep each pet’s aim separate and read new geometry on the next call',()=>{
 const {actor,target,world,api}=fixture(),point={x:0,y:0};
 for(const pet of [actor,target])pet.execution.field3080={fieldc:{field184:{field898:9,field87c:3}}};
 world.getGazeDrawRect=()=>({left:0,top:0,right:100,bottom:100});
 world.getGazeBallOffset=(pet,resource,base,rect,ball)=>{
  assert.equal(resource,pet.execution.field3080);
  if(ball===9){
   api.frameUpdatePointC8(actor,point);
   api.frameUpdatePointC8(target,point);
   return {x:10,y:0};
  }
  return {x:pet===actor?100:50,y:0};
 };
 api.frameUpdatePointC0(actor,point);
 assert.equal(actor.fudgers['0x1e0'].field10,64);
 assert.equal(actor.fudgers['0x910'].field10,-10);
 assert.equal(target.fudgers['0x910'].field10,-5);
 actor.execution.field3080={fieldc:{field184:{field87c:7}}};
 world.getGazeBallOffset=(pet,resource,base,rect,ball)=>{
  assert.equal(ball,7);
  return {x:30,y:0};
 };
 api.frameUpdatePointC8(actor,point);
 assert.equal(actor.fudgers['0x910'].field10,-3);
 assert.equal(target.fudgers['0x910'].field10,-5);
});

test('canonical weather rectangle remains live and its +34 is the shared 48d490 midpoint',()=>{
 const f=fixture(),table=NATIVE_WEATHER_PARTICLE_TABLES.snow.root;
 f.target.execution.field0=table;Object.assign(f.target.execution,{field140:1,field144:2,field148:3,field14c:4});
 const rect=f.api.invoke(f.target,table,0x28);
 assert.deepEqual({...rect},{left:1,top:2,right:3,bottom:4});
 f.target.execution.field14c=9;assert.equal(rect.bottom,9);rect.left=-7;assert.equal(f.target.execution.field140,-7);
 assert.deepEqual(f.api.invoke(f.target,table,0x34),{x:-2,y:5});
 assert.throws(()=>f.api.invoke(f.target,{address:NATIVE_WEATHER_PARTICLE_TABLES.snow.host.address},0x28),/invokeUnknownNativeFramePointVirtual/);
});


test('c0 uses original key ball nine and reads the target after native pose callbacks',()=>{
 const f=fixture(),s=f.actor.execution,point={x:99,y:99};
 const resources={fieldc:{field184:{field898:9}}};s.field3080=resources;
 f.world.getGazeDrawRect=()=>({left:1,top:2,right:3,bottom:4});
 f.world.getGazeBallOffset=(actor,resource,base,rect,ball)=>{
  assert.equal(actor,f.actor);assert.equal(resource,resources);assert.equal(base,0x31b8);assert.equal(ball,9);
  point.x=0;point.y=0;return {x:10,y:0};
 };
 f.api.frameUpdatePointC0(f.actor,point);
 assert.equal(f.actor.fudgers['0x1e0'].field10,64);
});


test('d0 forwards the captured actor and exact ball/dimension arguments to native focus geometry',()=>{
 const f=fixture(),rect={left:-1,top:2,right:3,bottom:4};
 f.world.makeFocusRectBall=(actor,...args)=>{
  assert.equal(actor,f.actor);assert.deepEqual(args,[9,20,30,4]);return rect;
 };
 assert.equal(f.api.getFrameUpdateTargetRect(f.actor,9,20,30,4),rect);
});

test('script restoration can aim at canonical Case midpoint and observe later geometry changes',()=>{const f=fixture();f.target.execution.field0=NATIVE_CASE_TABLES.root;Object.assign(f.target.execution,{field140:-9,field148:4,field144:180,field14c:221});assert.deepEqual(f.api.getFrameUpdateHoldPoint(f.actor,f.target),{x:-2,y:200});f.target.execution.field148=14;assert.deepEqual(f.api.getFrameUpdateHoldPoint(f.actor,f.target),{x:2,y:200});});

test('script restoration reads Yellow Picture Frame live midpoint through its verified module table',()=>{const f=fixture(),source=NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.find(r=>r.container==='Toyz/Yellow Picture Frame.toy'),table=nativePictureFrameTables({container:source.container,sha256:source.sha256}).root;f.target.execution.field0=table;Object.assign(f.target.execution,{field140:-9,field148:4,field144:180,field14c:221});assert.deepEqual(f.api.getFrameUpdateHoldPoint(f.actor,f.target),{x:-2,y:200});f.target.execution.field148=2147483647;f.target.execution.field140=2147483647;assert.deepEqual(f.api.getFrameUpdateHoldPoint(f.actor,f.target),{x:-1,y:200});assert.throws(()=>f.api.invoke(f.target,{...table,module:{...table.module,sha256:'0'.repeat(64)}},0x34),/invokeUnknownNativeFramePointVirtual/);f.actor.execution.field14c=0;assert.equal(f.api.invoke(f.target,table,0x54,f.actor),1);});

test('canonical Banner exposes its live native RECT for scene sorting without admitting its Host table',()=>{
 const f=fixture(),s=f.target.execution;s.field0=NATIVE_BANNER_SPRITE_TABLES.root;Object.assign(s,{field140:1,field144:2,field148:3,field14c:4});
 const r=f.api.invoke(f.target,s.field0,0x28);assert.deepEqual(r,{left:1,top:2,right:3,bottom:4});s.field14c=8;assert.equal(r.bottom,8);
 assert.throws(()=>f.api.invoke(f.target,NATIVE_BANNER_SPRITE_TABLES.host,0x28),/unknown/i);
});


test('member rectangle reuses a live facade while execution replacement retains the captured member',()=>{
 const f=fixture(),original=f.target.execution,table=original.field0;
 const a=f.api.invoke(f.target,table,0x28),b=f.api.invoke(f.target,table,0x28);
 assert.equal(a,b);original.field140=17;assert.equal(a.left,17);b.bottom=81;assert.equal(original.field14c,81);
 f.target.execution={...original,field140:29};const c=f.api.invoke(f.target,table,0x28);
 assert.notEqual(c,a);assert.equal(c.left,29);assert.equal(a.left,17);
});
test('c8 is the 480ba0 eye target used by popScript when +3034 is set',()=>{
 const f=fixture(),s=f.actor.execution;
 s.field3080={fieldc:{field184:{field87c:3}}};s.flag3048=0;
 f.world.getGazeDrawRect=()=>({left:0,top:0,right:100,bottom:100});
 f.world.getGazeBallOffset=(actor,resource,base,rect,ball)=>{assert.equal(base,0x31b8);assert.equal(ball,3);return {x:100,y:-50};};
 f.api.frameUpdatePointC8(f.actor,{x:0,y:0});
 assert.deepEqual([f.actor.fudgers['0x910'].field10,f.actor.fudgers['0x9c8'].field10,s.field3240],[-10,5,1]);
 s.field3240=0;f.api.frameUpdatePointC8(f.actor,null);
 assert.deepEqual([f.actor.fudgers['0x910'].field10,f.actor.fudgers['0x9c8'].field10,s.field3240],[0,0,1]);
});
test('Enchanted Box and Nursery props share the +34 centre point body (exe export 4324)',async()=>{
 const {nativeNurseryPropTables}=await import('../../web/petz/native-nursery-prop-construction.js'),{NATIVE_NURSERY_MODULE_SHA256}=await import('../../web/petz/native-nursery-construction.js');
 const {nativeEnchantedBoxTables}=await import('../../web/petz/native-enchanted-box-construction.js'),{NATIVE_ENCHANTED_BOX_RESOURCE_INVENTORY:inv}=await import('../../web/petz/native-enchanted-box-resource-inventory.js');
 const nursery=nativeNurseryPropTables({container:'Area/Nursery.env',sha256:NATIVE_NURSERY_MODULE_SHA256}),box=nativeEnchantedBoxTables({container:inv[0].container,sha256:inv[0].sha256});
 const api=createNativeFramePointVirtuals({invokeUnknownNativeFramePointVirtual:()=>assert.fail('unknown frame point table')});
 for(const table of[box.root,nursery.window.root,nursery.mobile.root])assert.deepEqual(api.invoke({execution:{field0:table,field140:10,field144:20,field148:30,field14c:41}},table,0x34),{x:20,y:30});
});
