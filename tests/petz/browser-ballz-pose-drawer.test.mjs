import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserBallzPoseDrawer} from '../../web/petz/browser-ballz-pose-drawer.js';
import {BallzPoseMissing,BallzPoseUnsupported,ballzPoseMatchesNative} from '../../web/petz/browser-ballz-pose-replica.js';

// The pose drawing worker's order of work and its answers, with a replica that draws what the test says.
function fixture(render=(job,t)=>({left:1,top:2,width:1,height:1,pixels:Uint8Array.of(job.pet,job.sequence,Math.round(t*3)),mask:Uint8Array.of(1)}),onGame=null){
 const game=[],page=[],turns=[],learned=[],drawn=[];let now=0;
 const drawer=createBrowserBallzPoseDrawer({toGame:message=>{game.push(message);onGame?.(message);},toPage:message=>page.push(message),now:()=>now,defer:fn=>turns.push(fn),
  createReplica:()=>({learn:news=>learned.push(news),render(job,t){drawn.push(`${job.pet}:${job.sequence}@${Math.round(t*3)}`);return render(job,t);}})});
 const job=(pet,sequence,extra={})=>({k:'job',pet,sequence,phases:[1/3,2/3],buffer:new ArrayBuffer(4),globals:{},learned:{added:[],named:[],upTo:[0,0]},verify:null,...extra});
 const run=()=>{while(turns.length)turns.shift()();};
 return{drawer,game,page,turns,learned,drawn,job,run,at:value=>{now=value;},kinds:()=>game.map(m=>m.k)};
}

test('every waiting pet\'s first phase is drawn before any second phase, each pose posted as it is done',()=>{
 const f=fixture();f.drawer.receive(f.job(1,5));f.drawer.receive(f.job(2,9));f.run();
 assert.deepEqual(f.drawn,['1:5@1','2:9@1','1:5@2','2:9@2']);
 assert.deepEqual(f.page.map(m=>[m.k,m.pet,m.sequence,Math.round(m.t*3),m.left,m.top]),[['pose',1,5,1,1,2],['pose',2,9,1,1,2],['pose',1,5,2,1,2],['pose',2,9,2,1,2]]);
 assert.deepEqual(f.kinds(),['recycle','recycle'],'each job\'s buffer goes back once');
 assert.deepEqual(f.drawer.stats(),{jobs:2,poses:4,dropped:0,stale:0,learning:0,needs:0,unsupported:0,mismatches:0,verified:0,pets:2,queued:0});
});

test('worker endpoint references survive superseded draws and recover after a missed job or forget',()=>{
 const f=fixture(job=>({left:0,top:0,width:1,height:1,
  pixels:Uint8Array.of(job.a.frame[0],job.a.points[0],job.b.points[0]),mask:Uint8Array.of(1)}));
 const endpoint=n=>({frame:Uint8Array.of(n),points:Uint8Array.of(n+20)});
 const send=(sequence,delta)=>f.drawer.receive(f.job(1,sequence,{phases:[0.5],keepEndpoint:true,
  a:delta?{}:endpoint(sequence-1),aFrom:delta?sequence-1:undefined,b:endpoint(sequence)}));
 send(1,false);send(2,true);f.run();
 send(4,true);send(5,true);f.run();
 f.drawer.receive({k:'forget',pet:1});
 send(6,true);f.run();send(7,true);f.run();
 assert.deepEqual(f.page.map(m=>[m.sequence,...m.pixels]),[[2,1,21,22],[5,4,24,25],[7,6,26,27]]);
 assert.equal(f.game.filter(m=>m.k==='recycle').length,6);
});

