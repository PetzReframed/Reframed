import { nativeLnzSectionVector, nativeLnzPointerVector, nativeLnzIntegerVector } from "./native-lnz-storage.js";
import { nativeRuntimeMemoryFor } from "../shared/native-runtime-memory.js";
// parser433450, append4338d0 and comment433a10 from the verified Petz 5.exe.
// parse(section, writable NUL bytes) -> borrowed next-resource bytes|null.
// Names, rows, and includes borrow the resource allocation; this parser neither
// copies nor releases it. The resource owner must keep it writable and alive.
// field17c is the native section collection; field198 is a DWORD vector.
// field194 is reset on entry. field108 is the precomputed 26-DWORD letter table.
//
// Required live synchronous world services: seedNativeLnzSectionRandom(seed),
// getNativeLnzParserLocale() -> "C", allocateNativePetConstruction(bytes)
// -> Array (section records / row pointers), Array or Int32Array (randoms),
// freeNativePetConstruction(allocation). Random directives additionally use
// nextNativeLnzSectionRandom(); sorted collections use searchNativeLnzSections.
// Outside-section rows call reportNativeLnzParserWarning(0x63e104, lineBytes).
// No expression evaluator is guessed: native433a10 ONLY strips comments.
// Non-C locales, atoi overflow, malformed headers/letter indices and x86
// division faults are explicit boundaries.
const fail = name => { throw new Error(`Native LnZ parser requires ${name}.`); };
const nil = value => value === null || value === 0;
const signed = value => {
  if (!Number.isInteger(value) || value < -2147483648 || value > 2147483647) fail("signed DWORD");
  return value;
};
const record = value => {
  if (!value || typeof value !== "object" || Array.isArray(value) || ArrayBuffer.isView(value)) fail("live record");
  return value;
};
const string = value => {
  if (!(value instanceof Uint8Array) || value.indexOf(0) < 0) fail("writable NUL-terminated bytes");
  return value;
};
const slot = (backing, index) => {
  if ((!Array.isArray(backing) && !(backing instanceof Int32Array)) ||
      !Number.isInteger(index) || index < 0 || index >= backing.length) fail("allocated native vector slot");
  return index;
};
const compare = (a, b) => {
  string(a); string(b);
  for (let i = 0; ; i++) {
    if (a[i] !== b[i]) return a[i] < b[i] ? -1 : 1;
    if (a[i] === 0) return 0;
  }
};
const literal = text => Uint8Array.from([...text].map(c => c.charCodeAt(0)).concat(0));
const includeHeader = literal("[Default Linez File]");
const emptyLine = Uint8Array.of(0);

