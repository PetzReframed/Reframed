// Binary BHD animation directories and BDT frame groups across Oddballz (version 11), Babyz (version 14),
// and Petz (legacy version 14 and Petz 5 version 15).
//
// Each BHD begins with four little-endian 16-bit words (frameTableOffset, fixedFrameHeaderSize = 14, version,
// ballCount), total frame count and six signed 16-bit bounds, base ball sizes, groupCount and cumulative 16-bit
// groupEnds, followed at frameTableOffset by one 32-bit byte offset per frame into its group's BDT resource.
// Each BDT begins with its 32-bit byte length, 16-bit version, and a NUL-terminated signature starting at byte 6,
// followed contiguously by the group's frames: 14-byte frame header (six signed 16-bit bounds and 16-bit flags),
// per-ball records (6 bytes of x, y, z in version 11, or 10 bytes adding three signed rotation bytes and a trailing
// byte in versions 14 and 15), and a signed 16-bit size-change count with (ball, delta) signed 16-bit pairs.

export const BALLZ_HEADER_LAYOUTS = Object.freeze([
  Object.freeze({
    version: 11,
    frameTableOffset: 0xef6,
    fixedFrameHeaderSize: 14,
    frameCountOffset: 8,
    frameCountWidth: 2,
    boundsOffset: 10,
    sizesOffset: 28,
    maxBalls: 350,
    groupCountOffset: 1428,
    groupEndsOffset: 1430,
    maxGroups: 1200,
    ballStride: 6,
  }),
  Object.freeze({
    version: 14,
    frameTableOffset: 0xd70,
    fixedFrameHeaderSize: 14,
    frameCountOffset: 12,
    frameCountWidth: 4,
    boundsOffset: 20,
    sizesOffset: 38,
    maxBalls: 200,
    groupCountOffset: 0x1b6,
    groupEndsOffset: 0x1b8,
    maxGroups: 500,
    ballStride: 10,
  }),
  Object.freeze({
    version: 14,
    frameTableOffset: 0xc66,
    fixedFrameHeaderSize: 14,
    frameCountOffset: 12,
    frameCountWidth: 4,
    boundsOffset: 20,
    sizesOffset: 38,
    maxBalls: 67,
    groupCountOffset: 0xac,
    groupEndsOffset: 0xae,
    maxGroups: 500,
    ballStride: 10,
  }),
  Object.freeze({
    version: 15,
    frameTableOffset: 0xc66,
    fixedFrameHeaderSize: 14,
    frameCountOffset: 12,
    frameCountWidth: 4,
    boundsOffset: 20,
    sizesOffset: 38,
    maxBalls: 67,
    groupCountOffset: 0xac,
    groupEndsOffset: 0xae,
    maxGroups: 500,
    ballStride: 10,
  }),
]);

function requireUint8Array(bytes, label) {
  if (!(bytes instanceof Uint8Array)) {
    throw new TypeError(`${label} requires Uint8Array bytes.`);
  }
  return new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
}

function findHeaderLayout(version, frameTableOffset, fixedFrameHeaderSize) {
  for (const layout of BALLZ_HEADER_LAYOUTS) {
    if (layout.version === version &&
        layout.frameTableOffset === frameTableOffset &&
        layout.fixedFrameHeaderSize === fixedFrameHeaderSize) {
      return layout;
    }
  }
  return null;
}

