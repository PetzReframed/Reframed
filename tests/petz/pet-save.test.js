import { ADOPTION_NAMES } from "./test-pets.js";

const runningInNode = typeof process !== "undefined" && Boolean(process.versions?.node);
const petzModules = new URL(runningInNode ? "../../web/petz/" : "/petz/", import.meta.url);
const [
  { inspectPetHeader, readPetHeader, PET_HEADER_BYTES, inspectPetState, readPetState, PET_STATE_BYTES,
    inspectPetAppearance, readPetAppearance, inspectPetBehavior, readPetBehavior,
    inspectPetAssociations, readPetAssociations, patchPetLnz, replacePetLnz, PET_INSPECTION_MAX_BYTES },
  { PetDocument, DOCUMENT_HISTORY_MAX_BYTES, DOCUMENT_HISTORY_MAX_STEPS },
  { lookupSpriteAffinity },
] = await Promise.all([
  import(new URL("pet-save.js", petzModules)),
  import(new URL("pet-document.js", petzModules)),
  import(new URL("sprite-relationships.js", petzModules)),
]);
const test = runningInNode ? (await import("node:test")).test : browserTest;

// The synthetic pet is named by the role adopted (tests/petz/test-pets.js).
const PET = ADOPTION_NAMES.adopted;

const results = [];
function assert(value, message) {
  if (!value) throw new Error(message);
}
function rejects(work, message) {
  let error;
  try { work(); } catch (cause) { error = cause; }
  assert(error && error.message.includes(message), `Expected error containing ${message}`);
}
function seal(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  view.setUint16(0x31c, 0, true);
  view.setUint16(0x31c, bytes.subarray(0, PET_HEADER_BYTES).reduce((sum, b) => sum + b, 0) % 65536, true);
  return bytes;
}
function fixture() {
  const bytes = new Uint8Array(PET_HEADER_BYTES), view = new DataView(bytes.buffer);
  bytes.set(new TextEncoder().encode(PET), 2);
  bytes.set(new TextEncoder().encode("Tabby"), 0x102);
  bytes.set(new TextEncoder().encode("\\Resource\\Catz\\Tabby.cat"), 0x202);
  view.setInt16(0, -1, true);
  view.setUint32(0x318, 0x0acb0003, true);
  view.setUint16(0x31e, 0x1234, true);
  bytes.set(Array.from({ length: 16 }, (_, i) => i), 0x320);
  return seal(bytes);
}
async function browserTest(name, work) {
  try { await work(); results.push(`PASS ${name}`); }
  catch (cause) { results.push(`FAIL ${name}: ${cause.message}`); }
}

await test("native header length, signed ID, names, species, checksums and undecoded extension", () => {
  const header = inspectPetHeader(fixture());
  assert(header.headerBytes === 816 && header.name === PET && header.breedName === "Tabby" &&
    header.definitionPath === "\\Resource\\Catz\\Tabby.cat" && header.species === "cat" && header.characterId === -1,
  "Decoded fields differ");
  assert(header.payloadChecksum === 0x1234 && header.payloadChecksumVerified === false &&
    header.scope === "load-info-header", "Header success incorrectly validates the pet payload");
  assert(header.extensionHex === "000102030405060708090a0b0c0d0e0f" &&
    header.rawHeaderHex.length === 1632, "Unknown bytes were lost");
});
await test("species code one is dog and other codes are explicitly unsupported", () => {
  const bytes = fixture(), view = new DataView(bytes.buffer);
  view.setInt32(0x310, 1, true);
  assert(inspectPetHeader(seal(bytes)).species === "dog", "Dog code changed");
  for (const code of [-1, 2, 0x7fffffff]) {
    view.setInt32(0x310, code, true);
    rejects(() => inspectPetHeader(seal(bytes)), "species code");
  }
});
await test("unsupported legacy and unknown versions are never guessed", () => {
  for (const version of [0, 0x4d3, 0x0acb0001, 0x0acb0002, 0x0acb0004, 0xffffffff]) {
    const bytes = fixture();
    new DataView(bytes.buffer).setUint32(0x318, version, true);
    rejects(() => inspectPetHeader(seal(bytes)), "Unsupported pet header version");
  }
});
await test("all truncated header lengths and non-byte inputs fail", () => {
  const bytes = fixture();
  for (let length = 0; length < 816; length++) rejects(() => inspectPetHeader(bytes.subarray(0, length)), "Truncated");
  for (const input of [null, [], {}, bytes.buffer, new DataView(bytes.buffer)]) {
    rejects(() => inspectPetHeader(input), "byte array");
  }
});
await test("a single-byte change anywhere in the native header is rejected", () => {
  const original = fixture();
  for (let i = 0; i < original.length; i++) {
    const altered = original.slice();
    altered[i] ^= 1;
    let failed = false;
    try { inspectPetHeader(altered); } catch { failed = true; }
    assert(failed, `Undetected corruption at ${i}`);
  }
});
await test("checksum wraps to 16 bits and includes padding and the extension", () => {
  const bytes = new Uint8Array(816).fill(255), view = new DataView(bytes.buffer);
  bytes[2] = bytes[0x102] = bytes[0x202] = 0;
  view.setInt32(0x310, 0, true);
  view.setUint32(0x318, 0x0acb0003, true);
  seal(bytes);
  const sum = Array.from(bytes).reduce((total, b, i) => total + (i === 0x31c || i === 0x31d ? 0 : b), 0);
  assert(sum > 65535 && inspectPetHeader(bytes).headerChecksum === sum % 65536, "Checksum did not wrap");
});
await test("the definition path has 260 bytes, while the two names have 256", () => {
  for (const [start, length] of [[2, 256], [0x102, 256], [0x202, 260]]) {
    const bytes = fixture();
    bytes.fill(65, start, start + length);
    rejects(() => inspectPetHeader(seal(bytes)), "not terminated");
    bytes[start + length - 1] = 0;
    const h = inspectPetHeader(seal(bytes));
    assert([h.name, h.breedName, h.definitionPath].some(s => s.length === length - 1), "Field was shortened");
  }
});
await test("Windows-1252 display and raw bytes preserve non-ASCII text", () => {
  const bytes = fixture();
  bytes.set([0x80, 0xe9, 0], 2);
  const header = inspectPetHeader(seal(bytes));
  assert(header.name === "\u20ac\u00e9" && header.rawHeaderHex.slice(4, 10) === "80e900", "Text bytes changed");
});
await test("nonzero byte-view offsets and all unknown bytes remain untouched", () => {
  const storage = new Uint8Array(900).fill(77);
  storage.set(fixture(), 17);
  const before = storage.slice(), bytes = storage.subarray(17, 833);
  assert(inspectPetHeader(bytes).name === PET, "View byte offset ignored");
  assert(storage.every((v, i) => v === before[i]), "Inspection mutated bytes");
});
await test("trailing payload data never participates in header verification", () => {
  const bytes = new Uint8Array(1024).fill(255);
  bytes.set(fixture());
  const before = inspectPetHeader(bytes);
  bytes.fill(0, 816);
  assert(JSON.stringify(inspectPetHeader(bytes)) === JSON.stringify(before), "Payload was treated as header");
});
await test("file reading requests only the 816-byte header and reports unread bytes", async () => {
  let slices = 0;
  class HeaderOnlyFile extends Blob {
    slice(start, end) {
      assert(start === 0 && end === 816, "Reader requested payload data");
      slices++;
      return super.slice(start, end);
    }
    arrayBuffer() { throw new Error("Whole-file read is forbidden"); }
  }
  const file = new HeaderOnlyFile([fixture(), new Uint8Array(10000)]);
  const result = await readPetHeader(file);
  assert(slices === 1 && result.fileBytes === 10816 && result.uninspectedBytes === 10000, "Wrong byte accounting");
});
await test("file errors, non-files and truncation reject instead of returning metadata", async () => {
  class UnreadableFile extends Blob {
    slice() { throw new Error("Fixture read denied"); }
  }
  for (const file of [null, {}, new Blob([new Uint8Array(815)]), new UnreadableFile([fixture()])]) {
    let failed = false;
    try { await readPetHeader(file); } catch { failed = true; }
    assert(failed, "Bad file was accepted");
  }
});

