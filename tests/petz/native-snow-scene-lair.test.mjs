import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeFamilyRoomLair,NATIVE_LAIR_TABLES,isNativeLairTable} from '../../web/petz/native-family-room-lair.js';
import {nativeSnowSceneTables,NATIVE_SNOW_SCENE_MODULE_SHA256} from '../../web/petz/native-snow-scene-construction.js';
import {createNativeSharedWorldRouting} from '../../web/petz/native-shared-world-routing.js';

test('Snow Lair uses original derived tables and inherited physical Host routing',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices};
 createNativeSharedWorldRouting(world,heap).install();
 const module={container:'Area/Snow Scene.env',sha256:NATIVE_SNOW_SCENE_MODULE_SHA256},tables=nativeSnowSceneTables(module);
 const actor=createNativeFamilyRoomLair(world).construct(world.allocateNativePetConstruction(0x3c6c),module),s=actor.execution;
 assert.equal(s.field0,tables.lair);assert.equal(s.field364c.field0,tables.lairMember);assert.equal(s.field3c60.field0,tables.lairHead);
 assert.equal(s.field3430.field0,NATIVE_LAIR_TABLES.host);assert.equal(s.field130,NATIVE_LAIR_TABLES.vb);assert.equal(s.field3434,NATIVE_LAIR_TABLES.hostVb);
 assert.equal(s.field3c60.field4,s.field3c60);assert.equal(s.field3c60.field8,s.field3c60);
 assert.equal(isNativeLairTable(s.field0),true);assert.equal(isNativeLairTable({...s.field0}),false);
 assert.equal(world.getAlpoInitializationId(actor),208);assert.equal(world.isAlpoInitializationPet(actor),false);
 assert.equal(world.castNativeHost(actor,s.field3430,'AlpoSprite'),actor);assert.equal(world.castNativeHost(actor,s.field3430,'Area'),null);
 assert.equal(heap.stackDiagnostics().frames,0);
});
