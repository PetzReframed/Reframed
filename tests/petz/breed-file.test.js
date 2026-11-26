const runningInNode = typeof process !== "undefined" && Boolean(process.versions?.node);
const petzModules = new URL(runningInNode ? "../../web/petz/" : "/petz/", import.meta.url);
const [{ inspectBreedFile, patchBreedLnz, replaceBreedLnz, BREED_INSPECTION_MAX_BYTES }, { PetDocument }] =
  await Promise.all([import(new URL("breed-file.js", petzModules)), import(new URL("pet-document.js", petzModules))]);
const test = runningInNode ? (await import("node:test")).test : browserTest;

const results = [];
function assert(value, message) {
  if (!value) throw new Error(message);
}
function rejects(work, message) {
  let error;
  try { work(); } catch (cause) { error = cause; }
  assert(error && error.message.includes(message), `Expected ${message}; received ${error?.message}`);
}
function browserTest(name, work) {
  try { work(); results.push(`PASS ${name}`); }
  catch (cause) { results.push(`FAIL ${name}: ${cause.message}`); }
}
function checksum(bytes) {
  let sum = 0n;
  for (let index = 0; index < bytes.length; index += 2) {
    if (index === 216 || index === 218) continue;
    sum += BigInt(bytes[index] + (bytes[index + 1] || 0) * 256);
    sum = (sum & 65535n) + (sum >> 16n);
  }
  return Number((sum & 65535n) + (sum >> 16n)) + bytes.length;
}
function fixture(checked = false) {
  const bytes = new Uint8Array(2053), view = new DataView(bytes.buffer);
  const u16 = (offset, value) => view.setUint16(offset, value, true);
  const u32 = (offset, value) => view.setUint32(offset, value, true);
  u16(0, 0x5a4d); u32(60, 128); u32(128, 0x00004550);
  u16(132, 0x14c); u16(134, 2); u16(148, 224); u16(150, 0x2106); u16(152, 0x10b);
  u32(160, 1024); u32(184, 4096); u32(188, 512); u32(208, 12288);
  u32(212, 512); u32(244, 16); u32(264, 8192); u32(268, 1024);
  for (const [entry, rva, raw, size, flags] of [[376, 4096, 512, 512, 0x60000020],
    [416, 8192, 1024, 1024, 0x40000040]]) {
    u32(entry + 8, size); u32(entry + 12, rva); u32(entry + 16, size);
    u32(entry + 20, raw); u32(entry + 36, flags);
  }
  bytes.fill(0xcc, 512, 1024);
  function directory(offset, entries, named = 0) {
    u16(1024 + offset + 12, named); u16(1024 + offset + 14, entries.length - named);
    entries.forEach(([name, child], index) => {
      u32(1024 + offset + 16 + index * 8, name); u32(1024 + offset + 20 + index * 8, child);
    });
  }
  directory(0, [[0x80000190, 0x80000040], [10, 0x80000060]], 1);
  directory(64, [[0x800001a4, 0x80000080], [0x800001b8, 0x800000a0]], 2);
  directory(96, [[7, 0x800000c0]]);
  directory(128, [[1033, 256]]);
  directory(160, [[1033, 272]]);
  directory(192, [[1033, 288]]);
  for (const [offset, text] of [[400, "LNZ"], [420, "ADULT"], [440, "JUV"]]) {
    u16(1024 + offset, text.length);
    Array.from(text, (character, index) => u16(1024 + offset + 2 + index * 2, character.charCodeAt(0)));
  }
  for (const [leaf, offset, size] of [[256, 512, 32], [272, 576, 16], [288, 640, 8]]) {
    u32(1024 + leaf, 8192 + offset); u32(1024 + leaf + 4, size); u32(1024 + leaf + 8, 1252);
    bytes.fill(65, 1024 + offset, 1024 + offset + size);
  }
  bytes.set([1, 2, 3, 4, 255], 2048);
  if (checked) u32(216, checksum(bytes));
  return bytes;
}
function altered(offset, value, width = 4) {
  const bytes = fixture(), view = new DataView(bytes.buffer);
  if (width === 2) view.setUint16(offset, value, true);
  else view.setUint32(offset, value, true);
  return bytes;
}
const patch = (bytes, offset = 1536, value = 66) => ({
  offset, before: bytes.slice(offset, offset + 1), after: new Uint8Array([value]),
});

