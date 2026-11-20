//1018:0460 shared cache,00b0 owner and07b1 setup use real queue/parser/stop.
//All backend operations are explicit synchronous platform boundaries.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as sound from '../../web/oddballz/sound-queue.js';
import {readOddballzSoundTable} from '../../web/oddballz/sound-table.js';
const bytes=s=>new TextEncoder().encode(s);
const table=names=>bytes('Sounds root path=SOUNDS\n'+names.join('\n')+'\n\n');
const shared=callback=>sound.createOddballzSoundSharedState({resetCallbackCount:callback??(()=>{})});
function owner(state,extra={}){return sound.createOddballzSoundOwner(state,{readTicks:()=>0,play(){assert.fail('no playback expected');},onOverflow(){assert.fail('no overflow expected');},random:{next(){assert.fail('no RNG expected');}},...extra});}
const rows=r=>[r.id,r.fieldc,r.sample,r.field0,r.field2,r.field4,r.field18];

test('the shared sound owner resets OSNDCLBK rows independently of its signed total',()=>{
 const shared=sound.createOddballzSoundSharedState(),c=shared.callbacks;
 assert.equal(c.getNumSamplesPlaying(),0);
 c.incrementCallbackCount(0);c.incrementCallbackCount(39);c.incrementCallbackCount(39);
 assert.deepEqual([c.getCallbackCount(0),c.getCallbackCount(39),c.getNumSamplesPlaying()],[1,2,3]);
 const other=sound.createOddballzSoundSharedState();assert.equal(other.callbacks.getCallbackCount(0),0);
 shared.reinitialize();assert.equal(shared.callbacks,c);
 assert.deepEqual([c.getCallbackCount(0),c.getCallbackCount(39),c.getNumSamplesPlaying()],[0,0,3]);
 for(const sample of [null,{field20:40},{field20:0x10000},{field20:-1}])c.sampleCallback(sample);
 assert.equal(c.getNumSamplesPlaying(),3);
 c.sampleCallback({field20:39});c.decrementCallbackCount(39);
 assert.deepEqual([c.getCallbackCount(39),c.getNumSamplesPlaying()],[-2,1]);
});

test('shared0460 initializes40 records around callback reset, then epoch and three channels',()=>{
 const calls=[],s=shared(i=>calls.push(i));assert.deepEqual(calls,Array.from({length:40},(_,i)=>i));
 assert.equal(s.cache.length,40);s.cache.forEach(row=>assert.deepEqual(rows(row),[-1,0,null,-1,1,0,0]));
 assert.deepEqual(s.channels,[null,null,null]);assert.equal(s.epoch,0);assert.equal(s.field6a5e,0);assert.equal(s.field6a72,0);
 const t=shared();assert.ok(s.cache!==t.cache&&s.cache[0]!==t.cache[0]&&s.channels!==t.channels);
});

test('shared reinitialization retains owner identities and exact callback-failure prefix',()=>{
 let current,failAt=-1;const error=Error('callback reset failed'),s=shared(i=>{
  if(!current)return;
  assert.equal(current.field6a5e,0);assert.equal(current.epoch,77);assert.equal(current.field6a72,9);
  assert.deepEqual(rows(current.cache[i]),[-1,0,null,-1,8,42,3]);if(i===failAt)throw error;
 });current=s;
 const cache=s.cache,owners=s.cache.slice(),channels=s.channels,channel={};
 for(const row of cache)Object.assign(row,{id:6,fieldc:7,sample:{},field0:5,field2:8,field4:42,field18:3});
 s.epoch=77;s.field6a5e=123;s.field6a72=9;s.field6a5c=12;s.channels[0]=channel;failAt=2;
 assert.throws(()=>s.reinitialize(),e=>e===error);
 assert.ok(s.cache===cache&&s.channels===channels);owners.forEach((row,i)=>assert.ok(s.cache[i]===row));
 assert.deepEqual(rows(cache[0]),[-1,0,null,-1,1,0,0]);assert.deepEqual(rows(cache[2]),[-1,0,null,-1,8,42,3]);
 assert.deepEqual([cache[3].id,cache[3].fieldc,cache[3].field0,cache[3].field2],[6,7,5,8]);
 assert.equal(s.epoch,77);assert.equal(s.field6a5c,12);assert.ok(s.channels[0]===channel);
 current=null;s.reinitialize();assert.equal(s.epoch,0);assert.deepEqual(s.channels,[null,null,null]);assert.equal(s.field6a72,0);assert.equal(s.field6a5c,12,'0460 does not reset00b0 global');
});

test('00b0 constructs one actual queue/table owner without resetting shared epoch or other queues',()=>{
 const s=shared();s.epoch=23;s.field6a5c=91;const a=owner(s);a.epoch=9;a.primaryId=7;a.count=2;
 s.field6a5c=81;const b=owner(s);
 assert.deepEqual([b.table,b.nameCount,b.root,b.count,b.primaryId,b.secondaryId,b.primaryDeadline,b.secondaryDeadline,b.epoch],[null,0,undefined,0,-1,-1,0,0,0]);
 assert.deepEqual(b.requestDefaults,{field3a:0,field3c:0,field40:100,field44:100,field48:0,field4a:0});
 assert.deepEqual([s.epoch,s.field6a5c,a.epoch,a.primaryId,a.count],[23,0,9,7,2]);assert.ok(a.requestDefaults!==b.requestDefaults);
});

