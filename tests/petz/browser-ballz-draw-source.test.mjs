import test from 'node:test';
import {nativeWasmKernelsLoaded} from '../../web/petz/native-wasm-kernels.js';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory,nativeRuntimeHeldToken} from '../../web/shared/native-runtime-memory.js';
import {createBrowserSurfacePlatform} from '../../web/petz/browser-surface-platform.js';
import {createBrowserBallzPoseSource} from '../../web/petz/browser-ballz-pose-source.js';

function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
 const surface=createBrowserSurfacePlatform(heap,{wasm:null}),h=heap.hostServices,alloc=n=>h.allocateNativePetConstruction(n);
 const actor={},ballz=alloc(0x10f0+3*52),destination=alloc(0xac),shell=alloc(8);
 ballz.field184=alloc(16);heap.writePointer(ballz,0x184,ballz.field184);
 const bitmap=surface.hostServices.createCompatibleBitmap(surface.createDisplayContext(),4,3);
 heap.writePointer(destination,0x94,surface.bitmapPixels(bitmap));heap.writePointer(destination,0x9c,bitmap);
 const world={getShell:()=>shell,globalLock:h.globalLock,global663490:19};
 const source=createBrowserBallzPoseSource({world,heap,surface,gameplay:true});
 const capture=shared=>source.capture(actor,ballz,destination,undefined,shared);
 return {heap,h,alloc,actor,ballz,destination,shell,world,surface,source,capture};
}

function tables({heap,alloc,world,destination}){
 const lines=alloc(8*12),bytes=alloc(8385),words=alloc(8385*2);
 bytes[8384]=23;words[16769]=47;
 world.global663328=lines;
 heap.writePointer(lines,7*12,bytes);
 heap.writePointer(destination,0x2c+12,words);
 return {lines,bytes,words};
}

function textureData({heap,alloc,ballz}){
 const array=alloc(4),texture=alloc(0x138),data=alloc(0x184);
 data.field154=0;
 heap.writePointer(ballz,0x10dc,array);
 heap.writePointer(array,0,texture);
 heap.writePointer(texture,0x134,data);
 return data;
}

const named=(part,token)=>part.learned.named.find(item=>item.token===token);
const offset=(part,node)=>part.layout.findIndex((id,i)=>i%4===0&&id===node);

test('a variable loose colour table cannot retain a stale suffix in a shared draw slot',()=>{
 const f=fixture(),buffer=new ArrayBuffer(256,{maxByteLength:512});
 if(!buffer.resizable)return;
 f.world.global663388=new Uint8Array(buffer).fill(74);
 assert.equal(f.capture(new SharedArrayBuffer(1<<18)),null);
 buffer.resize(128);
 assert.equal(f.capture(),null);
});

test('gameplay learns complete circle tables once and packs ordinary data into the supplied input',()=>{
 const f=fixture(),{bytes,words}=tables(f),other=f.alloc(8385);
 // The size alone does not make this a circle table.
 f.heap.writePointer(f.destination,0x18,other);
 const small=new SharedArrayBuffer(4);new Uint8Array(small).fill(98);
 assert.equal(f.capture(small),null);
 assert.deepEqual([...new Uint8Array(small)],[98,98,98,98]);
 const input=new SharedArrayBuffer(1<<18),first=f.capture(input);
 assert.equal(first.buffer,input);
 assert.equal(first.globals.global663490,19);
 assert.equal(f.source.stableTables(first.pet),true);
 for(const raw of [bytes,words]){
  const {node}=named(first,f.heap.token(raw)),item=first.learned.added.find(row=>row.id===node);
  assert.equal(item.circle,true);
  assert.notEqual(item.bytes,raw);
  assert.deepEqual(item.bytes,raw);
  assert.equal(offset(first,node),-1);
 }
 const node=named(first,f.heap.token(other)).node,index=offset(first,node);
 assert.ok(index>=0);assert.equal(f.source.nodesFor(first.pet).get(node).raw,other);
 f.source.sent(first);other[0]=61;
 const next=f.capture(input);
 assert.equal(next.layout,first.layout);
 assert.equal(new Uint8Array(input)[next.layout[index+1]],61);
 assert.deepEqual(next.learned.added,[]);
 assert.equal(f.source.stableTables(first.pet),true);
});

