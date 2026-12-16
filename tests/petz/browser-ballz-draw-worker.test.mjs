import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {prepareDrawResult} from '../../web/petz/browser-ballz-draw-result.js';
import {createNativeBallzWhiskers} from '../../web/petz/native-ballz-whiskers.js';
import {nativeRuntimeMemoryFor} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';

// Substitute only the native drawing body. Keep the real heap, token guard,
// endpoint projection, bitmap cleanup and worker message protocol.
const root=new URL('../../web/petz/',import.meta.url);
const replica=readFileSync(new URL('browser-ballz-pose-replica.js',root),'utf8');
const worker=readFileSync(new URL('browser-ballz-draw-worker.js',root),'utf8');
const names=[],values=[];
for(const match of replica.matchAll(/^import \{([^}]+)\} from '([^']+)';\r?$/gm)){
 if(match[1]==='createNativeBallzDrawing')continue;
 const module=await import(new URL(match[2],root));
 for(const name of match[1].split(',').map(s=>s.trim())){names.push(name);values.push(module[name]);}
}
const body=source=>source.replace(/^import .*;\r?$/gm,'').replace(/^export /gm,'');
const factory=new Function('createNativeBallzDrawing',...names,'self',
 body(replica)+'\n'+body(worker)+'\nreturn createBrowserBallzDrawWorker;');

const bitsToken=0x80000001,handleToken=0x80000002,width=104,stride=width*3;
function fixture(module){
 const messages=[];
 let effect=()=>{};
 const receive=factory(world=>({draw(_actor,ballz,destination){
  const heap=nativeRuntimeMemoryFor(ballz),stack=heap.registerStackStorage(world.getNativeBallzDrawingStackBytes(0x294));
  const pen=createNativeHeapRecordViews(heap,stack).record(0x40,0x40);
  heap.writePointer(ballz,0x88,pen);
  heap.writePointer(ballz,0x88,null);
  const pixels=heap.readPointer(destination,0x94);
  const handle=heap.resolvePointer(handleToken);
  world.globalLock(handle);
  world.globalUnlock(handle);
  world.global665620=2;world.global663488[15]=46;world.global665620=1;
  ballz[2]=31;
  pixels.set(world.global662cd8.subarray(4,7),101*stride+9);
  effect(world,heap,pixels,stack,destination,ballz);
  heap.releaseStackStorage(stack);
 }}),...values,undefined)(message=>messages.push(message));
 const input=new SharedArrayBuffer(2048),buffer=new Uint8Array(input);
 const slot=new SharedArrayBuffer(65536),words=new Int32Array(slot),bytes=new Uint8Array(slot);
 const added=[],layout=[];
 let next=0;
 function range(kind,length){
  const node=added.length+1;
  added.push({id:node,kind,length});layout.push(node,next,0,length);next+=length;
  return {node,offset:0,length};
 }
 const ballz=range('heap',144),destination=range('heap',0xac),shell=range('heap',8);
 const view=new DataView(input,144);
 view.setUint32(0,0x5aa34c,true);
 view.setInt32(0x14,width,true);view.setInt32(0x18,width,true);view.setInt32(0x1c,stride,true);
 view.setUint32(0x94,bitsToken,true);
 // Force the helper to choose a different sentinel than its first choice.
 buffer.set([30,30,30],next+4);
 const palette=range('loose',1024),scan=range('heap',16);
 added.push({id:6,kind:'bits',length:stride*width},{id:7,kind:'block',length:7,bytes:new Uint8Array(7)},
  {id:8,kind:'heap',length:9,bytes:new Uint8Array(9),circle:true});
 const learn={added,named:[{token:bitsToken,node:6,offset:0,length:stride*width},{token:handleToken,block:7}]};
 const bitmap={width,height:width,stride,topDown:false,bits:6};
 const globals={global662cd8:palette,global663488:scan,global66348c:2,global663490:2,global663530:{node:8,offset:0,length:9}};
 const bounds={field0:51,field4:50,field8:52,fieldc:51};
 const pose={bounds,count:1,draws:[],state:new Uint8Array(0x134),frame:new Uint8Array(0x550),points:new Uint8Array(10)};
 const job={pet:1,a:pose,b:pose,bitmap,ballz,destination,shell,globals,buffer:input,layout:Int32Array.from(layout)};
 function run(seq,key=1,bind=true){
  const j=bind?job:{...job,layout:null,buffer:null};
  receive({j,seq,key,slot});
  return Atomics.load(words,0);
 }
 receive({init:true,module});receive({pet:1,learn});
 return {messages,receive,run,job,words,bytes,buffer,learn,setEffect(fn){effect=fn;}};
}