test('worker layout references preserve changed and superseded layouts and return every packet after gaps or forget',()=>{
 const f=fixture(job=>({left:0,top:0,width:1,height:1,pixels:Uint8Array.of(job.layout[0],new Uint8Array(job.buffer)[0],0),mask:Uint8Array.of(1)}));
 const jobs=[];
 function send(sequence,value){
  const layout=value===undefined?{layoutFrom:sequence-1}:{keepLayout:true,layout:Int32Array.of(value,0,0,1)};
  const job=f.job(1,sequence,{keepEndpoint:true,b:{},...layout,phases:[0.5]});
  new Uint8Array(job.buffer)[0]=100+sequence;jobs.push(job);f.drawer.receive(job);
 }
 send(1,15);send(2);f.run();
 send(3,29);send(4);f.run();
 send(6);f.run();send(7,41);f.run();
 f.drawer.receive({k:'forget',pet:1});
 send(8);f.run();send(9,52);send(10);f.run();
 assert.deepEqual(f.page.map(job=>[job.sequence,...job.pixels]),[[2,15,102,0],[4,29,104,0],[7,41,107,0],[10,52,110,0]]);
 assert.deepEqual(f.game.filter(m=>m.k==='layoutMissing').map(m=>m.pet),[1,1]);
 for(const job of jobs)assert.equal(released(f,job),1);
});

test('incoming pose jobs and forget avoid replacement queue arrays',()=>{
 const f=fixture(),jobs=[f.job(1,1),f.job(2,1),f.job(1,2),f.job(3,1,{phases:[]})];
 let filters=0;const filter=Array.prototype.filter;
 // Only the synchronous receive calls are measured. No replica answer or draw runs here.
 Array.prototype.filter=function(...args){filters++;return filter.apply(this,args);};
 try{for(const job of jobs)f.drawer.receive(job);f.drawer.receive({k:'forget',pet:2});}
 finally{Array.prototype.filter=filter;}
 assert.equal(filters,0);assert.equal(f.drawer.stats().dropped,2);f.run();
 assert.deepEqual(f.drawn,['1:2@1','1:2@2']);for(const job of jobs)assert.equal(released(f,job),1);
});

for(const action of ['replace','forget'])test('incoming pose '+action+' keeps nested receives during recycle',()=>{
 const f=fixture(undefined,message=>{
  if(message.buffer===old.buffer){f.drawer.receive(other);f.drawer.receive(newest);}
 });
 const old=f.job(1,1),replacement=f.job(1,2),other=f.job(2,1),newest=f.job(1,3);
 f.drawer.receive(old);
 f.drawer.receive(action==='replace'?replacement:{k:'forget',pet:1});
 f.run();
 assert.deepEqual(f.drawn,['2:1@1','1:3@1','2:1@2','1:3@2']);
 for(const job of [old,other,newest])assert.equal(released(f,job),1);
 assert.equal(released(f,replacement),Number(action==='replace'));
 assert.equal(f.drawer.stats().queued,0);
});

test('incoming pose replacement forgotten during recycle returns both buffers without publishing',()=>{
 const f=fixture(undefined,message=>{if(message.buffer===first.buffer)f.drawer.receive({k:'forget',pet:1});});
 const first=f.job(1,1),next=f.job(1,2);f.drawer.receive(first);f.drawer.receive(next);f.run();
 assert.equal(f.drawer.stats().pets,0);assert.equal(f.drawer.stats().queued,0);
 assert.deepEqual(f.drawn,[]);assert.equal(released(f,first),1);assert.equal(released(f,next),1);
});

test('worker phase dequeue preserves pet priority without allocating a removed-task array',()=>{
 const f=fixture(),jobs=[f.job(1,5),f.job(2,6),f.job(3,7)];
 for(const job of jobs)f.drawer.receive(job);
 const splice=Array.prototype.splice;let removedArrays=0;
 Array.prototype.splice=function(...args){
  const removed=splice.apply(this,args);
  if(removed.length===1&&jobs.includes(removed[0]?.job))removedArrays++;
  return removed;
 };
 try{f.run();}finally{Array.prototype.splice=splice;}
 assert.deepEqual(f.drawn,['1:5@1','2:6@1','3:7@1','1:5@2','2:6@2','3:7@2']);
 assert.deepEqual(f.page.map(p=>Array.from(p.pixels)),[[1,5,1],[2,6,1],[3,7,1],[1,5,2],[2,6,2],[3,7,2]]);
 assert.deepEqual(f.game.map(m=>jobs.findIndex(j=>j.buffer===m.buffer)),[0,1,2]);
 assert.equal(removedArrays,0);
});