function stateFixture(values = [99, 49, 50, 0, 0, 0, 3, 0, 12]) {
  const channels = new Uint8Array(36), view = new DataView(channels.buffer);
  values.forEach((value, index) => view.setInt32(index * 4, value, true));
  const chunks = [fixture(), new TextEncoder().encode("p.f.magicpetzIII\0"), new Uint8Array(1),
    new Uint8Array(32), new Uint8Array(1), new Uint8Array(32), new Uint8Array(2400), channels];
  const result = new Uint8Array(chunks.reduce((sum, chunk) => sum + chunk.length, 0));
  let offset = 0;
  for (const chunk of chunks) { result.set(chunk, offset); offset += chunk.length; }
  return result;
}
await test("native packed serialization locates nine four-byte brain values, not nine object dumps", () => {
  const bytes = stateFixture(), state = inspectPetState(bytes);
  assert(bytes.length === 3335 && PET_STATE_BYTES === 3335 && state.scope === "pet-state-prefix", "Wrong prefix boundary");
  assert(state.biorhythms.map(c => c.value).join() === "99,49,50,0,0,0,3,0,12" &&
    state.biorhythms[8].name === "Age" && state.biorhythms[8].index === 8 && state.ageBand === "juvenile",
  "Channels are misaligned");
  assert(state.rawStateHex.length === (3335 - 816) * 2 && state.payloadChecksumVerified === false,
    "Partial prefix discarded bytes or claimed payload verification");
});
await test("stored LNZ seed is an unsigned read-only field at byte 895, including zero and high-bit values", () => {
  for (const seed of [0, 1, 4361, 29423, 0x7fffffff, 0x80000000, 0xffffffff]) {
    const bytes = stateFixture(), view = new DataView(bytes.buffer);
    bytes[894] = 0xa5; bytes[899] = 0x5a;
    view.setUint32(895, seed, true);
    const original = bytes.slice(), result = inspectPetState(bytes);
    assert(result.lnzVariationSeed === seed, `Stored seed ${seed} changed or was read at the wrong offset`);
    assert(result.payloadChecksumVerified === false, "Prefix inspection claimed to verify its stored seed");
    assert(!Object.hasOwn(inspectPetHeader(bytes), "lnzVariationSeed"), "Header-only mode inspected a payload field");
    const storage = new Uint8Array(bytes.length + 42).fill(0xcc);
    storage.set(bytes, 21);
    assert(inspectPetState(storage.subarray(21, 21 + bytes.length)).lnzVariationSeed === seed,
      "Stored seed ignored the byte-view offset");
    assert(bytes.every((value, index) => value === original[index]), "Seed inspection mutated input bytes");
  }
});
await test("deterministic native age bands cover every supported age with boundaries at 6, 12 and 30", () => {
  for (let age = 0; age <= 100; age++) {
    const expected = age <= 5 ? "newborn" : age <= 11 ? "infant" : age <= 29 ? "juvenile" : "adult";
    const state = inspectPetState(stateFixture([0, 100, 50, 0, 0, 0, 0, 0, age]));
    assert(state.ageBand === expected && state.biorhythms[8].value === age, `Incorrect age ${age}`);
  }
});
await test("every short state prefix rejects while a header-only read remains independent", () => {
  const bytes = stateFixture();
  for (let length = 0; length < bytes.length; length++) {
    rejects(() => inspectPetState(bytes.subarray(0, length)), "Truncated");
  }
  assert(inspectPetHeader(bytes.subarray(0, 816)).name === PET, "Header acquired payload dependency");
});
await test("state mode requires both a valid header and the exact native prefix marker", () => {
  for (let i = 816; i < 833; i++) {
    const bytes = stateFixture();
    bytes[i] ^= 1;
    rejects(() => inspectPetState(bytes), "native marker");
    assert(inspectPetHeader(bytes).name === PET, "Header mode inspected marker");
  }
  const bytes = stateFixture();
  bytes[2] ^= 1;
  rejects(() => inspectPetState(bytes), "checksum mismatch");
});
await test("unsupported signed brain values reject without clamping or corrupting header mode", () => {
  for (let channel = 0; channel < 9; channel++) {
    for (const value of [-2147483648, -1, 101, 2147483647]) {
      const values = Array(9).fill(50);
      values[channel] = value;
      const bytes = stateFixture(values);
      rejects(() => inspectPetState(bytes), `value ${value}`);
      assert(inspectPetHeader(bytes).payloadChecksumVerified === false, "Header mode changed");
    }
  }
});
await test("uninterpreted prefix data and trailing payload are not falsely checksum-validated", () => {
  const bytes = new Uint8Array(4000).fill(255);
  bytes.set(stateFixture());
  bytes[1000] = 87;
  const state = inspectPetState(bytes);
  assert(state.payloadChecksumVerified === false && state.rawStateHex.slice((1000 - 816) * 2, (1000 - 816) * 2 + 2) === "57",
    "Unverified data changed or payload checksum was claimed");
  bytes.fill(0, 3335);
  assert(JSON.stringify(inspectPetState(bytes)) === JSON.stringify(state), "Reader consumed trailing payload");
});
await test("state byte views honor their offsets without mutating the source", () => {
  const storage = new Uint8Array(3400).fill(77);
  storage.set(stateFixture(), 29);
  const before = storage.slice();
  assert(inspectPetState(storage.subarray(29, 3364)).biorhythms[0].value === 99, "Ignored byte offset");
  assert(storage.every((v, i) => v === before[i]), "State inspection changed bytes");
});
await test("optional state file reads stay bounded and preserve the old header-only read", async () => {
  const requests = [];
  class PrefixFile extends Blob {
    slice(start, end) { requests.push([start, end]); return super.slice(start, end); }
    arrayBuffer() { throw new Error("Whole-file read is forbidden"); }
  }
  const file = new PrefixFile([stateFixture(), new Uint8Array(500)]);
  const header = await readPetHeader(file), state = await readPetState(file);
  assert(JSON.stringify(requests) === "[[0,816],[0,3335]]", "Unexpected read bounds");
  assert(header.inspectedBytes === 816 && header.uninspectedBytes === 3019 &&
    state.inspectedBytes === 3335 && state.uninspectedBytes === 500, "Incorrect unread-byte accounting");
  assert(!header.biorhythms && state.biorhythms.length === 9, "Optional mode leaked into header reader");
});
await test("optional state file errors reject instead of returning header-only success", async () => {
  class Unreadable extends Blob {
    slice() { throw new Error("Fixture denied"); }
  }
  for (const file of [null, new Blob([fixture()]), new Unreadable([stateFixture()])]) {
    let failed = false;
    try { await readPetState(file); } catch { failed = true; }
    assert(failed, "State failure was replaced with header-only success");
  }
});