test("PE32 resources distinguish file offsets, RVAs, names, ordinals and languages", () => {
  const result = inspectBreedFile(fixture());
  assert(result.scope === "breed-pe-resources" && result.resources.length === 3 && result.lnz.length === 2,
    "Incorrect resource inventory");
  assert(JSON.stringify(result.lnz[0]) === JSON.stringify({
    kind: "LNZ", name: "ADULT", language: 1033, offset: 1536, byteLength: 32, codePage: 1252,
  }), "Incorrect resource record");
  assert(result.resources[2].kind === 10 && result.resources[2].name === 7, "Ordinal identity lost");
});
test("zero-checksum no-op and identity copies preserve executable bytes and odd-length overlays", () => {
  const bytes = fixture(), info = inspectBreedFile(bytes);
  assert(info.checksum.stored === 0 && !info.checksum.verified && info.checksum.calculated === checksum(bytes),
    "Zero checksum was advertised as validated");
  for (const patches of [[], [patch(bytes, 1536, 65)]]) {
    const copy = patchBreedLnz(bytes, patches);
    assert(copy.buffer !== bytes.buffer && copy.length === bytes.length &&
      copy.every((value, index) => value === bytes[index]), "Lossy or aliased no-op");
    copy[0] = 0;
    assert(bytes[0] === 0x4d, "Copy mutation reached the input");
  }
});
test("zero and nonzero checksum policies preserve all bytes outside edits and optional checksum", () => {
  for (const checked of [false, true]) {
    const bytes = fixture(checked), original = bytes.slice(), patches = [patch(bytes, 1615, 0xe9), patch(bytes)];
    const result = patchBreedLnz(bytes, patches), expected = bytes.slice();
    patches.forEach(change => expected.set(change.after, change.offset));
    if (checked) new DataView(expected.buffer).setUint32(216, checksum(expected), true);
    assert(result.every((value, index) => value === expected[index]), "Unexpected byte differences");
    const reverse = patches.map(change => ({ offset: change.offset, before: change.after, after: change.before }));
    assert(patchBreedLnz(result, reverse).every((value, index) => value === original[index]), "Undo was lossy");
    assert(bytes.every((value, index) => value === original[index]), "Source changed");
  }
});
test("nonzero byte-view offsets apply to all PE fields and copy operations", () => {
  const bytes = fixture(true), storage = new Uint8Array(bytes.length + 15).fill(99);
  storage.set(bytes, 7);
  const source = storage.subarray(7, 7 + bytes.length), original = storage.slice();
  const output = patchBreedLnz(source, [patch(source)]);
  assert(output.length === bytes.length && output[1536] === 66 && inspectBreedFile(output).checksum.verified,
    "Incorrect byte-view handling");
  assert(storage.every((value, index) => value === original[index]), "Underlying input changed");
});
test("every truncation within declared section data is rejected; overlays remain opaque", () => {
  const bytes = fixture();
  for (let length = 0; length < 2048; length++) {
    let failed = false;
    try { inspectBreedFile(bytes.subarray(0, length)); } catch { failed = true; }
    assert(failed, `Truncation ${length} accepted`);
  }
  assert(inspectBreedFile(bytes.subarray(0, 2048)).fileBytes === 2048, "Optional overlay became required");
});
test("unsupported machines, headers, section counts and non-DLL files fail explicitly", () => {
  for (const [offset, value, width, reason] of [
    [0, 0, 2, "Not a Windows"], [60, 129, 4, "PE signature"], [128, 0, 4, "PE signature"],
    [132, 0x8664, 2, "Only x86"], [148, 100, 2, "Only x86"], [152, 0x20b, 2, "Only x86"],
    [150, 0, 2, "DLL"], [134, 0, 2, "section or data-directory count"],
    [134, 97, 2, "section or data-directory count"], [244, 17, 4, "section or data-directory count"],
    [212, 128, 4, "overlap the headers"], [212, 100000, 4, "PE headers"],
  ]) rejects(() => inspectBreedFile(altered(offset, value, width)), reason);
});
test("resource mapping rejects missing, overflowing, executable and overlapping sections", () => {
  for (const [offset, value, reason] of [
    [264, 0, "Missing PE resource"], [268, 0, "Missing PE resource"],
    [264, 0xfffffffe, "not backed"], [268, 0xffffffff, "not backed"],
    [436, 256, "overlaps the headers"], [436, 512, "Overlapping PE sections"],
    [428, 4096, "Overlapping PE sections"], [428, 0xfffffffe, "virtual range overflows"],
    [452, 0x60000040, "Executable resource"], [1280, 0, "not backed"],
    [1280, 4096, "Executable resource payload"], [1284, 0xffffffff, "not backed"],
  ]) rejects(() => inspectBreedFile(altered(offset, value)), reason);
});
test("resource tree bounds, shape, cycles, entry budgets and identities are enforced", () => {
  for (const [offset, value, width, reason] of [
    [1044, 0x80000000, 4, "Cyclic"], [1044, 256, 4, "requires type"],
    [1168 + 4, 0x80000000, 4, "overdeep"],
    [1040, 0x800003ff, 4, "directory bounds"], [1424, 1025, 2, "name length"],
    [1036, 16385, 2, "budget"], [1040, 10, 4, "named/ordinal"],
    [1104 + 8, 0x800001a4, 4, "Duplicate"], [1044, 0xffffffff, 4, "directory bounds"],
  ]) rejects(() => inspectBreedFile(altered(offset, value, width)), reason);
});
test("UTF-16 identifiers reject malformed strings and preserve literal BOMs", () => {
  rejects(() => inspectBreedFile(altered(1446, 0xd800, 2)), "Invalid UTF-16");
  rejects(() => inspectBreedFile(altered(1446, 0, 2)), "NUL in PE resource name");
  const bytes = altered(1446, 0xfeff, 2);
  assert(inspectBreedFile(bytes).lnz[0].name.startsWith("\ufeff"), "Resource-name BOM was stripped");
});
test("payload aliases and LNZ overlaps with metadata or other directories cannot be edited", () => {
  rejects(() => inspectBreedFile(altered(1312, 8192 + 512)), "Overlapping/aliased");
  rejects(() => inspectBreedFile(altered(1280, 8192 + 400)), "overlaps PE metadata");
  const bytes = fixture(), view = new DataView(bytes.buffer);
  view.setUint32(256, 8192 + 512, true); view.setUint32(260, 16, true);
  rejects(() => inspectBreedFile(bytes), "another data directory");
  view.setUint32(260, 0, true);
  rejects(() => inspectBreedFile(bytes), "Incomplete PE");
});
test("certificate-bearing, NUL-bearing and stale-checksum inputs are not repaired", () => {
  for (const offset of [280, 284]) rejects(() => inspectBreedFile(altered(offset, 1)), "Signed/certificate");
  const nul = fixture(); nul[1536] = 0;
  rejects(() => patchBreedLnz(nul, []), "NUL-bearing");
  const checked = fixture(true); checked[2048] ^= 1;
  rejects(() => patchBreedLnz(checked, []), "checksum mismatch");
  rejects(() => patchBreedLnz(altered(216, 1), []), "checksum mismatch");
});
test("COFF tables and debug payload aliases cannot hide additional meanings for LNZ bytes", () => {
  for (const offset of [140, 144]) rejects(() => inspectBreedFile(altered(offset, 1)), "COFF symbol");
  for (const offset of [400, 404, 408]) rejects(() => inspectBreedFile(altered(offset, 1)), "COFF section");
  const bytes = fixture(), view = new DataView(bytes.buffer);
  view.setUint32(296, 8192 + 320, true); view.setUint32(300, 28, true);
  view.setUint32(1360, 8, true); view.setUint32(1368, 1536, true);
  rejects(() => inspectBreedFile(bytes), "overlaps PE metadata");
  view.setUint32(1368, 0xffffffff, true);
  rejects(() => inspectBreedFile(bytes), "PE debug payload");
  view.setUint32(300, 27, true);
  rejects(() => inspectBreedFile(bytes), "debug directory size");
});
test("bounded COFF symbols and strings in overlays survive exact no-op, edits and undo", () => {
  const bytes = new Uint8Array(2300).fill(0x77);
  bytes.set(fixture());
  const view = new DataView(bytes.buffer);
  view.setUint32(140, 2080, true); view.setUint32(144, 2, true);
  view.setUint32(2116, 20, true);
  const original = bytes.slice(), change = patch(bytes);
  assert(patchBreedLnz(bytes, []).every((value, index) => value === original[index]), "COFF no-op changed bytes");
  const edited = patchBreedLnz(bytes, [change]), expected = bytes.slice();
  expected[1536] = 66;
  assert(edited.every((value, index) => value === expected[index]), "COFF overlay changed");
  assert(patchBreedLnz(edited, [{offset: 1536, before: change.after, after: change.before}])
    .every((value, index) => value === original[index]), "COFF undo changed bytes");
  view.setUint32(2116, 3, true);
  rejects(() => inspectBreedFile(bytes), "COFF string table size");
  view.setUint32(2116, 1000, true);
  rejects(() => inspectBreedFile(bytes), "COFF string table");
  view.setUint32(144, 0xffffffff, true);
  rejects(() => inspectBreedFile(bytes), "COFF symbol table");
  const alias = fixture(), aliasView = new DataView(alias.buffer);
  aliasView.setUint32(140, 1536, true); aliasView.setUint32(144, 1, true);
  aliasView.setUint32(1554, 8, true);
  rejects(() => inspectBreedFile(alias), "overlaps PE metadata");
});
test("only exact named LNZ resources expose editable ranges", () => {
  rejects(() => inspectBreedFile(altered(1426, 88, 2)), "No named LNZ");
  const bytes = fixture();
  for (const offset of [0, 216, 512, 1040, 1535, 1568, 1600 + 16, 1664, 2048]) {
    rejects(() => patchBreedLnz(bytes, [patch(bytes, offset)]), "inside one decoded text region");
  }
  rejects(() => patchBreedLnz(bytes, [{ offset: 1567, before: bytes.slice(1567, 1601),
    after: new Uint8Array(34).fill(65) }]), "inside one decoded");
});
test("shared stale, overlap, resizing and invalid-input guards remain atomic", () => {
  const bytes = fixture(), before = bytes.slice(), valid = patch(bytes);
  rejects(() => patchBreedLnz(bytes, [valid, valid]), "Overlapping");
  rejects(() => patchBreedLnz(bytes, [{ ...valid, before: new Uint8Array([0]) }]), "Stale");
  rejects(() => patchBreedLnz(bytes, [{ ...valid, after: new Uint8Array([0]) }]), "NUL");
  rejects(() => patchBreedLnz(bytes, [{ ...valid, after: new Uint8Array(2) }]), "equal nonempty");
  rejects(() => patchBreedLnz(bytes, new Array(1)), "Each breed LNZ patch");
  rejects(() => patchBreedLnz(bytes, new Array(4097)), "at most 4096");
  assert(bytes.every((value, index) => value === before[index]), "Rejected edit changed the source");
});
test("inspection rejects non-byte inputs and applies the explicit allocation budget", () => {
  for (const value of [null, {}, [], new ArrayBuffer(1024)]) rejects(() => inspectBreedFile(value), "byte array");
  rejects(() => inspectBreedFile(new Uint8Array(BREED_INSPECTION_MAX_BYTES + 1)), "64 MiB");
});
test("empty resources remain readable but cannot acquire bytes through a fixed-size patch", () => {
  const bytes = altered(1284, 0);
  assert(inspectBreedFile(bytes).lnz[0].byteLength === 0, "Empty resource rejected");
  rejects(() => patchBreedLnz(bytes, [patch(bytes)]), "inside one decoded");
});

