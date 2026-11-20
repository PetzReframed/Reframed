import test from 'node:test';import assert from 'node:assert/strict';
import {createBrowserRemoteAudioContext,BROWSER_REMOTE_AUDIO_CHUNK} from '../../web/petz/browser-remote-audio.js';
import {createBrowserRemoteWorkerObjects,createBrowserRemotePageObjects} from '../../web/petz/browser-remote-objects.js';
// A long sound in the worker runtime: its samples reach the page in pieces that each fit the shared slot of
// browser-remote-channel.js (16 MiB of text). A sound of the game's own length still crosses in one call.
const SLOT=1<<24,CHUNK=BROWSER_REMOTE_AUDIO_CHUNK;
function pageContext(log){
 return{createBuffer(channels,frames,rate){const data=Array.from({length:channels},()=>new Float32Array(frames));return{numberOfChannels:channels,length:frames,sampleRate:rate,getChannelData:i=>data[i],copyToChannel(samples,channel,start=0){log.push([channel,start,samples.length]);data[channel].set(samples,start);}};},
  createBufferSource(){let buffer=null;return{get buffer(){return buffer;},set buffer(value){buffer=value;log.push(['buffer',value.length]);}};}};
}
// The two remote-object halves in one thread; every message is measured as the text that would enter the slot.
function pair({posting}){
 let worker,page,depth=0;const sizes=[];
 const carry=m=>{const text=JSON.stringify(m);sizes.push(text.length);assert.ok(text.length<=SLOT,'a message larger than the shared slot');return JSON.parse(text);};
 page=createBrowserRemotePageObjects({nested:m=>worker.invoke(m),isServing:()=>depth>0,post(){},awaitEvent:()=>true});
 const call=m=>{depth++;try{return JSON.parse(JSON.stringify(page.handle(carry(m))));}finally{depth--;}};
 worker=createBrowserRemoteWorkerObjects(posting?{call,post:m=>{depth++;try{page.handle(carry(m));}finally{depth--;}}}:{call});
 return{sizes,worker,root:value=>worker.proxy(page.register(value))};
}
const tone=(buffer,seed)=>{for(let c=0;c<buffer.numberOfChannels;c++){const data=buffer.getChannelData(c);for(let i=0;i<data.length;i++)data[i]=Math.fround(((i*31+c*17+seed)%2001-1000)/1000);}};
for(const posting of [true,false])for(const queued of [true,false])test(`a long stereo sound crosses in pieces (${posting?'posted':'called'} messages, ${queued?'queued':'immediate'} copies)`,()=>{
 const log=[],p=pair({posting}),remote=p.root(pageContext(log)),context=createBrowserRemoteAudioContext(remote,undefined,queued?{later:p.worker.later,flush:p.worker.flush}:{});
 const frames=CHUNK*3+1234,buffer=context.createBuffer(2,frames,44100);tone(buffer,7);
 // One call with both channels would be about 34 MiB of text.
 const source=context.createBufferSource();source.buffer=buffer;p.worker.flush();
 const copies=log.filter(row=>row[0]!=='buffer');
 assert.deepEqual(copies,[0,1].flatMap(channel=>[[channel,0,CHUNK],[channel,CHUNK,CHUNK],[channel,CHUNK*2,CHUNK],[channel,CHUNK*3,1234]]));
 assert.deepEqual(log.at(-1),['buffer',frames],'the source receives the buffer after its samples');
 assert.ok(Math.max(...p.sizes)<SLOT/2,'each message is far below the slot');assert.ok(p.sizes.length>=8);
 // The page buffer holds exactly the worker's samples.
 const before=log.length;source.buffer=buffer;p.worker.flush();assert.equal(log.filter(row=>row[0]!=='buffer').length,copies.length,'copied once');assert.equal(log.length,before+1);
});
test('the page buffer of a long sound equals the worker buffer sample for sample',()=>{
 let held=null;const page={createBuffer(channels,frames,rate){const data=Array.from({length:channels},()=>new Float32Array(frames));return held={numberOfChannels:channels,length:frames,sampleRate:rate,data,copyToChannel(samples,channel,start=0){data[channel].set(samples,start);}};},createBufferSource(){return{buffer:null};}};
 const p=pair({posting:true}),context=createBrowserRemoteAudioContext(p.root(page),undefined,{later:p.worker.later,flush:p.worker.flush});
 const buffer=context.createBuffer(2,CHUNK*2+5,22050);tone(buffer,3);context.createBufferSource().buffer=buffer;p.worker.flush();
 for(let c=0;c<2;c++)assert.deepEqual(held.data[c],buffer.getChannelData(c));
});
test('a sound of the game\'s own length still crosses in one copy per channel, queued with its buffer',()=>{
 const log=[],p=pair({posting:true}),context=createBrowserRemoteAudioContext(p.root(pageContext(log)),undefined,{later:p.worker.later,flush:p.worker.flush});
 const buffer=context.createBuffer(2,CHUNK,22050);tone(buffer,1);context.createBufferSource().buffer=buffer;
 p.worker.flush();
 assert.deepEqual(log,[[0,0,CHUNK],[1,0,CHUNK],['buffer',CHUNK]]);assert.equal(p.sizes.filter(size=>size>1<<20).length,1,'both channels in one message, as before');assert.ok(Math.max(...p.sizes)<=SLOT);
});
