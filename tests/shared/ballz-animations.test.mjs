import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BALLZ_HEADER_LAYOUTS,
  readBallzDirectory,
  readBallzAnimationFrames,
} from '../../web/shared/ballz-animations.js';
import {
  BROWSER_ANIMATION_PACKAGE_VERSION,
  packBrowserAnimation,
  unpackBrowserAnimation,
} from '../../web/shared/browser-animation-package.js';

const ascii = text => Uint8Array.from(text, ch => ch.charCodeAt(0));

function findLayout(version, frameTableOffset) {
  return BALLZ_HEADER_LAYOUTS.find(
    entry => entry.version === version && entry.frameTableOffset === frameTableOffset
  );
}

function buildBdt({ version, ballCount, signature = 'PFM_TEST', frames }) {
  const stride = version === 11 ? 6 : 10;
  const sigBytes = ascii(signature);
  const firstOffset = 6 + sigBytes.length + 1;
  const offsets = [];
  let total = firstOffset;
  for (const frame of frames) {
    offsets.push(total);
    total += 14 + ballCount * stride + 2 + (frame.sizeChanges?.length ?? 0) * 4;
  }
  const bytes = new Uint8Array(total);
  const view = new DataView(bytes.buffer);
  view.setUint32(0, total, true);
  view.setUint16(4, version, true);
  bytes.set(sigBytes, 6);
  bytes[6 + sigBytes.length] = 0;

  let at = firstOffset;
  for (const frame of frames) {
    const bounds = frame.bounds ?? [-10, -20, -30, 10, 20, 30];
    for (let i = 0; i < 6; i++) view.setInt16(at + i * 2, bounds[i], true);
    view.setUint16(at + 12, frame.flags ?? 0, true);
    const valuesAt = at + 14;
    for (let b = 0; b < ballCount; b++) {
      const pos = frame.positions ? frame.positions.slice(3 * b, 3 * b + 3) : [b, -b, b * 2];
      const base = valuesAt + b * stride;
      view.setInt16(base, pos[0], true);
      view.setInt16(base + 2, pos[1], true);
      view.setInt16(base + 4, pos[2], true);
      if (stride === 10) {
        const rot = frame.rotations ? frame.rotations.slice(3 * b, 3 * b + 3) : [0, 0, 0];
        view.setInt8(base + 6, rot[0]);
        view.setInt8(base + 7, rot[1]);
        view.setInt8(base + 8, rot[2]);
        view.setUint8(base + 9, frame.trailingBytes?.[b] ?? 0);
      }
    }
    const changes = frame.sizeChanges ?? [];
    const trailerAt = valuesAt + ballCount * stride;
    view.setInt16(trailerAt, changes.length, true);
    for (let r = 0; r < changes.length; r++) {
      view.setInt16(trailerAt + 2 + r * 4, changes[r][0], true);
      view.setInt16(trailerAt + 4 + r * 4, changes[r][1], true);
    }
    at = trailerAt + 2 + changes.length * 4;
  }
  return { bytes, offsets };
}

function buildBhd({
  version,
  frameTableOffset,
  ballCount,
  sizes,
  bounds = [-100, -200, -300, 100, 200, 300],
  groups,
  baseFrame = 0,
  trailingPadding = 0,
  fillUnusedSlots = false,
}) {
  const layout = findLayout(version, frameTableOffset);
  assert.ok(layout, `missing layout for v${version} @ 0x${frameTableOffset.toString(16)}`);
  const allOffsets = groups.flat();
  const frameCount = allOffsets.length;
  const bytes = new Uint8Array(frameTableOffset + frameCount * 4 + trailingPadding);
  if (fillUnusedSlots) bytes.fill(0xa5);
  const view = new DataView(bytes.buffer);
  view.setUint16(0, frameTableOffset, true);
  view.setUint16(2, layout.fixedFrameHeaderSize, true);
  view.setUint16(4, version, true);
  view.setUint16(6, ballCount, true);
  if (layout.frameCountWidth === 2) {
    view.setUint16(8, frameCount, true);
  } else {
    view.setInt32(8, baseFrame, true);
    view.setUint32(12, frameCount, true);
    view.setInt32(16, 0, true);
  }
  for (let i = 0; i < 6; i++) {
    view.setInt16(layout.boundsOffset + i * 2, bounds[i], true);
  }
  for (let i = 0; i < ballCount; i++) {
    view.setInt16(layout.sizesOffset + i * 2, sizes ? sizes[i] : 10 + i, true);
  }
  view.setUint16(layout.groupCountOffset, groups.length, true);
  let cumulative = 0;
  for (let i = 0; i < groups.length; i++) {
    cumulative += groups[i].length;
    view.setUint16(layout.groupEndsOffset + i * 2, cumulative, true);
  }
  for (let i = 0; i < frameCount; i++) {
    view.setUint32(frameTableOffset + i * 4, allOffsets[i], true);
  }
  return bytes;
}

