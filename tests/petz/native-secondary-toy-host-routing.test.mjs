import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeSharedWorldRouting} from '../../web/petz/native-shared-world-routing.js';
import {createNativeFamilyRoomToyConstruction,nativeFamilyRoomToyTables} from '../../web/petz/native-family-room-toy-construction.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-family-room-toy-resource-inventory.js';

for(const [name,size] of [['Cheese',0x3c7c],['Flea Spray Bottle',0x3c84],['Daisy Seeds',0x3c9c],['Flowers',0x3cbc],['Bone Treat Box',0x3c74]]){
 test(`${name} secondary sprite Host casts to its actual Alpo owner and rejects primary/spoof/foreign tables`,()=>{
  const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,nextRandom:()=>123,nextUnixTime:()=>456};
  createNativeSharedWorldRouting(world,heap).install();
  const source=NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.find(m=>m.container===`Toyz/${name}.toy`),module={container:source.container,sha256:source.sha256};
  const actor=createNativeFamilyRoomToyConstruction(world).construct(world.allocateNativePetConstruction(size),module,true),host=actor.execution.field3430,table=host.field0;
  assert.equal(world.castNativeHost(null,host,'AlpoSprite'),actor);
  assert.equal(world.castNativeHost(actor,host,'Area'),null);
  for(const replacement of [nativeFamilyRoomToyTables(module).host,{...table},nativeFamilyRoomToyTables({...module},true).host]){
   host.field0=replacement;assert.throws(()=>world.castNativeHost(actor,host,'AlpoSprite'),error=>error.message.includes('canonical actor Host table')&&error.message.includes(module.container));
  }
  host.field0=table;assert.equal(world.castNativeHost(null,host,'AlpoSprite'),actor);
  const foreign=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),other=createNativeFamilyRoomToyConstruction({...foreign.hostServices,nextRandom:()=>1,nextUnixTime:()=>1}).construct(foreign.hostServices.allocateNativePetConstruction(size),module,true);
  assert.throws(()=>world.castNativeHost(actor,other.execution.field3430,'AlpoSprite'),/this world heap/);
 });
}
