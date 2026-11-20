import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';import {createNativeLnzStorage} from '../../web/petz/native-lnz-storage.js';import {createNativePhenotypeMixWhiskers} from '../../web/petz/native-phenotype-mix-whiskers.js';
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),make=()=>createNativeLnzStorage(heap,heap.hostServices.allocateNativePetConstruction(0x1e274)),receiver=make(),source=make(),frames=[],world={getNativePhenotypeMixWhiskersStackBytes:n=>{assert.equal(n,8);const b=new Uint8Array(n).fill(0xcd);frames.push(b);return b;}};receiver.field0={address:0x5aa99c};source.field54=1;return{heap,make,receiver,source,frames,world};}
test('whiskers copies bounded triples, maps both endpoints and appends packed BYTE adjacency',()=>{
 const f=fixture(),r=f.receiver,s=f.source;s.field10014.set([1,2,99,3,4,88,5,5,77]);const calls=[];
 createNativePhenotypeMixWhiskers(f.world,(owner,table,slot,...args)=>{calls.push([slot,...args]);return slot===0x40?args[0]+10:undefined;}).mix(r,s);
 assert.deepEqual([...r.field10014.slice(0,6)],[11,12,99,13,14,88]);assert.equal(calls.length,5);assert.deepEqual(calls[0],[0x68,s,5]);assert.equal(r.field100d4[11*3],1);assert.equal(r.field100d4[13*3],1);assert.equal(f.heap.bytes(r,0x100d4+11*12+4,1)[0],0);assert.equal(f.heap.bytes(r,0x100d4+13*12+4,1)[0],1);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('whisker live local0 displacement moves second endpoint but preserves captured first destination',()=>{
 const f=fixture(),r=f.receiver,s=f.source;s.field10014.set([1,2,99,3,4,88,5,5,0]);let maps=0;
 createNativePhenotypeMixWhiskers(f.world,(owner,table,slot,...args)=>{if(slot===0x68)return;maps++;if(maps===2){const d=new DataView(f.frames[0].buffer),initial=(f.heap.token(r)-f.heap.token(s))|0;assert.equal(d.getInt32(0,true),initial);assert.notEqual(initial,0);d.setInt32(0,(initial+4)|0,true);}return args[0]+10;}).mix(r,s);
 assert.deepEqual([...r.field10014.slice(0,7)],[11,2,12,0,13,14,88]);assert.equal(r.field100d4[11*3],1);assert.equal(r.field100d4[13*3],1);
});
test('whiskers reloads incoming source between mappings but retains original scan source',()=>{
 const f=fixture(),r=f.receiver,s=f.source,other=f.make();s.field10014.set([1,2,99,3,3,0]);const sources=[];
 createNativePhenotypeMixWhiskers(f.world,(owner,table,slot,...args)=>{if(slot===0x68)return;sources.push(args[1]);if(sources.length===1)f.heap.writePointer(f.frames[0],4,other);return args[0]+10;}).mix(r,s);
 assert.deepEqual(sources,[s,other]);assert.deepEqual([...r.field10014.slice(0,3)],[11,12,99]);
});
test('whiskers packed byte append retains native cross-row writes and stops after sixteen rows',()=>{
 const f=fixture(),r=f.receiver,s=f.source;for(let i=0;i<16;i++)s.field10014.set([1,2,7],i*3);r.field100d4[0]=0;let maps=0;
 createNativePhenotypeMixWhiskers(f.world,(owner,table,slot)=>{if(slot===0x40){maps++;return maps%2?0:1;}}).mix(r,s);
 assert.equal(maps,32);assert.equal(r.field100d4[0],16);assert.deepEqual([...f.heap.bytes(r,0x100d4+4,16)],Array.from({length:16},(_,i)=>i));
});
test('whiskers empty gate skips children and native failure unwinds automatic frame',()=>{
 const f=fixture();f.source.field54=0;createNativePhenotypeMixWhiskers(f.world,()=>{throw Error('unexpected');}).mix(f.receiver,f.source);assert.equal(f.heap.stackDiagnostics().frames,0);
 f.source.field54=1;const error=Object.assign(Error('native'),{nativeCode:0xc0000005});assert.throws(()=>createNativePhenotypeMixWhiskers(f.world,()=>{throw error;}).mix(f.receiver,f.source),e=>e===error);assert.equal(f.heap.stackDiagnostics().frames,0);
});


test('whisker adjacency count reload observes the native byte-store alias',()=>{
 const f=fixture(),r=f.receiver,s=f.source;s.field10014.set([1,2,7,0,0,0]);r.field100d4[0]=-4;let maps=0;
 createNativePhenotypeMixWhiskers(f.world,(_owner,_table,slot)=>slot===0x40?(++maps===1?0:1):undefined).mix(r,s);
 assert.equal(r.field100d4[0],-255);assert.equal(f.heap.stackDiagnostics().frames,0);
});