function join(chunks) {
  const result = new Uint8Array(chunks.reduce((total, chunk) => total + chunk.length, 0));
  let position = 0;
  for (const chunk of chunks) { result.set(chunk, position); position += chunk.length; }
  return result;
}
const encoded = text => new TextEncoder().encode(text);
function signed(value) {
  const result = new Uint8Array(4);
  new DataView(result.buffer).setInt32(0, value, true);
  return result;
}
function sealPayload(bytes, end) {
  new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).setUint16(798,
    bytes.subarray(816, end).reduce((sum, value) => sum + value, 0) % 65536, true);
  return seal(bytes);
}
function appearanceFixture(adult = "[Ballz Info]\r\n; adult\r\n", juvenile = "[Move]\r\n; juvenile\r\n",
    strings = []) {
  const sentinel = new Uint8Array([170, 204, 187, 3]);
  const chunks = [stateFixture(), signed(0), new Uint8Array(6),
    signed(512), new Uint8Array(512).fill(255), signed(15), new Uint8Array(60),
    signed(512), new Uint8Array(2048), signed(0), encoded("p.f.magicpetzIII\0"),
    encoded(adult + "\0"), sentinel, encoded(juvenile + "\0"), sentinel,
    new Uint8Array(4), new Uint8Array(3528), signed(strings.length)];
  for (const text of strings) {
    const data = encoded(text);
    chunks.push(new Uint8Array([7, 0]), signed(data.length), data);
  }
  chunks.push(encoded("p.f.magicpetzIII\0"), new Uint8Array([3, 4, 5, 6, 7]));
  const payloadEnd = chunks.reduce((total, chunk) => total + chunk.length, 0);
  chunks.push(encoded("PFMAGICPETZIII\0"), new Uint8Array([9, 10, 11, 12]));
  return { bytes: sealPayload(join(chunks), payloadEnd), payloadEnd };
}
await test("whole-file inspection verifies the stored seed without rerandomizing saved definitions", () => {
  const { bytes, payloadEnd } = appearanceFixture(), original = inspectPetAppearance(bytes);
  new DataView(bytes.buffer).setUint32(895, 0xffffffff, true);
  assert(inspectPetState(bytes).lnzVariationSeed === 0xffffffff, "Prefix reader discarded an unverified seed");
  rejects(() => inspectPetAppearance(bytes), "payload checksum mismatch");
  sealPayload(bytes, payloadEnd);
  const inspected = inspectPetAppearance(bytes);
  assert(inspected.lnzVariationSeed === 0xffffffff && inspected.payloadChecksumVerified,
    "Whole-file reader lost the checked stored seed");
  assert(JSON.stringify(inspected.appearance) === JSON.stringify(original.appearance),
    "Reading a stored seed altered the embedded appearance");
});
await test("individual definitions and checksum framing follow the packed native writer", () => {
  const { bytes, payloadEnd } = appearanceFixture(), result = inspectPetAppearance(bytes);
  assert(result.scope === "pet-appearance" && result.payloadChecksumVerified &&
    result.payloadOffset === 816 && result.payloadBytes === payloadEnd - 816 &&
    result.pictureOffset === payloadEnd + 15 && result.pictureBytes === 4, "Checksum coverage changed");
  assert(result.appearance.adult.offset === 5998 && result.appearance.adult.text === "[Ballz Info]\r\n; adult\r\n" &&
    result.appearance.juvenile.text === "[Move]\r\n; juvenile\r\n" &&
    result.appearance.records === 0 && result.undecodedPayloadBytes === 5, "Wrong individual LNZ boundaries");
  assert(result.appearance.adult.byteLength === result.appearance.adult.text.length &&
    result.appearance.endOffset === payloadEnd - 5 && result.biorhythms[8].value === 12, "Incorrect offsets or state");
  assert(bytes.subarray(816, payloadEnd).reduce((sum, value) => sum + value, 0) > 65535,
    "Fixture does not exercise checksum wrapping");
});
await test("all single-byte payload mutations fail even with an unchanged valid header", () => {
  const { bytes, payloadEnd } = appearanceFixture();
  for (let index = 816; index < payloadEnd; index++) {
    const changed = bytes.slice();
    changed[index] ^= 1;
    let failed = false;
    try { inspectPetAppearance(changed); } catch { failed = true; }
    assert(failed, `Undetected payload mutation at ${index}`);
  }
});
await test("picture data is outside the checksum and is never claimed to be validated", () => {
  const { bytes, payloadEnd } = appearanceFixture();
  const before = inspectPetAppearance(bytes);
  bytes.fill(255, payloadEnd + 15);
  assert(JSON.stringify(inspectPetAppearance(bytes)) === JSON.stringify(before), "Picture entered payload checksum");
  const noPicture = inspectPetAppearance(bytes.subarray(0, payloadEnd + 15));
  assert(noPicture.pictureBytes === 0 && noPicture.payloadChecksumVerified, "Picture validation was implied");
});
await test("missing, damaged and ambiguous picture markers fail without guessing", () => {
  const { bytes, payloadEnd } = appearanceFixture();
  for (let index = payloadEnd; index < payloadEnd + 15; index++) {
    const changed = bytes.slice();
    changed[index] ^= 1;
    rejects(() => inspectPetAppearance(changed), "Missing native picture marker");
  }
  rejects(() => inspectPetAppearance(join([bytes, encoded("PFMAGICPETZIII\0")])), "Ambiguous");
  const inOpaqueData = bytes.slice();
  inOpaqueData.set(encoded("PFMAGICPETZIII\0"), 1000);
  rejects(() => inspectPetAppearance(sealPayload(inOpaqueData, payloadEnd)), "Ambiguous");
});
await test("every truncation before the complete picture marker fails", () => {
  const { bytes, payloadEnd } = appearanceFixture();
  for (let end = 0; end < payloadEnd + 15; end++) {
    let failed = false;
    try { inspectPetAppearance(bytes.subarray(0, end)); } catch { failed = true; }
    assert(failed, `Truncated file accepted at ${end}`);
  }
});
await test("saved-color counts are checked instead of using guessed marker searches", () => {
  for (const offset of [3345, 3861, 3925]) {
    for (const value of [-1, 0, 1, 513, 2147483647]) {
      const { bytes, payloadEnd } = appearanceFixture();
      new DataView(bytes.buffer).setInt32(offset, value, true);
      rejects(() => inspectPetAppearance(sealPayload(bytes, payloadEnd)), "saved-color count");
    }
  }
  const { bytes, payloadEnd } = appearanceFixture();
  bytes.set(encoded("p.f.magicpetzIII\0"), 1000);
  assert(inspectPetAppearance(sealPayload(bytes, payloadEnd)).appearance.adult.offset === 5998,
    "Unrelated marker redirected structural parsing");
});
await test("both LNZ sentinels and structural markers must match despite valid checksums", () => {
  const { bytes, payloadEnd } = appearanceFixture(), result = inspectPetAppearance(bytes);
  const ranges = [[5981, 17], [result.appearance.endOffset - 17, 17],
    [result.appearance.adult.offset + result.appearance.adult.byteLength + 1, 4],
    [result.appearance.juvenile.offset + result.appearance.juvenile.byteLength + 1, 4]];
  for (const [offset, count] of ranges) {
    for (let part = 0; part < count; part++) {
      const changed = bytes.slice();
      changed[offset + part] ^= 1;
      rejects(() => inspectPetAppearance(sealPayload(changed, payloadEnd)), "Unexpected");
    }
  }
});
await test("unterminated and prematurely terminated LNZ cannot bleed into following records", () => {
  const { bytes, payloadEnd } = appearanceFixture(), result = inspectPetAppearance(bytes);
  for (const definition of [result.appearance.adult, result.appearance.juvenile]) {
    const changed = bytes.slice();
    changed.fill(65, definition.offset, payloadEnd);
    rejects(() => inspectPetAppearance(sealPayload(changed, payloadEnd)), "Unterminated");
    const early = bytes.slice();
    early[definition.offset + 1] = 0;
    rejects(() => inspectPetAppearance(sealPayload(early, payloadEnd)), "LNZ sentinel");
  }
});
await test("empty native definitions are preserved without stock-breed fallback", () => {
  const { bytes } = appearanceFixture("", ""), result = inspectPetAppearance(bytes);
  assert(result.appearance.adult.text === "" && result.appearance.juvenile.text === "" &&
    result.appearance.adult.byteLength === 0 && result.appearance.juvenile.byteLength === 0, "Empty definition replaced");
});
await test("length-prefixed variable appearance records are skipped structurally, including empty strings", () => {
  const { bytes } = appearanceFixture("adult", "child", ["", "p.f.magicpetzIII", "last"]);
  const result = inspectPetAppearance(bytes);
  assert(result.appearance.records === 3 && result.undecodedPayloadBytes === 5, "Variable record framing changed");
});
await test("negative and excessive record counts and lengths reject with sealed checksums", () => {
  const sample = appearanceFixture("adult", "child", ["x"]);
  const parsed = inspectPetAppearance(sample.bytes);
  const countOffset = parsed.appearance.juvenile.offset + parsed.appearance.juvenile.byteLength + 5 + 4 + 3528;
  for (const [offset, values] of [[countOffset, [-1, 2147483647]], [countOffset + 6, [-1, 2147483647]]]) {
    for (const value of values) {
      const bytes = sample.bytes.slice();
      new DataView(bytes.buffer).setInt32(offset, value, true);
      rejects(() => inspectPetAppearance(sealPayload(bytes, sample.payloadEnd)),
        offset === countOffset ? "record count" : "record string");
    }
  }
});
await test("individual text preserves CRLF, Windows-1252 and literal markup, without rewriting bytes", () => {
  const { bytes, payloadEnd } = appearanceFixture("<img src='invalid'>\r\nX", "child");
  bytes[5998 + "<img src='invalid'>\r\n".length] = 0xe9;
  sealPayload(bytes, payloadEnd);
  const storage = join([new Uint8Array(7), bytes, new Uint8Array(11)]), before = storage.slice();
  const parsed = inspectPetAppearance(storage.subarray(7, 7 + bytes.length));
  assert(parsed.appearance.adult.text === "<img src='invalid'>\r\n\u00e9", "Individual text was normalized");
  assert(storage.every((value, index) => value === before[index]), "Inspection mutated source");
});
await test("header and prefix modes remain independent of invalid whole-file data", async () => {
  const { bytes } = appearanceFixture();
  bytes[6000] ^= 1;
  const file = new Blob([bytes]);
  assert((await readPetHeader(file)).scope === "load-info-header" &&
    (await readPetState(file)).scope === "pet-state-prefix", "Old modes acquired full-file validation");
  rejects(() => inspectPetAppearance(bytes), "payload checksum mismatch");
});
await test("whole-file mode is explicit, accounts for every read byte and honors its resource limit", async () => {
  const { bytes } = appearanceFixture(), requests = [];
  class LocalFile extends Blob {
    slice(start, end) { requests.push([start, end]); return super.slice(start, end); }
    arrayBuffer() { throw new Error("Read the requested slice"); }
  }
  const parsed = await readPetAppearance(new LocalFile([bytes]));
  assert(JSON.stringify(requests) === JSON.stringify([[0, bytes.length]]) &&
    parsed.fileBytes === bytes.length && parsed.inspectedBytes === bytes.length &&
    parsed.uninspectedBytes === 0, "Whole-file accounting is inaccurate");
  assert(PET_INSPECTION_MAX_BYTES === 16777216, "Documented 16 MiB budget changed");
  const atLimit = new LocalFile([bytes, new Uint8Array(PET_INSPECTION_MAX_BYTES - bytes.length)]);
  assert((await readPetAppearance(atLimit)).fileBytes === PET_INSPECTION_MAX_BYTES, "Exact limit rejected");
  const tooLarge = new LocalFile([atLimit, new Uint8Array(1)]);
  const before = requests.length;
  rejects(() => readPetAppearance(tooLarge), "limited to 16 MiB");
  assert(requests.length === before, "Oversized file was read before rejection");
  rejects(() => inspectPetAppearance(new Uint8Array(PET_INSPECTION_MAX_BYTES + 1)), "limited to 16 MiB");
});
await test("whole-file failures never become successful header-only results", async () => {
  class Denied extends Blob {
    slice() { throw new Error("Fixture denied"); }
  }
  class FailedRead extends Blob {
    slice() { return { arrayBuffer: async () => { throw new Error("Fixture read failed"); } }; }
  }
  const { bytes } = appearanceFixture();
  for (const file of [null, {}, new Blob([fixture()]), new Denied([bytes]), new FailedRead([bytes])]) {
    let failed = false;
    try { await readPetAppearance(file); } catch { failed = true; }
    assert(failed, "Whole-file read error was hidden");
  }
  for (const input of [null, [], bytes.buffer, new DataView(bytes.buffer)]) {
    rejects(() => inspectPetAppearance(input), "byte array");
  }
});

