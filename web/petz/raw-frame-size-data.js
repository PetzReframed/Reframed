// The native cache owns group-header validation. Only read this frame's trailer.
export function decodeRawFrameSizeChanges(bytes, offset, end, ballCount) {
  if (!(bytes instanceof Uint8Array)) {
    throw new TypeError("Raw frame size data requires Uint8Array bytes.");
  }
  if (!Number.isInteger(ballCount) || ballCount < 1 || ballCount > 256) {
    throw new RangeError("Raw frame size ball count requires an integer from 1 to 256.");
  }
  if (!Number.isInteger(offset) || offset < 0 || offset > bytes.byteLength) {
    throw new RangeError("Raw frame size offset requires an integer within the byte view.");
  }
  if (!Number.isInteger(end) || end < offset || end > bytes.byteLength) {
    throw new RangeError("Raw frame size end requires an integer from offset to the byte view length.");
  }
  const start = offset + 14 + ballCount * 10;
  if (start + 2 > end) {
    throw new RangeError("Raw frame size trailer is truncated.");
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const count = view.getInt16(start, true);
  if (count < 0 || count > ballCount) {
    throw new RangeError("Raw frame size record count must be from 0 to the ball count.");
  }
  if (start + 2 + count * 4 !== end) {
    throw new RangeError("Raw frame size records do not exactly end at the frame boundary.");
  }
  const changes = [];
  for (let row = 0; row < count; row++) {
    const position = start + 2 + row * 4;
    const ball = view.getInt16(position, true);
    const delta = view.getInt16(position + 2, true);
    if (ball < 0 || ball >= ballCount) {
      throw new RangeError("Raw frame size target ball must be a base skeleton ball.");
    }
    changes.push({ ball, delta });
  }
  return changes;
}
