import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {createNativeGoalTargetClassQueries,getNativeGoalTargetClassTable,supportsNativeGoalTargetClassQuery} from '../../web/petz/native-goal-target-class-queries.js';
const sinkModule=()=>({container:'Area/Kitchen.env',sha256:'809e31bd1088d43b273eb05dd6be84c4f171544735530b17c5867d728ba0b6e2'}),basketModule=()=>({container:'Toyz/Wicker Basket.toy',sha256:'75107ff500c637bf03c7632e656cdd8af6ec2d633fed4e17f90b676028e74b9b'});
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),raw=heap.hostServices.allocateNativePetConstruction(0x3ca0),actor=createNativeActorStorage(heap,raw,'alpo'),world={},api=createNativeGoalTargetClassQueries(world);return{heap,raw,actor,world,api};}
test('Sink1e4 reads exactly the live unsigned byte, through captured owner identity',()=>{const f=fixture(),table=getNativeGoalTargetClassTable(sinkModule(),'sink');f.actor.execution.field0={address:123};for(const value of[0,1,128,255]){f.raw[0x3c61]=91;f.raw[0x3c62]=value;f.raw[0x3c63]=92;assert.equal(f.api.invoke(f.actor,table,0x1e4),value);}assert.equal(f.api.invoke(f.actor,table,0x240),0);});
test('original EXE Basket and Case implement distinct240, bothfalse1e4',()=>{const f=fixture();for(const address of[0x5abcd0,0x5ba5c8]){assert.equal(f.api.invoke(f.actor,{address},0x240),address===0x5abcd0?1:0);assert.equal(f.api.invoke(f.actor,{address},0x1e4),0);}});
test('Wicker Basket module table inherits the source true/false implementations',()=>{const f=fixture(),module=basketModule(),table=getNativeGoalTargetClassTable(module,'basket');assert.equal(getNativeGoalTargetClassTable(module,'basket'),table);assert.equal(table.module,module);assert.equal(table.rva,0x24ac);assert.equal(f.api.invoke(f.actor,table,0x240),1);assert.equal(f.api.invoke(f.actor,table,0x1e4),0);});
test('copied owner/RVA records, arbitrary Pet roots and changed modules do not gain dispatch',()=>{const f=fixture(),module=sinkModule(),table=getNativeGoalTargetClassTable(module,'sink');assert.equal(supportsNativeGoalTargetClassQuery({...table},0x1e4),false);assert.equal(supportsNativeGoalTargetClassQuery({address:0x5b88c0},0x240),false);assert.throws(()=>getNativeGoalTargetClassTable({...module,sha256:'wrong'},'sink'),/verified/);f.world.invokeUnknownNativeGoalTargetClassQuery=(a,t,s,...args)=>{assert.equal(a,f.actor);assert.deepEqual(t,{...table});assert.equal(s,0x1e4);assert.deepEqual(args,[7]);return 63;};assert.equal(f.api.invoke(f.actor,{...table},0x1e4,7),63);});
test('unallocated Sink receivers and asynchronous foreign callbacks stay explicit',()=>{const f=fixture();assert.throws(()=>f.api.invoke({execution:{}},getNativeGoalTargetClassTable(sinkModule(),'sink'),0x1e4),/allocated/);f.world.invokeUnknownNativeGoalTargetClassQuery=()=>Promise.resolve(1);assert.throws(()=>f.api.invoke(f.actor,{},0x240),/synchronous/);});
test('live Kitchen prop tables answer +1e4: the sink its 3c62 byte, the window its open byte 3c60',async()=>{
 // Scene soak: a cat on the Kitchen counter (On-ledge state) asked the live sink's +1e4.
 const {registerNativeKitchenPropTables}=await import('../../web/petz/native-kitchen-prop-tables.js');
 const module={container:'Area/Kitchen.env'},t=rva=>Object.freeze({module,rva}),row={window:{root:t(0x56b0),host:t(0x567c)},sink:{root:t(0x5a2c),host:t(0x59f8)},film:t(0x59cc)};registerNativeKitchenPropTables(row);
 const f=fixture();f.raw[0x3c60]=7;f.raw[0x3c62]=200;
 assert.equal(supportsNativeGoalTargetClassQuery(row.sink.root,0x1e4),true);
 assert.equal(f.api.invoke(f.actor,row.sink.root,0x1e4),200);assert.equal(f.api.invoke(f.actor,row.window.root,0x1e4),7);
 for(const table of[row.sink.root,row.window.root])assert.equal(f.api.invoke(f.actor,table,0x240),0);
 assert.throws(()=>f.api.invoke(f.actor,row.sink.host,0x1e4),/invokeUnknownNativeGoalTargetClassQuery/);
});
test('Kitchen cabinets (EXE Sprite_Cabn 5ba224 and the module root 61c0) answer false for +1e4 and +240',async()=>{
 const {NATIVE_KITCHEN_CABINET_TABLES,nativeKitchenCabinetTables}=await import('../../web/petz/native-kitchen-cabinet.js');
 const f=fixture();f.raw[0x3c60]=1;f.raw[0x3c62]=1;
 for(const table of[NATIVE_KITCHEN_CABINET_TABLES.root,nativeKitchenCabinetTables({container:'Area/Kitchen.env',sha256:'809e31bd1088d43b273eb05dd6be84c4f171544735530b17c5867d728ba0b6e2'}).root]){assert.equal(supportsNativeGoalTargetClassQuery(table,0x1e4),true);assert.equal(f.api.invoke(f.actor,table,0x1e4),0);assert.equal(f.api.invoke(f.actor,table,0x240),0);}
});
test('a MouseSprite (EXE 5b7124) answers both class slots with 4b2670 false',()=>{const f=fixture(),table={address:0x5b7124};for(const slot of[0x240,0x1e4]){assert.equal(supportsNativeGoalTargetClassQuery(table,slot),true);assert.equal(f.api.invoke(f.actor,table,slot),0);}});
