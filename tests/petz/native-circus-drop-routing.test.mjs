import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeCircusProps} from '../../web/petz/native-circus-props.js';
import {createNativeCircusPump} from '../../web/petz/native-circus-pump.js';
import {createNativeCircusWagonShelves} from '../../web/petz/native-circus-wagon-shelves.js';
import {createNativeFamilyRoomToyConstruction} from '../../web/petz/native-family-room-toy-construction.js';
import {createNativeFamilyRoomToyDestruction} from '../../web/petz/native-family-room-toy-destruction.js';
import {createNativeToyUpdateVirtuals} from '../../web/petz/native-toy-update-virtuals.js';
import {NATIVE_AREA_TABLES} from '../../web/petz/native-area-construction.js';
const module={container:'Area/Circus.env',sha256:'3e38b03c3bc5c99e71a8027bbc93da3d1759b0eeafd5387427b52cfdcd632768'};
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-family-room-toy-resource-inventory.js';
const brush=NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.find(r=>r.container==='Toyz/Blue Dog Brush.toy');
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,global66a094:null,global66a810:{field4c:null,field50:0},getShlGlobals:()=>({flag2d:1,field2f8:100,field2fc:100}),getNativeCircusPumpStackBytes:(_a,n)=>new Uint8Array(n),getNativeCircusWagonStackBytes:(_a,n)=>new Uint8Array(n),getNativeConfettiStackBytes:(_a,n)=>new Uint8Array(n),getRawMemoryErrorState:()=>({}),reportRawMemoryDiagnostic(){}};
 const target=createNativeFamilyRoomToyConstruction(world).construct(world.allocateNativePetConstruction(0x3c74),brush);
 Object.assign(target.execution,{field140:10,field144:10,field148:12,field14c:12});
 return{heap,world,target,invoke:createNativeToyUpdateVirtuals(world),area:{field0:NATIVE_AREA_TABLES.root}};
}
test('actual Circus prop/art/Pump use inherited parent exclusion and half-open drop geometry through the shared toy route',()=>{
 for(const kind of['prop','art','pump']){const f=fixture(),api=kind==='pump'?createNativeCircusPump(f.world):createNativeCircusProps(f.world),actor=kind==='pump'?api.construct(f.world.allocateNativePetConstruction(0x3c84),module):api.construct(kind,f.world.allocateNativePetConstruction(kind==='art'?0x3c7c:0x3c6c),module),s=actor.execution,t=s.field0;
  Object.assign(s,{field3b64:f.area,field140:10,field144:10,field148:20,field14c:20});
  assert.equal(f.invoke(actor,t,0x1bc,f.target),0);
  assert.equal(f.invoke(actor,t,0x1a4,f.target),1);
  f.target.execution.field140=20;f.target.execution.field148=22;
  assert.equal(f.invoke(actor,t,0x1a4,f.target),0);
  assert.throws(()=>f.invoke(actor,{...t},0x1bc,f.target),/invokeUnknownNativeAlpoDropTargetVirtual/);
  s.field3b64=null;api.deleteActor(actor);createNativeFamilyRoomToyDestruction(f.world).deleteActor(f.target,1);
  assert.equal(f.heap.diagnostics().heapAllocations,0,JSON.stringify(f.heap.diagnostics()));assert.equal(f.heap.stackDiagnostics().frames,0);
 }
});
test('actual Wagon retains its shelf-admission response2 rather than the inherited Area geometry response1',()=>{
 const f=fixture(),api=createNativeCircusWagonShelves(f.world),actor=api.construct(f.world.allocateNativePetConstruction(0x3cac),module),s=actor.execution;
 Object.assign(s,{field3b64:f.area,field140:0,field144:0,field148:50,field14c:50,field3c60:0,field3c64:0,field3c68:50,field3c6c:50,field353c:2});
 assert.equal(f.invoke(actor,s.field0,0x1bc,f.target),0);
 assert.equal(f.invoke(actor,s.field0,0x1a4,f.target),2);
 s.field353c=1;assert.equal(f.invoke(actor,s.field0,0x1a4,f.target),1);
 s.field3b64=null;api.deleteActor(actor);createNativeFamilyRoomToyDestruction(f.world).deleteActor(f.target,1);
 assert.equal(f.heap.diagnostics().heapAllocations,0,JSON.stringify(f.heap.diagnostics()));assert.equal(f.heap.stackDiagnostics().frames,0);
});
