// One owned local group for point-only live anatomy preparation, not a native resource cache.
export function createNativeLiveFrameHost(species, source, parameters = null, label = "anatomy") {
  const short = value => Number.isInteger(value) && value >= -32768 && value <= 32767;
  if ((species !== "cat" && species !== "dog") ||
      !Array.isArray(source) || source.length < 1 || source.length > 32767 ||
      !Array.from(source).every(frame => Array.isArray(frame) && frame.length === 67 &&
        Array.from(frame).every(point => Array.isArray(point) && point.length === 3 &&
          Array.from(point).every(short)))) {
    throw new Error(`Live native ${label} require cat/dog and complete 67-ball short-coordinate frames.`);
  }
  const frames = source.map(points => ({ points: points.map(point => [...point]) }));
  const actor = {}, root = {}, group = {}, key = {};
  const node = { field164: root, field150: 67,
    ...(parameters === null ? {} : { fieldc: { field184: parameters } }) };
  const header = { fieldae: [frames.length], field496: [group], fieldc66: frames.map((_, index) => index) };
  let locked = false;
  const require = condition => {
    if (!condition) throw new Error("Live native anatomy received an invalid local frame access.");
  };
  const world = {
    getRawFrameNode(receiver, nodeKey) {
      require(receiver === actor && nodeKey === key); return node;
    },
    getRawModificationHeader(receiver, handle) {
      require(receiver === actor && handle === root); return header;
    },
    lockRawFrameMemory(receiver, handle, write, resize) {
      require(receiver === actor && handle === group && !write && !resize && !locked);
      locked = true; return frames;
    },
    getRawFramePointer(receiver, handle, offset) {
      require(receiver === actor && handle === frames && locked && Number.isInteger(offset) &&
        offset >= 0 && offset < frames.length);
      return frames[offset];
    },
    unlockRawFrameMemory(receiver, handle) {
      require(receiver === actor && handle === group && locked); locked = false;
    },
  };
  return {
    actor, key, world,
    result() { require(!locked); return frames.map(frame => frame.points); },
  };
}
