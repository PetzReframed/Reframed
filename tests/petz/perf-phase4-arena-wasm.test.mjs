import test from 'node:test';
import assert from 'node:assert/strict';

import {
  allocateNativeAutomaticBytes,
  createNativeRuntimeMemory,
} from '../../web/shared/native-runtime-memory.js';
import { createNativeHeapRecordViews } from '../../web/petz/native-actor-storage.js';
import { createNativeWasmKernels } from '../../web/petz/native-wasm-kernels.js';
import { prepareNativeBallzStorage } from '../../web/petz/native-ballz-storage.js';
import { createNativeLnzStorage } from '../../web/petz/native-lnz-storage.js';
import { createNativeRawFrameStorage } from '../../web/petz/native-raw-frame-storage.js';
import { createNativeRawFrameComposition } from '../../web/petz/native-raw-frame-composition.js';

function mulberry32(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

test('linear stack arena reuses one contiguous slab across nested LIFO and non-LIFO frames with zero-init and stale-view protection', () => {
  const heap = createNativeRuntimeMemory({ allocateBytes: allocateNativeAutomaticBytes });
  let arenaBuffer = null;

  for (let tick = 0; tick < 500; tick++) {
    const outer = heap.registerStackStorage(heap.borrowStackBytes(348));
    if (arenaBuffer === null) arenaBuffer = outer.buffer;
    assert.equal(outer.buffer, arenaBuffer);
    assert.equal(outer.byteOffset, 0);
    assert.ok(outer.every(b => b === 0));
    outer.fill(0x5a);

    const middle = heap.registerStackStorage(heap.borrowStackBytes(72));
    assert.equal(middle.buffer, arenaBuffer);
    assert.equal(middle.byteOffset, 352);
    assert.ok(middle.every(b => b === 0));
    middle.fill(0xc3);

    const inner = heap.registerStackStorage(heap.borrowStackBytes(20));
    assert.equal(inner.buffer, arenaBuffer);
    assert.equal(inner.byteOffset, 424);
    assert.ok(inner.every(b => b === 0));
    const innerRecord = createNativeHeapRecordViews(heap, inner).record(0, 16);
    innerRecord.field0 = 123456;

    const unregisteredSlice = middle.subarray(8, 24);
    assert.equal(heap.bytes(unregisteredSlice).length, 16);

    heap.releaseStackStorage(inner);
    assert.throws(() => innerRecord.field0, /freed/);
    heap.releaseStackStorage(middle);
    assert.throws(() => heap.bytes(unregisteredSlice), /freed/);
    heap.releaseStackStorage(outer);
    assert.deepEqual(heap.stackDiagnostics(), { frames: 0, bytes: 0 });
  }

  // Non-LIFO release order (interleaved suspended continuations) keeps live frames isolated, then rewinds to 0.
  const first = heap.registerStackStorage(heap.borrowStackBytes(64));
  const second = heap.registerStackStorage(heap.borrowStackBytes(64));
  first.fill(0x11);
  second.fill(0x22);
  heap.releaseStackStorage(first);
  assert.ok(second.every(b => b === 0x22));
  const third = heap.registerStackStorage(heap.borrowStackBytes(32));
  assert.equal(third.byteOffset, 128);
  heap.releaseStackStorage(third);
  heap.releaseStackStorage(second);
  assert.deepEqual(heap.stackDiagnostics(), { frames: 0, bytes: 0 });

  const rewound = heap.registerStackStorage(heap.borrowStackBytes(48));
  assert.equal(rewound.buffer, arenaBuffer);
  assert.equal(rewound.byteOffset, 0);
  assert.ok(rewound.every(b => b === 0));
  heap.releaseStackStorage(rewound);

  // Oversized frames fall back seamlessly without disturbing the arena.
  const huge = heap.registerStackStorage(heap.borrowStackBytes(65536));
  assert.notEqual(huge.buffer, arenaBuffer);
  heap.releaseStackStorage(huge);
});

test('AssemblyScript SIMD and scalar raw-frame blend and diff kernels match JS composition byte-for-byte', async () => {
  const simd = await createNativeWasmKernels({ simd: true });
  const scalar = await createNativeWasmKernels({ simd: false });
  assert.equal(simd?.simd, true);
  assert.equal(scalar?.simd, false);

  let simdBlends = 0;
  let simdDiffs = 0;
  let scalarBlends = 0;
  let scalarDiffs = 0;
  const countedSimd = {
    ...simd,
    blendRawFramePoints(...args) {
      simdBlends++;
      return simd.blendRawFramePoints(...args);
    },
    diffRawFramePoints(...args) {
      simdDiffs++;
      return simd.diffRawFramePoints(...args);
    },
  };
  const countedScalar = {
    ...scalar,
    blendRawFramePoints(...args) {
      scalarBlends++;
      return scalar.blendRawFramePoints(...args);
    },
    diffRawFramePoints(...args) {
      scalarDiffs++;
      return scalar.diffRawFramePoints(...args);
    },
  };

  for (const balls of [8, 11, 16, 67, 105]) {
    for (let seed = 1; seed <= 12; seed++) {
      const buildFixture = wasm => {
        const rand = mulberry32(seed * 97 + balls);
        const int = (lo, hi) => lo + Math.floor(rand() * (hi - lo + 1));
        const memory = createNativeRuntimeMemory({ allocateBytes: allocateNativeAutomaticBytes });
        const alloc = memory.hostServices.allocateNativePetConstruction;
        const node = prepareNativeBallzStorage(memory, alloc(0xb220));
        const lnz = createNativeLnzStorage(memory, alloc(0x1e274));
        node.field150 = balls;
        node.field184 = lnz;
        lnz.field89e = 0;
        const rawBytes = 14 + balls * 10 + 2 + 32;
        const frames = [0, 1, 2].map(() => {
          const raw = alloc(rawBytes);
          const dv = new DataView(raw.buffer, raw.byteOffset, raw.byteLength);
          for (let h = 0; h < 6; h++) dv.setInt16(h * 2, int(-500, 500), true);
          dv.setUint16(12, int(0, 65535), true);
          for (let b = 0; b < balls; b++) {
            const at = 14 + b * 10;
            // Include sparse zero-delta balls alongside full-range signed-short extremes.
            const stationary = (b + seed) % 5 === 0;
            dv.setInt16(at, stationary ? 42 : int(-32768, 32767), true);
            dv.setInt16(at + 2, stationary ? -19 : int(-32768, 32767), true);
            dv.setInt16(at + 4, stationary ? 7 : int(-32768, 32767), true);
            dv.setInt8(at + 6, int(-128, 127));
            dv.setInt8(at + 7, int(-128, 127));
            dv.setInt8(at + 8, int(-128, 127));
            dv.setUint8(at + 9, int(0, 255));
          }
          const storage = createNativeRawFrameStorage(raw, balls);
          storage.sizeChangeCount = 0;
          return storage;
        });
        const scratch = alloc(rawBytes);
        node.field7b34 = scratch;
        const world = {
          getRawFrameNode: () => node,
          acquireRawFrame: (_actor, _key, index) => frames[index],
          releaseRawFrame: () => {},
          getRawFrameAlignment: () => (seed % 3 === 0 ? 0 : (seed * 37) % 257 - 128),
        };
        const composition = createNativeRawFrameComposition({}, world, { wasm });
        return { composition, frames, scratch };
      };

      // Verify GenerateBlendFrame across JS, SIMD WASM, and Scalar WASM.
      const blendState = {
        field0: 1,
        field8c: 2,
        field90: (seed * 29) % 160 - 30,
        field94: (seed * 13) % 200 - 100,
        field98: (seed * 17) % 200 - 100,
        field9c: (seed * 23) % 200 - 100,
      };
      const jsBlend = buildFixture(null);
      const simdBlend = buildFixture(countedSimd);
      const scalarBlend = buildFixture(countedScalar);
      jsBlend.composition.generateBlendFrame('pet', jsBlend.frames[0], blendState);
      simdBlend.composition.generateBlendFrame('pet', simdBlend.frames[0], blendState);
      scalarBlend.composition.generateBlendFrame('pet', scalarBlend.frames[0], blendState);
      assert.deepEqual(simdBlend.scratch, jsBlend.scratch, `SIMD blend mismatch balls=${balls} seed=${seed}`);
      assert.deepEqual(scalarBlend.scratch, jsBlend.scratch, `Scalar blend mismatch balls=${balls} seed=${seed}`);

      // Verify GenerateDiffFrame (rotated and unrotated) across JS, SIMD WASM, and Scalar WASM.
      for (const noRotate of [false, true]) {
        const jsDiff = buildFixture(null);
        const simdDiff = buildFixture(countedSimd);
        const scalarDiff = buildFixture(countedScalar);
        jsDiff.composition.generateDiffFrame('pet', jsDiff.frames[0], 1, 2, noRotate);
        simdDiff.composition.generateDiffFrame('pet', simdDiff.frames[0], 1, 2, noRotate);
        scalarDiff.composition.generateDiffFrame('pet', scalarDiff.frames[0], 1, 2, noRotate);
        assert.deepEqual(simdDiff.scratch, jsDiff.scratch, `SIMD diff mismatch balls=${balls} seed=${seed} flag=${noRotate}`);
        assert.deepEqual(scalarDiff.scratch, jsDiff.scratch, `Scalar diff mismatch balls=${balls} seed=${seed} flag=${noRotate}`);
      }
    }
  }

  assert.ok(simdBlends > 0 && simdDiffs > 0, 'SIMD raw-frame kernels must execute');
  assert.ok(scalarBlends > 0 && scalarDiffs > 0, 'Scalar raw-frame kernels must execute');
});
