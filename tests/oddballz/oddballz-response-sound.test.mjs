//1110:2640 builds the persistent Cat983b request, then calls real1018:1580.
//Tiny actual sound owners; table-null/disabled admission needs no device backend.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createOddballzCat} from '../../web/oddballz/states.js';
import {createOddballzSoundSharedState,createOddballzSoundOwner} from '../../web/oddballz/sound-queue.js';
const api=()=>import('../../web/oddballz/response-sound.js');
async function fixture(draws=[0]){
 const {playOddballzResponseSound}=await api(),cat=createOddballzCat(),seen=[],shell={field214:0};
 let at=0;
 const random={next(){assert.ok(at<draws.length,'unexpected RNG');seen.push('rng');return draws[at++];}};
 const shared=createOddballzSoundSharedState({resetCallbackCount(){}});
 const sound=createOddballzSoundOwner(shared,{random,readTicks(){seen.push('ticks');return 123;},
  play(){assert.fail('response request must not enqueue a raw packet');},onOverflow(){assert.fail('queue overflow');},stopBackend(){assert.fail('stop');}});
 cat.sound=sound;
 const admit=sound.admit;
 sound.admit=function(request,currentShell){assert.ok(this===sound&&request===cat.responseSoundRequest&&currentShell===shell);seen.push('admit');return admit.call(this,request,currentShell);};
 const context={random,readShell(){seen.push('shell');return shell;}};
 return{cat,sound,shared,context,shell,seen,drawCount:()=>at,run:id=>playOddballzResponseSound(cat,id,context)};
}

test('Cat constructs only the known response-sound header fields with independent persistent storage',()=>{
 const a=createOddballzCat(),b=createOddballzCat();
 assert.deepEqual(a.responseSoundRequest,{loop:0,pan:0,pitch:100,volume:100,id:0,filenameFlag:0});
 assert.ok(a.responseSoundRequest!==b.responseSoundRequest);assert.equal('filename' in a.responseSoundRequest,false);
});

test('all87 response selectors use the source sound groups, ordered choices and actual admission',async()=>{
 const positive=new Set([0,2,4,6,8,11,12,13,14,15,16,17,18,71,73,75,77,79,81,83,85]);
 for(let id=0;id<87;id++){
  const choices=id>=26&&id<=61?[95,96,97]:id>=62&&id<=69?[9,8,19,7,83]:positive.has(id)?[128,127,55,82]:[116,116,81,88];
  for(let pick=0;pick<choices.length;pick++){
   const f=await fixture(id>=62&&id<=69?[49,pick]:[pick]);
   assert.equal(f.run(id),4);assert.equal(f.cat.responseSoundRequest.id,choices[pick],`effect${id} pick${pick}`);
   assert.deepEqual(f.seen,[...Array(f.drawCount()).fill('rng'),'shell','admit','ticks']);
   assert.equal(f.sound.count,0);assert.equal(f.shared.field6a5c,0);
  }
 }
});

test('default responses keep the strict50 boundary, five-way order and WORD selector narrowing',async()=>{
 for(const id of [-1,87,179,65535])for(const [chance,choices] of [[49,[9,8,19,7,83]],[50,[84,85,86,89,87]]])for(let pick=0;pick<5;pick++){
  const f=await fixture([chance,pick]);assert.equal(f.run(id),4);assert.equal(f.cat.responseSoundRequest.id,choices[pick]);assert.equal(f.drawCount(),2);
 }
 const f=await fixture([3]);f.run(65536);assert.equal(f.cat.responseSoundRequest.id,82);assert.equal(f.drawCount(),1);
});

test('negative injected RNG remainders retain the native first-choice fallback',async()=>{
 for(const [id,draws,chosen] of [[0,[-1],128],[26,[-2],95],[62,[-1,-3],9],[62,[50,-4],84]]){
  const f=await fixture(draws);f.run(id);assert.equal(f.cat.responseSoundRequest.id,chosen);
 }
});

test('header writes are live ordered WORD/LONG stores and preserve old inline filename tail',async()=>{
 const f=await fixture([2]),writes=[],request=f.cat.responseSoundRequest;
 Object.assign(request,{filenameFlag:65,filename:'old.wav',unwrittenTail:{retained:true}});
 f.sound.requestDefaults={field3a:65537,field3c:4294967295,field40:4294967298,field44:2147483648};
 f.cat.responseSoundRequest=new Proxy(request,{set(target,key,value){writes.push([key,value]);target[key]=value;return true;}});
 f.context.random.next=()=>{f.seen.push('rng');assert.deepEqual(writes,[['loop',1],['pan',-1],['pitch',2],['volume',-2147483648],['filenameFlag',0]]);return 2;};
 assert.equal(f.run(0),4);
 assert.deepEqual(writes,[['loop',1],['pan',-1],['pitch',2],['volume',-2147483648],['filenameFlag',0],['id',55]]);
 assert.equal(request.filename,'old.wav');assert.deepEqual(request.unwrittenTail,{retained:true});
});

