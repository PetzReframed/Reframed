import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../web/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../web/native-actor-storage.js';
import {createNativeAdoptionStarterToyConstruction} from '../web/native-adoption-starter-toy-construction.js';
import {createNativeAdoptionStarterToyInitialization} from '../web/native-adoption-starter-toy-initialization.js';
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices,nextUnixTime:()=>123,nextRandom:()=>0,getNativeNullSprite:()=>null};const module={container:'Toyz/Bone.toy',sha256:'559076922e909179faf98434b84f7654dc2540aff2dbbb007fe006ba614d4c53'},actor=createNativeAdoptionStarterToyConstruction(world).construct(world.allocateNativePetConstruction(0x3cb4),'bone',module);return{heap,world,actor,module,api:createNativeAdoptionStarterToyInitialization(world)};}
test('DoInitDownload reloads original WORD after aliased copy and copied ID overwrite',()=>{
 const f=fixture(),s=f.actor.execution,info=f.heap.bytes(f.actor,0x3694,0x430);info.fill(0);info[0]=42;
 f.api.download(f.actor,info,null);assert.equal(s.field3694,-1);assert.equal(s.field3692,-1);
});
test('InitToy orders actual argument forwarding, resource callbacks, registration and live table reloads',()=>{
 const f=fixture(),events=[],table={};f.world.invokeNativeStarterToyVirtual=(a,t,slot,...args)=>{events.push(slot);if(slot===0x1f4){assert.equal(args[1],6);a.execution.field0=table;}else assert.equal(t,table);};
 f.world.registerNativeStarterToy=()=>events.push('register');f.api.initialize(f.actor,1,0);
 assert.deepEqual(events,[0x1f4,0x2e0,0x2e4,'register',0x2e8,0x1ac]);assert.equal(f.actor.execution.field3b6c,0);assert.equal(f.actor.execution.flag3b78,1);
});
test('Edible assets publish Filmstrip before loading, then sounds and banner using same native path scratch',()=>{
 const f=fixture(),events=[];f.world.global663324=[{}];
 f.world.getNativeStarterToyAssetsScratch=()=>f.heap.registerStackStorage(new Uint8Array(0x204).fill(0xcc));
 f.world.loadNativeStarterToyString=(_m,_i,out)=>{out.set([66,111,110,101,0]);return 4;};
 f.world.constructNativePetz5Filmstrip=raw=>createNativeHeapRecordViews(f.heap,raw).record(0,0x150,{words:[0x112]});
 const text=bytes=>String.fromCharCode(...bytes.subarray(0,bytes.indexOf(0)));
 f.world.loadNativePetz5Filmstrip=(strip,path)=>{assert.equal(f.actor.execution.field3c60,strip);events.push(text(path));};
 f.world.loadNativeStarterToySounds=(_a,path)=>events.push(text(path));f.world.loadNativeStarterToyBanner=(_a,_m,_t,path)=>events.push(text(path));
 f.api.assets(f.actor);assert.deepEqual(events,['\\Art\\Sprites\\Toyz\\Bone\\Bone_Away.spr','\\Art\\Sprites\\Toyz\\Bone\\Sounds_Bone.txt','\\Art\\Sprites\\Toyz\\Bone\\BEvent_Bone.txt']);assert.equal(f.actor.execution.field3c60.field112,0);
});
test('module properties register first and capture each property receiver table before random callbacks',()=>{
 const f=fixture(),table=f.actor.execution.field0,changed={},calls=[];let count=0;
 f.world.getNativeStarterToyModuleStatic=(m,rva,n)=>{assert.equal(m,f.module);assert.equal(rva,0x3064);assert.equal(n,5);return {};};
 f.world.invokeNativeStarterToyVirtual=(_a,t,slot,...args)=>calls.push([t,slot,...args]);
 f.world.nextRandom=()=>{count++;f.actor.execution.field0=changed;return 40;};
 f.api.properties(f.actor,table,1,0);assert.equal(calls[0][1],0x318);assert.equal(count,7);assert.equal(calls[4][0],table);assert.equal(calls[5][0],changed);
 assert.deepEqual(calls.slice(1).map(row=>row.slice(2)),[[2,4],[6,0],[7,11],[8,50],[9,65],[10,40],[11,80],[12,25],[19,100],[20,85],[26,55]]);
});
test('Bone rotation getters consume only the native RNG draws and immediate rotation writes real Fudgers',()=>{
 const f=fixture(),table=f.actor.execution.field0,draws=[64,0,64,4,0];let count=0;
 f.world.nextRandom=()=>draws[count++];
 assert.equal(f.api.invoke(f.actor,table,0x330,1),8);
 assert.equal(f.api.invoke(f.actor,table,0x32c,1),0);assert.equal(count,1);
 assert.equal(f.api.invoke(f.actor,table,0x32c,0),-120);
 assert.equal(f.api.invoke(f.actor,table,0x328,0),-8);assert.equal(count,5);
 f.api.invoke(f.actor,table,0x110,12,129,-128,1);
 const raw=f.heap.bytes(f.actor),view=new DataView(raw.buffer,raw.byteOffset,raw.length);
 assert.equal(view.getInt32(0x360,true),12);assert.equal(view.getInt32(0x2a8,true),-128);
 f.api.invoke(f.actor,table,0x110,7,8,9,0);
 assert.equal(view.getInt32(0x358,true),2);assert.equal(raw[0x384],0);assert.equal(view.getInt32(0x360,true),7);
});

test('toy asset automatic bytes unwind native errors but retain host diagnostic frames',()=>{for(const native of [true,false]){const f=fixture(),error=Object.assign(Error('resource'),native?{nativeCode:9}:{});f.world.global663324=[{}];f.world.getNativeStarterToyAssetsScratch=(_a,n)=>new Uint8Array(n);f.world.loadNativeStarterToyString=()=>{throw error;};assert.throws(()=>f.api.assets(f.actor),e=>e===error);assert.equal(f.heap.stackDiagnostics().frames,native?0:1);}});
