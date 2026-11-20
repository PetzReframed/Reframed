import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeDownloadedScripts} from '../../web/petz/native-downloaded-scripts.js';

// PopScript's actionDone residency branch (482a29..482b45) for a shared-heap pet: an
// action still marked in use (+1a) or out of range clears +3388; otherwise the first
// pass arms +3388 and the next one unloads the downloaded actions (47d800) once the
// active stack has been read to its end and +2d64 is clear.
function fixture({action=100000,inUse=0,end=4,cursor=4,busy=0}={}){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices};
 const actor=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x4be4),'pet'),s=actor.execution;
 for(const base of [0x3390,0x33a0,0x33ac,0x33b8,0x33c8,0x33d4,0x33e0]){s[`field${base.toString(16)}`]=null;s[`field${(base+4).toString(16)}`]=0;s[`field${(base+8).toString(16)}`]=0;}
 const rows=world.allocateNativePetConstruction(64);new DataView(heap.bytes(rows).buffer,heap.bytes(rows).byteOffset).setInt16(0x20+0x1a,inUse,true);
 s.field33ac=rows;s.field33b0=2;s.field33a4=3;s.field339c=100002;s.field338c=2;s.field3030=action;s.flag3389=1;s.flag3388=0;s.field2d64=busy;s.field3084=0;s.field31b8=0;
 actor.stackReset={activeStack:'a',stacks:{a:{field90:end,field98:cursor}}};
 // A Ballz frame-data ring of one node holding frames 0..9 and no downloaded frames (+17c).
 const raw=world.allocateNativePetConstruction(0x180),views=createNativeHeapRecordViews(heap,raw);views.pointers.add(4);views.pointers.add(0x17c);
 const root=views.record(0,0x180);root.field4=root;root.field154=10;root.field158=0;root.field17c=null;s.field3080=root;
 return{actor,s,api:createNativeDownloadedScripts(world)};
}

test('residency arms +3388 on the first pass and unloads the downloaded actions on the next',()=>{
 const {actor,s,api}=fixture({action:100001});
 api.completeResidency(actor);assert.equal(s.flag3388,1);assert.equal(s.field338c,2);assert.equal(s.flag3389,1);
 api.completeResidency(actor);
 assert.equal(s.field338c,0,'47d800 drops the downloaded actions');assert.equal(s.flag3389,0,'and the removal request');
});

test('an action in use or out of range clears +3388; a busy pet or an unread stack only waits',()=>{
 const used=fixture({action:100001,inUse:1});used.s.flag3388=1;used.api.completeResidency(used.actor);
 assert.equal(used.s.flag3388,0);assert.equal(used.s.field338c,2);
 const range=fixture({action:-1});range.s.flag3388=1;range.api.completeResidency(range.actor);assert.equal(range.s.flag3388,0);
 for(const options of [{busy:1},{end:5,cursor:4}]){
  const f=fixture({action:100001,...options});f.s.flag3388=1;f.api.completeResidency(f.actor);
  assert.equal(f.s.flag3388,1,JSON.stringify(options));assert.equal(f.s.field338c,2,JSON.stringify(options));
 }
});
