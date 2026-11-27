import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeAreaPermissions} from '../../web/petz/native-area-permissions.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeAreaStorage,NATIVE_AREA_TABLES} from '../../web/petz/native-area-construction.js';
import {nativeFamilyRoomTables,NATIVE_FAMILY_ROOM_MODULE_SHA256} from '../../web/petz/native-family-room-construction.js';
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),alloc=heap.hostServices.allocateNativePetConstruction,area=createNativeAreaStorage(heap,alloc(0xaf4));area.field0=NATIVE_AREA_TABLES.root;area.field668=alloc(31*52);return{heap,area,api:createNativeAreaPermissions({})};}
test('actual Area rows alias full DWORD counts and modifier pointers without allocation',()=>{const f=fixture();for(const index of[0,4,8,10]){const row=f.api.invoke(f.area,f.area.field0,0xb0,index);row.field4=index===0?-1:256;assert.equal(new DataView(f.heap.bytes(f.area.field668).buffer).getInt32(f.area.field668.byteOffset+index*52+4,true),index===0?-1:256);const modifier={field0:{address:9}};row.field2c=modifier;assert.equal(f.heap.readPointer(f.area.field668,index*52+44),modifier);assert.equal(f.api.invoke(f.area,f.area.field0,0xb0,index).field2c,modifier);}});
test('captured table dispatch reloads live vector and foreign tables remain explicit',()=>{const f=fixture(),table=f.area.field0,old=f.api.invoke(f.area,table,0xb0,4);old.field4=3;f.area.field668=f.heap.hostServices.allocateNativePetConstruction(31*52);f.area.field0={address:123};assert.equal(f.api.invoke(f.area,table,0xb0,4).field4,0);assert.equal(old.field4,3);assert.throws(()=>f.api.invoke(f.area,f.area.field0,0xb0,4),/invokeUnknown/);});
test('foreign modifier dispatch preserves receiver table and complete DWORD result',()=>{const receiver={},table={address:1};const api=createNativeAreaPermissions({invokeUnknownNativeAreaPermissionModifierVirtual:(a,t,s,arg)=>{assert.deepEqual([a,t,s,arg],[receiver,table,8,-9]);return 256;}});assert.equal(api.modifier(receiver,table,8,-9),256);});
test('canonical Family Room inherits live region access and rejects wall climbing',()=>{const f=fixture(),module={container:'Area/Family Room.env',sha256:NATIVE_FAMILY_ROOM_MODULE_SHA256},table=nativeFamilyRoomTables(module).root;f.area.field0=table;const row=f.api.invoke(f.area,table,0xb0,4);row.field4=257;assert.equal(f.api.invoke(f.area,table,0xec),0);assert.equal(new DataView(f.heap.bytes(f.area.field668).buffer,f.area.field668.byteOffset).getInt32(4*52+4,true),257);assert.throws(()=>f.api.invoke(f.area,{module,rva:0x73e0},0xec),/invokeUnknown/);});
test('pets on the Desktop read live regions and cannot climb walls', async () => {
  const {NATIVE_SPECIAL_AREA_TABLES} = await import('../../web/petz/native-special-area-construction.js');
  const {area, api, heap} = fixture();
  area.field0 = NATIVE_SPECIAL_AREA_TABLES.transitory;
  const regionIndex = 4;
  const region = api.invoke(area, area.field0, 0xb0, regionIndex);
  region.field4 = 2;
  const bytes = heap.bytes(area.field668, regionIndex * 52 + 4, 4);
  assert.equal(new DataView(bytes.buffer, bytes.byteOffset, 4).getInt32(0, true), 2);
  assert.equal(api.invoke(area, area.field0, 0xec), 0);
});
// Pets in the Editor ask its Area for regions (+b0, a bury goal) and climbable walls (+ec); Editor.env's Area_Editor
// table 202dc keeps the exe bodies (thunks 1001a834 -> Area::GetAdjRegion 4ad510, 1001a7ec -> GetHasClimbableWalls 4b2670).
test('the Editor Area inherits live region access and rejects wall climbing',async()=>{const {nativeEditorAreaTables}=await import('../../web/petz/native-editor-area-construction.js');
 const f=fixture(),table=nativeEditorAreaTables({container:'Area/Editor.env',sha256:'7b0584743d79996b72d035d32c6709caa25522cc533efd23267b2387a0c7c7ba'}).root;f.area.field0=table;
 const row=f.api.invoke(f.area,table,0xb0,2);row.field4=7;assert.equal(new DataView(f.heap.bytes(f.area.field668).buffer,f.area.field668.byteOffset).getInt32(2*52+4,true),7);assert.equal(f.api.invoke(f.area,table,0xec),0);});
