import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeFamilyRoomLair,NATIVE_LAIR_TABLES,isNativeLairTable} from '../../web/petz/native-family-room-lair.js';
import {NATIVE_FAMILY_ROOM_MODULE_SHA256} from '../../web/petz/native-family-room-construction.js';
import {createNativeSharedWorldRouting} from '../../web/petz/native-shared-world-routing.js';
test('Lair owns actual Alpo storage and Family Room overrides only module-owned root/member/head',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices},api=createNativeFamilyRoomLair(world);
 const base=api.construct(world.allocateNativePetConstruction(0x3c6c));
 const module={container:'Area/Family Room.env',sha256:NATIVE_FAMILY_ROOM_MODULE_SHA256},derived=api.construct(world.allocateNativePetConstruction(0x3c6c),module),s=derived.execution;
 assert.equal(base.execution.field0,NATIVE_LAIR_TABLES.root);assert.equal(s.field3430.field0,NATIVE_LAIR_TABLES.host);
 assert.equal(s.field130,NATIVE_LAIR_TABLES.vb);assert.equal(s.field3434,NATIVE_LAIR_TABLES.hostVb);
 assert.equal(s.field0.module,module);assert.equal(s.field0.rva,0x7544);assert.equal(s.field364c.field0.rva,0x7534);assert.equal(s.field3c60.field0.rva,0x7524);
 assert.equal(s.field3c60.field4,s.field3c60);assert.equal(s.field3c60.field8,s.field3c60);assert.equal(heap.bytes(s.field3ba0).length,128);
 for(const offset of [0x3665,0x3667,0x3668,0x3669,0x366a])assert.equal(s[`flag${offset.toString(16)}`],0);
 assert.equal(isNativeLairTable(s.field0),true);assert.equal(isNativeLairTable({...s.field0}),false);
 assert.equal(heap.stackDiagnostics().frames,0);
});
test('InitLair captures entry table before identifier callback and reloads Filmstrip/table after child calls',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices},api=createNativeFamilyRoomLair(world),actor=api.construct(world.allocateNativePetConstruction(0x3c6c)),s=actor.execution;
 const original=s.field0,changed={},library={},clone={},strip={field112:4},second={},events=[];let allocation;
 Object.assign(world,{
  getNativeLairStackBytes:(_a,n)=>new Uint8Array(n).fill(0xa5),mapNativeLoadInfoId:id=>{s.field0=changed;return id+1;},
  invokeNativeLairVirtual(a,table,slot,...args){assert.equal(a,actor);events.push(slot);if(slot===0x1f4){assert.equal(table,original);assert.equal(args[0].field0,1001);assert.equal(args[1],3);assert.deepEqual([...args[0].backing.subarray(0x306,0x308)],[165,165]);}else if(slot===0x190){assert.equal(table,changed);assert.equal(s.field3b6c,-50000);}else{assert.equal(slot,0x2c);assert.equal(table,changed);assert.equal(args[0].field0,10);}},
  getRawMemoryLibrary:l=>{assert.equal(l,library);events.push('clone');return clone;},
  constructNativeLairFilmstrip:(raw,l)=>{allocation=raw;assert.equal(l,clone);assert.ok(heap.bytes(raw).every(x=>x===0));return strip;},
  loadNativeLairFilmstrip:(film,path)=>{assert.equal(film,s.field3c24);assert.equal(path,'original.spr');events.push('load');},
  findNativeLairFrame:(film,name)=>{assert.equal(film,strip);assert.equal(name,'LairA');events.push('find');return 2;},
  selectNativeLairFrame:(film,index)=>{assert.equal(film,strip);assert.equal(index,2);s.field3c24=second;events.push('select');},
  getNativeLairNamedRectangle:(film,out,name)=>{assert.equal(film,second);assert.equal(name,'LairA');Object.assign(out,{field0:10,field4:20,field8:30,fieldc:40});s.field0={};return out;},
  registerNativeLair:a=>{assert.equal(a,actor);events.push('register');},initializeNativeLairHost:a=>{assert.equal(a,actor);events.push('host');},
 });
 api.initialize(actor,1000,library,'original.spr',null);
 assert.deepEqual(events,[0x1f4,0x190,0x190,0x190,0x190,0x190,'clone','load','find','find','select',0x2c,'register','host']);
 assert.equal(s.field4,clone);assert.equal(s.flag136,1);assert.equal(s.flag137,1);assert.equal(s.flag13c,1);assert.equal(heap.stackDiagnostics().frames,0);world.freeNativePetConstruction(allocation);
});
test('InitLair null-library path uses caller rectangle and native child failure retires automatic storage',()=>{
 for(const failure of [false,true]){
  const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices},api=createNativeFamilyRoomLair(world),actor=api.construct(world.allocateNativePetConstruction(0x3c6c)),rect={field0:1,field4:2,field8:3,fieldc:4};let registered=false;
  Object.assign(world,{getNativeLairStackBytes:(_a,n)=>new Uint8Array(n),mapNativeLoadInfoId:x=>x,getRawMemoryLibrary:()=>assert.fail('null library is not cloned'),
   invokeNativeLairVirtual(_a,_t,slot,...args){if(slot===0x2c){assert.equal(args[0],rect);if(failure)throw Object.assign(new Error('native draw failure'),{nativeCode:9});}},
   registerNativeLair:()=>{registered=true;},initializeNativeLairHost:()=>{assert.equal(registered,true);},
  });
  if(failure)assert.throws(()=>api.initialize(actor,1000,null,'ignored.spr',rect),e=>e.nativeCode===9);else api.initialize(actor,1000,null,'ignored.spr',rect);
  assert.equal(registered,!failure);assert.equal(heap.stackDiagnostics().frames,0);
 }
});
test('canonical module Lair identity and physical Host use shared routing without a breed factory',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices};createNativeSharedWorldRouting(world,heap).install();
 const api=createNativeFamilyRoomLair(world),module={container:'Area/Family Room.env',sha256:NATIVE_FAMILY_ROOM_MODULE_SHA256},actor=api.construct(world.allocateNativePetConstruction(0x3c6c),module),other=api.construct(world.allocateNativePetConstruction(0x3c6c),module),host=actor.execution.field3430;
 assert.equal(world.isAlpoInitializationPet(actor),false);assert.equal(world.getAlpoInitializationId(actor),208);world.setAdjValue(actor,6,27);assert.equal(actor.execution.field3adc,27);
 assert.equal(world.castNativeHost(actor,host,'AlpoSprite'),actor);assert.equal(world.castNativeHost(actor,host,'Area'),null);
 assert.equal(world.castNativeHost(actor,other.execution.field3430,'AlpoSprite'),other);
 const captured=host.field0;actor.execution.field0={};host.field0={};world.setNativeHostOnceOnly(actor,host,0,0,captured);
 assert.throws(()=>world.setNativeHostOnceOnly(actor,host,0,0,{...captured}),/registered owning/);
 assert.throws(()=>world.getAlpoInitializationId(actor),/registered actor/);
});