test('worker phase dequeue accepts a replacement synchronously during recycle',()=>{
 const f=fixture(undefined,message=>{
  if(message.buffer===first.buffer)f.drawer.receive(replacement);
 });
 const first=f.job(1,1),old=f.job(2,2),replacement=f.job(2,3);
 f.drawer.receive(first);f.drawer.receive(old);f.run();
 assert.deepEqual(f.drawn,['1:1@1','2:2@1','1:1@2','2:3@1','2:3@2']);
 assert.equal(f.game.length,3);
 assert.equal(f.game[0].buffer,first.buffer);assert.equal(f.game[1].buffer,old.buffer);assert.equal(f.game[2].buffer,replacement.buffer);
 assert.equal(f.drawer.stats().dropped,1);
 assert.equal(f.drawer.stats().queued,0);
});

test('the pose worker enqueues 40 and 60 FPS phases without traversing intermediate task arrays',()=>{
 const f=fixture(),verify={area:{left:1,top:2,width:1,height:1},under:Uint8Array.of(0,0,0),native:Uint8Array.of(2,6,3)};
 const first=f.job(1,5,{phases:[1/2]}),second=f.job(2,6,{verify}),empty=f.job(3,7,{phases:[]});
 const iterator=Array.prototype[Symbol.iterator];let passes=0;
 Array.prototype[Symbol.iterator]=function(){
  const job=this[0]?.job;
  if(job===first||job===second)passes++;
  return iterator.call(this);
 };
 try{f.drawer.receive(first);f.drawer.receive(second);f.drawer.receive(empty);}
 finally{Array.prototype[Symbol.iterator]=iterator;}
 assert.equal(f.drawer.stats().queued,4);
 assert.equal(f.game[0].buffer,empty.buffer);
 first.phases[0]=0;second.phases.length=0;
 f.run();
 assert.deepEqual(f.drawn,['2:6@3','1:5@2','2:6@1','2:6@2']);
 assert.deepEqual(f.page.map(p=>[p.pet,p.t,...p.pixels]),[[1,1/2,1,5,2],[2,1/3,2,6,1],[2,2/3,2,6,2]]);
 assert.deepEqual(f.kinds(),['recycle','verified','recycle','recycle']);
 assert.equal(passes,0,'task records go directly into the scheduling queue');
});

test('a job that arrives between two draws is seen, and a pet\'s next job replaces its earlier one',()=>{
 const f=fixture();f.drawer.receive(f.job(1,5));
 f.turns.shift()();assert.deepEqual(f.drawn,['1:5@1']);
 f.drawer.receive(f.job(1,6));f.run();
 assert.deepEqual(f.drawn,['1:5@1','1:6@1','1:6@2'],'the second phase of the replaced job is not drawn');
 assert.equal(f.drawer.stats().dropped,1);assert.deepEqual(f.kinds(),['recycle','recycle']);
});

test('a job whose frame is no longer showing is dropped',()=>{
 const f=fixture();f.drawer.receive(f.job(1,5));f.at(151);f.run();
 assert.deepEqual(f.drawn,[]);assert.equal(f.page.length,0);assert.equal(f.drawer.stats().stale,2);assert.deepEqual(f.kinds(),['recycle']);
});

test('a missing word is asked for, the draw is tried again with each answer, and that job gives no pose',()=>{
 const known=new Set(),f=fixture((job,t)=>{for(const token of [0x80000010,'global662cd8'])if(!known.has(token))throw new BallzPoseMissing(typeof token==='number'?'token':'global',token);return {left:0,top:0,width:1,height:1,pixels:Uint8Array.of(1,1,1),mask:Uint8Array.of(1)};});
 const first=f.job(1,5);f.drawer.receive(first);f.run();
 assert.deepEqual(f.game,[{k:'need',pet:1,tokens:[0x80000010]}]);assert.equal(f.page.length,0);
 known.add(0x80000010);f.drawer.receive({k:'answer',pet:1,added:[{id:4,kind:'heap',length:8}],named:[{token:0x80000010,node:4,offset:0,length:8}],upTo:[1,1],globals:{}});
 assert.deepEqual(f.game.at(-1),{k:'need',pet:1,globals:['global662cd8']});
 known.add('global662cd8');f.drawer.receive({k:'answer',pet:1,added:[],named:[],upTo:[1,1],globals:{global662cd8:7}});
 assert.equal(first.globals.global662cd8,7,'the global joins the job being studied');
 assert.deepEqual(f.kinds(),['need','need','learned','recycle']);assert.equal(f.page.length,0,'the job that had to ask gives no pose');
 // A job whose bytes were taken before the answers only teaches; the next one is drawn.
 f.drawer.receive(f.job(1,6));f.run();assert.equal(f.page.length,0);assert.deepEqual(f.kinds().slice(-2),['learned','recycle']);
 f.drawer.receive(f.job(1,7,{learned:{added:[],named:[],upTo:[1,1]}}));f.run();assert.equal(f.page.length,2);
 assert.equal(f.drawer.stats().needs,2);
});

