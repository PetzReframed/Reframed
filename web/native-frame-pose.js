import { NATIVE_HEAD_FLAGS } from "./native-base-ball-sizes.js";
import { rotateNativeAddedOffset, rotateHeadPoint, nativeActorTilt } from "./texture-orientation.js";
import { nativeLnzAddedDefinition, nativeLnzProjectionDefinition } from "./native-lnz-added-storage.js";

// GetCartesianCoordinates [4566d4,456a8f): after species modifications, before sizing.
// Petz 5.exe SHA256 908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab.
// 955-byte range SHA256 eded2874e13078ed84e10c3b683aa71d84282bf399160d7c021e2c3c050ddbc6.
// Reused rotation primitives are bound by DoHeadRotation [456170,456291) and
// CalcAfterTilt [4562a0,456420); both complete helper bodies have native test pins.
// field544 is a live pointer; points/rotations/trailingBytes represent 10-byte records.
// Added activity/offsets are inline storage; inactive entries retain rotation/tail bytes.
// Raw blending, species leg extensions, pose-cache ownership and bounds are not included.
export function createNativeFramePose(actor, world) {
  const fail = message => { throw new Error(`Native frame pose requires ${message}.`); };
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
        !Number.isInteger(index) || index < 0 || index >= values.length) fail(`${name}[${index}]`);
    return values[index];
  };
  const point = (header, ball) => item(object(header, "field544").points, ball, "points");
  const rotation = (header, ball) => item(object(header, "field544").rotations, ball, "rotations");
  const coordinate = (row, axis) => integer(item(row, axis, "point"), "signed-short coordinate", -32768, 32767);
  const byte = value => integer(value, "signed rotation byte", -128, 127);
  const short = value => (value << 16) >> 16;
  const store = (row, axis, value) => { item(row, axis, "point"); row[axis] = short(value); };
  const params = node => object(node.field184, "own field184");
  const offset = (node, added, axis) =>
    integer(item(item(node.field7b38, added, "field7b38"), axis, "offset"), "signed offset");
  const headRotation = (state, coordinates, pivot) => {
    let result = coordinates.map((value, axis) => (value - coordinate(pivot, axis)) | 0);
    const roll = integer(state.field5c, "head roll", -128, 128);
    const pitch = integer(state.field58, "head pitch", -128, 128);
    const yaw = integer(state.field54, "head yaw", -128, 128);
    result = rotateHeadPoint(result, [yaw, pitch, roll]);
    return result.map((value, axis) => (value + coordinate(pivot, axis)) | 0);
  };
  if (typeof world?.getRawFrameNode !== "function") fail("getRawFrameNode");
  return {
    apply(nodeKey, state, frame, rawFrame, capturedCount) {
      const node = object(world.getRawFrameNode(actor, nodeKey), "live receiver");
      integer(capturedCount, "captured count");
      for (let added = 0; added < integer(node.field10c0, "added count"); added++) {
        const ball = (integer(node.field150, "base count") + added) | 0;
        const header = object(frame.field544, "field544"), destination = point(header, ball);
        if (integer(item(node.field9cc, added, "activity"), "activity") <= 0) {
          store(destination, 2, 0x5000); store(destination, 1, 0x5000); store(destination, 0, 0x5000);
          continue;
        }
        const parent = integer(nativeLnzAddedDefinition(params(node).field15110, added).field0, "parent");
        const source = point(header, parent);
        const x = coordinate(source, 0), y = coordinate(source, 1);
        store(destination, 0, x); store(destination, 1, y);
        const sourceRotation = rotation(header, parent), destinationRotation = rotation(header, ball);
        const z = coordinate(source, 2), r0 = byte(item(sourceRotation, 0, "rotation")), r1 = byte(item(sourceRotation, 1, "rotation"));
        store(destination, 2, z);
        item(destinationRotation, 0, "rotation"); item(destinationRotation, 1, "rotation");
        destinationRotation[0] = r0; destinationRotation[1] = r1;
        const r2 = byte(item(sourceRotation, 2, "rotation"));
        const tail = integer(item(header.trailingBytes, parent, "trailing bytes"), "trailing byte", 0, 255);
        item(destinationRotation, 2, "rotation"); item(header.trailingBytes, ball, "trailing bytes");
        destinationRotation[2] = r2; header.trailingBytes[ball] = tail;
        const ox = offset(node, added, 0);
        if (ox !== 0 || offset(node, added, 1) !== 0 || offset(node, added, 2) !== 0) {
          const oy = offset(node, added, 1), oz = offset(node, added, 2);
          const angles = rotation(frame.field544, parent);
          const roll = byte(item(angles, 0, "rotation")), pitch = byte(item(angles, 2, "rotation")), yaw = byte(item(angles, 1, "rotation"));
          const transformed = rotateNativeAddedOffset([ox, oy, oz], [roll, yaw, pitch]);
          for (let axis = 0; axis < 3; axis++) store(destination, axis, coordinate(destination, axis) + transformed[axis]);
        }
      }
      let own = params(node);
      if (integer(own.field1b268, "projection flag byte", 0, 255) !== 0) {
        for (let index = 0; index < integer(own.field1b26c, "projection count"); index++) {
          const rule = nativeLnzProjectionDefinition(own.field1b270, index);
          const target = integer(rule.field4, "projection target"), base = integer(node.field150, "base count");
          if (target >= base || integer(rule.field0, "projection anchor") >= base) {
            const percent = integer(rule.field8, "projection percent"), anchor = integer(rule.field0, "projection anchor");
            let header = frame.field544;
            const targetX = coordinate(point(header, target), 0), anchorX = coordinate(point(header, anchor), 0);
            store(point(header, target), 0, anchorX + Math.trunc(Math.imul(targetX - anchorX, percent) / 100));
            header = frame.field544;
            const anchorY = coordinate(point(header, anchor), 1), targetY = coordinate(point(header, target), 1);
            store(point(frame.field544, target), 1, anchorY + Math.trunc(Math.imul(targetY - anchorY, percent) / 100));
            header = frame.field544;
            const anchorZ = coordinate(point(header, anchor), 2), targetZ = coordinate(point(header, target), 2);
            store(point(header, target), 2, anchorZ + Math.trunc(Math.imul(targetZ - anchorZ, percent) / 100));
          }
          own = params(node);
        }
      }
      for (let ball = 0; ball < capturedCount; ball++) {
        const area = integer(item(params(node).field74, ball, "body areas"), "body area");
        if (!item(NATIVE_HEAD_FLAGS, area, "head flags")) continue;
        const base = integer(node.field150, "base count");
        if (ball >= base && integer(item(node.field9cc, ball - base, "activity"), "activity") <= 0) continue;
        const source = point(frame.field544, ball), coordinates = [0, 1, 2].map(axis => coordinate(source, axis));
        own = params(node);
        const header = frame.field544, pivot = point(header, integer(own.field87c, "neck pivot"));
        const transformed = headRotation(state, coordinates, pivot);
        const destination = point(frame.field544, ball);
        for (let axis = 0; axis < 3; axis++) store(destination, axis, transformed[axis]);
      }
      if (integer(state.field50, "forced tilt byte", 0, 255) === 0) {
        const yaw = integer(state.field40, "actor yaw"), base = integer(node.field9a18, "tilt base");
        let tilt = 0;
        if (base !== 0) {
          const reference = integer(params(node).field878, "tilt reference");
          let angles = null;
          if (reference >= 0) {
            const row = rotation(rawFrame, reference);
            const roll = byte(item(row, 0, "rotation")), pitch = byte(item(row, 2, "rotation")), heading = byte(item(row, 1, "rotation"));
            angles = [roll, heading, pitch];
          }
          tilt = nativeActorTilt(base, yaw, angles);
        }
        state.field4c = tilt;
      }
      return frame;
    },
  };
}