function behaviorFixture() {
  const original = appearanceFixture();
  const markerOffset = original.payloadEnd;
  const chunks = [original.bytes.subarray(0, markerOffset), encoded("p.f.magicpetzIII\0"),
    signed(41), new Uint8Array(41 * 23), signed(22)];
  for (let index = 0; index < 22; index++) {
    const record = new Uint8Array(23), view = new DataView(record.buffer);
    view.setInt32(0, index === 0 ? 0x7fffffff : index - 11, true);
    view.setInt32(4, -100 - index, true);
    view.setUint8(8, index % 2 ? 255 : 0);
    view.setInt32(9, 100 + index, true);
    view.setUint8(13, 128);
    view.setUint8(14, 7);
    view.setInt32(15, index === 0 ? 1 : -index, true);
    view.setInt32(19, index - 3, true);
    chunks.push(record);
  }
  chunks.push(new Uint8Array([9, 8, 7]));
  const familyOffset = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
  chunks.push(encoded("PfMaGiCpEtZIII\0"), new Uint8Array([6, 5, 4]));
  const payloadEnd = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
  chunks.push(encoded("PFMAGICPETZIII\0"), new Uint8Array([1, 2]));
  return { bytes: sealPayload(join(chunks), payloadEnd), markerOffset, familyOffset, payloadEnd };
}
await test("saved behavior records preserve the native 23-byte layout without inventing a timestamp", () => {
  const { bytes, markerOffset } = behaviorFixture(), parsed = inspectPetBehavior(bytes);
  assert(parsed.scope === "pet-behavior-snapshot" && parsed.payloadChecksumVerified, "Missing checksum scope");
  assert(parsed.behavior.traits.length === 22 && parsed.behavior.spriteRecords === 41 &&
    parsed.behavior.opaqueBeforeBytes === 5 && parsed.behavior.opaqueDescriptorTailBytes === 3, "Wrong framing");
  for (const trait of parsed.behavior.traits) {
    const i = trait.index;
    assert(trait.offset === markerOffset + 17 + 4 + 41 * 23 + 4 + i * 23, "Wrong record offset");
    assert(trait.base === (i === 0 ? 0x7fffffff : i - 11) && trait.modifier === (i === 0 ? 1 : -i) &&
      trait.field08 === -100 - i && trait.field0c === 100 + i && trait.period === i - 3 &&
      trait.flag12 === (i % 2 ? 255 : 0) && trait.flag10 === 128 && trait.flag11 === 7, "Saved fields changed");
    assert(trait.storedValue === (i === 0 ? -0x80000000 : -11), "Stored sum was clamped or updated");
    assert(trait.rawHex.length === 46 && !("stamp" in trait), "Native unsaved timestamp was invented");
  }
  assert(parsed.behavior.traits[0].name === "Liveliness" &&
    parsed.behavior.traits[21].name === "OffspringSex", "Trait order changed");
});
await test("all 41 saved sprite descriptor records retain raw fields, offsets and signed sums without runtime stamps", () => {
  const sample = behaviorFixture(), view = new DataView(sample.bytes.buffer);
  for (let index = 0; index < 41; index++) {
    const offset = sample.markerOffset + 17 + 4 + index * 23;
    view.setInt32(offset, index === 0 ? 2147483647 : -index, true);
    view.setInt32(offset + 4, 99 - index, true);
    view.setUint8(offset + 8, index % 2 ? 255 : 0);
    view.setInt32(offset + 9, -100 + index, true);
    view.setUint8(offset + 13, index === 40 ? 255 : 2);
    view.setUint8(offset + 14, 7);
    view.setInt32(offset + 15, 1, true);
    view.setInt32(offset + 19, index - 3, true);
  }
  sealPayload(sample.bytes, sample.payloadEnd);
  const storage = new Uint8Array(sample.bytes.length + 9);
  storage.set(sample.bytes, 9);
  const parsed = inspectPetBehavior(storage.subarray(9)), records = parsed.behavior.spriteDescriptor;
  assert(records.length === 41, "Sprite records were skipped");
  for (const record of records) {
    const i = record.index, offset = sample.markerOffset + 21 + i * 23;
    assert(record.offset === offset && record.base === (i === 0 ? 2147483647 : -i) &&
      record.field08 === 99 - i && record.flag12 === (i % 2 ? 255 : 0) &&
      record.field0c === -100 + i && record.flag10 === (i === 40 ? 255 : 2) &&
      record.flag11 === 7 && record.modifier === 1 && record.period === i - 3 &&
      record.storedValue === (i === 0 ? -2147483648 : 1 - i), "Sprite record fields changed");
    assert(!("stamp" in record) && !("name" in record) && record.rawHex.length === 46,
      "Sprite record invented a timestamp/name or lost original bytes");
  }
  assert(parsed.behavior.traits[0].name === "Liveliness", "Behavior-trait decoding changed");
});
await test("unsupported descriptor counts fail before interpreting or allocating records", () => {
  for (const descriptor of ["sprite", "behavior"]) for (const count of [-1, 0, 1, 40, 42, 0x7fffffff]) {
    const { bytes, markerOffset, payloadEnd } = behaviorFixture();
    const offset = markerOffset + 17 + (descriptor === "sprite" ? 0 : 4 + 41 * 23);
    new DataView(bytes.buffer).setInt32(offset, count, true);
    rejects(() => inspectPetBehavior(sealPayload(bytes, payloadEnd)), `Unsupported saved ${descriptor} descriptor count`);
  }
});
await test("missing or ambiguous behavior framing never guesses a matching marker", () => {
  for (const [marker, label] of [["p.f.magicpetzIII\0", "behavior descriptor"], ["PfMaGiCpEtZIII\0", "family boundary"]]) {
    const { bytes, markerOffset, familyOffset, payloadEnd } = behaviorFixture();
    const missing = bytes.slice();
    missing[label === "behavior descriptor" ? markerOffset : familyOffset] ^= 1;
    rejects(() => inspectPetBehavior(sealPayload(missing, payloadEnd)), `Missing ${label}`);
    const duplicate = join([bytes.subarray(0, familyOffset), encoded(marker), bytes.subarray(familyOffset)]);
    rejects(() => inspectPetBehavior(sealPayload(duplicate, payloadEnd + marker.length)), `Ambiguous ${label}`);
  }
});
await test("saved behavior reads cannot cross the family boundary even with a valid payload checksum", () => {
  const { bytes, markerOffset, familyOffset, payloadEnd } = behaviorFixture();
  for (const length of [0, 1, 3, 4, 946, 947, 950, 951, 974, 1456]) {
    const end = markerOffset + 17 + length;
    const truncated = join([bytes.subarray(0, end), bytes.subarray(familyOffset)]);
    rejects(() => inspectPetBehavior(sealPayload(truncated, payloadEnd - familyOffset + end)), "Truncated saved behavior");
  }
});
await test("behavior inspection honors byte views, retains input bytes and leaves older modes independent", async () => {
  const { bytes } = behaviorFixture(), storage = new Uint8Array(bytes.length + 12);
  storage.set(bytes, 7);
  const before = storage.slice(), view = storage.subarray(7, 7 + bytes.length);
  const result = inspectPetBehavior(view);
  assert(result.behavior.traits[0].base === 0x7fffffff && storage.every((b, i) => b === before[i]), "View or immutability failure");
  const old = appearanceFixture().bytes;
  assert((await readPetAppearance(new Blob([old]))).scope === "pet-appearance", "Old mode acquired behavior validation");
  rejects(() => inspectPetBehavior(old), "Missing family boundary");
  bytes[bytes.length - 18] ^= 1;
  rejects(() => inspectPetBehavior(bytes), "payload checksum mismatch");
});
await test("saved behavior file reads share the bounded whole-file policy without a silent fallback", async () => {
  const { bytes } = behaviorFixture(), calls = [];
  class LocalFile extends Blob {
    slice(start, end) { calls.push([start, end]); return super.slice(start, end); }
  }
  const result = await readPetBehavior(new LocalFile([bytes]));
  assert(JSON.stringify(calls) === JSON.stringify([[0, bytes.length]]) &&
    result.inspectedBytes === bytes.length && result.uninspectedBytes === 0, "Read accounting changed");
  rejects(() => readPetBehavior(new LocalFile([new Uint8Array(PET_INSPECTION_MAX_BYTES + 1)])), "limited to 16 MiB");
  assert(calls.length === 1, "Oversized behavior input was read");
  let failed = false;
  try { await readPetBehavior(new Blob([appearanceFixture().bytes])); } catch { failed = true; }
  assert(failed, "Missing behavior framing became successful appearance inspection");
});

