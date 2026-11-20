import test from 'node:test';
import assert from 'node:assert/strict';
import {Worker} from 'node:worker_threads';
import {readFileSync} from 'node:fs';
import {createBrowserRemoteChannelBuffer,createBrowserRemotePageChannel} from '../../web/petz/browser-remote-channel.js';

const channelUrl=new URL('../../web/petz/browser-remote-channel.js',import.meta.url).href;
for(const supported of [true,false])test(`remote slot UTF-8 publishes exact bytes with shared encoding ${supported}`,async t=>{
 // Run the real channel with a bounded slot so both size paths are reachable.
 const source=readFileSync(new URL(channelUrl),'utf8').replace('SLOT_BYTES=1<<24','SLOT_BYTES=128');
 const api=await import('data:text/javascript,'+encodeURIComponent(source));
 const buffer=api.createBrowserRemoteChannelBuffer(),control=new Int32Array(buffer,0,16),slot=new Uint8Array(buffer,64);
 assert.equal(slot.length,128);
 const {encode,encodeInto}=TextEncoder.prototype,reference=new TextEncoder(),seen=[],calls=[],turns=[];
 t.mock.method(TextEncoder.prototype,'encode',function(text){calls.push(text);return encode.call(this,text);});
 t.mock.method(TextEncoder.prototype,'encodeInto',function(text,destination){
  if(destination.buffer instanceof SharedArrayBuffer){
   if(text)turns.push(Atomics.load(control,0));
   if(!supported)throw new TypeError('shared destination unavailable');
  }
  return encodeInto.call(this,text,destination);
 });
 const worker=api.createBrowserRemoteWorkerChannel(buffer,{poke(){},handle(){}});
 const page=api.createBrowserRemotePageChannel(buffer,{handle:message=>seen.push(message),lingerMilliseconds:0});
 const values=['hello','猫🦊é\ud800','x'.repeat(60)];
 for(const value of values){
  worker.post(value);
  const expected=encode.call(reference,JSON.stringify({a:value}));
  assert.equal(Atomics.load(control,0),2);
  assert.equal(Atomics.load(control,1),expected.length);
  assert.deepEqual(slot.subarray(0,expected.length),expected);
  page.serve();
 }
 assert.deepEqual(seen,values);
 assert.deepEqual(calls, (supported?values.slice(-1):values).map(a=>JSON.stringify({a})));
 assert.ok(turns.every(turn=>turn===0));
 const before=slot.slice(),length=Atomics.load(control,1);
 assert.throws(()=>worker.post('猫'.repeat(50)),/exceeds the shared slot/);
 assert.deepEqual(slot,before);assert.equal(Atomics.load(control,1),length);assert.equal(Atomics.load(control,0),0);
});
for(const supported of [true,false])test(`remote slot reader consumes only the published UTF-8 range with shared decoding ${supported}`,async t=>{
 const source=readFileSync(new URL(channelUrl),'utf8').replace('SLOT_BYTES=1<<24','SLOT_BYTES=256');
 const api=await import('data:text/javascript,'+encodeURIComponent(source));
 const buffer=api.createBrowserRemoteChannelBuffer(),control=new Int32Array(buffer,0,16),slot=new Uint8Array(buffer,64);
 assert.equal(slot.length,256);
 const decode=TextDecoder.prototype.decode,reads=[],seen=[];
 t.mock.method(TextDecoder.prototype,'decode',function(input){
  if(input?.length)reads.push({shared:input.buffer===buffer,offset:input.byteOffset,length:input.byteLength,turn:Atomics.load(control,0)});
  if(!supported&&input?.buffer instanceof SharedArrayBuffer)throw new TypeError('shared input unavailable');
  return decode.call(this,input);
 });
 const worker=api.createBrowserRemoteWorkerChannel(buffer,{poke(){},handle(){}});
 const values=['a long first message leaving a tail 猫🦊','x','é🦊'],lengths=[];
 slot.fill(0x97);const initial=slot.slice();
 const page=api.createBrowserRemotePageChannel(buffer,{handle:message=>seen.push(message),lingerMilliseconds:0});
 assert.deepEqual(slot,initial);assert.equal(Atomics.load(control,0),0);
 for(const value of values){
  worker.post(value);
  lengths.push(new TextEncoder().encode(JSON.stringify({a:value})).length);
  assert.equal(Atomics.load(control,0),2);assert.equal(Atomics.load(control,1),lengths.at(-1));
  const before=slot.slice();page.serve();
  assert.deepEqual(slot,before);assert.equal(Atomics.load(control,0),0);
  assert.equal(Atomics.load(control,1),lengths.at(-1));
 }
 assert.deepEqual(seen,values);
 const expected=lengths.map(length=>({shared:supported,offset:supported?64:0,length,turn:2}));
 if(!supported)expected.unshift({shared:true,offset:64,length:lengths[0],turn:2});
 assert.deepEqual(reads,expected);
});
// Worker: makes 200 synchronous calls; call n=7 asks the page to call back into
// the worker (nested) before answering. Then it completes posted event 1.
const source=`
const {parentPort,workerData}=require('node:worker_threads');
import(${JSON.stringify(channelUrl)}).then(({createBrowserRemoteWorkerChannel})=>{
 const channel=createBrowserRemoteWorkerChannel(workerData,{poke:()=>parentPort.postMessage('poke'),handle:request=>request.double*2});
 const results=[];for(let n=0;n<200;n++)results.push(channel.call({n}));
 let error=null;try{channel.call({fail:true});}catch(e){error=e.message;}
 parentPort.once('message',sequence=>{channel.completeEvent(sequence);parentPort.postMessage({results,error});});
 parentPort.postMessage('ready');
});`;

test('worker calls are answered in order, including nested page-to-worker calls',async()=>{
 const buffer=createBrowserRemoteChannelBuffer();let page;
 page=createBrowserRemotePageChannel(buffer,{handle:request=>{if(request.fail)throw Error('page refused');return request.n===7?page.nested({double:21}):request.n+1;}});
 const worker=new Worker(source,{eval:true,workerData:buffer});
 try{
  const result=await new Promise((resolve,reject)=>{
   worker.on('error',reject);
   worker.on('message',message=>{
    if(message==='poke')page.serve();
    else if(message==='ready'){worker.postMessage(1);assert.equal(page.awaitEvent(1,10000),true,'posted event completes');}
    else resolve(message);
   });
  });
  assert.equal(result.results.length,200);
  result.results.forEach((value,n)=>assert.equal(value,n===7?42:n+1));
  assert.equal(result.error,'page refused');
  assert.throws(()=>page.nested({}),/active worker call/);
 }finally{await worker.terminate();}
});
