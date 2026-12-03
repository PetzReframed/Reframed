// node tests/petz/benchmark-native-case-world-references.mjs [--allocations]
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {Session} from 'node:inspector/promises';
import {createNativePetStartupWorldReferences, nativePetStartupWorldReferencesFor} from '../../web/petz/native-pet-startup-world-references.js';
import {createNativeReferenceLink} from '../../web/petz/native-reference-link.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {NATIVE_AREA_TABLES} from '../../web/petz/native-area-construction.js';

function fixture(provider, shape, operation) {
  const memory = createNativeRuntimeMemory({allocateBytes: n => new Uint8Array(n)});
  const views = createNativeHeapRecordViews(memory, memory.registerStaticStorage(new Uint8Array(16)));
  for (const offset of [0, 4, 8, 12]) views.pointers.add(offset);
  const head = shape === 'heap' ? views.record(0, 16) : {};
  head.field4 = head.field8 = head;
  const area = {field0: NATIVE_AREA_TABLES.root};
  const world = {global66a820: area, resolveReferenceLinkHead: () => head,
    global66ab54: shape === 'none' ? null : {field130: {field4: 0}, execution: {field3b64: area}}};
  const links = createNativeReferenceLink(world);
  return function caseWorkload(count) {
    let found = 0;
    for (let i = 0; i < count; i++) {
      const service = provider(world);
      if (operation === 'shelf') found += Number(service.shelfHere());
      else {
        const ref = service.caseReference();
        found += Number(ref.fieldc !== null);
        links.destroy(ref, 0);
      }
    }
    assert.equal(found, shape === 'none' ? 0 : count);
    assert.equal(head.field4, head); assert.equal(head.field8, head);
  };
}

async function sampledBytes(run) {
  const session = new Session();
  session.connect();
  try {
    await session.post('HeapProfiler.startSampling', {samplingInterval: 4096,
      includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true});
    run(12000);
    const {profile} = await session.post('HeapProfiler.stopSampling');
    function bytes(node, inside) {
      inside ||= node.callFrame.functionName === 'caseWorkload';
      return (inside ? node.selfSize : 0) + (node.children ?? []).reduce((sum, child) => sum + bytes(child, inside), 0);
    }
    return bytes(profile.head, false);
  } finally { session.disconnect(); }
}
const median = values => [...values].sort((a,b) => a-b)[values.length >> 1];
for (const shape of ['heap','plain','none']) for (const operation of ['shelf','reference']) {
  const runs = [createNativePetStartupWorldReferences, nativePetStartupWorldReferencesFor].map(p => fixture(p, shape, operation));
  const times = [[], []], ratios = [];
  for (let round = 0; round < 12; round++) {
    const row = [];
    for (const i of round % 2 ? [1,0] : [0,1]) {
      const start = performance.now(); runs[i](2400); row[i] = performance.now() - start;
    }
    if (round >= 4) { times[0].push(row[0]); times[1].push(row[1]); ratios.push(row[1]/row[0]); }
  }
  const sampled = process.argv.includes('--allocations') ? [await sampledBytes(runs[0]), await sampledBytes(runs[1])] : undefined;
  console.log(JSON.stringify({shape, operation, calls: 2400, freshMs: median(times[0]), sharedMs: median(times[1]),
    pairedRatio: median(ratios), sampledBytesAt12000: sampled}));
}