test('setup clears only shared cacheIDs and replaces one name table while preserving queue/channels/local epoch',()=>{
 const s=shared(),a=owner(s),b=owner(s);a.setup(table(['old']), 'ROOT');b.setup(table(['other']), 'ROOT');
 const other=b.table,old=a.table,rowsBefore=s.cache.map((row,i)=>{Object.assign(row,{id:i,field0:i+100,fieldc:i+200,field18:1});return {...row};});
 Object.assign(a,{epoch:9,count:4,primaryId:5,secondaryId:6,primaryDeadline:77,secondaryDeadline:88});s.epoch=12;s.channels[1]={id:'platform'};const channel=s.channels[1];
 a.setup(table(['first','second']), 'C:\\ODD');
 assert.ok(a.table!==old&&b.table===other);assert.deepEqual(a.table,{root:'C:\\ODD\\SOUNDS\\',names:['first','second']});assert.equal(a.root,a.table.root);assert.equal(a.nameCount,2);
 assert.deepEqual([a.epoch,a.count,a.primaryId,a.secondaryId,a.primaryDeadline,a.secondaryDeadline,s.epoch],[9,4,5,6,77,88,12]);assert.ok(s.channels[1]===channel);
 s.cache.forEach((row,i)=>assert.deepEqual({...row},{...rowsBefore[i],id:-1}));
});

test('invalid header leaves cache invalidation and table retirement visible without touching queue state',()=>{
 const s=shared(),a=owner(s);a.setup(table(['old']), 'ROOT');const oldRoot=a.root;
 s.cache.forEach(row=>row.id=9);a.count=3;a.epoch=11;
 assert.throws(()=>a.setup(bytes('wrong header\none\n'), 'ROOT'),/header/);
 assert.equal(a.table,null);assert.equal(a.nameCount,0);assert.equal(a.root,oldRoot);assert.ok(s.cache.every(row=>row.id===-1));assert.deepEqual([a.count,a.epoch],[3,11]);
});

test('name parse failure retains counted allocation and successful earlier slots rather than parse-then-swap',()=>{
 const s=shared(),a=owner(s);a.setup(table(['old']), 'OLD');
 assert.throws(()=>a.setup(bytes('Sounds root path=NEW\none\n  \nthree\n\n'), 'ROOT'),/unwritten sound name/);
 assert.equal(a.root,'ROOT\\NEW\\');assert.equal(a.nameCount,3);assert.ok(a.table!==null);assert.equal(a.table.names.length,3);
 assert.equal(a.table.names[0],'one');assert.equal(a.table.names[1],undefined);assert.equal(a.table.names[2],undefined);
 //The pure reader remains the same data-only API and strict error boundary.
 assert.throws(()=>readOddballzSoundTable(bytes('Sounds root path=NEW\none\n  \nthree\n\n'),'ROOT'),/unwritten sound name/);
 assert.deepEqual(readOddballzSoundTable(table(['a','b']),'ROOT'),{root:'ROOT\\SOUNDS\\',names:['a','b']});
});

test('two actual owners observe shared stop epoch lazily without clearing pending queues or local epochs',()=>{
 const s=shared();let stops=0,draws=0;const random={next(){draws++;return 65535;}},a=owner(s,{random,stopBackend(){assert.ok(this===a);stops++;}}),b=owner(s,{random});
 a.setup(table(['a']),'ROOT');a.primaryId=b.primaryId=8;a.secondaryId=b.secondaryId=9;
 a.enqueue(new Uint8Array(272));b.enqueue(new Uint8Array(272));assert.deepEqual([a.count,b.count],[1,1]);
 a.stop();assert.deepEqual([stops,draws,s.epoch,a.epoch,b.epoch,a.count,b.count],[1,1,-1,0,0,1,1]);
 a.expire();b.expire();assert.deepEqual([a.primaryId,a.secondaryId,b.primaryId,b.secondaryId,a.epoch,b.epoch],[-1,-1,-1,-1,-1,-1]);
 assert.deepEqual([a.count,b.count],[1,1]);Object.defineProperty(b,'stopBackend',{get(){assert.fail('unloaded stop must not inspect backend');}});
 b.stop();assert.deepEqual([stops,draws,s.epoch],[1,2,-1]);
});

test('loaded owner requires actual backend stop at call time and preserves original stop failure',()=>{
 const s=shared();let draws=0;const a=owner(s,{random:{next(){draws++;return 7;}}});a.setup(table(['a']),'ROOT');a.count=2;
 assert.throws(()=>a.stop(),e=>e instanceof Error&&!(e instanceof TypeError)&&/stopBackend/.test(e.message));assert.equal(draws,0);assert.equal(s.epoch,0);
 const error=Error('device failure');a.stopBackend=function(){throw error;};assert.throws(()=>a.stop(),e=>e===error);assert.equal(draws,0);assert.equal(a.count,2);assert.ok(a.table!==null);
});

test('shared callback reset is required and synchronous; setup performs no playback, clock or RNG calls',()=>{
 assert.throws(()=>sound.createOddballzSoundSharedState({}),e=>e instanceof Error&&!(e instanceof TypeError)&&/resetCallbackCount/.test(e.message));
 assert.throws(()=>shared(()=>Promise.resolve()),/synchronous/);
 const s=shared(),a=owner(s,{readTicks(){assert.fail('setup must not read ticks');},random:{next(){assert.fail('setup must not draw RNG');}},stopBackend(){assert.fail('setup must not stop playback');}});
 a.setup(table(['a']),'ROOT');a.setup(table([]),'ROOT');assert.equal(a.nameCount,0);assert.deepEqual(a.table.names,[]);
});
