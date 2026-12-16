import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeGoalManagerSelection} from '../../web/petz/native-goal-manager-selection.js';
import {createNativePetManagers} from '../../web/petz/native-pet-managers.js';
import {constructNativeSpriteReference} from '../../web/petz/native-reference-link.js';
function fixture(weights,draw=0){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),alloc=n=>heap.hostServices.allocateNativePetConstruction(n),raw=alloc(0x24),views=createNativeHeapRecordViews(heap,raw);for(const at of [0,4,0x10])views.pointers.add(at);const manager=views.record(0,0x24),rows=alloc(weights.length*0x3c),data=new DataView(rows.buffer,rows.byteOffset,rows.length),events=[];manager.field0={address:0x5bf1ec};manager.field4=rows;manager.field8=weights.length;manager.field10={};weights.forEach((weight,i)=>{const at=i*0x3c;data.setInt32(at+4,50+i,true);data.setInt32(at+0x34,weight,true);data.setInt32(at+0x38,80+i,true);data.setInt32(at+0x28,-7,true);data.setInt32(at+0x2c,123,true);data.setInt32(at+0x30,456,true);});const world={...heap.hostServices,getNativeGoalManagerSelectionStackBytes:n=>new Uint8Array(n).fill(0xa5),nextRandom:()=>{events.push('rng');return draw*4;},invokeNativeGoalSelectionManagerVirtual:(owner,table,slot,token)=>{assert.equal(owner,manager);assert.equal(table,manager.field0);assert.equal(slot,0x10);events.push(['insert',token.field4,token.field38]);assert.deepEqual([token.field28,token.field2c,token.field30],[-7,123,456]);assert.equal(token.field40.field4,-1);assert.equal(token.field40.field38,-1);assert.equal(token.flag138,0);assert.equal(token.backing[0x139],0xa5);}};return{heap,world,manager,rows,data,events,api:createNativeGoalManagerSelection(world)};}
test('inclusive native weighted choice skips zero weights and preserves endpoint bias and selected priority',()=>{
 for(const [draw,id,priority] of [[0,51,81],[2,51,81],[3,52,82],[5,52,82]]){const f=fixture([0,2,3],draw);f.api.choose(f.manager,999);assert.deepEqual(f.events,['rng',['insert',id,priority]]);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});}
});
test('empty and nonpositive signed totals do not consume shared RNG or insert goals',()=>{
 for(const weights of [[],[0,0],[-4,2],[0x7fffffff,1]]){const f=fixture(weights);f.api.choose(f.manager,0);assert.deepEqual(f.events,[]);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});}
});
test('selected request inserts into the actual constructed ten-slot manager without a selection callback',()=>{
 const f=fixture([2,3],5),actor={execution:{field0:{address:0x5b7e28},field3ce4:0,field3b7c:constructNativeSpriteReference({}),field3ef8:constructNativeSpriteReference({}),field3ef4:null,field3b8c:9}};
 f.world.nextUnixTime=()=>123;delete f.world.invokeNativeGoalSelectionManagerVirtual;
 const manager=f.heap.hostServices.allocateNativePetConstruction(0x174),managers=createNativePetManagers(actor,f.world);managers.constructGoalManager(manager);managers.initGoalManager(manager);actor.execution.field3d50=manager;
 f.world.freeNativePetConstruction(manager.field4);manager.field4=f.rows;manager.field8=2;manager.fieldc=2;
 f.api.choose(manager,0);assert.equal(manager.field14.length,10);assert.deepEqual([manager.field14[0].field4,manager.field14[0].field38,manager.field14[0].field28,manager.field14[0].field2c,manager.field14[0].field30],[51,81,-7,123,456]);assert.equal(manager.field14[0].field40.field4,-1);assert.equal(actor.execution.field3b8c,-1);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});
test('RNG callback replaces live request storage while original count and total stay captured',()=>{
 const f=fixture([2,3],2),replacement=f.heap.hostServices.allocateNativePetConstruction(0x78);replacement.set(f.rows);const d=new DataView(replacement.buffer,replacement.byteOffset,replacement.length);d.setInt32(0x34,1,true);d.setInt32(0x3c+0x34,4,true);const next=f.world.nextRandom;f.world.nextRandom=()=>{f.manager.field4=replacement;f.manager.field8=0;return next();};f.api.choose(f.manager,0);assert.deepEqual(f.events,['rng',['insert',51,81]]);
});
test('weight scans reread the same allocation after the random draw',()=>{
 const f=fixture([3,2],1),next=f.world.nextRandom;
 f.world.nextRandom=()=>{
  f.data.setInt32(0x34,0,true);
  f.data.setInt32(0x3c+0x34,5,true);
  return next();
 };
 f.api.choose(f.manager,0);
 assert.deepEqual(f.events,['rng',['insert',51,81]]);
});
test('a partial request with a readable weight still fails before the random draw',()=>{
 const f=fixture([1]),short=f.heap.hostServices.allocateNativePetConstruction(0x38);
 short.set(f.rows.subarray(0,short.length));
 f.manager.field4=short;
 assert.throws(()=>f.api.choose(f.manager,0),/allocated receiver backing/);
 assert.deepEqual(f.events,[]);
});
test('a custom binder still observes both link projections during each weight scan',()=>{
 const f=fixture([2]),bind=f.heap.bindView,offsets=[];
 f.heap.bindView=(record,raw)=>{
  if(raw===f.rows)offsets.push(record.backing.byteOffset-raw.byteOffset);
  return bind(record,raw);
 };
 f.api.choose(f.manager,0);
 assert.deepEqual(offsets,[0,8,24,0,8,24,0,8,24]);
 assert.deepEqual(f.events,['rng',['insert',50,80]]);
});
test('actual temporary reference links survive insertion and retire on success or native failure only',()=>{
 for(const failure of [null,'native','host']){const f=fixture([1]),head={field0:{address:0x5a76ac}},target={field130:{field4:0}};head.field4=head;head.field8=head;f.heap.writePointer(f.rows,0x14,target);f.heap.writePointer(f.rows,0x24,target);f.world.resolveReferenceLinkHead=(value,offset)=>{assert.equal(value,target);assert.equal(offset,0x130);return head;};let captured;const error=Object.assign(Error('insert failed'),failure==='native'?{nativeCode:6}:{});f.world.invokeNativeGoalSelectionManagerVirtual=(_m,_t,_slot,token)=>{captured=token;assert.equal(token.field8.fieldc,target);assert.equal(token.field18.fieldc,target);assert.notEqual(head.field4,head);if(failure)throw error;};if(failure)assert.throws(()=>f.api.choose(f.manager,0),e=>e===error);else f.api.choose(f.manager,0);if(failure==='host'){assert.notEqual(head.field4,head);assert.equal(f.heap.stackDiagnostics().frames,1);}else{assert.equal(head.field4,head);assert.equal(head.field8,head);assert.equal(f.heap.stackDiagnostics().frames,0);assert.throws(()=>captured.field4,/freed|retired|released/);}}
});
