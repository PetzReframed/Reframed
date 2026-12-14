import {createNativeSoundPlayback} from '../../web/petz/native-sound-playback.js';
import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeSoundBufferPool} from '../../web/petz/native-sound-mixer.js';
import {nativeSoundCacheStorage} from '../../web/petz/native-sound-cache-storage.js';
import {createNativeSoundCache} from '../../web/petz/native-sound-cache.js';
function setup(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices},raw=heap.registerStaticStorage(new Uint8Array(80*0x15c)),globals={field65b390:0,field65b4c0:createNativeSoundBufferPool(raw),field662070:{}},actor=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x4be4),'pet');world.getNativeSoundMixerGlobals=()=>globals;return{heap,world,raw,globals,actor};}
test('cache and mixer lifecycle share buffer, age, flags and full five-DWORD handle bytes',()=>{
 const f=setup(),cache=nativeSoundCacheStorage(f.globals),slot=cache.slots[0],buffer={field0:{}};f.globals.field65b390=1;
 f.raw.set([116,111,110,101,0],8);f.globals.field65b4c0[0].field0=buffer;Object.assign(slot,{field124:5,field128:6,field12c:7,field134:12,field14c:0,flag150:1});slot.handle.splice(0,5,0,2,0x11223301,0,9);
 assert.equal(slot.field0,'tone');assert.equal(slot.field120,buffer);assert.equal(cache.count,1);const calls=[];
 f.world.enterCriticalSection=x=>calls.push(['enter',x]);f.world.leaveCriticalSection=x=>calls.push(['leave',x]);
 f.world.invokeNativeSoundBuffer=(b,table,offset,...args)=>{assert.equal(b,buffer);assert.equal(table,buffer.field0);assert.equal(offset,0x30);assert.deepEqual(args,[0,0,1]);assert.equal(f.globals.field65b4c0[0].field14,0);calls.push(['play']);return 0;};
 const result=createNativeSoundCache(f.actor,f.world).playCachedSound({}, {value:'tone'}, {field0:5,field4:6,field8:7,flagc:1},0);
 assert.deepEqual(result,[0,2,0x11223301,0,9]);assert.equal(f.globals.field65b4c0[0].flag30,0);assert.deepEqual(calls.map(x=>x[0]),['enter','play','leave']);
 slot.handle[1]=3;assert.equal(createNativeSoundCache(f.actor,f.world).isValid(result),0);assert.equal(result[2],0x11223300);
});
test('empty cache still acquires real lock and never invents a successful sound handle',()=>{const f=setup(),calls=[];f.world.enterCriticalSection=x=>calls.push(x);f.world.leaveCriticalSection=x=>calls.push(x);assert.deepEqual(createNativeSoundCache(f.actor,f.world).playCachedSound({}, {value:'tone'}, {},0),[0,0,0,0,0]);assert.deepEqual(calls,[f.globals.field662070,f.globals.field662070]);});

test('sound conversion FX retains dirty upper DWORD padding through cached playback and releases stack on return',()=>{const f=setup(),a=f.actor.execution;a.flag18=1;a.field24={};a.field28={};a.field8=100;a.fieldc=100;a.field10=2;a.flag14=1;
 Object.assign(f.world,{getShlGlobals:()=>({flag2b:0,flag2e:1}),getSoundName:()=>({value:'tone'}),getNativeSoundPlaybackFxScratch:(_actor,n)=>new Uint8Array(n).fill(0xa5),playCachedSound:(_actor,m,name,fx)=>{assert.equal(fx.flagc,1);assert.equal(fx.fieldc,0xa5a5a501|0);return[1,2,1,0,3];},isSoundHandleValid:()=>1});
 assert.deepEqual(createNativeSoundPlayback(f.actor,f.world).play(new Array(5),7,a,0),[1,2,1,0,3]);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('a cached name follows byte edits, terminator changes and reuse of the last mixer slot',()=>{
 const {raw,globals}=setup(),cache=nativeSoundCacheStorage(globals),slot=cache.slots[79];
 const alias=raw.subarray(79*0x15c+8,79*0x15c+8+0x120);
 alias.set([65,255,67,0]);
 assert.equal(slot.field0,'AÿC');
 assert.equal(slot.field0,'AÿC');
 alias[1]=66;assert.equal(slot.field0,'ABC');
 alias[1]=0;assert.equal(slot.field0,'A');
 alias[1]=66;assert.equal(slot.field0,'ABC');
 alias.fill(65);assert.throws(()=>slot.field0,/terminated slot/);
 alias[0x11f]=0;assert.equal(slot.field0,'A'.repeat(0x11f));
 alias[0]=0;assert.equal(slot.field0,'');
 assert.equal(cache.slots[78].field0,'');
});