test('an answer that brings nothing new ends the study until the pet\'s next job',()=>{
 const f=fixture(()=>{throw new BallzPoseMissing('token',0x80000020);});
 f.drawer.receive(f.job(1,5));f.run();f.drawer.receive({k:'answer',pet:1,added:[],named:[{token:0x80000020,refused:true,retry:true}],upTo:[0,1],globals:{}});
 assert.deepEqual(f.kinds(),['need','recycle']);
});

test('a draw the replica cannot do is reported and gives no pose',()=>{
 const f=fixture(()=>{throw new BallzPoseUnsupported('a sprite or surface virtual');});
 f.drawer.receive(f.job(3,1));f.run();
 assert.deepEqual(f.game.map(m=>[m.k,m.pet]),[['unsupported',3],['recycle',undefined]]);assert.match(f.game[0].reason,/sprite or surface virtual/);assert.equal(f.page.length,0);
});

test('a job with verify draws the published pose first and gives poses only when it equals the native pixels',()=>{
 const area={left:1,top:2,width:1,height:1},verify={area,under:Uint8Array.of(9,9,9),native:Uint8Array.of(4,5,6)};
 const good=fixture((job,t)=>({...area,pixels:t===1?Uint8Array.of(4,5,6):Uint8Array.of(7,7,7),mask:Uint8Array.of(1)}));
 good.drawer.receive(good.job(1,5,{verify}));good.run();
 assert.deepEqual(good.drawn,['1:5@3','1:5@1','1:5@2']);assert.deepEqual(good.kinds(),['verified','recycle']);assert.equal(good.page.length,2);
 assert.deepEqual(good.game[0],{k:'verified',pet:1,sequence:5},'the report names the job compared');
 good.drawer.receive(good.job(1,6,{phases:[],verify}));
 assert.equal(good.turns.length,1);good.run();
 assert.deepEqual(good.game.at(-2),{k:'verified',pet:1,sequence:6});
 assert.equal(good.page.length,2,'a verification-only job does not publish another pose');
 const bad=fixture(()=>({...area,pixels:Uint8Array.of(4,5,7),mask:Uint8Array.of(1)}));
 bad.drawer.receive(bad.job(1,5,{verify}));bad.run();
 assert.deepEqual(bad.kinds(),['mismatch','recycle']);assert.equal(bad.page.length,0);assert.equal(bad.drawer.stats().mismatches,1);
});

test('a job that waits while an answer teaches the replica only teaches: nothing is drawn from a copy it has no bytes for',()=>{
 const area={left:1,top:2,width:1,height:1},verify={area,under:Uint8Array.of(9,9,9),native:Uint8Array.of(4,5,6)};
 const answer=()=>({k:'answer',pet:1,added:[{id:4,kind:'heap',length:8,bytes:new Uint8Array(8)}],named:[{token:0x80000010,node:4,offset:0,length:8}],upTo:[1,1],globals:{}});
 for(const check of [verify,null]){
  // This replica's picture is the native one only when the job has bytes for every copy the replica holds: a copy
  // that came with an answer after the job's bytes were taken has the answer's bytes, of a later moment.
  let f=null;f=fixture(job=>({...area,pixels:Uint8Array.of(4,5,f.learned.some(news=>news.upTo[0]>job.learned.upTo[0])?7:6),mask:Uint8Array.of(1)}));
  // The game posted the job, then heard an earlier question and answered: the drawer finds both before it draws.
  f.drawer.receive(f.job(1,5,{verify:check}));f.drawer.receive(answer());f.run();
  assert.equal(f.page.length,0,'no pose from the job that waited');assert.deepEqual(f.kinds(),['learned','recycle'],'and no comparison: it taught');
  assert.equal(f.drawer.stats().mismatches,0);assert.equal(f.drawer.stats().learning,1);
  f.drawer.receive(f.job(1,6,{verify:check,learned:{added:[],named:[],upTo:[1,1]}}));f.run();
  assert.deepEqual(f.page.map(m=>[m.sequence,m.pixels[2]]),[[6,6],[6,6]],'the next job, taken after the answer, is drawn');
  assert.equal(f.drawer.stats().verified,check?1:0);
 }
});