test('an endpoint publishes a complete scanline prefix, opaque BGR, one pen and whole texture locks',()=>{
 const f=fixture();
 assert.deepEqual(f.messages,[true]);
 assert.equal(f.run(1),1);
 assert.deepEqual([...f.words.slice(1,11)],[3,2,97,97,2,1,0,0,1,0]);
 assert.deepEqual([...f.bytes.slice(48,50)],[1,0]);
 assert.deepEqual([...f.bytes.slice(48+97*97,51+97*97)],[30,30,30]);
 const at=48+4*97*97,record=at/4;
 assert.deepEqual([...f.words.slice(record,record+3)],[0,2,1]);
 assert.equal(f.bytes[at+12],31);
 assert.deepEqual([...f.words.slice(record+4,record+7)],[16,0,16]);
 assert.equal(f.bytes[at+43],46);
 const locks=f.words[11]/4;
 assert.deepEqual([...f.words.slice(locks,locks+4)],[1,handleToken|0,0,7]);
 assert.equal(f.buffer[2],0);
 assert.equal(f.run(2,1,false),2);
 assert.equal(f.run(3,2,false),-3);
});

test('worker reports the exact first and last changed bytes across 32-byte blocks and tails',()=>{
 const f=fixture(),at=48+4*97*97;
 let seq=0;
 for(const [first,last] of [[0,0],[31,31],[32,32],[63,64],[65,111],[112,112],[127,128],[143,143],[0,143]]){
  f.setEffect((_world,_heap,_pixels,_stack,_destination,ballz)=>{
   ballz[2]=0;
   ballz[first]=57;
   ballz[last]=91;
  });
  seq++;
  assert.equal(f.run(seq,1,seq===1),seq);
  assert.deepEqual([...f.words.slice(at/4,at/4+3)],[0,first,last-first+1]);
  const expected=new Uint8Array(last-first+1);
  expected[0]=57;
  expected[last-first]=91;
  assert.deepEqual(f.bytes.slice(at+12,at+12+expected.length),expected);
 }
});