export function readBallzDirectory(bytes) {
  const view = requireUint8Array(bytes, 'Ballz directory');
  if (bytes.length < 8) {
    throw new RangeError('The BHD is shorter than its header.');
  }
  const frameTableOffset = view.getUint16(0, true);
  const fixedFrameHeaderSize = view.getUint16(2, true);
  const version = view.getUint16(4, true);
  const ballCount = view.getUint16(6, true);
  const layout = findHeaderLayout(version, frameTableOffset, fixedFrameHeaderSize);
  if (!layout) {
    throw new RangeError(
      `Unsupported BHD layout: version ${version}, frame table at ${frameTableOffset}, frame header ${fixedFrameHeaderSize}.`
    );
  }
  if (bytes.length < frameTableOffset) {
    throw new RangeError('The BHD is shorter than its header.');
  }
  if (ballCount < 1 || ballCount > layout.maxBalls) {
    throw new RangeError(`BHD ball count ${ballCount} is outside 1..${layout.maxBalls}.`);
  }
  const groupCount = view.getUint16(layout.groupCountOffset, true);
  if (groupCount < 1 || groupCount > layout.maxGroups) {
    throw new RangeError(`BHD group count ${groupCount} is outside 1..${layout.maxGroups}.`);
  }

  const groupEnds = new Uint16Array(groupCount);
  let previous = 0;
  for (let i = 0; i < groupCount; i++) {
    const end = view.getUint16(layout.groupEndsOffset + i * 2, true);
    if (end < previous) {
      throw new RangeError('The BHD animation group ends are not in order.');
    }
    groupEnds[i] = end;
    previous = end;
  }
  if (version === 14 && groupEnds[0] < 1) {
    throw new RangeError('Version 14 BHD group 0 must contain at least one frame.');
  }
  const declaredFrames = layout.frameCountWidth === 2
    ? view.getUint16(layout.frameCountOffset, true)
    : view.getUint32(layout.frameCountOffset, true);
  if ((version === 11 || declaredFrames !== 0) && declaredFrames !== previous) {
    throw new RangeError('The BHD animation groups do not cover its frames.');
  }
  const frameCount = previous;
  if (frameTableOffset + frameCount * 4 > bytes.length) {
    throw new RangeError('The BHD frame table is truncated.');
  }

  const bounds = new Int16Array(6);
  for (let i = 0; i < 6; i++) {
    bounds[i] = view.getInt16(layout.boundsOffset + i * 2, true);
  }
  const sizes = new Int16Array(ballCount);
  for (let i = 0; i < ballCount; i++) {
    sizes[i] = view.getInt16(layout.sizesOffset + i * 2, true);
  }
  const frameOffsets = new Uint32Array(frameCount);
  for (let i = 0; i < frameCount; i++) {
    frameOffsets[i] = view.getUint32(frameTableOffset + i * 4, true);
  }
  const groups = new Array(groupCount);
  let first = 0;
  for (let i = 0; i < groupCount; i++) {
    const end = groupEnds[i];
    groups[i] = { first, count: end - first, offsets: frameOffsets.slice(first, end) };
    first = end;
  }

  return {
    version,
    ballCount,
    frameCount,
    groupCount,
    frameTableOffset,
    fixedFrameHeaderSize,
    bounds,
    sizes,
    groupEnds,
    frameOffsets,
    groups,
  };
}

