import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeCircusWagonShelves} from '../../web/petz/native-circus-wagon-shelves.js';
import {createNativeGoalTargetClassQueries,supportsNativeGoalTargetClassQuery} from '../../web/petz/native-goal-target-class-queries.js';
const module={container:'Area/Circus.env',sha256:'3e38b03c3bc5c99e71a8027bbc93da3d1759b0eeafd5387427b52cfdcd632768'};
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices,getNativeCircusWagonStackBytes:(_a,n)=>new Uint8Array(n),global66a094:null,global66a810:{field4c:null,field50:0},getShlGlobals:()=>({flag2d:1})};const actor=createNativeCircusWagonShelves(world).construct(world.allocateNativePetConstruction(0x3cac),module);return {heap,world,actor,query:createNativeGoalTargetClassQueries(world)};}
test('actual constructed Circus Wagon supplies original false +1e4 to State48 class query',()=>{
 const f=fixture(),table=f.actor.execution.field0,before=[...f.heap.bytes(f.actor)],heapBefore=f.heap.diagnostics(),stackBefore=f.heap.stackDiagnostics();
 assert.equal(table.rva,0x6650);
 assert.equal(f.query.invoke(f.actor,table,0x1e4),0);
 assert.equal(supportsNativeGoalTargetClassQuery(table,0x1e4),true);
 assert.deepEqual([...f.heap.bytes(f.actor)],before);assert.deepEqual(f.heap.diagnostics(),heapBefore);assert.deepEqual(f.heap.stackDiagnostics(),stackBefore);
});
test('copied Circus root and unrelated slots still require explicit unknown dispatch',()=>{
 const f=fixture(),table=f.actor.execution.field0;
 assert.throws(()=>f.query.invoke(f.actor,f.actor.execution.field3430.field0,0x1e4),/invokeUnknownNativeGoalTargetClassQuery/);
 assert.throws(()=>f.query.invoke(f.actor,{...table},0x1e4),/invokeUnknownNativeGoalTargetClassQuery/);
 assert.throws(()=>f.query.invoke(f.actor,table,0x240),/invokeUnknownNativeGoalTargetClassQuery/);
});

test('captured canonical root remains authoritative after live receiver table changes',()=>{
 const f=fixture(),table=f.actor.execution.field0;f.actor.execution.field0={...table};
 assert.equal(f.query.invoke(f.actor,table,0x1e4),0);
 assert.throws(()=>f.query.invoke(f.actor,f.actor.execution.field0,0x1e4),/invokeUnknownNativeGoalTargetClassQuery/);
});
