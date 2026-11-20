// Structural packed BHD directory, matching server/petz/assets.py animation_directory.
// This is not the native loader: file sizes are unsigned 16-bit values, not
// native signed 32-bit size outputs, and offsets are not runtime pointers.
export function decodeRawFrameDirectory(bytes) {
  if (!(bytes instanceof Uint8Array)) {
    throw new TypeError("Raw frame directory requires Uint8Array bytes.");
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  function requireBytes(offset, length, field) {
    if (offset + length > view.byteLength) {
      throw new RangeError(`Raw frame directory ${field} is truncated at byte ${offset} (need ${length} bytes).`);
    }
  }

  requireBytes(0, 38, "prefix");
  const frameTableOffset = view.getUint16(0, true);
  const fixedFrameHeaderSize = view.getUint16(2, true);
  const version = view.getUint16(4, true);
  const ballCount = view.getUint16(6, true);
  // This word equals the total frame count in the original CAT/DOG resources.
  // Its general meaning/width is not established; group ends determine reads.
  const prefixWord12 = view.getUint16(12, true);
  if (version !== 15) {
    throw new RangeError(`Unsupported BHD version: ${version}; expected 15.`);
  }
  if (ballCount < 1 || ballCount > 256) {
    throw new RangeError("Raw frame directory ball count must be from 1 to 256.");
  }

  requireBytes(38, ballCount * 2, "sizes");
  const sizes = Array.from({ length: ballCount }, (_, i) => view.getUint16(38 + i * 2, true));
  const groupCountOffset = 38 + ballCount * 2;
  requireBytes(groupCountOffset, 2, "group count");
  const groupCount = view.getUint16(groupCountOffset, true);
  if (groupCount < 1 || groupCount > 4096) {
    throw new RangeError("Raw frame directory group count must be from 1 to 4096.");
  }
  const groupEndsOffset = groupCountOffset + 2;
  requireBytes(groupEndsOffset, groupCount * 2, "group ends");
  const groupEnds = Array.from({ length: groupCount }, (_, i) =>
    view.getUint16(groupEndsOffset + i * 2, true));
  if (frameTableOffset < groupEndsOffset + groupCount * 2) {
    throw new RangeError("BHD frame table overlaps its header.");
  }
  let previous = 0;
  for (const end of groupEnds) {
    if (end < previous) {
      throw new RangeError("BHD frame indices are not monotonic.");
    }
    previous = end;
  }
  const frameCount = previous;
  requireBytes(frameTableOffset, frameCount * 4, "frame table");
  const frameOffsets = Array.from({ length: frameCount }, (_, i) =>
    view.getUint32(frameTableOffset + i * 4, true));
  previous = 0;
  const groups = groupEnds.map(end => {
    const offsets = frameOffsets.slice(previous, end);
    previous = end;
    return offsets;
  });
  // Unknown prefix fields, the gap before the table, and trailing bytes are
  // deliberately uninterpreted. BDT bounds belong to the frame-data consumer.
  return {
    version, ballCount, sizes, frameOffsets, groupEnds, groups,
    frameTableOffset, frameCount, fixedFrameHeaderSize, prefixWord12,
  };
}