test('BALLZ_HEADER_LAYOUTS exposes frozen metadata for Oddballz v11, Babyz/legacy v14, and Petz 5 v15', () => {
  assert.equal(Object.isFrozen(BALLZ_HEADER_LAYOUTS), true);
  assert.equal(BALLZ_HEADER_LAYOUTS.length, 4);
  for (const entry of BALLZ_HEADER_LAYOUTS) {
    assert.equal(Object.isFrozen(entry), true);
    assert.equal(entry.fixedFrameHeaderSize, 14);
  }
  assert.deepEqual(
    BALLZ_HEADER_LAYOUTS.map(l => [l.version, l.frameTableOffset, l.sizesOffset, l.maxBalls, l.groupCountOffset, l.groupEndsOffset, l.maxGroups, l.ballStride]),
    [
      [11, 0xef6, 28, 350, 1428, 1430, 1200, 6],
      [14, 0xd70, 38, 200, 0x1b6, 0x1b8, 500, 10],
      [14, 0xc66, 38, 67, 0xac, 0xae, 500, 10],
      [15, 0xc66, 38, 67, 0xac, 0xae, 500, 10],
    ]
  );
});

test('v11 Oddballz BHD/BDT decodes 6-byte ball records, empty groups, padding, and 350-ball limit', () => {
  const ballCount = 4;
  const g0 = buildBdt({
    version: 11,
    ballCount,
    signature: 'PFM_[V1.011] odd0',
    frames: [
      {
        bounds: [-50, -60, -70, 50, 60, 70],
        flags: 1,
        positions: [-32768, 0, 32767, 10, -20, 30, -1, 2, -3, 400, -500, 600],
        sizeChanges: [[0, -5], [3, 12]],
      },
      {
        bounds: [-40, -55, -65, 45, 55, 65],
        flags: 2,
        positions: [-32767, 5, 32760, 11, -19, 31, 0, 3, -2, 401, -499, 601],
        sizeChanges: [],
      },
    ],
  });
  const g1Empty = buildBdt({
    version: 11,
    ballCount,
    signature: 'PFM_[V1.011] odd1',
    frames: [],
  });
  const bhd = buildBhd({
    version: 11,
    frameTableOffset: 0xef6,
    ballCount,
    sizes: [31, -4, 65, 18],
    bounds: [-743, -1231, -15582, 663, 896, 883],
    groups: [g0.offsets, g1Empty.offsets],
    trailingPadding: 318,
    fillUnusedSlots: true,
  });

  const directory = readBallzDirectory(bhd);
  assert.equal(directory.version, 11);
  assert.equal(directory.ballCount, 4);
  assert.equal(directory.frameCount, 2);
  assert.equal(directory.groupCount, 2);
  assert.equal(directory.frameTableOffset, 3830);
  assert.equal(directory.fixedFrameHeaderSize, 14);
  assert.ok(directory.bounds instanceof Int16Array);
  assert.deepEqual([...directory.bounds], [-743, -1231, -15582, 663, 896, 883]);
  assert.ok(directory.sizes instanceof Int16Array);
  assert.deepEqual([...directory.sizes], [31, -4, 65, 18]);
  assert.deepEqual([...directory.groupEnds], [2, 2]);
  assert.deepEqual([...directory.frameOffsets], g0.offsets);
  assert.equal(directory.groups.length, 2);
  assert.deepEqual(
    directory.groups.map(g => ({ first: g.first, count: g.count, offsets: [...g.offsets] })),
    [
      { first: 0, count: 2, offsets: g0.offsets },
      { first: 2, count: 0, offsets: [] },
    ]
  );

  const decoded0 = readBallzAnimationFrames(g0.bytes, directory, 0);
  assert.equal(decoded0.version, 11);
  assert.equal(decoded0.group, 0);
  assert.equal(decoded0.firstFrame, 0);
  assert.equal(decoded0.signature, 'PFM_[V1.011] odd0');
  assert.equal(decoded0.frames.length, 2);
  assert.equal(decoded0.frames[0].offset, g0.offsets[0]);
  assert.deepEqual([...decoded0.frames[0].bounds], [-50, -60, -70, 50, 60, 70]);
  assert.equal(decoded0.frames[0].flags, 1);
  assert.deepEqual(
    [...decoded0.frames[0].positions],
    [-32768, 0, 32767, 10, -20, 30, -1, 2, -3, 400, -500, 600]
  );
  assert.equal(decoded0.frames[0].rotations, null);
  assert.equal(decoded0.frames[0].trailingBytes, null);
  assert.equal(decoded0.frames[0].rawWords, null);
  assert.deepEqual(decoded0.frames[0].sizeChanges, [[0, -5], [3, 12]]);
  assert.equal(decoded0.frames[1].flags, 2);
  assert.notEqual(decoded0.frames[0].positions.buffer, decoded0.frames[1].positions.buffer);

  const decoded1 = readBallzAnimationFrames(g1Empty.bytes, directory, 1);
  assert.deepEqual(decoded1, {
    version: 11,
    group: 1,
    firstFrame: 2,
    signature: 'PFM_[V1.011] odd1',
    frames: [],
  });

  // Pack & unpack v11 BDT through PZAN v2 and re-read identically
  const packed = packBrowserAnimation(g0.bytes, directory.ballCount);
  assert.equal(packed[4], 2);
  assert.deepEqual(readBallzAnimationFrames(unpackBrowserAnimation(packed), directory, 0), decoded0);

  // Max v11 capacity: 350 balls and 1200 groups
  const maxBdt = buildBdt({ version: 11, ballCount: 350, frames: [{}] });
  const maxGroups = Array.from({ length: 1200 }, (_, i) => (i === 0 ? maxBdt.offsets : []));
  const maxDir = readBallzDirectory(
    buildBhd({ version: 11, frameTableOffset: 0xef6, ballCount: 350, groups: maxGroups })
  );
  assert.equal(maxDir.ballCount, 350);
  assert.equal(maxDir.groupCount, 1200);
  assert.equal(readBallzAnimationFrames(maxBdt.bytes, maxDir, 0).frames[0].positions.length, 1050);
});

