import { inspectPetHeader, readPetHeader, PET_HEADER_BYTES, inspectPetState, readPetState, PET_STATE_BYTES,
  inspectPetAppearance, readPetAppearance, PET_INSPECTION_MAX_BYTES } from "/pet-save.js";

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
  bytes.set(new TextEncoder().encode("Mittens"), 2);
  bytes.set(new TextEncoder().encode("Tabby"), 0x102);
  bytes.set(new TextEncoder().encode("\\Resource\\Catz\\Tabby.cat"), 0x202);
  view.setInt16(0, -1, true);
  view.setUint32(0x318, 0x0acb0003, true);
  view.setUint16(0x31e, 0x1234, true);
  bytes.set(Array.from({ length: 16 }, (_, i) => i), 0x320);
  return seal(bytes);
}
async function test(name, work) {
  try { await work(); results.push(`PASS ${name}`); }
  catch (cause) { results.push(`FAIL ${name}: ${cause.message}`); }
}

await test("native header length, signed ID, names, species, checksums and undecoded extension", () => {
  const header = inspectPetHeader(fixture());
  assert(header.headerBytes === 816 && header.name === "Mittens" && header.breedName === "Tabby" &&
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
  assert(inspectPetHeader(bytes).name === "Mittens", "View byte offset ignored");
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
  assert(inspectPetHeader(bytes.subarray(0, 816)).name === "Mittens", "Header acquired payload dependency");
});
await test("state mode requires both a valid header and the exact native prefix marker", () => {
  for (let i = 816; i < 833; i++) {
    const bytes = stateFixture();
    bytes[i] ^= 1;
    rejects(() => inspectPetState(bytes), "native marker");
    assert(inspectPetHeader(bytes).name === "Mittens", "Header mode inspected marker");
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

const failed = results.filter(line => line.startsWith("FAIL")).length;
document.getElementById("results").textContent = [...results, "", `${results.length - failed} passed; ${failed} failed`].join("\n");
document.body.dataset.testStatus = failed ? "failed" : "passed";
