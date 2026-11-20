import { createNativeRawFrameStorage } from "/petz/native-raw-frame-storage.js";
import { decodeRawBallFrame } from "/petz/raw-frame-data.js";
import { decodeRawFrameSizeChanges } from "/petz/raw-frame-size-data.js";
import { createNativeRawFrameComposition } from "/petz/native-raw-frame-composition.js";

export default async function runNativeRawFrameStorageTests(test, equal, assert) {
  const headers = ["field0", "field2", "field4", "field6", "field8", "fielda", "fieldc"];
  const allocate = (count = 2, capacity = count, fill = 0) =>
    createNativeRawFrameStorage(new Uint8Array(16 + count * 10 + capacity * 4).fill(fill), count);
  const snapshot = frame => ({
    ...Object.fromEntries(headers.map(key => [key, frame[key]])),
    points: frame.points.map(row => [...row]),
    rotations: frame.rotations.map(row => [...row]),
    trailingBytes: [...frame.trailingBytes],
    sizeChangeCount: frame.sizeChangeCount,
    sizeChanges: frame.sizeChanges.slice(0, Math.max(0, frame.sizeChangeCount))
      .map(({ ball, delta }) => ({ ball, delta })),
  });
  const rejects = (work, kind = TypeError) => {
    let error;
    try { work(); } catch (caught) { error = caught; }
    assert(error instanceof kind, `Expected ${kind.name}, got ${error}`);
  };
  const composition = (scratch, from, to, count = scratch.points.length) => {
    const calls = [], node = { field150: count, field7b34: scratch,
      field184: { field89e: 0, field74: Array(512).fill(0) } };
    const api = createNativeRawFrameComposition({}, {
      getRawFrameNode: () => node,
      acquireRawFrame: (_actor, _key, id) => { calls.push(["acquire", id]); return id === 1 ? from : to; },
      releaseRawFrame: (_actor, _key, id) => { calls.push(["release", id]); },
      getRawFrameAlignment: () => 0,
    });
    return { calls, node,
      diff: (base, flag = true) => api.generateDiffFrame("root", base, 1, 2, flag),
      blend: (base, weight = 50) => api.generateBlendFrame("root", base, {
        field0: 1, field8c: 2, field90: weight, field94: 0, field98: 0, field9c: 0,
      }),
    };
  };

  await test("raw storage: construction retains every nonzero byte including signed count", () => {
    const bytes = new Uint8Array(954).fill(0xa5), before = [...bytes];
    const frame = createNativeRawFrameStorage(bytes, 67);
    assert(frame.bytes === bytes, "Exact caller-owned view");
    equal([...bytes], before);
    equal(frame.field0, -23131); equal(frame.fieldc, 42405);
    equal(frame.points[66], [-23131, -23131, -23131]);
    equal(frame.rotations[66], [-91, -91, -91]); equal(frame.trailingBytes[66], 165);
    equal(frame.sizeChangeCount, -23131);
    equal(frame.sizeChanges.length, 67);
    equal(frame.sizeChanges[66], { ball: -23131, delta: -23131 });
  });

  await test("raw storage: all fixed fields match the independent decoder at both ball limits", () => {
    for (const count of [1, 2, 67, 256]) {
      const bytes = Uint8Array.from({ length: 16 + count * 10 }, (_, i) => (i * 73 + 19) & 255);
      const frame = createNativeRawFrameStorage(bytes, count), decoded = decodeRawBallFrame(bytes, 0, count);
      for (const key of [...headers, "points", "rotations", "trailingBytes"]) equal(frame[key], decoded[key]);
    }
  });

  await test("raw storage: unaligned subviews own only their explicit byte range", () => {
    const backing = new Uint8Array(53).fill(0xcd), bytes = backing.subarray(3, 47);
    const frame = createNativeRawFrameStorage(bytes, 2);
    const data = new DataView(backing.buffer);
    frame.field0 = -32768; frame.fieldc = 65535; frame.points[1] = [-1, 32767, -32768];
    frame.rotations[1] = [-128, -1, 127]; frame.trailingBytes[1] = 254;
    frame.sizeChangeCount = 2; frame.sizeChanges[1] = { ball: 1, delta: -1234 };
    equal([...backing.subarray(0, 3)], [205, 205, 205]);
    equal([...backing.subarray(47)], Array(6).fill(205));
    equal(data.getInt16(3, true), -32768); equal(data.getUint16(15, true), 65535);
    equal(data.getInt16(27, true), -1); equal(data.getInt8(33), -128);
    equal(data.getUint8(36), 254); equal(data.getInt16(37, true), 2);
    equal(data.getInt16(43, true), 1); equal(data.getInt16(45, true), -1234);
    data.setInt16(29, -777, true); equal(frame.points[1][1], -777);
    data.setInt8(34, -99); equal(frame.rotations[1][1], -99);
    data.setInt16(45, 88, true); equal(frame.sizeChanges[1].delta, 88);
    bytes[12] = 0; bytes[13] = 128; equal(frame.fieldc, 32768);
  });

  await test("raw storage: signed and unsigned writes wrap only at native widths", () => {
    const frame = allocate(1);
    for (const value of [-Number.MAX_SAFE_INTEGER, -65537, -32769, -129, -1, 0,
      127, 128, 255, 256, 32768, 65535, 65536, Number.MAX_SAFE_INTEGER]) {
      const i16 = Number(BigInt.asIntN(16, BigInt(value)));
      const u16 = Number(BigInt.asUintN(16, BigInt(value)));
      const i8 = Number(BigInt.asIntN(8, BigInt(value)));
      const u8 = Number(BigInt.asUintN(8, BigInt(value)));
      for (const key of headers.slice(0, 6)) { frame[key] = value; equal(frame[key], i16); }
      frame.fieldc = value; equal(frame.fieldc, u16);
      frame.points[0][2] = value; equal(frame.points[0][2], i16);
      frame.rotations[0][1] = value; equal(frame.rotations[0][1], i8);
      frame.trailingBytes[0] = value; equal(frame.trailingBytes[0], u8);
      frame.sizeChangeCount = value; equal(frame.sizeChangeCount, i16);
      frame.sizeChanges[0] = { ball: value, delta: value };
      equal(frame.sizeChanges[0], { ball: i16, delta: i16 });
    }
  });

  await test("raw storage: rejects malformed scalar writes without implicit coercion or mutation", () => {
    const frame = allocate(1, 1, 0x7b), before = [...frame.bytes];
    for (const value of [undefined, null, true, "1", new Number(1), {}, [], 1n, NaN,
      Infinity, -Infinity, 1.5, Number.MAX_SAFE_INTEGER + 1]) {
      for (const write of [
        () => { frame.field0 = value; }, () => { frame.fieldc = value; },
        () => { frame.points[0][0] = value; }, () => { frame.rotations[0][0] = value; },
        () => { frame.trailingBytes[0] = value; }, () => { frame.sizeChangeCount = value; },
        () => { frame.sizeChanges[0].delta = value; },
      ]) rejects(write);
    }
    equal([...frame.bytes], before);
  });

  await test("raw storage: replacing rows copies through stable aliases and captures overlapping sources", () => {
    const frame = allocate(), point = frame.points[0], rotation = frame.rotations[0], change = frame.sizeChanges[0];
    frame.points[0] = [1, 2, 3]; frame.rotations[0] = new Int8Array([-1, 2, -3]);
    frame.sizeChanges[0] = { ball: 1, delta: -4 };
    assert(frame.points[0] === point && frame.rotations[0] === rotation && frame.sizeChanges[0] === change,
      "Row identities stay bound to bytes");
    frame.points[1] = frame.points[0]; frame.rotations[1] = frame.rotations[0];
    frame.sizeChanges[1] = frame.sizeChanges[0];
    equal(frame.points[1], [1, 2, 3]); equal(frame.rotations[1], [-1, 2, -3]);
    equal(frame.sizeChanges[1], { ball: 1, delta: -4 });
    frame.points[0] = new Int16Array(frame.bytes.buffer, 16, 3);
    equal(frame.points[0], [2, 3, 767]);
    point[0] = 9; equal(new DataView(frame.bytes.buffer).getInt16(14, true), 9);
    const input = [8, 7, 6]; frame.points[0] = input; input[0] = 99;
    equal(frame.points[0], [8, 7, 6]);
  });

  await test("raw storage: malformed replacements reject before changing their row", () => {
    const frame = allocate(), before = [...frame.bytes];
    for (const value of [null, {}, "123", [1, 2], [1, 2, 3, 4], [1, 2, NaN],
      [1, 2, "3"], new DataView(new ArrayBuffer(3)), new BigInt64Array(3)]) {
      rejects(() => { frame.points[0] = value; });
      rejects(() => { frame.rotations[0] = value; });
    }
    for (const value of [null, {}, [], { ball: 0 }, { ball: 1, delta: NaN }, { ball: "0", delta: 1 }]) {
      rejects(() => { frame.sizeChanges[0] = value; });
    }
    equal([...frame.bytes], before);
  });

  await test("raw storage: count is signed live data, not an implicit row allocator or validator", () => {
    const frame = allocate(2, 3, 0xab), rows = frame.sizeChanges, last = rows[2];
    frame.sizeChanges[2] = { ball: -1, delta: -32768 };
    for (const count of [-32768, -1, 0, 1, 2, 3, 32767]) {
      frame.sizeChangeCount = count; equal(frame.sizeChangeCount, count);
      assert(frame.sizeChanges === rows && frame.sizeChanges[2] === last, "Live capacity retained");
      equal(rows.length, 3); equal(last, { ball: -1, delta: -32768 });
    }
  });

  await test("raw storage: exact variable trailers agree with strict size decoder", () => {
    for (const count of [1, 2, 67, 256]) {
      for (const capacity of [0, 1, count]) {
        const frame = allocate(count, capacity);
        frame.sizeChangeCount = capacity;
        for (let i = 0; i < capacity; i++) frame.sizeChanges[i] = { ball: count - 1 - i, delta: i - 32768 };
        equal(decodeRawFrameSizeChanges(frame.bytes, 0, frame.bytes.length, count),
          snapshot(frame).sizeChanges);
        const data = new DataView(frame.bytes.buffer), start = 14 + count * 10;
        equal(data.getInt16(start, true), capacity);
        for (let i = 0; i < capacity; i++) {
          equal(data.getInt16(start + 2 + i * 4, true), count - 1 - i);
          equal(data.getInt16(start + 4 + i * 4, true), i - 32768);
        }
      }
    }
  });

  await test("raw storage: partial spare rows are inaccessible and untouched", () => {
    for (const spare of [0, 1, 2, 3]) {
      const backing = new Uint8Array(50).fill(0xa5), bytes = backing.subarray(1, 31 + spare);
      const frame = createNativeRawFrameStorage(bytes, 1);
      equal(frame.sizeChanges.length, 1);
      frame.sizeChanges[0] = { ball: 0, delta: 42 };
      rejects(() => { frame.sizeChanges[1] = { ball: 0, delta: 99 }; });
      equal([...bytes.subarray(30)], Array(spare).fill(165));
      equal([...backing.subarray(31 + spare)], Array(19 - spare).fill(165));
    }
  });

  await test("raw storage: structural bounds cannot detach or extend byte aliases", () => {
    const frame = allocate(1), before = [...frame.bytes];
    for (const write of [
      () => { frame.bytes = new Uint8Array(30); }, () => { frame.points = [[1, 2, 3]]; },
      () => { frame.points[1] = [1, 2, 3]; }, () => { frame.points[0][3] = 1; },
      () => { frame.rotations[0][-1] = 1; }, () => { frame.trailingBytes[1] = 1; },
      () => { frame.sizeChanges.length = 0; }, () => { frame.sizeChanges[0] = {}; },
      () => { delete frame.points[0]; }, () => { frame.points.push([1, 2, 3]); },
    ]) rejects(write);
    equal(frame.points[1], undefined); equal(frame.sizeChanges[1], undefined);
    equal([...frame.bytes], before);
  });

  await test("raw storage: rejects wrong byte types, ball counts and every fixed/count truncation", () => {
    for (const bytes of [null, [], {}, new ArrayBuffer(30), new DataView(new ArrayBuffer(30)),
      new Int8Array(30), new Uint8ClampedArray(30), new Uint16Array(30)]) {
      rejects(() => createNativeRawFrameStorage(bytes, 1));
    }
    for (const count of [null, "1", 1n, NaN, Infinity, 0.5, -1, 0, 257, 65537]) {
      rejects(() => createNativeRawFrameStorage(new Uint8Array(954), count), RangeError);
    }
    for (let length = 0; length < 36; length++) {
      rejects(() => createNativeRawFrameStorage(new Uint8Array(100).subarray(1, 1 + length), 2), RangeError);
    }
    equal(allocate(2, 0).sizeChanges.length, 0);
  });

  await test("raw storage: separate wrappers share bytes without sharing JavaScript row identities", () => {
    const first = allocate(), second = createNativeRawFrameStorage(first.bytes, 2);
    assert(first !== second && first.points[0] !== second.points[0], "Separate facade identity");
    first.points[1][2] = -77; equal(second.points[1][2], -77);
    second.sizeChanges[0] = { ball: 1, delta: 45 }; equal(first.sizeChanges[0].delta, 45);
    first.bytes.fill(0xff); equal(second.sizeChangeCount, -1); equal(second.fieldc, 65535);
  });

  await test("raw storage composition: fixed copy and count clear preserve inactive trailer bytes", () => {
    const base = allocate(), from = allocate(), to = allocate(), scratch = allocate(2, 2, 0xa5);
    base.field0 = -7; base.fieldc = 0x8001; base.rotations[1] = [-128, 0, 127]; base.trailingBytes[1] = 239;
    from.points[0] = [10, 20, 30]; to.points[0] = [20, 40, 60];
    const tail = [...scratch.bytes.subarray(36)], c = composition(scratch, from, to);
    assert(c.blend(base) === scratch, "Returns allocation identity");
    equal(scratch.points[0], [15, 30, 45]); equal(scratch.sizeChangeCount, 0);
    equal(scratch.field0, -7); equal(scratch.fieldc, 0x8001);
    equal(scratch.rotations[1], [-128, 0, 127]); equal(scratch.trailingBytes[1], 239);
    equal([...scratch.bytes.subarray(36)], tail);
    equal(c.calls, [["acquire", 1], ["acquire", 2], ["release", 1], ["release", 2]]);
  });

  await test("raw storage composition: diff publishes active trailer prefix without erasing capacity", () => {
    const base = allocate(), from = allocate(), to = allocate(), scratch = allocate(2, 2, 0x7b);
    base.points[0] = [32767, -32768, 5]; from.points[0] = [1, 2, 3]; to.points[0] = [4, 6, 8];
    from.sizeChangeCount = 1; from.sizeChanges[0] = { ball: 1, delta: -17 };
    const tail = [...scratch.bytes.subarray(40)];
    composition(scratch, from, to).diff(base);
    equal(scratch.points[0], [-32766, -32764, 10]); equal(scratch.sizeChangeCount, 1);
    equal(scratch.sizeChanges[0], { ball: 1, delta: 17 });
    equal([...scratch.bytes.subarray(40)], tail);
    equal(decodeRawFrameSizeChanges(scratch.bytes, 0, 40, 2), [{ ball: 1, delta: 17 }]);
  });

  await test("raw storage composition: base identity skips clearing until native count reads", () => {
    const scratch = allocate(1), from = allocate(1), to = allocate(1);
    scratch.sizeChangeCount = 1; scratch.sizeChanges[0] = { ball: 0, delta: 7 };
    composition(scratch, from, to).diff(scratch);
    equal(scratch.sizeChangeCount, 1); equal(scratch.sizeChanges[0].delta, 7);
    // A second view on the same bytes is the same native pointer (455991: cmp +7b34, base; je 4559e1),
    // so it also skips the copy and the count clear.
    const alias = createNativeRawFrameStorage(scratch.bytes, 1);
    composition(scratch, from, to).diff(alias);
    equal(scratch.sizeChangeCount, 1);
    equal(scratch.sizeChanges[0].delta, 7);
  });

  await test("raw storage composition: aliased acquisition observes earlier scratch copy", () => {
    const base = allocate(1), scratch = allocate(1), to = allocate(1);
    base.points[0] = [10, 20, 30]; scratch.points[0] = [100, 200, 300]; to.points[0] = [30, 40, 50];
    const from = createNativeRawFrameStorage(scratch.bytes, 1);
    composition(scratch, from, to).blend(base);
    equal(scratch.points[0], [20, 30, 40]); equal(from.points[0], [20, 30, 40]);
  });

  await test("raw storage composition: fixed-copy failure preserves written prefix and original count", () => {
    const base = allocate(2), scratch = allocate(3, 3, 0x7b);
    base.field0 = -123; base.points[1] = [42, 43, 44];
    const untouched = [...scratch.bytes.subarray(32)], c = composition(scratch, allocate(3), allocate(3));
    rejects(() => c.blend(base), Error);
    equal([...scratch.bytes.subarray(0, 32)], [...base.bytes.subarray(0, 32)]);
    equal([...scratch.bytes.subarray(32)], untouched);
    equal(scratch.sizeChangeCount, 0x7b7b);
    equal(c.calls, [["acquire", 1], ["acquire", 2]]);
  });

  await test("raw storage composition: trailer overflow retains geometry and earlier output rows", () => {
    const base = allocate(), from = allocate(), to = allocate(), scratch = allocate(2, 1, 0xa5);
    to.points[0] = [4, 5, 6]; to.sizeChangeCount = 2;
    to.sizeChanges[0] = { ball: 0, delta: 7 }; to.sizeChanges[1] = { ball: 1, delta: 8 };
    const c = composition(scratch, from, to);
    rejects(() => c.diff(base));
    equal(scratch.points[0], [4, 5, 6]); equal(scratch.sizeChanges[0], { ball: 0, delta: 7 });
    equal(scratch.sizeChangeCount, 0);
    equal(c.calls, [["acquire", 1], ["acquire", 2]]);
  });

  for (const [species, name, frames, records, hash] of [
    ["cat", "Alley Cat", 21, 26, "de3803529434fa4e054fd3934ffda0bbb8a1da6bd5ef21d9bd029878449bdec1"],
    ["dog", "Bulldog", 17, 27, "dbdb3b30cd845a94f20567c41b36d72b6c1c3d762d37b6964f4aeebaa0392297"],
  ]) {
    await test(`raw storage original ${species.toUpperCase()}0: exact BDT boundaries and composition parity`, async () => {
      const read = async url => {
        const response = await fetch(url);
        assert(response.ok, `Read-only original asset API ${url}`);
        return response.json();
      };
      const catalog = await read("/api/catalog");
      const breed = catalog.breeds.find(value => value.species === species && value.name === name);
      assert(breed, `Original ${name}`);
      const source = await read(`/api/raw-frames/${breed.id}?animation=0`);
      equal(source.ballCount, 67); equal(source.frameOffsets.length, frames); equal(source.sha256, hash);
      const bytes = Uint8Array.from(atob(source.encoded), char => char.charCodeAt(0)), before = [...bytes];
      const raw = [], decoded = [];
      for (const [index, offset] of source.frameOffsets.entries()) {
        const end = source.frameOffsets[index + 1] ?? bytes.length;
        const frame = createNativeRawFrameStorage(bytes.subarray(offset, end), 67);
        const expected = decodeRawBallFrame(bytes, offset, 67);
        expected.sizeChanges = decodeRawFrameSizeChanges(bytes, offset, end, 67);
        expected.sizeChangeCount = expected.sizeChanges.length;
        equal(snapshot(frame), snapshot(expected)); equal(frame.sizeChanges.length, expected.sizeChangeCount);
        raw.push(frame); decoded.push(expected);
      }
      equal(raw.reduce((sum, frame) => sum + frame.sizeChangeCount, 0), records);
      let cases = 0;
      for (let i = 0; i < frames; i++) {
        const next = (i + 1) % frames, base = (i + 3) % frames;
        for (const [method, flag] of [["diff", true], ["diff", false], ["blend", 0], ["blend", 37], ["blend", 100]]) {
          const scratch = allocate(67, 67, 0xa5), objectScratch = decodeRawBallFrame(scratch.bytes, 0, 67);
          objectScratch.sizeChangeCount = -23131;
          objectScratch.sizeChanges = Array.from({ length: 67 }, () => ({ ball: -23131, delta: -23131 }));
          const native = composition(scratch, raw[i], raw[next]);
          const object = composition(objectScratch, decoded[i], decoded[next]);
          native[method](raw[base], flag); object[method](decoded[base], flag);
          equal(snapshot(scratch), snapshot(objectScratch));
          equal(scratch.sizeChanges, objectScratch.sizeChanges);
          equal(decodeRawBallFrame(scratch.bytes, 0, 67),
            Object.fromEntries([...headers, "points", "rotations", "trailingBytes"].map(key => [key, objectScratch[key]])));
          cases++;
        }
      }
      equal(cases, frames * 5); equal([...bytes], before);
      equal(Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
        value => value.toString(16).padStart(2, "0")).join(""), hash);
    });
  }
}
