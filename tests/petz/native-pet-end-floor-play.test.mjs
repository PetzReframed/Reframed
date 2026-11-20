import test from 'node:test';import assert from 'node:assert/strict';
import {createNativePetEndFloorPlay} from '../../web/petz/native-pet-end-floor-play.js';
const table={address:0x5bf1ec},pet={address:0x5b88c0};
test('620 gates on active byte and captures argument before clearing; reloads manager after reset',()=>{
 const events=[],newManager={field0:table},oldManager={};const s={field0:pet,flag496c:0,field3cb4:7,field3d50:oldManager},actor={execution:s};
 const h=createNativePetEndFloorPlay({resetStack(a,...args){assert.equal(a,actor);assert.equal(s.flag496c,0);assert.equal(s.field3cb4,-1);events.push(args);s.field3d50=newManager;},invokeNativeEndFloorPlayManagerVirtual(m,t,slot,...args){assert.equal(m,newManager);events.push([slot,...args]);}});
 h.invoke(actor,0x620,1);assert.equal(s.field3cb4,7);s.flag496c=1;h.invoke(actor,0x620,256);assert.equal(s.field3cb4,-1);assert.deepEqual(events,[]);s.flag496c=1;h.invoke(actor,0x620,257);assert.deepEqual(events,[[0,5],[0x2c,1]]);
});
test('manager equality/disable/empty goal avoid dispatch; low byte is retained',()=>{
 const h=createNativePetEndFloorPlay({}),gm={flag20:2};h.enable(gm,258);assert.equal(gm.flag20,2);h.enable(gm,256);assert.equal(gm.flag20,0);gm.field14=[{flag138:0,field4:-1}];h.enable(gm,257);assert.equal(gm.flag20,1);
});
test('temporary goal deletes then reloads manager table for update',()=>{
 const replacement={address:123},calls=[],gm={flag20:0,field0:table,field14:[{flag138:1,field4:77}]};
 const h=createNativePetEndFloorPlay({invokeNativeEndFloorPlayManagerVirtual(m,t,slot,...a){calls.push([t,slot,...a]);assert.equal(m.flag20,1);if(slot===0x24)m.field0=replacement;}});h.enable(gm,1);assert.deepEqual(calls,[[table,0x24,0,1],[replacement,0x14]]);
});
test('persistent goal uses real 5c publication before update, and captured goal after flag getter',()=>{
 const goal={field4:8},other={field4:-1,field74:0},gm={flag20:0,field0:table,field14:[goal]};Object.defineProperty(goal,'flag138',{get(){gm.field14=[other];return 0;}});
 const seen=[];const h=createNativePetEndFloorPlay({invokeNativeEndFloorPlayManagerVirtual(m,t,slot,...a){seen.push([slot,...a]);}});h.enable(gm,1);assert.deepEqual(seen,[[0x5c,2]]);
 // The default 5c path publishes the actual embedded status; update's native flag gate then returns.
 gm.flag20=0;createNativePetEndFloorPlay({}).managerVirtual(null,gm,table,0x5c,2);assert.equal(other.field74,2);
});
test('reset/delete exceptions preserve prior native writes and stop later calls',()=>{
 const error=new Error('native failure'),s={field0:pet,flag496c:1,field3cb4:9};const h=createNativePetEndFloorPlay({resetStack(){throw error;}});assert.throws(()=>h.invoke({execution:s},0x620,1),e=>e===error);assert.equal(s.flag496c,0);assert.equal(s.field3cb4,-1);
 const gm={field0:table,flag20:0,field14:[{flag138:1}]};let calls=0;assert.throws(()=>createNativePetEndFloorPlay({invokeNativeEndFloorPlayManagerVirtual(){calls++;throw error;}}).enable(gm,1),e=>e===error);assert.equal(gm.flag20,1);assert.equal(calls,1);
});
test('620 default enable/status/update chain holds prior stores while actual plan dispatch suspends',()=>{const events=[],plan={field34:1,field38:0,field44:0,field48:0,field3c:0,field40:0},goal={field4:56,field34:1,field38:10,flag138:0,field40:plan},s={field0:pet,flag496c:1,field3cb4:17,field338c:0},actor={execution:s},gm={field0:table,field10:actor,field14:[goal,...Array.from({length:9},()=>({field4:-1}))],flag20:0};s.field3d50=gm;const world={resetStack(){events.push('reset');},dispatchPettingPlanTask:function*(a,p){assert.equal(a,actor);assert.equal(p,plan);events.push('plan');yield 'save';}};const task=createNativePetEndFloorPlay(world).invokeTask(actor,0x620,1);assert.equal(task.next().value,'save');assert.deepEqual(events,['reset','plan']);assert.deepEqual([s.flag496c,s.field3cb4,gm.flag20,goal.field74,plan.field38],[0,-1,1,2,0]);assert.equal(task.next().done,true);assert.equal(plan.field38,1);assert.deepEqual(events,['reset','plan']);});