function short(value) {
  const bytes=new Uint8Array(2);
  new DataView(bytes.buffer).setInt16(0,value,true);
  return bytes;
}
function associationFixture(matrix) {
  const original=behaviorFixture(), start=original.familyOffset-3;
  const data=matrix ?? join([
    signed(1),signed(2),signed(1),signed(0),new Uint8Array(16).fill(0xab),short(-7),
    signed(1),signed(2),signed(0),signed(1),short(20000),
    signed(2),signed(-30),signed(11),signed(2),signed(-1),signed(12345),
    signed(1),new Uint8Array(16).fill(0xcd),signed(-3),signed(4),signed(-5),signed(6),new Uint8Array([255]),
  ]);
  const bytes=join([original.bytes.subarray(0,start),data,original.bytes.subarray(original.familyOffset)]);
  const payloadEnd=original.payloadEnd+data.length-3;
  return {bytes:sealPayload(bytes,payloadEnd),start,payloadEnd,matrixBytes:data};
}
export function spritePreferenceFixture(emptyRow = false, matchingAffinity = false) {
  if (emptyRow) return associationFixture(join([signed(1), signed(0), new Uint8Array(16), short(7),
    signed(0), signed(0), signed(0), signed(0)])).bytes;
  const sample = associationFixture(), parsed = inspectPetAssociations(sample.bytes);
  const view = new DataView(sample.bytes.buffer);
  for (const entry of parsed.behavior.spriteDescriptor) {
    const offset = entry.offset;
    view.setInt32(offset, -1, true);
    view.setInt32(offset + 9, 100, true);
    view.setUint8(offset + 13, 1);
    view.setInt32(offset + 19, 60, true);
  }
  const numeric = parsed.behavior.spriteDescriptor[8].offset;
  view.setInt32(numeric, 50, true); view.setInt32(numeric + 4, 99, true);
  view.setInt32(numeric + 15, 10, true); view.setInt32(numeric + 19, 1, true);
  sample.bytes.fill(0, sample.start + 16, sample.start + 32);
  if (matchingAffinity) {
    const offset = parsed.associations.affinities[0].offset;
    sample.bytes.fill(0, offset, offset + 16);
  }
  sealPayload(sample.bytes, sample.payloadEnd);
  return sample.bytes;
}
await test("all five saved association sections decode exactly to the family boundary", async () => {
  const {bytes,start,matrixBytes}=associationFixture(), result=inspectPetAssociations(bytes);
  const matrix=result.associations;
  assert(result.scope==="pet-association-snapshot" && matrix.offset===start &&
    matrix.endOffset===start+matrixBytes.length, "Wrong association scope or boundaries");
  assert(JSON.stringify(matrix.spriteKeys)===JSON.stringify([{offset:start+4,indices:[1,0],guidHex:"ab".repeat(16),id:-7}]),
    "Sprite key order, GUID or ID changed");
  assert(matrix.goalKeys[0].id===20000 && matrix.goalKeys[0].indices.join(",")==="0,1", "Goal key changed");
  assert(matrix.values.join(",")==="-30,11" && matrix.timestamps.join(",")==="-1,12345", "Signed values/timestamps changed");
  assert(matrix.affinities[0].guidHex==="cd".repeat(16) && matrix.affinities[0].field10===-3 &&
    matrix.affinities[0].field14===4 && matrix.affinities[0].field18===-5 && matrix.affinities[0].field1c===6 &&
    matrix.affinities[0].flag20===255, "Affinity raw fields changed");
  assert((await readPetAssociations(new Blob([bytes]))).inspectedBytes===bytes.length, "File scope changed");
});
await test("decoded affinity fields select native base, temporary and missing-GUID results without changing raw records", () => {
  const matrix = inspectPetAssociations(spritePreferenceFixture(false, true)).associations;
  const before = JSON.stringify(matrix), guid = matrix.spriteKeys[0].guidHex;
  const temporary = lookupSpriteAffinity(matrix.affinities, guid);
  assert(temporary.found && temporary.temporary && temporary.type === -5 && temporary.modifier === 6, "Wrong temporary pair");
  assert(JSON.stringify(matrix) === before, "Affinity lookup changed decoded fields");
  const base = lookupSpriteAffinity(matrix.affinities.map(row => ({ ...row, flag20: 0 })), guid);
  assert(base.type === -3 && base.modifier === 4 && !base.temporary, "Wrong base pair");
  const missing = lookupSpriteAffinity(matrix.affinities, "ff".repeat(16));
  assert(!missing.found && missing.type === 1 && missing.modifier === 0, "Wrong missing affinity defaults");
});
await test("association matrices support empty sections and reject every truncated byte and trailing data", () => {
  const empty=associationFixture(new Uint8Array(20));
  assert(inspectPetAssociations(empty.bytes).associations.values.length===0, "Empty matrix rejected");
  const {matrixBytes}=associationFixture();
  for (let length=0;length<matrixBytes.length;length++) {
    const sample=associationFixture(matrixBytes.subarray(0,length));
    let failed=false;
    try {inspectPetAssociations(sample.bytes);} catch {failed=true;}
    assert(failed,`Truncated association matrix accepted at ${length}`);
  }
  rejects(()=>inspectPetAssociations(associationFixture(join([matrixBytes,new Uint8Array(1)])).bytes),"Unexpected 1 bytes");
});
await test("association counts, item budgets and invalid links are rejected without guessed repairs", () => {
  for (const value of [-1,0x7fffffff]) {
    const sample=associationFixture(), bytes=sample.bytes.slice();
    new DataView(bytes.buffer).setInt32(sample.start,value,true);
    rejects(()=>inspectPetAssociations(sealPayload(bytes,sample.payloadEnd)),"Invalid saved association count");
  }
  for (const value of [-1,2]) {
    const sample=associationFixture(), bytes=sample.bytes.slice();
    new DataView(bytes.buffer).setInt32(sample.start+8,value,true);
    rejects(()=>inspectPetAssociations(sealPayload(bytes,sample.payloadEnd)),"invalid value index");
  }
  const oversized=join([signed(0),signed(0),signed(65537),new Uint8Array(65537*4),signed(0),signed(0)]);
  rejects(()=>inspectPetAssociations(associationFixture(oversized).bytes),"inspection budget");
  const mismatched=join([signed(0),signed(0),signed(1),signed(5),signed(0),signed(0)]);
  rejects(()=>inspectPetAssociations(associationFixture(mismatched).bytes),"equally sized");
});
await test("association inspection preserves byte views and older trait-only mode with opaque tails", () => {
  const {bytes}=associationFixture(), buffer=new Uint8Array(bytes.length+8);
  buffer.set(bytes,5);
  const before=buffer.slice();
  assert(inspectPetAssociations(buffer.subarray(5,5+bytes.length)).associations.values[0]===-30, "View offset ignored");
  assert(buffer.every((value,index)=>value===before[index]), "Association read mutated input");
  const old=behaviorFixture().bytes;
  assert(inspectPetBehavior(old).behavior.traits.length===22, "Trait-only mode acquired matrix validation");
  rejects(()=>inspectPetAssociations(old),"Truncated saved association matrix");
});