// Area_Editor's region modifier (+c6c, table 202a4 +8 = 1000e750): pets' region queries in the Editor read the scene
// defaults and the areas: 0 hole, 2 growable, 3 hangable (above areas only), 8 rollable; every other argument is 0.
test('the Editor region modifier 1000e750 answers from the scene defaults and the areas',async()=>{const {nativeEditorAreaTables}=await import('../../web/petz/native-editor-area-construction.js');
 const module={container:'Area/Editor.env',sha256:'7b0584743d79996b72d035d32c6709caa25522cc533efd23267b2387a0c7c7ba'},heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),alloc=heap.hostServices.allocateNativePetConstruction;
 const area=alloc(0x102c),below=alloc(0x3cec),above=alloc(0x3cd4),rows=alloc(4),uprows=alloc(4),d=p=>new DataView(heap.bytes(p).buffer,heap.bytes(p).byteOffset,heap.bytes(p).length);
 heap.writePointer(rows,0,below);heap.writePointer(area,0xd0c,rows);d(area).setInt32(0xd10,1,true);heap.writePointer(uprows,0,above);heap.writePointer(area,0xd18,uprows);d(area).setInt32(0xd1c,1,true);
 const receiver=createNativeHeapRecordViews(heap,area).record(0xc6c,4),table=nativeEditorAreaTables(module).listener,api=createNativeAreaPermissions({}),ask=n=>api.modifier(receiver,table,8,n);
 assert.deepEqual([0,1,2,3,4,8,9].map(ask),[0,0,0,0,0,0,0]);
 heap.bytes(below)[0x3cc9]=1;heap.bytes(below)[0x3cc8]=1;d(below).setInt32(0x3cc4,2,true);heap.bytes(above)[0x3cc1]=1;assert.deepEqual([0,1,2,3,8].map(ask),[1,0,1,1,1]);
 heap.bytes(below)[0x3cc9]=0;heap.bytes(below)[0x3cc8]=0;d(below).setInt32(0x3cc4,0,true);heap.bytes(above)[0x3cc1]=0;heap.bytes(area)[0xc8d]=1;heap.bytes(area)[0xc8c]=1;d(area).setInt32(0xc88,3,true);assert.deepEqual([0,2,3,8].map(ask),[1,1,0,1]);});
