import { createNativeLnzInputStream } from "./native-lnz-texture-row.js";
import { createNativeLnzFurLifecycle } from "./native-lnz-fur-lifecycle.js";
import { nativeLnzFurAllocationView, nativeLnzFurAllocationOwner } from "./native-lnz-fur-storage.js";

//46ac70..46b5d9. All sections use the caller's live selected cursor; no RNG.
// Storage is native-lnz-fur-finish's owner/area/group/vector layout. Allocation
// views share caller-owned bytes and free their original allocation identity.
// getNativeLnzParserLocale()->"C" is required for reached textual extraction.
// A ball:paint token additionally requires getNativeLnzFurMarkingScratch():
// four writable bytes for ESP+34. Only its low flag byte is initialized; the
// other three bytes are copied into each triple, never guessed as zero.
// EOF-only native loops on malformed non-consuming input fail explicitly
// after their reached writes. There is no successful skip or rollback.
// Only nativeCode exceptions unwind owned temporary marking vectors;
// contract/backing boundaries retain the reached allocation prefix.
const fail = name => { throw new Error(`Native LnZ fur parser requires ${name}.`); };
const signed = value => {
  if (!Number.isInteger(value) || value < -2147483648 || value > 2147483647) fail("signed DWORD");
  return value;
};
const record = value => {
  if (!value || typeof value !== "object" || Array.isArray(value) || ArrayBuffer.isView(value)) fail("live record");
  return value;
};
const nil = value => value === null || value === 0;
const pointer = value => { if (value === undefined || typeof value === "boolean") fail("explicit pointer or null"); return value; };
const space = byte => byte === 32 || (byte >= 9 && byte <= 13);
function indexAt(backing, index, width, kind) {
  index = (Math.imul(index, width) >>> 0) / width;
  if (!(backing instanceof kind) || !Number.isInteger(index) || index >= backing.length) fail("actual vector backing access");
  return index;
}
const read = (backing, index) => backing[indexAt(backing, index, 4, Int32Array)];
const write = (backing, index, value) => { backing[indexAt(backing, index, 4, Int32Array)] = value; };
const mark = (backing, index) => {
  index = (Math.imul(index, 0x38) >>> 0) / 0x38;
  if (!Array.isArray(backing) || !Number.isInteger(index) || index >= backing.length) fail("actual marking backing access");
  return record(backing[index]);
};
const cell = (owner, key) => ({ get value() { return owner[key]; }, set value(value) { owner[key] = value; } });

