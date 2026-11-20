import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createBrowserAudioPlatform} from '../../web/petz/browser-audio-platform.js';
import {createBrowserRemoteAudioContext,createBrowserPageSound} from '../../web/petz/browser-remote-audio.js';
import {createBrowserRemoteWorkerObjects,createBrowserRemotePageObjects,browserRemoteCopy} from '../../web/petz/browser-remote-objects.js';
import {createBrowserSoundOutput} from '../../web/petz/browser-sound-options.js';
import {createBrowserAudioPlatform as referencePlatform} from './browser-audio-platform-reference.js';
import {createBrowserRemoteAudioContext as referenceRemoteAudio} from './browser-remote-audio-reference.js';

// The one-call sound graph (startBrowserSoundGraph, page helpers in
// browser-remote-audio.js) against the former platform and worker wrapper
// (reference copies). Seeded DirectSound buffer operations run on a logging
// page AudioContext, directly (main runtime) and through the remote-object
// pair (worker). Every variant must make the same page-visible operations in
// the same order and leave the same buffer state, notifications and errors.
const NOTIFY_IID=[0x83,0x07,0x21,0xb0,0xcd,0x89,0xd0,0x11,0xaf,0x08,0,0xa0,0xc9,0x25,0xcd,0x16];
function random(seed){return()=>{seed|=0;seed=seed+0x6d2b79f5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
const digest=buffer=>buffer?Array.from({length:buffer.numberOfChannels},(_,i)=>Array.from(buffer.getChannelData(i)).join(',')).join('|'):null;

// Page objects: methods are shorthand (no prototype), like DOM methods.
function pageContext(log){
 let next=0,throwNext=null;const sources=[],buffers=new WeakSet();
 const param=(owner,name)=>{let v=1;return{get value(){return v;},set value(x){v=x;log.push([owner.id,name,x]);}};};
 function node(kind){
  const n={id:kind+next++,connect(...a){log.push([this.id,'connect',...a.map(x=>x?.id??x)]);},disconnect(...a){log.push([this.id,'disconnect',...a]);},
   start(...a){if(throwNext){const e=throwNext;throwNext=null;log.push([this.id,'start refused',...a]);throw e;}log.push([this.id,'start',...a]);},stop(...a){log.push([this.id,'stop',...a]);}};
  let buffer=null,loop=false,onended=null;
  Object.defineProperties(n,{buffer:{get:()=>buffer,set(v){if(v!==null&&!buffers.has(v))throw TypeError('AudioBuffer required');buffer=v;log.push([n.id,'buffer',digest(v)]);}},loop:{get:()=>loop,set(v){loop=v;log.push([n.id,'loop',v]);}},
   onended:{get:()=>onended,set(v){onended=v;log.push([n.id,'onended',typeof v==='function'?'fn':v]);}}});
  n.gain=param(n,'gain');n.playbackRate=param(n,'playbackRate');
  if(kind==='source')sources.push(n);
  log.push(['create',n.id]);return n;
 }
 const ctx={state:'running',clock:0,get currentTime(){return this.clock;},destination:node('destination'),sources,
  refuseNextStart(error){throwNext=error;},
  createBuffer(channels,frames,rate){const data=Array.from({length:channels},()=>new Float32Array(frames)),b={numberOfChannels:channels,length:frames,sampleRate:rate,getChannelData:i=>data[i],copyToChannel(samples,channel){data[channel].set(samples);}};buffers.add(b);return b;},
  createBufferSource(){return node('source');},createGain(){return node('gain');},createChannelSplitter(n){const s=node('split');log.push([s.id,'channels',n]);return s;},createChannelMerger(n){const m=node('merge');log.push([m.id,'inputs',n]);return m;}};
 return ctx;
}
// The two remote-object halves in one thread, as in browser-remote-objects.test.mjs.
function remotePair(){
 let worker,page,depth=0;const posted=[],counter={calls:0};
 page=createBrowserRemotePageObjects({nested:m=>worker.invoke(m),isServing:()=>depth>0,post:m=>posted.push(m),awaitEvent:()=>true});
 worker=createBrowserRemoteWorkerObjects({call:m=>{counter.calls++;globalThis.TRACE_TRIPS?.(m);depth++;try{return JSON.parse(JSON.stringify(page.handle(JSON.parse(JSON.stringify(m)))));}finally{depth--;}}});
 return{counter,root:value=>worker.proxy(page.register(value)),flush:()=>worker.flush(),deliver(){while(posted.length){worker.invoke(posted.shift());worker.flush();}}};
}
const VARIANTS={
 'reference main':{platform:referencePlatform},
 'main':{platform:createBrowserAudioPlatform},
 'reference main, no output':{platform:referencePlatform,raw:true},
 'main, no output':{platform:createBrowserAudioPlatform,raw:true},
 'reference worker':{platform:referencePlatform,remote:referenceRemoteAudio},
 'worker without page helpers':{platform:createBrowserAudioPlatform,remote:createBrowserRemoteAudioContext},
 'worker':{platform:createBrowserAudioPlatform,remote:createBrowserRemoteAudioContext,sound:true},
};
function runCase(seed,name,script=null){
 const v=VARIANTS[name],rand=random(seed),pick=a=>a[Math.floor(rand()*a.length)],log=[],page=pageContext(log);
 let pair=null,context=page;
 if(v.remote){pair=remotePair();context=v.remote(pair.root(page),v.sound?pair.root(createBrowserPageSound()):undefined);}
 const output=v.raw?null:createBrowserSoundOutput(context,{storage:{getItem:()=>null,setItem(){}}});
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),platform=v.platform(heap,output?output.context:context),s=platform.hostServices;
 const invoke=(h,slot,...args)=>s.invokeNativeSoundBuffer(h,h.field0,slot,...args),cell=()=>({value:null}),settle=()=>{pair?.flush();pair?.deliver();};
 const channels=1+Math.floor(rand()*2),bits=pick([8,16]),align=channels*bits/8,frames=4+Math.floor(rand()*40),rate=pick([11025,22050,44100]);
 s.coInitialize(null);const d=cell();s.coCreateInstance([0x46,0xd9,0xd4,0x47,0xe8,0x62,0xcf,0x11,0x93,0xbc,0x44,0x45,0x53,0x54,0,0],null,1,[0x83,0xfa,0x9a,0x27,0x81,0x49,0xce,0x11,0xa5,0x21,0,0x20,0xaf,0x0b,0xe5,0x60],d);
 const device=d.value;invoke(device,0x28,null);invoke(device,0x18,{},2);
 const format=new Uint8Array(18),fv=new DataView(format.buffer);fv.setUint16(0,1,true);fv.setUint16(2,channels,true);fv.setUint32(4,rate,true);fv.setUint32(8,rate*align,true);fv.setUint16(12,align,true);fv.setUint16(14,bits,true);
 const out=cell();invoke(device,12,{field0:20,field4:0x181e2,field8:frames*align,fieldc:0,field10:format},out,null);const buffer=out.value;
 const fill=()=>{const p1=cell(),n1=cell(),p2=cell(),n2=cell();invoke(buffer,0x2c,0,frames*align,p1,n1,p2,n2,0);const raw=heap.bytes(p1.value);for(let i=0;i<raw.length;i++)raw[i]=Math.floor(rand()*256);invoke(buffer,0x4c,p1.value,n1.value,p2.value,n2.value);};
 fill();
 const notify=cell(),event=s.createEvent(null,true,false,null);invoke(buffer,0,NOTIFY_IID,notify);invoke(notify.value,12,1,{field0:-1,field4:event});
 const destinations=output?[output.destinationFor('pets'),output.destinationFor('effects')]:[];
 const ops={
  play:()=>invoke(buffer,0x30,0,0,rand()<.4?1:0),
  stop:()=>invoke(buffer,0x48),
  volume:()=>invoke(buffer,0x3c,pick([-10000,-2000,0,-Math.floor(rand()*10000)])),
  pan:()=>invoke(buffer,0x40,pick([-10000,0,10000,Math.floor(rand()*20001)-10000])),
  frequency:()=>invoke(buffer,0x44,pick([0,100,200000,4000+Math.floor(rand()*60000)])),
  seek:()=>invoke(buffer,0x34,pick([0,Math.floor(rand()*frames*align),frames*align,-1])),
  status:()=>{const c=cell();invoke(buffer,0x24,c);return c.value;},
  end:()=>{const node=script||rand()<.75?page.sources.at(-1):pick(page.sources);if(node?.onended)node.onended.call(node,{type:'ended'});},
  refuse:()=>{page.refuseNextStart(Object.assign(Error('start refused'),{name:'InvalidStateError'}));return invoke(buffer,0x30,0,0,rand()<.5?1:0);},
  suspend:()=>{page.state='suspended';try{return invoke(buffer,0x30,0,0,0);}finally{page.state='running';}},
  interrupt:()=>{page.state='interrupted';try{return invoke(buffer,0x30,0,0,0);}finally{page.state='running';}},
  refill:fill,
  destination:()=>{if(destinations.length)platform.setDestination(buffer,pick(destinations));},
 };
 const names=Object.keys(ops),steps=[],trips={};
 for(let i=0;i<40;i++){
  if(script&&i>=script.length)break;
  const op=script?script[i]:pick(names),before=pair?.counter.calls??0;let result,error=null;
  page.clock+=rand()<.5?0:Math.floor(rand()*8)/64;
  try{result=ops[op]();}catch(e){error=`${e.name}: ${e.message}`;}
  settle();
  if(pair)(trips[op]??=[]).push(pair.counter.calls-before);
  const state=platform.inspect(buffer),signaled=s.waitForMultipleObjects(1,[event],false,0)===0;if(signaled)s.resetEvent(event);
  steps.push({op,result,error,signaled,playing:state.playing,position:state.position,refs:state.refs,format:state.format,audio:digest(state.audioBuffer),raw:[...state.raw].join(',')});
 }
 invoke(buffer,0x48);invoke(notify.value,8);invoke(buffer,8);invoke(device,8);s.coUninitialize();s.closeHandle(event);settle();
 return{log,steps,trips,diagnostics:platform.diagnostics(),heap:heap.diagnostics().allocatedBytes};
}

test('seeded buffer operations make identical page operations and state in every variant',()=>{
 const seen=new Set(),totals={};
 for(let seed=1;seed<=120;seed++){
  const reference=runCase(seed,'reference main');
  for(const name of Object.keys(VARIANTS).slice(1)){
   const r=runCase(seed,name);
   if(name.includes('no output')){const base=runCase(seed,'reference main, no output');assert.deepEqual(r.log,base.log,`${name} page log, seed ${seed}`);assert.deepEqual(r.steps,base.steps,`${name} steps, seed ${seed}`);continue;}
   assert.deepEqual(r.steps,reference.steps,`${name} steps, seed ${seed}`);
   assert.deepEqual(r.log,reference.log,`${name} page log, seed ${seed}`);
   assert.deepEqual(r.diagnostics,{interfaces:0,comInitializations:0});assert.equal(r.heap,0);
   for(const [op,list]of Object.entries(r.trips))for(const n of list)((totals[name]??={})[op]??=[]).push(n);
  }
  for(const step of reference.steps){seen.add(step.op+(step.error?' failed':''));if(step.signaled)seen.add('signaled');if(step.playing)seen.add('playing');}
  for(const entry of reference.log)seen.add(entry[1]);
 }
 // The cases reach every operation, failures, notifications and graph step.
 for(const required of ['play','stop','volume','pan','frequency','seek','end','refuse failed','suspend','interrupt','refill','refill failed','destination','signaled','playing','connect','disconnect','start','start refused','stop','onended','gain','playbackRate','buffer','loop'])
  assert.ok(seen.has(required),`cases reach ${required}`);
 // Without page helpers the worker builds the graph with the former calls,
 // less the proxy invariant reads of the context.
 for(const [op,list]of Object.entries(totals['reference worker']))list.forEach((n,i)=>assert.ok(totals['worker without page helpers'][op][i]<=n,`${op} trips without helpers`));
 // An ended source costs one page call (two the first time: the helper's method read).
 assert.ok(totals.worker.end.every(n=>n<=2)&&totals.worker.end.filter(n=>n===2).length<=120,'an ended source costs one page call');
});

test('a repeated play costs two page calls, its end one and a stop four',()=>{
 const script=['play','end','play','end','play','stop','play','end','play','stop'];
 const trips=name=>{const r=runCase(11,name,script);assert.deepEqual(r.steps.map(s=>s.error),script.map(()=>null));return r.trips;};
 const before=trips('reference worker'),after=trips('worker');
 // The first play also copies the samples to a page buffer and reads the
 // helpers' methods. A play is ready()'s one state read and the graph call;
 // a stop reads currentTime, reads and calls stop(), then disconnects.
 assert.deepEqual({play:after.play.slice(1),end:after.end.slice(1),stop:after.stop},{play:[2,2,2,2],end:[1,1],stop:[4,4]});
 assert.deepEqual({play:before.play.slice(1),end:before.end,stop:before.stop},{play:[35,35,35,35],end:[10,10,10],stop:[16,16]});
});

test('a refused start disconnects the nodes it built, in creation order',()=>{
 const log=[],page=pageContext(log);
 page.refuseNextStart(Error('no'));
 assert.throws(()=>createBrowserPageSound().start(page,null,false,1,1,page.destination,1,1,0,()=>{}),/no/);
 const created=log.filter(e=>e[0]==='create').map(e=>e[1]).slice(1);
 assert.deepEqual(log.filter(e=>e[1]==='disconnect').map(e=>e[0]),created,'source, splitter, gains and merger disconnect in creation order');
});

test('page sound helpers return the graph by copy and run ended with its source',()=>{
 const pair=remotePair(),log=[],page=pageContext(log),sound=pair.root(createBrowserPageSound()),remote=pair.root(page),seen=[];
 const ended=source=>seen.push(source);
 const before=pair.counter.calls,result=sound.start(remote,null,true,2,2,pair.root(page.destination),.5,.25,0,ended);
 assert.equal(pair.counter.calls-before,2,'the first call reads the method, later calls do not');
 assert.equal(result.length,6);assert.equal(result[5],0,'currentTime when started');
 const again=pair.counter.calls;sound.start(remote,null,false,1,1,pair.root(page.destination),1,1,0,ended);assert.equal(pair.counter.calls-again,1);
 page.sources[0].onended({type:'ended'});pair.deliver();
 assert.equal(seen.length,1);assert.equal(seen[0],result[0],'ended receives the same source proxy');
 sound.disconnect([]);const disconnects=pair.counter.calls;sound.disconnect(result.slice(0,5));assert.equal(pair.counter.calls-disconnects,1);
 assert.deepEqual(log.filter(e=>e[1]==='disconnect').map(e=>e[0]),['source1','split2','gain3','gain4','merge5']);
 assert.throws(()=>browserRemoteCopy({}),/Only arrays/);
 // The worker context reaches the page object for every operation, and its
 // reads make no proxy invariant reads of the remote object.
 const contextPair=remotePair(),target={state:'running',onstatechange:null,extra:1},context=createBrowserRemoteAudioContext(contextPair.root(target),undefined);
 let calls=contextPair.counter.calls;assert.equal(context.state,'running');assert.equal(contextPair.counter.calls-calls,1,'one page call per read');
 context.onstatechange=null;context.mark=5;contextPair.flush();assert.equal(target.mark,5);assert.ok('extra' in context);assert.ok(!('missing' in context));
 delete context.extra;contextPair.flush();assert.equal('extra' in target,false);
 assert.deepEqual(Object.keys(context),[],'no own properties, like a page AudioContext');
 const arrays=remotePair().root({handle:()=>[1,2],copy:()=>browserRemoteCopy([1,2])});
 assert.equal(Array.isArray(arrays.handle()),false,'other page arrays still cross by handle');assert.deepEqual(arrays.copy(),[1,2]);
});
