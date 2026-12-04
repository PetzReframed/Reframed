// node --expose-gc tests/petz/benchmark-native-buffer-registration.mjs <baseline-commit>
// Re-register four stack ranges in one retained slab. Run each implementation twice
// and check that stale registered aliases fail even when their range is reused.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {setImmediate} from 'node:timers/promises';
import {fileURLToPath} from 'node:url';
import * as candidate from '../../web/shared/native-runtime-memory.js';

const revision=process.argv[2];
if (!/^[a-f0-9]{7,40}$/i.test(revision??'') || !global.gc)
  throw Error('Provide a Git commit and start Node with --expose-gc.');
const cwd=fileURLToPath(new URL('../../',import.meta.url));
const source=execFileSync('git',['show',revision+':web/shared/native-runtime-memory.js'],{cwd});
const baseline=await import('data:text/javascript;base64,'+source.toString('base64'));

async function measure(api) {
  await setImmediate();
  global.gc();
  const initial=process.memoryUsage().heapUsed;
  const slab=new Uint8Array(1024);
  const heap=api.createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
  const sampled=[];
  let stale;
  for (let i=0;i<3000;i++) {
    const offset=(i%4)*256;
    const raw=slab.subarray(offset,offset+256);
    heap.registerStackStorage(raw);
    const small=heap.bytes(raw,4,8);
    assert.equal(heap.owner(small),raw);
    if (i===0) stale=small;
    if (i%10===1) sampled.push(new WeakRef(raw));
    heap.releaseStackStorage(raw);
  }
  // WeakRef targets stay live until their current JavaScript job has finished.
  for (let i=0;i<3;i++) { await setImmediate();global.gc(); }
  const bytes=process.memoryUsage().heapUsed-initial;
  const live=sampled.filter(ref=>ref.deref()).length;
  assert.equal(api.nativeRuntimeMemoryFor(slab.subarray(1,2)),heap);
  assert.throws(()=>heap.bytes(stale),/not been freed/);
  return {registrations:3000,heapBytes:bytes,sampled:sampled.length,live};
}

for (const variant of ['baseline','candidate','candidate','baseline'])
  console.log(JSON.stringify({variant,...await measure(variant==='baseline'?baseline:candidate)}));
