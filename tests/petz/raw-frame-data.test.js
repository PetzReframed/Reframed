import { readRawFrameGroupHeader, decodeRawBallFrame } from "/petz/raw-frame-data.js";

export default async function runRawFrameDataTests(test, equal) {
  function throws(work, kind, text) {
    let error;
    try { work(); } catch (caught) { error = caught; }
    equal(error instanceof kind, true);
    equal(error.message.includes(text), true);
  }
  function group() {
    const bytes = new Uint8Array(84);
    bytes.set([84, 0, 0, 0, 15, 0]);
    const signature = "PFM_[V4.015] (c) 1999 The Learning Company Properties, Inc. (Hi Mom, indeed!)";
    bytes.set(Array.from(signature, c => c.charCodeAt(0)), 6);
    return bytes;
  }
  const fixedBytes = [
    0, 128, 255, 255, 0, 0, 255, 127, 52, 18, 204, 237, 1, 128,
    0, 128, 255, 127, 255, 255, 128, 255, 127, 255,
    52, 18, 204, 237, 0, 0, 0, 1, 254, 128,
  ];
  const expected = {
    field0: -32768, field2: -1, field4: 0, field6: 32767,
    field8: 4660, fielda: -4660, fieldc: 32769,
    points: [[-32768, 32767, -1], [4660, -4660, 0]],
    rotations: [[-128, -1, 127], [0, 1, -2]],
    trailingBytes: [255, 128],
  };

  await test("raw data: native group header layout and exact signature", () => {
    equal(readRawFrameGroupHeader(group()), {
      field0: 84, field4: 15,
      field6: "PFM_[V4.015] (c) 1999 The Learning Company Properties, Inc. (Hi Mom, indeed!)",
    });
  });

  await test("raw data: preserve signed declared sizes and versions for native validation", () => {
    const bytes = group(), view = new DataView(bytes.buffer);
    for (const size of [-2147483648, -1, 0, 83, 85, 2147483647]) {
      for (const version of [-32768, -1, 0, 14, 16, 32767]) {
        view.setInt32(0, size, true);
        view.setInt16(4, version, true);
        const header = readRawFrameGroupHeader(bytes);
        equal(header.field0, size);
        equal(header.field4, version);
      }
    }
  });

  await test("raw data: C string preserves spaces and non-ASCII bytes up to first NUL", () => {
    const bytes = group();
    bytes.set([32, 128, 159, 255, 32, 0, 65], 6);
    equal(readRawFrameGroupHeader(bytes).field6, " \u0080\u009f\u00ff ");
    bytes[6] = 0;
    equal(readRawFrameGroupHeader(bytes).field6, "");
  });

  await test("raw data: unterminated signature is bounded to all 78 bytes", () => {
    const bytes = new Uint8Array(85).fill(255);
    bytes[84] = 65;
    equal(readRawFrameGroupHeader(bytes), {
      field0: -1, field4: -1, field6: "\u00ff".repeat(78),
    });
    bytes[83] = 0;
    equal(readRawFrameGroupHeader(bytes).field6, "\u00ff".repeat(77));
  });

  await test("raw data: group header honors Uint8Array view start and end", () => {
    const backing = new Uint8Array(100).fill(255);
    backing.set(group(), 7);
    const slice = backing.subarray(7, 91), before = Array.from(backing);
    equal(readRawFrameGroupHeader(slice), readRawFrameGroupHeader(group()));
    equal(Array.from(backing), before);
    throws(() => readRawFrameGroupHeader(backing.subarray(7, 90)), RangeError, "84 bytes");
  });

  await test("raw data: structurally short group headers reject even with early NUL", () => {
    for (let length = 0; length < 84; length++) {
      throws(() => readRawFrameGroupHeader(new Uint8Array(length)), RangeError, "84 bytes");
    }
  });

  await test("raw data: reject non-Uint8Array inputs without coercion", () => {
    for (const bytes of [undefined, null, {}, [], fixedBytes, "bytes", 84,
      new ArrayBuffer(84), new DataView(new ArrayBuffer(84)),
      new Int8Array(84), new Uint8ClampedArray(84), new Uint16Array(84)]) {
      throws(() => readRawFrameGroupHeader(bytes), TypeError, "Uint8Array");
      throws(() => decodeRawBallFrame(bytes, 0, 1), TypeError, "Uint8Array");
    }
  });

  await test("raw data: signed header words, coordinates, rotations and unsigned flags", () => {
    equal(decodeRawBallFrame(new Uint8Array(fixedBytes), 0, 2), expected);
    const bytes = new Uint8Array(fixedBytes);
    for (const flags of [0, 1, 32767, 32768, 65535]) {
      bytes[12] = flags & 255;
      bytes[13] = flags >>> 8;
      equal(decodeRawBallFrame(bytes, 0, 2).fieldc, flags);
    }
  });

  await test("raw data: frame offset is group-relative inside an unaligned Uint8Array view", () => {
    const backing = new Uint8Array(150).fill(255);
    backing.set(group(), 5);
    backing.set(fixedBytes, 5 + 87);
    equal(decodeRawBallFrame(backing.subarray(5, 126), 87, 2), expected);
    throws(() => decodeRawBallFrame(backing.subarray(5, 125), 87, 2), RangeError, "truncated");
  });

  await test("raw data: fixed frames do not validate group metadata or parse variable trailers", () => {
    const bytes = new Uint8Array(84 + fixedBytes.length + 5).fill(255);
    bytes.set(fixedBytes, 84);
    equal(decodeRawBallFrame(bytes, 84, 2), expected);
    equal(decodeRawBallFrame(bytes.subarray(0, 84 + fixedBytes.length), 84, 2), expected);
    equal(decodeRawBallFrame(bytes, 84, 1).points, [expected.points[0]]);
  });

  await test("raw data: every fixed-record byte round trips losslessly", () => {
    const bytes = Uint8Array.from({ length: 14 + 256 * 10 }, (_, i) => (i * 73 + 19) & 255);
    const frame = decodeRawBallFrame(bytes, 0, 256);
    const encoded = new Uint8Array(bytes.length), view = new DataView(encoded.buffer);
    for (const [i, field] of ["field0", "field2", "field4", "field6", "field8", "fielda"].entries()) {
      view.setInt16(i * 2, frame[field], true);
    }
    view.setUint16(12, frame.fieldc, true);
    for (let i = 0; i < 256; i++) {
      for (let axis = 0; axis < 3; axis++) {
        view.setInt16(14 + i * 10 + axis * 2, frame.points[i][axis], true);
        view.setInt8(20 + i * 10 + axis, frame.rotations[i][axis]);
      }
      view.setUint8(23 + i * 10, frame.trailingBytes[i]);
    }
    equal(Array.from(encoded), Array.from(bytes));
    equal(frame.points.length, 256);
    equal(frame.rotations.length, 256);
    equal(frame.trailingBytes.length, 256);
  });

  await test("raw data: records and nested arrays are independently allocated and mutable", () => {
    const bytes = new Uint8Array(fixedBytes), before = Array.from(bytes);
    const first = decodeRawBallFrame(bytes, 0, 2), second = decodeRawBallFrame(bytes, 0, 2);
    equal(first === second, false);
    for (const key of ["points", "rotations", "trailingBytes"]) {
      equal(first[key] === second[key], false);
    }
    equal(first.points[0] === first.points[1], false);
    equal(first.rotations[0] === first.rotations[1], false);
    equal(first.points[0] === first.rotations[0], false);
    first.field0 = 42;
    first.points[0][0] = 123;
    first.rotations[0][0] = 12;
    first.trailingBytes[0] = 7;
    equal(first.field0, 42);
    equal(first.points[0][0], 123);
    equal(first.rotations[0][0], 12);
    equal(first.trailingBytes[0], 7);
    equal(first.points[1], expected.points[1]);
    equal(first.rotations[1], expected.rotations[1]);
    equal(second, expected);
    equal(Array.from(bytes), before);
    bytes.fill(0);
    equal(second, expected);
  });

  await test("raw data: header records do not alias bytes or other records", () => {
    const bytes = group(), before = Array.from(bytes);
    const first = readRawFrameGroupHeader(bytes), second = readRawFrameGroupHeader(bytes);
    equal(first === second, false);
    first.field0 = 123;
    first.field4 = -1;
    first.field6 = "changed";
    equal(second, readRawFrameGroupHeader(group()));
    equal(Array.from(bytes), before);
    bytes.fill(0);
    equal(second, readRawFrameGroupHeader(group()));
  });

  await test("raw data: offsets require actual nonnegative signed-32-bit integers", () => {
    const bytes = new Uint8Array(fixedBytes);
    for (const offset of [undefined, null, true, false, "0", new Number(0), {},
      [], 0n, NaN, Infinity, -Infinity, -1, -2147483648, 0.5, 2147483648,
      4294967296, Number.MAX_SAFE_INTEGER]) {
      throws(() => decodeRawBallFrame(bytes, offset, 1), RangeError, "offset");
    }
    throws(() => decodeRawBallFrame(bytes, 2147483647, 1), RangeError, "truncated");
  });

  await test("raw data: ball counts require actual integers within 1 through 256", () => {
    const bytes = new Uint8Array(14 + 256 * 10);
    for (const count of [undefined, null, true, false, "1", new Number(1), {},
      [], 1n, NaN, Infinity, -Infinity, -1, 0, 1.5, 257, 2147483648, 4294967297]) {
      throws(() => decodeRawBallFrame(bytes, 0, count), RangeError, "ball count");
    }
    equal(decodeRawBallFrame(bytes.subarray(0, 24), 0, 1).points, [[0, 0, 0]]);
    equal(decodeRawBallFrame(bytes, 0, 256).points.length, 256);
  });

  await test("raw data: every truncated fixed header or point rejects at the selected offset", () => {
    for (const offset of [0, 84]) {
      const bytes = new Uint8Array(offset + fixedBytes.length);
      bytes.set(fixedBytes, offset);
      for (let length = 0; length < fixedBytes.length; length++) {
        throws(() => decodeRawBallFrame(bytes.subarray(0, offset + length), offset, 2),
          RangeError, "truncated");
      }
      equal(decodeRawBallFrame(bytes, offset, 2), expected);
      throws(() => decodeRawBallFrame(bytes, bytes.length, 1), RangeError, "truncated");
      throws(() => decodeRawBallFrame(bytes, bytes.length + 1, 1), RangeError, "truncated");
    }
  });
}