test('v14 Babyz 0xd70 BHD/BDT decodes 120-ball skeleton, multi-frame group 0, rotations, trailingBytes, and rawWords', () => {
  const ballCount = 120;
  const positions0 = Array.from({ length: 3 * ballCount }, (_, i) => (i % 2 ? -i * 3 : i * 3));
  const rotations0 = Array.from({ length: 3 * ballCount }, (_, i) => ((i * 17) % 256) - 128);
  const trailing0 = Array.from({ length: ballCount }, (_, i) => (i * 37) & 0xff);
  const group0 = buildBdt({
    version: 14,
    ballCount,
    signature: 'PFM_[V3.014] baby0',
    frames: [
      {
        bounds: [-504, -527, -1067, 953, 106, 2010],
        flags: 7,
        positions: positions0,
        rotations: rotations0,
        trailingBytes: trailing0,
        sizeChanges: [],
      },
      {
        bounds: [-500, -520, -1060, 950, 100, 2000],
        flags: 0x8001,
        positions: positions0.map(v => v + 1),
        rotations: rotations0,
        trailingBytes: trailing0,
        sizeChanges: [[0, -3], [119, 8]],
      },
    ],
  });
  const group1 = buildBdt({
    version: 14,
    ballCount,
    signature: 'PFM_[V3.014] baby1',
    frames: [
      {
        bounds: [-10, -20, -30, 40, 50, 60],
        flags: 2,
        positions: positions0.map(v => v - 2),
        rotations: rotations0,
        trailingBytes: trailing0,
        sizeChanges: [[81, 4]],
      },
    ],
  });
  const sizes = Array.from({ length: ballCount }, (_, i) => (i === 5 ? -12 : 20 + i));
  const bhd = buildBhd({
    version: 14,
    frameTableOffset: 0xd70,
    ballCount,
    sizes,
    bounds: [-504, -527, -1067, 953, 106, 2010],
    groups: [group0.offsets, group1.offsets],
  });

  const directory = readBallzDirectory(bhd);
  assert.equal(directory.version, 14);
  assert.equal(directory.ballCount, 120);
  assert.equal(directory.frameCount, 3);
  assert.equal(directory.groupCount, 2);
  assert.equal(directory.frameTableOffset, 0xd70);
  assert.deepEqual([...directory.groupEnds], [2, 3]);
  assert.deepEqual([...directory.sizes], sizes);
  assert.deepEqual([...directory.bounds], [-504, -527, -1067, 953, 106, 2010]);

  const decoded0 = readBallzAnimationFrames(group0.bytes, directory, 0);
  assert.equal(decoded0.firstFrame, 0);
  assert.equal(decoded0.signature, 'PFM_[V3.014] baby0');
  assert.equal(decoded0.frames.length, 2);
  const f0 = decoded0.frames[0];
  assert.equal(f0.flags, 7);
  assert.deepEqual([...f0.positions], positions0);
  assert.deepEqual([...f0.rotations], rotations0);
  assert.deepEqual([...f0.trailingBytes], trailing0);
  for (let b = 0; b < ballCount; b++) {
    const r0 = rotations0[3 * b] & 0xff;
    const r1 = rotations0[3 * b + 1] & 0xff;
    const r2 = rotations0[3 * b + 2] & 0xff;
    const t = trailing0[b] & 0xff;
    assert.equal(f0.rawWords[2 * b], r0 | (r1 << 8));
    assert.equal(f0.rawWords[2 * b + 1], r2 | (t << 8));
  }
  assert.equal(decoded0.frames[1].flags, 0x8001);
  assert.deepEqual(decoded0.frames[1].sizeChanges, [[0, -3], [119, 8]]);

  const decoded1 = readBallzAnimationFrames(group1.bytes, directory, 1);
  assert.equal(decoded1.firstFrame, 2);
  assert.equal(decoded1.group, 1);
  assert.deepEqual(decoded1.frames[0].sizeChanges, [[81, 4]]);

  // PZAN v1 round-trip preserves v14 BDT bytes
  const packed = packBrowserAnimation(group0.bytes, directory.ballCount);
  assert.equal(packed[4], BROWSER_ANIMATION_PACKAGE_VERSION);
  assert.deepEqual(readBallzAnimationFrames(unpackBrowserAnimation(packed), directory, 0), decoded0);
});