export function readBallzAnimationFrames(bytes, directory, groupIndex) {
  const view = requireUint8Array(bytes, 'Ballz animation frames');
  if (!directory || typeof directory !== 'object' || !Array.isArray(directory.groups)) {
    throw new TypeError('Ballz animation frames require a decoded directory.');
  }
  const { version, ballCount } = directory;
  const stride = version === 11 ? 6 : version === 14 || version === 15 ? 10 : 0;
  const matchedLayout = Number.isInteger(directory.frameTableOffset)
    ? findHeaderLayout(version, directory.frameTableOffset, directory.fixedFrameHeaderSize ?? 14)
    : null;
  const maxBalls = matchedLayout
    ? matchedLayout.maxBalls
    : version === 11 ? 350 : version === 14 ? 200 : 256;
  if (!stride) {
    throw new RangeError(`Unsupported Ballz directory version: ${version}.`);
  }
  if (!Number.isInteger(ballCount) || ballCount < 1 || ballCount > maxBalls) {
    throw new RangeError(`Ballz directory ball count ${ballCount} is outside 1..${maxBalls}.`);
  }
  if (!Number.isInteger(groupIndex) || groupIndex < 0 || groupIndex >= directory.groups.length) {
    throw new RangeError(`The BHD has no animation ${groupIndex}.`);
  }
  const range = directory.groups[groupIndex];
  if (!range || !Number.isInteger(range.first) || range.first < 0 || !range.offsets ||
      (range.count !== undefined && range.count !== range.offsets.length)) {
    throw new TypeError('Ballz directory group entry is malformed.');
  }
  if (bytes.length < 7 || view.getUint32(0, true) !== bytes.length || view.getUint16(4, true) !== version) {
    throw new RangeError(`Not a whole version ${version} BDT.`);
  }
  const nulIndex = bytes.indexOf(0, 6);
  if (nulIndex < 0) {
    throw new RangeError('The BDT signature text is not closed.');
  }
  let signature = '';
  for (let i = 6; i < nulIndex; i++) {
    signature += String.fromCharCode(bytes[i]);
  }

  const offsets = range.offsets;
  const frames = new Array(offsets.length);
  let at = nulIndex + 1;
  for (let n = 0; n < offsets.length; n++) {
    if (offsets[n] !== at) {
      throw new RangeError('The BDT frames do not follow one another.');
    }
    const valuesOffset = at + 14;
    const trailerOffset = valuesOffset + ballCount * stride;
    if (trailerOffset + 2 > bytes.length) {
      throw new RangeError('A BDT frame runs past the end.');
    }
    const changeCount = view.getInt16(trailerOffset, true);
    const end = trailerOffset + 2 + changeCount * 4;
    if (changeCount < 0 || changeCount > ballCount || end > bytes.length) {
      throw new RangeError('A BDT frame has an invalid size-change count.');
    }

    const bounds = new Int16Array(6);
    for (let i = 0; i < 6; i++) {
      bounds[i] = view.getInt16(at + i * 2, true);
    }
    const flags = view.getUint16(at + 12, true);
    const positions = new Int16Array(3 * ballCount);
    let rotations = null;
    let trailingBytes = null;
    let rawWords = null;

    if (stride === 6) {
      for (let i = 0; i < positions.length; i++) {
        positions[i] = view.getInt16(valuesOffset + i * 2, true);
      }
    } else {
      rotations = new Int8Array(3 * ballCount);
      trailingBytes = new Uint8Array(ballCount);
      rawWords = new Uint16Array(2 * ballCount);
      for (let i = 0; i < ballCount; i++) {
        const base = valuesOffset + i * 10;
        positions[3 * i] = view.getInt16(base, true);
        positions[3 * i + 1] = view.getInt16(base + 2, true);
        positions[3 * i + 2] = view.getInt16(base + 4, true);
        rotations[3 * i] = view.getInt8(base + 6);
        rotations[3 * i + 1] = view.getInt8(base + 7);
        rotations[3 * i + 2] = view.getInt8(base + 8);
        trailingBytes[i] = view.getUint8(base + 9);
        rawWords[2 * i] = view.getUint16(base + 6, true);
        rawWords[2 * i + 1] = view.getUint16(base + 8, true);
      }
    }

    const sizeChanges = new Array(changeCount);
    for (let row = 0; row < changeCount; row++) {
      const ball = view.getInt16(trailerOffset + 2 + row * 4, true);
      const delta = view.getInt16(trailerOffset + 4 + row * 4, true);
      if (ball < 0 || ball >= ballCount) {
        throw new RangeError('A BDT size change names no ball.');
      }
      sizeChanges[row] = [ball, delta];
    }

    frames[n] = {
      offset: at,
      bounds,
      flags,
      positions,
      rotations,
      trailingBytes,
      rawWords,
      sizeChanges,
    };
    at = end;
  }
  if (at !== bytes.length) {
    throw new RangeError('The BDT has bytes after its last frame.');
  }

  return {
    version,
    group: groupIndex,
    firstFrame: range.first,
    signature,
    frames,
  };
}