export function createNativeLnzParser(world) {
  const call = (name, ...args) => {
    if (typeof world?.[name] !== "function") fail(name);
    const result = world[name].call(world, ...args);
    if (result && typeof result.then === "function") fail(`synchronous ${name}`);
    return result;
  };
  function classify(byte) {
    // Native movsx passes a signed char to MSVCRT isspace/isdigit. The runtime
    // indexes its table with the low byte (EOF, -1, apart), and in the C locale
    // no byte from 128 has a class: it is neither a space nor a digit, as the
    // comparisons below already answer. Do not substitute Unicode classification.
    if (byte === undefined) fail("valid signed-char CRT classification input");
    return byte;
  }
  const space = byte => { classify(byte); return byte === 32 || (byte >= 9 && byte <= 13); };
  const digit = byte => { classify(byte); return byte >= 48 && byte <= 57; };
  function atoi(line) {
    let i = 0, negative = false, value = 0n;
    while (space(line[i])) i++;
    if (line[i] === 43 || line[i] === 45) { negative = line[i] === 45; i++; }
    while (digit(line[i])) { value = value * 10n + BigInt(line[i++] - 48); }
    if (negative) value = -value;
    if (value < -2147483648n || value > 2147483647n) fail("in-range native atoi (overflow CRT boundary)");
    return Number(value);
  }
  function reserveWords(vector, requested, numeric = false) {
    if (requested <= signed(vector.field8)) return;
    const old = vector.field0, grown = Math.max(requested, 1, (vector.field8 * 2) | 0);
    vector.field8 = grown;
    const raw = call("allocateNativePetConstruction", (grown * 4) >>> 0);
    const allocation = numeric ? nativeLnzIntegerVector(raw) : nativeLnzPointerVector(raw);
    vector.field0 = allocation;
    for (let i = 0; i < signed(vector.field4); i++) allocation[slot(allocation, i)] = 0;
    for (let i = 0; i < signed(vector.field4); i++) allocation[slot(allocation, i)] = old[slot(old, i)];
    if (!nil(old)) call("freeNativePetConstruction", old);
  }
  function constructEntry(backing, index) {
    if (!Array.isArray(backing)) fail("section-record Array allocation");
    slot(backing, index);
    const values = { field0: null, field4: null, field8: 0, fieldc: 4, field10: 0 };
    const entry = nativeRuntimeMemoryFor(backing) ? Object.assign(backing[index], values) : (backing[index] = values);
    entry.field4 = nativeLnzPointerVector(call("allocateNativePetConstruction", 16));
    return entry;
  }
  function rowVector(entry, action) {
    // Keep the embedded vector live across allocator callbacks, not a snapshot.
    const vector = {};
    for (const [key, field] of [["field0", "field4"], ["field4", "field8"], ["field8", "fieldc"]]) {
      Object.defineProperty(vector, key, { get: () => entry[field], set: value => { entry[field] = value; } });
    }
    return action(vector);
  }
  function reserveSections(collection, requested) {
    if (requested <= signed(collection.field8)) return;
    const old = collection.field0;
    collection.field8 = Math.max(requested, 1, (collection.field8 * 2) | 0);
    collection.field0 = nativeLnzSectionVector(call("allocateNativePetConstruction", (collection.field8 * 20) >>> 0));
    for (let i = 0; i < signed(collection.field4); i++) constructEntry(collection.field0, i);
    for (let i = 0; i < signed(collection.field4); i++) {
      const from = record(old[slot(old, i)]), to = record(collection.field0[slot(collection.field0, i)]);
      to.field0 = from.field0;
      rowVector(to, vector => reserveWords(vector, signed(from.field8)));
      for (let j = to.field8; j < from.field8; j++) to.field4[slot(to.field4, j)] = 0;
      to.field8 = from.field8;
      for (let j = 0; j < from.field8; j++) to.field4[slot(to.field4, j)] = from.field4[slot(from.field4, j)];
      to.field10 = from.field10;
    }
    for (let i = 0; i < signed(collection.field4); i++) {
      const entry = record(old[slot(old, i)]);
      if (!nil(entry.field4)) { call("freeNativePetConstruction", entry.field4); entry.field4 = null; }
    }
    if (!nil(old)) call("freeNativePetConstruction", old);
  }
  function append(collection, line, name = null) {
    if (!nil(name)) {
      const temporary = call("allocateNativePetConstruction", 16);
      try {
        reserveSections(collection, (signed(collection.field4) + 1) | 0);
        collection.field4 = (signed(collection.field4) + 1) | 0;
        const entry = constructEntry(collection.field0, collection.field4 - 1);
        entry.field0 = name;
      } finally {
        if (!nil(temporary)) call("freeNativePetConstruction", temporary);
      }
    } else {
      const entry = record(collection.field0[slot(collection.field0, signed(collection.field4) - 1)]);
      rowVector(entry, vector => reserveWords(vector, (signed(entry.field8) + 1) | 0));
      entry.field8 = (signed(entry.field8) + 1) | 0;
      if (!Array.isArray(entry.field4)) fail("line-pointer Array allocation");
      entry.field4[slot(entry.field4, entry.field8 - 1)] = 0;
      entry.field4[entry.field8 - 1] = line;
    }
  }
  function find(collection, name) {
    if (collection.fieldc !== 0) {
      const found = call("searchNativeLnzSections", name, collection.field0, signed(collection.field4), 20,
        (key, entry) => compare(key, record(entry).field0));
      if (found === undefined || typeof found === "boolean") fail("explicit section pointer or null");
      return !nil(found);
    }
    for (let i = 0; i < signed(collection.field4); i++) {
      if (compare(name, record(collection.field0[slot(collection.field0, i)]).field0) === 0) return true;
    }
    return false;
  }
  function clean(line) {
    const end = line.indexOf(0);
    let slash = -1;
    for (let i = 0; i < end; i++) {
      if (line[i] === 47 && line[i + 1] === 47) { slash = i; break; }
    }
    const semicolon = line.subarray(0, end).indexOf(59);
    let cut = slash < 0 ? semicolon : semicolon < 0 ? slash : Math.min(slash, semicolon);
    if (cut >= 0) {
      line[cut--] = 0;
      while (cut >= 0 && space(line[cut])) line[cut--] = 0;
    }
    return line;
  }
  function parse(section, buffer) {
    record(section);
    call("seedNativeLnzSectionRandom", signed(section.field104) >>> 0);
    const randoms = record(section.field198);
    randoms.field4 = 0;
    section.field194 = 0;
    string(buffer);
    if (call("getNativeLnzParserLocale") !== "C") fail("explicit C locale");
    const collection = record(section.field17c);
    let cursor = 0, inside = false, duplicate = false, include = false, next = null, branch = 0, selected = 0;
    function random(index) {
      while (index >= signed(randoms.field4)) {
        const value = signed(call("nextNativeLnzSectionRandom")) >> 2;
        reserveWords(randoms, (signed(randoms.field4) + 1) | 0, true);
        randoms.field4 = (signed(randoms.field4) + 1) | 0;
        randoms.field0[slot(randoms.field0, randoms.field4 - 1)] = 0;
        randoms.field0[randoms.field4 - 1] = value;
      }
      return signed(randoms.field0[slot(randoms.field0, index)]);
    }
    while (true) {
      while (buffer[cursor] !== 0 && buffer[cursor] !== 10 && space(buffer[cursor])) cursor++;
      if (buffer[cursor] === 0) break;
      const start = cursor;
      while (buffer[cursor] !== 0 && buffer[cursor] !== 10) cursor++;
      if (buffer[cursor] === 10) buffer[cursor++] = 0;
      const line = buffer.subarray(start);
      if (line[0] === 59 || (line[0] === 47 && line[1] === 47)) continue;
      if (inside && (line[0] === 0 || line[0] === 91)) {
        if (!duplicate) append(collection, emptyLine);
        inside = include = duplicate = false;
      }
      if (line[0] === 91) {
        const closing = line.subarray(0, line.indexOf(0)).indexOf(93);
        if (closing < 0) fail("closing ] (native null-strchr write boundary)");
        line[closing + 1] = 0;
        inside = true;
        duplicate = find(collection, line);
        include = compare(line, includeHeader) === 0;
        if (include) duplicate = true;
        else if (!duplicate) append(collection, line, line);
        continue;
      }
      if (line[0] === 0) continue;
      if (!inside) { call("reportNativeLnzParserWarning", 0x63e104, line); continue; }
      if (line[0] === 35) {
        let offset = 1;
        while (line[offset] !== 0 && space(line[offset])) offset++;
        if (line[offset] === 35) { branch = selected = 0; continue; }
        const count = atoi(line.subarray(offset));
        do { offset++; } while (line[offset] !== 0 && digit(line[offset]));
        if (branch <= 0) {
          let value;
          if (line[offset] === 46) {
            offset++;
            if (digit(line[offset])) value = random(atoi(line.subarray(offset)));
            else {
              const byte = classify(line[offset]), index = (byte >= 65 && byte <= 90 ? byte + 32 : byte) - 97;
              if (!(section.field108 instanceof Int32Array) || index < 0 || index >= 26) fail("native a-z random-table index");
              value = signed(section.field108[index]);
            }
          } else {
            value = random(signed(section.field194));
            section.field194 = (signed(section.field194) + 1) | 0;
          }
          if (count === 0 || (value === -2147483648 && count === -1)) fail("nonfaulting x86 idiv operands");
          selected = (value % count) + 1;
        }
        branch = count;
        continue;
      }
      if (branch > 0 && branch !== selected) continue;
      if (include) { if (next === null) next = line; }
      else if (!duplicate) append(collection, clean(line));
    }
    if (inside && !duplicate) append(collection, emptyLine);
    return next;
  }
  return { parse };
}