test('v14 legacy 0xc66 BHD/BDT (67 balls) and v15 Petz 5 0xc66 BHD/BDT decode unaligned slices without aliasing', () => {
  for (const version of [14, 15]) {
    const ballCount = 67;
    const g0 = buildBdt({
      version,
      ballCount,
      signature: version === 14 ? 'PFM_[V3.014] mbox' : 'PFM_[V4.015] petz5',
      frames: [
        {
          bounds: [-75, -262, -654, 76, 6, 148],
          flags: 5,
          positions: Array.from({ length: 3 * ballCount }, (_, i) => i - 100),
          rotations: Array.from({ length: 3 * ballCount }, (_, i) => ((i * 9) % 256) - 128),
          trailingBytes: Array.from({ length: ballCount }, (_, i) => 255 - i),
          sizeChanges: [[0, 2], [66, -7]],
        },
      ],
    });
    const bhd = buildBhd({
      version,
      frameTableOffset: 0xc66,
      ballCount,
      baseFrame: 20000,
      bounds: [-75, -262, -654, 76, 6, 148],
      groups: [g0.offsets],
    });

    // Place both BHD and BDT at odd byteOffsets inside larger buffers
    const paddedBhd = new Uint8Array(bhd.length + 9).fill(0xee);
    paddedBhd.set(bhd, 3);
    const paddedBdt = new Uint8Array(g0.bytes.length + 11).fill(0xdd);
    paddedBdt.set(g0.bytes, 5);

    const directory = readBallzDirectory(paddedBhd.subarray(3, 3 + bhd.length));
    assert.equal(directory.version, version);
    assert.equal(directory.ballCount, 67);
    assert.equal(directory.frameTableOffset, 0xc66);
    assert.equal(directory.frameCount, 1);

    const decoded = readBallzAnimationFrames(paddedBdt.subarray(5, 5 + g0.bytes.length), directory, 0);
    assert.equal(decoded.version, version);
    assert.equal(decoded.frames.length, 1);
    const frame = decoded.frames[0];
    assert.equal(frame.positions.byteOffset, 0);
    assert.equal(frame.rotations.byteOffset, 0);
    assert.equal(frame.trailingBytes.byteOffset, 0);
    assert.equal(frame.rawWords.byteOffset, 0);
    assert.deepEqual(frame.sizeChanges, [[0, 2], [66, -7]]);

    // Mutating returned arrays never mutates the input buffer
    frame.positions[0] = 9999;
    frame.rotations[0] = 77;
    frame.trailingBytes[0] = 12;
    directory.groups[0].offsets[0] = 99999;
    assert.equal(directory.frameOffsets[0], g0.offsets[0]);
    const reread = readBallzAnimationFrames(paddedBdt.subarray(5, 5 + g0.bytes.length), readBallzDirectory(bhd), 0);
    assert.equal(reread.frames[0].positions[0], -100);
  }
});

