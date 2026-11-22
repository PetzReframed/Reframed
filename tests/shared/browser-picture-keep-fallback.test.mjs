// The picture keeper when its worker or the browser's locks cannot be used (web/shared/browser-picture-keep.js, the
// hardening of 2026-11-22). Stand-in workers and locks: no browser, no wall-clock wait. The pictures are real packages,
// so a job that falls back is seen to be decoded on the calling thread.
import test from 'node:test';import assert from 'node:assert/strict';
import {loadBrowserPictureJxl} from '../../web/shared/browser-picture-jxl.js';
import {createBrowserPictureKeeper,packBrowserPictureNow,BROWSER_PICTURE_KEEP_START_MS} from '../../web/shared/browser-picture-keep.js';

const same=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
function bmp24(width,height){const stride=(width*3+3)&~3,b=new Uint8Array(54+stride*height),d=new DataView(b.buffer);d.setUint16(0,0x4d42,true);d.setUint32(2,b.length,true);d.setUint32(10,54,true);d.setUint32(14,40,true);d.setInt32(18,width,true);d.setInt32(22,height,true);d.setUint16(26,1,true);d.setUint16(28,24,true);d.setUint32(34,stride*height,true);
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){const o=54+y*stride+x*3;b[o]=(x*2)&255;b[o+1]=(y*3)&255;b[o+2]=((x+y)>>1)&255;}return b;}
const turns=async()=>{for(let i=0;i<40;i++)await Promise.resolve();};
// Timers that fire only when the test says so, by their delay.
function manualClock(){let serial=0;const tasks=new Map();return{tasks,setTimeout(fn,ms){const id=++serial;tasks.set(id,{fn,ms});return id;},clearTimeout(id){tasks.delete(id);},delays:()=>[...tasks.values()].map(task=>task.ms).sort((a,b)=>a-b),expire(ms){let fired=0;for(const [id,task]of [...tasks])if(task.ms===ms){tasks.delete(id);task.fn();fired++;}return fired;}};}
async function warnings(work){const said=[],warn=console.warn;console.warn=(...args)=>said.push(args.map(String).join(' '));try{await work(said);}finally{console.warn=warn;}return said;}
const picture=bmp24(64,48);let packed;
test.before(async()=>{await loadBrowserPictureJxl({encoder:true});packed=packBrowserPictureNow(picture);assert.ok(packed);});

test('a worker that cannot be created: the job and every later one are decoded on the calling thread, with one warning',async()=>{
 let tried=0;class Worker{constructor(){tried++;throw new DOMException('The operation is insecure.','SecurityError');}}
 const said=await warnings(async()=>{
  const keeper=createBrowserPictureKeeper({Worker,locks:null,slots:2,quiet:0});
  assert.ok(same(await keeper.unpack(packed),picture));assert.ok(same(await keeper.unpack(packed),picture));keeper.close();
 });
 assert.equal(tried,1,'no worker is tried again');
 assert.equal(said.length,1);assert.match(said[0],/picture codec worker is not used on this visit \(it could not be created: The operation is insecure\.\)/);
});

test('a worker that never says it started is given up after the start deadline, not after the job deadline',async()=>{
 const clock=manualClock(),workers=[];class Worker{constructor(){workers.push(this);}postMessage(){}terminate(){this.ended=true;}}
 const said=await warnings(async()=>{
  const keeper=createBrowserPictureKeeper({Worker,locks:null,slots:1,quiet:0,clock,timeout:120000});
  const job=keeper.unpack(packed);await turns();
  assert.deepEqual(clock.delays(),[BROWSER_PICTURE_KEEP_START_MS,120000],'the start deadline runs beside the job deadline');
  assert.equal(clock.expire(BROWSER_PICTURE_KEEP_START_MS),1);await turns();
  assert.equal(workers[0].ended,undefined,'a short grace follows, for a message that was already waiting');
  assert.equal(clock.expire(500),1);
  assert.ok(same(await job,picture),'decoded on the calling thread');assert.equal(workers[0].ended,true);
  assert.ok(same(await keeper.unpack(packed),picture));assert.equal(workers.length,1,'no worker is tried again');
  assert.equal(clock.tasks.size,0);keeper.close();
 });
 assert.equal(said.length,1);assert.match(said[0],/did not start within 8 seconds/);
});

test('a worker that said it started keeps the job deadline: slow is not broken',async()=>{
 const clock=manualClock(),workers=[];class Worker{constructor(){workers.push(this);}postMessage(){}terminate(){this.ended=true;}}
 const said=await warnings(async()=>{
  const keeper=createBrowserPictureKeeper({Worker,locks:null,slots:1,quiet:0,clock,timeout:120000});
  const job=keeper.unpack(Uint8Array.of(1));await turns();
  workers[0].onmessage({data:{ready:true}});
  assert.deepEqual(clock.delays(),[120000],'the start deadline is over once the worker has spoken');
  workers[0].onmessage({data:{bytes:Uint8Array.of(7)}});assert.deepEqual(await job,Uint8Array.of(7));
  // The same worker takes the next job without another start deadline.
  const next=keeper.unpack(Uint8Array.of(2));await turns();assert.equal(workers.length,1);assert.deepEqual(clock.delays(),[120000]);
  const late=assert.rejects(next,error=>error.name==='TimeoutError');clock.expire(120000);await late;keeper.close();
 });
 assert.deepEqual(said,[]);
});