function replacement(bytes, name = "ADULT", after = new Uint8Array([66])) {
  const resource = inspectBreedFile(bytes).lnz.find(item => item.name === name);
  return { name, language: resource.language,
    before: bytes.slice(resource.offset, resource.offset + resource.byteLength), after };
}
test("replacement no-op and identity preserve exact bytes without consuming a header slot", () => {
  for (const checked of [false, true]) {
    const bytes = fixture(checked);
    for (const replacements of [[], [replacement(bytes, "ADULT", bytes.slice(1536, 1568))]]) {
      const result = replaceBreedLnz(bytes, replacements);
      assert(result.buffer !== bytes.buffer && result.length === bytes.length &&
        result.every((value, index) => value === bytes[index]), "Lossy replacement no-op");
    }
  }
});
test("growing and shrinking resources append aligned read-only data and preserve every other original byte", () => {
  for (const checked of [false, true]) {
    const bytes = fixture(checked), original = bytes.slice();
    const afterAdult = new Uint8Array(701).fill(0xe9), afterJuvenile = new Uint8Array([66]);
    const edits = [replacement(bytes, "JUV", afterJuvenile), replacement(bytes, "ADULT", afterAdult)];
    const result = replaceBreedLnz(bytes, edits), view = new DataView(result.buffer);
    assert(result.length === 3584 && view.getUint16(134, true) === 3, "Incorrect size or section count");
    assert(view.getUint32(160, true) === 2048 && view.getUint32(208, true) === 16384, "Incorrect optional-header sizes");
    assert(view.getUint32(464, true) === 705 && view.getUint32(468, true) === 12288 &&
      view.getUint32(472, true) === 1024 && view.getUint32(476, true) === 2560 &&
      view.getUint32(492, true) === 0x40000040, "Incorrect appended section");
    const expected = new Uint8Array(3584), target = new DataView(expected.buffer);
    expected.set(bytes);
    expected.set(new TextEncoder().encode(".petzlnz"), 456);
    target.setUint16(134, 3, true); target.setUint32(160, 2048, true); target.setUint32(208, 16384, true);
    for (const [offset, value] of [[464, 705], [468, 12288], [472, 1024], [476, 2560],
      [492, 0x40000040], [1280, 12288], [1284, 701], [1296, 12992], [1300, 1]]) {
      target.setUint32(offset, value, true);
    }
    expected.set(afterAdult, 2560); expected.set(afterJuvenile, 3264);
    if (checked) target.setUint32(216, checksum(expected), true);
    assert(result.every((value, index) => value === expected[index]), "Unplanned header/overlay/resource changes");
    const inspected = inspectBreedFile(result);
    assert(inspected.lnz[0].offset === 2560 && inspected.lnz[1].offset === 3264 &&
      inspected.resources[2].offset === 1664, "RVA resource resolution changed");
    assert(bytes.every((value, index) => value === original[index]) && edits[0].name === "JUV", "Input mutated");
    assert(inspected.checksum.calculated === checksum(result), "Checksum differs from independent reference");
  }
});
test("empty resources have backed RVAs, omitted resources stay put and fixed-width editing still works", () => {
  const bytes = fixture(), result = replaceBreedLnz(bytes, [replacement(bytes, "ADULT", new Uint8Array())]);
  const info = inspectBreedFile(result);
  assert(info.lnz[0].byteLength === 0 && info.lnz[0].offset === 2560 && info.lnz[1].offset === 1600,
    "Empty or omitted resource altered incorrectly");
  assert(patchBreedLnz(result, [patch(result, 1600)] )[1600] === 66, "Omitted resource cannot be patched");
  const grown = replaceBreedLnz(bytes, [replacement(bytes, "ADULT", new Uint8Array([200, 201]))]);
  const offset = inspectBreedFile(grown).lnz[0].offset;
  assert(patchBreedLnz(grown, [patch(grown, offset, 202)])[offset] === 202, "Appended payload cannot be patched");
});
test("resource identity is exact and typed; stale, duplicate, NUL and malformed transactions reject", () => {
  const bytes = fixture(), valid = replacement(bytes), before = bytes.slice();
  for (const edits of [null, {}, new Array(4097)]) rejects(() => replaceBreedLnz(bytes, edits), "array of at most");
  for (const edit of [null, {}, {...valid, before: []}, {...valid, after: []}]) {
    rejects(() => replaceBreedLnz(bytes, [edit]), "Each breed LNZ replacement");
  }
  rejects(() => replaceBreedLnz(bytes, new Array(1)), "Each breed LNZ replacement");
  for (const edit of [{...valid, name: "adult"}, {...valid, language: "1033"}, {...valid, name: 7}]) {
    rejects(() => replaceBreedLnz(bytes, [edit]), "exact typed");
  }
  rejects(() => replaceBreedLnz(bytes, [valid, valid]), "Duplicate");
  rejects(() => replaceBreedLnz(bytes, [{...valid, before: valid.before.subarray(1)}]), "Stale");
  rejects(() => replaceBreedLnz(bytes, [{...valid, before: new Uint8Array(32).fill(66)}]), "Stale");
  rejects(() => replaceBreedLnz(bytes, [{...valid, after: new Uint8Array([65, 0])}]), "NUL");
  assert(bytes.every((value, index) => value === before[index]), "Rejected edit mutated source");
});
test("replacement enforces section alignment, image size and spare zero-filled header slots", () => {
  for (const [offset, value, reason] of [
    [184, 512, "Unsupported PE alignment"], [188, 513, "Unsupported PE alignment"],
    [188, 131072, "Unsupported PE alignment"], [208, 12289, "Inconsistent"],
    [208, 8192, "Inconsistent"], [456, 1, "zero-filled"], [212, 496, "Inconsistent"],
    [160, 0xffffffff, "overflows"], [208, 0xfffff000, "overflows"],
  ]) {
    const bytes = altered(offset, value);
    rejects(() => replaceBreedLnz(bytes, [replacement(bytes)]), reason);
  }
  const first = replaceBreedLnz(fixture(), [replacement(fixture())]);
  rejects(() => replaceBreedLnz(first, [replacement(first, "ADULT", new Uint8Array([67]))]), "zero-filled");
  assert(replaceBreedLnz(first, []).length === first.length, "No-op incorrectly requires another header slot");
});
test("resource data-entry metadata aliases reject before any header or pointer is modified", () => {
  const bytes = fixture(), view = new DataView(bytes.buffer);
  view.setUint32(256, 8192 + 256, true); view.setUint32(260, 8, true);
  assert(inspectBreedFile(bytes).lnz.length === 2, "Read-only inspection unexpectedly rejects a directory alias");
  const original = bytes.slice();
  rejects(() => replaceBreedLnz(bytes, [replacement(bytes)]), "data entry aliases");
  assert(bytes.every((value, index) => value === original[index]), "Failed metadata transaction changed source");
});
test("nonzero input and replacement views and all raw nonzero byte values survive appending", () => {
  const bytes = fixture(), storage = new Uint8Array(bytes.length + 12).fill(33); storage.set(bytes, 5);
  const source = storage.subarray(5, 5 + bytes.length), before = storage.slice();
  const payload = new Uint8Array(257); payload.set(Array.from({length: 255}, (_, index) => index + 1), 1);
  const result = replaceBreedLnz(source, [replacement(source, "ADULT", payload.subarray(1, 256))]);
  const resource = inspectBreedFile(result).lnz[0];
  assert(result.subarray(resource.offset, resource.offset + resource.byteLength)
    .every((value, index) => value === index + 1), "Replacement bytes transcoded");
  payload.fill(0);
  assert(result[resource.offset] === 1 && storage.every((value, index) => value === before[index]), "Aliased output");
});
test("replacement output limit includes alignment, old payloads and overlays", () => {
  const bytes = fixture(), valid = replacement(bytes);
  rejects(() => replaceBreedLnz(bytes, [{...valid, after: new Uint8Array(BREED_INSPECTION_MAX_BYTES + 1)}]),
    "64 MiB copy budget");
  const after = new Uint8Array(BREED_INSPECTION_MAX_BYTES - 2560).fill(65);
  const result = replaceBreedLnz(bytes, [{...valid, after}]);
  assert(result.length === BREED_INSPECTION_MAX_BYTES, "Exact file budget rejected");
  rejects(() => replaceBreedLnz(bytes, [{...valid, after: new Uint8Array(after.length + 1).fill(65)}]),
    "64 MiB copy budget");
});