test('each default read and final admission use the live Cat sound pointer',async()=>{
 const f=await fixture([0]),first=f.sound,second=createOddballzSoundOwner(f.shared,{random:f.context.random,readTicks(){f.seen.push('second ticks');return 0;},play(){assert.fail();},onOverflow(){assert.fail();}});
 second.requestDefaults={field3a:9,field3c:22,field40:33,field44:44};
 let loop;Object.defineProperty(f.cat.responseSoundRequest,'loop',{enumerable:true,get(){return loop;},set(value){loop=value;f.cat.sound=second;}});
 assert.equal(f.run(0),4);
 assert.deepEqual([loop,f.cat.responseSoundRequest.pan,f.cat.responseSoundRequest.pitch,f.cat.responseSoundRequest.volume],[0,22,33,44]);
 assert.deepEqual(f.seen,['rng','shell','second ticks']);assert.equal(first.count,0);assert.equal(second.count,0);
});

test('a live shell read may replace the sound owner before admission without recopying defaults',async()=>{
 const f=await fixture([1]),replacement=createOddballzSoundOwner(f.shared,{readTicks(){f.seen.push('replacement ticks');return 0;},play(){assert.fail();},onOverflow(){assert.fail();}});
 replacement.requestDefaults.field40=777;
 f.context.readShell=()=>{f.seen.push('shell');assert.equal(f.cat.responseSoundRequest.id,127);f.cat.sound=replacement;return f.shell;};
 assert.equal(f.run(0),4);assert.equal(f.cat.responseSoundRequest.pitch,100);assert.deepEqual(f.seen,['rng','shell','replacement ticks']);
});

test('loaded but disabled real sound admission preserves its queue and deadlines',async()=>{
 const f=await fixture([0]);f.sound.setup(new TextEncoder().encode('Sounds root path=SOUNDS\nvoice.wav\n\n'),'ROOT');
 const table=f.sound.table;f.sound.primaryId=7;f.sound.primaryDeadline=500;f.sound.secondaryId=8;f.sound.epoch=4;
 assert.equal(f.run(0),4);assert.ok(f.sound.table===table);assert.deepEqual([f.sound.primaryId,f.sound.primaryDeadline,f.sound.secondaryId,f.sound.epoch],[7,500,8,4]);
});

test('RNG failure leaves copied defaults but preserves the previous ID and never reads the shell',async()=>{
 const f=await fixture([0]),failure=Error('random unavailable');f.cat.responseSoundRequest.id=77;
 f.sound.requestDefaults.field40=125;f.context.random.next=()=>{throw failure;};
 assert.throws(()=>f.run(0),error=>error===failure);assert.equal(f.cat.responseSoundRequest.pitch,125);
 assert.equal(f.cat.responseSoundRequest.id,77);assert.deepEqual(f.seen,[]);
});

test('second default draw failure retains its first draw without changing the previous ID',async()=>{
 const f=await fixture([0]),failure=Error('second draw');let n=0;f.cat.responseSoundRequest.id=77;
 f.context.random.next=()=>{if(++n===2)throw failure;return 50;};
 assert.throws(()=>f.run(62),error=>error===failure);assert.equal(n,2);assert.equal(f.cat.responseSoundRequest.id,77);assert.deepEqual(f.seen,[]);
});

test('shell and admission failures preserve the selected ID and prior owner writes',async()=>{
 const f=await fixture([2]),failure=Error('shell unavailable');f.context.readShell=()=>{throw failure;};
 assert.throws(()=>f.run(26),error=>error===failure);assert.equal(f.cat.responseSoundRequest.id,97);assert.deepEqual(f.seen,['rng']);
 const g=await fixture([3]);Object.defineProperty(g.shell,'field214',{get(){throw failure;}});
 g.sound.setup(new TextEncoder().encode('Sounds root path=SOUNDS\na.wav\n\n'),'ROOT');
 assert.throws(()=>g.run(0),error=>error===failure);assert.equal(g.cat.responseSoundRequest.id,82);assert.deepEqual(g.seen,['rng','shell','admit','ticks']);
});

test('requests retain their owner across repeated calls without populating unknown native bytes',async()=>{
 const f=await fixture([0,1]),request=f.cat.responseSoundRequest;
 f.run(0);f.run(26);assert.ok(f.cat.responseSoundRequest===request);assert.equal(request.id,96);
 assert.deepEqual(Object.keys(request).sort(),['filenameFlag','id','loop','pan','pitch','volume']);
 assert.equal(f.sound.count,0);
});
