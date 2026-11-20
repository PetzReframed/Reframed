import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {createNativePetPickupAttachment} from '../../web/petz/native-pet-pickup-attachment.js';
import {nativePictureFrameTables} from '../../web/petz/native-family-room-picture-frame.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-family-room-toy-resource-inventory.js';
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices},actor=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x402c),'alpo'),source=NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.find(r=>r.container==='Toyz/Yellow Picture Frame.toy'),table=nativePictureFrameTables({container:source.container,sha256:source.sha256}).root;actor.execution.field0=table;return{heap,actor,world,table,api:createNativePetPickupAttachment(world)};}
test('reached picture-frame pickup reads live adjective and grabable byte through exact module identity',()=>{const f=fixture();f.actor.execution.field3ae4=99;assert.equal(f.api.invoke(f.actor,f.table,0x18c,8),99);f.actor.execution.field3ae4=100;assert.equal(f.api.invoke(f.actor,f.table,0x18c,8),100);f.actor.execution.flag3667=255;assert.equal(f.api.invoke(f.actor,f.table,0x214),255);for(const slot of[0x10,0x1c])assert.equal(f.api.invoke(f.actor,f.table,slot),0);assert.throws(()=>f.api.invoke(f.actor,{...f.table},0x18c,8),/invokeUnknownNativePickupAttachmentVirtual/);});
test('picture-frame inherited motion setters retain binary64 values and free-ball no-op leaves outputs untouched',()=>{const f=fixture(),bytes=f.heap.bytes(f.actor),data=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);for(const [slot,offset,value]of[[0x280,0x3bd0,-0],[0x288,0x3bd8,123.75],[0x280,0x3bd0,Infinity]]){assert.ok(Object.is(f.api.invoke(f.actor,f.table,slot,value),value));assert.ok(Object.is(data.getFloat64(offset,true),value));}const first={field0:7},second={field0:8};f.api.invoke(f.actor,f.table,0x2b0,2,9,first,second);assert.deepEqual([first,second],[{field0:7},{field0:8}]);});
test('a picture frame on the cursor runs Alpo RunUpdateGrabbed (+1a0 4a7780) through its inherited hold point',async()=>{
 // Scene soak: the player carried the Yellow Picture Frame in the Family Room.
 const {createNativeAlpoGrabbed}=await import('../../web/petz/native-alpo-grabbed.js');
 const f=fixture(),seen=[];f.world.global663238={field120:-1};f.world.getShlGlobals=()=>({field2f8:100,field2fc:70});f.actor.execution.flag3bac=1;
 createNativeAlpoGrabbed(f.world,(a,t,slot,out,x,y)=>{seen.push([t,slot,x,y]);return out;}).run(f.actor);
 assert.deepEqual(seen.map(r=>r.slice(1)),[[0x40,100,70]]);
 assert.throws(()=>createNativeAlpoGrabbed(f.world).invoke(f.actor,{...f.table},0x1a0),/invokeUnknownNativeAlpoGrabbedVirtual/);
 f.world.invokeUnknownNativeAlpoGrabbedVirtual=()=>assert.fail('the frame is routed');f.actor.execution.field0=f.table;
 let reached=false;try{createNativeAlpoGrabbed(f.world).invoke(f.actor,f.table,0x1a0);reached=true;}catch(error){reached=!/invokeUnknownNativeAlpoGrabbedVirtual/.test(error.message);}
 assert.ok(reached);
});
