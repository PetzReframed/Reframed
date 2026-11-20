import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import * as referencePlatform from './browser-audio-platform-eighteenth-reference.js';
import * as referenceAudio from './browser-remote-audio-eighteenth-reference.js';
import * as referenceObjects from './browser-remote-objects-eighteenth-reference.js';

// Posted sound commands (eighteenth speed pass) against the former modules
// (reference copies). In the worker the page buffer, its samples, the graph
// start and its teardown are queued with the property writes and delivered
// without waiting for the page; the AudioContext state comes from a shared
// word. Seeded DirectSound buffer operations run on a logging page
// AudioContext, directly (main runtime) and through the remote-object pair
// (worker). Every variant must return the same values to native code, signal
// the same events, keep the same buffer state and make the same page
// commands in the same order. PETZ_MUTANT_WEB loads the current modules from
// another directory (mutation checks).
const WEB=process.env.PETZ_MUTANT_WEB??new URL('../../web/petz/',import.meta.url).href;
const currentPlatform=await import(WEB+'browser-audio-platform.js');
const currentAudio=await import(WEB+'browser-remote-audio.js');
const currentObjects=await import(WEB+'browser-remote-objects.js');
const {createBrowserRemoteSharedWord,createBrowserRemoteChannelBuffer}=await import(WEB+'browser-remote-channel.js');
const {createBrowserSoundOutput}=await import(WEB+'browser-sound-options.js');

