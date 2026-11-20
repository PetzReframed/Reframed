import test from 'node:test';
import assert from 'node:assert/strict';
import { createNativePetBiorhythms } from '../../web/petz/native-pet-biorhythms.js';
import { createNativeRuntimeMemory } from '../../web/shared/native-runtime-memory.js';
import { nativePetzInfoTraits } from '../../web/petz/native-petz-info-storage.js';

function fixture(raw = false) {
  const heap = createNativeRuntimeMemory({ allocateBytes: size => new Uint8Array(size).fill(0xa5) });
  const allocation = raw ? heap.hostServices.allocateNativePetConstruction(9 * 44) : Array.from({ length: 9 }, () => ({}));
  const rows = nativePetzInfoTraits(allocation);
  rows.forEach((row, index) => Object.assign(row, { field0: { address: 0x5a95bc },
    field4: index + 11, field1c: 3, field14: 77, field18: 88, field28: 123 }));
  const info = { field9b0: { field0: allocation }, flag4: 0, field48: 1000 };
  const actor = { execution: { field0: { address: 0x5b7e28 }, field4b64: info, flag3e14: 0, field3e44: 999 } };
  const shell = { field274: {}, flag2b: 0 }, draws = [], events = [];
  const world = { getScriptCallbackGlobals: () => shell,
    nextUnixTime: () => { events.push('time'); return 1000; },
    nextRandom: () => { events.push('random'); return draws.shift() ?? 32767; } };
  return { actor, info, rows, heap, allocation, shell, world, draws, events, run: () => createNativePetBiorhythms(actor, world).load() };
}
test('recent saved pet retains all values while configuring nine live raw biorhythms', () => {
  const f = fixture(true); f.run();
  assert.deepEqual(f.rows.map(row => row.field4), [11,12,13,14,15,16,17,18,19]);
  assert.deepEqual(f.rows.map(row => row.field1c), [2,2,1,2,2,1,2,1,1]);
  assert.deepEqual(f.rows.map(row => row.field20), [0,1,2,3,4,5,6,7,8]);
  assert.deepEqual(f.rows.map(row => row.field14), [0,0,77,0,0,77,10,77,77]);
  assert.deepEqual(f.rows.map(row => row.field18), [30,30,88,5,5,88,10,88,88]);
  assert.ok(f.rows.every(row => row.field28 === 123));
  assert.deepEqual(f.events, ['time']); assert.equal(f.actor.execution.field3e44, -1);
  assert.equal(new DataView(f.allocation.buffer, f.allocation.byteOffset).getInt32(6 * 44 + 0x18, true), 10);
});
test('new pet initializes age and mood then takes only reached random draws', () => {
  const f = fixture(); f.shell.field274 = null; f.draws.push(0, 4 * 17, 0, 4 * 31); f.run();
  assert.deepEqual(f.rows.map(row => row.field4), [100,50,50,67,0,81,0,0,12]);
  assert.deepEqual(f.events, ['random','random','random','random']);
});
test('special pet uses age30 and skips the elapsed clock, even with active source', () => {
  const f = fixture(); f.actor.execution.flag3e14 = 1; f.run();
  assert.equal(f.rows[8].field4,30); assert.equal(f.rows[2].field4,50);
  assert.deepEqual(f.events,['random','random']);
});
test('elapsed reset uses truncated minutes and the wrapped DWORD time_t difference', () => {
  for (const [elapsed, resets] of [[1859,false],[1860,true],[-1860,false]]) {
    const f=fixture(); f.world.nextUnixTime=()=>1000+elapsed; f.run();
    assert.equal(f.rows[0].field4,resets?100:11);
    assert.equal(f.events.length,resets?2:0);
  }
  // Original-bug correction: elapsed time continues across 2038-01-19.
  for (const [then, now, resets] of [[-2147483648,2147483647,false],[2147483000,(2147483000+1860)|0,true],[2147483000,(2147483000+1859)|0,false]]) {
    const f=fixture(); f.info.field48=then; f.world.nextUnixTime=()=>now; f.run();
    assert.equal(f.rows[0].field4,resets?100:11);
  }
});
test('low mood selects25 percent threshold and nonpositive age suppresses illness range draw', () => {
  const f=fixture(); f.info.flag4=1; f.rows[8].field4=0; f.draws.push(4*24,4*50,0); f.run();
  assert.equal(f.rows[3].field4,100); assert.equal(f.rows[5].field4,0);
  assert.deepEqual(f.events,['random','random','random']);
});
test('configuration reloads receiver for every call and preserves setter order', () => {
  const f=fixture(), events=[]; const replacement={...f.info,field9b0:{field0:f.rows.map(row=>({...row}))}};
  f.world.invokePetStartupBiorhythm=(actor,row,table,slot,...args)=>{
    assert.equal(table.address,0x5a95bc); events.push([row,slot,...args]);
    if(events.length===1)actor.execution.field4b64=replacement;
  };
  f.run();
  assert.equal(events[0][0],f.rows[0]); assert.equal(events[1][0],replacement.field9b0.field0[0]);
  assert.deepEqual(events.filter(row=>row[1]===4).map(row=>row[3]),[0,1,2,3,4,6,5,7,8]);
  assert.equal(events.length,19);
});
test('time callback reloads saved timestamp and reached failures preserve configuration', () => {
  const f=fixture(); f.world.nextUnixTime=()=>{f.info.field48=0;return 1860;}; f.run();
  assert.equal(f.rows[0].field4,100);
  const broken=fixture(); broken.rows[3].field0={address:123};
  assert.throws(broken.run,/unknown trait virtual/);
  assert.equal(broken.rows[2].field1c,1); assert.equal(broken.rows[4].field1c,3);
  assert.equal(broken.actor.execution.field3e44,999);
});
test('unknown actor virtuals and asynchronous services do not fabricate successful initialization',()=>{
  const f=fixture(); f.actor.execution.field0={module:{},rva:100};
  assert.throws(f.run,/unknown virtual930/);
  f.world.getPetLnzFlag3e14=()=>Promise.resolve(0);
  assert.throws(f.run,/synchronous getPetLnzFlag3e14/);
  assert.equal(f.actor.execution.field3e44,999);
});
