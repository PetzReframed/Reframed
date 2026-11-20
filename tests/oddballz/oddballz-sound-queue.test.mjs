//1018:1061/10c3/12d7/1f44, standalone queue/expiry operations. These are
//explicit callback fixtures, not a substitute audio device, WAV or food owner.
import test from 'node:test';
import assert from 'node:assert/strict';
const record=n=>{const bytes=new Uint8Array(0x110).fill(n);bytes[0]=n;bytes[0x10f]=255-n;return bytes;};
const callbacks=()=>({readTicks:()=>assert.fail('unexpected clock read'),readEpoch:()=>0,play:()=>assert.fail('unexpected playback'),onOverflow:()=>assert.fail('unexpected overflow')});
const create=async overrides=>(await import('../../web/oddballz/sound-queue.js')).createOddballzSoundQueue({...callbacks(),...overrides});

test('queue constructor requires real callbacks and performs no clock, epoch or playback work',async()=>{
 const module=await import('../../web/oddballz/sound-queue.js');
 for(const key of ['readTicks','readEpoch','play','onOverflow']){
  const args=callbacks();delete args[key];assert.throws(()=>module.createOddballzSoundQueue(args),new RegExp(key));
 }
 const q=await create({readEpoch:()=>assert.fail('constructor epoch read')});
 assert.deepEqual([q.count,q.primaryId,q.secondaryId,q.primaryDeadline,q.secondaryDeadline,q.epoch],[0,-1,-1,0,0,0]);
});

test('queue copies all272 bytes and shifts contents into the same first-slot storage',async()=>{
 const seen=[],identities=[],q=await create({play(bytes){identities.push(bytes);seen.push(bytes.slice());return 0;}}),a=record(1),b=record(2);
 q.primaryId=7;q.enqueue(a);q.enqueue(b);a.fill(99);b.fill(98);assert.equal(q.count,2);
 q.primaryId=-1;q.drain();assert.equal(q.count,1);q.drain();assert.equal(q.count,0);
 assert.deepEqual(seen,[record(1),record(2)]);assert.equal(identities[0],identities[1]);
});

test('a fullqueue reports overflow before still draining and never reads the rejected request',async()=>{
 const events=[];let q;q=await create({onOverflow(){events.push(['overflow',q.count]);q.primaryId=-1;},play(bytes){events.push(['play',q.count,bytes[0]]);return 6;}});
 q.primaryId=7;for(let i=0;i<30;i++)q.enqueue(record(i));assert.equal(q.count,30);
 q.enqueue(null);assert.deepEqual(events,[['overflow',30],['play',30,0]]);assert.equal(q.count,29);
});

test('a normal playback failure status still consumes one record, while a thrown callback retains it',async()=>{
 const failure=Error('device failure');let throws=true;const seen=[],q=await create({play(bytes){seen.push(bytes.slice());if(throws)throw failure;return 4;}});
 assert.throws(()=>q.enqueue(record(3)),error=>error===failure);assert.equal(q.count,1);
 throws=false;q.drain();assert.equal(q.count,0);assert.deepEqual(seen,[record(3),record(3)]);
});

test('outer drain rereads count after a callback enqueues with playback temporarily blocked',async()=>{
 const seen=[];let q;q=await create({play(bytes){seen.push(bytes[0]);if(seen.length===1){q.primaryId=8;q.enqueue(record(3));q.primaryId=-1;}return 0;}});
 q.primaryId=8;q.enqueue(record(1));q.enqueue(record(2));q.primaryId=-1;
 q.drain();assert.equal(q.count,2);assert.deepEqual(seen,[1]);
 q.drain();q.drain();assert.equal(q.count,0);assert.deepEqual(seen,[1,2,3]);
});

test('expiry checks secondary before primary with separate clock reads and strict unsigned comparison',async()=>{
 const events=[],ticks=[11,20,21];let q;q=await create({readTicks(){events.push([q.secondaryId,q.primaryId]);return ticks.shift();}});
 q.secondaryId=2;q.primaryId=1;q.secondaryDeadline=10;q.primaryDeadline=20;
 q.expire();assert.deepEqual([q.secondaryId,q.primaryId],[-1,1]);assert.deepEqual(events,[[2,1],[-1,1]]);
 q.expire();assert.equal(q.primaryId,-1);assert.deepEqual(events.at(-1),[-1,1]);
});

