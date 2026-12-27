import {nativeRuntimeMemoryFor, nativeByteDataView} from '../shared/native-runtime-memory.js';
import {nativeWeatherParticleKind} from './native-weather-particles.js';

// Fast weather is always active during gameplay. The weather
// controller's 320 rain and snow particles (Rain/Snow 4f02b0) spend almost all
// of a scene visit idle (+3c74 and +3c75 clear), yet every per-sprite pass of
// every update still runs them: the Host input (4a7070), history (4a7500) and
// update (4f02b0 over AlpoSprite::RunUpdate 4a7670) phases, the nested Host
// sort of scene order (4c1ce0), the ordinal snapshot (4cda10) and, in every
// publish that has a pending region (48e350), Draw (48f780/4ac7e0) and
// AfterDraw (47e770: region retirement 48d000, AdvanceToNextBallState 47e700).
//
// An idle particle whose state no longer changes is parked: it stays a member
// of its Area (the Area vector, the maker's vector, the actor registry, its
// IDs and resources are untouched, so every scene query, candidate count and
// random candidate pick still sees it), but those passes skip it. Parking needs
// the state where each skipped pass changes nothing: no holder, input or
// physics, no child Host, a full history ring of its current rectangle, equal
// current and previous rectangles, empty regions, ball states equal but for the
// counter, and a rectangle that is empty or off the screen (nothing drawn). The
// one change the skipped passes still make is AdvanceToNextBallState's
// counter (+3088/+31bc, one step per publish with a pending region); waking
// adds the steps missed. Scene order uses the parked particle's fixed sort row
// and still stores its index (+3b74) and ordinal (+3b94) when they change. The
// maker wakes a particle before spawning it, and switching the option off wakes
// every parked particle, so from then on the original path runs unchanged.
// What remains different: the skipped phases' temporary allocations (one in
// the input phase, one in the nested sort) are not made, so later pointer
// tokens are numbered differently. No random draw is skipped: idle particles
// make none.
const IDLE_UPDATES = 10;
const BALL_STATE = 0x3084, NEXT_BALL_STATE = 0x31b8, BALL_STATE_DWORDS = 77;
// A shortened scene walk may only omit the built-in, read-only particle
// checks. Inspect the methods without invoking a replacement getter.
const particleChecks = new WeakMap();
export function hasNativeParticleChecks(world) {
  if (!('nativeWeatherDormancy' in world)) return true;
  let descriptor;
  for (let o = world; o !== null; o = Object.getPrototypeOf(o)) {
    descriptor = Object.getOwnPropertyDescriptor(o, 'nativeWeatherDormancy');
    if (descriptor !== undefined) break;
  }
  const active = descriptor?.value;
  const original = particleChecks.get(active);
  return !!original && Object.getOwnPropertyDescriptor(active, 'particle')?.value === original.particle &&
    Object.getOwnPropertyDescriptor(active, 'unavailableByte')?.value === original.unavailableByte &&
    Object.getOwnPropertyDescriptor(active, 'particleData')?.value === original.particleData &&
    Object.getOwnPropertyDescriptor(active, 'parkedData')?.value === original.parkedData &&
    Object.getOwnPropertyDescriptor(active, 'parked')?.value === original.parked;
}

