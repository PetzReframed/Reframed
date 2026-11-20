import { randomSample } from "./goal-selection.js";
import {
  createNativeReferenceLink, destroyNativeReferenceArray, clearNativeReferenceTarget,
} from "./native-reference-link.js";

// PetzInternals::Init 4d0800..4d0a06, embedded at pet+3e04.
// SocialAwareness::Init 576c10..576cd0, embedded at pet+3f38.
// These initialize existing constructed storage; they are not a PetSprite,
// AlpoSprite or PetzInfo constructor. Untouched words/padding remain untouched.
// References use one live record (fieldc is the target); vector headers at
// field48e0/field48ec use field0=allocation, field4=count, field8=capacity.
export function createNativePetInitialization(actor, world) {
  const fail = name => { throw new Error(`Native pet initialization requires ${name}.`); };
  const record = (value, name) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) fail(name);
    return value;
  };
  const state = () => record(actor?.execution, "actor.execution");
  const key = offset => `field${offset.toString(16)}`;
  const links = createNativeReferenceLink(world);
  const write = (offset, value) => { state()[key(offset)] = value; };
  const flag = (offset, value) => { state()[`flag${offset.toString(16)}`] = value; };
  function clearReference(offset, direct) {
    const reference = record(state()[key(offset)], "constructed reference");
    if (!direct) {
      clearNativeReferenceTarget(reference);
      return;
    }
    const target = reference.fieldc;
    if (target === null) return;
    record(target, "reference target or null");
    links.detach(reference);
    reference.fieldc = null;
  }
  function initSocialAwareness() {
    write(0x3f40, 100);
    write(0x3f44, 100);
    write(0x3f38, 300);
    write(0x3f3c, 150);
    write(0x3f48, 0);
    for (let offset = 0x3f4c; offset < 0x48ac; offset += 4) write(offset, 0);
    write(0x48ac, 0);
    for (const offset of [0x48b0, 0x48c0, 0x48d0]) clearReference(offset, true);
    return state();
  }
  function clearVector(offset) {
    const vector = record(state()[key(offset)], "constructed reference vector");
    const count = vector.field4;
    const storage = vector.field0;
    destroyNativeReferenceArray(storage, 0, count, world);
    vector.field4 = 0;
  }
  function initInternals() {
    write(0x3e04, 130);
    write(0x3e08, 70);
    flag(0x3e0c, 0);
    write(0x3e10, 0);
    const previous = state().flag3e14;
    if (!Number.isInteger(previous) || previous < 0 || previous > 255) fail("byte flag3e14");
    flag(0x3e14, Number(previous === 1));
    write(0x3e16, -1);
    for (const [offset, value] of [
      [0x14, -1], [0x18, 0], [0x1c, 0], [0x20, 0], [0x24, -1], [0x28, -1], [0x2c, 0],
    ]) write(0x3e04 + offset, value);
    flag(0x3e34, 0);
    flag(0x3e35, 0);
    for (const [offset, value] of [
      [0x34, 0], [0x38, 0], [0x3c, 100], [0x40, -1], [0x44, -1],
    ]) write(0x3e04 + offset, value);
    for (let offset = 0x48; offset < 0x70; offset += 4) write(0x3e04 + offset, 0);
    for (let offset = 0x70; offset <= 0x90; offset += 4) write(0x3e04 + offset, 0);
    write(0x3e98, 60);
    write(0x3e9c, 0);
    flag(0x3ea0, 0);
    flag(0x3ea1, 0);
    write(0x3ed0, 0);
    flag(0x3ed4, 0);
    if (typeof world?.nextRandom !== "function") fail("nextRandom");
    flag(0x3ed5, Number(((randomSample(() => world.nextRandom()) >> 2) % 100) < 5));
    for (const offset of [0x3ed8, 0x3ee8, 0x3ef8, 0x3f08, 0x3f18, 0x3f28]) {
      clearReference(offset, false);
    }
    initSocialAwareness();
    clearVector(0x48e0);
    clearVector(0x48ec);
    write(0x48f8, 0x44454620);
    write(0x48fc, 0x44454620);
    write(0x4900, -1);
    write(0x4902, -1);
    write(0x4904, 0);
    write(0x4908, 0);
    return state();
  }
  return { initInternals, initSocialAwareness };
}