test('zero deadlines and negative IDs skip clock reads; DWORD wrap is not elapsed-time subtraction',async()=>{
 let tick=5,calls=0;const q=await create({readTicks(){calls++;return tick;}});
 q.primaryId=1;q.secondaryDeadline=100;q.expire();assert.equal(calls,0);
 q.primaryDeadline=0xfffffff0;q.expire();assert.equal(q.primaryId,1);assert.equal(calls,1);
 tick=0xffffffff;q.expire();assert.equal(q.primaryId,-1);assert.equal(calls,2);
});

test('epoch change clears both IDs then rereads epoch without reading clock or clearing queue',async()=>{
 let shared=0,observe=false;const events=[];let q;q=await create({readEpoch(){if(observe){events.push([q.secondaryId,q.primaryId]);return shared++;}return shared;}});
 q.primaryId=4;q.enqueue(record(1));q.secondaryId=5;q.primaryDeadline=9;q.secondaryDeadline=8;shared=1;observe=true;
 q.expire();assert.deepEqual(events,[[5,4],[-1,-1]]);assert.deepEqual([q.epoch,q.count,q.primaryDeadline,q.secondaryDeadline],[2,1,9,8]);
});

test('emptyQueue clears only the logical count and preserves channel, deadline and reused slot identity',async()=>{
 const pointers=[],seen=[],q=await create({play(bytes){pointers.push(bytes);seen.push(bytes[0]);}});
 q.enqueue(record(1));q.primaryId=3;q.secondaryId=4;q.primaryDeadline=0;q.secondaryDeadline=0;q.enqueue(record(2));
 q.clear();assert.deepEqual([q.count,q.primaryId,q.secondaryId,q.epoch],[0,3,4,0]);
 q.primaryId=q.secondaryId=-1;q.enqueue(record(3));assert.deepEqual(seen,[1,3]);assert.equal(pointers[0],pointers[1]);
});

test('queue fields retain signed WORD and unsigned DWORD storage at callback boundaries',async()=>{
 const q=await create({readEpoch:()=>65535,readTicks:()=>-1});
 q.primaryId=65535;q.secondaryId=65536;q.epoch=65535;q.count=65536;
 q.primaryDeadline=-1;q.secondaryDeadline=0x100000001;
 assert.deepEqual([q.primaryId,q.secondaryId,q.epoch,q.count,q.primaryDeadline,q.secondaryDeadline],[-1,0,-1,0,0xffffffff,1]);
 q.expire();assert.equal(q.secondaryId,-1);assert.equal(q.epoch,-1);
});

test('drain decrements the live WORD count even when playback clears the queue',async()=>{
 let q;q=await create({play(){q.clear();}});q.enqueue(record(1));assert.equal(q.count,-1);
});

test('enqueue after reentrant clear rejects a native negative slot address without changing count or callbacks',async()=>{
 let q,plays=0,epochs=0;q=await create({readEpoch(){epochs++;return 0;},play(){plays++;q.clear();}});
 q.enqueue(record(1));assert.deepEqual([q.count,plays,epochs],[-1,1,1]);
 assert.throws(()=>q.enqueue(record(2)),/negative sound queue insertion index/);
 assert.deepEqual([q.count,plays,epochs],[-1,1,1]);
});

test('expiry rereads the deadline after its clock callback',async()=>{
 let q;q=await create({readTicks(){q.secondaryDeadline=50;return 30;}});
 q.secondaryId=2;q.secondaryDeadline=20;q.expire();assert.equal(q.secondaryId,2);
});

test('asynchronous callbacks are explicitly unsupported and cannot silently complete a drain',async()=>{
 const q=await create({play:()=>({then(){assert.fail('must not await a playback callback');}})});
 assert.throws(()=>q.enqueue(record(1)),/synchronous play/);assert.equal(q.count,1);
});