await test("empty and identity LNZ transactions return independent byte-identical copies", () => {
  const { bytes } = associationFixture(), before = bytes.slice();
  const { adult } = inspectPetAppearance(bytes).appearance;
  for (const patches of [[], [{ offset: adult.offset, before: bytes.subarray(adult.offset, adult.offset + 3),
    after: bytes.subarray(adult.offset, adult.offset + 3) }]]) {
    const result = patchPetLnz(bytes, patches);
    assert(result !== bytes && result.buffer !== bytes.buffer && result.length === bytes.length &&
      result.every((value, index) => value === bytes[index]), "No-op transaction changed bytes or aliased input");
    result[0] ^= 1;
    assert(bytes.every((value, index) => value === before[index]), "Output mutation reached input");
  }
});
await test("adult and juvenile edits preserve all other bytes and reseal payload before header", () => {
  const { bytes, payloadEnd } = associationFixture(), original = bytes.slice();
  const { adult, juvenile } = inspectPetAppearance(bytes).appearance;
  const patches = [juvenile, adult].map(definition => ({ offset: definition.offset + 1,
    before: bytes.slice(definition.offset + 1, definition.offset + 3), after: new Uint8Array([0x80, 0xe9]) }));
  const beforePatches = JSON.stringify(patches);
  const result = patchPetLnz(bytes, patches), expected = bytes.slice();
  for (const patch of patches) expected.set(patch.after, patch.offset);
  sealPayload(expected, payloadEnd);
  assert(result.every((value, index) => value === expected[index]), "Output differs from independent checksum reference");
  assert(bytes.every((value, index) => value === original[index]) && JSON.stringify(patches) === beforePatches,
    "Transaction mutated its source or patch list");
  const before = inspectPetAssociations(bytes), after = inspectPetAssociations(result);
  assert(JSON.stringify(before.behavior) === JSON.stringify(after.behavior) &&
    JSON.stringify(before.associations) === JSON.stringify(after.associations), "Saved behavior or memory changed");
  assert(after.appearance.adult.text.includes("\u20ac\u00e9") &&
    after.appearance.juvenile.text.includes("\u20ac\u00e9"), "Raw Windows-1252 bytes were transcoded");
});
await test("LNZ transactions respect nonzero input and patch byte-view offsets", () => {
  const { bytes } = appearanceFixture(), storage = new Uint8Array(bytes.length + 37).fill(0xab);
  storage.set(bytes, 19);
  const source = storage.subarray(19, 19 + bytes.length), snapshot = storage.slice();
  const { adult } = inspectPetAppearance(source).appearance;
  const replacement = new Uint8Array([7, 65, 66, 8]);
  const result = patchPetLnz(source, [{ offset: adult.offset,
    before: source.subarray(adult.offset, adult.offset + 2), after: replacement.subarray(1, 3) }]);
  assert(result.length === source.length && result[adult.offset] === 65 && result[adult.offset + 1] === 66,
    "A byte-view offset was lost");
  assert(storage.every((value, index) => value === snapshot[index]), "Source or surrounding bytes changed");
  replacement[1] = 0;
  assert(result[adult.offset] === 65, "Output aliases replacement bytes");
});
await test("LNZ edits reject invalid patches, resizing, NUL, stale bytes and out-of-region writes atomically", () => {
  const { bytes } = appearanceFixture(), original = bytes.slice();
  const { adult, juvenile } = inspectPetAppearance(bytes).appearance;
  const valid = { offset: adult.offset, before: bytes.slice(adult.offset, adult.offset + 1),
    after: new Uint8Array([65]) };
  for (const patches of [null, {}, new Array(4097).fill(valid)]) {
    rejects(() => patchPetLnz(bytes, patches), "array of at most");
  }
  rejects(() => patchPetLnz(bytes, new Array(1)), "Each pet LNZ patch");
  for (const patch of [null, {}, { ...valid, offset: NaN }, { ...valid, offset: 1.5 },
    { ...valid, offset: Number.MAX_SAFE_INTEGER + 1 }, { ...valid, before: [91] },
    { ...valid, after: [65] }, { ...valid, before: new Uint8Array(), after: new Uint8Array() },
    { ...valid, after: new Uint8Array(2) }]) {
    rejects(() => patchPetLnz(bytes, [valid, patch]), "Each pet LNZ patch");
  }
  for (const offset of [-1, 0, 0x31c, 0x31e, 3299, adult.offset - 1,
    adult.offset + adult.byteLength, juvenile.offset + juvenile.byteLength, bytes.length - 1,
    Number.MAX_SAFE_INTEGER]) {
    rejects(() => patchPetLnz(bytes, [{ ...valid, offset }]), "inside one decoded text region");
  }
  rejects(() => patchPetLnz(bytes, [{ ...valid, after: new Uint8Array([0]) }]), "NUL");
  rejects(() => patchPetLnz(bytes, [{ ...valid, before: new Uint8Array([0]) }]), "Stale");
  const crossing = bytes.slice(adult.offset, juvenile.offset + 1);
  rejects(() => patchPetLnz(bytes, [{ offset: adult.offset, before: crossing, after: crossing }]), "inside one");
  assert(bytes.every((value, index) => value === original[index]), "Rejected transaction mutated source");
});
await test("overlapping patches reject in either order, while adjacent patches remain valid", () => {
  const { bytes } = appearanceFixture(), { adult } = inspectPetAppearance(bytes).appearance;
  const patch = (offset, count) => ({ offset, before: bytes.slice(offset, offset + count),
    after: new Uint8Array(count).fill(65) });
  const first = patch(adult.offset, 3), overlap = patch(adult.offset + 2, 1);
  for (const patches of [[first, overlap], [overlap, first], [first, first]]) {
    rejects(() => patchPetLnz(bytes, patches), "Overlapping");
  }
  const result = patchPetLnz(bytes, [patch(adult.offset + 3, 1), first]);
  assert(result.subarray(adult.offset, adult.offset + 4).every(value => value === 65), "Adjacent edits rejected");
});
await test("post-edit framing is revalidated and corrupt originals are never repaired", () => {
  const { bytes, payloadEnd } = appearanceFixture("abcdefghijklmn", "juvenile");
  const { adult } = inspectPetAppearance(bytes).appearance, original = bytes.slice();
  // The existing LNZ terminator would complete a second native picture marker.
  rejects(() => patchPetLnz(bytes, [{ offset: adult.offset,
    before: bytes.slice(adult.offset, adult.offset + adult.byteLength),
    after: encoded("PFMAGICPETZIII") }]), "Ambiguous");
  assert(bytes.every((value, index) => value === original[index]), "Failed final validation changed the source");
  for (const offset of [2, 0x31c, adult.offset]) {
    const corrupted = bytes.slice();
    corrupted[offset] ^= 1;
    rejects(() => patchPetLnz(corrupted, []), "checksum mismatch");
  }
  rejects(() => patchPetLnz(bytes.subarray(0, payloadEnd), []), "Missing native picture marker");
  rejects(() => patchPetLnz(new Uint8Array(PET_INSPECTION_MAX_BYTES + 1), []), "limited to 16 MiB");
  rejects(() => patchPetLnz({}, []), "byte array");
});

await test("all nonzero byte values and both text-region boundaries survive without transcoding", () => {
  const { bytes, payloadEnd } = appearanceFixture(), { adult, juvenile } = inspectPetAppearance(bytes).appearance;
  for (const definition of [adult, juvenile]) {
    for (const offset of [definition.offset, definition.offset + definition.byteLength - 1]) {
      for (let value = 1; value <= 255; value++) {
        const result = patchPetLnz(bytes, [{ offset, before: bytes.slice(offset, offset + 1),
          after: new Uint8Array([value]) }]), expected = bytes.slice();
        expected[offset] = value;
        sealPayload(expected, payloadEnd);
        assert(result.every((byte, index) => byte === expected[index]), `Byte ${value} changed at ${offset}`);
      }
    }
  }
});
await test("the exact patch-count budget works without changing caller order", () => {
  const { bytes } = appearanceFixture("A".repeat(4096));
  const { adult } = inspectPetAppearance(bytes).appearance;
  const patches = Array.from({ length: 4096 }, (_, index) => ({
    offset: adult.offset + 4095 - index, before: new Uint8Array([65]), after: new Uint8Array([66]),
  }));
  const result = patchPetLnz(bytes, patches);
  assert(result.subarray(adult.offset, adult.offset + 4096).every(value => value === 66), "Budget-edge edit failed");
  assert(patches[0].offset === adult.offset + 4095, "Caller patch order changed");
});

