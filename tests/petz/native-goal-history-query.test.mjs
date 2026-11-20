import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeGoalHistoryQuery} from '../../web/petz/native-goal-history-query.js';
import {nativeGoalHistoryArray} from '../../web/petz/native-goal-history.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),raw=heap.hostServices.allocateNativePetConstruction(36),rows=nativeGoalHistoryArray(raw);for(let i=0;i<3;i++)Object.assign(rows[i],{field4:20+i,field8:100+i});const manager={field168:raw,field16c:3};return{heap,rows,manager};}
test('empty and absent history retain the first clock call without sampling twice',()=>{
 const f=fixture();let calls=0;const api=createNativeGoalHistoryQuery({nextUnixTime:()=>++calls});assert.equal(api.recent(f.manager,99,60),0);assert.equal(calls,1);f.manager.field16c=0;assert.equal(api.recent(f.manager,21,60),0);assert.equal(calls,2);
});
test('duration comparison is strict, signed, and uses first matching row',()=>{
 for(const [now,duration,want]of[[160,60,0],[159,60,1],[90,0,1],[100,0,0],[-2147483648,1,0]]){
  const f=fixture();f.rows[1].field4=20;f.rows[1].field8=now;let calls=0;const api=createNativeGoalHistoryQuery({nextUnixTime:()=>{calls++;return now;}});assert.equal(api.recent(f.manager,20,duration),want);assert.equal(calls,2);
 }
});
test('first clock mutation precedes count capture; second uses captured import and saved row timestamp',()=>{
 const f=fixture();let calls=0;const world={nextUnixTime(){calls++;if(calls===1){f.manager.field16c=1;f.rows[0].field8=100;world.nextUnixTime=()=>{throw Error('reloaded time import');};return 1000;}f.rows[0].field8=0;f.manager.field168=null;return 159;}};
 assert.equal(createNativeGoalHistoryQuery(world).recent(f.manager,20,60),1);assert.equal(calls,2);
});
test('CRT qword conversion retains signed low DWORD when two time_t values span int32 limits',()=>{
 for(const [now,stamp,want]of[[100,-2147483648,1],[-2147483648,100,0],[2147483647,-2147483648,1]]){
  const f=fixture();f.rows[0].field8=stamp;assert.equal(createNativeGoalHistoryQuery({nextUnixTime:()=>now}).recent(f.manager,20,1),want);
 }
});