test('a worker whose codec did not start hands its job, and the rest of the visit, to the calling thread',async()=>{
 let made=0;class Worker{constructor(){made++;}postMessage(){queueMicrotask(()=>{this.onmessage({data:{ready:true}});this.onmessage({data:{error:{message:'https://example.test/vendor/jxl_dec.wasm 404',reason:null,start:true}}});});}terminate(){}}
 const said=await warnings(async()=>{
  const keeper=createBrowserPictureKeeper({Worker,locks:null,slots:1,quiet:0});
  assert.ok(same(await keeper.unpack(packed),picture));assert.ok(same(await keeper.unpack(packed),picture));assert.equal(made,1);keeper.close();
 });
 assert.equal(said.length,1);assert.match(said[0],/its codec did not start: https:\/\/example\.test\/vendor\/jxl_dec\.wasm 404/);
});

test('a job that fails in a working worker is still that job\'s failure, with no fallback',async()=>{
 let made=0;class Worker{constructor(){made++;}postMessage(){queueMicrotask(()=>this.onmessage({data:{error:{message:'Unusable picture (checksum).',reason:'checksum'}}}));}terminate(){}}
 const said=await warnings(async()=>{
  const keeper=createBrowserPictureKeeper({Worker,locks:null,slots:1,quiet:0});
  await assert.rejects(keeper.unpack(packed),error=>error.reason==='checksum');
  await assert.rejects(keeper.unpack(packed),error=>error.reason==='checksum');keeper.close();
 });
 assert.equal(made,1,'the worker is kept and used again');assert.deepEqual(said,[]);
});

test('a worker that worked and then dies: its job runs once more on the calling thread, and workers stay in use',async()=>{
 const workers=[];class Worker{constructor(){workers.push(this);this.jobs=0;}
  postMessage({bytes}){const first=workers.length===1&&++this.jobs===1,dies=workers.length===1&&this.jobs===2;
   queueMicrotask(()=>dies?this.onerror({message:'out of memory'}):this.onmessage({data:{bytes:first?Uint8Array.of(5):Uint8Array.of(6)}}));}
  terminate(){this.ended=true;}}
 const said=await warnings(async()=>{
  const keeper=createBrowserPictureKeeper({Worker,locks:null,slots:1,quiet:0});
  assert.deepEqual(await keeper.unpack(packed),Uint8Array.of(5),'the first job is the worker\'s');
  assert.ok(same(await keeper.unpack(packed),picture),'the job of the worker that died is decoded here');
  assert.equal(workers[0].ended,true);
  assert.deepEqual(await keeper.unpack(packed),Uint8Array.of(6),'the next job starts a new worker');assert.equal(workers.length,2);keeper.close();
 });
 assert.equal(said.length,1);assert.match(said[0],/worker stopped \(out of memory\)/);
});

test('Web Locks the browser refuses are replaced by locks of the page, once, and the work runs once',async()=>{
 for(const name of ['SecurityError','NotAllowedError','InvalidStateError']){
  let asked=0,jobs=0;const locks={request(){asked++;return Promise.reject(new DOMException('The operation is insecure.',name));}};
  class Worker{postMessage({bytes}){jobs++;setTimeout(()=>this.onmessage({data:{bytes}}),1);}terminate(){}}
  const said=await warnings(async()=>{
   const keeper=createBrowserPictureKeeper({Worker,locks,slots:1,quiet:0});
   const answers=await Promise.all([keeper.unpack(Uint8Array.of(1)),keeper.unpack(Uint8Array.of(2)),keeper.unpack(Uint8Array.of(3))]);
   assert.deepEqual(answers,[Uint8Array.of(1),Uint8Array.of(2),Uint8Array.of(3)]);assert.equal(jobs,3);
   const before=asked;assert.deepEqual(await keeper.unpack(Uint8Array.of(4)),Uint8Array.of(4));assert.equal(asked,before,'the browser is not asked again');keeper.close();
  });
  assert.equal(said.length,1);assert.match(said[0],new RegExp('Web Locks are refused by this browser \\('+name));
 }
});

test('locks that throw instead of rejecting, and locks without request, are replaced the same way',async()=>{
 class Worker{postMessage({bytes}){queueMicrotask(()=>this.onmessage({data:{bytes}}));}terminate(){}}
 await warnings(async said=>{
  const throwing=createBrowserPictureKeeper({Worker,locks:{request(){throw new DOMException('denied','SecurityError');}},slots:1,quiet:0});
  assert.deepEqual(await throwing.unpack(Uint8Array.of(1)),Uint8Array.of(1));throwing.close();assert.equal(said.length,1);
  const bare=createBrowserPictureKeeper({Worker,locks:{},slots:1,quiet:0});
  assert.deepEqual(await bare.unpack(Uint8Array.of(2)),Uint8Array.of(2));bare.close();assert.equal(said.length,1,'nothing was refused: nothing is said');
 });
});

test('an error of the work itself is never taken for refused locks, and the work is not run twice',async()=>{
 let runs=0;const locks={async request(name,options,work){if(options.ifAvailable){await work({name});throw new DOMException('after the work','SecurityError');}return work({name});}};
 class Worker{postMessage({bytes}){runs++;queueMicrotask(()=>this.onmessage({data:{bytes}}));}terminate(){}}
 const said=await warnings(async()=>{
  const keeper=createBrowserPictureKeeper({Worker,locks,slots:1,quiet:0});
  await assert.rejects(keeper.unpack(Uint8Array.of(1)),error=>error.name==='SecurityError');keeper.close();
 });
 assert.equal(runs,1);assert.deepEqual(said,[]);
});
