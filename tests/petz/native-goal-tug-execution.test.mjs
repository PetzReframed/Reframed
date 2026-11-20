import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeGoalTugExecution} from '../../web/petz/native-goal-tug-execution.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),raw=heap.hostServices.allocateNativePetConstruction(32),actor={execution:createNativeHeapRecordViews(heap,raw).record(0,32)},world={getNativeTugGoalStackBytes:n=>new Uint8Array(n).fill(0xa5)};actor.execution.field0={address:0x5b7e28};return{heap,actor,world,api:createNativeGoalTugExecution(world)};}
test('tug goal captures relation before pair callbacks and preserves native selection order',()=>{
 for(const [relation,first,second,sample,actions,slots] of [[1,1,0,0,[349,350],[0x760,0x920,0x804]],[1,0,1,0,[350,349],[0x760,0x920,0x924,0x804]],[0,0,0,196,[315,316],[0x760,0x920,0x924,0x804]],[0,0,0,200,[317,318],[0x760,0x920,0x924,0x804]],[1,0,0,0,[307,308],[0x760,0x920,0x924,0x804]]]){
  const f=fixture(),peer={},token={field24:peer},calls=[];let out,random=0;
  f.world.nextRandom=()=>{random++;return sample;};
  f.world.invokeNativeTugGoalVirtual=(a,t,s,...args)=>{calls.push(s);assert.equal(token.flag139,1);if(s===0x760){assert.deepEqual([args[0],args[2]],[peer,0]);out=args[1];out.field8=relation;token.field24={};return;}if(s===0x920){assert.equal(args[0],peer);out.field8=99;return first;}if(s===0x924){assert.equal(args[0],peer);return second;}assert.deepEqual(args,[token,...actions,50]);};
  f.api.execute(f.actor,token);assert.deepEqual(calls,slots);assert.equal(random,Number(!first&&!second&&relation===0));
 }
});
test('tug coordinator preserves drop-before-approach and retries through live manager',()=>{
 const f=fixture(),events=[],token={field34:0,field3c:0};
 f.world.invokeNativeTugGoalVirtual=(a,t,s,...args)=>events.push([s,...args]);
 f.api.coordinate(f.actor,token,349,350,50);assert.deepEqual(events,[[0x3a0,-1,666],[0x808,token,50,26,50]]);
 token.field3c=1;events.length=0;f.api.coordinate(f.actor,token,349,350,50);assert.deepEqual(events,[[0x80c,token,349,350]]);
 for(const status of[-1,1,2,5]){token.field34=status;events.length=0;f.api.coordinate(f.actor,token,1,2,3);assert.deepEqual(events,[]);}
 token.field34=4;f.api.coordinate(f.actor,token,1,2,3);assert.equal(token.field34,5);
});

test('tug coordinator restarts current goal through the manager loaded after the first callback',()=>{
 const f=fixture(),first={field0:{}},second={field0:{}},current={field34:9},token={field34:3,field3c:0};f.actor.execution={field0:{address:0x5b7e28},field3d50:first};const events=[];
 f.world.invokeNativeTugGoalManagerVirtual=(m,t,s)=>{events.push([m,s]);if(s===0xc){assert.equal(m,first);f.actor.execution.field3d50=second;return current;}assert.equal(m,second);assert.equal(token.field3c,1);assert.equal(current.field34,0);};
 f.api.coordinate(f.actor,token,1,2,3);assert.deepEqual(events,[[first,0xc],[second,0x14]]);f.api.coordinate(f.actor,token,1,2,3);assert.equal(token.field34,5);
});
test('tug approach resolves simultaneous initiators before publishing event and captures peer table',()=>{
 const f=fixture(),peer={execution:{field0:{},field3d50:{field0:{}}}},token={field4:33,field24:peer,field28:1,field30:99},other={field4:33,field28:1};
 f.world.invokeNativeTugGoalManagerVirtual=()=>other;
 f.api.approach(f.actor,token,50,26,50);assert.deepEqual([token.field44,token.field28,token.field30,token.field68,token.field6c,token.field70],[30,0,-1,0,50,undefined]);
 other.field28=0;token.field28=1;const table=peer.execution.field0,empty={};Object.defineProperty(f.world,'global66acf8',{get(){peer.execution.field0={};return empty;}});
 f.world.invokeNativeTugGoalVirtual=(actor,t,slot,...args)=>{assert.equal(actor,peer);assert.equal(t,table);assert.equal(slot,0x790);assert.deepEqual(args,[26,f.actor,empty]);assert.deepEqual([token.field68,token.field6c,token.field70],[1,50,50]);throw Error('event failure');};
 assert.throws(()=>f.api.approach(f.actor,token,50,26,50),/event failure/);assert.equal(token.field44,30);
});