test("document undo removes appended sections exactly and redo reuses the exact bytes, not a new append", () => {
  for (const checked of [false, true]) {
    const bytes = fixture(checked), document = new PetDocument("breed", bytes);
    for (let index = 0; index < 12; index++) {
      const source = document.snapshot();
      const edited = replaceBreedLnz(source.bytes, [replacement(source.bytes, "ADULT", new Uint8Array(100 + index).fill(66))]);
      document.commit(source.revision, edited, "Resize breed LNZ");
      assert(document.state.fileBytes === edited.length, "Edited file length changed");
      document.undo(document.state.revision);
      const restored = document.snapshot().bytes;
      assert(restored.length === bytes.length && restored.every((value, offset) => value === bytes[offset]),
        "Undo retained appended data or modified headers");
      assert(new DataView(restored.buffer).getUint16(134, true) === 2 && !document.state.dirty, "Original section table not restored");
      document.redo(document.state.revision);
      const repeated = document.snapshot().bytes;
      assert(repeated.length === edited.length && repeated.every((value, offset) => value === edited[offset]),
        "Redo rebuilt/appended rather than restoring the saved bytes");
      document.undo(document.state.revision);
    }
    document.reset(document.state.revision);
    assert(document.state.undoCount === 0 && document.state.redoCount === 0 && document.state.historyBytes === 0,
      "Reset retained history data");
  }
});
test("breed history eviction still permits exact original-layout reset and rejects wrong-format commits", () => {
  const bytes = fixture(), document = new PetDocument("breed", bytes, {historyByteLimit: 1});
  const edited = replaceBreedLnz(bytes, [replacement(bytes)]);
  const result = document.commit(0, edited, "Unrecorded resized breed");
  assert(result.discardedUndoCount === 1 && result.state.undoCount === 0, "Oversized breed edit was silently retained");
  const corrupt = edited.slice(); corrupt[0] = 0;
  rejects(() => document.commit(1, corrupt, "Corrupt"), "Not a Windows");
  assert(document.state.revision === 1 && document.state.fileBytes === edited.length, "Rejected commit changed state");
  document.reset(1);
  const restored = document.snapshot().bytes;
  assert(restored.length === bytes.length && restored.every((value, index) => value === bytes[index]),
    "Eviction prevented byte-exact reset");
});

if (!runningInNode) {
  const failed = results.filter(line => line.startsWith("FAIL")).length;
  document.getElementById("results").textContent = [...results, "", `${results.length - failed} passed; ${failed} failed`].join("\n");
  document.body.dataset.testStatus = failed ? "failed" : "passed";
}