function replacementFor(bytes, stage, after) {
  const definition = inspectPetAppearance(bytes).appearance[stage];
  return { stage, before: bytes.slice(definition.offset, definition.offset + definition.byteLength), after };
}
await test("definition replacement no-op and identity copies are byte-identical and independent", () => {
  const { bytes } = associationFixture();
  for (const replacements of [[], ["adult", "juvenile"].map(stage =>
    replacementFor(bytes, stage, replacementFor(bytes, stage, new Uint8Array()).before))]) {
    const result = replacePetLnz(bytes, replacements);
    assert(result.buffer !== bytes.buffer && result.length === bytes.length &&
      result.every((value, index) => value === bytes[index]), "Replacement no-op changed or aliased bytes");
    result[0] ^= 1;
    assert(result[0] !== bytes[0], "Copy mutation reached source");
  }
});
await test("growing and shrinking definitions retain exact prefix, sentinels, records, tail and picture", () => {
  const { bytes, payloadEnd } = appearanceFixture("adult old", "juvenile old", ["", "record payload"]);
  const before = bytes.slice(), inspection = inspectPetAppearance(bytes);
  const { adult, juvenile } = inspection.appearance;
  const adultAfter = encoded("adult replacement\r\nwith more bytes"), juvenileAfter = encoded("J");
  const replacements = [replacementFor(bytes, "juvenile", juvenileAfter), replacementFor(bytes, "adult", adultAfter)];
  const result = replacePetLnz(bytes, replacements);
  const expected = join([bytes.subarray(0, adult.offset), adultAfter,
    bytes.subarray(adult.offset + adult.byteLength, juvenile.offset), juvenileAfter,
    bytes.subarray(juvenile.offset + juvenile.byteLength)]);
  const delta = expected.length - bytes.length;
  sealPayload(expected, payloadEnd + delta);
  assert(result.every((value, index) => value === expected[index]) && result.length === expected.length,
    "Resize differs from independent concatenation/checksum reference");
  const after = inspectPetAppearance(result);
  assert(after.appearance.adult.offset === adult.offset &&
    after.appearance.juvenile.offset === juvenile.offset + adultAfter.length - adult.byteLength &&
    after.appearance.endOffset === inspection.appearance.endOffset + delta &&
    after.pictureOffset === inspection.pictureOffset + delta &&
    after.pictureBytes === inspection.pictureBytes && after.undecodedPayloadBytes === inspection.undecodedPayloadBytes,
    "Incorrect rebased boundaries");
  const restored = replacePetLnz(result, replacements.map(replacement => ({
    stage: replacement.stage, before: replacement.after, after: replacement.before,
  })));
  assert(restored.every((value, index) => value === bytes[index]) && restored.length === bytes.length, "Lossy inverse");
  assert(bytes.every((value, index) => value === before[index]) && replacements[0].stage === "juvenile", "Inputs mutated");
});
await test("single-stage and empty replacements preserve omitted definitions without a fallback", () => {
  for (const stage of ["adult", "juvenile"]) {
    const { bytes } = appearanceFixture(), original = inspectPetAppearance(bytes);
    const replacement = replacementFor(bytes, stage, new Uint8Array());
    const result = replacePetLnz(bytes, [replacement]), after = inspectPetAppearance(result);
    const other = stage === "adult" ? "juvenile" : "adult";
    assert(after.appearance[stage].byteLength === 0 && after.appearance[other].text === original.appearance[other].text,
      "Cleared or omitted definition was changed incorrectly");
    const restored = replacePetLnz(result, [{stage, before: new Uint8Array(), after: replacement.before}]);
    assert(restored.every((value, index) => value === bytes[index]), "Empty definition cannot be restored");
  }
  const { bytes } = appearanceFixture("", "");
  const result = replacePetLnz(bytes, [
    {stage: "adult", before: new Uint8Array(), after: encoded("grown")},
    {stage: "juvenile", before: new Uint8Array(), after: encoded("also grown")},
  ]);
  assert(inspectPetAppearance(result).appearance.juvenile.text === "also grown", "Empty-source insertion failed");
});
await test("resizing honors input views and preserves every nonzero raw byte without text transcoding", () => {
  const { bytes } = appearanceFixture();
  const storage = new Uint8Array(bytes.length + 20).fill(99); storage.set(bytes, 7);
  const source = storage.subarray(7, 7 + bytes.length), original = storage.slice();
  const raw = new Uint8Array(257); raw.set(Array.from({length: 255}, (_, index) => index + 1), 1);
  const replacement = replacementFor(source, "adult", raw.subarray(1, 256));
  const result = replacePetLnz(source, [replacement]), definition = inspectPetAppearance(result).appearance.adult;
  assert(definition.byteLength === 255 && result.subarray(definition.offset, definition.offset + 255)
    .every((value, index) => value === index + 1), "Raw bytes were transcoded");
  raw.fill(0);
  assert(result[definition.offset] === 1 && storage.every((value, index) => value === original[index]), "Aliased bytes");
});
await test("resizing rejects invalid, duplicate, partial and stale definitions atomically", () => {
  const { bytes } = appearanceFixture(), original = bytes.slice();
  const valid = replacementFor(bytes, "adult", encoded("new"));
  for (const replacements of [null, {}, [valid, valid, valid]]) {
    rejects(() => replacePetLnz(bytes, replacements), "array of at most two");
  }
  for (const replacement of [undefined, {}, {...valid, stage: "child"}, {...valid, stage: "__proto__"},
    {...valid, before: []}, {...valid, after: []}]) {
    rejects(() => replacePetLnz(bytes, [replacement]), "Each pet LNZ replacement");
  }
  rejects(() => replacePetLnz(bytes, new Array(1)), "Each pet LNZ replacement");
  rejects(() => replacePetLnz(bytes, [valid, valid]), "Duplicate");
  rejects(() => replacePetLnz(bytes, [{...valid, before: valid.before.subarray(1)}]), "Stale");
  const stale = valid.before.slice(); stale[0] ^= 1;
  rejects(() => replacePetLnz(bytes, [{...valid, before: stale}]), "Stale");
  rejects(() => replacePetLnz(bytes, [{...valid, after: encoded("new\0text")}]), "NUL");
  assert(bytes.every((value, index) => value === original[index]), "Rejected replacements mutated source");
});
await test("resizing never repairs corrupt sources and revalidates changed picture framing", () => {
  const { bytes, payloadEnd } = appearanceFixture(), original = bytes.slice();
  for (const offset of [2, 0x31c, 6000]) {
    const corrupted = bytes.slice(); corrupted[offset] ^= 1;
    rejects(() => replacePetLnz(corrupted, []), "checksum mismatch");
  }
  rejects(() => replacePetLnz(bytes.subarray(0, payloadEnd), []), "Missing native picture marker");
  rejects(() => replacePetLnz(bytes, [replacementFor(bytes, "adult", encoded("PFMAGICPETZIII"))]), "Ambiguous");
  assert(bytes.every((value, index) => value === original[index]), "Output failure mutated input");
});
await test("known behavior and association blocks rebase together and keep their serialized bytes", () => {
  const { bytes } = associationFixture(), before = inspectPetAssociations(bytes);
  const result = replacePetLnz(bytes, [replacementFor(bytes, "adult", encoded("X"))]);
  const after = inspectPetAssociations(result), delta = result.length - bytes.length;
  assert(after.associations.offset === before.associations.offset + delta &&
    after.associations.endOffset === before.associations.endOffset + delta, "Association offsets were not rebased");
  const oldTail = bytes.subarray(before.appearance.endOffset);
  assert(result.subarray(after.appearance.endOffset).every((value, index) => value === oldTail[index]),
    "Known or opaque trailing payload/picture bytes changed");
  assert(JSON.stringify(after.associations.values) === JSON.stringify(before.associations.values) &&
    JSON.stringify(after.associations.timestamps) === JSON.stringify(before.associations.timestamps), "Memory values changed");
});
await test("resize output budget is exact, covers the entire file and checks combined deltas", () => {
  const { bytes } = appearanceFixture(), info = inspectPetAppearance(bytes);
  const count = PET_INSPECTION_MAX_BYTES - bytes.length + info.appearance.adult.byteLength;
  const after = new Uint8Array(count).fill(65), replacement = replacementFor(bytes, "adult", after);
  assert(replacePetLnz(bytes, [replacement]).length === PET_INSPECTION_MAX_BYTES, "Exact 16 MiB output rejected");
  rejects(() => replacePetLnz(bytes, [{...replacement, after: new Uint8Array(count + 1).fill(65)}]), "16 MiB copy budget");
  rejects(() => replacePetLnz(bytes, [{...replacement, after: new Uint8Array(PET_INSPECTION_MAX_BYTES + 1)}]),
    "16 MiB copy budget");
  rejects(() => replacePetLnz(new Uint8Array(PET_INSPECTION_MAX_BYTES + 1), []), "limited to 16 MiB");
  const largeJuvenile = new Uint8Array(info.appearance.juvenile.byteLength + 1).fill(66);
  rejects(() => replacePetLnz(bytes, [replacement, replacementFor(bytes, "juvenile", largeJuvenile)]), "16 MiB copy budget");
});