test('after a published pose differed the replica draws nothing more: the pet\'s jobs on their way give no pose',()=>{
 const area={left:1,top:2,width:1,height:1},verify={area,under:Uint8Array.of(9,9,9),native:Uint8Array.of(4,5,6)};
 const f=fixture(()=>({...area,pixels:Uint8Array.of(4,5,7),mask:Uint8Array.of(1)}));
 f.drawer.receive(f.job(1,5,{verify}));f.run();
 assert.deepEqual(f.kinds(),['mismatch','recycle']);assert.equal(f.page.length,0,'the job that failed gives no pose');
 // Jobs the game posted before it heard of the difference, and another pet's.
 f.drawer.receive(f.job(1,6));f.drawer.receive(f.job(2,1));f.drawer.receive(f.job(1,7,{verify}));f.run();
 assert.deepEqual(f.drawn,['1:5@3','2:1@1','2:1@2'],'nothing of that pet is drawn after the comparison that failed');
 assert.deepEqual(f.page.map(m=>m.pet),[2,2]);assert.equal(f.drawer.stats().mismatches,1,'the difference is reported once');
 assert.deepEqual(f.kinds(),['mismatch','recycle','recycle','recycle','recycle'],'every buffer goes back');
 f.drawer.receive({k:'forget',pet:1});assert.equal(f.drawer.stats().pets,1,'the game\'s forget discards the replica');
});

test('forget discards a pet and its waiting work',()=>{
 const f=fixture();f.drawer.receive(f.job(1,5));f.drawer.receive({k:'forget',pet:1});f.run();
 assert.deepEqual(f.drawn,[]);assert.equal(f.drawer.stats().pets,0);assert.deepEqual(f.kinds(),['recycle']);
});

test('a published pose matches the native draw when written pixels have its colours and the rest kept the underlay',()=>{
 const area={left:3,top:4,width:2,height:1},under=Uint8Array.of(1,1,1,2,2,2),native=Uint8Array.of(1,1,1,8,8,8);
 const output=(pixels,mask,over={})=>({...area,...over,pixels:Uint8Array.from(pixels),mask:Uint8Array.from(mask)});
 assert.equal(ballzPoseMatchesNative(output([0,0,0,8,8,8],[0,1]),area,under,native),true);
 assert.equal(ballzPoseMatchesNative(output([1,1,1,8,8,8],[1,1]),area,under,native),true,'a written pixel may have the underlay\'s colour');
 assert.equal(ballzPoseMatchesNative(output([0,0,0,8,8,7],[0,1]),area,under,native),false,'a wrong colour');
 assert.equal(ballzPoseMatchesNative(output([0,0,0,0,0,0],[0,0]),area,under,native),false,'a pixel the native draw wrote is missing');
 assert.equal(ballzPoseMatchesNative(output([0,0,0,8,8,8],[0,1],{left:2}),area,under,native),false,'another rectangle');
 assert.equal(ballzPoseMatchesNative(null,area,under,native),false);
});

// Observe only the drawer's pet holder, with unchanged Map behavior and no GC
// assumptions. A completed job owns more than its recycled main buffer: frame,
// verification and learned-byte arrays must lose this remaining root too.
function observePetJobs(work){
 const set=Map.prototype.set,owners=new Map();
 Map.prototype.set=function(key,value){
  if(Number.isInteger(key)&&value?.replica&&Array.isArray(value.have)&&Object.hasOwn(value,'learning')&&Object.hasOwn(value,'job'))set.call(owners,key,value);
  return set.call(this,key,value);
 };
 try{return work(owners);}finally{Map.prototype.set=set;}
}
const released=(f,job)=>f.game.filter(message=>message.k==='recycle'&&message.buffer===job.buffer).length;

