import test from 'node:test';import assert from 'node:assert/strict';
import {closePendingOperation} from './browser-mod-music-idb-fixture.mjs';
const expected={ok:false,name:'AbortError',error:'Music store aborted',mutateCalled:false,revisionBefore:3};
function connection(broken){let closed=false;return{metadata:async()=>({revision:3,bytes:500,count:1}),close(){if(!broken)closed=true;},change(key,revision,mutate){assert.equal(revision,3);return new Promise((resolve,reject)=>queueMicrotask(()=>{if(closed)reject(new DOMException('Music store aborted','AbortError'));else resolve(mutate({revision:3,bytes:500,count:1}).meta);}));}};}
test('pending-close oracle uses current revision and accepts actual abort only',async()=>assert.deepEqual(await closePendingOperation(connection(false)),expected));
test('no-op close reaches successful mutation and fails exact accepted oracle',async()=>{const result=await closePendingOperation(connection(true));assert.equal(result.ok,true);assert.equal(result.mutateCalled,true);assert.equal(result.meta.revision,4);assert.notDeepEqual(result,expected);});
