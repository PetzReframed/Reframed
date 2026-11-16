import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserBallzPoseDrawer} from '../web/browser-ballz-pose-drawer.js';
import {BallzPoseMissing,BallzPoseUnsupported,ballzPoseMatchesNative} from '../web/browser-ballz-pose-replica.js';

// The pose drawing worker's order of work and its answers, with a replica that draws what the test says.
function fixture(render=(job,t)=>({left:1,top:2,width:1,height:1,pixels:Uint8Array.of(job.pet,job.sequence,Math.round(t*3)),mask:Uint8Array.of(1)})){
 const game=[],page=[],turns=[],learned=[],drawn=[];let now=0;
 const drawer=createBrowserBallzPoseDrawer({toGame:message=>game.push(message),toPage:message=>page.push(message),now:()=>now,defer:fn=>turns.push(fn),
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