test('terminal job ownership: each queued phase retains the job until its final recycle',{concurrency:false},()=>observePetJobs(owners=>{
 const f=fixture(),job=f.job(1,5,{a:{frame:new Uint8Array(8)},b:{state:new Uint8Array(8)},learned:{added:[{bytes:new Uint8Array(8)}],named:[],upTo:[1,0]}});
 f.drawer.receive(job);assert.equal(owners.get(1).job,job);
 f.turns.shift()();assert.equal(owners.get(1).job,job);assert.equal(released(f,job),0);
 f.run();assert.equal(owners.get(1).job,null,'the pet stops retaining completed snapshot and learned-byte arrays');assert.equal(released(f,job),1);assert.equal(f.page.length,2);
}));

for(const phases of [[1/3,2/3],[]])test(`terminal job ownership: ${phases.length?'stale':'zero-phase'} work releases its holder`,{concurrency:false},()=>observePetJobs(owners=>{
 const f=fixture(),job=f.job(1,5,{phases});f.drawer.receive(job);f.at(151);f.run();
 assert.equal(owners.get(1).job,null);assert.equal(released(f,job),1);assert.equal(f.page.length,0);
}));

test('terminal job ownership: a zero-phase metadata-only job has no buffer owner to retain',{concurrency:false},()=>observePetJobs(owners=>{
 const f=fixture(),job=f.job(1,5,{phases:[],buffer:null});f.drawer.receive(job);f.run();
 assert.equal(owners.get(1).job,null);assert.equal(f.game.length,0);assert.equal(f.page.length,0);
}));

for(const kind of ['unsupported','mismatch'])test(`terminal job ownership: ${kind} work releases snapshots`,{concurrency:false},()=>observePetJobs(owners=>{
 const area={left:1,top:2,width:1,height:1},f=fixture(()=>{if(kind==='unsupported')throw new BallzPoseUnsupported('unknown drawing');return {...area,pixels:Uint8Array.of(4,5,7),mask:Uint8Array.of(1)};});
 const job=f.job(1,5,{verify:kind==='mismatch'?{area,under:Uint8Array.of(9,9,9),native:Uint8Array.of(4,5,6)}:null});
 f.drawer.receive(job);f.run();assert.equal(owners.get(1).job,null);assert.equal(released(f,job),1);assert.equal(f.page.length,0);
}));

test('terminal job ownership: replacing a partially drawn job retains only its replacement',{concurrency:false},()=>observePetJobs(owners=>{
 const f=fixture(),first=f.job(1,5),second=f.job(1,6);f.drawer.receive(first);f.turns.shift()();f.drawer.receive(second);
 assert.equal(released(f,first),1);assert.equal(owners.get(1).job,second);assert.equal(released(f,second),0);
 f.run();assert.equal(owners.get(1).job,null);assert.equal(released(f,first),1);assert.equal(released(f,second),1);
}));

for(const news of [true,false])test(`terminal job ownership: learning retains bytes until ${news?'completed':'empty'} answer`,{concurrency:false},()=>observePetJobs(owners=>{
 let known=false;const f=fixture(()=>{if(!known)throw new BallzPoseMissing('token',0x80000020);return null;}),job=f.job(1,5);
 f.drawer.receive(job);f.run();assert.equal(owners.get(1).learning,job);assert.equal(owners.get(1).job,job);assert.equal(released(f,job),0);
 known=true;f.drawer.receive({k:'answer',pet:1,added:news?[{id:4,kind:'heap',length:4,bytes:new Uint8Array(4)}]:[],named:[],upTo:[Number(news),0],globals:{}});
 assert.equal(owners.get(1).learning,null);assert.equal(owners.get(1).job,null);assert.equal(released(f,job),1);assert.equal(f.page.length,0);
}));