test('corrupt, truncated, and mismatched BHD/BDT inputs are rejected', () => {
  const bdt14 = buildBdt({ version: 14, ballCount: 4, frames: [{ sizeChanges: [[1, 3]] }] });
  const bhd14 = buildBhd({
    version: 14,
    frameTableOffset: 0xd70,
    ballCount: 4,
    groups: [bdt14.offsets],
  });
  const dir14 = readBallzDirectory(bhd14);

  const setU16 = (src, at, value) => {
    const copy = src.slice();
    new DataView(copy.buffer).setUint16(at, value, true);
    return copy;
  };
  const setU32 = (src, at, value) => {
    const copy = src.slice();
    new DataView(copy.buffer).setUint32(at, value, true);
    return copy;
  };

  for (const bad of [null, undefined, [], {}, 'bhd', new ArrayBuffer(4000), new Uint16Array(2000)]) {
    assert.throws(() => readBallzDirectory(bad), TypeError);
    assert.throws(() => readBallzAnimationFrames(bad, dir14, 0), TypeError);
  }
  assert.throws(() => readBallzAnimationFrames(bdt14.bytes, null, 0), TypeError);

  // Truncated BHD prefix, header, and frame table
  assert.throws(() => readBallzDirectory(new Uint8Array(4)), RangeError);
  assert.throws(() => readBallzDirectory(bhd14.subarray(0, 0xd70 - 1)), RangeError);
  assert.throws(() => readBallzDirectory(bhd14.subarray(0, bhd14.length - 1)), RangeError);

  // Unsupported version, table offset, or fixed frame header size
  assert.throws(() => readBallzDirectory(setU16(bhd14, 4, 13)), RangeError);
  assert.throws(() => readBallzDirectory(setU16(bhd14, 4, 15)), RangeError); // 0xd70 is invalid for v15
  assert.throws(() => readBallzDirectory(setU16(bhd14, 0, 0xef6)), RangeError);
  assert.throws(() => readBallzDirectory(setU16(bhd14, 2, 24)), RangeError);

  // Ball count and group count limits per layout
  assert.throws(() => readBallzDirectory(setU16(bhd14, 6, 0)), RangeError);
  assert.throws(() => readBallzDirectory(setU16(bhd14, 6, 201)), RangeError);
  const bhd14Legacy = buildBhd({ version: 14, frameTableOffset: 0xc66, ballCount: 67, groups: [bdt14.offsets] });
  assert.throws(() => readBallzDirectory(setU16(bhd14Legacy, 6, 68)), RangeError);
  assert.throws(() => readBallzDirectory(setU16(bhd14, 0x1b6, 0)), RangeError);
  assert.throws(() => readBallzDirectory(setU16(bhd14, 0x1b6, 501)), RangeError);

  const bdt11 = buildBdt({ version: 11, ballCount: 3, frames: [{}] });
  const bhd11 = buildBhd({ version: 11, frameTableOffset: 0xef6, ballCount: 3, groups: [bdt11.offsets] });
  assert.throws(() => readBallzDirectory(setU16(bhd11, 6, 351)), RangeError);
  assert.throws(() => readBallzDirectory(setU16(bhd11, 1428, 1201)), RangeError);

  // Non-monotonic ends, v14 empty group 0, and frameCount mismatch
  const twoGroupBhd = buildBhd({
    version: 14,
    frameTableOffset: 0xd70,
    ballCount: 4,
    groups: [bdt14.offsets, bdt14.offsets],
  });
  assert.throws(() => readBallzDirectory(setU16(twoGroupBhd, 0x1b8, 3)), RangeError);
  assert.throws(() => readBallzDirectory(setU16(setU32(bhd14, 12, 0), 0x1b8, 0)), RangeError);
  assert.throws(() => readBallzDirectory(setU32(bhd14, 12, 9)), RangeError);
  assert.throws(() => readBallzDirectory(setU16(bhd11, 8, 9)), RangeError);

  // Invalid groupIndex and BDT mismatches
  for (const badGroup of [-1, 1, 1.5, NaN]) {
    assert.throws(() => readBallzAnimationFrames(bdt14.bytes, dir14, badGroup), RangeError);
  }
  assert.throws(() => readBallzAnimationFrames(bdt14.bytes.subarray(0, 6), dir14, 0), RangeError);
  assert.throws(() => readBallzAnimationFrames(bdt14.bytes.subarray(0, bdt14.bytes.length - 1), dir14, 0), RangeError);
  assert.throws(() => readBallzAnimationFrames(setU32(bdt14.bytes, 0, bdt14.bytes.length + 4), dir14, 0), RangeError);
  assert.throws(() => readBallzAnimationFrames(setU16(bdt14.bytes, 4, 15), dir14, 0), RangeError);

  // Unterminated BDT signature
  const noNul = new Uint8Array(bdt14.bytes.length).fill(65);
  new DataView(noNul.buffer).setUint32(0, noNul.length, true);
  new DataView(noNul.buffer).setUint16(4, 14, true);
  assert.throws(() => readBallzAnimationFrames(noNul, dir14, 0), RangeError);

  // Non-contiguous offset in directory
  const shiftedDir = {
    ...dir14,
    groups: [{ first: 0, count: 1, offsets: Uint32Array.of(bdt14.offsets[0] + 1) }],
  };
  assert.throws(() => readBallzAnimationFrames(bdt14.bytes, shiftedDir, 0), RangeError);

  // Corrupt size-change count (-1, ballCount + 1) and out-of-range ball target
  const trailerOffset = bdt14.offsets[0] + 14 + 4 * 10;
  assert.throws(() => readBallzAnimationFrames(setU16(bdt14.bytes, trailerOffset, 0xffff), dir14, 0), RangeError);
  assert.throws(() => readBallzAnimationFrames(setU16(bdt14.bytes, trailerOffset, 5), dir14, 0), RangeError);
  assert.throws(() => readBallzAnimationFrames(setU16(bdt14.bytes, trailerOffset + 2, 4), dir14, 0), RangeError);
  assert.throws(() => readBallzAnimationFrames(setU16(bdt14.bytes, trailerOffset + 2, 0xffff), dir14, 0), RangeError);

  // Extra trailing bytes in BDT (declared length matches buffer, but frames end earlier)
  const paddedBdt = new Uint8Array(bdt14.bytes.length + 2);
  paddedBdt.set(bdt14.bytes);
  new DataView(paddedBdt.buffer).setUint32(0, paddedBdt.length, true);
  assert.throws(() => readBallzAnimationFrames(paddedBdt, dir14, 0), RangeError);
});
