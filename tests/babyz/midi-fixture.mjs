import {MAX_RECORD_BYTES} from "../../web/babyz/record-score.mjs";

// A single note with optional text to reach the MIDI file size limit.
export function song(key = 60, padded = false) {
  const count = padded ? MAX_RECORD_BYTES - 40 : 0;
  const size = 12 + (padded ? 6 + count : 0);
  const bytes = new Uint8Array(22 + size);
  bytes.set([77, 84, 104, 100, 0, 0, 0, 6, 0, 0, 0, 1, 0, 96, 77, 84, 114, 107]);
  new DataView(bytes.buffer).setUint32(18, size);
  if (padded) bytes.set([0, 0xff, 1, 128 | (count >> 14), 128 | ((count >> 7) & 127), count & 127], 22);
  bytes.set([0, 0x90, key, 96, 96, 0x80, key, 0, 0, 0xff, 0x2f, 0], bytes.length - 12);
  return bytes;
}