export function createNativeLnzFurParser(world, { nextLine, select }) {
  const lifecycle = createNativeLnzFurLifecycle(world, {});
  function call(name, ...args) {
    if (typeof world?.[name] !== "function") fail(name);
    const value = world[name].call(world, ...args);
    if (value && typeof value.then === "function") fail(`synchronous ${name}`);
    return value;
  }
  function callback(fn, name, ...args) {
    if (typeof fn !== "function") fail(name);
    const value = fn.call(world, ...args);
    if (value && typeof value.then === "function") fail(`synchronous ${name}`);
    return value;
  }
  const line = section => callback(nextLine, "nextLine", section);
  const selected = (section, name) => callback(select, "select", section, name);
  function locale() { if (call("getNativeLnzParserLocale") !== "C") fail("explicit C locale"); }
  function streamFor(bytes) { locale(); return createNativeLnzInputStream(bytes); }
  function release(backing) {
    if (!nil(pointer(backing))) call("freeNativePetConstruction", nativeLnzFurAllocationOwner(backing));
  }
  function allocate(vector, capacity, width, kind) {
    vector.field8 = capacity;
    const allocation = pointer(call("allocateNativePetConstruction", Math.imul(capacity, width) >>> 0));
    vector.field0 = allocation;
    vector.field0 = nativeLnzFurAllocationView(allocation, kind);
  }
  function initialize(backing, first, count, width) {
    const words = Math.imul(count, width * 4) >>> 2;
    for (let i = 0; i < words; i++) write(backing, first * width + i, 0);
    if (width > 1) for (let i = 0; i < (count >>> 0); i++) {
      write(backing, (first + i) * width, -1); write(backing, (first + i) * width + 1, -1);
    }
  }
  function append(vector, values) {
    record(vector);
    const width = values.length, requested = (signed(vector.field4) + 1) | 0;
    if (requested > signed(vector.field8)) {
      const previous = pointer(vector.field0);
      allocate(vector, Math.max(1, signed(vector.field8) << 1, requested), width * 4, "ints");
      initialize(vector.field0, 0, signed(vector.field4), width);
      for (let i = 0; i < signed(vector.field4) * width; i++) write(vector.field0, i, read(previous, i));
      release(previous);
    }
    const count = (signed(vector.field4) + 1) | 0;
    let backing;
    if (width === 1) backing = pointer(vector.field0);
    vector.field4 = count;
    if (width !== 1) backing = pointer(vector.field0);
    initialize(backing, count - 1, 1, width);
    values.forEach((value, i) => write(backing, Math.imul(count - 1, width) + i, signed(value)));
  }
  function reallocateBytes(vector, capacity) {
    const previous = pointer(vector.field0);
    allocate(vector, capacity, 1, "bytes");
    const count = signed(vector.field4);
    for (let i = 0; i < (count >>> 0); i++) vector.field0[indexAt(vector.field0, i, 1, Uint8Array)] = 0;
    for (let i = 0; i < signed(vector.field4); i++) {
      vector.field0[indexAt(vector.field0, i, 1, Uint8Array)] = previous[indexAt(previous, i, 1, Uint8Array)];
    }
    release(previous);
  }
  function resizeBytes(vector, count) {
    if (count > signed(vector.field8)) reallocateBytes(vector, Math.max(1, signed(vector.field8) << 1, count));
    for (let i = signed(vector.field4); i < count; i++) vector.field0[indexAt(vector.field0, i, 1, Uint8Array)] = 0;
    vector.field4 = count;
  }
  function reallocateMarkings(vector, capacity, mode) {
    const previous = pointer(vector.field0);
    allocate(vector, capacity, 0x38, "markings");
    lifecycle.initializeMarkings(vector.field0, signed(vector.field4));
    for (let i = 0; i < signed(vector.field4); i++) lifecycle.copyMarking(mark(vector.field0, i), mark(previous, i), mode);
    lifecycle.destroyMarkings(previous, signed(vector.field4));
    release(previous);
  }
  function appendMarking(vector, source) {
    const requested = (signed(vector.field4) + 1) | 0;
    if (requested > signed(vector.field8)) reallocateMarkings(vector, Math.max(1, signed(vector.field8) << 1, requested), "grow");
    //46b331 captures the pointer before publishing the new count.
    const backing = pointer(vector.field0), count = (signed(vector.field4) + 1) | 0;
    vector.field4 = count;
    lifecycle.initializeMarkings(backing, 1, count - 1);
    lifecycle.copyMarking(mark(backing, count - 1), source);
  }
  // MSVCIRT peek/get use ipfx(1): no whitespace skipping. Failed prefix
  // sets failbit and returns EOF; peek itself does not set eofbit at end.
  function peek(stream) {
    if (stream.state !== 0) { stream.state |= 2; return -1; }
    return stream.peek();
  }
  function token(stream, scratch) {
    if (!stream.prefix()) return;
    const start = stream.position;
    while (stream.peek() !== -1 && !space(stream.peek())) {
      // ESP+f8 through+1f7 precedes the saved exception-chain pointer+1f8.
      if (stream.position - start >= 255) fail("native256-byte token scratch backing");
      stream.position++;
    }
    scratch.token = String.fromCharCode(...stream.bytes.subarray(start, stream.position));
    if (stream.peek() === -1) stream.state |= 1;
  }
  function loopProgress(stream, position) {
    if (!(stream.state & 1) && stream.position === position) fail("progress in native EOF-only stream loop");
  }
  function factor(fur, section, name, field) {
    if (!selected(section, name)) return;
    const bytes = line(section);
    if (bytes !== null) {
      locale();
      if (!(bytes instanceof Uint8Array) || bytes.indexOf(0) < 0) fail("NUL-terminated factor bytes");
      let at = 0, sign = 1n, value = 0n;
      while (space(bytes[at])) at++;
      if (bytes[at] === 43 || bytes[at] === 45) { if (bytes[at] === 45) sign = -1n; at++; }
      while (bytes[at] >= 48 && bytes[at] <= 57) value = value * 10n + BigInt(bytes[at++] - 48);
      value *= sign;
      if (value < -2147483648n || value > 2147483647n) fail("in-range native factor atoi");
      fur[field] = Math.max(0, Math.min(100, Number(value)));
    } else fur[field] = Math.max(0, Math.min(100, signed(fur[field])));
  }
  function parse(fur, section) {
    record(fur);
    initialize(fur.field4, 0, 5, 2);
    for (let i = 0; i < 15; i++) write(fur.field2c, i, -1);
    record(fur.field68).field4 = 0; record(fur.field74).field4 = 0;
    const markings = record(fur.field80);
    lifecycle.destroyMarkings(pointer(markings.field0), signed(markings.field4));
    markings.field4 = 0;
    record(fur.field94).field4 = 0; record(fur.fielda0).field4 = 0;
    //476a10 indexes19/20 select476ab1: min0,max100,default100.
    fur.field8c = 100; fur.field90 = 100;
    if (fur.fieldac instanceof Uint8Array) {
      if (fur.fieldac.length === 0) fail("flag byte backing"); fur.fieldac[0] = 0;
    } else fur.fieldac = 0;
    const scratch = { s14: 100, s18: 100, s24: 0 };
    let result = false;
    if (selected(section, "[Fur Color Areas]")) {
      for (let bytes = line(section); bytes !== null; bytes = line(section)) {
        const stream = streamFor(bytes);
        try {
          stream.integer(scratch, "s18"); stream.integer(scratch, "s24"); stream.whitespace();
          scratch.s18 = (signed(scratch.s18) - 1) | 0;
          const area = scratch.s18;
          write(fur.field4, Math.imul(area, 2), signed(scratch.s24));
          if (peek(stream) === 114) {
            token(stream, scratch); stream.whitespace();
            const ramp = Math.imul(area, 2) + 1;
            stream.integer({ get value() { return read(fur.field4, ramp); }, set value(value) { write(fur.field4, ramp, value); } });
            stream.whitespace(); write(fur.field4, ramp, (read(fur.field4, ramp) - 1) | 0);
          }
          stream.whitespace();
          while (!(stream.state & 1)) {
            const position = stream.position;
            if (peek(stream) === 45) {
              const ball = { value: -1 }; stream.integer(ball); stream.skipComma();
              append(record(fur.field68), [area, (-signed(ball.value)) | 0]);
            } else {
              stream.integer(scratch, "s20"); stream.skipComma();
              write(fur.field2c, signed(scratch.s20), area);
            }
            stream.whitespace(); loopProgress(stream, position);
          }
          result = true;
        } finally { stream.destroy(); }
        //46af92 stores the nextLine result at ESP+14. A completed area loop
        // therefore leaves a null pointer value for later failed extractions.
        scratch.s14 = 0;
      }
    }
    if (selected(section, "[Fur Pattern Balls]")) {
      for (let bytes = line(section); bytes !== null; bytes = line(section)) {
        const stream = streamFor(bytes);
        try {
          stream.whitespace(); token(stream, scratch); stream.whitespace();
          if (scratch.token === undefined) fail("initialized native keyword scratch");
          if (scratch.token === "addballs:") while (!(stream.state & 1)) {
            const position = stream.position;
            stream.integer(scratch, "s14"); stream.skipComma();
            const index = (signed(scratch.s14) - signed(record(fur.field0).field8)) | 0;
            const vector = record(fur.field74);
            if (index >= signed(vector.field4)) resizeBytes(vector, (index + 1) | 0);
            vector.field0[indexAt(vector.field0, index, 1, Uint8Array)] = 1;
            loopProgress(stream, position);
          }
          result = true;
        } finally { stream.destroy(); }
      }
      const vector = record(fur.field74);
      if (signed(vector.field4) < signed(vector.field8)) reallocateBytes(vector, vector.field4);
    }
    if (selected(section, "[Fur Markings]")) {
      for (;;) {
        const temporary = {};
        lifecycle.constructMarking(temporary);
        let ended = false;
        try {
          const bytes = line(section);
          if (bytes === null) ended = true;
          else {
            const stream = streamFor(bytes);
            try {
            stream.integer(temporary, "field0"); stream.whitespace();
            while (!(stream.state & 1)) {
              const position = stream.position;
              stream.integer(scratch, "s20");
              if (peek(stream) === 58) {
                stream.position++; stream.integer(scratch, "s14");
                const padding = call("getNativeLnzFurMarkingScratch");
                if (!(padding instanceof Uint8Array) || padding.length < 4) fail("actual4-byte marking flag scratch");
                padding[0] = 0;
                const flag = new DataView(padding.buffer, padding.byteOffset, padding.byteLength).getInt32(0, true);
                append(record(temporary.field1c), [scratch.s20, scratch.s14, flag]);
              } else append(record(temporary.field4), [scratch.s20]);
              stream.skipComma(); loopProgress(stream, position);
            }
            appendMarking(markings, temporary);
            } finally { stream.destroy(); }
          }
        } catch (error) {
          if (Number.isInteger(error?.nativeCode)) lifecycle.destroyMarking(temporary);
          throw error;
        }
        lifecycle.destroyMarking(temporary);
        if (ended) break;
      }
      if (signed(markings.field4) < signed(markings.field8)) reallocateMarkings(markings, markings.field4, "shrink");
    }
    factor(fur, section, "[Marking Factor]", "field8c");
    factor(fur, section, "[Spot Factor]", "field90");
    return result;
  }
  return { parse };
}
