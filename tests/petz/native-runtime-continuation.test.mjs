import test from 'node:test';
import assert from 'node:assert/strict';
import {runNativeTask,runNativeSynchronousTask,claimNativeTaskContinuation,nativeTaskContinuationPending,failNativeTaskContinuation} from '../../web/petz/native-runtime-continuation.js';
test('first yield is retained once and each resume continues the same native stack',()=>{
 const calls=[];function* task(){calls.push('begin');const answer=yield {kind:'write'};calls.push(answer);return 17;}
 const c=runNativeTask(task());assert.deepEqual(calls,['begin']);const i=claimNativeTaskContinuation(c);assert.equal(i.next().value.kind,'write');assert.deepEqual(calls,['begin']);assert.deepEqual(i.next(true),{done:true,value:17});assert.deepEqual(calls,['begin',true]);assert.equal(nativeTaskContinuationPending(c),false);assert.throws(()=>claimNativeTaskContinuation(c),/one claim/);
});
test('synchronous wrapper rejects suspension without replay or implicit cleanup',()=>{
 let n=0;function* task(){try{n++;yield 1;}finally{n+=10;}}
 let c;assert.throws(()=>runNativeSynchronousTask(task()),e=>{c=e.continuation;return /asynchronous/.test(e.message);});assert.equal(n,1);const error=Error('write failed');assert.throws(()=>failNativeTaskContinuation(c,error),e=>e===error);assert.equal(n,11);assert.equal(nativeTaskContinuationPending(c),false);
});
test('terminal values and native failure identity pass through unchanged',()=>{
 assert.equal(runNativeSynchronousTask((function*(){return 23;})()),23);const e=Error('native');const c=runNativeTask((function*(){yield 1;throw e;})());const i=claimNativeTaskContinuation(c);i.next();assert.throws(()=>i.next(),x=>x===e);assert.equal(nativeTaskContinuationPending(c),false);
});