// The same interface's other slots, as a toy or a pet in a custom playscene asks them. Fixture: a 1020 x 718 client, a flat
// horizon at 256, one below-horizon area and one above-horizon area whose outline test (Sprite_Outline::Contains +2e8)
// is the supplied predicate.
async function editorRegions({inside=()=>false,samples=[],horizon=256}={}){const {nativeEditorAreaTables}=await import('../../web/petz/native-editor-area-construction.js');
 const module={container:'Area/Editor.env',sha256:'7b0584743d79996b72d035d32c6709caa25522cc533efd23267b2387a0c7c7ba'},tables=nativeEditorAreaTables(module),heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),alloc=heap.hostServices.allocateNativePetConstruction;
 const area=alloc(0x102c),below=alloc(0x3cec),above=alloc(0x3cd4),rows=alloc(4),uprows=alloc(4),map=alloc(32),columns=alloc(128*4),d=p=>new DataView(heap.bytes(p).buffer,heap.bytes(p).byteOffset,heap.bytes(p).length);
 heap.writePointer(area,0,tables.root);heap.writePointer(rows,0,below);heap.writePointer(area,0xd0c,rows);heap.writePointer(uprows,0,above);heap.writePointer(area,0xd18,uprows);
 for(let i=0;i<128;i++)d(columns).setInt32(i*4,typeof horizon==='function'?horizon(i):horizon,true);d(map).setInt32(0x14,8,true);heap.writePointer(map,0x18,columns);heap.writePointer(area,0xc28,map);
 const shell={field2ac:{left:0,top:0,right:1020,bottom:718}},asked=[],left=[...samples];
 const world={getShell:()=>shell,nextRandom:()=>{if(!left.length)throw Error('no random sample left');return left.shift();},invokeNativeEditorPropertyVirtual:(candidate,table,slot,x,y)=>{assert.equal(slot,0x2e8);asked.push([candidate===below?'below':'above',x,y]);return inside(candidate===below?'below':'above',x,y)?1:0;}};
 const receiver=createNativeHeapRecordViews(heap,area).record(0xc6c,4);receiver.field0=tables.listener;
 return{heap,area,below,above,d,asked,left,receiver,table:tables.listener,api:createNativeAreaPermissions(world),areas:n=>{d(area).setInt32(0xd10,n,true);d(area).setInt32(0xd1c,n,true);},rect:r=>[r.field0,r.field4,r.field8,r.fieldc],kept:()=>[d(area).getInt32(0xcd8,true),d(area).getInt32(0xcdc,true),d(area).getInt32(0xce0,true)]};}
test('the Editor point test 1000e4e0 asks the property of the point and keeps it with the point',async()=>{const f=await editorRegions({inside:(kind,x)=>kind==='below'&&x<500});f.areas(1);
 f.heap.bytes(f.below)[0x3cc9]=1;f.d(f.below).setInt32(0x3cc4,2,true);f.heap.bytes(f.area)[0xc8c]=1;const ask=(n,x,y)=>f.api.modifier(f.receiver,f.table,4,n,{field0:x,field4:y});
 assert.equal(ask(2,100,400),1);assert.deepEqual(f.kept(),[1,100,400]);assert.equal(ask(2,600,400),0);assert.deepEqual(f.kept(),[0,600,400]); // growable: the area has it, the scene does not
 assert.equal(ask(0,100,300),1);assert.deepEqual(f.kept(),[2,100,300]);assert.equal(ask(0,700,300),0); // the hole kind of the area, none in the scene
 assert.equal(ask(8,100,300),0);assert.equal(ask(8,700,300),1);assert.deepEqual(f.kept(),[1,700,300]); // rollable: the scene has it, the area does not
 f.heap.bytes(f.above)[0x3cc1]=1;assert.equal(f.api.modifier(f.receiver,f.table,4,3,{field0:9,field4:9}),0);assert.deepEqual(f.asked.at(-1),['above',9,9]); // hangable asks the above-horizon areas
 assert.equal(ask(5,100,400),0);assert.deepEqual(f.kept(),[0,100,400]);});
test('the Editor rectangle test 1000e6b0 needs both corners and the centre',async()=>{const points=[],f=await editorRegions({inside:(kind,x,y)=>{points.push([x,y]);return !(x===50&&y===60);}});f.areas(1);f.heap.bytes(f.below)[0x3cc9]=1;
 const ask=(l,t,r,b)=>{points.length=0;return f.api.modifier(f.receiver,f.table,0,2,{field0:l,field4:t,field8:r,fieldc:b});};
 assert.equal(ask(10,20,31,41),1);assert.deepEqual(points,[[10,20],[31,41],[20,30]]);assert.equal(ask(-3,-7,0,0),1);assert.deepEqual(points.at(-1),[-1,-3]); // each sum is halved towards zero
 assert.equal(ask(50,60,70,80),0);assert.deepEqual(points,[[50,60]]);assert.equal(ask(0,0,50,60),0);assert.equal(points.length,2);assert.equal(ask(40,50,60,70),0);assert.equal(points.length,3);});
