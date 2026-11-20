import {createNativeAdoptionAreaInitialization} from '../../web/petz/native-adoption-area-initialization.js';
import {createNativeFamilyRoomLair} from '../../web/petz/native-family-room-lair.js';
import {createNativeTextureBitmap} from '../../web/petz/native-texture-bitmap.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeDownloadAreaConstruction,NATIVE_DOWNLOAD_AREA_TABLES} from '../../web/petz/native-download-area-construction.js';
import {createNativeDownloadAreaDestruction} from '../../web/petz/native-download-area-destruction.js';
import {NATIVE_AREA_SURFACE_MAP_TABLE} from '../../web/petz/native-area-surface-map.js';

function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices,getNativeAreaConstructionScratch:()=>new Uint8Array(0x34),getScriptCallbackGlobals:()=>({field4fc:3})};
 const area=createNativeDownloadAreaConstruction(world).construct(world.allocateNativePetConstruction(0xc78));
 const record=(size,pointers=[])=>{const raw=world.allocateNativePetConstruction(size),v=createNativeHeapRecordViews(heap,raw);for(const offset of pointers)v.pointers.add(offset);return v.record(0,size);};
 world.global66a0c8=record(20);world.global66a0c8.field0=world.global66a0c8.field4=world.global66a0c8.field8=world.global66a0c8.fieldc=0;
 return{heap,world,area,record,api:createNativeDownloadAreaDestruction(world)};
}
test('DownloadArea destruction releases every constructed base allocation while retaining its virtual head and root owner',()=>{
 const f=fixture();f.api.destroy(f.area);
 assert.equal(f.heap.diagnostics().heapAllocations,2); // Area root and static rectangle fixture
 assert.equal(f.area.fieldc1c,null);assert.equal(f.area.field684,0);assert.equal(f.area.fieldae8.field0.address,0x5aa31c);
 assert.equal(f.area.fieldc6c.field4,f.area.fieldc6c);assert.equal(f.area.fieldc6c.field8,f.area.fieldc6c);
});
test('owned vector destruction captures backing/count, reloads child tables, and clears original rows after callbacks',()=>{
 const f=fixture(),a=f.area,old=a.field658,rows=f.world.allocateNativePetConstruction(8),first={field0:{}},second={field0:{}};
 f.world.freeNativePetConstruction(old);a.field658=rows;a.field65c=2;a.field660=2;f.heap.writePointer(rows,0,first);f.heap.writePointer(rows,4,second);
 const events=[];f.world.invokeNativeDownloadAreaOwnedDestructor=(p,t,slot,flag)=>{events.push([p,t,slot,flag]);if(p===first){a.field65c=0;second.field0={changed:true};}};
 f.world.destroyNativeDownloadAreaBase=()=>{assert.equal(f.heap.readPointer(rows,0),null);assert.equal(f.heap.readPointer(rows,4),null);};
 f.api.destroy(a);assert.deepEqual(events,[[first,first.field0,8,1],[second,second.field0,8,1]]);
});
test('valid saved rectangle temporarily clears flag and writes original20 bytes before zeroing bounds',()=>{
 const f=fixture(),r=f.world.global66a0c8;r.field0=2;r.field4=3;r.field8=100;r.fieldc=200;r.flag10=7;
 f.world.global6658d0={};let writes=0;f.world.writeNativeShellOption477ab0=(owner,key,p,size,type)=>{writes++;assert.equal(owner,f.world.global6658d0);assert.equal(key,"DownloadArea's AreaRect");assert.equal(p,r);assert.equal(size,20);assert.equal(type,3);assert.equal(r.flag10,0);assert.equal(r.field8,100);return false;};
 f.api.destroy(f.area);assert.equal(writes,1);assert.equal(r.flag10,7);assert.deepEqual([r.field0,r.field4,r.field8,r.fieldc],[0,0,0,0]);
});
test('native write failure keeps the cleared flag and bounds, unwinds Banner/Sound/Area; host failure retains prefix',()=>{
 for(const native of [true,false]){const f=fixture(),r=f.world.global66a0c8;r.field8=r.fieldc=100;r.flag10=9;const failure=Object.assign(Error('write'),native?{nativeCode:6}:{}),events=[];
  f.world.writeNativeShellOption477ab0=()=>{throw failure;};f.world.destroyNativeDownloadAreaSound=()=>events.push('sound');f.world.destroyNativeDownloadAreaBase=()=>events.push('base');const banner=f.area.fieldc1c;
  assert.throws(()=>f.api.destroy(f.area),e=>e===failure);assert.equal(r.flag10,0);assert.equal(r.field8,100);
  assert.deepEqual(events,native?['sound','base']:[]);assert.equal(f.area.fieldc1c,native?null:banner);
 }
});
test('canonical SurfaceMap frees its three backing allocations and owner before the Area base',()=>{
 const f=fixture(),map=f.record(32,[0,8,24,28]);map.field0=NATIVE_AREA_SURFACE_MAP_TABLE;
 for(const key of ['field8','field18','field1c'])map[key]=f.world.allocateNativePetConstruction(8);
 f.area.fieldc28=map;f.api.destroy(f.area);assert.equal(f.area.fieldc28,null);assert.equal(f.heap.diagnostics().heapAllocations,2);
});
test('foreign owned tables remain explicit and native failure still unwinds completed bases',()=>{
 const f=fixture();f.area.fieldc28={field0:{address:0x5bc124}};assert.throws(()=>f.api.destroy(f.area),/invokeNativeDownloadAreaOwnedDestructor/);
 assert.equal(f.area.field0,NATIVE_DOWNLOAD_AREA_TABLES.root);assert.notEqual(f.area.fieldc1c,null);
});

test('DownloadArea and base Area defaults retire actual Ledge, Lair and film owners',()=>{const f=fixture();Object.assign(f.world,{getShlGlobals:()=>({flag2d:1}),global66a094:null,global66a810:{field4c:null,field50:0}});const ledge=createNativeAdoptionAreaInitialization(f.world).constructLedge(f.world.allocateNativePetConstruction(48),{field0:0,field4:0,field8:10,fieldc:20},1,1),lair=createNativeFamilyRoomLair(f.world).construct(f.world.allocateNativePetConstruction(0x3c6c));for(const [offset,child]of [[0x658,ledge],[0x680,lair]]){const key='field'+offset.toString(16);f.world.freeNativePetConstruction(f.area[key]);f.area[key]=f.world.allocateNativePetConstruction(4);f.heap.writePointer(f.area[key],0,child);f.area['field'+(offset+4).toString(16)]=1;}const bitmap=createNativeTextureBitmap(f.world);f.area.field21c=bitmap.construct(f.world.allocateNativePetConstruction(0x150),null);const wrapper=f.record(0x18,[0,4]);wrapper.field4=bitmap.construct(f.world.allocateNativePetConstruction(0x150),null);f.area.field9d4=wrapper;f.api.destroy(f.area);assert.equal(f.heap.diagnostics().heapAllocations,2);assert.equal(f.area.field21c,null);assert.equal(f.area.field9d4,null);assert.equal(f.area.field684,0);});

test('foreign module SurfaceMap tables retain explicit captured destructor dispatch',()=>{const f=fixture(),table={module:{container:'foreign'},rva:0x2042c},map={field0:table},seen=[];f.area.fieldc28=map;f.world.invokeNativeDownloadAreaOwnedDestructor=(...args)=>seen.push(args);f.api.destroy(f.area);assert.deepEqual(seen,[[map,table,0,1]]);assert.equal(f.area.fieldc28,null);});