test('the interpolation source still packs circle tables on each capture',()=>{
 const f=fixture(),{bytes,words}=tables(f);
 const source=createBrowserBallzPoseSource({world:f.world,heap:f.heap,surface:f.surface});
 const capture=()=>source.capture(f.actor,f.ballz,f.destination);
 const first=capture();source.sent(first);
 assert.equal(Object.hasOwn(first.globals,'global663490'),false);
 for(const raw of [bytes,words])raw[0]=34;
 const next=capture();
 for(const raw of [bytes,words]){
  const i=offset(first,named(first,f.heap.token(raw)).node);
  assert.ok(i>=0);
  assert.equal(new Uint8Array(first.buffer)[first.layout[i+1]],0);
  assert.equal(new Uint8Array(next.buffer)[next.layout[i+1]],34);
 }
});

test('gameplay rejects changed table tails, replaced vector pointers and released allocations',()=>{
 for(const change of [
  (f,t)=>{t.bytes[8384]++;},
  (f,t)=>{t.words[16769]++;},
  (f,t)=>{f.heap.writePointer(t.lines,7*12,f.alloc(8385));},
  f=>{f.h.freeNativePetConstruction(f.shell);},
 ]){
  const f=fixture(),t=tables(f),part=f.capture();
  assert.equal(f.source.stableTables(part.pet),true);
  change(f,t);
  assert.equal(f.source.stableTables(part.pet),false);
 }
});

test('nested XMemory locks require the exact block and its unchanged pixels without changing the lock count',()=>{
 const f=fixture(),data=textureData(f),handle=f.h.globalAlloc(2,19),pixels=f.h.globalLock(handle);
 f.heap.writePointer(data,0x14c,handle);
 f.heap.writePointer(data,0x138,pixels);
 data[0x140]=4;
 const before=f.heap.diagnostics(),part=f.capture();
 f.source.settle(part);
 assert.equal(f.source.stableTables(part.pet),true);
 pixels[18]++;
 assert.equal(f.source.stableTables(part.pet),false);
 pixels[18]--;
 assert.equal(f.source.stableTables(part.pet),true);
 assert.deepEqual(f.heap.diagnostics(),before);
 f.heap.writePointer(data,0x138,f.alloc(19));
 assert.equal(f.source.stableTables(part.pet),false);
 f.h.globalUnlock(handle);
});

test('gameplay checks the saved pixels independently of worker messages and other snapshots',async()=>{
 await nativeWasmKernelsLoaded;
 const f=fixture(),t=tables(f),data=textureData(f),handle=f.h.globalAlloc(2,65536),pixels=f.h.globalLock(handle);
 pixels.fill(57);f.h.globalUnlock(handle);
 f.heap.writePointer(data,0x14c,handle);
 const token=f.heap.token(handle),part=f.capture();
 const sent=part.learned.added.filter(item=>item.kind==='block'||item.circle);
 assert.equal(sent.length,3);
 for(const item of sent){
  assert.equal(item.bytes.buffer.byteLength,item.length);
  item.bytes.fill(99);
 }
 assert.equal(f.source.stableTables(part.pet),true);
 assert.ok(f.source.textureBlock(part.pet,token));
 pixels[65535]++;
 assert.equal(f.source.textureBlock(part.pet,token),null);
 assert.equal(f.source.stableTables(part.pet),true);
 pixels[65535]--;t.bytes[8384]++;
 assert.ok(f.source.textureBlock(part.pet,token));
 assert.equal(f.source.stableTables(part.pet),false);
 t.bytes[8384]--;
 const again=f.capture();
 for(const item of again.learned.added.filter(item=>item.kind==='block'||item.circle)){
  assert.deepEqual(item.bytes,item.kind==='block'?pixels:item.length===8385?t.bytes:t.words);
 }
});

test('a scanline buffer cannot double as another global or an input pointer',()=>{
 for(const alias of [f=>{f.world.global663328=f.world.global663488;},f=>f.heap.writePointer(f.destination,0x18,f.world.global663488)]){
  const f=fixture();
  f.world.global663488=f.alloc(8);
  alias(f);
  assert.equal(f.capture(),null);
 }
});

test('a new pointer to the active scanline buffer invalidates a previously clean capture',()=>{
 const f=fixture(),scan=f.world.global663488=f.alloc(8);
 const part=f.capture();
 assert.ok(part&&f.capture());
 const token=f.heap.token(scan);
 assert.ok(f.source.answer(part.pet,{tokens:[token]}));
 assert.equal(f.capture(),null);
});

