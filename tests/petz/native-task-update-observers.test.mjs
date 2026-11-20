import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('./native-two-pet-persistence-fixture.js',import.meta.url),'utf8');
const start=source.indexOf('export function observeTwoPets('),end=source.indexOf('\nexport function ',start+1);
const observeTwoPets=Function(source.slice(start,end).replace('export ','')+';return observeTwoPets;')();
test('task observer captures selection before suspension and counts only a completed update',()=>{
 const actor={execution:{field3694:3004,field39a8:0}},intent={save:true},host={},table={},world={*dispatchWorldSpriteUpdateTask(a,h,slot,...args){assert.equal(this,world);assert.equal(a,actor);assert.equal(h,host);assert.equal(slot,8);assert.deepEqual(args,[table]);yield intent;return 73;}};
 const snapshot=observeTwoPets({owners:{world}},[3004]),task=world.dispatchWorldSpriteUpdateTask(actor,host,8,table);
 assert.deepEqual(snapshot(),{3004:0});assert.deepEqual(task.next(),{value:intent,done:false});assert.deepEqual(snapshot(),{3004:0});
 actor.execution.field3694=7;actor.execution.field39a8=0x200;
 assert.deepEqual(task.next(),{value:73,done:true});assert.deepEqual(snapshot(),{3004:1});
});
test('task observer forwards injected failure identity without counting an unfinished update',()=>{
 const actor={execution:{field3694:3004,field39a8:0}},failure=Error('save failed'),world={*dispatchWorldSpriteUpdateTask(){yield {save:true};}};
 const snapshot=observeTwoPets({owners:{world}},[3004]),task=world.dispatchWorldSpriteUpdateTask(actor,{},8);task.next();assert.throws(()=>task.throw(failure),e=>e===failure);assert.deepEqual(snapshot(),{3004:0});
});
