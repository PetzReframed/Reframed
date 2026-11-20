import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativePetTerritory} from '../../web/petz/native-pet-territory.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';

function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices},actor=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x4be4),'pet');actor.execution.field0={address:0x5b88c0};
 const raw=heap.registerStaticStorage(new Uint8Array(48)),data=new DataView(raw.buffer),api=createNativePetTerritory(world);api.bind(raw);heap.bytes(actor,0x3694,2).set([42,0]);
 world.getShlGlobals=()=>({field368:123});world.invokeNativePetTerritoryVirtual=(a,t,s,point,target)=>{assert.equal(s,0x318);assert.equal(target,actor);point.field0=0;point.field4=0;return{field0:1000,field4:1000};};
 const row=(i,id,x,y,strength,timestamp=0)=>{const o=i*24;data.setUint16(o,id,true);data.setInt32(o+4,x,true);data.setInt32(o+8,y,true);data.setInt32(o+12,strength,true);data.setInt32(o+20,timestamp,true);};
 return{heap,world,actor,raw,data,api,row};
}

test('clear retires only both WORD identifiers and preserves padding, coordinates, flags and timestamps',()=>{const f=fixture();f.raw.fill(0xa5);const expected=f.raw.slice();expected[0]=expected[1]=expected[24]=expected[25]=0;f.api.clear();assert.deepEqual(f.raw,expected);});
test('lookup excludes zero and own WORD identifiers and leaves absent output untouched',()=>{const f=fixture(),output={field0:77,field4:88};f.row(0,42,10,20,999);assert.equal(f.api.find(f.actor,output),0);assert.deepEqual(output,{field0:77,field4:88});assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});});
test('lookup uses the written point, distance-normalized strength and stable first-row ties',()=>{
 const f=fixture(),output={};f.row(0,3,30,40,100);f.row(1,4,0,10,21);assert.equal(f.api.find(f.actor,output),1);assert.deepEqual(output,{field0:0,field4:10});
 f.row(1,4,0,10,20);assert.equal(f.api.find(f.actor,output),1);assert.deepEqual(output,{field0:30,field4:40});
});
test('lookup rounds distance before dividing by ten and clamps negative strengths',()=>{
 const f=fixture(),output={};f.row(0,3,19,5,20);f.row(1,4,0,1,15);f.api.find(f.actor,output);assert.deepEqual(output,{field0:0,field4:1});
 f.row(0,3,0,2,-100);f.row(1,4,0,3,0);f.api.find(f.actor,output);assert.deepEqual(output,{field0:0,field4:2});
});
test('wrapped negative squared distance follows original unordered x87 result and minimum divisor',()=>{const f=fixture(),output={};f.row(0,3,46341,0,30);f.row(1,4,0,1,29);f.api.find(f.actor,output);assert.deepEqual(output,{field0:46341,field4:0});});
test('lookup reloads selected Y after publishing X to an aliased output',()=>{const f=fixture();f.row(0,3,12,20,100);let x,y;const output={set field0(value){x=value;f.data.setInt32(8,55,true);},set field4(value){y=value;}};f.api.find(f.actor,output);assert.deepEqual([x,y],[12,55]);});
test('mark publishes the first vacant row before reading the shell timestamp, preserving untouched bytes',()=>{
 const f=fixture();f.raw.fill(0xa5);f.data.setUint16(0,0,true);f.heap.bytes(f.actor,0x3694,2).set([0xfe,0xff]);const expected=f.raw.slice(),d=new DataView(expected.buffer);
 d.setUint16(0,65534,true);d.setInt32(4,-9,true);d.setInt32(8,72,true);d.setInt32(12,100,true);d.setUint8(16,1);
 f.world.getShlGlobals=()=>{assert.deepEqual(f.raw,expected);return{field368:-20};};f.api.mark(f.actor,-9,72,100);d.setInt32(20,-20,true);assert.deepEqual(f.raw,expected);
});
test('full table replacement preserves original timestamp-to-signed-identifier comparison',()=>{
 for(const [timestamp,nextId,chosen]of[[10,20,0],[21,20,1],[0,20,1],[1,65535,1],[-20,65535,0]]){const f=fixture();f.row(0,3,7,8,90,timestamp);f.row(1,nextId,11,12,80,-1000);f.api.mark(f.actor,99,100,200);assert.equal(f.data.getUint16(chosen*24,true),42);assert.equal(f.data.getInt32(chosen*24+4,true),99);assert.equal(f.data.getInt32(chosen*24+20,true),123);}
});
test('native failure leaves published territory fields and prior timestamp intact',()=>{const f=fixture();f.row(0,0,1,2,3,99);f.world.getShlGlobals=()=>{throw{nativeCode:4};};assert.throws(()=>f.api.mark(f.actor,10,20,30),e=>e.nativeCode===4);assert.equal(f.data.getUint16(0,true),42);assert.equal(f.data.getInt32(4,true),10);assert.equal(f.data.getInt32(20,true),99);});
test('native lookup exception retires its automatic point and rejects unknown captured vtables',()=>{const f=fixture();f.world.invokeNativePetTerritoryVirtual=()=>{throw{nativeCode:7};};assert.throws(()=>f.api.find(f.actor,{}),e=>e.nativeCode===7);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});delete f.world.invokeNativePetTerritoryVirtual;assert.throws(()=>f.api.invoke(f.actor,{address:7},0x3e8,{}),/invokeUnknownNativePetTerritoryVirtual/);});
