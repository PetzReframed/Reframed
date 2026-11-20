import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeAdoptionDoor,NATIVE_DOOR_TABLES} from '../../web/petz/native-adoption-door.js';
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices};
 const raw=world.allocateNativePetConstruction(0x3ca4),api=createNativeAdoptionDoor(world);
 return {heap,world,raw,api};
}
test('full inherited constructor retains derived virtual head and dirty scalar padding',()=>{
 const f=fixture(),actor=f.api.construct(f.raw,1),s=actor.execution;
 assert.equal(s.field0,NATIVE_DOOR_TABLES.root);assert.equal(s.field3430.field0,NATIVE_DOOR_TABLES.update);assert.equal(s.field364c.field0,NATIVE_DOOR_TABLES.secondary);
 assert.equal(s.field3c98.field4,s.field3c98);assert.equal(s.field3c98.field8,s.field3c98);assert.equal(s.field3c98.field0,NATIVE_DOOR_TABLES.head);
 assert.equal(s.field3c60,0);assert.equal(s.field3c68,0);assert.equal(s.field3c90,0);assert.equal(s.flag3c64,0xa5);assert.equal(s.flag3c67,0xa5);assert.equal(s.flag3c94,1);assert.equal(s.flag3c95,0xa5);assert.equal(s.flag3bcc,1);
});
function strip(f){
 const row=(name,start,x,y,w,h,count=1)=>{const raw=f.world.allocateNativePetConstruction(count*24),d=new DataView(raw.buffer);for(let i=0;i<count;i++){d.setInt16(i*24,x,true);d.setInt16(i*24+2,y,true);d.setUint16(i*24+8,h,true);d.setUint16(i*24+10,w,true);}return {field10:new TextEncoder().encode(name+'\0'),field14:start,field1c:count,field18:raw};};
 return {fieldc:1,field112:0,field114:{field90:1,field98:1},field148:{field88:2,field84:[row('DoorA',0,10,20,30,40),row('LockA',1,15,25,5,6,3)]}};
}
test('actual geometry translates frame rectangles and frees empty query vector',()=>{
 const f=fixture(),actor=f.api.construct(f.raw),s=actor.execution;s.field3c24=strip(f);s.field140=100;s.field144=200;s.field148=130;s.field14c=240;
 const before=f.heap.diagnostics().heapAllocations;f.api.updateGeometry(actor,0);
 assert.equal(s.flag3bcc,0);assert.deepEqual([s.field3c68,s.field3c6c,s.field3c70,s.field3c74],[100,200,130,240]);assert.deepEqual([s.field3c78,s.field3c7c,s.field3c80,s.field3c84],[105,205,110,211]);assert.equal(f.heap.diagnostics().heapAllocations,before);
});
test('init publishes frames and fixed sound path with source call order and untouched scratch padding',()=>{
 const f=fixture(),actor=f.api.construct(f.raw),s=actor.execution,events=[],bitmap=strip(f);
 f.world.getNativeDoorInitializationScratch=()=>new Uint8Array(0x544).fill(0x99);f.world.mapNativeLoadInfoId=id=>id;
 f.world.constructNativePetz5Filmstrip=()=>{events.push('construct');return bitmap;};
 f.world.loadNativePetz5Filmstrip=(raw,path)=>{assert.equal(s.field3c24,bitmap);assert.equal(new TextDecoder().decode(path).split('\0')[0],'\\Art\\Sprites\\Adpt\\AdptDoor.spr');events.push('load');};
 f.world.invokeNativeDoorVirtual=(a,table,slot,...args)=>{if(slot===0x1f4){assert.equal(args[0].field0,12);assert.equal(args[1],2);assert.equal(args[0].backing[0x306],0x99);events.push('identity');}else if(slot===0x2c){assert.deepEqual(args[0],{field0:10,field4:20,field8:40,fieldc:60});events.push('rect');}else{assert.equal(slot,0x1ac);assert.equal(args[0],0);events.push('geometry');}};
 f.world.loadNativeDoorSounds=(a,path)=>{assert.equal(path,'\\Art\\Sprites\\Door\\Sounds_Door.txt');events.push('sounds');};f.world.registerNativeDoor=()=>events.push('register');f.world.initializeNativeDoorHost=()=>events.push('host');
 f.api.initialize(actor,12,'Adpt');assert.equal(f.heap.stackDiagnostics().frames,0);assert.deepEqual(events,['identity','construct','load','rect','sounds','register','host','geometry']);assert.equal(bitmap.field112,0);assert.equal(bitmap.field114.field90,0);assert.deepEqual([s.field3c88,s.field3c8c,s.field3c90],[1,1,3]);
});

test('nonempty child movement fails explicitly after real geometry and retains temporary allocation on host failure',()=>{
 const f=fixture(),actor=f.api.construct(f.raw),s=actor.execution;s.field3c24=strip(f);s.field140=100;s.field144=200;s.field3ba4=1;
 const before=f.heap.diagnostics().heapAllocations;
 assert.throws(()=>f.api.updateGeometry(actor,0),/getNativeDoorChildrenStackBytes/);
 assert.equal(s.flag3bcc,0);assert.equal(s.field3c68,100);assert.equal(f.heap.diagnostics().heapAllocations,before+1);
 s.flag3bcc=1;f.world.moveNativeDoorChildren4e7b4c=()=>{throw Object.assign(new Error('native'),{nativeCode:9});};
 assert.throws(()=>f.api.updateGeometry(actor,0),e=>e.nativeCode===9);assert.equal(f.heap.diagnostics().heapAllocations,before+1);
});

test('Door native unwind retires only scratch registered by this initializer',()=>{for(const callerOwns of[false,true]){const f=fixture(),actor=f.api.construct(f.raw),bytes=new Uint8Array(0x544),error=Object.assign(Error('identity'),{nativeCode:8});if(callerOwns)f.heap.registerStackStorage(bytes);f.world.getNativeDoorInitializationScratch=()=>bytes;f.world.mapNativeLoadInfoId=()=>{throw error;};assert.throws(()=>f.api.initialize(actor,3,'Case'),e=>e===error);assert.equal(f.heap.stackDiagnostics().frames,Number(callerOwns));if(callerOwns)f.heap.releaseStackStorage(bytes);}});
