import { decodeRawFrameSizeChanges } from "/petz/raw-frame-size-data.js";

export default async function runRawFrameSizeDataTests(test, equal) {
  function throws(work, kind, text) {
    let error;
    try { work(); } catch (caught) { error = caught; }
    equal(error instanceof kind, true);
    equal(error.message.includes(text), true);
  }
  function frame(ballCount, rows = [], offset = 0, suffix = 0) {
    const start = offset + 14 + ballCount * 10;
    const end = start + 2 + rows.length * 4;
    const bytes = new Uint8Array(end + suffix).fill(0xa5);
    const view = new DataView(bytes.buffer);
    view.setInt16(start, rows.length, true);
    rows.forEach(({ ball, delta }, index) => {
      view.setInt16(start + 2 + index * 4, ball, true);
      view.setInt16(start + 4 + index * 4, delta, true);
    });
    return { bytes, view, start, end, offset, ballCount };
  }
  function decode(data) {
    return decodeRawFrameSizeChanges(data.bytes, data.offset, data.end, data.ballCount);
  }

  await test("raw size: zero rows at both ball-count boundaries", () => {
    for (const count of [1, 256]) equal(decode(frame(count)), []);
  });

  await test("raw size: little-endian signed words without delta scaling", () => {
    const data = frame(256, [{ ball: 255, delta: -32768 }, { ball: 128, delta: 32767 }]);
    equal(Array.from(data.bytes.subarray(data.start)), [2, 0, 255, 0, 0, 128, 128, 0, 255, 127]);
    equal(decode(data), [{ ball: 255, delta: -32768 }, { ball: 128, delta: 32767 }]);
  });

  await test("raw size: preserve every signed16 delta", () => {
    const data = frame(1, [{ ball: 0, delta: 0 }]);
    for (let delta = -32768; delta <= 32767; delta++) {
      data.view.setInt16(data.start + 4, delta, true);
      equal(decode(data), [{ ball: 0, delta }]);
    }
  });

  await test("raw size: preserve order, duplicates, zeros and cancelling changes", () => {
    const rows = [
      { ball: 4, delta: -1 }, { ball: 0, delta: 0 }, { ball: 4, delta: 1 },
      { ball: 1, delta: -32768 }, { ball: 4, delta: -1 },
    ];
    equal(decode(frame(5, rows)), rows);
  });

  await test("raw size: maximum row count and all 256 base ball targets", () => {
    const rows = Array.from({ length: 256 }, (_, ball) => ({ ball, delta: ball - 128 }));
    equal(decode(frame(256, rows)), rows);
  });

  await test("raw size: all legal counts including repeated single targets", () => {
    for (let count = 1; count <= 256; count++) {
      const rows = Array.from({ length: count }, () => ({ ball: count - 1, delta: -1 }));
      equal(decode(frame(count, rows)), rows);
    }
  });

  await test("raw size: ignores arbitrary fixed frame, prefix and suffix bytes", () => {
    const rows = [{ ball: 0, delta: -1234 }];
    for (const offset of [0, 1, 6, 83, 84, 85]) {
      const data = frame(1, rows, offset, 7);
      for (const fill of [0, 15, 127, 255]) {
        data.bytes.fill(fill, 0, data.start);
        data.bytes.fill(fill, data.end);
        equal(decode(data), rows);
      }
    }
  });

  await test("raw size: sliced views use relative unaligned offsets and exclusive ends", () => {
    const rows = [{ ball: 1, delta: -255 }, { ball: 0, delta: 256 }];
    const data = frame(2, rows, 3, 5);
    const backing = new Uint8Array(data.bytes.length + 13).fill(0xff);
    backing.set(data.bytes, 7);
    const bytes = backing.subarray(7, 7 + data.bytes.length);
    const before = Array.from(backing);
    equal(decodeRawFrameSizeChanges(bytes, 3, data.end, 2), rows);
    equal(Array.from(backing), before);
    throws(() => decodeRawFrameSizeChanges(bytes.subarray(0, data.end - 1), 3, data.end, 2),
      RangeError, "end");
  });

  await test("raw size: decoding never mutates source and returns independent results", () => {
    const rows = [{ ball: 0, delta: -5 }, { ball: 0, delta: 5 }];
    const data = frame(2, rows, 84, 4), before = Array.from(data.bytes);
    const first = decode(data), second = decode(data);
    first[0].ball = 1;
    first[0].delta = 99;
    first.push({ ball: 1, delta: 1 });
    equal(second, rows);
    equal(decode(data), rows);
    equal(Array.from(data.bytes), before);
  });

  await test("raw size: rejects non-Uint8Array input without coercion", () => {
    for (const bytes of [undefined, null, {}, [], "bytes", 26, new ArrayBuffer(26),
      new DataView(new ArrayBuffer(26)), new Int8Array(26), new Uint8ClampedArray(26),
      new Uint16Array(26)]) {
      throws(() => decodeRawFrameSizeChanges(bytes, 0, 26, 1), TypeError, "Uint8Array");
    }
  });

  const nonIntegers = [undefined, null, true, false, "1", new Number(1), {}, [], 1n,
    NaN, Infinity, -Infinity, 0.5];

  await test("raw size: ball count requires an actual integer from 1 through 256", () => {
    const data = frame(1);
    for (const count of [...nonIntegers, -32768, -1, 0, 257, 65537, Number.MAX_SAFE_INTEGER]) {
      throws(() => decodeRawFrameSizeChanges(data.bytes, 0, data.end, count), RangeError, "ball count");
    }
  });

  await test("raw size: offset requires an integer within the selected byte view", () => {
    const data = frame(1);
    for (const offset of [...nonIntegers, -1, data.end + 1, 2147483648, 4294967296,
      Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER + 1]) {
      throws(() => decodeRawFrameSizeChanges(data.bytes, offset, data.end, 1), RangeError, "offset");
    }
    throws(() => decodeRawFrameSizeChanges(data.bytes, data.end, data.end, 1), RangeError, "truncated");
  });

  await test("raw size: end requires an integer within view and not before offset", () => {
    const data = frame(1, [], 5);
    for (const end of [...nonIntegers, -1, 0, 4, data.end + 1, 2147483648, 4294967296,
      Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER + 1]) {
      throws(() => decodeRawFrameSizeChanges(data.bytes, 5, end, 1), RangeError, "end");
    }
    throws(() => decodeRawFrameSizeChanges(data.bytes, 5, 5, 1), RangeError, "truncated");
    throws(() => decodeRawFrameSizeChanges(new Uint8Array(), 0, 0, 1), RangeError, "truncated");
  });

  await test("raw size: every fixed-frame and row-count truncation rejects", () => {
    for (const offset of [0, 3, 84]) {
      const data = frame(2, [], offset);
      for (let end = offset; end < data.end; end++) {
        throws(() => decodeRawFrameSizeChanges(data.bytes, offset, end, 2), RangeError, "truncated");
        throws(() => decodeRawFrameSizeChanges(data.bytes.subarray(0, end), offset, end, 2),
          RangeError, "truncated");
      }
      equal(decode(data), []);
    }
  });

  await test("raw size: every row-payload truncation rejects despite backing bytes", () => {
    const data = frame(2, [{ ball: 0, delta: -1 }, { ball: 1, delta: 1 }], 1);
    for (let end = data.start + 2; end < data.end; end++) {
      throws(() => decodeRawFrameSizeChanges(data.bytes, 1, end, 2), RangeError, "exactly end");
      throws(() => decodeRawFrameSizeChanges(data.bytes.subarray(0, end), 1, end, 2),
        RangeError, "exactly end");
    }
  });

  await test("raw size: signed row count rejects negative and excessive values", () => {
    for (const ballCount of [1, 2, 256]) {
      const data = frame(ballCount);
      for (const count of [-32768, -256, -1, ballCount + 1, 32767]) {
        data.view.setInt16(data.start, count, true);
        throws(() => decode(data), RangeError, "record count");
      }
    }
  });

  await test("raw size: rejects extra bytes rather than padding or unrelated records", () => {
    for (const rows of [[], [{ ball: 0, delta: -1 }]]) {
      for (const extra of [1, 2, 3, 4, 10, 84]) {
        const data = frame(1, rows, 0, extra);
        equal(decode(data), rows);
        throws(() => decodeRawFrameSizeChanges(data.bytes, 0, data.bytes.length, 1),
          RangeError, "exactly end");
      }
    }
  });

  await test("raw size: rejects negative and out-of-range signed ball indices", () => {
    for (const count of [1, 2, 256]) {
      const data = frame(count, [{ ball: 0, delta: -32768 }]);
      for (const ball of [-32768, -256, -1, count, 32767]) {
        data.view.setInt16(data.start + 2, ball, true);
        throws(() => decode(data), RangeError, "target ball");
      }
    }
  });

  await test("raw size: invalid later rows reject without modifying input", () => {
    const data = frame(2, [{ ball: 0, delta: -1 }, { ball: 2, delta: 1 }], 3, 2);
    const before = Array.from(data.bytes);
    throws(() => decode(data), RangeError, "target ball");
    equal(Array.from(data.bytes), before);
  });

  await test("raw size: adjacent frames are isolated by caller-supplied boundaries", () => {
    const first = frame(1, [{ ball: 0, delta: -123 }]);
    const second = frame(1, [{ ball: 0, delta: 456 }]);
    const bytes = new Uint8Array(first.end + second.end);
    bytes.set(first.bytes);
    bytes.set(second.bytes, first.end);
    equal(decodeRawFrameSizeChanges(bytes, 0, first.end, 1), [{ ball: 0, delta: -123 }]);
    equal(decodeRawFrameSizeChanges(bytes, first.end, bytes.length, 1), [{ ball: 0, delta: 456 }]);
    throws(() => decodeRawFrameSizeChanges(bytes, 0, bytes.length, 1), RangeError, "exactly end");
  });
}
