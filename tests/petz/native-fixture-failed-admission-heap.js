// The browser-safe assertions (native-fixture-assert.js): the saved-pet world fixture loads this module in a page too.
import {fixtureAssert as assert} from './native-fixture-assert.js';

// Original deferred HMODULE queue reserve46d20d grows malloc0 to one DWORD;
// flush46d170 clears count, retaining its backing/capacity. This fixture injects
// one failed breed admission, not arbitrary queue activity or allocation slack.
export function captureFixtureFailedAdmissionHeap(heap,queue){
 const before=heap.diagnostics(),owner=heap.owner(queue.field0),bytes=heap.bytes(owner).length,capacity=queue.field8;
 assert.equal(queue.field4,0,'failed-admission baseline has no pending unloads');
 assert.ok(Number.isInteger(capacity)&&capacity>=0);
 assert.equal(bytes,capacity*4,'actual queue backing matches its native capacity');
 return {verify(){
  assert.equal(queue.field4,0,'failed admission has completed its deferred unload');
  const current=heap.owner(queue.field0),afterBytes=heap.bytes(current).length;
  let retainedBytes=0;
  if(current===owner){
   assert.equal(queue.field8,capacity,'unchanged backing cannot change capacity');
   assert.equal(afterBytes,bytes);
  }else{
   assert.equal(capacity,0,'only first single-module queue growth is expected');
   assert.equal(bytes,0);
   assert.equal(queue.field8,1,'one failed admission can retain exactly one queue slot');
   assert.equal(afterBytes,4);
   assert.throws(()=>heap.bytes(owner),/allocation that has not been freed/,'previous queue backing must have been freed');
   retainedBytes=4;
  }
  assert.deepEqual(heap.diagnostics(),{...before,allocatedBytes:before.allocatedBytes+retainedBytes},
   'all allocation counts, locks and non-queue bytes balance exactly');
  return {retainedQueueBytes:retainedBytes};
 }};
}
