export function patchLnzRegions(bytes, patches, definitions, label) {
  if (!Array.isArray(patches) || patches.length > 4096) {
    throw new Error(`${label} LNZ edits require an array of at most 4096 patches.`);
  }
  const ordered = Array.from(patches, patch => {
    if (!patch || !Number.isSafeInteger(patch.offset) ||
        !(patch.before instanceof Uint8Array) || !(patch.after instanceof Uint8Array) ||
        !patch.before.length || patch.before.length !== patch.after.length) {
      throw new Error(`Each ${label.toLowerCase()} LNZ patch requires an integer offset and equal nonempty before/after byte arrays.`);
    }
    const { offset, before, after } = patch;
    if (!definitions.some(definition => offset >= definition.offset &&
        offset + before.length <= definition.offset + definition.byteLength)) {
      throw new Error(`${label} LNZ patches must stay inside one decoded text region, excluding its terminator.`);
    }
    if (after.includes(0)) throw new Error(`${label} LNZ patches cannot introduce NUL bytes.`);
    if (!before.every((value, index) => bytes[offset + index] === value)) {
      throw new Error(`Stale ${label.toLowerCase()} LNZ patch at byte ${offset}: expected bytes do not match the source.`);
    }
    return { offset, after: new Uint8Array(after) };
  }).sort((left, right) => left.offset - right.offset);
  for (let index = 1; index < ordered.length; index++) {
    const previous = ordered[index - 1];
    if (ordered[index].offset < previous.offset + previous.after.length) {
      throw new Error(`Overlapping ${label.toLowerCase()} LNZ patches are not supported.`);
    }
  }
  const result = new Uint8Array(bytes);
  for (const patch of ordered) result.set(patch.after, patch.offset);
  return result;
}
