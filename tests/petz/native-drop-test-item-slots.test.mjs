// A drop test (+1a4) asks the dropped sprite for one of the AlpoSprite drop bytes: +140 GetBaskable,
// +144 GetCaseable, +14c (Hole), +150 (Paint Can), +154 (Surprise), +158 GetSBoxable, +15c GetTBoxable
// and +178. Each is one body in all 612 AlpoSprite classes (tests/petz/test_native_drop_test_item_slots.py).
// Found in a soak (soak-2, main runtime, Snow Scene): a Sled dropped on the Coal Bag stopped the game
// at "invokeUnknownNativeToyUpdateVirtual (slot0x15c, Toyz/Sled.toy:rva0x5540)".
import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {createNativeToyUpdateVirtuals} from '../../web/petz/native-toy-update-virtuals.js';
import {createNativeFamilyRoomToyConstruction,nativeFamilyRoomToyTables} from '../../web/petz/native-family-room-toy-construction.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-family-room-toy-resource-inventory.js';
import {NATIVE_MOUSE_SPRITE_TABLES} from '../../web/petz/native-mouse-sprite-construction.js';

const FLAGS={0x140:0x365c,0x144:0x365d,0x14c:0x365e,0x150:0x365f,0x154:0x3660,0x158:0x3661,0x15c:0x3662,0x178:0x366a};
const row=name=>NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.find(m=>m.container===`Toyz/${name}.toy`);

test('a Sled dropped on the Coal Bag answers its TBoxable byte (soak-2)',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,getNativeCoalBagStackBytes:(_a,n)=>new Uint8Array(n),getShlGlobals:()=>({field2f8:-100,field2fc:-100})},make=(size,module,child=false)=>createNativeFamilyRoomToyConstruction(world).construct(world.allocateNativePetConstruction(size),module,child);
 const bag=make(0x3c84,row('Coal Bag')),sled=make(0x3cac,row('Sled')),invoke=createNativeToyUpdateVirtuals(world);
 [bag.execution.field3c68,bag.execution.field3c6c,bag.execution.field3c70,bag.execution.field3c74]=[10,20,100,60];
 [sled.execution.field140,sled.execution.field144,sled.execution.field148,sled.execution.field14c]=[20,30,40,50];
 sled.execution.flag3662=0;assert.equal(invoke(bag,bag.execution.field0,0x1a4,sled),0); // over the bag, not TBoxable, the bag in no Area
 sled.execution.flag3662=1;assert.equal(invoke(bag,bag.execution.field0,0x1a4,sled),2);
 assert.equal(heap.stackDiagnostics().frames,0);
});

test('every Family toy and the Mouse answer every drop-test byte',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices},invoke=createNativeToyUpdateVirtuals(world),tables=[['Mouse',NATIVE_MOUSE_SPRITE_TABLES.root]];
 for(const module of NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY)for(const treat of[false,true]){let t;try{t=nativeFamilyRoomToyTables(module,treat);}catch{continue;}tables.push([`${module.container}${treat?' (selector 1)':''}`,t.root]);if(t.base)tables.push([`${module.container} base`,t.base.root]);}
 assert.ok(tables.length>150,tables.length);
 for(const[label,table]of tables){
  const actor=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x3e00),'alpo'),s=actor.execution;s.field0=table;
  for(const[slot,offset]of Object.entries(FLAGS)){const name='flag'+offset.toString(16);s[name]=0;assert.equal(invoke(actor,table,Number(slot)),0,`${label} +${Number(slot).toString(16)}`);s[name]=1;assert.equal(invoke(actor,table,Number(slot)),1,`${label} +${Number(slot).toString(16)}`);s[name]=0;}
 }
 const clone=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x3e00),'alpo');clone.execution.field0={...nativeFamilyRoomToyTables(row('Sled')).root};
 assert.throws(()=>invoke(clone,clone.execution.field0,0x15c),/invokeUnknownNativeToyUpdateVirtual \(slot0x15c/);
});