test('moving the scanline buffer checks pointers learned before the move',()=>{
 const f=fixture(),input=f.alloc(8);
 f.heap.writePointer(f.destination,0x18,input);
 f.world.global663488=f.alloc(8);
 assert.ok(f.capture()&&f.capture());
 f.world.global663488=input;
 assert.equal(f.capture(),null);
});

test('gameplay accepts only the original unlocked texture with all its bytes intact',()=>{
 const f=fixture(),data=textureData(f),handle=f.h.globalAlloc(2,13),pixels=f.h.globalLock(handle);
 pixels.fill(43);f.h.globalUnlock(handle);
 f.heap.writePointer(data,0x14c,handle);
 const token=f.heap.token(handle);
 // Leave a nonzero last error to catch an accidental lock/unlock in capture.
 f.h.globalUnlock(handle);
 const error=f.h.getLastError(),before=f.heap.diagnostics(),part=f.capture();
 assert.notEqual(error,0);
 const block=f.source.textureBlock(part.pet,token);
 assert.equal(block.raw,pixels);
 assert.equal(block.handle,handle);
 assert.notEqual(block.copy,pixels);
 assert.deepEqual(block.copy,pixels);
 assert.deepEqual(f.heap.diagnostics(),before);
 assert.equal(f.h.getLastError(),error);
 assert.equal(f.source.textureBlock(part.pet,token+1),null);
 f.h.globalLock(handle);
 try{assert.equal(f.source.textureBlock(part.pet,token),null);}finally{f.h.globalUnlock(handle);}
 pixels[12]++;
 assert.equal(f.source.textureBlock(part.pet,token),null);
 assert.equal(block.copy[12],43);
 pixels[12]--;
 assert.equal(f.h.globalReAlloc(handle,14,2),handle);
 assert.equal(f.source.textureBlock(part.pet,token),null);
 assert.equal(f.source.stableTables(part.pet),false);
});

test('settle teaches existing pixel and Ballz row tokens without consuming the next delta',()=>{
 const f=fixture(),data=textureData(f),handle=f.h.globalAlloc(2,17);
 f.heap.writePointer(data,0x14c,handle);
 const first=f.capture(),block=named(first,f.heap.token(handle)).block;
 const pixels=f.h.globalLock(handle),pixelToken=f.heap.token(pixels);f.h.globalUnlock(handle);
 const row=f.heap.token(f.ballz.subarray(0x10f0+52)),interior=f.heap.token(f.ballz.subarray(0x10f0+56));
 const unused=f.ballz.subarray(0x10f0+104);
 assert.notEqual(f.source.settle(first),null);
 assert.equal(named(first,pixelToken).node,block);
 assert.equal(named(first,row).node,first.ballz.node);
 assert.equal(named(first,row).offset,0x10f0+52);
 assert.equal(named(first,interior),undefined);
 assert.equal(nativeRuntimeHeldToken(unused),undefined);
 f.source.sent(first);
 f.world.global663388=f.alloc(16);
 const next=f.capture();
 assert.equal(next.learned.added.length,1);
 assert.deepEqual(next.learned.named,[]);
 assert.deepEqual(f.capture().learned,next.learned);
 f.source.reset(first.pet);
 assert.equal(f.source.stableTables(first.pet),false);
});

test('late texture variants count both live and saved bytes against the same pet budget',()=>{
 const f=fixture(),data=textureData(f),first=f.capture();
 function addVariant(i){
  const variant=f.alloc(0x1c);
  f.heap.writePointer(variant,0x18,f.h.globalAlloc(2,1<<20));
  f.heap.writePointer(data,0x154+i*4,variant);
 }
 addVariant(0);addVariant(1);
 assert.notEqual(f.source.settle(first),null);
 assert.equal(first.learned.added.filter(item=>item.kind==='block').length,2);
 f.source.sent(first);
 const next=f.capture();
 addVariant(2);addVariant(3);
 // Four 1 MiB blocks plus their saved copies leave no room for the pet.
 assert.equal(f.source.settle(next),null);
 assert.equal(f.source.stableTables(first.pet),false);
 assert.equal(f.capture(),null);
});

test('an oversized mutable input cannot publish a partial capture or poison a fresh registration',()=>{
 const f=fixture();
 f.world.global663388=new Uint8Array(1<<18);
 assert.equal(f.capture(),null);
 const id=f.source.petId(f.actor,f.ballz);
 assert.equal(f.source.stableTables(id),false);
 assert.equal(f.source.reset(id),f.actor);
 delete f.world.global663388;
 assert.ok(f.capture().pet>id);
});
