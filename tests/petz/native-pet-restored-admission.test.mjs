import test from 'node:test';import assert from 'node:assert/strict';
import {createNativePetRestoredAdmission} from '../../web/petz/native-pet-restored-admission.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {createNativeShellStorage} from '../../web/petz/native-shell-construction.js';
import {NATIVE_AREA_TABLES} from '../../web/petz/native-area-construction.js';
import {NATIVE_DOWNLOAD_AREA_TABLES} from '../../web/petz/native-download-area-construction.js';
import {nativeFamilyRoomTables,NATIVE_FAMILY_ROOM_MODULE_SHA256} from '../../web/petz/native-family-room-construction.js';
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices},alloc=world.allocateNativePetConstruction,actor=createNativeActorStorage(heap,alloc(0x4be4),'pet'),shell=createNativeShellStorage(alloc(0x764));actor.execution.field0={address:0x5b88c0};const put=(p,o,n)=>{const b=heap.bytes(p,o,4);new DataView(b.buffer,b.byteOffset,4).setInt32(0,n,true);};for(const[o,n]of[[0x2ac,10],[0x2b0,20],[0x2b4,650],[0x2b8,500]])put(shell,o,n);world.getShell=()=>shell;world.global66a820={field0:NATIVE_AREA_TABLES.root};const values=[],events=[];world.nextRandom=()=>{events.push('random');return values.shift()??0;};return{heap,world,alloc,actor,shell,put,values,events,api:createNativePetRestoredAdmission(world)};}
test('restore copies returned haul point before native offscreen coordinate publication and delay20',()=>{const f=fixture();f.values.push(8);const table=f.actor.execution.field0;f.world.invokeNativePetRestoredAdmissionVirtual=(a,t,s,...args)=>{f.events.push(s);if(s===0x948)return{field0:123,field4:234};if(s===0x38){assert.equal(t,table);assert.deepEqual(args.slice(1),[-490,2]);assert.equal(args[0].field0,10);assert.equal(args[0].field4,20);assert.equal(a.execution.field4904,123);assert.equal(a.execution.field4908,234);}};f.api.invoke(f.actor,table,0x91c);assert.deepEqual(f.events,[0x918,0x948,'random',0x38]);assert.equal(f.actor.execution.field4928,20);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('haul captures RNG after second shell getter and retains it across next two getters',()=>{const f=fixture(),first=f.world.nextRandom;let n=0;f.world.getShell=()=>{if(++n===3)f.world.nextRandom=()=>{throw Error('replacement');};return f.shell;};f.values.push(8,12);const out={};f.api.haul(out);assert.deepEqual(out,{field0:62,field4:73});assert.equal(n,4);assert.equal(f.events.length,2);});
test('DownloadArea floor clamps shell x then uses actual SRF top-row array and captured map',()=>{const f=fixture(),map=f.alloc(32),rows=f.alloc(260);f.put(map,0x14,10);f.heap.writePointer(map,0x18,rows);for(let i=0;i<65;i++)f.put(rows,i*4,100+i);const area={field0:NATIVE_DOWNLOAD_AREA_TABLES.root,fieldc28:map};for(const[x,expected]of[[-1,101],[10,101],[33,103],[650,164],[1000,164]])assert.equal(f.api.floor(area,area.field0,{field0:x,field4:999}),expected);});
test('restore retains current Area across later shell callback then captures its updated vtable',()=>{const f=fixture(),area={field0:{address:1}},replacement={field0:{address:2}},newTable={address:3};let calls=0;f.world.global66a820=area;f.world.getShell=()=>{if(++calls===3){f.world.global66a820=replacement;area.field0=newTable;}return f.shell;};f.world.invokeNativePetRestoredAdmissionVirtual=(a,t,s,...args)=>{if(s===0x948)return{field0:0,field4:0};};f.world.invokeNativeRestoredAreaVirtual=(receiver,t,slot,point)=>{assert.equal(receiver,area);assert.equal(t,newTable);assert.equal(slot,0xbc);assert.equal(point.field0,10);return 500;};f.api.restore(f.actor);assert.equal(f.events.length,0);});
test('early flag invokes3a4 only and native IDIV failure preserves delay',()=>{const f=fixture();f.actor.execution.flag3e0c=1;f.world.invokeNativePetRestoredAdmissionVirtual=(a,t,s)=>{assert.equal(s,0x3a4);f.events.push(s);};f.api.restore(f.actor);assert.deepEqual(f.events,[0x3a4]);f.actor.execution.flag3e0c=0;f.put(f.shell,0x2b4,110);f.world.invokeNativePetRestoredAdmissionVirtual=(a,t,s,...args)=>{if(s===0x948)return f.api.haul(args[0]);};f.actor.execution.field4928=77;assert.throws(()=>f.api.restore(f.actor),e=>e.nativeCode===0xc0000094);assert.equal(f.actor.execution.field4928,77);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('native random range handles signed equal/reversed bounds without consuming samples',()=>{const f=fixture();for(const[a,b]of[[4,4],[9,3],[-2147483648,2147483647]])assert.equal(f.api.range(a,b),a);assert.deepEqual(f.events,[]);});

test('canonical Family Room uses the original SurfaceMap floor for restored pet placement',()=>{
 const f=fixture(),map=f.alloc(32),rows=f.alloc(260),table=nativeFamilyRoomTables({container:'Area/Family Room.env',sha256:NATIVE_FAMILY_ROOM_MODULE_SHA256}).root;f.put(map,0x14,10);f.heap.writePointer(map,0x18,rows);f.put(rows,4,301);const area={field0:table,fieldc28:map};assert.equal(f.api.floor(area,table,{field0:10,field4:20}),301);assert.throws(()=>f.api.floor(area,{...table},{field0:10,field4:20}),/invokeUnknownNativeRestoredAreaVirtual/);
});

test('pet placement can select either wing and samples the current room edge horizon',()=>{
 const f=fixture(),table=nativeFamilyRoomTables({container:'Area/Family Room.env',sha256:NATIVE_FAMILY_ROOM_MODULE_SHA256}).root;
 const map=f.alloc(32),rows=f.alloc(128*4),area={field0:table,fieldc28:map};
 f.put(map,0x14,8);f.heap.writePointer(map,0x18,rows);f.put(rows,0,320);f.put(rows,127*4,368);
 f.put(f.shell,0x2ac,-171);f.put(f.shell,0x2b4,1195);
 for(const [sample,expectedX,horizon] of [[0,-121,320],[1265,1144,368]]){
  f.values.push(sample*4,0);
  const point=f.api.haul({});
  assert.equal(point.field0,expectedX);
  assert.equal(f.api.floor(area,table,point),horizon);
 }
});

test('floor reads follow changed shell limits and signed horizon values on every sample',()=>{
 const {heap,api,shell,alloc,put}=fixture(),map=alloc(32),rows=alloc(260);
 put(map,0x14,10);heap.writePointer(map,0x18,rows);
 const area={field0:NATIVE_DOWNLOAD_AREA_TABLES.root,fieldc28:map};
 const sample=()=>api.floor(area,area.field0,{field0:42,field4:0});
 put(rows,16,130);assert.equal(sample(),130);
 put(rows,16,-20);assert.equal(sample(),-20);
 put(shell,0x2ac,50);put(rows,20,222);assert.equal(sample(),222);
 const read=heap.bytes,requests=[];
 heap.bytes=(value,...args)=>{if(value===shell)requests.push(args);return read(value,...args);};
 try{assert.equal(sample(),222);}finally{heap.bytes=read;}
 assert.deepEqual(requests,[[0x2ac,4],[0x2ac,4],[0x2b4,4],[0x2b4,4]]);
});