function assertBytes(actual, expected, label) {
  assert(actual.length === expected.length && actual.every((value, index) => value === expected[index]), label);
}
function pictureChange(bytes, value) {
  const result = bytes.slice();
  result[result.length - 1] = value;
  return result;
}
await test("document construction validates format and budgets and owns every incoming/outgoing byte view", () => {
  const {bytes} = appearanceFixture(), original = bytes.slice();
  const storage = new Uint8Array(bytes.length + 10); storage.set(bytes, 3);
  const document = new PetDocument("pet", storage.subarray(3, 3 + bytes.length));
  storage.fill(0);
  assertBytes(document.snapshot().bytes, original, "Constructor retained input storage");
  document.snapshot().bytes.fill(0); document.originalBytes().fill(0);
  const state = document.state; state.revision = 100; state.historyByteLimit = 0;
  assertBytes(document.originalBytes(), original, "Original accessor exposed storage");
  assert(document.state.revision === 0 && document.state.historyByteLimit === DOCUMENT_HISTORY_MAX_BYTES &&
    document.state.historyStepLimit === DOCUMENT_HISTORY_MAX_STEPS, "State accessor exposed mutable internals");
  for (const format of ["dog", "cat", "", null]) rejects(() => new PetDocument(format, bytes), "format");
  for (const options of [{historyByteLimit: -1}, {historyByteLimit: 1.5}, {historyByteLimit: Infinity},
    {historyByteLimit: DOCUMENT_HISTORY_MAX_BYTES + 1}, {historyStepLimit: -1}, {historyStepLimit: 257}]) {
    rejects(() => new PetDocument("pet", bytes, options), "history limits");
  }
  for (const options of [null, [], 1, "limits", {historyBytes: 10}]) {
    rejects(() => new PetDocument("pet", bytes, options), "Document options");
  }
  rejects(() => new PetDocument("pet", {}), "byte array");
  rejects(() => new PetDocument("pet", bytes.subarray(0, 10)), "Truncated");
});
await test("document resize undo/redo restores exact serialized bytes, lengths, checksums and labels", () => {
  const {bytes} = associationFixture(), document = new PetDocument("pet", bytes);
  const grown = replacePetLnz(bytes, [replacementFor(bytes, "adult", encoded("larger definition\r\n".repeat(20)))]);
  const first = document.commit(0, grown, "Grow adult definition");
  assert(first.changed && first.discardedUndoCount === 0 && first.state.undoLabel === "Grow adult definition" &&
    first.state.dirty && first.state.revision === 1, "Commit state incorrect");
  const saved = grown.slice(); grown.fill(0);
  assertBytes(document.snapshot().bytes, saved, "Commit retained caller storage");
  const usage = document.state.historyBytes;
  document.undo(1);
  assertBytes(document.snapshot().bytes, bytes, "Undo failed to restore original bytes");
  assert(!document.state.dirty && document.state.redoLabel === "Grow adult definition" &&
    document.state.historyBytes === usage, "Undo accounting changed");
  document.redo(2);
  assertBytes(document.snapshot().bytes, saved, "Redo did not reproduce edited bytes");
  assert(document.state.undoCount === 1 && document.state.redoCount === 0, "Redo stack incorrect");
});
await test("no-op commits preserve redo and revision; invalid or stale edits fail atomically", () => {
  const {bytes} = appearanceFixture(), document = new PetDocument("pet", bytes);
  const a = pictureChange(bytes, 42);
  document.commit(0, a, "A"); document.undo(1);
  const before = document.state, snapshot = document.snapshot();
  const noop = document.commit(2, snapshot.bytes, "Identity");
  assert(!noop.changed && JSON.stringify(document.state) === JSON.stringify(before), "No-op discarded redo");
  for (const revision of [0, 1, "2", NaN, -1]) {
    rejects(() => document.commit(revision, a, "Stale"), "Stale document");
    rejects(() => document.undo(revision), "Stale document");
    rejects(() => document.redo(revision), "Stale document");
    rejects(() => document.reset(revision), "Stale document");
    rejects(() => document.clearHistory(revision), "Stale document");
  }
  for (const label of ["", "   ", "bad\0label", "x".repeat(201), null]) {
    rejects(() => document.commit(2, a, label), "edit label");
  }
  const damaged = a.slice(); damaged[6000] ^= 1;
  rejects(() => document.commit(2, damaged, "Broken"), "checksum mismatch");
  rejects(() => document.commit(2, {}, "Invalid"), "byte array");
  rejects(() => document.undo(2), "No undo");
  assert(JSON.stringify(document.state) === JSON.stringify(before), "Failure mutated history");
  assertBytes(document.snapshot().bytes, bytes, "Failure mutated bytes");
  document.redo(2);
  rejects(() => document.redo(3), "No redo");
});
await test("new edits after undo invalidate redo without counting it as budget eviction", () => {
  const {bytes} = appearanceFixture(), document = new PetDocument("pet", bytes);
  document.commit(0, pictureChange(bytes, 21), "A");
  document.commit(1, pictureChange(bytes, 22), "B");
  document.undo(2);
  const result = document.commit(3, pictureChange(bytes, 23), "C");
  assert(result.discardedRedoCount === 1 && result.discardedUndoCount === 0 &&
    result.state.undoCount === 2 && result.state.redoCount === 0 && result.state.historyBytes === 4,
    "Branch history accounting incorrect");
  document.undo(4); document.undo(5);
  assertBytes(document.snapshot().bytes, bytes, "Branch undo failed");
});
await test("exact history byte and step limits evict only oldest undo entries and report counts", () => {
  const {bytes} = appearanceFixture();
  for (const options of [{historyByteLimit: 4}, {historyByteLimit: 64, historyStepLimit: 2}]) {
    const document = new PetDocument("pet", bytes, options);
    document.commit(0, pictureChange(bytes, 21), "A");
    const second = document.commit(1, pictureChange(bytes, 22), "B");
    assert(second.state.historyBytes === 4 && second.discardedUndoCount === 0, "Exact limit incorrectly evicted");
    const third = document.commit(2, pictureChange(bytes, 23), "C");
    assert(third.discardedUndoCount === 1 && third.state.discardedUndoCount === 1 &&
      third.state.undoCount === 2 && third.state.historyBytes === 4, "Oldest eviction not reported");
    document.undo(3); document.undo(4);
    assertBytes(document.snapshot().bytes, pictureChange(bytes, 21), "Retained undo order changed");
    rejects(() => document.undo(5), "No undo");
    assert(document.state.redoCount === 2 && document.state.historyBytes === 4, "Redo escaped shared budget");
    document.reset(5);
    assertBytes(document.snapshot().bytes, bytes, "Eviction removed the permanent original");
  }
});
await test("oversized edit evicts itself and prior undo as a barrier without blocking subsequent edits or reset", () => {
  const {bytes} = appearanceFixture(), document = new PetDocument("pet", bytes, {historyByteLimit: 4});
  document.commit(0, pictureChange(bytes, 21), "A");
  const large = replacePetLnz(document.snapshot().bytes, [
    replacementFor(document.snapshot().bytes, "adult", encoded("X".repeat(200))),
  ]);
  const result = document.commit(1, large, "Too large for undo");
  assert(result.changed && result.discardedUndoCount === 2 && result.state.historyBytes === 0 &&
    result.state.undoCount === 0 && result.state.dirty, "Unrecordable step not reported");
  rejects(() => document.undo(2), "No undo");
  document.commit(2, pictureChange(large, 42), "After barrier");
  document.undo(3);
  assertBytes(document.snapshot().bytes, large, "Undo crossed an unrecorded edit");
  document.reset(4);
  assertBytes(document.snapshot().bytes, bytes, "Reset after oversized edit is not exact");
});
await test("zero history budgets explicitly discard edits while retaining original reset", () => {
  const {bytes} = appearanceFixture();
  for (const options of [{historyByteLimit: 0}, {historyStepLimit: 0}]) {
    const document = new PetDocument("pet", bytes, options);
    const result = document.commit(0, pictureChange(bytes, 21), "Unrecorded");
    assert(result.discardedUndoCount === 1 && result.state.historyBytes === 0, "Disabled history silently reported retention");
    document.reset(1);
    assertBytes(document.snapshot().bytes, bytes, "Disabled history lost original");
  }
});
await test("the default 256-step boundary retains exactly 256 steps and reports the 257th-step eviction", () => {
  const {bytes} = appearanceFixture(), document = new PetDocument("pet", bytes);
  for (let index = 0; index < 257; index++) {
    const result = document.commit(document.state.revision, pictureChange(bytes, index % 2 ? 21 : 22),
      index === 0 ? "x".repeat(200) : `Edit ${index}`);
    assert(result.discardedUndoCount === (index === 256 ? 1 : 0), "Default step budget evicted at wrong boundary");
    if (index === 0) assert(document.state.undoLabel.length === 200, "Exact label limit was shortened");
  }
  assert(document.state.undoCount === 256 && document.state.historyBytes === 512, "Default retention totals incorrect");
  for (let index = 0; index < 256; index++) document.undo(document.state.revision);
  assertBytes(document.snapshot().bytes, pictureChange(bytes, 22), "Default eviction changed remaining chain");
  assert(document.state.redoCount === 256 && document.state.historyBytes === 512, "Default redo budget changed");
  document.reset(document.state.revision);
  assertBytes(document.snapshot().bytes, bytes, "Default history limit lost original");
});
await test("clear and reset invalidate old snapshots; byte equality rather than revision determines dirty state", () => {
  const {bytes} = appearanceFixture(), document = new PetDocument("pet", bytes);
  document.commit(0, pictureChange(bytes, 21), "A");
  document.clearHistory(1);
  assert(document.state.dirty && document.state.revision === 2 && document.state.undoCount === 0 &&
    document.state.historyBytes === 0, "Clearing history changed document or retained entries");
  document.commit(2, bytes, "Restore original content");
  assert(!document.state.dirty && document.state.undoCount === 1, "Original content incorrectly marked dirty");
  document.undo(3);
  assert(document.state.dirty, "Undo to changed content not marked dirty");
  document.reset(4);
  assert(!document.state.dirty && document.state.redoCount === 0 && document.state.revision === 5, "Reset state incorrect");
  document.reset(5);
  assert(document.state.revision === 6, "Explicit reset did not invalidate snapshots");
});
await test("deterministic mixed document operations match a full-snapshot history oracle", () => {
  const {bytes} = appearanceFixture(), document = new PetDocument("pet", bytes);
  let current = bytes.slice(), undo = [], redo = [], revision = 0, seed = 13579;
  for (let index = 0; index < 400; index++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const operation = seed % 7;
    if (operation < 3) {
      const next = pictureChange(current, (seed >>> 16) & 255);
      const result = document.commit(revision, next, `Edit ${index}`);
      if (next[next.length - 1] !== current[current.length - 1]) {
        undo.push([current, next]); redo = []; current = next; revision++;
        assert(result.changed, "Oracle edit treated as no-op");
      } else assert(!result.changed, "Oracle no-op committed");
    } else if (operation === 3 && undo.length) {
      const step = undo.pop(); redo.push(step); current = step[0];
      document.undo(revision++);
    } else if (operation === 4 && redo.length) {
      const step = redo.pop(); undo.push(step); current = step[1];
      document.redo(revision++);
    } else if (operation === 5) {
      document.clearHistory(revision++); undo = []; redo = [];
    } else if (operation === 6) {
      document.reset(revision++); current = bytes; undo = []; redo = [];
    }
    assertBytes(document.snapshot().bytes, current, `Oracle mismatch at operation ${index}`);
    assert(document.state.revision === revision && document.state.undoCount === undo.length &&
      document.state.redoCount === redo.length && document.state.historyBytes === (undo.length + redo.length) * 2,
      `History metadata mismatch at operation ${index}`);
  }
});

if (!runningInNode) {
  const failed = results.filter(line => line.startsWith("FAIL")).length;
  document.getElementById("results").textContent = [...results, "", `${results.length - failed} passed; ${failed} failed`].join("\n");
  document.body.dataset.testStatus = failed ? "failed" : "passed";
}