export function createNativeWeatherDormancy(world, {enabled = true} = {}) {
  let on = enabled === true, draws = 0, version = 0, fallingCount = 0;
  // falling: a falling particle's bytes view, kept from its first falling
  // update. A particle's storage is freed only by its maker's destructor
  // (4f0d60/4f12e0 through 4f04f0/4f07c0, native-weather-destruction.js),
  // which forgets it first, so no view outlives its storage.
  const parked = new Map(), idle = new WeakMap(), falling = new WeakMap();
  const view = actor => parked.get(actor)?.data ?? falling.get(actor);
  const screen = () => {
    const shell = world.getShlGlobals?.();
    if (!shell) return null;
    const heap = nativeRuntimeMemoryFor(shell);
    if (heap) {
      const b = heap.bytes(shell);
      if (b.length >= 0x2bc) {
        const d = nativeByteDataView(b);
        return {left: d.getInt32(0x2ac, true), top: d.getInt32(0x2b0, true), right: d.getInt32(0x2b4, true), bottom: d.getInt32(0x2b8, true)};
      }
    }
    const r = shell.field2ac;
    if (r && typeof r === 'object') return {left: r.field0 ?? r.left, top: r.field4 ?? r.top, right: r.field8 ?? r.right, bottom: r.fieldc ?? r.bottom};
    if (Number.isInteger(r)) return {left: r, top: shell.field2b0, right: shell.field2b4, bottom: shell.field2b8};
    return null;
  };
  // The fixed point of the skipped passes, read from the particle's bytes.
  function settled(actor) {
    const memory = nativeRuntimeMemoryFor(actor);
    if (!memory || !nativeWeatherParticleKind(actor.execution?.field0)) return 'not a particle';
    const bytes = memory.bytes(actor);
    if (bytes.length < 0x3c84) return 'not a particle';
    const d = nativeByteDataView(bytes), I = o => d.getInt32(o, true), B = o => bytes[o];
    if (B(0x3c74) || B(0x3c75)) return 'falling'; // idle
    if (I(0x3c38) || I(0x3c48) || I(0x3c58)) return 'held'; // no holder, held or carried reference
    if (B(0x3667) || B(0x3669) || B(0x3666) !== 1 || B(0x3690) !== 1 || B(0x3b9c)) return 'input, physics or history'; // no input, no physics; history flags
    if (B(0x1c8) || B(0x3b78) || B(0x3b90) || I(0x3b88)) return 'unavailable, dirty or ordered'; // available, clean, no relative order
    if (B(0x3438)) return 'child Host'; // its own Host has no children to update or sort
    const adjective = I(0x3ac4); if (adjective !== 4 && adjective !== 5) return 'adjective'; // physics collision collection passes it by
    const mode = I(0x3c10); if (mode === 0 || mode === 3) return 'ground offset'; // scene order's ground offset stays out
    if (B(0x136) || B(0x137) || I(0x138) || B(0x13c)) return 'drawn'; // drawn only with a pending region
    const left = I(0x140), top = I(0x144), right = I(0x148), bottom = I(0x14c);
    if (left !== I(0x150) || top !== I(0x154) || right !== I(0x158) || bottom !== I(0x15c)) return 'moved';
    // Region retirement (48d000) at its fixed point: empty regions, copies equal.
    if (I(0x164) || I(0x170) || I(0x198) || I(0x1a4)) return 'regions';
    for (let o = 0x17c; o <= 0x188; o += 4) if (I(o)) return 'regions';
    for (let o = 0; o < 0x1c; o += 4) if (I(0x178 + o) !== I(0x1ac + o)) return 'regions';
    // History (4a7500): eight entries, each the current rectangle.
    if (I(0x3ba4) !== 8) return 'history';
    const history = actor.execution.field3ba0, ring = history ? memory.bytes(history) : null;
    if (!ring || ring.length < 128) return 'history';
    const h = nativeByteDataView(ring);
    for (let e = 0; e < 128; e += 16) if (h.getInt32(e, true) !== left || h.getInt32(e + 4, true) !== top || h.getInt32(e + 8, true) !== right || h.getInt32(e + 12, true) !== bottom) return 'history';
    // AdvanceToNextBallState (47e700) at its fixed point: equal but the counter.
    if (B(0x2d48) !== 1 || B(0x2d49) !== 1 || I(NEXT_BALL_STATE + 4) !== ((I(BALL_STATE + 4) + 1) | 0)) return 'ball state';
    // DWORD 57 is each state's own reference list: both empty, nothing to copy.
    for (let i = 0; i < BALL_STATE_DWORDS; i++) if (i !== 1 && i !== 57 && I(BALL_STATE + i * 4) !== I(NEXT_BALL_STATE + i * 4)) return 'ball state';
    for (const list of [memory.readPointer(actor, BALL_STATE + 0xe4), memory.readPointer(actor, NEXT_BALL_STATE + 0xe4)]) if (list?.field4 !== 0) return 'ball state';
    // Nothing to draw: an empty rectangle, one off the screen, or an idle widescreen particle (+74 skips !+3c75).
    if (left < right && top < bottom && !world.wideRoomActive?.()) {
      const r = screen(); if (!r) return 'visible';
      if (left < r.right && top < r.bottom && right > r.left && bottom > r.top) return 'visible';
    }
    return {data: d, draws, row: {actor, left, top, right, bottom, dirty: 0, depth: (bottom + I(0x3b6c)) | 0}};
  }
  function wake(actor) {
    const entry = parked.get(actor); if (entry === undefined) return;
    parked.delete(actor); idle.delete(actor);
    if (on && !falling.has(actor)) { falling.set(actor, entry.data); fallingCount++; }
    version++;
    const missed = (draws - entry.draws) | 0, d = entry.data;
    if (missed !== 0) {
      d.setInt32(BALL_STATE + 4, (d.getInt32(BALL_STATE + 4, true) + missed) | 0, true);
      d.setInt32(NEXT_BALL_STATE + 4, (d.getInt32(NEXT_BALL_STATE + 4, true) + missed) | 0, true);
    }
  }
  const dormancy = {
    get enabled() { return on; },
    get version() { return version; },
    setEnabled(value) {
      on = value === true;
      version++;
      if (!on) for (const actor of [...parked.keys()]) wake(actor);
    },
    parked: actor => parked.has(actor),
    get count() { return parked.size; },
    get hasParticles() { return parked.size > 0 || fallingCount > 0; },
    // An idle particle after its update phase (4f02b0 with +3c75 clear).
    observe(actor) {
      if (!on || parked.has(actor)) return;
      const n = (idle.get(actor) ?? 0) + 1; idle.set(actor, n);
      if (n < IDLE_UPDATES) return;
      const entry = settled(actor);
      if (typeof entry !== 'string') {
        if (falling.delete(actor)) fallingCount--;
        parked.set(actor, entry);
        version++;
      }
    },
    active(actor) {
      idle.delete(actor);
      if (!falling.has(actor)) {
        falling.set(actor, nativeByteDataView(nativeRuntimeMemoryFor(actor).bytes(actor)));
        fallingCount++;
        version++;
      }
    },
    // A weather particle (parked or falling) whose own Host has no children:
    // scene order's nested sort of that Host (4c1ce0 on an empty Host) changes
    // nothing but its temporary vector, so it is skipped while the setting is on.
    hostless(actor) { if (!on) return false; const d = view(actor); return d !== undefined && d.byteLength > 0x3438 && d.getUint8(0x3438) === 0; },
    wake,
    // The particle is destroyed (its maker or Area exits): nothing to restore.
    forget(actor) {
      const wasParked = parked.delete(actor), wasFalling = falling.delete(actor);
      if (wasFalling) fallingCount--;
      idle.delete(actor);
      if (wasParked || wasFalling) version++;
    },
    // Why an idle particle is not parked (for tests): the failed condition, or null.
    why: actor => { const entry = settled(actor); return typeof entry === 'string' ? entry : null; },
    row: actor => parked.get(actor)?.row,
    // Scene order's index +3b74 and the ordinal snapshot's +3b94, stored when they change.
    unavailable: actor => parked.get(actor).data.getUint8(0x1c8) !== 0,
    // A weather particle parked or falling (for hooks outside the weather
    // modules): its pet, kind, character and basket answers are 0 (its table's
    // class) and its +68 is its byte +1c8, read here without its record.
    particle: actor => on && (parked.has(actor) || falling.has(actor)),
    particleData: actor => on ? (parked.get(actor)?.data ?? falling.get(actor)) : undefined,
    parkedData: actor => on ? parked.get(actor)?.data : undefined,
    unavailableByte: actor => view(actor).getUint8(0x1c8) !== 0,
    // Physics collision collection (4a9ac0) passes a weather particle by: it
    // reads its ordinal, speed and adjective 0 (4 or 5) and links and unlinks
    // a Case reference that never selects it.
    collisionless(actor) { if (!on) return false; const d = view(actor); if (d === undefined || d.byteLength < 0x3c84) return false; const a = d.getInt32(0x3ac4, true); return a === 4 || a === 5; },
    place(actor, index) { const d = parked.get(actor).data; if (d.getInt32(0x3b74, true) !== index) d.setInt32(0x3b74, index, true); },
    ordinal(actor, index) { const d = parked.get(actor).data; if (d.getInt32(0x3b94, true) !== index) d.setInt32(0x3b94, index, true); },
    // A publish whose pending region drew (and AfterDrew) every listed actor.
    afterDraw() { if (parked.size !== 0) draws = (draws + 1) | 0; },
  };
  particleChecks.set(dormancy, {particle: dormancy.particle, unavailableByte: dormancy.unavailableByte, particleData: dormancy.particleData, parkedData: dormancy.parkedData, parked: dormancy.parked});
  return dormancy;
}
