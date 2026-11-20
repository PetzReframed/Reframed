import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeSharedWorldRouting} from '../../web/petz/native-shared-world-routing.js';
import {createNativeFamilyRoomBackground} from '../../web/petz/native-family-room-background.js';
import {NATIVE_FAMILY_ROOM_MODULE_SHA256} from '../../web/petz/native-family-room-construction.js';

test('four Family Room classes retain canonical identity and physically owned captured Host dispatch',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices};
 createNativeSharedWorldRouting(world,heap).install();
 const module={container:'Area/Family Room.env',sha256:NATIVE_FAMILY_ROOM_MODULE_SHA256},api=createNativeFamilyRoomBackground(world);
 for(const[kind,size]of[['background',0x3c9c],['foreground',0x3c74],['weather',0x3c94],['fire',0x3c6c]]){
  const actor=api.construct(world.allocateNativePetConstruction(size),module,kind),other=api.construct(world.allocateNativePetConstruction(size),module,kind),s=actor.execution,host=s.field3430;
  assert.equal(world.isAlpoInitializationPet(actor),false);assert.equal(world.getAlpoInitializationId(actor),209);
  world.setAdjValue(actor,6,27);assert.equal(s.field3adc,27);
  assert.equal(world.castNativeHost(actor,host,'AlpoSprite'),actor);assert.equal(world.castNativeHost(actor,host,'Area'),null);
  assert.equal(world.castNativeHost(actor,other.execution.field3430,'AlpoSprite'),other);
  const table=host.field0;s.field0={...s.field0};host.field0={};
  world.setNativeHostOnceOnly(actor,host,0,0,table);
  assert.throws(()=>world.setNativeHostOnceOnly(actor,host,0,0,{...table}),/registered owning/);
  assert.throws(()=>world.getAlpoInitializationId(actor),/registered actor/);
 }
});
