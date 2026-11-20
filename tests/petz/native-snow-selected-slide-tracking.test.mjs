import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createProbe,completedEpisode} from './native-snow-selected-slide-observer.mjs';
import {storedContext,sampleContext,produced,requestProbe} from './native-snow-selected-slide-tracking.mjs';
test('stored context reads raw physiology and native priorities without eligibility calls or memory writes',()=>{
 const h=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),raw=h.hostServices.allocateNativePetConstruction(9*44),d=new DataView(raw.buffer,raw.byteOffset,raw.byteLength);
 for(let i=0;i<9;i++)d.setInt32(i*44+4,20+i,true);
 const rows=Array.from({length:10},(_,i)=>({field4:i,field38:99-i,field34:1,field8:{fieldc:null},field44:i,field40:{field38:5}})),pet={execution:{field3d50:{field14:rows},field4b64:{field9b0:{field0:raw},field1c:17,field44:123},field3d04:1,flag1c8:0}},p=createProbe({},pet,{});
 p.shell={field368:100,field274:500};p.contextEnabled=true;p.world.nextRandom=()=>assert.fail('RNG');p.world.nextUnixTime=()=>assert.fail('clock');p.world.invokeNativeSnowRunAndSlideVirtual=()=>assert.fail('readiness');
 const before=raw.slice(),context=storedContext(p);assert.deepEqual(context.physiology,[20,21,22,23,24,25,26,27,28]);assert.deepEqual(context.goals.map(g=>g.priority),[99,98,97,96,95,94,93,92,91,90]);assert.equal(context.lastCare,123);assert.equal(context.careThreshold,17);assert.equal(context.shell274,500);assert.deepEqual(raw,before);
 sampleContext(p);sampleContext(p);assert.equal(p.contexts.length,1);p.shell.field368=120;sampleContext(p);assert.equal(p.contexts.length,2);assert.equal(p.error,null);
});
test('producer cap and native producer fault cannot yield a successful continuous observation',()=>{
 const p=createProbe({}, {}, {});let calls=0;for(let i=0;i<513;i++)produced(p,()=>++calls);assert.equal(calls,513);assert.equal(p.producers.length,512);assert.equal(p.overflow,true);assert.equal(completedEpisode(p),false);
 const q=createProbe({}, {}, {}),error={nativeCode:8};assert.throws(()=>produced(q,()=>{throw error;}),e=>e===error);assert.equal(q.producers[0].completed,false);assert.equal(q.producing,null);
});
test('nested request continuations restore exact prior context and faults remain incomplete',()=>{
 const pet={},utility={},w={},p=globalThis.__snowSlideProbe=createProbe(w,pet,utility),m={field10:pet};p.dispatching={delivery:1,producer:1};let outerId,innerId;const error={nativeCode:4};
 try{const g=requestProbe(w,[m,0,13,utility],function*(){outerId=p.request.id;const inner=requestProbe(w,[m,0,13,utility],function*(){innerId=p.request.id;yield 'native';throw error;});assert.equal(inner.next().value,'native');assert.throws(()=>inner.next(),e=>e===error);assert.equal(p.request.id,outerId);return 7;});assert.deepEqual(g.next(),{value:7,done:true});assert.notEqual(outerId,innerId);assert.equal(p.requests[0].completed,true);assert.equal(p.requests[1].completed,false);assert.equal(p.request,null);assert.equal(p.winner,null);}finally{delete globalThis.__snowSlideProbe;}
});
