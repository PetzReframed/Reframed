import test from 'node:test';import assert from 'node:assert/strict';
import {observeExit} from './native-beach-held-exit-fixture.mjs';
for(const kind of ['kill','drop'])test(`${kind} observer delegates original exactly once and preserves return/throw`,()=>{
 const world={},receiver={},expected={};let snapshots=0,calls=0;
 const p={world,pet:receiver,beach:receiver,events:[],snapshot:()=>({n:++snapshots})},G={__beachHeldProbe:p};
 assert.equal(observeExit(kind,world,receiver,(...args)=>{calls++;assert.deepEqual(args,[receiver,7]);return expected;},[receiver,7],G),expected);
 assert.equal(calls,1);assert.equal(p.events.length,1);assert.equal(p.events[0].completed,true);assert.deepEqual([p.events[0].before.n,p.events[0].after.n],[1,2]);
 const error=Error('original');assert.throws(()=>observeExit(kind,world,receiver,()=>{calls++;throw error;},[],G),e=>e===error);assert.equal(calls,2);assert.equal(p.events[1].completed,false);
});
test('metadata failure and cap never suppress or repeat original',()=>{
 const world={},pet={},p={world,pet,events:[],snapshot(){throw Error('probe');}},G={__beachHeldProbe:p};let calls=0;
 assert.equal(observeExit('drop',world,pet,()=>{calls++;return 4;},[],G),4);assert.match(p.error,/probe/);assert.equal(calls,1);
 p.events=Array(32).fill({});assert.equal(observeExit('drop',world,pet,()=>{calls++;return 5;},[],G),5);assert.equal(p.overflow,true);assert.equal(calls,2);
});
test('unselected receiver is untouched and unobserved',()=>{
 const world={},p={world,pet:{},beach:{},events:[],snapshot(){throw Error('must not read');}};let calls=0;
 assert.equal(observeExit('kill',world,{},()=>{calls++;return 3;},[],{__beachHeldProbe:p}),3);assert.equal(calls,1);assert.equal(p.events.length,0);
});