const NOTIFY_IID=[0x83,0x07,0x21,0xb0,0xcd,0x89,0xd0,0x11,0xaf,0x08,0,0xa0,0xc9,0x25,0xcd,0x16];
function random(seed){return()=>{seed|=0;seed=seed+0x6d2b79f5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
const digest=data=>Array.from(data).join(',');
const bufferDigest=buffer=>buffer?Array.from({length:buffer.numberOfChannels},(_,i)=>digest(buffer.getChannelData(i))).join('|'):null;
const clone=value=>JSON.parse(JSON.stringify(value));

// Page objects: methods are shorthand (no prototype), like DOM methods. log
// receives every command; reads receives currentTime reads (not compared:
// the posted variant skips a read whose value was never used).
function pageContext(log,reads){
 let next=0,throwNext=null,state='running';const sources=[],buffers=new WeakSet(),listeners=[];
 const param=(owner,name)=>{let v=1;return{get value(){return v;},set value(x){v=x;log.push([owner.id,name,x]);}};};
 function node(kind){
  const n={id:kind+next++,connect(...a){log.push([this.id,'connect',...a.map(x=>x?.id??x)]);},disconnect(...a){log.push([this.id,'disconnect',...a]);},
   start(...a){if(throwNext){const e=throwNext;throwNext=null;log.push([this.id,'start refused',...a]);throw e;}log.push([this.id,'start',...a]);},stop(...a){log.push([this.id,'stop',...a]);}};
  let buffer=null,loop=false,onended=null;
  Object.defineProperties(n,{buffer:{get:()=>buffer,set(v){if(v!==null&&!buffers.has(v))throw TypeError('AudioBuffer required');buffer=v;log.push([n.id,'buffer',v?.id??null]);}},loop:{get:()=>loop,set(v){loop=v;log.push([n.id,'loop',v]);}},
   onended:{get:()=>onended,set(v){onended=v;log.push([n.id,'onended',typeof v==='function'?'fn':v]);}}});
  n.gain=param(n,'gain');n.playbackRate=param(n,'playbackRate');
  if(kind==='source')sources.push(n);
  log.push(['create',n.id]);return n;
 }
 const ctx={clock:0,get currentTime(){reads.push(this.clock);return this.clock;},destination:node('destination'),sources,
  get state(){return state;},
  // A statechange listener runs when the state changes (setState), or later (setState(x,false)).
  setState(value,notify=true){state=value;if(notify)for(const l of listeners)l({type:'statechange'});},
  addEventListener(type,listener){if(type==='statechange')listeners.push(listener);},
  refuseNextStart(error){throwNext=error;},
  createBuffer(channels,frames,rate){const id='audio'+next++,data=Array.from({length:channels},()=>new Float32Array(frames)),b={id,numberOfChannels:channels,length:frames,sampleRate:rate,getChannelData:i=>data[i],copyToChannel(samples,channel){data[channel].set(samples);log.push([id,'copyToChannel',channel,digest(samples)]);}};buffers.add(b);log.push(['createBuffer',id,channels,frames,rate]);return b;},
  createBufferSource(){return node('source');},createGain(){return node('gain');},createChannelSplitter(n){const s=node('split');log.push([s.id,'channels',n]);return s;},createChannelMerger(n){const m=node('merge');log.push([m.id,'inputs',n]);return m;}};
 return ctx;
}
// The two remote-object halves in one thread. With posting, flush() leaves
// its operations in the slot: the page takes them before the worker's next
// synchronous call or when the test settles (outside any call, as the
// channel's page side does), never inside one.
function remotePair(modules,{posting=false}={}){
 let worker,page,depth=0,refresh=null;const posted=[],slot=[],counter={calls:0,posts:0};
 page=modules.createBrowserRemotePageObjects({nested:m=>worker.invoke(m),isServing:()=>depth>0,post:m=>posted.push(m),awaitEvent:()=>true});
 const handle=(m,isPosted)=>{refresh?.();return page.handle(clone(m),isPosted);};
 const deliver=()=>{while(slot.length)handle(slot.shift(),true);};
 worker=modules.createBrowserRemoteWorkerObjects({call:m=>{deliver();counter.calls++;depth++;try{return clone(handle(m,false));}finally{depth--;}},post:posting?m=>{counter.posts++;slot.push(clone(m));}:null});
 return{counter,worker,setRefresh:f=>{refresh=f;},root:value=>worker.proxy(page.register(value)),
  settle(){worker.flush();deliver();while(posted.length){worker.invoke(posted.shift());worker.flush();deliver();}}};
}
const VARIANTS={
 'reference main':{platform:referencePlatform},
 'main':{platform:currentPlatform},
 'reference worker':{platform:referencePlatform,audio:referenceAudio,objects:referenceObjects},
 'worker without posting':{platform:currentPlatform,audio:currentAudio,objects:currentObjects},
 'worker':{platform:currentPlatform,audio:currentAudio,objects:currentObjects,posting:true},
};
function setup(seed,name){
 const v=VARIANTS[name],rand=random(seed),pick=a=>a[Math.floor(rand()*a.length)],log=[],reads=[],page=pageContext(log,reads);
 let pair=null,context=page;
 if(v.audio){
  pair=remotePair(v.objects,{posting:v.posting});
  const sound=pair.root(v.audio.createBrowserPageSound());
  if(v.posting){const word=createBrowserRemoteSharedWord(createBrowserRemoteChannelBuffer());pair.setRefresh(currentAudio.mirrorBrowserAudioState(page,word));context=v.audio.createBrowserRemoteAudioContext(pair.root(page),sound,{later:pair.worker.later,state:word});}
  else context=v.audio.createBrowserRemoteAudioContext(pair.root(page),sound);
 }
 const output=createBrowserSoundOutput(context,{storage:{getItem:()=>null,setItem(){}}});
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),platform=v.platform.createBrowserAudioPlatform(heap,output.context),s=platform.hostServices;
 const invoke=(h,slot,...args)=>s.invokeNativeSoundBuffer(h,h.field0,slot,...args),cell=()=>({value:null}),settle=()=>pair?.settle();
 s.coInitialize(null);const d=cell();s.coCreateInstance([0x46,0xd9,0xd4,0x47,0xe8,0x62,0xcf,0x11,0x93,0xbc,0x44,0x45,0x53,0x54,0,0],null,1,[0x83,0xfa,0x9a,0x27,0x81,0x49,0xce,0x11,0xa5,0x21,0,0x20,0xaf,0x0b,0xe5,0x60],d);
 const device=d.value;invoke(device,0x28,null);invoke(device,0x18,{},2);
 const destinations=[output.destinationFor('pets'),output.destinationFor('effects'),output.destinationFor('ambience')];
 // A secondary buffer as InitDSBuffer431f40 makes one: create, fill, volume, pan, frequency, notification.
 function create(){
  const channels=1+Math.floor(rand()*2),bits=pick([8,16]),align=channels*bits/8,frames=4+Math.floor(rand()*40),rate=pick([11025,22050,44100]);
  const format=new Uint8Array(18),fv=new DataView(format.buffer);fv.setUint16(0,1,true);fv.setUint16(2,channels,true);fv.setUint32(4,rate,true);fv.setUint32(8,rate*align,true);fv.setUint16(12,align,true);fv.setUint16(14,bits,true);
  const out=cell();invoke(device,12,{field0:20,field4:0x181e2,field8:frames*align,fieldc:0,field10:format},out,null);const buffer=out.value;
  const b={buffer,frames,align,event:s.createEvent(null,true,false,null),notify:null};
  b.fill=()=>{const p1=cell(),n1=cell(),p2=cell(),n2=cell();invoke(buffer,0x2c,0,frames*align,p1,n1,p2,n2,0);const raw=heap.bytes(p1.value);for(let i=0;i<raw.length;i++)raw[i]=Math.floor(rand()*256);invoke(buffer,0x4c,p1.value,n1.value,p2.value,n2.value);};
  b.fill();invoke(buffer,0x3c,-Math.floor(rand()*3000));invoke(buffer,0x40,Math.floor(rand()*2001)-1000);invoke(buffer,0x44,pick([0,rate,22050]));
  const notify=cell();invoke(buffer,0,NOTIFY_IID,notify);invoke(notify.value,12,1,{field0:-1,field4:b.event});b.notify=notify.value;
  return b;
 }
 function release(b){invoke(b.buffer,0x48);invoke(b.notify,8);invoke(b.buffer,8);s.closeHandle(b.event);}
 return{v,rand,pick,log,reads,page,pair,platform,s,invoke,cell,settle,device,destinations,create,release};
}
function runCase(seed,name,script=null){
 const c=setup(seed,name),{rand,pick,page,pair,platform,s,invoke,cell,settle,destinations}=c;
 const live=[c.create(),c.create()];let current=live[0];
 const ops={
  play:()=>invoke(current.buffer,0x30,0,0,rand()<.4?1:0),
  stop:()=>invoke(current.buffer,0x48),
  volume:()=>invoke(current.buffer,0x3c,pick([-10000,-2000,0,-Math.floor(rand()*10000)])),
  pan:()=>invoke(current.buffer,0x40,pick([-10000,0,10000,Math.floor(rand()*20001)-10000])),
  frequency:()=>invoke(current.buffer,0x44,pick([0,100,200000,4000+Math.floor(rand()*60000)])),
  seek:()=>invoke(current.buffer,0x34,pick([0,Math.floor(rand()*current.frames*current.align),current.frames*current.align,-1])),
  status:()=>{const out=cell();invoke(current.buffer,0x24,out);return out.value;},
  end:()=>{const node=script||rand()<.75?page.sources.at(-1):pick(page.sources);if(node?.onended)node.onended.call(node,{type:'ended'});},
  suspend:()=>{page.setState('suspended');try{return invoke(current.buffer,0x30,0,0,0);}finally{page.setState('running');}},
  interrupt:()=>{page.setState('interrupted');try{return invoke(current.buffer,0x30,0,0,0);}finally{page.setState('running');}},
  close:()=>{page.setState('closed');try{return invoke(current.buffer,0x30,0,0,1);}finally{page.setState('running');}},
  refill:()=>current.fill(),
  destination:()=>platform.setDestination(current.buffer,pick(destinations)),
  // FindBufferToUse432450 evicts: Stop, Release, then a new buffer is made.
  replace:()=>{const index=live.indexOf(current);c.release(current);current=live[index]=c.create();},
  other:()=>{current=live[(live.indexOf(current)+1)%live.length];},
  // Two sounds started in one update, then a status poll (the footstep and the mixer's next scan).
  burst:()=>{const a=invoke(live[0].buffer,0x30,0,0,0),b=invoke(live[1].buffer,0x30,0,0,0),out=cell();invoke(live[0].buffer,0x24,out);return[a,b,out.value];},
 };
 const names=Object.keys(ops),steps=[],trips={};
 for(let i=0;i<48;i++){
  if(script&&i>=script.length)break;
  const op=script?script[i]:pick(names),before={...pair?.counter};let result,error=null;
  page.clock+=rand()<.5?0:Math.floor(rand()*8)/64;
  try{result=ops[op]();}catch(e){error=`${e.name}: ${e.message}`;}
  settle();
  if(pair)(trips[op]??=[]).push([pair.counter.calls-before.calls,pair.counter.posts-before.posts]);
  const row={op,result,error};
  for(const [index,b]of live.entries()){const state=platform.inspect(b.buffer),signaled=s.waitForMultipleObjects(1,[b.event],false,0)===0;if(signaled)s.resetEvent(b.event);Object.assign(row,{[`signaled${index}`]:signaled,[`playing${index}`]:state.playing,[`position${index}`]:state.position,[`refs${index}`]:state.refs,[`format${index}`]:state.format,[`audio${index}`]:bufferDigest(state.audioBuffer),[`raw${index}`]:digest(state.raw)});}
  settle();steps.push(row);
 }
 for(const b of live)c.release(b);invoke(c.device,8);s.coUninitialize();settle();
 return{log:c.log,reads:c.reads.length,steps,trips,diagnostics:platform.diagnostics()};
}

test('seeded buffer operations return the same values and make the same page commands in every variant',()=>{
 const seen=new Set(),totals={};
 for(let seed=1;seed<=160;seed++){
  // The main runtime writes samples into the page buffer; the worker copies them.
  const reference=runCase(seed,'reference main'),referenceWorker=runCase(seed,'reference worker');
  assert.deepEqual(referenceWorker.steps,reference.steps,`reference worker steps, seed ${seed}`);
  for(const name of ['main','worker without posting','worker']){
   const r=runCase(seed,name),base=name==='main'?reference:referenceWorker;
   assert.deepEqual(r.steps,reference.steps,`${name} steps, seed ${seed}`);
   assert.deepEqual(r.log,base.log,`${name} page commands, seed ${seed}`);
   assert.deepEqual(r.diagnostics,{interfaces:0,comInitializations:0});
   for(const [op,list]of Object.entries(r.trips))for(const n of list)((totals[name]??={})[op]??=[]).push(n);
  }
  for(const step of reference.steps){seen.add(step.op+(step.error?' failed':''));if(step.signaled0||step.signaled1)seen.add('signaled');if(step.playing0||step.playing1)seen.add('playing');}
  for(const entry of referenceWorker.log)seen.add(entry[0]==='createBuffer'?'createBuffer':entry[1]);
 }
 for(const required of ['play','stop','volume','pan','frequency','seek','status','end','suspend','interrupt','close failed','refill','refill failed','destination','replace','other','burst','signaled','playing','connect','disconnect','start','stop','onended','gain','playbackRate','buffer','loop','createBuffer','copyToChannel'])
  assert.ok(seen.has(required),`cases reach ${required}`);
 // Posted: a play, a burst and a graph's end wait for no page call (a
 // replacement does when it stops a playing buffer: Stop reads the clock).
 for(const op of ['play','burst','end','close'])assert.ok(totals.worker[op].every(([calls])=>calls===0),`${op} makes no synchronous page call`);
 for(const op of ['suspend','interrupt'])assert.ok(totals.worker[op].every(([calls])=>calls===0),`${op} uses the mirrored open state without a page call`);
 for(const op of ['play','burst','end'])assert.ok(totals['worker without posting'][op].some(([calls])=>calls>0),`${op} waited for the page before`);
});

test('a play, its end and a replacement are posted; a stop still reads the clock',()=>{
 const script=['play','end','play','end','play','stop','play','end','replace','play','stop','frequency','play','frequency'];
 const run=name=>{const r=runCase(11,name,script);assert.deepEqual(r.steps.map(s=>s.error),script.map(()=>null));return r;};
 const before=run('reference worker'),after=run('worker');
 assert.deepEqual(after.steps,before.steps);assert.deepEqual(after.log,before.log);
 const calls=trips=>Object.fromEntries(Object.entries(trips).map(([op,list])=>[op,list.map(([n])=>n)]));
 // Before: a play read the state twice and called the graph helper (a new
 // buffer's first play also made its page buffer and read the helper methods);
 // an end disconnected; a new buffer's SetFrequency read the clock.
 assert.deepEqual(calls(before.trips),{play:[9,3,3,3,6,3],end:[2,1,1],stop:[4,4],replace:[1],frequency:[1,4]});
 // After: a stop reads currentTime and calls stop() (the start time was read
 // once, by the test's inspection); SetFrequency reads the clock only while
 // the buffer plays. Each play and end is one posted message.
 assert.deepEqual(calls(after.trips),{play:[0,0,0,0,0,0],end:[0,0,0],stop:[3,3],replace:[0],frequency:[0,3]});
 assert.ok(after.trips.play.every(([,posts])=>posts===1)&&after.trips.end.every(([,posts])=>posts===1));
 assert.ok(after.reads<before.reads,'the unused SetFrequency read is gone');
});

// A failed start is reported like a failed queued write: by the synchronous
// call that carries it, or, posted at the end of a task, as a worker error in
// the following task (the former end-of-task flush threw it then). Either way
// the application fails, as when Play threw.
test('a refused start is reported by the call that carries it or after the task',()=>{
 const refused=e=>e.name==='InvalidStateError'&&e.message==='start refused';
 for(const name of ['reference worker','worker'])for(const carried of [false,true]){
  const c=setup(5,name),b=c.create();c.settle();
  c.page.refuseNextStart(Object.assign(Error('start refused'),{name:'InvalidStateError'}));
  let thrown=null;try{c.invoke(b.buffer,0x30,0,0,0);}catch(e){thrown=e;}
  if(name==='reference worker'){assert.ok(refused(thrown));continue;}
  assert.equal(thrown,null,'Play returned before the page ran the start');
  if(carried)assert.throws(()=>c.invoke(b.buffer,0x48),refused,'the next page call reports it');
  else assert.throws(()=>c.settle(),refused,'posted: reported in the next worker task');
  assert.deepEqual(c.log.filter(e=>e[1]==='start refused'||e[1]==='disconnect').map(e=>e[1]),['start refused','disconnect','disconnect','disconnect','disconnect','disconnect']);
 }
});

test('the shared state word follows the page state; a page call refreshes it before its statechange event',()=>{
 const c=setup(7,'worker'),b=c.create();c.settle();
 assert.equal(c.invoke(b.buffer,0x30,0,0,1),0);
 c.page.setState('closed',false);
 // Before any statechange event or page call the worker still sees running;
 // the reference worker would wait for the page and see closed. Either is a
 // possible order of the page's state change and the worker's Play.
 c.invoke(b.buffer,0x30,0,0,1);
 c.invoke(b.buffer,0x48);
 assert.throws(()=>c.invoke(b.buffer,0x30,0,0,1),/open AudioContext/,'the stop read refreshed the word');
 c.page.setState('interrupted');
 const calls=c.pair.counter.calls;assert.equal(c.invoke(b.buffer,0x30,0,0,1),0);
 assert.equal(c.pair.counter.calls-calls,0,'interrupted remains an open state without a startRendering probe');
 c.page.setState('custom');
 const custom=c.pair.counter.calls;assert.throws(()=>c.invoke(b.buffer,0x30,0,0,1),/known open AudioContext state/);
 assert.equal(c.pair.counter.calls-custom,2,'an unlisted state is read from the page (once per ready())');
});

test('later results keep identity, are released and report their page errors',()=>{
 const pair=remotePair(currentObjects,{posting:true}),made=[];
 const page={make(n){const o={n};made.push(o);return o;},many(n){return Array.from({length:n},(_,i)=>({i}));},echo(x){return x;},fail(){throw RangeError('no');},plain(){return 5;}};
 const remote=pair.root(page);
 const one=pair.worker.later(remote,'make',[3],1),[a,b2]=pair.worker.later(remote,'many',[2],2);
 assert.equal(pair.counter.calls+pair.counter.posts,0,'nothing reaches the page yet');
 assert.equal(one.n,3,'a read after the later call sees its result');assert.equal(pair.counter.calls,1);
 assert.equal(remote.echo(one),one,'the page sends it back as the same proxy');assert.equal(remote.echo(b2).i,1);assert.equal(a.i,0);
 assert.equal(pair.worker.later(remote,'echo',[7]),undefined);
 pair.worker.later(remote,'fail',[]);assert.throws(()=>pair.settle(),e=>e.name==='RangeError'&&e.message==='no','a posted failure is thrown in a worker task');assert.equal(pair.counter.posts,1,'end-of-task operations are posted');
 assert.equal(remote.echo(1),1,'and not again by the next call');
 pair.worker.later(remote,'fail',[]);assert.throws(()=>remote.echo(1),/no/,'a carried failure is thrown by its call');
 pair.worker.later(remote,'plain',[],1);assert.throws(()=>remote.echo(1),/must return page objects/);
 assert.throws(()=>pair.worker.later({},'make',[]),/page receiver/);
 // Releases: a result the page never sent back is dropped by the worker's
 // release; one it sent again meanwhile (b2: twice) is kept.
 const pageObjects=currentObjects.createBrowserRemotePageObjects({nested(){},isServing:()=>false,post(){},awaitEvent:()=>true}),holder={make:()=>({}),many:()=>[{},{}],echo:x=>x};
 const workerObjects=currentObjects.createBrowserRemoteWorkerObjects({call:m=>clone(pageObjects.handle(clone(m)))}),h=workerObjects.proxy(pageObjects.register(holder));
 const kept=workerObjects.later(h,'make',[],1),[x,y]=workerObjects.later(h,'many',[],2);workerObjects.flush();
 const [keptId,xId,yId]=[kept,x,y].map(workerObjects.handleOf);assert.ok(keptId<0&&xId<0&&yId<0);
 h.echo(y);pageObjects.handle({o:[{d:keptId,n:1},{d:yId,n:1}]});
 assert.throws(()=>pageObjects.object(keptId),/Released/);assert.equal(pageObjects.object(yId),pageObjects.object(yId),'sent again: kept');
 pageObjects.handle({o:[{d:yId,n:1}]});assert.throws(()=>pageObjects.object(yId),/Released/);assert.ok(pageObjects.object(xId));
});

// The channel itself, across a real worker thread: posted messages and calls
// reach the page in the order the worker made them, none is answered or lost,
// a post inside a nested call is a call, and the page runs posted messages
// outside any worker call. The last posts are drained before the worker's
// following postMessage message.
const {Worker}=await import('node:worker_threads');
const currentChannel=await import(WEB+'browser-remote-channel.js'),{createBrowserRemotePageChannel}=currentChannel;
const channelSource=`
const {parentPort,workerData}=require('node:worker_threads');
import(${JSON.stringify(WEB+'browser-remote-channel.js')}).then(({createBrowserRemoteWorkerChannel})=>{
 let channel;
 channel=createBrowserRemoteWorkerChannel(workerData,{poke:()=>parentPort.postMessage('poke'),handle:request=>{channel.post({inner:request.double});return request.double*2;}});
 const replies=[];
 for(let n=0;n<600;n++){
  if(n%3===0||n%7===0)channel.post({n,pad:'x'.repeat(n%5*4000)});
  else replies.push([n,channel.call({n,nest:n===302})]);
 }
 channel.post({n:600});
 parentPort.postMessage({replies});
});`;
test('posted messages keep their order with calls and are drained before later worker messages',async()=>{
 const buffer=createBrowserRemoteChannelBuffer(),seen=[];let page;
 page=createBrowserRemotePageChannel(buffer,{handle:(request,posted=false)=>{
  seen.push({n:request.n??null,inner:request.inner??null,posted,serving:page.serving});
  if(posted)return undefined;
  return request.nest?page.nested({double:21}):request.n+1;
 }});
 const worker=new Worker(channelSource,{eval:true,workerData:buffer});
 try{
  const result=await new Promise((resolve,reject)=>{
   worker.on('error',reject);
   worker.on('message',message=>{if(message==='poke'){page.serve();return;}page.drain();resolve(message);});
  });
  const expected=[];
  for(let n=0;n<600;n++){const post=n%3===0||n%7===0;expected.push({n,inner:null,posted:post,serving:!post});if(n===302)expected.push({n:null,inner:21,posted:false,serving:true});}
  expected.push({n:600,inner:null,posted:true,serving:false});
  assert.deepEqual(seen,expected);
  for(const [n,value]of result.replies)assert.equal(value,n===302?42:n+1);
 }finally{await worker.terminate();}
});

test('drain runs a posted message before the page goes on',()=>{
 const buffer=createBrowserRemoteChannelBuffer(),seen=[];
 const page=createBrowserRemotePageChannel(buffer,{handle:(request,posted)=>{seen.push([request.n,posted]);}});
 const worker=currentChannel.createBrowserRemoteWorkerChannel(buffer,{poke(){},handle(){}});
 worker.post({n:1});page.drain();
 assert.deepEqual(seen,[[1,true]],'taken without a turn of the event loop');
});