test('moving whiskers preserve all offset pairs, overlaps and later opaque pixels',()=>{
 const f=fixture(),{job,words}=f;
 f.receive({pet:1,learn:{added:[],named:[{token:0x5aa34c,table:true}]}});
 const nodes=new Map();
 for(let k=0;k<job.layout.length;k+=4)nodes.set(job.layout[k],{raw:new Uint8Array(job.layout[k+3])});
 const area={left:3,top:2,width:97,height:97},pixels=new Uint8Array(stride*width);
 const mapping={pixels,info:{...job.bitmap,bitsPerPixel:24},ox:0,oy:0};
 const at=(x,y)=>(width-y-1)*stride+x*3;
 const a={field0:6,field4:20,field8:32,fieldc:56,field10:36,field14:1};
 const b={...a,field8:36,field10:32,field14:0};
 const before=raw=>raw.fill(30,at(19,34),at(57,34));
 const after=raw=>raw.fill(30,at(27,33),at(52,33));
 const samples=[3,29,58,87,112,143],expected=[];
 f.setEffect((world,_heap,raw,_stack,surface)=>{
  const base=raw.slice(),local=Object.create(world);
  const normal=createNativeBallzWhiskers(local);
  for(const first of samples)for(const second of samples){
   const values=[first,second];
   local.nextRandom=()=>values.shift();
   raw.set(base);before(raw);
   normal.line(surface,a);normal.line(surface,b);
   after(raw);
   expected.push(raw.slice());
  }
  raw.set(base);before(raw);
  world.drawNativeWhiskerLine467e50(surface,a);
  world.drawNativeWhiskerLine467e50(surface,{...b,fieldc:b.field4,field10:b.field8});
  world.drawNativeWhiskerLine467e50(surface,b);
  after(raw);
 });
 assert.equal(f.run(1),1);
 assert.equal(words[7],2);
 const input={slot:words.buffer,sequence:1,layout:job.layout,nodes,globals:job.globals,area,mapping,valid:()=>true};
 for(const first of samples)for(const second of samples){
  pixels.fill(31);
  const values=[first,second],packet=prepareDrawResult(input);
  assert.ok(packet.commit({nextRandom:()=>values.shift()},{token(){}},{}));
  assert.deepEqual(values,[]);
  assert.deepEqual(pixels,expected.shift());
 }
 const missing=prepareDrawResult(input);
 let tokens=0;
 assert.equal(missing.commit({},{token(){tokens++;}},{}),false);
 assert.equal(tokens,0);
 const start=words[8];
 words[start+2]=area.width*area.height;
 assert.equal(prepareDrawResult(input),null);
});

test('model point reads cannot reach uncaptured records in the private frame',()=>{
 const f=fixture();
 let length;
 f.setEffect((world,heap)=>{
  const p=heap.bytes(world.getNativeBallzDrawingCartesian().field544);
  length=p.length;
  new DataView(p.buffer,p.byteOffset,p.length).getInt16(10,true);
 });
 assert.equal(f.run(1),-1);
 assert.equal(length,10);
});

test('a private SIMD surface rejects an escaped channel on a reused draw',()=>{
 const module=new WebAssembly.Module(readFileSync(new URL('native-wasm-kernels.wasm',root)));
 const f=fixture(structuredClone(module));
 assert.equal(f.run(1),1);
 let offset;
 f.setEffect((_world,_heap,pixels)=>{
  offset=pixels.byteOffset;
  pixels[pixels.length-1]^=1;
 });
 assert.equal(f.run(2,1,false),-2);
 assert.equal(offset,new WebAssembly.Instance(module).exports.scratchBase());
});

test('a removed pet cannot reuse a cached input',()=>{
 const f=fixture();
 assert.equal(f.run(1),1);
 f.receive({remove:1});
 assert.equal(f.run(2,1,false),-2);
});

test('reject escaped pixels, extra tokens, allocation, random calls, unbalanced locks and changed tables',()=>{
 for(const effect of [
  (_w,_h,pixels)=>{pixels[0]=5;},
  (_w,_h,pixels)=>{pixels[pixels.length-1]=5;},
  (_w,heap,_pixels,stack)=>heap.token(createNativeHeapRecordViews(heap,stack).record(0x20,16)),
  (_w,heap)=>heap.registerStaticStorage(new Uint8Array(4)),
  world=>world.nextRandom(),
  (world,heap)=>world.globalLock(heap.resolvePointer(handleToken)),
  world=>{world.global663530[8]=1;},
  world=>{world.global66348c++;},
 ]){
  const f=fixture();f.setEffect(effect);
  assert.equal(f.run(1),-1);
  f.setEffect(()=>{});
  assert.equal(f.run(2),-2);
  f.receive({pet:1,learn:structuredClone(f.learn)});
  assert.equal(f.run(3),3);
 }
});

test('reject readback effects, stale surfaces, mixed endpoints and aliased scanline layouts',()=>{
 for(const change of [
  j=>{j.a.state[0xe8]=1;},
  j=>{j.bitmap.stride+=4;},
  j=>{j.b={...j.b};},
  j=>{j.globals.global663488=j.shell;},
  j=>{j.layout[16]=1;},
 ]){
  const f=fixture();change(f.job);
  assert.equal(f.run(1),-1);
 }
});