test('terminal job ownership: recycling another rejected job preserves a queued owner',{concurrency:false},()=>observePetJobs(owners=>{
 const area={left:1,top:2,width:1,height:1};let queued,rejected,checked=false;
 const f=fixture(()=>({...area,pixels:Uint8Array.of(4,5,7),mask:Uint8Array.of(1)}),message=>{
  if(message.k==='mismatch'){f.drawer.receive(rejected);assert.equal(owners.get(1).job,queued);assert.equal(released(f,rejected),1);checked=true;}
 });
 queued=f.job(1,5,{verify:{area,under:Uint8Array.of(9,9,9),native:Uint8Array.of(4,5,6)}});rejected=f.job(1,6);
 f.drawer.receive(queued);f.turns.shift()();assert.equal(checked,true);
 f.drawer.receive({k:'forget',pet:1});f.run();assert.equal(released(f,queued),1);assert.equal(f.drawer.stats().pets,0);
}));

test('terminal job ownership: a new job received during recycling remains queued',{concurrency:false},()=>observePetJobs(owners=>{
 let second=null,posted=false;const f=fixture(undefined,message=>{if(message.k==='recycle'&&!posted){posted=true;f.drawer.receive(second);}}),first=f.job(1,5,{phases:[1/3]});second=f.job(1,6,{phases:[1/3]});
 f.drawer.receive(first);f.turns.shift()();assert.equal(owners.get(1).job,second);assert.equal(released(f,first),1);assert.equal(released(f,second),0);
 f.run();assert.equal(owners.get(1).job,null);assert.equal(released(f,second),1);assert.deepEqual(f.page.map(message=>message.sequence),[5,6]);
}));

test('the worker retains a separate pair of learned counts for each pet across jobs',{concurrency:false},()=>observePetJobs(owners=>{
 const f=fixture();
 function deliver(pet,sequence,copies,names){
  f.drawer.receive(f.job(pet,sequence,{phases:[],learned:{added:[],named:[],upTo:[copies,names]}}));
  f.run();
 }
 deliver(1,1,4,1);const counts=owners.get(1).have;
 deliver(2,1,1,5);deliver(1,2,2,3);
 assert.equal(owners.get(1).have,counts);
 assert.deepEqual(counts,[4,3]);assert.deepEqual(owners.get(2).have,[1,5]);
}));

test('a zero-phase job recycles without scheduling an empty worker turn',()=>{
 const f=fixture(),metadata=f.job(1,1,{phases:[]});
 f.drawer.receive(metadata);
 assert.equal(released(f,metadata),1);
 assert.equal(f.turns.length,0);
 f.drawer.receive(f.job(1,2,{phases:[0.5]}));
 assert.equal(f.turns.length,1);
 f.run();assert.equal(f.page.length,1);
});

test('recycling a zero-phase job lets a synchronously received job schedule its own draw',()=>{
 let next;
 const f=fixture(undefined,reply=>{if(reply.k==='recycle'&&next){const job=next;next=null;f.drawer.receive(job);}});
 next=f.job(2,1,{phases:[0.5]});
 f.drawer.receive(f.job(1,1,{phases:[]}));
 assert.equal(f.turns.length,1);
 f.run();assert.deepEqual(f.page.map(pose=>pose.pet),[2]);
});

test('a resolved name beside a retry or a zero-valued global resumes a waiting draw',()=>{
 for(const additions of [{named:[{retry:true},{token:7}]},{named:[{retry:true}],globals:{global662cd8:0}}]){
  let ready=false;
  const f=fixture(()=>{if(!ready)throw new BallzPoseMissing('token',7);return null;});
  const job=f.job(1,1);f.drawer.receive(job);f.run();
  ready=true;f.drawer.receive({k:'answer',pet:1,upTo:[0,1],...additions});
  assert.deepEqual(f.kinds(),['need','learned','recycle']);
  if(additions.globals)assert.equal(job.globals.global662cd8,0);
 }
});

test('forgetting the sole queued pet during its draw releases its buffer after that draw returns',()=>{
 let active=true,first;
 const f=fixture(()=>{
  f.drawer.receive({k:'forget',pet:1});
  assert.equal(released(f,first),0);
  assert.equal(f.drawer.stats().queued,0);
  active=false;return null;
 },message=>{if(message.buffer===first?.buffer)assert.equal(active,false);});
 first=f.job(1,1,{phases:[0.25,0.5,0.75]});
 f.drawer.receive(first);f.run();
 assert.equal(released(f,first),1);
 assert.equal(f.drawn.length,1);
});
