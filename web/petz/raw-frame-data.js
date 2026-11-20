// Fixed BDT layout shared by server/petz/assets.py animation_frames and orientation.
// Native cache validation owns declared size, version and signature checks.
const GROUP_HEADER_SIZE = 84;
const FRAME_HEADER_SIZE = 14;
const POINT_STRIDE = 10;

function byteView(bytes) {
  if (!(bytes instanceof Uint8Array)) {
    throw new TypeError("Raw frame data requires Uint8Array bytes.");
  }
  return new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
}

export function readRawFrameGroupHeader(bytes) {
  const view = byteView(bytes);
  if (view.byteLength < GROUP_HEADER_SIZE) {
    throw new RangeError("Raw frame group header requires 84 bytes.");
  }
  let signature = "";
  for (let i = 6; i < GROUP_HEADER_SIZE && bytes[i] !== 0; i++) {
    signature += String.fromCharCode(bytes[i]);
  }
  return {
    field0: view.getInt32(0, true),
    field4: view.getInt16(4, true),
    field6: signature,
  };
}

// Decode only the selected fixed BallFrame. Variable size-change trailers
// are outside this record; each point's fourth byte is retained uninterpreted.
export function decodeRawBallFrame(bytes, offset, ballCount) {
  const view = byteView(bytes);
  if (!Number.isInteger(offset) || offset < 0 || offset > 0x7fffffff) {
    throw new RangeError("Raw frame offset requires a nonnegative signed 32-bit integer.");
  }
  if (!Number.isInteger(ballCount) || ballCount < 1 || ballCount > 256) {
    throw new RangeError("Raw frame ball count requires an integer from 1 to 256.");
  }
  if (offset + FRAME_HEADER_SIZE + ballCount * POINT_STRIDE > view.byteLength) {
    throw new RangeError("Raw frame fixed record is truncated.");
  }
  const frame = {
    field0: view.getInt16(offset, true),
    field2: view.getInt16(offset + 2, true),
    field4: view.getInt16(offset + 4, true),
    field6: view.getInt16(offset + 6, true),
    field8: view.getInt16(offset + 8, true),
    fielda: view.getInt16(offset + 10, true),
    fieldc: view.getUint16(offset + 12, true),
    points: [],
    rotations: [],
    trailingBytes: [],
  };
  for (let i = 0; i < ballCount; i++) {
    const start = offset + FRAME_HEADER_SIZE + i * POINT_STRIDE;
    frame.points.push([
      view.getInt16(start, true),
      view.getInt16(start + 2, true),
      view.getInt16(start + 4, true),
    ]);
    frame.rotations.push([
      view.getInt8(start + 6),
      view.getInt8(start + 7),
      view.getInt8(start + 8),
    ]);
    frame.trailingBytes.push(view.getUint8(start + 9));
  }
  return frame;
}
