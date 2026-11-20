import test from 'node:test';import assert from 'node:assert/strict';
import {wrapCallingUpdates} from './native-snow-selected-slide-call-setup.mjs';
test('calling probe forwards exact receiver/arguments/yield/result once; unrelated phases unobserved',()=>{
 const pet={},owner={},receiver={},events=[],args=[];function* original(...a){assert.equal(this,owner);args.push(a);yield 3;return 7;}
 const wrapped=wrapCallingUpdates(original,pet,()=>events.push('before'),()=>events.push('after'),()=>assert.fail());
 const g=wrapped.call(owner,pet,receiver,8,9);assert.deepEqual(g.next(),{value:3,done:false});assert.deepEqual(events,['before']);assert.deepEqual(g.next(),{value:7,done:true});assert.deepEqual(events,['before','after']);assert.deepEqual(args,[[pet,receiver,8,9]]);
 const other=wrapped.call(owner,pet,receiver,7);other.next();other.next();assert.deepEqual(events,['before','after']);
});
test('native failure and abandoned update never record successful calling motion',()=>{
 const pet={},fault={nativeCode:5},events=[];function* original(){yield 1;throw fault;}
 const wrapped=wrapCallingUpdates(original,pet,()=>events.push('before'),()=>events.push('after'),e=>events.push(e));
 let g=wrapped(pet,null,8);g.next();assert.throws(()=>g.next(),e=>e===fault);assert.deepEqual(events,['before',fault]);
 events.length=0;g=wrapped(pet,null,8);g.next();g.return();assert.deepEqual(events,['before']);
});
