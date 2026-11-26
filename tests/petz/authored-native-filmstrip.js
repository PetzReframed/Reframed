const defaultFrames = [{left: -2, top: 5, width: 11, height: 7}];

export function authoredNativeFilmstrip(frameName, {bits = 32, frames = defaultFrames} = {}) {
  const name = new TextEncoder().encode(frameName);
  const sequence = 9 + (name.length ? name.length + 1 : 0);
  const frameTable = sequence + 8;
  const payloadSizeAt = frameTable + frames.length * 24;
  const payloadAt = payloadSizeAt + 4;
  const payloadSize = frames.reduce((size, {stream}) => size + (stream?.length ? stream.length + 4 : 0), 0);
  const bytes = new Uint8Array(payloadAt + payloadSize);
  const view = new DataView(bytes.buffer);
  view.setUint32(0, 1, true);
  bytes[8] = name.length;
  bytes.set(name, 9);
  view.setInt32(sequence, bits, true);
  view.setUint32(sequence + 4, frames.length, true);
  view.setUint32(payloadSizeAt, payloadSize, true);
  let offset = 0;
  for (const [index, frame] of frames.entries()) {
    const {left, top, width, height, encoding = 0, stream} = frame;
    const descriptor = frameTable + index * 24;
    view.setInt16(descriptor, left, true);
    view.setInt16(descriptor + 2, top, true);
    view.setUint16(descriptor + 8, height, true);
    view.setUint16(descriptor + 10, width, true);
    view.setUint32(descriptor + 12, offset, true);
    view.setUint32(descriptor + 20, encoding, true);
    if (stream?.length) {
      view.setUint32(payloadAt + offset, stream.length + 4, true);
      bytes.set(stream, payloadAt + offset + 4);
      offset += stream.length + 4;
    }
  }
  return bytes;
}

export function authoredNativeFilmstripGroups(groups) {
  const sequences = groups.map(([name, frames]) => authoredNativeFilmstrip(name, {frames}).subarray(8));
  // SPR sequence offsets are relative to the end of the directory.
  const directorySize = 4 + sequences.length * 4;
  const bytes = new Uint8Array(directorySize + sequences.reduce((total, sequence) => total + sequence.length, 0));
  const view = new DataView(bytes.buffer);
  view.setUint32(0, sequences.length, true);
  let offset = 0;
  for (const [index, sequence] of sequences.entries()) {
    view.setUint32(4 + index * 4, offset, true);
    bytes.set(sequence, directorySize + offset);
    offset += sequence.length;
  }
  return bytes;
}
