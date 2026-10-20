import { createNativeLnzInputStream } from "./native-lnz-texture-row.js";

// Selected [Whiskers] body471b31..471c97. Unlike the absent-section
// outline fixup471c97..471ce7, this loop has NO equal-pair/16-row sentinel.
// The seventeenth triple would overwrite field100d4: that cross-field
// corruption is an explicit boundary, not silent truncation.
// field100d4 has512 twelve-byte records: signed count, then packed BYTE
// whisker indices. Native has no eight-index bound; writes into subsequent
// records are retained while they remain within this backing.
const fail = name => { throw new Error(`Native LnZ whiskers require ${name}.`); };
const signed = value => {
  if (!Number.isInteger(value) || value < -2147483648 || value > 2147483647) fail("signed DWORD");
  return value;
};
function slot(values, index, name) {
  if (!(values instanceof Int32Array) || !Number.isInteger(index) || index < 0 || index >= values.length) {
    fail(`allocated ${name}[${index}]`);
  }
  return values;
}
const read = (values, index, name) => slot(values, index, name)[index];
const write = (values, index, value, name) => { slot(values, index, name)[index] = value; };

export function createNativeLnzWhiskers(world, { nextLine }) {
  function load(lnz, section) {
    if (!lnz || typeof lnz !== "object" || Array.isArray(lnz) || ArrayBuffer.isView(lnz)) fail("live LnZ record");
    // REP STOSD clears both backing regions before even asking for a row.
    for (let i = 0; i < 48; i++) write(lnz.field10014, i, 0, "whiskers");
    for (let i = 0; i < 1536; i++) write(lnz.field100d4, i, 0, "whisker adjacency");
    if (typeof nextLine !== "function") fail("nextLine");
    let index = 0;
    for (let line = nextLine(section); line !== null; line = nextLine(section)) {
      if (typeof world?.getNativeLnzParserLocale !== "function") fail("getNativeLnzParserLocale");
      if (world.getNativeLnzParserLocale.call(world) !== "C") fail("synchronous explicit C locale");
      const stream = createNativeLnzInputStream(line);
      try {
        if (index >= 16) fail("at most16 rows; native seventeenth triple overwrites adjacency");
        const offset = index * 3;
        // These are direct destination extractions, not uninitialized stack
        // temporaries: failed ipfx retains the cells cleared above.
        stream.integer(lnz.field10014, offset);
        stream.skipComma();
        stream.integer(lnz.field10014, offset + 1);
        const second = read(lnz.field10014, offset + 1, "whiskers"), base = signed(lnz.field8);
        let outline;
        if (second < base) {
          if (second < 0 || second >= 512) fail("in-bounds base whisker ball");
          outline = read(lnz.fieldd7d4, second, "base outlines");
        } else {
          const added = (second - base) | 0;
          outline = read(lnz.field15110, added * 14 + 4, "added definitions");
        }
        write(lnz.field10014, offset + 2, outline, "whiskers");
        const first = read(lnz.field10014, offset, "whiskers");
        if (first < 0 || first >= 512) fail("in-bounds first whisker ball");
        const record = first * 3, count = read(lnz.field100d4, record, "whisker adjacency");
        const byte = first * 12 + count + 4;
        if (byte < 0 || byte >= 512 * 12) fail("in-bounds packed whisker adjacency byte");
        const word = Math.floor(byte / 4), shift = (byte % 4) * 8;
        const previous = read(lnz.field100d4, word, "whisker adjacency");
        write(lnz.field100d4, word, (previous & ~(255 << shift)) | ((index & 255) << shift), "whisker adjacency");
        // Read again: the preceding byte store can alias a count DWORD.
        write(lnz.field100d4, record, (read(lnz.field100d4, record, "whisker adjacency") + 1) | 0, "whisker adjacency");
        index++;
      } finally {
        stream.destroy();
      }
    }
  }
  return { load };
}
