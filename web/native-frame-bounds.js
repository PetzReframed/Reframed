// GetCartesianCoordinates bounds: 456c6c..456e54, plus empty-prefix jump 456ec4.
// Cold publication keeps full i32 bounds; the cached prefix contains wrapped i16s.
export function createNativeFrameBounds(actor, world) {
  const fail = message => { throw new Error(`Native frame bounds requires ${message}.`); };
  const integer = (value, name, low = -0x80000000, high = 0x7fffffff) => {
    if (!Number.isInteger(value) || value < low || value > high) fail(name);
    return value;
  };
  const object = (value, name) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) fail(name);
    return value;
  };
  const item = (values, index, name) => {
    if ((!Array.isArray(values) && !ArrayBuffer.isView(values)) ||
        !Number.isInteger(values.length) || !Number.isInteger(index) || index < 0 || index >= values.length) {
      fail(`${name}[${index}]`);
    }
    return values[index];
  };
  const short = value => (value << 16) >> 16;
  const coordinate = (point, axis) => integer(item(point, axis, "point"), "signed-short coordinate", -32768, 32767);
  if (typeof world?.getRawFrameNode !== "function") fail("getRawFrameNode");
  return {
    apply(nodeKey, state, frame, capturedCount) {
      const node = object(world.getRawFrameNode(actor, nodeKey), "live receiver");
      object(state, "BallState"); object(frame, "BallFrameEx"); integer(capturedCount, "captured count");
      let left = 9999, top = 9999, near = 9999, right = -9999, bottom = -9999, far = -9999;
      if (capturedCount > 0) {
        const activityBase = integer(node.field150, "captured activity base");
        for (let ball = 0; ball < capturedCount; ball++) {
          if (ball >= integer(node.field150, "live base count") &&
              integer(item(node.field9cc, ball - activityBase, "added activity"), "added activity") <= 0) continue;
          const own = object(node.field184, "own parameters");
          if (integer(item(own.field35cc, ball, "omission bytes"), "omission byte", 0, 255) !== 0) continue;
          const header = object(frame.field544, "field544");
          const radius = integer(item(frame.field144, ball, "radii"), "signed-short radius", -32768, 32767);
          const point = item(header.points, ball, "points");
          left = Math.min(left, coordinate(point, 0) - radius);
          right = Math.max(right, coordinate(point, 0) + radius);
          top = Math.min(top, coordinate(point, 1) - radius);
          bottom = Math.max(bottom, coordinate(point, 1) + radius);
          const z = coordinate(point, 2);
          near = Math.min(near, z - radius); far = Math.max(far, z + radius);
        }
      }
      left -= 5; top -= 5; right += 5; bottom += 5;
      frame.field114 = left; frame.field118 = top; frame.field11c = right; frame.field120 = bottom;
      state.field108 = top; state.field10c = right; state.field104 = left; state.field110 = bottom;
      frame.field0 = short(left); frame.field2 = short(top); frame.field4 = short(near);
      frame.field6 = short(right); frame.field8 = short(bottom); frame.fielda = short(far);
      frame.field128 = far; state.field118 = far; frame.field128 = far;
      frame.field124 = near; state.field114 = near; frame.field124 = near;
      const span = (far - near) | 0;
      frame.field12c = span; state.field11c = span; frame.field12c = span;
      return frame;
    },
  };
}
