import { decodeRawFrameDirectory } from "/petz/raw-frame-directory.js";

export default async function runRawFrameDirectoryTests(test, equal) {
  function throws(work, kind, text) {
    let error;
    try { work(); } catch (caught) { error = caught; }
    equal(error instanceof kind, true);
    equal(error.message.includes(text), true);
  }
  function directory({
    sizes = [0, 32768, 65535],
    ends = [0, 2, 2, 4],
    offsets = [84, 0xffffffff, 0x80000000, 0],
    tableOffset = 40 + sizes.length * 2 + ends.length * 2,
    prefixWord12 = ends[ends.length - 1],
    trailing = 0,
  } = {}) {
    const bytes = new Uint8Array(tableOffset + offsets.length * 4 + trailing);
    const view = new DataView(bytes.buffer);
    view.setUint16(0, tableOffset, true);
    view.setUint16(2, 14, true);
    view.setUint16(4, 15, true);
    view.setUint16(6, sizes.length, true);
    view.setUint16(12, prefixWord12, true);
    sizes.forEach((size, i) => view.setUint16(38 + i * 2, size, true));
    view.setUint16(38 + sizes.length * 2, ends.length, true);
    ends.forEach((end, i) => view.setUint16(40 + sizes.length * 2 + i * 2, end, true));
    offsets.forEach((offset, i) => view.setUint32(tableOffset + i * 4, offset, true));
    return bytes;
  }
  function setWord(bytes, offset, value) {
    new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).setUint16(offset, value, true);
    return bytes;
  }
  const expected = {
    version: 15,
    ballCount: 3,
    sizes: [0, 32768, 65535],
    frameOffsets: [84, 4294967295, 2147483648, 0],
    groupEnds: [0, 2, 2, 4],
    groups: [[], [84, 4294967295], [], [2147483648, 0]],
    frameTableOffset: 54,
    frameCount: 4,
    fixedFrameHeaderSize: 14,
    prefixWord12: 4,
  };

  await test("raw directory: exact metadata shape and little-endian unsigned file fields", () => {
    equal(decodeRawFrameDirectory(directory()), expected);
    const sizes = [0, 1, 255, 256, 32767, 32768, 65535];
    equal(decodeRawFrameDirectory(directory({ sizes })).sizes, sizes);
  });

  await test("raw directory: respects an unaligned sliced Uint8Array and never mutates source", () => {
    const bytes = directory(), backing = new Uint8Array(bytes.length + 20).fill(255);
    backing.set(bytes, 7);
    const before = Array.from(backing);
    equal(decodeRawFrameDirectory(backing.subarray(7, 7 + bytes.length)), expected);
    equal(Array.from(backing), before);
    throws(() => decodeRawFrameDirectory(backing.subarray(7, 6 + bytes.length)),
      RangeError, "frame table is truncated");
    equal(Array.from(backing), before);
  });

  await test("raw directory: rejects non-Uint8Array input without coercion", () => {
    for (const bytes of [undefined, null, {}, [], "bytes", 100,
      new ArrayBuffer(100), new DataView(new ArrayBuffer(100)),
      new Int8Array(100), new Uint8ClampedArray(100), new Uint16Array(100)]) {
      throws(() => decodeRawFrameDirectory(bytes), TypeError, "Uint8Array");
    }
  });

  await test("raw directory: every prefix truncation has an explicit boundary error", () => {
    const bytes = directory();
    for (let length = 0; length < 38; length++) {
      throws(() => decodeRawFrameDirectory(bytes.subarray(0, length)), RangeError, "prefix is truncated");
    }
  });

  await test("raw directory: exact bounds for sizes, group count, ends, and frame table", () => {
    const bytes = directory();
    for (let length = 38; length < bytes.length; length++) {
      const field = length < 44 ? "sizes" : length < 46 ? "group count"
        : length < 54 ? "group ends" : "frame table";
      throws(() => decodeRawFrameDirectory(bytes.subarray(0, length)),
        RangeError, `${field} is truncated`);
    }
    equal(decodeRawFrameDirectory(bytes).frameCount, 4);
  });

  await test("raw directory: only packed version 15 is supported", () => {
    for (const version of [0, 1, 14, 16, 32768, 65535]) {
      throws(() => decodeRawFrameDirectory(setWord(directory(), 4, version)),
        RangeError, "Unsupported BHD version");
    }
  });

  await test("raw directory: ball count bounds are 1 through 256 inclusive", () => {
    for (const count of [0, 257, 32768, 65535]) {
      throws(() => decodeRawFrameDirectory(setWord(directory(), 6, count)), RangeError, "ball count");
    }
    for (const count of [1, 256]) {
      const sizes = Array.from({ length: count }, (_, i) => i * 257);
      const result = decodeRawFrameDirectory(directory({ sizes }));
      equal(result.ballCount, count);
      equal(result.sizes, sizes);
    }
  });

  await test("raw directory: group count bounds are 1 through 4096 inclusive", () => {
    for (const count of [0, 4097, 32768, 65535]) {
      throws(() => decodeRawFrameDirectory(setWord(directory(), 44, count)), RangeError, "group count");
    }
    for (const count of [1, 4096]) {
      const result = decodeRawFrameDirectory(directory({ ends: Array(count).fill(0), offsets: [] }));
      equal(result.groupEnds, Array(count).fill(0));
      equal(result.groups, Array.from({ length: count }, () => []));
      equal(result.frameCount, 0);
      equal(result.frameOffsets, []);
    }
  });

  await test("raw directory: cumulative ends are unsigned and can reach 65535 frames", () => {
    const offsets = Array.from({ length: 65535 }, (_, i) => (i * 65537) >>> 0);
    const ends = [0, 32767, 32768, 65535, 65535];
    const result = decodeRawFrameDirectory(directory({ ends, offsets }));
    equal(result.frameCount, 65535);
    equal(result.prefixWord12, 65535);
    equal(result.groupEnds, ends);
    equal(result.frameOffsets, offsets);
    equal(result.groups.map(group => group.length), [0, 32767, 1, 32767, 0]);
    equal(result.groups.flat(), offsets);
  });

  await test("raw directory: decreasing cumulative ends reject, including unsigned boundary", () => {
    for (const ends of [[2, 1], [1, 0], [32768, 32767], [65535, 0]]) {
      throws(() => decodeRawFrameDirectory(directory({ ends })), RangeError, "not monotonic");
    }
  });

  await test("raw directory: frame table must not overlap any header byte", () => {
    for (const offset of [0, 2, 38, 44, 46, 52, 53]) {
      throws(() => decodeRawFrameDirectory(setWord(directory(), 0, offset)),
        RangeError, "overlaps its header");
    }
    equal(decodeRawFrameDirectory(directory()).frameTableOffset, 54);
    const bytes = directory({ ends: [0], offsets: [] });
    throws(() => decodeRawFrameDirectory(setWord(bytes, 0, 47)), RangeError, "overlaps its header");
  });

  await test("raw directory: an empty table must still start inside or at the view end", () => {
    const bytes = directory({ ends: [0], offsets: [] });
    equal(decodeRawFrameDirectory(bytes).frameTableOffset, bytes.length);
    throws(() => decodeRawFrameDirectory(setWord(bytes, 0, bytes.length + 1)),
      RangeError, "frame table is truncated");
    throws(() => decodeRawFrameDirectory(setWord(directory(), 0, 65535)),
      RangeError, "frame table is truncated");
  });

  await test("raw directory: table offset is unsigned and does not require alignment", () => {
    for (const tableOffset of [55, 32768, 65535]) {
      const result = decodeRawFrameDirectory(directory({ tableOffset }));
      equal(result.frameTableOffset, tableOffset);
      equal(result.frameOffsets, expected.frameOffsets);
    }
  });

  await test("raw directory: unknown prefix, table gap, and trailing bytes are not interpreted", () => {
    const bytes = directory({ tableOffset: 87, trailing: 9, prefixWord12: 65535 });
    bytes.fill(255, 8, 12);
    bytes.fill(255, 14, 38);
    bytes.fill(255, 54, 87);
    bytes.fill(255, bytes.length - 9);
    setWord(bytes, 2, 65535);
    const result = decodeRawFrameDirectory(bytes);
    equal(result, { ...expected, frameTableOffset: 87, fixedFrameHeaderSize: 65535, prefixWord12: 65535 });
    equal(result.frameCount, 4);
  });

  await test("raw directory: BDT offsets may restart per group and are not BHD byte addresses", () => {
    const offsets = [84, 800, 84, 0xffffffff];
    const result = decodeRawFrameDirectory(directory({ ends: [2, 4], offsets }));
    equal(result.groups, [[84, 800], [84, 4294967295]]);
    equal(result.frameOffsets, offsets);
  });

  await test("raw directory: independent mutable output arrays never alias input or other groups", () => {
    const bytes = directory(), before = Array.from(bytes);
    const first = decodeRawFrameDirectory(bytes), second = decodeRawFrameDirectory(bytes);
    for (const field of ["sizes", "frameOffsets", "groupEnds", "groups"]) {
      equal(first[field] === second[field], false);
    }
    equal(first.groups[0] === first.groups[2], false);
    first.groups[1][0] = 999;
    equal(first.frameOffsets[0], 84);
    first.frameOffsets[2] = 123;
    equal(first.groups[3][0], 2147483648);
    first.sizes[0] = 42;
    first.groupEnds[0] = 1;
    equal(second, expected);
    equal(Array.from(bytes), before);
    bytes.fill(0);
    equal(second, expected);
  });

  await test("raw directory: synthetic original CAT/DOG layout dimensions (not resource bytes)", () => {
    for (const [groupCount, frameCount, byteLength] of [[493, 16040, 67334], [445, 13457, 57002]]) {
      const sizes = Array(67).fill(100);
      const ends = Array.from({ length: groupCount }, (_, i) =>
        Math.floor((i + 1) * frameCount / groupCount));
      const offsets = Array.from({ length: frameCount }, (_, i) => 84 + i * 684);
      const bytes = directory({ sizes, ends, offsets, tableOffset: 3174 });
      const result = decodeRawFrameDirectory(bytes);
      equal(bytes.length, byteLength);
      equal(new DataView(bytes.buffer).getUint16(172, true), groupCount);
      equal(new DataView(bytes.buffer).getUint16(174, true), ends[0]);
      equal(result.ballCount, 67);
      equal(result.fixedFrameHeaderSize, 14);
      equal(result.frameCount, frameCount);
      equal(result.prefixWord12, frameCount);
      equal(result.frameTableOffset + result.frameCount * 4, byteLength);
      equal(result.groups.length, groupCount);
      equal(result.groups.flat(), offsets);
    }
  });
}
