import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeAreaSurfaceMap} from '../../web/petz/native-area-surface-map.js';
import {createNativePetRestoredAdmission} from '../../web/petz/native-pet-restored-admission.js';
import {nativeWildWestAreaTables,NATIVE_WILD_WEST_MODULE_SHA256} from '../../web/petz/native-wild-west-area-construction.js';
import * as initialization from '../../web/petz/native-wild-west-area-initialization.js';

test('original Wild West pump horizon correction preserves every other authored byte and query boundary',{skip:!process.env.PETZ_GAME_DIR},()=>{
 const result=spawnSync('.venv/Scripts/python.exe',['-c',"import os,json,base64,hashlib;from pathlib import Path;from server.petz.assets import PeFile;p=Path(os.environ['PETZ_GAME_DIR'])/'Resource/Area/Wild West.env';before=hashlib.sha256(p.read_bytes()).hexdigest();data=PeFile(p).get('SRF','WILDWEST');print(json.dumps({'before':before,'after':hashlib.sha256(p.read_bytes()).hexdigest(),'data':base64.b64encode(data).decode()}))"],{encoding:'utf8'});
 assert.equal(result.status,0,result.stderr);const source=JSON.parse(result.stdout);assert.equal(source.before,NATIVE_WILD_WEST_MODULE_SHA256);assert.equal(source.after,source.before);
 const bytes=new Uint8Array(Buffer.from(source.data,'base64')),input=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),divisor=input.getInt32(0,true),rows=input.getInt32(4,true),columns=input.getInt32(8,true);
 assert.deepEqual([divisor,rows,columns,bytes.length],[8,96,128,13324]);
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,getShlGlobals:()=>({field2ac:{field0:0,field4:0,field8:1024,fieldc:768}})},owners=[];
 world.getShell=()=>({field2ac:0,field2b4:1024});
 const allocate=n=>{const value=world.allocateNativePetConstruction(n);owners.push(value);return value;};
 const raw=allocate(32),views=createNativeHeapRecordViews(heap,raw);for(const offset of[0,8,24,28])views.pointers.add(offset);const map=views.record(0,32);
 map.field14=divisor;map.fieldc=rows;map.field10=columns;map.field4=-1;
 let offset=12;for(const [field,size] of [['field8',rows*columns],['field18',columns*4],['field1c',columns*4]]){map[field]=allocate(size);heap.bytes(map[field]).set(bytes.subarray(offset,offset+size));offset+=size;}
 const original=new Uint8Array(heap.bytes(map.field18)),pixels=new Uint8Array(heap.bytes(map.field8)),secondary=new Uint8Array(heap.bytes(map.field1c)),horizon=new DataView(heap.bytes(map.field18).buffer,heap.bytes(map.field18).byteOffset,columns*4),api=createNativeAreaSurfaceMap(world);
 assert.equal(horizon.getInt32(11*4,true),344);assert.equal(horizon.getInt32(12*4,true),656);assert.equal(horizon.getInt32(22*4,true),688);assert.equal(horizon.getInt32(39*4,true),624);assert.equal(horizon.getInt32(40*4,true),344);
 const oldAverage=api.averageHorizon(map);assert.equal(map.field4,oldAverage);
 assert.equal(typeof initialization.correctNativeWildWestPumpHorizon,'function');initialization.correctNativeWildWestPumpHorizon(map);
 assert.equal(map.field4,-1);
 for(let column=0;column<columns;column++)assert.equal(horizon.getInt32(column*4,true),column>=12&&column<40?344:new DataView(original.buffer).getInt32(column*4,true),'column '+column);
 assert.deepEqual(heap.bytes(map.field8),pixels);assert.deepEqual(heap.bytes(map.field1c),secondary);
 const expectedAverage=Math.trunc(Array.from({length:columns},(_,i)=>horizon.getInt32(i*4,true)).reduce((a,b)=>a+b,0)/columns);assert.equal(api.averageHorizon(map),expectedAverage);assert.ok(expectedAverage<oldAverage);
 const module={container:'Area/Wild West.env',sha256:source.before},area={field0:nativeWildWestAreaTables(module).root,fieldc28:map},floor=createNativePetRestoredAdmission(world);
 for(const x of[95,96,175,176,319,320])assert.equal(floor.floor(area,area.field0,{field0:x,field4:450}),344);
 assert.equal(api.lowestHorizon(map,95,320),344);assert.equal(api.lowestHorizon(map,0,1023),376);
 initialization.correctNativeWildWestPumpHorizon(map);assert.equal(api.averageHorizon(map),expectedAverage);
 for(const owner of owners.reverse())world.freeNativePetConstruction(owner);assert.equal(heap.diagnostics().heapAllocations,0);
});