test('the Editor rectangle 1000e930 is one random point where the property holds',async()=>{
 // The whole scene rolls: one point without a test; x is rand>>2 modulo the client's right edge, y a row from the horizon down.
 let f=await editorRegions({samples:[4000,2000]});f.heap.bytes(f.area)[0xc8c]=1;let r=f.api.modifier(f.receiver,f.table,0x10,8);
 assert.deepEqual(f.rect(r),[1000,294,1001,295]);assert.equal(f.left.length,0);assert.deepEqual(f.asked,[]);assert.equal(new DataView(f.heap.bytes(f.area).buffer,f.heap.bytes(f.area).byteOffset).getInt32(0xde8,true),1000);
 f=await editorRegions({samples:[4000,2000]});f.heap.bytes(f.area)[0xc8c]=1;assert.deepEqual(f.rect(f.api.modifier(f.receiver,f.table,0xc,8)),[1000,294,1001,295]); // +c 1000ebc0 is the same body
 // Nothing rolls: an empty rectangle and no random draw. Other arguments likewise.
 f=await editorRegions();f.areas(1);for(const n of[8,2,0,3,1,4,9])assert.deepEqual(f.rect(f.api.modifier(f.receiver,f.table,0x10,n)),[0,0,0,0]);
 // Only the area rolls: points are tried with the +4 test until one lies in it.
 f=await editorRegions({samples:[4000,2000,1600,800],inside:(kind,x)=>x<500});f.areas(1);f.heap.bytes(f.below)[0x3cc8]=1;r=f.api.modifier(f.receiver,f.table,0x10,8);
 assert.deepEqual(f.rect(r),[400,456,401,457]);assert.deepEqual(f.asked,[['below',1000,294],['below',400,456]]);assert.deepEqual(f.kept(),[1,400,456]);
 // The scene rolls but one area does not: the same search (a point inside that area fails).
 f=await editorRegions({samples:[1600,800,4000,2000],inside:(kind,x)=>x<500});f.areas(1);f.heap.bytes(f.area)[0xc8c]=1;assert.deepEqual(f.rect(f.api.modifier(f.receiver,f.table,0x10,8)),[1000,294,1001,295]);
 // 500 failed points: the last one stays, with a zero right and bottom.
 f=await editorRegions({samples:Array.from({length:1000},(_,i)=>i%2?2000:4000)});f.areas(1);f.heap.bytes(f.below)[0x3cc9]=1;assert.deepEqual(f.rect(f.api.modifier(f.receiver,f.table,0x10,2)),[1000,294,0,0]);assert.equal(f.left.length,0);assert.equal(f.asked.length,500);
 // A hole kind in the scene; a column whose horizon is at the bottom edge takes the bottom without a draw.
 f=await editorRegions({samples:[4000],horizon:718});f.d(f.area).setInt32(0xc88,3,true);assert.deepEqual(f.rect(f.api.modifier(f.receiver,f.table,0x10,0)),[1000,718,1001,719]);
 // Hangable (3) looks at the above-horizon areas and +c81, and takes a row above the horizon.
 f=await editorRegions({samples:[4000,2000,1600,2400],inside:(kind,x)=>kind==='above'&&x<500});f.areas(1);f.heap.bytes(f.above)[0x3cc1]=1;
 assert.deepEqual(f.rect(f.api.modifier(f.receiver,f.table,0x10,3)),[400,88,401,89]);assert.deepEqual(f.asked,[['above',1000,244],['above',400,88]]);
 f=await editorRegions({samples:[4000],horizon:0});f.heap.bytes(f.area)[0xc81]=1;assert.deepEqual(f.rect(f.api.modifier(f.receiver,f.table,0x10,3)),[1000,0,1001,1]);});
