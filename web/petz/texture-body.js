import { drawModel, modelDrawSequence, projectModel, validateWhiskers, validateNativeDepthOrder,
  createNativeDepthOrderState, setNativeDepthOrderGroup, stepNativeDepthOrderState,
  validateNativeDepthOrderState, validateAddedActivityFrames, ballActiveAtFrame, ballVisibleAtFrame } from "../shared/renderer.js";
import { rawOrientationTrace, rotateRawPoint, rotateRawOffset, rotateNativeAddedOffset, rotateHeadPoint,
  transformNativeActorPoint, validateNativeCoordinateTransforms, validateNativeActorRotations, nativeActorTilt } from "../shared/texture-orientation.js";
import { optionalTexturePlacement, sampleTexture, validateTextureSource } from "../shared/texture-placement.js";
import { eyelidPose, irisGazeOffset, irisPosition, rasterEye, rasterNativeEye, applyScriptLookCommand, retargetScriptLookAfterGlue,
  nativeBallScreenPoint, refreshTrackedLookTargets } from "./eyelids.js";
import { randomSample } from "./goal-selection.js";
import { normalizedDirection } from "./paintball-direction.js";
import { setNativeFudgerTargets, setNativeFudgerAlignmentTargets, initializeNativeFudgerAlignment,
  normalizePetzAngle, stepNativeFudger, setNativeFudgerSwing } from "./motion.js";
import { createTransitionModel } from "./transitions.js";
import { NativeFuzzLookup, nativeBallSize, nativeBallMaterial, nativeViewportContains, rasterNativeBall, rgbColor } from "../shared/ball-surface.js";
import { NativeLineFuzzLookup, nativeLineViewport, rasterNativeLine, rasterNativeWhisker } from "../shared/line-surface.js";
import { paintballTextureRequests, preparePaintballRendering, rasterNativePaintball } from "./paintball-surface.js";
import { createNativeShadeState, stepNativeShadeState, nativeShadeMaterials, nativeSignedRound } from "./color-state.js";
import { prepareNativeLiveEarFrames } from "./native-live-pose.js";
import { prepareNativeLiveAnatomyFrames } from "./native-live-anatomy.js";
import { prepareNativeLiveHeadFrames } from "./native-live-head.js";
import { prepareNativeLiveFeetFrames } from "./native-live-feet.js";
import { prepareNativeLiveFrameSizing } from "./native-live-sizing.js";
import { prepareNativeLiveAddedPose } from "./native-live-added-pose.js";
import { prepareNativeLiveMoveFrames, prepareNativeLiveBaseProjectFrames,
  prepareNativeLiveAddedProjectFrames } from "./native-live-move-project.js";
import { prepareNativeLiveCoordinateTransform } from "./native-live-coordinate-transform.js";
import { prepareNativeLiveHeadRotationModel } from "./native-live-head-rotation.js";
import { createHorseHairState, stepHorseHairState } from "./native-horse-hair-physics.js";

export const BODY_SCALE = .75;

const signed32 = value => Number.isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff;
const signedRect = rect => rect && ["left", "top", "right", "bottom"].every(key => signed32(rect[key]));

function nativeRectMidpoint(rect) {
  return { x: Math.trunc(((rect.left + rect.right) | 0) / 2) | 0,
    y: Math.trunc(((rect.top + rect.bottom) | 0) / 2) | 0 };
}

const shortBounds = bounds => ({ left: (bounds.left << 16) >> 16, top: (bounds.top << 16) >> 16,
  right: (bounds.right << 16) >> 16, bottom: (bounds.bottom << 16) >> 16 });

function validateNativeBallState(state) {
  if (!(state instanceof Uint8Array) || state.length !== 0x134) {
    throw new Error("Native BallState snapshots must contain exactly 0x134 bytes.");
  }
}

function nativeBallStateKey(state) {
  validateNativeBallState(state);
  return new Uint8Array(state.subarray(0, 0xe4));
}

function nativeBallStateReferences(references) {
  const handle = value => Number.isInteger(value) && value >= 0 && value <= 0xffffffff;
  if (!references || !Array.isArray(references.records) ||
      !Array.from(references.records).every(handle) || !handle(references.resource)) {
    throw new Error("Native BallState references require explicit unsigned resource handles, including zero for null.");
  }
  return { records: [...references.records], resource: references.resource };
}

export function copyNativeBallStateSnapshot(destination, source) {
  validateNativeBallState(destination?.ballState);
  validateNativeBallState(source?.ballState);
  nativeBallStateReferences(destination.references);
  const references = nativeBallStateReferences(source.references), ballState = new Uint8Array(source.ballState);
  ballState.set(destination.ballState.subarray(0xe4, 0xe8), 0xe4);
  return { ballState, references };
}

const nativeLookFields = [
  ["headRotation", 0, 0x54], ["headRotation", 1, 0x58], ["headRotation", 2, 0x5c],
  ["eyelids", "leftSlant", 0x60], ["eyelids", "rightSlant", 0x64],
  ["eyelids", "rightClosure", 0x70], ["eyelids", "leftClosure", 0x74],
  ["gaze", "x", 0x80], ["gaze", "y", 0x84], ["gaze", "mode", 0x88],
];

export function readNativeLookState(state) {
  validateNativeBallState(state);
  const view = new DataView(state.buffer, state.byteOffset, state.byteLength);
  const look = { headRotation: [], eyelids: {}, gaze: {} };
  for (const [group, field, offset] of nativeLookFields) look[group][field] = view.getInt32(offset, true);
  return look;
}

export function readNativeWhiskerCounter(state) {
  validateNativeBallState(state);
  return new DataView(state.buffer, state.byteOffset, state.byteLength).getInt32(4, true);
}

export function readNativeTransformState(state) {
  validateNativeBallState(state);
  const view = new DataView(state.buffer, state.byteOffset, state.byteLength);
  const rotation = offset => ({ yaw: view.getInt32(offset, true), pitch: view.getInt32(offset + 8, true),
    roll: view.getInt32(offset + 4, true), tilt: view.getInt32(offset + 12, true) });
  return {
    pointScale: view.getInt32(0x14, true), ballScale: view.getInt32(0x3c, true),
    headRotation: readNativeLookState(state).headRotation,
    actorRotation: rotation(0x40), forceTilt: state[0x50] !== 0,
    coordinateTransform: { scaleOffsets: [8, 12, 16].map(offset => view.getInt32(offset, true)),
      auxiliaryRotation: rotation(0xa4) },
  };
}

export function readNativeEyeSizeOffsets(model, state) {
  validateNativeBallState(state);
  if (!Number.isInteger(model?.baseBallCount) || model.baseBallCount < 1 || model.baseBallCount > 512 ||
      !["right", "left"].every(side => signed32(model.eyes?.[side]?.ball) && model.eyes[side].ball < model.baseBallCount)) {
    throw new Error("Native eye sizes require explicit base-eye indices or negative sentinels.");
  }
  const view = new DataView(state.buffer, state.byteOffset, state.byteLength);
  return [["right", 0x6c], ["left", 0x68]].map(([side, offset]) =>
    ({ ball: model.eyes[side].ball, delta: view.getInt16(offset, true) }));
}

export function withNativeLookState(state, look) {
  validateNativeBallState(state);
  if (!Array.isArray(look?.headRotation) || look.headRotation.length !== 3 ||
      !nativeLookFields.every(([group, field]) => signed32(look?.[group]?.[field]))) {
    throw new Error("Native look outputs require three head angles and all eyelid/gaze fields as signed 32-bit integers.");
  }
  const result = new Uint8Array(state), view = new DataView(result.buffer);
  for (const [group, field, offset] of nativeLookFields) view.setInt32(offset, look[group][field], true);
  return result;
}

export function nativeFrameSelection(model, state) {
  validateNativeBallState(state);
  const ids = model?.resourceFrameIds;
  if (!Array.isArray(model?.frames) || model.frames.length < 1 || model.frames.length > 256 ||
      !Array.isArray(ids) || ids.length !== model.frames.length ||
      !Array.from(ids).every(id => signed32(id) && id >= 0) || new Set(ids).size !== ids.length) {
    throw new Error("Native frame selection requires one unique imported resource ID per frame (1 through 256).");
  }
  const resolve = id => {
    const index = ids.indexOf(id);
    if (index < 0) throw new Error(`Native frame ${id} is not in the imported resource inventory; native availability is unknown.`);
    return index;
  };
  const view = new DataView(state.buffer, state.byteOffset, state.byteLength);
  const primaryId = view.getInt32(0, true), primary = resolve(primaryId);
  const secondaryFrames = [], skipped = [];
  for (let slot = 0; slot < 5; slot++) {
    const referenceId = view.getInt32(0xb4 + slot * 4, true), targetId = view.getInt32(0xc8 + slot * 4, true);
    if (referenceId < 0 || targetId < 0 || referenceId === targetId) {
      skipped.push({ slot, reason: referenceId < 0 || targetId < 0 ? "negative" : "equal" });
      continue;
    }
    secondaryFrames.push({ slot, reference: resolve(referenceId), target: resolve(targetId),
      unrotated: state[0xdc + slot] !== 0 });
  }
  return { primaryId, primary, secondaryFrames, skipped };
}

function validateNativeScriptSelector(selector) {
  if (!selector || !signed32(selector.cursor) || selector.cursor < 0 ||
      !Array.isArray(selector.values) || selector.values.length !== 150 ||
      !Array.from(selector.values).every(signed32)) {
    throw new Error("Native script selection requires an explicit 150-value signed selector with a nonnegative cursor.");
  }
}

export function initializeNativeScriptSelector(cursor, nextRandom) {
  if (!signed32(cursor) || cursor < 0 || typeof nextRandom !== "function") {
    throw new Error("Native selector initialization requires an explicit nonnegative cursor and raw random sample provider.");
  }
  return { cursor, values: Array.from({ length: 150 }, () => randomSample(nextRandom) >> 2) };
}

export function resetNativeScriptSelectorCursor(selector, nextRandom) {
  validateNativeScriptSelector(selector);
  if (typeof nextRandom !== "function") throw new Error("Native selector cursor reset requires a raw random sample provider.");
  return { cursor: (randomSample(nextRandom) >> 2) % 150, values: [...selector.values] };
}

function sampleNativeScriptSelector(selector) {
  validateNativeScriptSelector(selector);
  const cursor = selector.cursor >= 150 ? 0 : selector.cursor;
  return { sample: selector.values[cursor], selector: { cursor: cursor + 1, values: [...selector.values] } };
}

function validateNativeScriptWords(words, cursor) {
  if (!Array.isArray(words) || words.length < 1 || words.length > 4096 ||
      !Array.from(words).every(signed32) || !Number.isInteger(cursor) || cursor < 0 || cursor >= words.length) {
    throw new Error("Native script input requires 1..4096 signed words and an in-range word cursor.");
  }
}

function nativeScriptOperandEnd(words, cursor) {
  if (cursor >= words.length) throw new Error("Native script input is missing an operand.");
  const end = cursor + (words[cursor] === 0x4000002f ? 3 : 1);
  if (end > words.length) throw new Error("Native rand2 operand requires two following literal signed bounds.");
  return end;
}

export function readNativeScriptOperand(words, cursor, selector = null) {
  validateNativeScriptWords(words, cursor);
  const end = nativeScriptOperandEnd(words, cursor);
  if (end === cursor + 1) return { value: words[cursor], cursor: end, sample: null, selector: null };
  const low = words[cursor + 1], high = words[cursor + 2];
  const span = Math.max(1, (high - low + 1) | 0);
  const selected = sampleNativeScriptSelector(selector);
  return { value: (low + selected.sample % span) | 0, cursor: end, ...selected };
}

export function readNativeStackOperand(words, cursor, nextRandom = null) {
  validateNativeScriptWords(words, cursor);
  const end = nativeScriptOperandEnd(words, cursor);
  if (end === cursor + 1) return { value: words[cursor], cursor: end, sample: null };
  if (typeof nextRandom !== "function") throw new Error("Native stack rand2 requires an explicit raw random sample provider.");
  const low = words[cursor + 1], high = words[cursor + 2], span = (high - low + 1) | 0;
  const sample = randomSample(nextRandom) >> 2;
  const base = span < 0 ? high : low, divisor = span < 0 ? span : Math.max(1, span);
  return { value: (base + sample % divisor) | 0, cursor: end, sample };
}

export function applyNativeFudgerTarget(channels, words, cursor, nextRandom = null) {
  validateNativeScriptWords(words, cursor);
  if (words[cursor++] !== 0x4000003a) {
    throw new Error("Native Fudger target dispatch requires setFudgerTarget2; no other control effects were skipped.");
  }
  const selector = readNativeStackOperand(words, cursor, nextRandom);
  const target = readNativeStackOperand(words, selector.cursor, nextRandom);
  return { ...setNativeFudgerTargets(channels, selector.value, target.value),
    cursor: target.cursor, selector: selector.value, target: target.value };
}

function readNativeSecondaryFrame(words, cursor, nextRandom) {
  const token = readNativeStackOperand(words, cursor, nextRandom);
  if (token.sample !== null && (token.value < 0 || token.value >= 0x40000000)) {
    throw new Error("Native random secondary frames must resolve to nonnegative plain-frame IDs; control dispatch is unsupported.");
  }
  return token;
}

export function prepareNativeFrameSequence(words, cursor, selector = null, frameInventory = null) {
  validateNativeScriptWords(words, cursor);
  const opcode = words[cursor];
  if (![0x40000033, 0x40000034, 0x40000035].includes(opcode)) {
    throw new Error("Native frame sequence preparation requires sequence2, sequenceToEnd1 or sequenceToStart1.");
  }
  const first = readNativeScriptOperand(words, cursor + 1, selector);
  if (opcode !== 0x40000033) {
    const ids = frameInventory?.resourceFrameIds, flags = frameInventory?.frameFlags;
    if (!Array.isArray(ids) || ids.length < 1 || ids.length > 4096 ||
        !Array.from(ids).every(id => signed32(id) && id >= 0 && id < 0x40000000) ||
        new Set(ids).size !== ids.length || !Array.isArray(flags) || flags.length !== ids.length ||
        !Array.from(flags).every(flag => Number.isInteger(flag) && flag >= 0 && flag <= 0xffff)) {
      throw new Error("Boundary sequences require 1..4096 unique resourceFrameIds with matching unsigned-16 frameFlags.");
    }
    const inventory = new Map(ids.map((id, index) => [id, flags[index]]));
    const direction = opcode === 0x40000034 ? 1 : -1, mask = direction === 1 ? 2 : 1, frames = [];
    for (let id = first.value; frames.length < 4096; id += direction) {
      if (id < 0 || id >= 0x40000000) throw new Error("Boundary sequence left the supported nonnegative frame domain.");
      const flag = inventory.get(id);
      if (flag === undefined) throw new Error(`Boundary frame ${id} is not in the imported inventory; native availability is unknown.`);
      frames.push(id);
      if (flag & mask) return { words: frames, cursor: first.cursor, selector: first.selector, samples: [first.sample] };
    }
    throw new Error("Native boundary sequence exceeds the 4096-frame limit without a terminal flag.");
  }
  const last = readNativeScriptOperand(words, first.cursor, first.selector ?? selector);
  if ([first.value, last.value].some(value => value < 0 || value >= 0x40000000)) {
    throw new Error("Native frame sequence preparation supports only nonnegative plain-frame endpoints.");
  }
  const length = Math.abs(last.value - first.value) + 1;
  if (length > 4096) throw new Error("Native frame sequence preparation exceeds the 4096-frame limit.");
  const direction = last.value >= first.value ? 1 : -1;
  return { words: Array.from({ length }, (_, index) => first.value + index * direction),
    cursor: last.cursor, selector: last.selector ?? first.selector, samples: [first.sample, last.sample] };
}

export function selectNativeSecondaryVariant(selector, count) {
  if (!Number.isInteger(count) || count < 1 || count > 256) {
    throw new Error("Native secondary selection requires 1..256 variants.");
  }
  const selected = sampleNativeScriptSelector(selector);
  // Native signed remainder <= 0 performs no script-record traversal.
  const variant = Math.max(0, selected.sample % count) || 0;
  return { variant, ...selected };
}

function validateNativeFrameProgram(words) {
  validateNativeScriptWords(words, 0);
  let cursor = 0;
  while (cursor < words.length) {
    const word = words[cursor++];
    if (word >= 0 && word < 0x40000000) continue;
    if (word === 0x4000002f) {
      const end = nativeScriptOperandEnd(words, cursor - 1);
      if (words[cursor] >= 0x40000000 || words[cursor + 1] >= 0x40000000) {
        throw new Error("Runtime random bounds must be literal signed words below the command threshold.");
      }
      cursor = end;
      continue;
    }
    if (![0x40000033, 0x40000034, 0x40000035].includes(word)) {
      throw new Error("Native frame programs support only literal frames, runtime rand2 and sequence commands.");
    }
    for (let endpoint = 0; endpoint < (word === 0x40000033 ? 2 : 1); endpoint++) {
      const end = nativeScriptOperandEnd(words, cursor);
      if (end === cursor + 1 && (words[cursor] < 0 || words[cursor] >= 0x40000000)) {
        throw new Error("Native sequences require nonnegative plain-frame literals or rand2 endpoints.");
      }
      cursor = end;
    }
  }
}

export function prepareNativeFrameProgram(words, selector = null, frameInventory = null) {
  validateNativeFrameProgram(words);
  const queue = [], samples = [];
  let cursor = 0, nextSelector = null;
  while (cursor < words.length) {
    if ([0x40000033, 0x40000034, 0x40000035].includes(words[cursor])) {
      let end = nativeScriptOperandEnd(words, cursor + 1);
      if (words[cursor] === 0x40000033) end = nativeScriptOperandEnd(words, end);
      const prepared = prepareNativeFrameSequence(words.slice(cursor, end), 0, nextSelector ?? selector, frameInventory);
      if (queue.length + prepared.words.length > 4096) throw new Error("Native frame program exceeds the cumulative 4096 queue-word limit.");
      queue.push(...prepared.words);
      samples.push(...prepared.samples);
      nextSelector = prepared.selector ?? nextSelector;
      cursor = end;
    } else {
      const end = nativeScriptOperandEnd(words, cursor);
      if (queue.length + end - cursor > 4096) throw new Error("Native frame program exceeds the cumulative 4096 queue-word limit.");
      queue.push(...words.slice(cursor, end));
      cursor = end;
    }
  }
  return { words: queue, cursor, selector: nextSelector, samples };
}

function secondaryRestartAction(restart, actionId) {
  if (!Array.isArray(restart?.actions) || restart.actions.length < 1 || restart.actions.length > 256 ||
      !Array.from(restart.actions).every(action => action && signed32(action.id) && action.id >= 0) ||
      new Set(restart.actions.map(action => action.id)).size !== restart.actions.length) {
    throw new Error("Secondary restart requires a distinct resolved action inventory (1..256 actions).");
  }
  const action = restart.actions.find(action => action.id === actionId);
  if (!action) throw new Error(`Secondary restart action ${actionId} is not in the resolved inventory; no resource fallback was applied.`);
  const sequences = action.sequenceVariants !== undefined;
  if (sequences && action.variants !== undefined) {
    throw new Error("Secondary restart actions must supply either prepared variants or sequenceVariants, not both.");
  }
  const variants = sequences ? action.sequenceVariants : action.variants;
  if (!Array.isArray(variants) || variants.length < 1 || variants.length > 256) {
    throw new Error("Secondary restart actions require 1..256 variants.");
  }
  if (sequences) {
    let total = 0;
    for (const words of variants) {
      validateNativeFrameProgram(words);
      total += words.length;
      if (total > 4096) throw new Error("Secondary sequence inventories exceed the cumulative 4096-word limit.");
    }
  } else if (!Array.from(variants).every(words => Array.isArray(words) && words.length >= 1 && words.length <= 4096 &&
      Array.from(words).every(word => Number.isInteger(word) && word >= 0 && word < 0x40000000))) {
    throw new Error("Secondary restart variants require nonempty, prepared nonnegative frame-only streams; controls and empty scripts are not reconstructed.");
  }
  return { variants, sequences };
}

function prepareNativeSecondaryAction(restart, actionId, selector = null) {
  const action = secondaryRestartAction(restart, actionId);
  const chosen = selectNativeSecondaryVariant(selector ?? restart.selector, action.variants.length);
  const prepared = action.sequences
    ? prepareNativeFrameProgram(action.variants[chosen.variant], chosen.selector, restart.frameInventory) : null;
  return { ...chosen, words: prepared?.words ?? [...action.variants[chosen.variant]],
    selector: prepared?.selector ?? chosen.selector };
}

function validateNativeSecondarySlots(slots) {
  if (!Array.isArray(slots) || slots.length > 5 || !Array.from(slots).every(slot => slot &&
      ["referenceId", "actionId", "repeats", "cursor"].every(field => signed32(slot[field])) &&
      slot.cursor >= 0 && (slot.pendingBaseFrame === undefined || typeof slot.pendingBaseFrame === "boolean") &&
      Number.isInteger(slot.flag) && slot.flag >= 0 && slot.flag <= 255 &&
      Array.isArray(slot.words) && slot.words.length <= 4096 && Array.from(slot.words).every(signed32))) {
    throw new Error("Secondary frame stepping requires up to five explicit slots with signed fields, a byte flag and at most 4096 words.");
  }
}

export function startNativeLayeredAction(slots, words, cursor, restart, nextRandom = null) {
  validateNativeSecondarySlots(slots);
  validateNativeScriptWords(words, cursor);
  if (words[cursor++] !== 0x4000002a) {
    throw new Error("Native layered-action start requires playLayeredAction3; no other control effects were skipped.");
  }
  const operands = [];
  for (let index = 0; index < 3; index++) {
    const token = readNativeStackOperand(words, cursor, nextRandom);
    operands.push(token.value);
    cursor = token.cursor;
  }
  const [actionId, repeats, slotIndex] = operands;
  const nextSlots = slots.map(slot => ({ ...slot, words: [...slot.words] }));
  if (repeats === 0) {
    return { slots: nextSlots, cursor, selector: null,
      events: [{ slot: slotIndex, kind: "zero-repeats", actionId, repeats }] };
  }
  if (slotIndex < 0 || slotIndex >= slots.length) {
    throw new Error("Layered action slot must be in the supplied native slot inventory; no slot was created.");
  }
  const prepared = prepareNativeSecondaryAction(restart, actionId);
  const slot = nextSlots[slotIndex];
  nextSlots[slotIndex] = { ...slot, actionId, repeats, referenceId: Math.max(0, slot.referenceId),
    words: prepared.words, cursor: 0, pendingBaseFrame: true };
  return { slots: nextSlots, cursor, selector: prepared.selector,
    events: [{ slot: slotIndex, kind: "started", actionId, repeats, variant: prepared.variant, sample: prepared.sample }] };
}

export const NATIVE_PRIMARY_LIMITS = Object.freeze({
  words: 4096, blocks: 9, queues: 6, instructions: 20000, predictionUpdates: 4096, predictionDepth: 32,
});

const nativePrimaryCommands = new Map([
  [0x40000000, { command: "startPos", arity: 0 }],
  [0x40000001, { command: "actionDone0", arity: 0 }],
  [0x40000002, { command: "actionStart1", arity: 1 }],
  [0x40000003, { command: "alignScripts0", arity: 0 }],
  [0x40000004, { command: "alignBallToPtSetup3", arity: 3 }],
  [0x40000005, { command: "alignBallToPtGo0", arity: 0 }],
  [0x40000006, { command: "alignBallToPtStop0", arity: 0 }],
  [0x40000007, { command: "alignFudgeBallToPtSetup2", arity: 2 }],
  [0x40000009, { command: "cueCode1", arity: 1 }],
  [0x40000011, { command: "endBlock0", arity: 0 }],
  [0x40000019, { command: "lookAtRandomPt0", arity: 0 }],
  [0x4000001d, { command: "lookAtUser0", arity: 0 }],
  [0x4000001e, { command: "lookFoward0", arity: 0 }],
  [0x40000027, { command: "playAction2", arity: 2 }],
  [0x4000002a, { command: "playLayeredAction3", arity: 3 }],
  [0x4000003a, { command: "setFudgerTarget2", arity: 2 }],
  [0x40000055, { command: "startBlockLoop1", arity: 1 }],
  [0x40000056, { command: "startBlockCallback2", arity: 2 }],
  [0x40000057, { command: "startBlockChance1", arity: 1 }],
  [0x40000059, { command: "startBlockElse0", arity: 0 }],
]);
const nativePrimaryBlockStarts = new Set([0x40000055, 0x40000056, 0x40000057, 0x40000059]);
const nativePrimaryLookChannels = [["headYaw", 3], ["headPitch", 4], ["irisX", 10], ["irisY", 11]];

function nativePrimaryEntries(words, allowSequences) {
  if (Array.isArray(words) && words.length === 0) return [];
  validateNativeScriptWords(words, 0);
  const entries = [], blocks = [];
  let cursor = 0;
  while (cursor < words.length) {
    const start = cursor, opcode = words[cursor++];
    if (opcode >= 0 && opcode < 0x40000000) {
      entries.push({ cursor: start, end: cursor, opcode });
      continue;
    }
    if (opcode === 0x4000002f) {
      cursor = nativeScriptOperandEnd(words, start);
      if (words[start + 1] >= 0x40000000 || words[start + 2] >= 0x40000000) {
        throw new Error("Primary random frames require literal bounds below the command threshold.");
      }
    } else {
      const sequence = [0x40000033, 0x40000034, 0x40000035].includes(opcode);
      const arity = sequence && allowSequences ? (opcode === 0x40000033 ? 2 : 1) :
        nativePrimaryCommands.get(opcode)?.arity;
      if (arity === undefined) {
        throw new Error(`Unsupported native primary opcode ${opcode.toString(16)} at word ${start}; no effects were skipped.`);
      }
      for (let operand = 0; operand < arity; operand++) cursor = nativeScriptOperandEnd(words, cursor);
    }
    const entry = { cursor: start, end: cursor, opcode };
    if (!allowSequences && opcode === 0x40000027 && cursor === words.length) {
      throw new Error("Native playAction2 requires a following lookahead token in the prepared queue.");
    }
    if (nativePrimaryBlockStarts.has(opcode)) {
      blocks.push(entry);
      entry.blockDepth = blocks.length;
      if (blocks.length > NATIVE_PRIMARY_LIMITS.blocks) throw new Error("Native primary block nesting exceeds the safe nine-level limit.");
    } else if (opcode === 0x40000011) {
      if (blocks.length) blocks.pop().blockEnd = start;
      else entry.unmatchedEnd = true;
    }
    entries.push(entry);
  }
  if (blocks.length) throw new Error("Native primary program has an unclosed block.");
  return entries;
}

function nativePrimaryQueueEntries(words, cursor) {
  const entries = nativePrimaryEntries(words, false);
  if (!Number.isInteger(cursor) || cursor < 0 ||
      (cursor !== words.length && !entries.some(entry => entry.cursor === cursor))) {
    throw new Error("Primary cursor must be at an instruction boundary or the exhausted queue end.");
  }
  return entries;
}

function nativePrimaryParentQueues(parents) {
  return Array.from(parents, parent => {
    if (!parent || !signed32(parent.plannedState) || parent.plannedState < 0 || !signed32(parent.currentAction)) {
      throw new Error("Native parent queues require saved planned state and current action.");
    }
    const entries = nativePrimaryQueueEntries(parent.words, parent.cursor);
    return { words: [...parent.words], cursor: parent.cursor, plannedState: parent.plannedState,
      currentAction: parent.currentAction, entries };
  });
}

function nativePrimaryActiveBlocks(entries, cursor) {
  return entries.filter(entry => nativePrimaryBlockStarts.has(entry.opcode) && entry.end <= cursor && cursor <= entry.blockEnd);
}

function nativePrimaryBlockState(blockState, entries, cursor, parents = []) {
  const inherited = parents.flatMap(parent => nativePrimaryActiveBlocks(parent.entries, parent.cursor));
  if (entries.some(entry => inherited.length + (entry.blockDepth ?? 0) > NATIVE_PRIMARY_LIMITS.blocks)) {
    throw new Error("Native primary block nesting across queues exceeds the safe nine-level limit.");
  }
  if (inherited.length && entries.some(entry => entry.unmatchedEnd)) {
    throw new Error("Native primary cross-queue block termination is unsupported; no parent loop was skipped.");
  }
  const openings = entries.filter(entry => nativePrimaryBlockStarts.has(entry.opcode));
  if (blockState === undefined && !inherited.length && !openings.length &&
      !entries.some(entry => entry.opcode === 0x40000011)) return undefined;
  if (!blockState || !Array.isArray(blockState.previousResults) || blockState.previousResults.length !== 10 ||
      !Array.from(blockState.previousResults).every(signed32) || !Array.isArray(blockState.stack) ||
      blockState.stack.length > NATIVE_PRIMARY_LIMITS.blocks) {
    throw new Error("Native primary blocks require ten explicit signed previous results and a bounded active stack.");
  }
  const active = [...inherited, ...nativePrimaryActiveBlocks(entries, cursor)];
  if (active.length !== blockState.stack.length || !Array.from(blockState.stack).every((block, index) =>
    block && signed32(block.remaining) && block.remaining !== 0 && block.wordOffset === active[index].cursor &&
    block.start === active[index].end && block.end === active[index].blockEnd)) {
    throw new Error("Native primary block stack does not match the current queue and cursor.");
  }
  return { previousResults: [...blockState.previousResults], stack: blockState.stack.map(block => ({ ...block })) };
}

export function prepareNativePrimaryProgram(words, selector = null, frameInventory = null) {
  const entries = nativePrimaryEntries(words, true), queue = [], samples = [];
  let nextSelector = null;
  for (const entry of entries) {
    if ([0x40000033, 0x40000034, 0x40000035].includes(entry.opcode)) {
      const prepared = prepareNativeFrameSequence(words, entry.cursor, nextSelector ?? selector, frameInventory);
      if (queue.length + prepared.words.length > NATIVE_PRIMARY_LIMITS.words) throw new Error("Native primary program exceeds the 4096-word limit.");
      queue.push(...prepared.words);
      samples.push(...prepared.samples);
      nextSelector = prepared.selector ?? nextSelector;
    } else {
      if (queue.length + entry.end - entry.cursor > NATIVE_PRIMARY_LIMITS.words) throw new Error("Native primary program exceeds the 4096-word limit.");
      queue.push(...words.slice(entry.cursor, entry.end));
    }
  }
  return { words: queue, cursor: words.length, selector: nextSelector, samples };
}

export function prepareNativeStoredAction(actionId, input) {
  if (!signed32(actionId) || actionId < 0 || !input ||
      !signed32(input.plannedState) || typeof input.transitionSuppressed !== "boolean") {
    throw new Error("Native stored-action preparation requires an action ID and explicit queued state/transition suppression.");
  }
  const model = createTransitionModel(input.summary);
  model.validateState(input.plannedState);
  const metadata = new Map(input.summary.actions.map(action => [action.id, action]));
  if (!Array.isArray(input.actions) || input.actions.length < 1 || input.actions.length > 256 ||
      !Array.from(input.actions).every(action => action && signed32(action.id) && action.id >= 0) ||
      new Set(input.actions.map(action => action.id)).size !== input.actions.length) {
    throw new Error("Native stored actions require a distinct resolved inventory of 1..256 actions.");
  }
  const inventory = new Map();
  let sourceWords = 0;
  for (const action of input.actions) {
    const declared = metadata.get(action.id), variants = action.scriptVariants;
    if (!declared || !Array.isArray(variants) || variants.length < 1 || variants.length > 256 ||
        variants.length !== declared.scriptCount) {
      throw new Error("Native stored-action variants must match their declared resource inventory.");
    }
    const bodies = [];
    for (const words of variants) {
      validateNativeScriptWords(words, 0);
      if (words.length < 2 || words[0] !== 0x40000000 || words.at(-1) !== 0x40000063) {
        throw new Error("Native stored-action variants require explicit startPos/endPos source boundaries.");
      }
      sourceWords += words.length;
      if (sourceWords > NATIVE_PRIMARY_LIMITS.words) throw new Error("Native stored-action source inventory exceeds 4096 words.");
      const body = words.slice(1, -1);
      nativePrimaryEntries(body, true);
      bodies.push(body);
    }
    inventory.set(action.id, { declared, bodies });
  }
  const resolve = id => {
    const action = inventory.get(id);
    if (!action) throw new Error(`Native stored action ${id} is missing from the resolved inventory; no transition or resource was skipped.`);
    return action;
  };
  resolve(actionId);
  const words = [], events = [];
  let selector = input.selector, plannedState = input.plannedState;
  let transitionSuppressed = input.transitionSuppressed, preparations = 0;
  function append(id, isTransition) {
    if (++preparations > NATIVE_PRIMARY_LIMITS.instructions) throw new Error("Native stored-action preparation budget exceeded.");
    const { declared, bodies } = resolve(id);
    const chosen = selectNativeSecondaryVariant(selector, bodies.length);
    selector = chosen.selector;
    const variantResult = (chosen.sample % bodies.length) | 0;
    events.push({ kind: "selected", actionId: id, variant: chosen.variant, variantResult,
      sample: chosen.sample, isTransition });
    if (!transitionSuppressed) {
      const plan = model.plan(plannedState, declared.startState);
      if (plan.actionIds.length) {
        for (const bridge of plan.actionIds) append(bridge, true);
      } else {
        plannedState = plan.state;
      }
    }
    const prepared = prepareNativePrimaryProgram(bodies[chosen.variant], selector, input.frameInventory);
    selector = prepared.selector ?? selector;
    if (words.length + prepared.words.length + 5 > NATIVE_PRIMARY_LIMITS.words) {
      throw new Error("Native stored-action queue exceeds the cumulative 4096-word limit.");
    }
    const wordOffset = words.length;
    words.push(0x40000002, id, 0x40000000, ...prepared.words, 0x40000003, 0x40000001);
    if (declared.endState !== model.preserveState) {
      plannedState = declared.endState;
      transitionSuppressed = false;
    }
    events.push({ kind: "prepared", actionId: id, variant: chosen.variant, isTransition,
      wordOffset, end: words.length, sequenceSamples: prepared.samples });
    return variantResult;
  }
  const variantResult = append(actionId, false);
  return { words, selector, plannedState, transitionSuppressed, variantResult, events };
}

function validateNativeActionState(state) {
  if (!state || !["currentAction", "liveState", "plannedState", "callDepth",
    "field1d8", "field304c", "field32ec"].every(key => signed32(state[key])) ||
      state.liveState < 0 || state.plannedState < 0 || state.callDepth < 0 ||
      !["flag3014", "flag3388", "flag3389", "alignmentPending"].every(key => typeof state[key] === "boolean")) {
    throw new Error("Primary action boundaries require explicit native action state, including retained flags and call depth.");
  }
}

function nativeActionPartner(context) {
  const partner = context?.partner;
  if (partner !== null && (!partner || !signed32(partner.field1d8))) {
    throw new Error("Native action boundaries require an explicit partner snapshot or null.");
  }
  return partner;
}

function applyNativeActionBoundary(state, actionId, context, currentFrame, nextRandom) {
  const next = { ...state }, starting = actionId !== null;
  const id = starting ? actionId : state.currentAction;
  let record, declared, model;
  if (starting || id >= 0) {
    if (!context?.summary || !Array.isArray(context.actions) || context.actions.length < 1 ||
        context.actions.length > 256 || !Array.from(context.actions).every(action => action &&
          signed32(action.id) && action.id >= 0 && Array.isArray(action.metadata) && action.metadata.length === 6 &&
          Array.from(action.metadata).every(word => Number.isInteger(word) && word >= 0 && word <= 0xffff)) ||
        new Set(context.actions.map(action => action.id)).size !== context.actions.length) {
      throw new Error("Native action boundaries require a resolved summary and distinct six-word action metadata records.");
    }
    model = createTransitionModel(context.summary);
    model.validateState(state.liveState);
    model.validateState(state.plannedState);
    declared = context.summary.actions.find(action => action.id === id);
    record = context.actions.find(action => action.id === id);
    if (!record || !declared) throw new Error(`Native action boundary ${id} is missing from the resolved inventory.`);
  }
  if (starting) {
    next.currentAction = id;
    next.flag3014 = record.metadata[0] === 0xfffe;
    next.liveState = model.advance(state.liveState, declared.startState);
    if (state.field1d8 === 0) {
      switch (record.metadata[3]) {
        case 0: next.field1d8 = 3; break;
        case 1: next.field1d8 = 4; break;
        case 2: {
          const partner = nativeActionPartner(context);
          if (partner === null) throw new Error("Native partner-dependent action start cannot dereference a missing partner.");
          if (partner.field1d8 === 3) next.field1d8 = 4;
          else if (partner.field1d8 === 4) next.field1d8 = 3;
          else if (partner.field1d8 === 5) {
            if (typeof nextRandom !== "function") throw new Error("Native partner-dependent action start requires a raw random provider.");
            next.field1d8 = 3 + ((randomSample(nextRandom) >> 2) % 2);
          }
          break;
        }
        case 3: next.field1d8 = 0; break;
      }
    }
    return next;
  }
  if (id >= 0) {
    next.liveState = model.advance(state.liveState, declared.endState);
    if (state.callDepth === 0) {
      next.field1d8 = 0;
      const partner = nativeActionPartner(context);
      if (partner?.field1d8 === 2) {
        throw new Error("Native action completion requires the partner's action-interruption handler; no partner effect was skipped.");
      }
    }
  }
  next.flag3014 = true;
  next.field304c = -2;
  if (state.flag3389 && state.field32ec === 0) {
    let available = false;
    if (id >= 0) {
      if (!signed32(context.actionLimit339c) || context.actionLimit339c < 0) {
        throw new Error("Native completion checks require an explicit action limit at actor+0x339c.");
      }
      if (id < context.actionLimit339c && record.metadata[5] === 0) {
        const lookup = context.frameLookup;
        if (lookup !== null && typeof lookup !== "function") {
          throw new Error("Native completion checks require an explicit frame-availability lookup or null.");
        }
        const present = frame => {
          const result = lookup(frame);
          if (typeof result !== "boolean") throw new Error("Native frame-availability lookups must synchronously return a boolean.");
          return result;
        };
        if (lookup === null) available = true;
        else {
          if (!signed32(context.referenceFrame3084)) throw new Error("Native completion checks require the explicit reference frame at actor+0x3084.");
          available = present(context.referenceFrame3084) && present(currentFrame);
        }
      }
    }
    if (available && state.flag3388) {
      throw new Error("Repeated native completion requires its diagnostic/script-reset recovery path; no recovery was skipped.");
    }
    next.flag3388 = available;
  }
  next.currentAction = -1;
  return next;
}

function nativePrimaryGeometry(state, context) {
  if (!signedRect(state.geometry?.drawRect) ||
      typeof state.geometry.referenceSaved !== "boolean" || typeof state.geometry.referenceChanged !== "boolean" ||
      (state.geometry.bodyAlignment !== undefined &&
        (!signed32(state.geometry.bodyAlignment) || Math.abs(state.geometry.bodyAlignment) > 128)) ||
      !(context?.cache instanceof NativeFrameBoundsCache) || typeof context.computeGeometry !== "function" ||
      typeof context.frameHeading !== "function" || !signed32(context.baseBallCount) || context.baseBallCount <= 0) {
    throw new Error("Native primary geometry requires explicit reference flags, draw rectangle, geometry cache, resolved headings and base ball count.");
  }
  return { ...state.geometry, drawRect: { ...state.geometry.drawRect },
    references: nativeBallStateReferences(state.geometry.references),
    reference: copyNativeBallStateSnapshot(state.geometry.reference, state.geometry.reference) };
}

function nativeLookTargetGeometry(ballState, geometry, context, drawRect) {
  if (!signed32(context.neckBall) || context.neckBall < 0 || context.neckBall >= context.baseBallCount) {
    throw new Error("Native look requires an explicit base neck ball.");
  }
  const query = context.cache.queryGeometry(ballState, working => context.computeGeometry(working, geometry.references));
  const neck = query.points[context.neckBall], origin = shortBounds(query.bounds);
  if (!neck) throw new Error("Native look neck ball is absent from Cartesian geometry.");
  return { neckBall: { x: neck[0], y: neck[1] }, frameOrigin: { x: origin.left, y: origin.top },
    drawOrigin: { x: drawRect.left, y: drawRect.top }, drawBottom: drawRect.bottom };
}

function nativeTrackedLook(state, geometry, input) {
  const look = state.look;
  if (look === null) return { state, events: [] };
  if (!Object.hasOwn(look, "tracked")) throw new Error("Tracked look refresh requires an explicit tracked snapshot or null.");
  if (look.tracked === null) {
    return { state, events: [{ kind: "tracked-look", refreshed: "none", neck: null, target: null, facing: null }] };
  }
  const ballState = new Uint8Array(state.ballState), view = new DataView(ballState.buffer);
  let channels = state.channels;
  const previous = { head: { yaw: channels[3]?.target, pitch: channels[4]?.target },
    iris: { mode: view.getInt32(0x88, true), x: channels[10]?.target, y: channels[11]?.target } };
  const context = { reverse: input?.context?.reverse };
  if (!look.eyesOnly) {
    context.distanceDivisor = look.distanceDivisor;
    context.bodyAlignment = state.geometry.bodyAlignment;
    context.trackingMode = input?.context?.trackingMode;
    context.yawLimits = { min: channels[3]?.min, max: channels[3]?.max };
  }
  const refreshed = refreshTrackedLookTargets(previous, { tracked: look.tracked, eyesOnly: look.eyesOnly, context,
    geometry: nativeLookTargetGeometry(ballState, state.geometry, geometry, state.actorGeometry.drawRect) });
  const targets = [[10, refreshed.targets.iris.x], [11, refreshed.targets.iris.y]];
  if (refreshed.refreshed === "head") targets.push([3, refreshed.targets.head.yaw], [4, refreshed.targets.head.pitch]);
  for (const [channel, target] of targets) channels = setNativeFudgerTargets(channels, channel, target).channels;
  view.setInt32(0x88, refreshed.targets.iris.mode, true);
  return { state: { ...state, ballState, channels }, events: [{ kind: "tracked-look", ...refreshed }] };
}

function nativeResolvedFrameHeading(context, frame) {
  const value = context.frameHeading(frame);
  if (!signed32(value) || value === 9998) throw new Error("Native frame headings must be synchronously resolved signed values; 9998 is unresolved.");
  return value;
}

function nativeFrameHeadingDifference(context, frame, reference) {
  const currentHeading = nativeResolvedFrameHeading(context, frame);
  const previousHeading = nativeResolvedFrameHeading(context, reference);
  return currentHeading === 9999 || previousHeading === 9999 ? 0 : (currentHeading - previousHeading) | 0;
}

function applyNativeGlueHeading(ballState, channels, look, difference) {
  if (difference >= -6 && difference <= 6) return channels;
  const view = new DataView(ballState.buffer, ballState.byteOffset, ballState.byteLength);
  const yaw = normalizePetzAngle((view.getInt32(0x40, true) + difference) | 0);
  view.setInt32(0x40, yaw, true);
  if (!look?.lookAtUserPending) return channels;
  const named = Object.fromEntries(nativePrimaryLookChannels.map(([name, index]) => [name, channels[index]]));
  const next = retargetScriptLookAfterGlue({ ...look, channels: named }, { headingDifference: difference, bodyYaw: yaw });
  return setNativeFudgerTargets(channels, 3, next.channels.headYaw.target).channels;
}

export function stepNativeSwing(state, input) {
  if (state?.swing === null) return { state, events: [] };
  const swing = state?.swing;
  if (!swing || !Object.hasOwn(swing, "target")) {
    throw new Error("Native swing requires an explicit snapshot with a target or null.");
  }
  if (swing.target === null) return { state, events: [] };
  const point = swing.target?.holdPoint;
  if (!point || !signed32(point.x) || !signed32(point.y) || typeof swing.alternateX !== "boolean" ||
      typeof swing.alternateY !== "boolean" || typeof swing.growLength !== "boolean" ||
      !signed32(swing.length) || !Number.isFinite(swing.damping) ||
      !signed32(input?.verticalDivisor) || input.verticalDivisor === 0 ||
      !Array.isArray(state.channels) || state.channels.length !== 59) {
    throw new Error("Native swing requires a signed hold point/length, explicit flags, finite damping, nonzero signed divisor and 59 controllers.");
  }
  if (point.y === -0x80000000 && input.verticalDivisor === -1) {
    throw new Error("Native swing signed division overflow is unsupported.");
  }
  let length = swing.length;
  if (swing.growLength) {
    validateNativeActorGeometry(state.actorGeometry);
    const rect = state.actorGeometry.drawRect;
    length = Math.max(length, Math.trunc(((rect.bottom - rect.top) | 0) / 2));
  }
  const x = (-point.x) | 0, y = (-Math.trunc(point.y / input.verticalDivisor)) | 0;
  const channels = [...state.channels];
  channels[1] = setNativeFudgerSwing(channels[1], x, swing.alternateX, length, swing.damping);
  channels[2] = setNativeFudgerSwing(channels[2], y, swing.alternateY, length, swing.damping);
  return { state: { ...state, swing: { ...swing, length }, channels },
    events: [{ kind: "swing-targets", point: { ...point }, length, targets: [x, y] }] };
}

export function stepNativeFudgers(state, input, work = () => {}) {
  validateNativeBallState(state?.ballState);
  if (!Array.isArray(state.channels) || state.channels.length !== 59 || !signed32(input?.field2d5c) ||
      !signed32(input.scales?.balls) || !signed32(input.scales?.points) || typeof work !== "function") {
    throw new Error("Native Fudger updates require 59 channels, explicit field2d5c, signed breed scales and a work callback.");
  }
  const ballState = new Uint8Array(state.ballState), view = new DataView(ballState.buffer);
  const channels = [...state.channels], events = [];
  let groups = state.groups;
  const advance = (channel, offset, base = 0) => {
    const inputValue = offset === null ? channels[channel]?.value : (view.getInt32(offset, true) - base) | 0;
    const next = stepNativeFudger(channels[channel], inputValue, work);
    channels[channel] = next.state;
    if (offset !== null) view.setInt32(offset, (next.value + base) | 0, true);
    events.push({ kind: "fudger", channel, offset, inputValue, value: next.value, updated: next.updated });
  };
  for (const [channel, offset] of [[0, 0x40], [1, 0x48], [2, 0x44]]) advance(channel, offset);
  advance(17, 0x3c, input.scales.balls);
  advance(18, 0x14, input.scales.points);
  if (input.field2d5c === 2) {
    for (const [channel, offset] of [[39, 0xa4], [40, 0xac], [41, 0xa8]]) advance(channel, offset);
  }
  if (input.field2d5c === 0 || input.field2d5c === 2) {
    for (const [channel, offset] of [[14, 8], [15, 0xc], [16, 0x10]]) advance(channel, offset);
  }
  if (input.field2d5c === 0) {
    for (const [channel, offset] of [[3, 0x54], [4, 0x58], [5, 0x5c], [9, 0x60], [8, 0x64],
      [7, 0x74], [6, 0x70], [10, 0x80], [11, 0x84], [31, 0x1c], [58, null], [19, 0x6c], [20, 0x68]]) {
      advance(channel, offset);
    }
    validateNativeDepthOrderState(groups?.state);
    validateNativeAddedGeometry(groups.state, input.groupDefinitions, groups.geometry);
    for (let channel = 43; channel < 58; channel++) {
      const group = channel - 42, current = groups.state.groupActivity[group], target = channels[channel]?.target;
      if (!signed32(target)) throw new Error("Native group Fudgers require explicit signed targets even when their activity is locked.");
      if (current === target || current === -1) {
        events.push({ kind: "group-fudger-skipped", channel, group, reason: current === target ? "at-target" : "locked" });
        continue;
      }
      const next = stepNativeFudger(channels[channel], current, work);
      channels[channel] = next.state;
      const changed = setNativeAddedGroupGeometry(groups.state, input.groupDefinitions, groups.geometry,
        { group, value: next.value, force: false, headBalls: input.headBalls });
      groups = { ...groups, state: changed.state, geometry: changed.geometry };
      events.push({ kind: "group-fudger", channel, group, inputValue: current, value: next.value, updated: changed.updated });
    }
  }
  return { state: { ...state, ballState, channels, ...(groups === undefined ? {} : { groups }) }, events };
}

export function stepNativePostFudgerGeometry(state, input) {
  validateNativeBallState(state?.ballState);
  if (!Array.isArray(state.channels) || state.channels.length !== 59 ||
      !(state.look === null || (state.look && typeof state.look === "object" && !Array.isArray(state.look))) ||
      !signed32(input?.glueBall)) {
    throw new Error("Post-Fudger geometry requires explicit channels, look metadata and a signed local glue selector.");
  }
  const context = input.geometry, geometry = nativePrimaryGeometry(state, context);
  const ballState = new Uint8Array(state.ballState), view = new DataView(ballState.buffer);
  let channels = [...state.channels];
  const frame = view.getInt32(0, true), heading = nativeResolvedFrameHeading(context, frame);
  // Native look conversion caches this angle before the optional glue correction.
  geometry.bodyAlignment = normalizePetzAngle((view.getInt32(0x40, true) - (heading === 9999 ? 0 : heading) + 64) | 0);
  const events = [{ kind: "alignment-cache", frameId: frame, bodyAlignment: geometry.bodyAlignment }];
  const movementInput = { currentState: ballState, previousState: geometry.reference.ballState, cache: context.cache,
    computeGeometry: (working, role) => context.computeGeometry(working,
      role === "previous" ? geometry.reference.references : geometry.references) };
  let movement;
  if (input.glueBall >= 0 && input.glueBall < context.baseBallCount) {
    const reference = new DataView(geometry.reference.ballState.buffer).getInt32(0, true);
    const difference = nativeFrameHeadingDifference(context, frame, reference);
    channels = applyNativeGlueHeading(ballState, channels, state.look, difference);
    movement = moveNativeGluedDrawRectFromStates(geometry.drawRect, { ...movementInput, glueBall: input.glueBall });
    events.push({ kind: "post-primary-glue", glueBall: input.glueBall, headingDifference: difference,
      bodyYaw: view.getInt32(0x40, true) });
  } else {
    movement = moveNativeDrawRectFromStates(geometry.drawRect, movementInput);
    events.push({ kind: "post-primary-move", glueBall: input.glueBall });
  }
  geometry.drawRect = movement.drawRect;
  geometry.reference.ballState = movement.previousState;
  return { state: { ...state, ballState: movement.currentState, channels, geometry }, events };
}

export function stepNativePostGeometryMotion(state, work = () => {}) {
  if (!signedRect(state?.geometry?.drawRect) || !Array.isArray(state.channels) || state.channels.length !== 59 ||
      typeof state.positionalAlignment?.active !== "boolean" || typeof work !== "function") {
    throw new Error("Post-geometry motion requires a signed working rectangle, 59 channels, an explicit positional-alignment flag and a work callback.");
  }
  let alignment = state.positionalAlignment;
  const channels = [...state.channels], events = [];
  let dx = 0, dy = 0;
  if (alignment.active) {
    const floatPair = pair => Array.isArray(pair) && pair.length === 2 &&
      Array.from(pair).every(value => Number.isFinite(value) && Math.fround(value) === value);
    if (!signed32(alignment.steps) || !signed32(alignment.elapsed) ||
        !floatPair(alignment.accumulated) || !floatPair(alignment.increment)) {
      throw new Error("Active positional alignment requires signed counters and explicit float32 accumulated/increment X/Y pairs.");
    }
    const accumulated = [];
    [dx, dy] = alignment.accumulated.map((value, axis) => {
      const previous = Math.trunc(value), increment = alignment.increment[axis], total = value + increment;
      const recovered = total - value;
      if ((value - (total - recovered)) + (increment - recovered) !== 0) {
        throw new Error("Positional alignment requiring extended-precision addition is not reconstructed.");
      }
      // Native FST saves float32 without discarding the live sum used for movement.
      accumulated[axis] = Math.fround(total);
      const delta = Math.trunc(total - previous);
      if (!signed32(previous) || !signed32(delta) || !Number.isFinite(accumulated[axis])) {
        throw new Error("Positional alignment has an unsupported floating-point integer conversion or accumulator overflow.");
      }
      return delta;
    });
    const elapsed = (alignment.elapsed + 1) | 0;
    alignment = { ...alignment, accumulated, elapsed, active: elapsed < alignment.steps };
    events.push({ kind: "positional-alignment", x: dx, y: dy, elapsed, active: alignment.active });
  }
  for (const [channel, axis] of [[13, "y"], [12, "x"]]) {
    const next = stepNativeFudger(channels[channel], 0, work);
    channels[channel] = next.state;
    if (axis === "x") dx = (dx + next.value) | 0;
    else dy = (dy + next.value) | 0;
    events.push({ kind: "translation-fudger", channel, axis, value: next.value, updated: next.updated });
  }
  const rect = state.geometry.drawRect;
  const drawRect = { ...rect, left: (rect.left + dx) | 0, top: (rect.top + dy) | 0,
    right: (rect.right + dx) | 0, bottom: (rect.bottom + dy) | 0 };
  return { state: { ...state, channels, positionalAlignment: alignment, geometry: { ...state.geometry, drawRect } }, events };
}

export function stepNativeSceneConstraints(state, input) {
  if (!signedRect(state?.geometry?.drawRect) || !signedRect(input?.actorDrawRect) ||
      !signed32(state.actionState?.field32ec)) {
    throw new Error("Native pet scene constraints require working and actual actor rectangles and explicit field32ec.");
  }
  const previousHoldPoint = nativeRectMidpoint(input.actorDrawRect), drawRect = { ...state.geometry.drawRect };
  const events = [{ kind: "hold-point", point: { ...previousHoldPoint } }];
  const result = () => ({ state: { ...state, previousHoldPoint, geometry: { ...state.geometry, drawRect } }, events });
  if (state.actionState.field32ec !== 0) {
    events.push({ kind: "scene-constraints-skipped", reason: "script-mode" });
    return result();
  }
  const scene = input.scene;
  if (scene === null) {
    events.push({ kind: "scene-constraints-skipped", reason: "no-area" });
    return result();
  }
  if (!signedRect(scene?.bounds) || typeof scene.groundEligible !== "boolean") {
    throw new Error("Native scene constraints require an explicit area snapshot or null, signed bounds and resolved ground eligibility.");
  }
  const translate = (x, y) => {
    drawRect.left = (drawRect.left + x) | 0;
    drawRect.right = (drawRect.right + x) | 0;
    drawRect.top = (drawRect.top + y) | 0;
    drawRect.bottom = (drawRect.bottom + y) | 0;
  };
  const groundY = (point, key) => {
    if (typeof scene.groundY !== "function") throw new Error("Ground correction requires a synchronous scene-height provider.");
    const height = scene.groundY({ ...point });
    if (!signed32(height)) throw new Error("Scene ground height must resolve synchronously to a signed integer.");
    events.push({ kind: "ground-sample", key, point: { ...point }, height });
    return height;
  };
  if (scene.groundEligible && drawRect.top < groundY(nativeRectMidpoint(drawRect), null)) {
    if (typeof scene.forceFootChecks !== "boolean" || !Number.isInteger(scene.frameFlags) ||
        scene.frameFlags < 0 || scene.frameFlags > 0xffff) {
      throw new Error("Foot correction requires an explicit force-check predicate and resolved unsigned 16-bit frame flags.");
    }
    const force = scene.forceFootChecks || ((drawRect.right - scene.bounds.left) | 0) < 5 ||
      ((scene.bounds.right - drawRect.left) | 0) < 5;
    let correction = 0;
    for (const [key, mask] of [[6, 8], [7, 16], [8, 32], [9, 64]]) {
      if ((scene.frameFlags & mask) !== 0 && !force) {
        events.push({ kind: "ground-foot-skipped", key, mask });
        continue;
      }
      if (typeof scene.ballPoint !== "function") throw new Error("Ground correction requires resolved current-pose key-ball screen points.");
      // GetBallOffset uses the actual actor rectangle, not the local working rectangle.
      const point = scene.ballPoint(key, { ...input.actorDrawRect });
      if (!point || !signed32(point.x) || !signed32(point.y)) {
        throw new Error("Ground key-ball points must resolve synchronously to signed screen coordinates.");
      }
      correction = Math.max(correction, (groundY(point, key) - point.y) | 0);
    }
    if (correction > 0) {
      translate(0, correction);
      events.push({ kind: "ground-correction", value: correction });
    }
  }
  for (const [edge, opposite, minimum] of [
    ["left", "right", true], ["top", "bottom", true], ["right", "left", false], ["bottom", "top", false],
  ]) {
    const limit = scene.bounds[edge], coordinate = drawRect[opposite];
    if (minimum ? coordinate >= limit : coordinate <= limit) continue;
    const value = (limit - coordinate) | 0, xAxis = edge === "left" || edge === "right";
    translate(xAxis ? value : 0, xAxis ? 0 : value);
    events.push({ kind: "scene-edge", edge, value });
  }
  return result();
}

export function dispatchNativeSceneContacts(state, input) {
  if (!signed32(state?.actionState?.field32ec)) {
    throw new Error("Native scene contact dispatch requires explicit field32ec.");
  }
  const events = [];
  if (state.actionState.field32ec !== 0) {
    return { state, events: [{ kind: "scene-contacts-skipped", reason: "script-mode" }] };
  }
  const mask = state.cueMask, predicate = input?.contactPredicate64;
  if (!Number.isInteger(mask) || mask < 0 || mask > 0xffffffff || typeof predicate !== "boolean") {
    throw new Error("Native scene contacts require an unsigned cue mask and the resolved virtual +0x64 predicate.");
  }
  const emit = (key, contactKind, point) => {
    if (!point || !signed32(point.x) || !signed32(point.y) ||
        !["cat", "dog"].includes(input.species) || typeof input.emitContact !== "function") {
      throw new Error("Cued scene contacts require a signed point, explicit cat/dog species and a synchronous contact sink.");
    }
    const event = { kind: "scene-contact", key, point: { x: point.x, y: point.y },
      species: input.species === "cat" || input.species === "horse" ? 0 : 1, contactKind, flag: !predicate };
    const response = input.emitContact({ ...event, point: { ...event.point } });
    if (response !== undefined) throw new Error("Native contact sinks must complete synchronously without a return value.");
    events.push(event);
  };
  for (let key = 6; key <= 9; key++) {
    const primary = (mask & (1 << (key + 13))) !== 0, secondary = (mask & (1 << (key + 17))) !== 0;
    if (!primary && !secondary) continue;
    if (!signedRect(input.actorDrawRect) || typeof input.ballPoint !== "function") {
      throw new Error("Cued foot contacts require the actual actor rectangle and a current-pose key-ball point provider.");
    }
    emit(key, primary ? 0 : 1, input.ballPoint(key, { ...input.actorDrawRect }));
  }
  if ((mask & (1 << 27)) !== 0) {
    if (!signedRect(input.actorDrawRect)) throw new Error("Cue 27 requires the actual actor rectangle.");
    emit(null, 2, { x: nativeRectMidpoint(input.actorDrawRect).x, y: input.actorDrawRect.bottom });
  }
  return { state, events };
}

function validateNativeActorGeometry(actor) {
  if (!signedRect(actor?.drawRect) || !signedRect(actor.auxiliaryRect) ||
      !["field137", "field13c", "field3665", "field3bcc"].every(key => typeof actor[key] === "boolean")) {
    throw new Error("Native actor geometry requires signed actual/auxiliary rectangles and explicit 137/13c/3665/3bcc flags.");
  }
}

function translateNativeRect(rect, x, y) {
  return { ...rect, left: (rect.left + x) | 0, right: (rect.right + x) | 0,
    top: (rect.top + y) | 0, bottom: (rect.bottom + y) | 0 };
}

export function setNativeActorDrawRect(state, drawRect, input) {
  validateNativeActorGeometry(state?.actorGeometry);
  const owner = input?.owner;
  if (!signedRect(drawRect) || !(owner === null || ["area", "sprite", "host"].includes(owner?.kind))) {
    throw new Error("Native rectangle publication requires a signed rectangle and an explicit resolved owner (null, area, sprite or host).");
  }
  const actor = { ...state.actorGeometry, drawRect: { ...drawRect }, field3bcc: true,
    auxiliaryRect: { left: 0, top: 0, right: 0, bottom: 0 } };
  const events = [{ kind: "actor-rectangle", drawRect: { ...drawRect } }];
  const result = () => ({ state: { ...state, actorGeometry: actor }, events });
  const invalidate = () => {
    if (owner?.kind !== "sprite") {
      actor.field137 = true;
      actor.field13c = true;
      events.push({ kind: "actor-invalidation", owner: owner?.kind ?? null });
      return;
    }
    if (!Array.isArray(actor.dirtyRegions) || !Array.from(actor.dirtyRegions).every(signedRect) ||
        typeof owner.emitInvalidation !== "function") {
      throw new Error("Parent-sprite invalidation requires explicit dirty regions and a synchronous owner sink.");
    }
    const requests = [];
    if (actor.field13c) requests.push({ kind: "owner-invalidation", slot: 0x48, force: true, rect: { ...actor.drawRect } });
    requests.push({ kind: "owner-invalidation", slot: 0x44, force: true,
      regions: actor.dirtyRegions.map(rect => ({ ...rect })) });
    for (const event of requests) {
      const request = event.slot === 0x48 ? { ...event, rect: { ...event.rect } } :
        { ...event, regions: event.regions.map(rect => ({ ...rect })) };
      if (owner.emitInvalidation(request) !== undefined) {
        throw new Error("Native owner invalidation must complete synchronously without a return value.");
      }
      events.push(event);
    }
  };
  invalidate();
  if (!actor.field3665 || owner?.kind !== "area") {
    events.push({ kind: "actor-bounds-skipped", reason: !actor.field3665 ? "disabled" : "no-area" });
    return result();
  }
  const scene = input.scene;
  if (scene !== null && typeof scene?.matchesActor !== "boolean") {
    throw new Error("Native actor bounds require an explicit current scene and its reference-sprite identity comparison.");
  }
  const source = scene === null || scene.matchesActor ? "game" : "scene";
  const bounds = source === "game" ? input.gameBounds : scene.bounds;
  if (!signedRect(bounds)) throw new Error("Native actor bounds require the selected signed game or scene rectangle.");
  events.push({ kind: "actor-bounds", source, bounds: { ...bounds } });
  const oldPoint = nativeRectMidpoint(actor.drawRect);
  // Virtual +0x228 returns the actual rectangle when the auxiliary cache is zero.
  const auxiliary = { ...actor.drawRect };
  let corrected = false;
  for (const edge of ["right", "bottom", "left", "top"]) {
    const upper = edge === "right" || edge === "bottom", horizontal = edge === "right" || edge === "left";
    if (upper ? actor.drawRect[edge] <= bounds[edge] : actor.drawRect[edge] >= bounds[edge]) continue;
    const delta = (bounds[edge] - actor.drawRect[edge]) | 0;
    actor.drawRect = translateNativeRect(actor.drawRect, horizontal ? delta : 0, horizontal ? 0 : delta);
    corrected = true;
    events.push({ kind: "actor-edge", edge, value: delta });
  }
  if (corrected) {
    invalidate();
    if (["left", "top", "right", "bottom"].some(key => auxiliary[key] !== 0)) {
      const point = nativeRectMidpoint(actor.drawRect);
      actor.auxiliaryRect = translateNativeRect(auxiliary, (point.x - oldPoint.x) | 0, (point.y - oldPoint.y) | 0);
      events.push({ kind: "actor-auxiliary-rectangle", drawRect: { ...actor.auxiliaryRect } });
    }
  }
  return result();
}

export function setNativeActorHoldPoint(state, point, input) {
  validateNativeActorGeometry(state?.actorGeometry);
  if (!point || !signed32(point.x) || !signed32(point.y)) {
    throw new Error("Native actor hold-point movement requires a signed target point.");
  }
  const previous = nativeRectMidpoint(state.actorGeometry.drawRect);
  const drawRect = translateNativeRect(state.actorGeometry.drawRect, (point.x - previous.x) | 0, (point.y - previous.y) | 0);
  const result = setNativeActorDrawRect(state, drawRect, input);
  const actual = nativeRectMidpoint(result.state.actorGeometry.drawRect);
  result.events.push({ kind: "actor-hold-point", requested: { ...point }, point: { ...actual } });
  return { ...result, point: actual };
}

export function stepNativePrimaryUpdate(state, input, nextRandom = null) {
  return nativePrimaryUpdate(state, input, nextRandom, null);
}

function rememberNativePredictionQueue(prediction, depth, queue) {
  if (prediction) prediction.queues.set(depth, { ...prediction.queues.get(depth), ...queue });
}

function nativePrimaryUpdate(state, input, nextRandom, prediction) {
  validateNativeActorGeometry(state?.actorGeometry);
  if (typeof input?.geometry?.computeGeometry !== "function") {
    throw new Error("Native primary update orchestration requires a synchronous Cartesian geometry provider.");
  }
  let next = state;
  const geometry = { ...input.geometry,
    computeGeometry: (working, references) => input.geometry.computeGeometry(working, references, next.groups) };
  const primary = stepNativePrimary({ ...state,
    geometry: { ...state.geometry, drawRect: { ...state.actorGeometry.drawRect } } }, { ...input, geometry },
    nextRandom, true, prediction);
  const events = [...primary.events];
  next = primary.state;
  const apply = result => { next = result.state; events.push(...result.events); };
  apply(nativeTrackedLook(next, geometry, input.look));
  apply(stepNativeSwing(next, input.swing));
  if (next.slots.length) {
    const secondary = stepNativeSecondaryFrames(next.ballState, next.slots,
      input.secondary == null ? null : { ...input.secondary, selector: next.selector }, nextRandom);
    next = { ...next, ballState: secondary.state, slots: secondary.slots, selector: secondary.selector ?? next.selector };
    events.push(...secondary.events.map(event => ({ ...event, kind: `secondary-${event.kind}` })));
  }
  apply(stepNativeFudgers(next, input.fudgers, input.work));
  apply(stepNativePostFudgerGeometry(next, { geometry, glueBall: input.glueBall }));
  apply(stepNativePostGeometryMotion(next, input.work));
  apply(stepNativeSceneConstraints(next, { ...input.sceneConstraints, actorDrawRect: next.actorGeometry.drawRect }));
  apply(dispatchNativeSceneContacts(next, { ...input.contacts, actorDrawRect: next.actorGeometry.drawRect }));
  apply(setNativeActorDrawRect(next, next.geometry.drawRect, input.publication));
  apply(nativePostPublicationTail(next, nextRandom, input, prediction));
  return { ...primary, state: next, events };
}

function initializeNativePositionalAlignment(state, steps, input, nextRandom, prediction) {
  const alignment = state.positionalAlignment;
  if (!signed32(alignment?.key) || !signed32(alignment.target?.x) || !signed32(alignment.target?.y) ||
      typeof alignment.active !== "boolean" || state.actionState?.field32ec !== (prediction?.snapshot ? 1 : 0) ||
      !Array.isArray(state.callStack) || state.actionState.callDepth !== state.callStack.length) {
    throw new Error("Positional prediction requires a signed key/target, explicit active flag and matching parent depth; external snapshots are unsupported.");
  }
  validateNativeSecondarySlots(state.slots);
  const entries = nativePrimaryQueueEntries(state.words, state.cursor);
  nativePrimaryBlockState(state.blockState, entries, state.cursor, nativePrimaryParentQueues(state.callStack));
  if (!input?.geometry) throw new Error("Positional prediction requires the explicit native primary-update inputs.");
  prediction ??= { snapshot: null, depth: 0, remaining: NATIVE_PRIMARY_LIMITS.predictionUpdates, queues: new Map() };
  state.callStack.forEach((parent, depth) => rememberNativePredictionQueue(prediction, depth, parent));
  rememberNativePredictionQueue(prediction, state.callStack.length, { words: state.words, cursor: state.cursor });
  if (prediction.depth >= NATIVE_PRIMARY_LIMITS.predictionDepth) throw new Error("Native positional prediction depth budget exceeded.");
  prediction.depth++;
  const events = [{ kind: "prediction-snapshot", reused: prediction.snapshot !== null,
    depth: (prediction.snapshot ?? state).callStack.length }];
  if (prediction.snapshot === null) prediction.snapshot = state;
  // Only null/non-null is consumed here; 1 denotes this JS-owned snapshot, not a native address.
  let predicted = { ...state, actionState: { ...state.actionState, field32ec: 1 } };
  for (let index = 0; index < steps; index++) {
    if (prediction.remaining-- <= 0) throw new Error("Native positional prediction update budget exceeded.");
    const result = nativePrimaryUpdate(predicted, input, nextRandom, prediction);
    predicted = result.state;
    events.push({ kind: "prediction-frame", index, frameId: result.frameId, events: result.events });
  }
  let point = { x: 0, y: 0 };
  const rect = predicted.actorGeometry.drawRect, key = predicted.positionalAlignment.key;
  if (key >= 0) {
    const context = input.geometry;
    const query = context.cache.queryGeometry(predicted.ballState,
      working => context.computeGeometry(working, predicted.geometry.references, predicted.groups));
    const ball = query.points[key], origin = shortBounds(query.bounds);
    if (!ball) throw new Error("Positional prediction ball key is absent from the resolved Cartesian geometry.");
    point = nativeBallScreenPoint({ x: ball[0], y: ball[1] }, { x: origin.left, y: origin.top },
      { x: rect.left, y: rect.top });
  } else if (key === -11) point = nativeRectMidpoint(rect);
  const snapshot = prediction.snapshot;
  let restored = predicted;
  if (snapshot !== null) {
    const depth = snapshot.callStack.length, queue = prediction.queues.get(depth);
    const queueChanged = snapshot.words.length !== queue.words.length ||
      snapshot.words.some((word, index) => word !== queue.words[index]);
    const words = queueChanged ? queue.words : snapshot.words;
    const parents = nativePrimaryParentQueues(Array.from({ length: depth }, (_, index) => prediction.queues.get(index)));
    // Rewriting is shared: only the saved cursor, not the old program, is restored.
    const restoredEntries = nativePrimaryQueueEntries(words, snapshot.cursor);
    nativePrimaryBlockState(snapshot.blockState, restoredEntries, snapshot.cursor, parents);
    const actorGeometry = { ...predicted.actorGeometry, drawRect: { ...snapshot.actorGeometry.drawRect },
      field137: snapshot.actorGeometry.field137, field13c: snapshot.actorGeometry.field13c };
    if (snapshot.actorGeometry.dirtyRegions !== undefined) {
      actorGeometry.dirtyRegions = snapshot.actorGeometry.dirtyRegions.map(rect => ({ ...rect }));
    }
    const slots = snapshot.slots.map((slot, index) => {
      const queue = predicted.slots[index];
      // The deferred base prefix represents queue position, not copied actor metadata.
      return { ...slot, words: queue.words, cursor: queue.cursor, pendingBaseFrame: queue.pendingBaseFrame };
    });
    restored = { ...snapshot, words, slots, callStack: parents.map(({ entries: _, ...parent }) => parent),
      groups: predicted.groups, actorGeometry,
      actionState: { ...snapshot.actionState, field32ec: 0,
        flag3388: predicted.actionState.flag3388, flag3389: predicted.actionState.flag3389 } };
    prediction.snapshot = null;
    events.push({ kind: "prediction-restored", depth, cursor: snapshot.cursor, queueChanged });
  } else {
    events.push({ kind: "prediction-restore-skipped", reason: "snapshot-consumed" });
  }
  const target = restored.positionalAlignment.target;
  const increment = [Math.fround(((target.x - point.x) | 0) / steps),
    Math.fround(((target.y - point.y) | 0) / steps)];
  prediction.depth--;
  events.push({ kind: "positional-alignment-initialized", steps, point: { ...point }, increment: [...increment] });
  return { state: { ...restored,
    positionalAlignment: { ...restored.positionalAlignment, active: true, steps, elapsed: 0, accumulated: [0, 0], increment } }, events };
}

export function stepNativePostPublicationTail(state, nextRandom = null, input = null) {
  return nativePostPublicationTail(state, nextRandom, input, null);
}

function nativePostPublicationTail(state, nextRandom, input, prediction) {
  validateNativeActorGeometry(state?.actorGeometry);
  nativePrimaryQueueEntries(state.words, state.cursor);
  if (typeof state.deferredAlignment !== "boolean") {
    throw new Error("Native post-publication tail requires the current primary invocation's deferred-alignment flag.");
  }
  let next = state;
  const events = [];
  if (state.cursor === state.words.length) {
    next = { ...next, words: [0x40000003], cursor: 0 };
    events.push({ kind: "completion-tail", words: [0x40000003] });
  }
  if (state.deferredAlignment) {
    const entries = nativePrimaryQueueEntries(next.words, next.cursor);
    let steps = 0;
    for (const entry of entries) {
      if (entry.cursor < next.cursor) continue;
      if ([0x40000006, 0x40000001, 0x40000002].includes(entry.opcode)) break;
      if (entry.opcode < 0x40000000 || entry.opcode === 0x4000002f) {
        const frame = readNativeStackOperand(next.words, entry.cursor, nextRandom);
        if (frame.value < 0 || frame.value >= 0x40000000) {
          throw new Error("Native alignment scan requires resolved plain frame IDs; dynamic control dispatch is unsupported.");
        }
        steps++;
      }
    }
    events.push({ kind: "alignment-scan", steps, cursor: next.cursor });
    if (steps > 0) {
      if (!Array.isArray(next.channels) || next.channels.length !== 59) {
        throw new Error("Deferred alignment requires an explicit 59-slot Fudger inventory.");
      }
      const channels = Array.from(next.channels, channel => initializeNativeFudgerAlignment(channel, steps));
      next = { ...next, channels };
      events.push({ kind: "alignment-initialized", steps,
        channels: channels.flatMap((channel, index) => channel === state.channels[index] ? [] : [index]) });
      if (next.positionalAlignment?.key !== -12) {
        const initialized = initializeNativePositionalAlignment(next, steps, input, nextRandom, prediction);
        next = initialized.state;
        events.push(...initialized.events);
      }
    }
    next = { ...next, deferredAlignment: false };
  }
  if (prediction) {
    next.callStack.forEach((parent, depth) => rememberNativePredictionQueue(prediction, depth, parent));
    rememberNativePredictionQueue(prediction, next.callStack.length, { words: next.words, cursor: next.cursor });
  }
  return { state: next, events };
}

export function sampleNativeAreaSurface(point, input) {
  if (!point || !signed32(point.x) || !signed32(point.y) || !signedRect(input?.bounds) ||
      input.bounds.left >= input.bounds.right || input.bounds.top >= input.bounds.bottom ||
      !signed32(input.width) || input.width <= 0 || !signed32(input.cellSize) || input.cellSize <= 0 ||
      !(input.values instanceof Uint8Array)) {
    throw new Error("Native area surfaces require a signed point, nonempty bounds, positive grid width/cell size and byte cells.");
  }
  const { bounds, width, cellSize, values } = input;
  let x = Math.min(Math.max(point.x, bounds.left), bounds.right);
  let y = Math.min(Math.max(point.y, bounds.top), bounds.bottom);
  if (x === bounds.right) x--;
  if (y === bounds.bottom) y--;
  // The native grid uses absolute screen coordinates, not bounds-relative ones.
  const index = (Math.imul(Math.trunc(y / cellSize), width) + Math.trunc(x / cellSize)) | 0;
  if (index < 0 || index >= values.length) throw new Error("Native area surface cell is outside the supplied grid snapshot.");
  return values[index];
}

export function consumeNativeDownloadAreaContact(contact, input, nextRandom) {
  if (![0, 1].includes(contact?.species) || ![0, 1, 2].includes(contact.contactKind) ||
      typeof contact.flag !== "boolean") {
    throw new Error("Native DownloadArea contacts require species 0/1, kind 0/1/2 and an explicit boolean flag.");
  }
  const surface = sampleNativeAreaSurface(contact.point, input?.surface);
  const point = { x: contact.point.x, y: contact.point.y }, { species, contactKind, flag } = contact;
  const variation = (randomSample(nextRandom) >> 2) % 10;
  if (!Array.isArray(input.soundBases) || !signed32(input.soundBases[surface]) ||
      typeof input.emitSound !== "function") {
    throw new Error("Native DownloadArea contacts require the selected surface sound base and a synchronous sound-request sink.");
  }
  const sound = { kind: "scene-sound", surface,
    id: (10 * input.soundBases[surface] + 40 * (3 * species + contactKind) + variation) | 0,
    parameters: [0, 100, 0, 0] };
  if (input.emitSound({ ...sound, parameters: [...sound.parameters] }) !== undefined) {
    throw new Error("Native scene sound sinks must complete synchronously without a return value.");
  }
  const events = [sound], code = ({ 1: "D1", 2: "G1", 5: "C1", 11: "S1", 12: "W1" })[surface];
  if (contactKind !== 2 && !flag && code !== undefined) {
    if (typeof input.emitFootSprite !== "function") {
      throw new Error("Native DownloadArea foot effects require a synchronous Sprite_Foot request sink.");
    }
    const sprite = { kind: "scene-foot-sprite", surface, code, point, idStart: 4000, insertionIndex: -1 };
    if (input.emitFootSprite({ ...sprite, point: { ...point } }) !== undefined) {
      throw new Error("Native foot-sprite sinks must complete synchronously without a return value.");
    }
    events.push(sprite);
  }
  return { surface, events };
}

export function rasterNativeFootSprite(frame, palette) {
  if (!frame || !Number.isInteger(frame.width) || !Number.isInteger(frame.height) ||
      frame.width < 1 || frame.width > 65535 || frame.height < 1 || frame.height > 65535 ||
      frame.width * frame.height > 1048576 || !Array.isArray(frame.indices) ||
      frame.indices.length !== frame.width * frame.height ||
      !Array.from(frame.indices).every(value => value === null ||
        (Number.isInteger(value) && value >= 0 && value <= 255)) ||
      !Array.isArray(palette) || palette.length !== 256) {
    throw new Error("Native foot rasterization requires bounded indexed pixels and an explicit 256-color scene palette.");
  }
  const colors = Array.from(palette, rgbColor), data = new Uint8ClampedArray(frame.indices.length * 4);
  for (let index = 0; index < frame.indices.length; index++) {
    const color = frame.indices[index];
    if (color === null) continue;
    data.set(colors[color], index * 4);
    data[index * 4 + 3] = 255;
  }
  return { width: frame.width, height: frame.height, data };
}

export function stepNativePrimaryCommands(state, input = null, nextRandom = null) {
  if (state?.geometry !== undefined) throw new Error("Geometry-aware primary state requires stepNativePrimaryDispatch.");
  return stepNativePrimary(state, input, nextRandom, false);
}

export function stepNativePrimaryDispatch(state, input, nextRandom = null) {
  return stepNativePrimary(state, input, nextRandom, true);
}

function stepNativePrimary(state, input, nextRandom, dispatch, prediction = null) {
  validateNativeBallState(state?.ballState);
  validateNativeSecondarySlots(state.slots);
  if (!Array.isArray(state.channels) || state.channels.length !== 59 ||
      !signed32(state.scriptFrameCount) || !Number.isInteger(state.cursor) || state.cursor < 0 ||
      !(state.look === null || (typeof state.look === "object" && !Array.isArray(state.look))) ||
      !(state.selector === null || (typeof state.selector === "object" && !Array.isArray(state.selector)))) {
    throw new Error("Primary stepping requires explicit channel, counter, cursor, look and selector state.");
  }
  if (state.look !== null && (Object.hasOwn(state.look, "channels") || Object.hasOwn(state.look, "gazeMode"))) {
    throw new Error("Primary look metadata must not duplicate the authoritative channel inventory or BallState gaze mode.");
  }
  let entries = nativePrimaryQueueEntries(state.words, state.cursor);
  const hasActionCalls = entries.some(entry => entry.opcode === 0x40000027);
  const hasActionCommands = entries.some(entry => [0x40000001, 0x40000002, 0x40000003, 0x40000027].includes(entry.opcode));
  if (state.actionState !== undefined || hasActionCommands || state.callStack !== undefined) validateNativeActionState(state.actionState);
  let actionState = state.actionState === undefined ? undefined : { ...state.actionState };
  let callStack;
  if (hasActionCalls || state.callStack !== undefined) {
    if (!Array.isArray(state.callStack) || !signed32(actionState.queueCapacity) ||
        actionState.queueCapacity < 1 || actionState.queueCapacity > NATIVE_PRIMARY_LIMITS.queues ||
        state.callStack.length >= actionState.queueCapacity || state.callStack.length !== actionState.callDepth ||
        typeof actionState.transitionSuppressed !== "boolean") {
      throw new Error("Native primary calls require an explicit parent stack, matching depth, allocated queue capacity and transition suppression.");
    }
    callStack = nativePrimaryParentQueues(state.callStack);
  }
  let blockState = nativePrimaryBlockState(state.blockState, entries, state.cursor, callStack);
  let byCursor = new Map(entries.map(entry => [entry.cursor, entry]));
  let words = [...state.words];
  const ballState = new Uint8Array(state.ballState), view = new DataView(ballState.buffer), events = [];
  let channels = [...state.channels], slots = state.slots.map(slot => ({ ...slot, words: [...slot.words] }));
  let look = state.look === null ? null : { ...state.look, lookAtUserPending: false };
  let cursor = state.cursor, selector = state.selector, frameId = null, cueMask = 0;
  let positionalAlignment = state.positionalAlignment, deferredAlignment = false;
  let scriptFrameCount = state.scriptFrameCount;
  let geometry;
  const context = input?.geometry;
  if (dispatch) {
    validateNativeActionState(actionState);
    geometry = nativePrimaryGeometry(state, context);
    if (!signed32(context.defaultGlueBall) || context.defaultGlueBall < 0 || context.defaultGlueBall >= context.baseBallCount) {
      throw new Error("Native primary dispatch requires an explicit default base glue ball.");
    }
  }
  const captureReference = increment => {
    geometry.referenceChanged = !nativeBallStatesEqual(ballState, geometry.reference.ballState);
    geometry.reference = copyNativeBallStateSnapshot(geometry.reference, { ballState, references: geometry.references });
    geometry.referenceSaved = true;
    if (increment) view.setInt32(4, (view.getInt32(4, true) + 1) | 0, true);
  };
  const drawRectAtEntry = geometry && { ...geometry.drawRect };
  if (geometry) {
    if (!geometry.referenceSaved) captureReference(true);
    geometry.referenceSaved = false;
  }
  const boundaryContext = () => geometry ? { ...input?.actionBoundary,
    referenceFrame3084: new DataView(geometry.reference.ballState.buffer).getInt32(0, true) } : input?.actionBoundary;
  const movementInput = () => ({ currentState: ballState, previousState: geometry.reference.ballState,
    cache: context.cache, computeGeometry: (working, role) => context.computeGeometry(working,
      role === "previous" ? geometry.reference.references : geometry.references) });
  const applyMovement = movement => {
    ballState.set(movement.currentState);
    geometry.reference.ballState = movement.previousState;
    geometry.drawRect = movement.drawRect;
  };
  let instructions = 0;
  const tick = () => {
    if (++instructions > NATIVE_PRIMARY_LIMITS.instructions) {
      throw new Error("Native primary instruction budget exceeded; a frame-free loop cannot yield.");
    }
  };
  while (true) {
    if (cursor >= words.length) {
      if (!callStack?.length) break;
      rememberNativePredictionQueue(prediction, actionState.callDepth, { words, cursor });
      const parent = callStack.pop();
      words = parent.words;
      cursor = parent.cursor;
      entries = parent.entries;
      byCursor = new Map(entries.map(entry => [entry.cursor, entry]));
      actionState.callDepth--;
      actionState.plannedState = parent.plannedState;
      actionState.currentAction = parent.currentAction;
      blockState = nativePrimaryBlockState(blockState, entries, cursor, callStack);
      events.push({ kind: "call-return", depth: actionState.callDepth, wordOffset: cursor,
        currentAction: parent.currentAction, plannedState: parent.plannedState });
      continue;
    }
    tick();
    const wordOffset = cursor, opcode = words[cursor];
    if (opcode < 0x40000000 || opcode === 0x4000002f) {
      const token = readNativeStackOperand(words, cursor, nextRandom);
      if (token.value < 0 || token.value >= 0x40000000) {
        throw new Error("Primary random frames must resolve to nonnegative plain-frame IDs; dynamic control dispatch is unsupported.");
      }
      cursor = token.cursor;
      if (geometry && actionState.alignmentPending) {
        actionState.alignmentPending = false;
        applyMovement(moveNativeDrawRectFromStates(geometry.drawRect, movementInput()));
        view.setInt32(0, token.value, true);
        const difference = nativeFrameHeadingDifference(context, token.value,
          new DataView(geometry.reference.ballState.buffer).getInt32(0, true));
        channels = applyNativeGlueHeading(ballState, channels, look, difference);
        applyMovement(moveNativeGluedDrawRectFromStates(geometry.drawRect, { ...movementInput(), glueBall: context.defaultGlueBall }));
        captureReference(false);
        events.push({ kind: "alignment-frame", frameId: token.value, wordOffset, headingDifference: difference,
          bodyYaw: view.getInt32(0x40, true), glueBall: context.defaultGlueBall, referenceChanged: geometry.referenceChanged });
        continue;
      }
      frameId = token.value;
      view.setInt32(0, frameId, true);
      events.push({ kind: "frame", frameId, wordOffset });
      break;
    }
    const { command } = nativePrimaryCommands.get(opcode);
    if (command === "startPos") {
      cursor++;
      events.push({ kind: "source-start", wordOffset });
    } else if (command === "cueCode1") {
      const token = readNativeStackOperand(words, cursor + 1, nextRandom);
      cueMask = (cueMask | (1 << token.value)) >>> 0;
      cursor = token.cursor;
      events.push({ kind: "cue", code: token.value, cueMask, wordOffset });
    } else if (command === "alignScripts0") {
      actionState.alignmentPending = true;
      cursor++;
      events.push({ kind: "alignment-request", wordOffset });
    } else if (command === "alignBallToPtSetup3") {
      if (typeof positionalAlignment?.active !== "boolean") {
        throw new Error("Native alignment setup requires an explicit positional-alignment snapshot.");
      }
      const key = readNativeStackOperand(words, cursor + 1, nextRandom);
      const x = readNativeStackOperand(words, key.cursor, nextRandom);
      const y = readNativeStackOperand(words, x.cursor, nextRandom);
      positionalAlignment = { ...positionalAlignment, key: key.value,
        target: { x: x.value, y: y.value }, setupPending: true };
      deferredAlignment = false;
      cursor = y.cursor;
      events.push({ kind: "positional-alignment-setup", key: key.value,
        target: { x: x.value, y: y.value }, wordOffset });
    } else if (command === "alignFudgeBallToPtSetup2") {
      if (typeof positionalAlignment?.active !== "boolean") {
        throw new Error("Native alignment setup requires an explicit positional-alignment snapshot.");
      }
      const selected = readNativeStackOperand(words, cursor + 1, nextRandom);
      const target = readNativeStackOperand(words, selected.cursor, nextRandom);
      const result = setNativeFudgerAlignmentTargets(channels, selected.value, target.value);
      channels = result.channels;
      positionalAlignment = { ...positionalAlignment, key: -12, setupPending: true };
      cursor = target.cursor;
      events.push({ kind: "fudger-alignment-setup", channels: result.selected, target: target.value, wordOffset });
    } else if (command === "alignBallToPtGo0") {
      if (typeof positionalAlignment?.setupPending !== "boolean") {
        throw new Error("Native alignment go requires an explicit setup-pending flag.");
      }
      if (positionalAlignment.setupPending) {
        positionalAlignment = { ...positionalAlignment, setupPending: false };
        deferredAlignment = true;
      }
      cursor++;
      events.push({ kind: "alignment-go", deferred: deferredAlignment, wordOffset });
    } else if (command === "alignBallToPtStop0") {
      cursor++;
      events.push({ kind: "alignment-stop-marker", wordOffset });
    } else if (command === "actionStart1") {
      const token = readNativeStackOperand(words, cursor + 1, nextRandom);
      actionState = applyNativeActionBoundary(actionState, token.value, boundaryContext(),
        view.getInt32(0, true), nextRandom);
      cursor = token.cursor;
      scriptFrameCount = 0;
      events.push({ kind: "action-start", actionId: token.value, liveState: actionState.liveState, wordOffset });
    } else if (command === "actionDone0") {
      if (typeof channels[0]?.aimEnabled !== "boolean") throw new Error("Native action completion requires the existing yaw aim channel.");
      const actionId = actionState.currentAction;
      actionState = applyNativeActionBoundary(actionState, null, boundaryContext(),
        view.getInt32(0, true), nextRandom);
      channels[0] = { ...channels[0], aimEnabled: false };
      cursor++;
      events.push({ kind: "action-done", actionId, liveState: actionState.liveState, wordOffset });
    } else if (command === "playAction2") {
      const action = readNativeStackOperand(words, cursor + 1, nextRandom);
      const count = readNativeStackOperand(words, action.cursor, nextRandom);
      const ahead = readNativeStackOperand(words, count.cursor, nextRandom);
      if (ahead.value === 0x4000000d || ahead.value === 0x4000000e) {
        throw new Error("Native call lookahead resolved a talking control word; talking-token effects are unsupported.");
      }
      cursor = count.cursor;
      events.push({ kind: "call-lookahead", actionId: action.value, repeats: count.value,
        value: ahead.value, sample: ahead.sample, wordOffset: cursor });
      if (count.value <= 0) {
        events.push({ kind: "call-skipped", actionId: action.value, repeats: count.value, wordOffset });
        continue;
      }
      if (callStack.length + 1 >= actionState.queueCapacity) throw new Error("Native primary call exceeds the allocated queue capacity.");
      const parent = { words, cursor, entries, plannedState: actionState.plannedState, currentAction: actionState.currentAction };
      const childWords = [];
      let plannedState = actionState.liveState, transitionSuppressed = actionState.transitionSuppressed;
      events.push({ kind: "call-enter", actionId: action.value, repeats: count.value,
        depth: actionState.callDepth + 1, wordOffset });
      for (let repeat = 0; repeat < count.value; repeat++) {
        const prepared = prepareNativeStoredAction(action.value,
          { ...input?.actionBoundary, selector, plannedState, transitionSuppressed });
        if (childWords.length + prepared.words.length > NATIVE_PRIMARY_LIMITS.words) {
          throw new Error("Native primary repeated-action queue exceeds the cumulative 4096-word limit.");
        }
        const offset = childWords.length;
        childWords.push(...prepared.words);
        selector = prepared.selector;
        plannedState = prepared.plannedState;
        transitionSuppressed = prepared.transitionSuppressed;
        events.push(...prepared.events.map(event => ({ ...event, repeat, depth: actionState.callDepth + 1,
          ...(event.kind === "prepared" ? { wordOffset: event.wordOffset + offset, end: event.end + offset } : {}) })));
      }
      const childEntries = nativePrimaryQueueEntries(childWords, 0);
      rememberNativePredictionQueue(prediction, actionState.callDepth,
        { words, cursor, plannedState: parent.plannedState, currentAction: parent.currentAction });
      callStack.push(parent);
      blockState = nativePrimaryBlockState(blockState, childEntries, 0, callStack);
      words = childWords;
      cursor = 0;
      entries = childEntries;
      byCursor = new Map(entries.map(entry => [entry.cursor, entry]));
      actionState.callDepth++;
      actionState.plannedState = plannedState;
      actionState.transitionSuppressed = transitionSuppressed;
    } else if (nativePrimaryBlockStarts.has(opcode)) {
      const entry = byCursor.get(cursor), depth = blockState.stack.length;
      let count;
      const details = {};
      cursor++;
      if (command === "startBlockElse0") {
        count = Number(blockState.previousResults[depth] === 0);
      } else {
        const first = readNativeStackOperand(words, cursor, nextRandom);
        cursor = first.cursor;
        if (command === "startBlockLoop1") {
          count = first.value;
        } else if (command === "startBlockChance1") {
          if (typeof nextRandom !== "function") throw new Error("Native primary chance blocks require a raw random provider.");
          const roll = (randomSample(nextRandom) >> 2) % 100;
          count = Number(roll < first.value);
          Object.assign(details, { roll, threshold: first.value });
        } else {
          const second = readNativeStackOperand(words, cursor, nextRandom);
          cursor = second.cursor;
          if (typeof input?.resolveCallback !== "function") throw new Error("Native primary callback blocks require an explicit runtime resolver.");
          count = input.resolveCallback(first.value, second.value);
          if (!signed32(count)) throw new Error("Native primary callbacks must synchronously return a signed integer block count.");
          Object.assign(details, { type: first.value, parameter: second.value });
        }
      }
      blockState.previousResults[depth] = count;
      events.push({ kind: "block", command, count, depth, wordOffset, ...details });
      if (count !== 0) {
        blockState.stack.push({ wordOffset, start: cursor, end: entry.blockEnd, remaining: count });
      } else {
        while (cursor <= entry.blockEnd) {
          tick();
          const skipped = byCursor.get(cursor);
          if (skipped.opcode === 0x4000002f) {
            const token = readNativeStackOperand(words, cursor, nextRandom);
            if (token.value >= 0x40000000) throw new Error("Skipped primary random frames cannot dispatch dynamic control words.");
            events.push({ kind: "skipped-random-frame", value: token.value, wordOffset: cursor });
          }
          cursor = skipped.end;
        }
      }
    } else if (command === "endBlock0") {
      const block = blockState.stack.at(-1);
      cursor++;
      if (block) {
        if (block.remaining !== 999) block.remaining = (block.remaining - 1) | 0;
        const repeat = block.remaining > 0;
        events.push({ kind: "block-end", remaining: block.remaining, repeat, wordOffset });
        if (repeat) cursor = block.start;
        else blockState.stack.pop();
      } else {
        events.push({ kind: "block-end", remaining: null, repeat: false, wordOffset });
      }
    } else if (command === "setFudgerTarget2") {
      const next = applyNativeFudgerTarget(channels, words, cursor, nextRandom);
      channels = next.channels;
      cursor = next.cursor;
      events.push({ kind: "aim-target", selector: next.selector, target: next.target, selected: next.selected, wordOffset });
    } else if (command === "playLayeredAction3") {
      const next = startNativeLayeredAction(slots, words, cursor, { ...input?.secondary, selector }, nextRandom);
      slots = next.slots;
      selector = next.selector ?? selector;
      cursor = next.cursor;
      events.push(...next.events.map(event => ({ ...event, wordOffset })));
    } else {
      if (look === null) throw new Error("Primary look commands require explicit native look state.");
      const named = Object.fromEntries(nativePrimaryLookChannels.map(([name, index]) => [name, channels[index]]));
      const lookInput = geometry ? { shellRect: input?.look?.shellRect, context: input?.look?.context,
        bodyYaw: view.getInt32(0x40, true) } : { ...input?.look, bodyYaw: view.getInt32(0x40, true) };
      if (geometry?.bodyAlignment !== undefined) {
        lookInput.context = { ...lookInput.context, bodyAlignment: geometry.bodyAlignment };
      }
      if (geometry && command === "lookAtRandomPt0") {
        Object.defineProperty(lookInput, "geometry", {
          get: () => nativeLookTargetGeometry(ballState, geometry, context, drawRectAtEntry),
        });
      }
      const next = applyScriptLookCommand({ ...look, channels: named }, command, lookInput, nextRandom);
      for (const [name, index] of nativePrimaryLookChannels) {
        channels = setNativeFudgerTargets(channels, index, next.channels[name].target).channels;
      }
      look = { ...look, distanceDivisor: next.distanceDivisor, headMode: next.headMode,
        eyesOnly: next.eyesOnly, tracked: next.tracked, lookAtUserPending: next.lookAtUserPending };
      view.setInt32(0x88, next.gazeMode, true);
      cursor++;
      events.push({ kind: "look", command, wordOffset });
    }
  }
  if (geometry) view.setInt32(0xa0, actionState.field304c, true);
  const complete = cursor === words.length;
  if (complete && actionState !== undefined) actionState.plannedState = actionState.liveState;
  if (prediction) rememberNativePredictionQueue(prediction, actionState.callDepth, { words, cursor });
  return { state: { ...state, words: [...words], cursor, ballState, channels, slots, look, selector, cueMask, deferredAlignment,
    ...(positionalAlignment === undefined ? {} : { positionalAlignment }),
    ...(blockState === undefined ? {} : { blockState }),
    ...(actionState === undefined ? {} : { actionState }),
    ...(callStack === undefined ? {} : { callStack: callStack.map(({ entries: _, ...parent }) => parent) }),
    ...(geometry === undefined ? {} : { geometry }),
    scriptFrameCount: (scriptFrameCount + 1) | 0 },
    frameId, complete, events, instructions };
}

export function stepNativeSecondaryFrames(state, slots, restart = null, nextRandom = null) {
  validateNativeBallState(state);
  validateNativeSecondarySlots(slots);
  const nextSlots = slots.map(slot => ({ ...slot, words: [...slot.words] }));
  const result = new Uint8Array(state), view = new DataView(result.buffer), events = [];
  let selector = null;
  nextSlots.forEach((slot, index) => {
    if (slot.referenceId < 0) {
      events.push({ slot: index, kind: "inactive" });
      return;
    }
    let cursor = 0, validCursor = slot.cursor >= slot.words.length, negativeFrame = false;
    while (cursor < slot.words.length) {
      if (cursor === slot.cursor) validCursor = true;
      const word = slot.words[cursor];
      if (word === 0x4000002f) {
        cursor = nativeScriptOperandEnd(slot.words, cursor);
      } else {
        if (word >= 0x40000000) {
          throw new Error(`Secondary slot ${index} contains unsupported control words; no partial update was applied.`);
        }
        negativeFrame ||= word < 0;
        cursor++;
      }
    }
    if (!validCursor) throw new Error("Secondary frame cursor must not point inside a rand2 operand.");
    if (slot.pendingBaseFrame) {
      if (slot.cursor !== 0 || slot.words.length === 0 || negativeFrame) {
        throw new Error("A pending secondary base-frame prefix requires an unconsumed stream without negative literal frames.");
      }
      slot.referenceId = readNativeSecondaryFrame(slot.words, 0, nextRandom).value;
      slot.pendingBaseFrame = false;
    }
    if (slot.cursor >= slot.words.length) {
      slot.repeats = (slot.repeats - 1) | 0;
      if (slot.repeats > 0) {
        if (slot.repeats === 998) slot.repeats = 999;
        if (restart === null) {
          throw new Error(`Secondary slot ${index} requires native action reselection for action ${slot.actionId} ` +
            `with repeat count ${slot.repeats}; supply explicit restart inputs.`);
        }
        const prepared = prepareNativeSecondaryAction(restart, slot.actionId, selector);
        selector = prepared.selector;
        slot.words = prepared.words;
        slot.cursor = 0;
        slot.pendingBaseFrame = true;
        events.push({ slot: index, kind: "restarted", actionId: slot.actionId,
          repeats: slot.repeats, variant: prepared.variant, sample: prepared.sample });
        return;
      }
      view.setInt32(0xb4 + index * 4, -1, true);
      view.setInt32(0xc8 + index * 4, -1, true);
      slot.referenceId = slot.actionId = -1;
      slot.flag = 0;
      events.push({ slot: index, kind: "completed" });
      return;
    }
    const token = readNativeSecondaryFrame(slot.words, slot.cursor, nextRandom);
    const targetId = token.value;
    slot.cursor = token.cursor;
    view.setInt32(0xb4 + index * 4, slot.referenceId, true);
    view.setInt32(0xc8 + index * 4, targetId, true);
    events.push({ slot: index, kind: "frame", referenceId: slot.referenceId, targetId });
  });
  nextSlots.forEach((slot, index) => { result[0xdc + index] = slot.flag; });
  return { state: result, slots: nextSlots, events, selector };
}

export function nativeBallStatesEqual(current, previous) {
  const a = nativeBallStateKey(current), b = nativeBallStateKey(previous);
  return a.every((value, index) => value === b[index]);
}

export class NativeFrameBoundsCache {
  #slots = Array(4).fill(null);
  #replacement = 0;
  #computing = false;

  invalidate() {
    if (this.#computing) throw new Error("Native bounds cache cannot be invalidated during computation.");
    this.#slots.fill(null);
  }

  query(state, computeBounds) {
    return this.#query(state, computeBounds, false);
  }

  queryGeometry(state, computeGeometry) {
    return this.#query(state, computeGeometry, true);
  }

  pointAt(slot, ball) {
    if (this.#computing) throw new Error("Native geometry cache points cannot be read during computation.");
    if (!Number.isInteger(slot) || slot < 0 || slot >= 4 || !Number.isInteger(ball) || ball < 0 ||
        !this.#slots[slot]?.points?.[ball]) {
      throw new Error("Native Cartesian point lookup requires a resident geometry slot and valid ball index.");
    }
    return this.#slots[slot].points[ball].slice();
  }

  #query(state, compute, geometry) {
    if (this.#computing) throw new Error("Native bounds cache queries cannot be nested.");
    // The native copy precedes generation, which may rewrite state + 0x4c.
    const key = nativeBallStateKey(state);
    let slot = this.#slots.findIndex(entry => entry && entry.key.every((value, index) => value === key[index]));
    const cacheHit = slot !== -1;
    let bounds, points;
    if (cacheHit) {
      bounds = { ...this.#slots[slot].bounds };
      if (geometry) {
        if (!this.#slots[slot].points) throw new Error("Native geometry lookup cannot use a bounds-only cache entry.");
        points = this.#slots[slot].points.map(point => point.slice());
      }
    } else {
      if (typeof compute !== "function") throw new Error("A native bounds cache miss requires a synchronous computation.");
      this.#computing = true;
      try {
        const result = compute(state), computed = geometry ? result?.bounds : result;
        if (!signedRect(computed)) throw new Error("Native bounds computation must return signed 32-bit rectangle fields.");
        bounds = { left: computed.left, top: computed.top, right: computed.right, bottom: computed.bottom };
        if (geometry) {
          if (!Array.isArray(result.points) || result.points.length === 0 ||
              !Array.from(result.points).every(point => Array.isArray(point) && point.length === 3 &&
                [0, 1, 2].every(axis => Number.isInteger(point[axis]) && point[axis] >= -32768 && point[axis] <= 32767))) {
            throw new Error("Native geometry computation requires dense signed-short Cartesian points.");
          }
          points = result.points.map(point => point.slice());
        }
      } finally {
        this.#computing = false;
      }
      slot = (this.#replacement + 1) % 4;
    }
    const view = new DataView(state.buffer, state.byteOffset, state.byteLength);
    ["left", "top", "right", "bottom"].forEach((field, index) => view.setInt32(0x104 + index * 4, bounds[field], true));
    if (!cacheHit) {
      this.#slots[slot] = { key, bounds: shortBounds(bounds),
        ...(geometry ? { points: points.map(point => point.slice()) } : {}) };
      this.#replacement = slot;
    }
    return { bounds, cacheHit, slot, ...(geometry ? { points } : {}) };
  }
}

export function nativeFrameBounds(model, frame) {
  bodyTextureRequests(model);
  if (!Number.isInteger(frame) || frame < 0 || frame >= model.frames.length || !model.frameRadii) {
    throw new Error("Native frame bounds require an explicit sized frame.");
  }
  if (!Array.isArray(model.attachments?.balls) ||
      model.balls.length !== model.baseBallCount + model.attachments.balls.length ||
      model.motionFrames !== undefined || model.frameGlueBalls !== undefined) {
    throw new Error("Native frame bounds require complete attachments and no unapplied script motion/glue timeline.");
  }
  const points = model.frames[frame], radii = model.frameRadii[frame];
  if (!Array.from(points).every(point => Array.isArray(point) && point.length === 3 &&
      [0, 1, 2].every(axis => Number.isInteger(point[axis]) && point[axis] >= -32768 && point[axis] <= 32767)) ||
      !Array.from(radii).every(radius => Number.isInteger(radius) && radius >= 0 && radius <= 64) ||
      !Array.from(model.balls).every((ball, index) => ball && typeof ball.visible === "boolean" &&
        (index < model.baseBallCount || (Number.isInteger(ball.addGroup) && ball.addGroup >= 0 &&
          (model.frameAddedActivity !== undefined || ball.addGroup === 0 || !ball.visible))))) {
    throw new Error("Native frame bounds require dense signed-short Cartesian points, radii and explicit visibility/group flags.");
  }
  // Native extrema start at +/-9999 and include zero-radius balls.
  let left = 9999, top = 9999, near = 9999, right = -9999, bottom = -9999, far = -9999, included = false;
  model.balls.forEach((ball, index) => {
    if (!ballVisibleAtFrame(model, index, frame) ||
        (model.frameAddedActivity === undefined && index >= model.baseBallCount && ball.addGroup !== 0)) return;
    included = true;
    left = Math.min(left, points[index][0] - radii[index]);
    top = Math.min(top, points[index][1] - radii[index]);
    right = Math.max(right, points[index][0] + radii[index]);
    bottom = Math.max(bottom, points[index][1] + radii[index]);
    near = Math.min(near, points[index][2] - radii[index]);
    far = Math.max(far, points[index][2] + radii[index]);
  });
  if (!included) throw new Error("Native frame bounds with no included balls are not reconstructed.");
  const computed = { left: left - 5, top: top - 5, right: right + 5, bottom: bottom + 5 };
  const cached = shortBounds(computed);
  return { computed, cached, depth: { near, far, span: far - near } };
}

export function nativeShadeFrame(model, frame, contrast) {
  const { depth } = nativeFrameBounds(model, frame), references = model.shading?.referenceBalls;
  if (!signed32(contrast) || !Array.isArray(references) || references.length !== 2 ||
      !Array.from(references).every(index => signed32(index) && index < model.baseBallCount)) {
    throw new Error("Native shade frames require two explicit base reference-ball indices and a signed contrast.");
  }
  return {
    depths: model.frames[frame].map(point => point[2]), baseBallCount: model.baseBallCount,
    addedActivity: model.frameAddedActivity?.[frame].slice() ??
      model.balls.slice(model.baseBallCount).map(ball => ball.addGroup === 0 ? 1 : 0),
    referenceBalls: references.slice(), depthScale: depth.span, contrast,
  };
}

export function prepareNativeShading(model, contrast, initialState = createNativeShadeState()) {
  if (model.nativeShading !== undefined) throw new Error("Prepare native shading from the unshaded model, not an existing material timeline.");
  bodyTextureRequests(model);
  let state = initialState;
  const states = [], frames = model.frames.map((_, index) => {
    state = stepNativeShadeState(state, nativeShadeFrame(model, index, contrast));
    states.push(state);
    return nativeShadeMaterials(model, state.shades);
  });
  return { ...model, nativeShading: { contrast, states, frames } };
}

export function prepareNativeDepthOrder(model, history = null) {
  if (model.frameAddedActivity !== undefined) {
    throw new Error("Changing activity requires explicit command/reset history, not reset-once order preparation.");
  }
  if (model.nativeDepthOrder !== undefined) throw new Error("Prepare native depth order from a model without an existing order timeline.");
  bodyTextureRequests(model);
  const headBall = model.depthOrder?.headBall, mouthBalls = model.depthOrder?.mouthBalls;
  const eyeBalls = [model.eyes?.right?.ball, model.eyes?.left?.ball];
  if (!Array.isArray(mouthBalls) || mouthBalls.length !== 4 ||
      !Array.from([headBall, ...eyeBalls, ...mouthBalls]).every(value => signed32(value) && value < model.baseBallCount)) {
    throw new Error("Prepared depth order requires explicit base head, native eye and jaw/chin/tongue keys.");
  }
  const added = model.balls.slice(model.baseBallCount), members = model.headRotation?.balls;
  if (added.some(ball => ball.addGroup !== 0) && (!Array.isArray(members) ||
      new Set(members).size !== members.length || !Array.from(members).every(index =>
        Number.isInteger(index) && index >= 0 && index < model.balls.length))) {
    throw new Error("Inactive ordering slots require explicit native head membership.");
  }
  let state = history?.state ?? setNativeDepthOrderGroup(createNativeDepthOrderState(model.baseBallCount, model.balls.length), {
    group: 0, value: 1, force: true,
    addedGroups: added.map(ball => ball.addGroup), headBalls: members ?? [],
  }).state;
  const frames = model.frames.map((_, frame) => {
    nativeFrameBounds(model, frame);
    state = stepNativeDepthOrderState(state, {
      depths: model.frames[frame].map(point => point[2]), forceReset: false,
      headBall, eyeBalls, mouthBalls,
    });
    return state.order;
  });
  if (history) history.state = state;
  return { ...model, nativeDepthOrder: { activeCount: state.activeCount, frames } };
}

function validateNativeAddedGeometry(state, definitions, geometry) {
  const count = state?.order?.length - state?.baseBallCount;
  const triple = value => Array.isArray(value) && value.length === 3 && Array.from(value).every(signed32);
  if (!Array.isArray(definitions) || definitions.length !== count ||
      !Array.from(definitions).every(ball => ball && triple(ball.offset) && signed32(ball.sizeValue) &&
        Number.isInteger(ball.addGroup) && ball.addGroup >= 0 && ball.addGroup < 16 &&
        (ball.sizeReference === null || (Number.isInteger(ball.sizeReference) &&
          ball.sizeReference >= 0 && ball.sizeReference < state.baseBallCount))) ||
      !Array.isArray(geometry?.offsets) || geometry.offsets.length !== count ||
      !Array.from(geometry.offsets).every(triple) ||
      !Array.isArray(geometry.diameters) || geometry.diameters.length !== count ||
      !Array.from(geometry.diameters).every(signed32) ||
      !Array.isArray(geometry.addedActivity) || geometry.addedActivity.length !== count ||
      !Array.from(geometry.addedActivity).every(signed32)) {
    throw new Error("Native added-group geometry requires original signed offsets/sizes, base size references and complete signed cache arrays.");
  }
}

export function setNativeAddedGroupGeometry(state, definitions, geometry, command) {
  validateNativeAddedGeometry(state, definitions, geometry);
  const result = setNativeDepthOrderGroup(state, { ...command, addedGroups: definitions.map(ball => ball.addGroup) });
  const next = { ...geometry, offsets: geometry.offsets.map(offset => offset.slice()),
    diameters: geometry.diameters.slice(), addedActivity: geometry.addedActivity.slice() };
  if (result.updated) {
    const factor = (command.value >>> 0) * .01;
    definitions.forEach((ball, index) => {
      if (ball.addGroup === command.group) {
        next.offsets[index] = ball.offset.map(value => nativeSignedRound(value * factor));
        if (ball.sizeReference === null) next.diameters[index] = nativeSignedRound(ball.sizeValue * factor);
      }
      next.addedActivity[index] = result.state.groupActivity[ball.addGroup];
    });
  }
  return { ...result, geometry: next };
}

export function prepareNativeGroupTimeline(model, input) {
  const definitions = model.attachments?.balls, count = model.balls?.length;
  const baseCount = model.baseBallCount, head = model.headRotation;
  if (!input || typeof input.projections !== "boolean" || model.nativeShading !== undefined ||
      model.nativeDepthOrder !== undefined || model.frameAddedActivity !== undefined ||
      model.motionFrames !== undefined || model.frameGlueBalls !== undefined ||
      model.headRotationFrames !== undefined || model.actorRotationFrames !== undefined || model.coordinateTransformFrames !== undefined ||
      !Array.isArray(input.frames) || !input.frames.length || input.frames.length > 256 ||
      !Array.isArray(model.frames) || input.frames.length !== model.frames.length ||
      !head || !Number.isInteger(head.pivot) || head.pivot < 0 || head.pivot >= baseCount ||
      !Array.isArray(head.balls) || new Set(head.balls).size !== head.balls.length ||
      !Array.from(head.balls).every(ball => Number.isInteger(ball) && ball >= 0 && ball < count)) {
    throw new Error("Group timelines require explicit frame snapshots, native head metadata and a projection flag, before activity/material/order preparation.");
  }
  validateNativeDepthOrderState(input.state);
  const actorRotations = input.frames.some(frame => Object.hasOwn(frame ?? {}, "actorRotation"))
    ? input.frames.map(frame => frame?.actorRotation) : null;
  if (actorRotations !== null) validateActorRotationRequests(actorRotations, input.frames.length);
  const coordinateTransforms = input.frames.some(frame => Object.hasOwn(frame ?? {}, "coordinateTransform"))
    ? input.frames.map(frame => frame?.coordinateTransform) : null;
  if (coordinateTransforms !== null) validateNativeCoordinateTransforms(coordinateTransforms, input.frames.length);
  if (input.state.baseBallCount !== baseCount || input.state.order.length !== count) {
    throw new Error("Group timeline state must match the complete model inventory.");
  }
  validateNativeAddedGeometry(input.state, definitions, input.geometry);
  if (input.projections) validateProjectRows(model.projections, count);
  const face = { headBall: model.depthOrder?.headBall, mouthBalls: model.depthOrder?.mouthBalls,
    eyeBalls: [model.eyes?.right?.ball, model.eyes?.left?.ball] };
  if (!Array.isArray(face.mouthBalls) || face.mouthBalls.length !== 4 ||
      !Array.from([face.headBall, ...face.eyeBalls, ...face.mouthBalls]).every(value => signed32(value) && value < baseCount)) {
    throw new Error("Group timelines require explicit base head, eye and mouth ordering keys.");
  }
  let state = { ...input.state, order: input.state.order.slice(),
    groupActivity: input.state.groupActivity.slice(), groupMasks: input.state.groupMasks.slice() };
  let geometry = { ...input.geometry, offsets: input.geometry.offsets.map(row => row.slice()),
    diameters: input.geometry.diameters.slice(), addedActivity: input.geometry.addedActivity.slice() };
  const frames = [], rotations = [], radii = [], activities = [], orders = [], activeCounts = [], trace = [], headRotations = [];
  const resolvedActorRotations = [];
  for (const [frameIndex, snapshot] of input.frames.entries()) {
    if (!snapshot || !Array.isArray(snapshot.commands) || snapshot.commands.length > 512 ||
        !signed32(snapshot.pointScale) || typeof snapshot.forceReset !== "boolean") {
      throw new Error("Each group frame requires bounded commands, an explicit point scale and a draw-reset flag.");
    }
    validateHeadRotations([snapshot.headRotation], 1);
    const updated = [];
    for (const command of snapshot.commands) {
      const result = setNativeAddedGroupGeometry(state, definitions, geometry, { ...command, headBalls: head.balls });
      state = result.state; geometry = result.geometry; updated.push(result.updated);
    }
    if (geometry.addedActivity.slice(state.activeCount - baseCount).some(value => value > 0)) {
      throw new Error("Group activity caches cannot contain positive slots outside the eligible prefix.");
    }
    const pose = stepNativeAddedPose(definitions, geometry, {
      ...snapshot.pose, baseBallCount: baseCount, activeCount: state.activeCount,
    }, input.projections ? model.projections : null);
    const actorRotation = actorRotations === null ? null :
      resolveActorRotation(model, actorRotations[frameIndex], pose.rotations);
    if (actorRotation !== null) resolvedActorRotations.push(actorRotation);
    const points = pose.points.map(point => point.slice()), pivot = pose.points[head.pivot];
    for (const ball of head.balls) {
      if (ball < state.activeCount && (ball < baseCount || geometry.addedActivity[ball - baseCount] > 0)) {
        points[ball] = rotateHeadPoint(pose.points[ball], snapshot.headRotation, pivot).map(value => (value << 16) >> 16);
      }
    }
    let lastDepth = 0;
    for (let ball = 0; ball < state.activeCount; ball++) {
      if (ball >= baseCount && geometry.addedActivity[ball - baseCount] <= 0) {
        // The native scaling branch writes only X/Y; its Z local retains the preceding visit.
        points[ball] = [0x5000, 0x5000, (lastDepth << 16) >> 16];
      } else {
        const scaled = transformNativeActorPoint(points[ball], snapshot.pointScale,
          coordinateTransforms?.[frameIndex] ?? null, actorRotation);
        lastDepth = scaled[2];
        points[ball] = scaled.map(value => (value << 16) >> 16);
      }
    }
    const sized = stepNativeFrameRadii(definitions, geometry, {
      ...snapshot.sizing, baseBallCount: baseCount, activeCount: state.activeCount,
    });
    const threshold = state.pendingReset || snapshot.forceReset ? 0 : 4;
    state = stepNativeDepthOrderState(state, { ...face, depths: points.map(point => point[2]), forceReset: snapshot.forceReset });
    frames.push(points); rotations.push(pose.rotations); radii.push(sized.radii);
    activities.push(geometry.addedActivity.slice()); orders.push(state.order.slice()); activeCounts.push(state.activeCount);
    headRotations.push(snapshot.headRotation.slice());
    trace.push({ updated, threshold, pointScale: snapshot.pointScale, ballScale: snapshot.sizing.scale });
  }
  const { scaleStats, sizeStats, headRotationStats, projectionStats, ...inventory } = model;
  const baseProjections = input.projections
    ? model.projections.filter(row => row.anchor < baseCount && row.target < baseCount).length : 0;
  const prepared = prepareNativeAddedActivity({
    ...inventory, frames, frameRotations: rotations, frameRadii: radii,
    balls: model.balls.map((ball, index) => ({ ...ball, radius: radii[0][index] })),
    headRotationFrames: headRotations, headRotationBalls: head.balls.slice(),
    ...(actorRotations !== null ? { actorRotationFrames: resolvedActorRotations } : {}),
    ...(coordinateTransforms !== null ? { coordinateTransformFrames: coordinateTransforms.map(transform => ({
      scaleOffsets: transform.scaleOffsets.slice(), auxiliaryRotation: { ...transform.auxiliaryRotation },
    })) } : {}),
    ...(input.projections ? { projectionStats: {
      base: baseProjections, added: model.projections.length - baseProjections, excluded: 0,
    } } : {}),
  }, activities);
  return { model: { ...prepared, nativeDepthOrder: { activeCounts, frames: orders }, nativeGroupTimeline: trace },
    state, geometry };
}

export function prepareNativeBallStateTimeline(model, input) {
  const { eyeSizesFromState = false } = input ?? {};
  if (typeof eyeSizesFromState !== "boolean") {
    throw new Error("State-derived eye sizes require an explicit boolean option.");
  }
  if (!Array.isArray(input?.frames) || !input.frames.length || input.frames.length > 256) {
    throw new Error("BallState timelines require 1 through 256 explicit frame snapshots.");
  }
  const ballStates = [];
  const frames = Array.from(input.frames, snapshot => {
    if (!snapshot || ["pointScale", "headRotation", "actorRotation", "coordinateTransform"].some(key => Object.hasOwn(snapshot, key)) ||
        !snapshot.sizing || Object.hasOwn(snapshot.sizing, "scale") ||
        (eyeSizesFromState && Object.hasOwn(snapshot.sizing, "eyeOffsets"))) {
      throw new Error("BallState timelines cannot override state-derived transforms, scales or enabled eye sizes.");
    }
    const transform = readNativeTransformState(snapshot.ballState);
    ballStates.push(new Uint8Array(snapshot.ballState));
    const { ballState, ...frame } = snapshot;
    return { ...frame, pointScale: transform.pointScale, headRotation: transform.headRotation,
      actorRotation: { ...transform.actorRotation, tilt: transform.forceTilt ? transform.actorRotation.tilt : "auto" },
      coordinateTransform: transform.coordinateTransform, sizing: { ...snapshot.sizing, scale: transform.ballScale,
        ...(eyeSizesFromState ? { eyeOffsets: readNativeEyeSizeOffsets(model, snapshot.ballState) } : {}) } };
  });
  const prepared = prepareNativeGroupTimeline(model, { ...input, frames });
  ballStates.forEach((state, frame) => {
    if (state[0x50] === 0) {
      new DataView(state.buffer).setInt32(0x4c, prepared.model.actorRotationFrames[frame].tilt, true);
    }
  });
  return { ...prepared, ballStates };
}

export function stepNativeAddedPose(definitions, geometry, frame, projections = null) {
  const baseCount = frame?.baseBallCount, activeCount = frame?.activeCount;
  const count = baseCount + definitions?.length;
  const rows = (values, length, low, high) => Array.isArray(values) && values.length === length &&
    Array.from(values).every(row => Array.isArray(row) && row.length === 3 &&
      Array.from(row).every(value => Number.isInteger(value) && value >= low && value <= high));
  if (!Number.isInteger(baseCount) || baseCount < 1 || count > 512 ||
      !Number.isInteger(activeCount) || activeCount < baseCount || activeCount > count ||
      !Array.isArray(definitions) || !Array.from(definitions).every((ball, index) =>
        ball && Number.isInteger(ball.parent) && ball.parent >= 0 && ball.parent < baseCount + index) ||
      !rows(geometry?.offsets, definitions.length, -0x80000000, 0x7fffffff) ||
      !Array.isArray(geometry?.addedActivity) || geometry.addedActivity.length !== definitions.length ||
      !Array.from(geometry.addedActivity).every(signed32) ||
      !rows(frame?.points, count, -32768, 32767) || !rows(frame?.rotations, count, -128, 127)) {
    throw new Error("Native added poses require a bounded prefix, earlier parents, signed offset/activity caches and complete short-position/byte-rotation scratch arrays.");
  }
  const baseRules = [], addedRules = [];
  if (projections !== null) {
    validateProjectRows(projections, count);
    for (const row of projections) {
      (row.anchor < baseCount && row.target < baseCount ? baseRules : addedRules).push(row);
    }
  }
  const points = frame.points.map(point => point.slice()), rotations = frame.rotations.map(rotation => rotation.slice());
  projectFrame(points, baseRules);
  for (let ball = baseCount; ball < activeCount; ball++) {
    const index = ball - baseCount;
    if (geometry.addedActivity[index] <= 0) {
      points[ball] = [0x5000, 0x5000, 0x5000];
      continue;
    }
    const parent = definitions[index].parent;
    const offset = rotateNativeAddedOffset(geometry.offsets[index], rotations[parent]);
    points[ball] = points[parent].map((value, axis) => ((value + offset[axis]) << 16) >> 16);
    rotations[ball] = rotations[parent].slice();
  }
  projectFrame(points, addedRules);
  return { ...frame, points, rotations };
}

export function nativeLookGeometry(model, frame, drawRect) {
  const { cached } = nativeFrameBounds(model, frame);
  const pivot = model.headRotation?.pivot;
  if (!Number.isInteger(pivot) || pivot < 0 || pivot >= model.baseBallCount || !signedRect(drawRect)) {
    throw new Error("Native look geometry requires a native neck pivot and signed draw rectangle.");
  }
  const neck = model.frames[frame][pivot];
  return {
    neckBall: { x: neck[0], y: neck[1] },
    frameOrigin: { x: cached.left, y: cached.top },
    drawOrigin: { x: drawRect.left, y: drawRect.top },
    drawBottom: drawRect.bottom,
  };
}

export function moveNativeDrawRect(drawRect, input) {
  if (!signedRect(drawRect) || !input || typeof input.changed !== "boolean") {
    throw new Error("Native rectangle movement requires a signed draw rectangle and explicit state-change flag.");
  }
  if (!input.changed) return { ...drawRect };
  if (!Number.isInteger(input.glueBall) || input.glueBall < -0x80000000 || input.glueBall > 0x7fffffff) {
    throw new Error("Native rectangle movement requires an explicit signed glue selector.");
  }
  if (input.glueBall >= 0) throw new Error("Glued native rectangle movement requires state snapshots and Cartesian geometry.");
  const { currentBounds, previousBoundsAtCurrentTransform } = input;
  if (!signedRect(currentBounds) || !signedRect(previousBoundsAtCurrentTransform)) {
    throw new Error("Native rectangle movement requires current bounds and previous bounds sampled at the current transform.");
  }
  const dx = (currentBounds.left - previousBoundsAtCurrentTransform.left) | 0;
  const dy = (currentBounds.top - previousBoundsAtCurrentTransform.top) | 0;
  const left = (drawRect.left + dx) | 0, top = (drawRect.top + dy) | 0;
  return { left, top, right: (left + ((currentBounds.right - currentBounds.left) | 0)) | 0,
    bottom: (top + ((currentBounds.bottom - currentBounds.top) | 0)) | 0 };
}

export function moveNativeGluedDrawRectFromStates(drawRect, input) {
  if (!signedRect(drawRect) || !input) throw new Error("Native glued movement requires a signed draw rectangle and state snapshots.");
  const changed = !nativeBallStatesEqual(input.currentState, input.previousState);
  const currentState = new Uint8Array(input.currentState), previousState = new Uint8Array(input.previousState);
  if (!changed) {
    return { drawRect: { ...drawRect }, currentState, previousState, changed,
      currentQuery: null, currentBoundsQuery: null, previousQuery: null };
  }
  const { glueBall, cache, computeGeometry } = input;
  if (!signed32(glueBall) || glueBall < 0 || !(cache instanceof NativeFrameBoundsCache)) {
    throw new Error("Native glued movement requires a nonnegative glue ball and explicit geometry cache.");
  }
  if (input.computeBounds !== undefined) throw new Error("Native glued movement requires Cartesian geometry, not a bounds-only computation.");
  const previousQuery = cache.queryGeometry(previousState, state => computeGeometry(state, "previous"));
  if (glueBall >= previousQuery.points.length) throw new Error("Native glue ball is absent from previous geometry.");
  const previousPoint = previousQuery.points[glueBall], previousOrigin = shortBounds(previousQuery.bounds);
  const currentBoundsQuery = cache.queryGeometry(currentState, state => computeGeometry(state, "current"));
  // Generation may change the key; native glue queries current geometry again after saving its bounds.
  const currentQuery = cache.queryGeometry(currentState, state => computeGeometry(state, "current"));
  if (glueBall >= currentQuery.points.length) throw new Error("Native glue ball is absent from current geometry.");
  const currentPoint = currentQuery.points[glueBall], currentOrigin = shortBounds(currentQuery.bounds);
  const left = (drawRect.left + previousPoint[0] - previousOrigin.left - currentPoint[0] + currentOrigin.left) | 0;
  const top = (drawRect.top + previousPoint[1] - previousOrigin.top - currentPoint[1] + currentOrigin.top) | 0;
  const bounds = currentBoundsQuery.bounds;
  const moved = { left, top, right: (left + bounds.right - bounds.left) | 0,
    bottom: (top + bounds.bottom - bounds.top) | 0 };
  if (previousState[0xe8] || currentState[0xe8]) {
    const view = new DataView(currentState.buffer);
    // Native Z reads the saved cache-slot pointer after both current queries, which may have replaced it.
    const previousZ = cache.pointAt(previousQuery.slot, glueBall)[2];
    view.setInt32(0x100, (view.getInt32(0x100, true) + previousZ - currentPoint[2]) | 0, true);
  }
  return { drawRect: moved, currentState, previousState, changed, currentQuery, currentBoundsQuery, previousQuery };
}

export function moveNativeDrawRectFromStates(drawRect, input) {
  if (!signedRect(drawRect) || !input) throw new Error("Native state movement requires a signed draw rectangle and state snapshots.");
  const changed = !nativeBallStatesEqual(input.currentState, input.previousState);
  const currentState = new Uint8Array(input.currentState), previousState = new Uint8Array(input.previousState);
  if (!changed) {
    return { drawRect: { ...drawRect }, currentState, previousState, changed, currentQuery: null, previousQuery: null };
  }
  const glueBall = new DataView(currentState.buffer).getInt32(0xa0, true);
  if (glueBall >= 0) return moveNativeGluedDrawRectFromStates(drawRect, { ...input, glueBall });
  const { cache, computeBounds, computeGeometry } = input;
  if (!(cache instanceof NativeFrameBoundsCache)) throw new Error("Native state movement requires an explicit bounds cache.");
  if (computeBounds !== undefined && computeGeometry !== undefined) {
    throw new Error("Native state movement requires one geometry or bounds computation, not both.");
  }
  const query = (state, role) => computeGeometry === undefined ? cache.query(state, computeBounds) :
    cache.queryGeometry(state, working => computeGeometry(working, role));
  const currentQuery = query(currentState, "current");
  const oldTransform = previousState.slice(0x40, 0x50);
  previousState.set(currentState.subarray(0x40, 0x50), 0x40);
  previousState[0x50] = 1;
  const previousQuery = query(previousState, "previous");
  previousState.set(oldTransform, 0x40);
  previousState[0x50] = 0;
  const moved = moveNativeDrawRect(drawRect, { changed, glueBall,
    currentBounds: currentQuery.bounds, previousBoundsAtCurrentTransform: previousQuery.bounds });
  return { drawRect: moved, currentState, previousState, changed, currentQuery, previousQuery };
}

export function prepareNativeAddedActivity(model, frames) {
  if (!model.frameRadii || model.nativeShading !== undefined || model.nativeDepthOrder !== undefined ||
      model.frameAddedActivity !== undefined ||
      !Array.isArray(model.attachments?.balls) ||
      model.balls.length !== model.baseBallCount + model.attachments.balls.length ||
      !Array.from(model.balls).every(ball => ball && typeof ball.omitted === "boolean")) {
    throw new Error("Prepare added activity from complete sized geometry with explicit omission flags, before materials and ordering.");
  }
  const prepared = { ...model, frameAddedActivity: frames,
    balls: model.balls.map(ball => ({ ...ball, visible: !ball.omitted })) };
  bodyTextureRequests(prepared);
  return { ...prepared, frameAddedActivity: frames.map(row => row.slice()) };
}

function lineTextureBall(model, line, frame = null) {
  const id = line.textureBall;
  if (id === undefined || id === null) return null;
  if (!Number.isInteger(id) || (id !== line.start && id !== line.end)) {
    throw new Error("Inherited line textures must select one of the line endpoints.");
  }
  const start = model.balls[line.start], end = model.balls[line.end], ball = model.balls[id];
  const colorIndex = line.textureColorIndex ?? ball.colorIndex;
  const active = model.frameRadii
    ? model.frameRadii.some((radii, index) => (frame === null || frame === index) &&
      ballVisibleAtFrame(model, line.start, index) && ballVisibleAtFrame(model, line.end, index) &&
      radii[line.start] > 0 && radii[line.end] > 0)
    : start.radius > 0 && end.radius > 0;
  if (!start.visible || !end.visible || !active || ball.texture < 0 || colorIndex < 10 || colorIndex >= 150) return null;
  return line.textureColorIndex === undefined ? ball : { ...ball, colorIndex };
}

function paintballDispatchModel(model, eyePass) {
  if (!eyePass) return model;
  const irises = new Set([model.eyes?.left?.iris, model.eyes?.right?.iris]);
  // Native iris IDs bypass the ball/paint dispatcher; DrawEyeball only draws the iris and lid.
  return { ...model, balls: model.balls.map((ball, index) => irises.has(index) ? { ...ball, visible: false } : ball) };
}

export function bodyTextureRequests(model, { lineCoats = false, paintballs = false, eyePass = false, texturedIrises = false } = {}) {
  validateAddedActivityFrames(model);
  validateWhiskers(model);
  const count = model.balls.length;
  if (!Number.isInteger(model.baseBallCount) || model.baseBallCount < 1 || model.baseBallCount > 256 ||
      count < model.baseBallCount || count > 512 ||
      (count !== model.baseBallCount && model.attachmentMode !== "raw-parent-offsets") || !Array.isArray(model.frames) ||
      model.frames.length < 1 || model.frames.length > 256 ||
      !Array.isArray(model.frameRotations) || model.frameRotations.length !== model.frames.length ||
      model.frames.some(frame => frame.length !== count ||
        frame.some(point => point.length !== 3 || point.some(value => !Number.isFinite(value)))) ||
      model.frameRotations.some(frame => frame.length !== count ||
        frame.some(rotation => !Array.isArray(rotation) || rotation.length !== 3 ||
          rotation.some(value => !Number.isInteger(value) || value < -128 || value > 127))) ||
      model.lines.some(line => !Number.isInteger(line.start) || !Number.isInteger(line.end) ||
        line.start < 0 || line.end < 0 || line.start >= count || line.end >= count)) {
    throw new Error("Body preview requires matching skeleton geometry and rotation frames (1 through 256).");
  }
  if (model.frameRadii !== undefined && (!Array.isArray(model.frameRadii) ||
      model.frameRadii.length !== model.frames.length || model.frameRadii.some(frame =>
        !Array.isArray(frame) || frame.length !== count ||
        frame.some(radius => !Number.isInteger(radius) || radius < 0 || radius > 64)))) {
    throw new Error("Native frame radii must align with geometry and be integers from 0 through 64.");
  }
  if (model.headRotationFrames !== undefined) {
    validateHeadRotations(model.headRotationFrames, model.frames.length);
    if (!Array.isArray(model.headRotationBalls) || new Set(model.headRotationBalls).size !== model.headRotationBalls.length ||
        !Array.from(model.headRotationBalls).every(id => Number.isInteger(id) && id >= 0 && id < count)) {
      throw new Error("Head texture membership must contain unique ball indices in this model.");
    }
  }
  if (model.actorRotationFrames !== undefined) {
    validateNativeActorRotations(model.actorRotationFrames, model.frames.length);
    if (model.motionFrames !== undefined || model.frameGlueBalls !== undefined) {
      throw new Error("Prepared actor rotations cannot be combined with unapplied script motion/glue.");
    }
  }
  if (model.coordinateTransformFrames !== undefined) {
    validateNativeCoordinateTransforms(model.coordinateTransformFrames, model.frames.length);
    if (model.motionFrames !== undefined || model.frameGlueBalls !== undefined) {
      throw new Error("Prepared coordinate transforms cannot be combined with unapplied script motion/glue.");
    }
  }
  if (model.nativeShading !== undefined) {
    const frames = model.nativeShading?.frames, requests = new Map();
    if (!Array.isArray(frames) || frames.length !== model.frames.length) {
      throw new Error("Native material frames must match the prepared geometry timeline.");
    }
    for (const material of frames) {
      if (!material || !Array.isArray(material.balls) || material.balls.length !== count ||
          !Array.isArray(material.lines) || material.lines.length !== model.lines.length ||
          !Array.isArray(material.paintballs) || material.paintballs.length !== (model.paintballs?.length ?? 0)) {
        throw new Error("Native material frames must preserve all ball, line and paint indices.");
      }
      const view = { ...model, ...material, nativeShading: undefined, nativeColorState: undefined };
      for (const [key, request] of bodyTextureRequests(view, { lineCoats, paintballs, eyePass, texturedIrises })) {
        requests.set(key, request);
      }
    }
    if (requests.size > 1024) throw new Error("Body preview exceeds the 1024-texture limit.");
    return requests;
  }
  const requests = new Map();
  const irises = eyePass && !texturedIrises ? new Set([model.eyes?.left?.iris, model.eyes?.right?.iris]) : new Set();
  model.balls.forEach((ball, index) => {
    if (!Number.isFinite(ball.radius) || ball.radius < 0 || !Number.isInteger(ball.texture) ||
        ball.texture < -1 || !Number.isInteger(ball.colorIndex) || ball.colorIndex < 0 || ball.colorIndex > 255 ||
        (ball.whiskerTip !== undefined && typeof ball.whiskerTip !== "boolean")) {
      throw new Error("Body preview has invalid ball size, texture or color metadata.");
    }
    const active = model.frameRadii ? model.frameRadii.some((frame, id) =>
      ballVisibleAtFrame(model, index, id) && frame[index] > 0) : ball.radius > 0;
    if (!ball.visible || ball.whiskerTip || irises.has(index) || !active || ball.texture < 0 || ball.colorIndex < 10 || ball.colorIndex >= 150) return;
    requests.set(`${ball.texture}:${ball.colorIndex}`, { index: ball.texture, color: ball.colorIndex });
  });
  if (lineCoats) {
    for (const line of model.lines) {
      const ball = lineTextureBall(model, line);
      if (ball) requests.set(`${ball.texture}:${ball.colorIndex}`, { index: ball.texture, color: ball.colorIndex });
    }
  }
  if (paintballs) {
    for (const [key, request] of paintballTextureRequests(paintballDispatchModel(model, eyePass))) requests.set(key, request);
  }
  if (requests.size > 1024) throw new Error("Body preview exceeds the 1024-texture limit.");
  return requests;
}

export function rawAttachmentModel(base, nativeAddedPoseMetadata = null) {
  bodyTextureRequests(base);
  if (base.balls.length !== base.baseBallCount || !base.attachments ||
      !Array.isArray(base.attachments.balls) || !Array.isArray(base.attachments.lines) ||
      base.baseBallCount + base.attachments.balls.length > 512) {
    throw new Error("Raw attachments require a base-only model and at most 512 total balls.");
  }
  const addedWhiskers = base.attachments.whiskers === undefined ? [] : base.attachments.whiskers;
  if (!Array.isArray(addedWhiskers)) throw new Error("Added whiskers require an array of connections.");
  const paintballs = base.paintballs === undefined ? [] : base.paintballs;
  const addedPaintballs = base.attachments.paintballs === undefined ? [] : base.attachments.paintballs;
  if (!Array.isArray(paintballs) || !Array.isArray(addedPaintballs) || paintballs.length + addedPaintballs.length > 4096 ||
      Array.from(paintballs).some(mark => !mark) || Array.from(addedPaintballs).some(mark => !mark)) {
    throw new Error("Paintball attachments require arrays with at most 4096 total markings.");
  }
  const balls = [...base.balls, ...base.attachments.balls];
  if (nativeAddedPoseMetadata !== null &&
      (!nativeAddedPoseMetadata || !Array.isArray(nativeAddedPoseMetadata.frameTrailingBytes) ||
        nativeAddedPoseMetadata.frameTrailingBytes.length !== base.frames.length ||
        !Array.from(nativeAddedPoseMetadata.frameTrailingBytes).every(bytes => Array.isArray(bytes) &&
          bytes.length === base.baseBallCount && Array.from(bytes).every(value =>
            Number.isInteger(value) && value >= 0 && value <= 255)))) {
    throw new Error("Native added pose metadata requires aligned original trailing bytes.");
  }
  for (let index = base.baseBallCount; index < balls.length; index++) {
    const ball = balls[index];
    if (!Number.isInteger(ball.parent) || ball.parent < 0 || ball.parent >= index ||
        !Number.isInteger(ball.addGroup) || ball.addGroup < 0 ||
        (ball.addGroup !== 0 && ball.visible)) {
      throw new Error(`Invalid or active unsupported attachment group at ball ${index}.`);
    }
    if (ball.addGroup === 0 && ball.parent >= base.baseBallCount && balls[ball.parent].addGroup !== 0) {
      throw new Error(`Attachment ${index} depends on inactive group ball ${ball.parent}.`);
    }
    rotateRawPoint(ball.offset, [0, 0, 0]);
  }
  const frames = [], frameRotations = [];
  base.frames.forEach((frame, frameIndex) => {
    const points = frame.map(point => [...point]);
    const rotations = base.frameRotations[frameIndex].map(rotation => [...rotation]);
    if (nativeAddedPoseMetadata !== null) {
      const definitions = base.attachments.balls;
      points.push(...definitions.map(() => [0x5000, 0x5000, 0x5000]));
      rotations.push(...definitions.map(() => [0, 0, 0]));
      const result = prepareNativeLiveAddedPose(definitions, {
        offsets: definitions.map(ball => ball.offset),
        addedActivity: definitions.map(ball => ball.addGroup === 0 ? 100 : 0),
      }, {
        baseBallCount: base.baseBallCount, activeCount: balls.length, points, rotations,
        trailingBytes: [...nativeAddedPoseMetadata.frameTrailingBytes[frameIndex], ...definitions.map(() => null)],
      });
      frames.push(result.points);
      frameRotations.push(result.rotations);
      return;
    }
    for (let index = base.baseBallCount; index < balls.length; index++) {
      const ball = balls[index];
      const rotation = rotations[ball.parent];
      if (ball.addGroup !== 0) {
        // Native inactive groups get sentinel positions; their rotation bytes are not updated.
        points.push([0x5000, 0x5000, 0x5000]);
        rotations.push([0, 0, 0]);
        continue;
      }
      const parent = points[ball.parent];
      if (parent.some(value => !Number.isInteger(value) || value < -32768 || value > 32767)) {
        throw new Error(`Attachment ${index} requires signed 16-bit parent coordinates.`);
      }
      const offset = rotateRawPoint(ball.offset, rotation);
      // The native routine adds the rotated offsets directly to signed 16-bit XYZ fields.
      points.push(parent.map((value, axis) => ((value + offset[axis]) << 16) >> 16));
      rotations.push([...rotation]);
    }
    frames.push(points);
    frameRotations.push(rotations);
  });
  // The game draws connections in reverse definition order at each root.
  // Restore interleaved rows before assigning surface and twitch indices.
  function connections(originals, additions, positions) {
    const result = [...originals, ...additions];
    if (positions === undefined) return result;
    if (!Array.isArray(positions) || positions.length !== additions.length) {
      throw new Error("Attachment positions must match the added connections.");
    }
    let added = 0;
    for (let index = 0; index < result.length; index++) {
      result[index] = positions[added] === index ? additions[added++] : originals[index - added];
    }
    if (added !== additions.length) throw new Error("Attachment positions must be increasing indices within the section.");
    return result;
  }
  const lines = connections(base.lines, base.attachments.lines, base.attachments.linePositions);
  const model = {
    ...base, balls, lines, frames, frameRotations,
    whiskers: connections(validateWhiskers(base), addedWhiskers, base.attachments.whiskerPositions),
    paintballs: [...paintballs, ...addedPaintballs],
    attachmentMode: "raw-parent-offsets",
    limitations: [
      "Added group-0 balls inherit parent rotations and use rotated local offsets, including chained attachments.",
      "Inactive groups remain hidden placeholders; their native stale rotation state is not simulated.",
      "Breed colors and radii still use the prototype geometry decoder.",
      base.moveStats ? "Move offsets use raw reference-ball rotations." : "Move offsets remain fixed XYZ prototype shifts.",
      "Raw species rotations only: head tracking, actor/species adjustments, morphing and Project Ball are excluded.",
      "Lines remain flat colored without the native line pass; depth sorting and preview sizing are approximate. Native ball coverage/fuzz and paintballs require their surface passes.",
    ],
  };
  bodyTextureRequests(model);
  validateWhiskers(model);
  return model;
}

function projectFrame(points, rules) {
  for (const { anchor, target, percent } of rules) {
    const origin = points[anchor];
    points[target] = points[target].map((value, axis) => {
      // Native imul wraps to 32 bits, /100 truncates toward zero, and the result is stored as a short.
      const delta = Math.trunc(Math.imul(value - origin[axis], percent) / 100);
      return ((origin[axis] + delta) << 16) >> 16;
    });
  }
}

function rawAnatomyModel(base, { extensions, legs }) {
  bodyTextureRequests(base);
  const validOffsets = (value, names) => value && names.every(name => Number.isInteger(value[name]) &&
    value[name] >= -2147483648 && value[name] <= 2147483647);
  if ((base.species !== "cat" && base.species !== "dog" && base.species !== "horse") || base.baseBallCount !== 67 || base.balls.length !== 67 ||
      (extensions && !validOffsets(base.extensions, ["body", "face"])) ||
      (legs && !validOffsets(base.legs, ["front", "hind"])) ||
      !Array.isArray(base.rawFrames) || base.rawFrames.length !== base.frames.length) {
    throw new Error("Anatomical extensions require a stock cat/dog/horse skeleton, integer offsets and aligned raw frames.");
  }
  bodyTextureRequests({ ...base, frames: base.rawFrames });
  const frames = prepareNativeLiveAnatomyFrames(base.species === "horse" ? "cat" : base.species, base.rawFrames, {
    body: extensions ? base.extensions.body : null, face: extensions ? base.extensions.face : null,
    front: legs ? base.legs.front : null, hind: legs ? base.legs.hind : null,
  });
  return {
    ...base, frames,
    ...(extensions ? { extensionStats: { body: base.extensions.body, face: base.extensions.face } } : {}),
    ...(legs ? { legStats: { front: base.legs.front, hind: base.legs.hind } } : {}),
  };
}

const EAR_RULES = {
  cat: [[24, 9], [24, 11]],
  dog: [[52, 5], [52, 29], [5, 6], [29, 30]],
  horse: [[24, 9], [24, 11]],
};
function projectRawFrames(base, source, rules, label) {
  bodyTextureRequests({ ...base, frames: source });
  return source.map(frame => {
    const points = frame.map(point => {
      if (point.some(value => !Number.isInteger(value) || value < -32768 || value > 32767)) {
        throw new Error(`${label} requires signed 16-bit raw coordinates.`);
      }
      return [...point];
    });
    projectFrame(points, rules);
    return points;
  });
}

function rawEarModel(base, source) {
  bodyTextureRequests(base);
  const percent = base.ears?.percent;
  if (!Object.hasOwn(EAR_RULES, base.species) || base.baseBallCount !== 67 || base.balls.length !== 67 ||
      !Number.isInteger(percent) || percent < -2147483648 || percent > 2147483647) {
    throw new Error("Ear extension requires a stock cat/dog skeleton and a signed 32-bit percentage.");
  }
  const rules = EAR_RULES[base.species].map(([anchor, target]) => ({ anchor, target, percent }));
  if (!Array.isArray(source) || source.length !== base.frames.length) {
    throw new Error("Ear extension requires aligned raw frames.");
  }
  const frames = prepareNativeLiveEarFrames(base.species === "horse" ? "cat" : base.species, source, percent);
  return { ...base, frames, earStats: { balls: rules.length, percent, positions: percent !== 100 } };
}

function scaledBhdSize(size, percent) {
  return percent === 100 ? size : Math.trunc(Math.imul(size, percent) / 100);
}

function rawEnlargementModel(base, area, source) {
  bodyTextureRequests(base);
  const spec = base[area];
  const label = area === "head" ? "Head enlargement" : "Feet enlargement";
  const int32 = value => Number.isInteger(value) && value >= -2147483648 && value <= 2147483647;
  if (base.balls.length !== base.baseBallCount || !spec ||
      !int32(spec.percent) || !int32(spec.balance) ||
      (area === "head" && (!Number.isInteger(spec.pivot) || spec.pivot < 0 || spec.pivot >= base.baseBallCount)) ||
      (area === "feet" && ((base.species !== "cat" && base.species !== "dog" && base.species !== "horse") || base.baseBallCount !== 67)) ||
      !Array.isArray(spec.balls) || spec.balls.length > base.baseBallCount ||
      new Set(spec.balls).size !== spec.balls.length ||
      spec.balls.some(id => !Number.isInteger(id) || id < 0 || id >= base.baseBallCount) ||
      !Array.isArray(spec.baseSizes) || spec.baseSizes.length !== base.baseBallCount ||
      spec.baseSizes.some(size => !Number.isInteger(size) || size < -32768 || size > 32767) ||
      !Array.isArray(spec.sizeOffsets) || spec.sizeOffsets.length !== base.baseBallCount ||
      spec.sizeOffsets.some(size => !int32(size)) ||
      !Array.isArray(base.attachments?.balls)) {
    throw new Error(`${label} requires valid membership, species/pivot, BHD sizes and offsets.`);
  }
  if (area === "feet" && base.headStats && spec.balls.some(id => base.head.balls.includes(id))) {
    throw new Error("Head and feet size memberships must use disjoint native body areas.");
  }
  if (!Array.isArray(source) || source.length !== base.frames.length) {
    throw new Error(`${label} requires aligned raw frames.`);
  }
  const pointPercent = (spec.percent - spec.balance) | 0;
  const sizePercent = (spec.percent + spec.balance) | 0;
  // The native caller tests the first value, not the effective percentage.
  const anatomySpecies = base.species === "horse" ? "cat" : base.species;
  const frames = area === "feet" ? prepareNativeLiveFeetFrames(anatomySpecies, source, spec.percent, spec.balance)
    : Object.hasOwn(spec, "bodyAreas") ? prepareNativeLiveHeadFrames(anatomySpecies, source, spec)
      : projectRawFrames(base, source, spec.percent === 100 ? [] : spec.balls.map(target => ({
        anchor: spec.pivot, target, percent: pointPercent,
      })), label);
  const members = new Set(spec.balls);
  const balls = base.balls.map((ball, index) => {
    if (area === "feet" && !members.has(index)) return ball;
    const size = members.has(index) ? scaledBhdSize(spec.baseSizes[index], sizePercent) : spec.baseSizes[index];
    return { ...ball, radius: Math.max(0, ((size + spec.sizeOffsets[index]) | 0) / 2) };
  });
  const added = base.attachments.balls.map(ball => {
    if (ball.sizeReference === null) return ball;
    if (!Number.isInteger(ball.sizeReference) || ball.sizeReference < 0 || ball.sizeReference >= balls.length ||
        !int32(ball.sizeValue)) {
      throw new Error(`${label} requires valid attachment size references and offsets.`);
    }
    return { ...ball, radius: Math.max(0, ball.sizeValue / 2 + balls[ball.sizeReference].radius) };
  });
  return {
    ...base, balls, frames, attachments: { ...base.attachments, balls: added },
    [`${area}Stats`]: { balls: spec.balls.length, positions: spec.percent !== 100, pointPercent, sizePercent },
  };
}

function validateMoveRows(rows, count) {
  if (!Array.isArray(rows) || rows.length > 512) {
    throw new Error("Move requires at most 512 rules.");
  }
  for (const move of rows) {
    if (!move || !Number.isInteger(move.target) || move.target < 0 || move.target >= count ||
        !Number.isInteger(move.reference) || move.reference < 0 || move.reference >= count) {
      throw new Error("Move requires base-ball target and reference IDs.");
    }
    rotateRawPoint(move.offset, [0, 0, 0]);
  }
}

function rawMoveModel(base, { frames: source = base.rawFrames, rotate = true } = {}) {
  bodyTextureRequests(base);
  if (base.balls.length !== base.baseBallCount || !Array.isArray(source) || source.length !== base.frames.length) {
    throw new Error("Native Move preview requires aligned raw base frames.");
  }
  bodyTextureRequests({ ...base, frames: source });
  validateMoveRows(base.moves, base.baseBallCount);
  const frames = rotate && base.baseBallCount === 67 && ["cat", "dog"].includes(base.species)
    ? prepareNativeLiveMoveFrames(base.species, source, base.frameRotations, base.moves)
    : source.map((frame, frameIndex) => {
    const points = frame.map(point => {
      if (point.some(value => !Number.isInteger(value) || value < -32768 || value > 32767)) {
        throw new Error("Native Move preview requires signed 16-bit raw coordinates.");
      }
      return [...point];
    });
    for (const move of base.moves) {
      const offset = rotate ? rotateRawPoint(move.offset, base.frameRotations[frameIndex][move.reference]) : move.offset;
      points[move.target] = points[move.target].map((value, axis) =>
        rotate ? ((value + offset[axis]) << 16) >> 16 : value + offset[axis]);
    }
    return points;
  });
  return {
    ...base, frames, ...(rotate ? { moveStats: { rules: base.moves.length } } : {}),
    limitations: [
      "Move offsets rotate with raw reference-ball bytes and replace, rather than add to, prototype fixed shifts.",
      "Anatomical enlargement and extension stages are off; dynamic actor/head tracking remains unimplemented.",
      "Base skeleton only; added balls and Project Ball are disabled in this mode.",
      "Breed radii and depth sorting remain approximate. Native ball coverage/fuzz and paintballs require their surface passes.",
    ],
  };
}

function nativeAgeState(age) {
  return { age, juvenileWeight: age < 12 ? 100 : 100 - Math.trunc((age - 12) * 100 / 88),
    earlyOffset: age < 12 ? -2 * (12 - age) : 0 };
}

function nativeAgeValue(adult, juvenile, weight) {
  return (adult + Math.trunc(Math.imul((juvenile - adult) | 0, weight) / 100)) | 0;
}

function nativeAgeMoves(base, adult, juvenile, weight) {
  for (const rows of [base.moves, adult, juvenile]) validateMoveRows(rows, base.baseBallCount);
  const sameKey = (a, b) => a.target === b.target && a.reference === b.reference;
  if (base.moves.length !== adult.length || adult.some((row, index) =>
    !sameKey(row, base.moves[index]) || row.offset.some((value, axis) => value !== base.moves[index].offset[axis]))) {
    throw new Error("Partial age Move metadata does not match the adult rows.");
  }
  let matched = 0;
  const moves = adult.map(row => {
    const child = juvenile.find(candidate => sameKey(row, candidate));
    if (!child) return row;
    matched++;
    return { ...row, offset: row.offset.map((value, axis) => nativeAgeValue(value, child.offset[axis], weight)) };
  });
  const juvenileOnly = juvenile.filter(row => !adult.some(candidate => sameKey(row, candidate)));
  moves.push(...juvenileOnly);
  if (moves.length > 512) throw new Error("Age Move union exceeds the 512-rule preview limit.");
  return { moves, stats: { matched, adultOnly: adult.length - matched, juvenileOnly: juvenileOnly.length } };
}

function validateProjectRows(rows, count) {
  if (!Number.isInteger(count) || count < 1 || count > 512 || !Array.isArray(rows) || rows.length > 512) {
    throw new Error("Project Ball requires 1 to 512 balls and at most 512 rules.");
  }
  for (const row of rows) {
    if (!row || !Number.isInteger(row.anchor) || row.anchor < 0 || row.anchor >= count ||
        !Number.isInteger(row.target) || row.target < 0 || row.target >= count ||
        !Number.isInteger(row.percent) || row.percent < -2147483648 || row.percent > 2147483647) {
      throw new Error("Project Ball requires valid endpoint IDs and a signed 32-bit integer percentage.");
    }
  }
}

function nativeAgeProjections(base, adult, juvenile, weight, count, juvenileCount = count) {
  validateProjectRows(base.projections, count);
  validateProjectRows(adult, count);
  validateProjectRows(juvenile, juvenileCount);
  const sameEndpoints = (a, b) => a.anchor === b.anchor && a.target === b.target;
  if (base.projections.length !== adult.length || adult.some((row, index) =>
    !sameEndpoints(row, base.projections[index]) || row.percent !== base.projections[index].percent)) {
    throw new Error("Partial age Project Ball metadata does not match the adult rows.");
  }
  const stats = { matched: 0, mismatched: [], adultOnly: Math.max(0, adult.length - juvenile.length),
    juvenileOnly: Math.max(0, juvenile.length - adult.length) };
  const projections = [];
  for (let index = 0; index < Math.max(adult.length, juvenile.length); index++) {
    const parent = adult[index], child = juvenile[index];
    let row;
    if (!parent) row = { ...child, percent: nativeAgeValue(100, child.percent, weight) };
    else if (child && sameEndpoints(parent, child)) {
      stats.matched++;
      row = { ...parent, percent: nativeAgeValue(parent.percent, child.percent, weight) };
    } else {
      // Native mismatched slots report an error and fade the adult rule, without searching or appending.
      if (child) stats.mismatched.push(index);
      row = { ...parent, percent: nativeAgeValue(parent.percent, 100, weight) };
    }
    // 473d90 skips juvenile-only rules whose endpoints exceed the adult ball count.
    if (row.anchor < count && row.target < count) projections.push(row);
  }
  return { projections, stats };
}

function addedAnatomyParameters(balls, baseCount, { flatten = false } = {}) {
  if (!Array.isArray(balls) || balls.length + baseCount > 512) {
    throw new Error("Age added-ball metadata requires at most 512 total balls.");
  }
  const result = [];
  for (const [index, ball] of balls.entries()) {
    if (!ball || !Number.isInteger(ball.parent) || ball.parent < 0 ||
        ball.parent >= (flatten ? baseCount + index : baseCount) ||
        ![ball.fuzz, ball.sizeValue].every(value =>
          Number.isInteger(value) && value >= -2147483648 && value <= 2147483647) ||
        !Array.isArray(ball.offset) || ball.offset.length !== 3 || ball.offset.some(value =>
          !Number.isInteger(value) || value < -2147483648 || value > 2147483647)) {
      throw new Error("Age added balls require valid parents and signed integer offsets, fuzz and own sizes.");
    }
    let parent = ball.parent, offset = [...ball.offset];
    if (flatten && parent >= baseCount) {
      const previous = result[parent - baseCount];
      parent = previous.parent;
      offset = offset.map((value, axis) => (value + previous.offset[axis]) | 0);
    }
    rotateRawPoint(offset, [0, 0, 0]);
    result.push({ parent, offset, fuzz: ball.fuzz, sizeValue: ball.sizeValue });
  }
  return result;
}

function nativeAgeAdded(base, adultRows, juvenileRows, weight) {
  const original = addedAnatomyParameters(base.attachments.balls, base.baseBallCount, { flatten: true });
  const adult = addedAnatomyParameters(adultRows, base.baseBallCount);
  const juvenile = addedAnatomyParameters(juvenileRows, base.baseBallCount);
  if (adult.length !== original.length || adult.some((ball, index) => {
    const expected = original[index];
    return ball.parent !== expected.parent || ball.fuzz !== expected.fuzz || ball.sizeValue !== expected.sizeValue ||
      ball.offset.some((value, axis) => value !== expected.offset[axis]);
  })) {
    throw new Error("Partial age added-ball metadata does not match the resolved adult list.");
  }
  const compatible = adult.length === juvenile.length;
  const stats = { compatible, adultCount: adult.length, juvenileCount: juvenile.length,
    flattened: base.attachments.balls.filter(ball => ball.parent >= base.baseBallCount).length,
    changedOffsets: 0, changedSizes: 0, changedFuzz: 0 };
  const balls = adult.map((ball, index) => {
    const child = juvenile[index];
    const offset = compatible ? ball.offset.map((value, axis) => nativeAgeValue(value, child.offset[axis], weight)) : ball.offset;
    const sizeValue = compatible ? nativeAgeValue(ball.sizeValue, child.sizeValue, weight) : ball.sizeValue;
    const fuzz = compatible ? nativeAgeValue(ball.fuzz, child.fuzz, weight) : ball.fuzz;
    if (offset.some((value, axis) => value !== ball.offset[axis])) stats.changedOffsets++;
    if (sizeValue !== ball.sizeValue) stats.changedSizes++;
    if (fuzz !== ball.fuzz) stats.changedFuzz++;
    return { ...base.attachments.balls[index], parent: ball.parent, offset, sizeValue, fuzz };
  });
  return { balls, stats };
}

// Linez::Average matches paint in each parent's vector by position. A different
// count keeps the entire adult vector for that parent, including added balls.
function agePaintballs(adult, juvenile, weight) {
  if (!adult?.length || !juvenile?.length) return adult;
  const counts = new Map(), children = new Map();
  for (const { ball } of adult) counts.set(ball, (counts.get(ball) ?? 0) + 1);
  for (const mark of juvenile) {
    if (!children.has(mark.ball)) children.set(mark.ball, []);
    children.get(mark.ball).push(mark);
  }
  const next = new Map();
  return adult.map(mark => {
    const { ball } = mark, matches = children.get(ball);
    if (matches?.length !== counts.get(ball)) return mark;
    const index = next.get(ball) ?? 0, child = matches[index];
    next.set(ball, index + 1);
    const from = normalizedDirection(...mark.direction), to = normalizedDirection(...child.direction);
    const blended = from.map((value, axis) => value + (to[axis] - value) * weight * 0.01);
    // Opposite normals cancel at half growth. Keep that state explicit so the
    // player can serialize it without converting a NaN vector to nulls.
    const direction = blended.some(v => v !== 0) ? { direction: normalizedDirection(...blended) } : { cancelledDirection: true };
    return { ...mark, ...direction,
      sizePercent: nativeAgeValue(mark.sizePercent, child.sizePercent, weight),
      fuzz: nativeAgeValue(mark.fuzz, child.fuzz, weight) };
  });
}

function nativeAgeAnatomyModel(base, age) {
  const data = base.ageScales;
  const adult = data?.anatomy?.adult, juvenile = data?.anatomy?.juvenile;
  const int32 = value => Number.isInteger(value) && value >= -2147483648 && value <= 2147483647;
  const fields = { extensions: ["body", "face"], legs: ["front", "hind"], ears: ["percent"],
    head: ["percent", "balance"], feet: ["percent", "balance"] };
  if (data?.scope !== "partial-anatomy" || !adult || !juvenile ||
      Object.entries(fields).some(([area, keys]) => keys.some(key =>
        !int32(adult[area]?.[key]) || !int32(juvenile[area]?.[key]) || adult[area][key] !== base[area]?.[key])) ||
      ![adult.sizeOffsets, juvenile.sizeOffsets, base.sizing?.sizeOffsets, base.head?.sizeOffsets, base.feet?.sizeOffsets]
        .every(rows => Array.isArray(rows) && rows.length === base.baseBallCount && rows.every(int32)) ||
      adult.sizeOffsets.some((value, index) => [base.sizing, base.head, base.feet]
        .some(spec => spec.sizeOffsets[index] !== value))) {
    throw new Error("Partial age anatomy requires matching adult parameters and signed 32-bit juvenile parameters.");
  }
  const { juvenileWeight } = nativeAgeState(age);
  const move = nativeAgeMoves(base, adult.moves, juvenile.moves, juvenileWeight);
  if (!Array.isArray(base.attachments?.balls)) throw new Error("Age Thin/Fat requires the adult attachment inventory.");
  const count = base.baseBallCount + base.attachments.balls.length;
  const added = nativeAgeAdded(base, adult.added, juvenile.added, juvenileWeight);
  const juvenileCount = base.baseBallCount + juvenile.added.length;
  const projection = nativeAgeProjections(base, adult.projections, juvenile.projections, juvenileWeight, count, juvenileCount);
  const originalFat = nativeThinFatTable(base.sizing.thinFat, count);
  const adultFat = nativeThinFatTable(adult.thinFat, count);
  const juvenileFat = nativeThinFatTable(juvenile.thinFat, juvenileCount);
  if (adultFat.some((row, index) => row.some((value, side) => value !== originalFat[index][side]))) {
    throw new Error("Partial age Thin/Fat metadata does not match the adult tables.");
  }
  const blendedFat = adultFat.map((row, index) =>
    row.map((value, side) => nativeAgeValue(value, juvenileFat[index]?.[side] ?? 0, juvenileWeight)));
  const thinFat = blendedFat.map(([thin, fat], ball) => ({ ball, thin, fat }))
    .filter(row => row.thin !== 0 || row.fat !== 0);
  const sizeOffsets = adult.sizeOffsets.map((value, index) =>
    nativeAgeValue(value, juvenile.sizeOffsets[index], juvenileWeight));
  const model = { ...base, moves: move.moves, projections: projection.projections,
    sizing: { ...base.sizing, sizeOffsets, thinFat }, attachments: { ...base.attachments, balls: added.balls } };
  for (const [area, keys] of Object.entries(fields)) {
    model[area] = { ...base[area] };
    for (const key of keys) model[area][key] = nativeAgeValue(adult[area][key], juvenile[area][key], juvenileWeight);
  }
  if (juvenileWeight && juvenile.baseFuzz) {
    model.balls = base.balls.map((ball, index) =>
      ({ ...ball, fuzz: nativeAgeValue(ball.fuzz, juvenile.baseFuzz[index], juvenileWeight) }));
    model.paintballs = agePaintballs(base.paintballs, juvenile.paintballs, juvenileWeight);
    model.attachments.paintballs = agePaintballs(base.attachments.paintballs, juvenile.paintballs, juvenileWeight);
  }
  model.head.sizeOffsets = model.feet.sizeOffsets = sizeOffsets;
  return { ...model, ageAnatomyStats: { age, juvenileWeight,
    changedBaseOffsets: sizeOffsets.filter((value, index) => value !== adult.sizeOffsets[index]).length,
    changedThinFat: blendedFat.filter((row, index) => row.some((value, side) => value !== adultFat[index][side])).length,
    moves: move.stats, projections: projection.stats, added: added.stats } };
}

function validateActorRotationRequests(rotations, count) {
  validateNativeActorRotations(Array.isArray(rotations)
    ? rotations.map(rotation => !Array.isArray(rotation) && rotation?.tilt === "auto"
      ? { ...rotation, tilt: 0 } : rotation) : rotations, count);
}

function resolveActorRotation(model, rotation, rawRotations) {
  if (rotation.tilt !== "auto") return { ...rotation };
  const spec = model.actorTilt;
  if (!signed32(spec?.base)) throw new Error("Automatic actor tilt requires explicit native base metadata.");
  let reference = null;
  if (spec.base !== 0) {
    if (!signed32(spec.referenceBall) || spec.referenceBall >= model.baseBallCount) {
      throw new Error("Automatic actor tilt requires a signed negative sentinel or a base-ball reference.");
    }
    if (spec.referenceBall >= 0) reference = rawRotations?.[spec.referenceBall];
  }
  const resolved = { ...rotation, tilt: nativeActorTilt(spec.base, rotation.yaw, reference) };
  validateNativeActorRotations([resolved], 1);
  return resolved;
}

function nativeScaleModel(base, age, actorRotations = null, coordinateTransforms = null) {
  bodyTextureRequests(base);
  let spec = base.scales;
  const int32 = value => Number.isInteger(value) && value >= -2147483648 && value <= 2147483647;
  if (!spec || !int32(spec.points) || !int32(spec.balls)) {
    throw new Error("Breed default scales require signed 32-bit point and ball factors.");
  }
  let ageStats = null;
  if (age !== null) {
    const data = base.ageScales;
    if (!data || data.adult?.points !== spec.points || data.adult?.balls !== spec.balls ||
        !int32(data.juvenile?.points) || !int32(data.juvenile?.balls)) {
      throw new Error("Age scales require matching adult factors and signed 32-bit juvenile factors.");
    }
    ageStats = nativeAgeState(age);
    const { juvenileWeight, earlyOffset } = ageStats;
    const interpolate = key => (nativeAgeValue(spec[key], data.juvenile[key], juvenileWeight) + earlyOffset) | 0;
    spec = { points: interpolate("points"), balls: interpolate("balls") };
  }
  const frames = prepareNativeLiveCoordinateTransform(base, {
    pointScale: spec.points, actorRotations, coordinateTransforms,
  });
  return { ...base, frames, scaleStats: { points: spec.points, balls: spec.balls }, ...(ageStats ? { ageStats } : {}) };
}

function validateThinFatRows(rows, count) {
  const int32 = value => Number.isInteger(value) && value >= -2147483648 && value <= 2147483647;
  if (!Number.isInteger(count) || count < 1 || count > 512 ||
      !Array.isArray(rows) || rows.length > 512 || rows.some(row => !row ||
        !Number.isInteger(row.ball) || row.ball < 0 || row.ball >= count ||
        !int32(row.thin) || !int32(row.fat))) {
    throw new Error("Native fatness requires bounded Thin/Fat rows with signed 32-bit offsets.");
  }
}

function nativeThinFatTable(rows, count) {
  validateThinFatRows(rows, count);
  const table = Array.from({ length: count }, () => [0, 0]);
  for (const row of rows) table[row.ball] = [row.thin, row.fat];
  return table;
}

export function stepNativeFrameRadii(definitions, geometry, frame) {
  const baseCount = frame?.baseBallCount, activeCount = frame?.activeCount;
  const count = baseCount + definitions?.length;
  const vector = (values, length, valid) => Array.isArray(values) && values.length === length &&
    Array.from(values).every(valid);
  const short = value => Number.isInteger(value) && value >= -32768 && value <= 32767;
  if (!Number.isInteger(baseCount) || baseCount < 1 || count > 512 ||
      !Number.isInteger(activeCount) || activeCount < baseCount || activeCount > count ||
      !Array.isArray(definitions) || !Array.from(definitions).every(ball => ball &&
        (ball.sizeReference === null || (Number.isInteger(ball.sizeReference) &&
          ball.sizeReference >= 0 && ball.sizeReference < baseCount))) ||
      !vector(geometry?.diameters, definitions.length, signed32) ||
      !vector(geometry?.addedActivity, definitions.length, signed32) ||
      !vector(frame?.baseDiameters, baseCount, signed32) ||
      !vector(frame?.sizeOffsets, count, signed32) || !vector(frame?.radii, count, short) ||
      !signed32(frame?.scale) || typeof frame?.drawSmallBalls !== "boolean" ||
      !Array.isArray(frame?.changes) || frame.changes.length > baseCount ||
      !Array.from(frame.changes).every(row => row && Number.isInteger(row.ball) &&
        row.ball >= 0 && row.ball < baseCount && short(row.delta)) ||
      !vector(frame?.eyeOffsets, 2, row => row && signed32(row.ball) && row.ball < baseCount && signed32(row.delta))) {
    throw new Error("Native radii require a bounded prefix, signed diameter/offset/activity caches, base references, short scratch radii and frame changes, two eye offsets and explicit scale/small-ball settings.");
  }
  const diameters = [...frame.baseDiameters, ...geometry.diameters], radii = frame.radii.slice();
  const radiusFor = diameter => {
    const radius = Math.imul(diameter, frame.scale) >> 9;
    return ((frame.drawSmallBalls && diameter > 0 && radius <= 0 ? 1 : radius) << 16) >> 16;
  };
  for (let ball = 0; ball < activeCount; ball++) {
    radii[ball] = ball >= baseCount && geometry.addedActivity[ball - baseCount] <= 0
      ? 0 : radiusFor((diameters[ball] + frame.sizeOffsets[ball]) | 0);
  }
  for (const { ball, delta } of frame.changes) {
    radii[ball] = radiusFor(((diameters[ball] + frame.sizeOffsets[ball]) + delta) | 0);
  }
  for (const { ball, delta } of frame.eyeOffsets) {
    if (ball >= 0) radii[ball] = ((radii[ball] + delta) << 16) >> 16;
  }
  for (let ball = baseCount; ball < activeCount; ball++) {
    const reference = definitions[ball - baseCount].sizeReference;
    if (reference !== null) {
      radii[ball] = (((Math.imul(diameters[ball], frame.scale) >> 8) + radii[reference]) << 16) >> 16;
    }
  }
  for (let ball = 0; ball < activeCount; ball++) radii[ball] = Math.max(0, Math.min(64, radii[ball]));
  return { ...frame, radii };
}

function nativeFrameSizeModel(base, { head, feet, scale = 256, fatness = 50 }) {
  bodyTextureRequests(base);
  const spec = base.sizing;
  const count = base.baseBallCount;
  const int32 = value => Number.isInteger(value) && value >= -2147483648 && value <= 2147483647;
  if (!spec || typeof spec.drawSmallBalls !== "boolean" ||
      !Array.isArray(spec.baseSizes) || spec.baseSizes.length !== count ||
      spec.baseSizes.some(value => !Number.isInteger(value) || value < -32768 || value > 32767) ||
      !Array.isArray(spec.sizeOffsets) || spec.sizeOffsets.length !== count || spec.sizeOffsets.some(value => !int32(value)) ||
      !Array.isArray(spec.changes) || spec.changes.length !== base.frames.length ||
      spec.changes.some(frame => !Array.isArray(frame) || frame.length > count || frame.some(row => !row ||
        !Number.isInteger(row.ball) || row.ball < 0 || row.ball >= count ||
        !Number.isInteger(row.delta) || row.delta < -32768 || row.delta > 32767))) {
    throw new Error("Native frame sizing requires BHD sizes, breed offsets, a small-ball flag and aligned signed-short changes.");
  }
  const sizes = [...spec.baseSizes];
  for (const [area, enabled] of [["head", head], ["feet", feet]]) {
    if (!enabled) continue;
    const enlargement = base[area];
    if (spec.baseSizes.some((size, index) => size !== enlargement.baseSizes[index] ||
        spec.sizeOffsets[index] !== enlargement.sizeOffsets[index])) {
      throw new Error("Native frame sizing and enlargement metadata disagree on original sizes or offsets.");
    }
    for (const id of enlargement.balls) sizes[id] = scaledBhdSize(sizes[id], base[`${area}Stats`].sizePercent);
  }
  const additions = base.balls.slice(count);
  for (const ball of additions) {
    if (!int32(ball.sizeValue) || (ball.sizeReference !== null &&
        (!Number.isInteger(ball.sizeReference) || ball.sizeReference < 0 || ball.sizeReference >= count))) {
      throw new Error("Native frame sizing requires signed 32-bit added sizes and base-ball size references.");
    }
  }
  const frameRadii = prepareNativeLiveFrameSizing(base, { baseDiameters: sizes, scale, fatness });
  const model = {
    ...base, frameRadii, balls: base.balls.map((ball, index) => ({ ...ball, radius: frameRadii[0][index] })),
    sizeStats: { scale, fatness, records: spec.changes.reduce((sum, frame) => sum + frame.length, 0),
      references: additions.filter(ball => ball.sizeReference !== null).length, drawSmallBalls: spec.drawSmallBalls },
  };
  bodyTextureRequests(model);
  return model;
}

function validateHeadRotations(rotations, count) {
  if (!Array.isArray(rotations) || rotations.length !== count ||
      !Array.from(rotations).every(rotation => Array.isArray(rotation) && rotation.length === 3 &&
        [0, 1, 2].every(axis => Number.isInteger(rotation[axis]) && rotation[axis] >= -128 && rotation[axis] <= 128))) {
    throw new Error("Body head rotation requires one yaw/pitch/roll triple from -128 through 128 per frame.");
  }
}

function secondaryFrameModel(base, timeline) {
  bodyTextureRequests(base);
  const count = base.baseBallCount, frames = base.frames.length, spec = base.frameComposition;
  const index = value => Number.isInteger(value) && value >= 0 && value < count;
  const vector = value => Array.isArray(value) && value.length === 3 &&
    [0, 1, 2].every(axis => Number.isInteger(value[axis]) && value[axis] >= -32768 && value[axis] <= 32767);
  if (base.balls.length !== count || !Array.isArray(base.rawFrames) || base.rawFrames.length !== frames ||
      !Array.from(base.rawFrames).every(frame => Array.isArray(frame) && frame.length === count && Array.from(frame).every(vector)) ||
      !Array.isArray(base.sizing?.changes) || base.sizing.changes.length !== frames ||
      !Array.from(base.sizing.changes).every(rows => Array.isArray(rows) && rows.length <= count &&
        Array.from(rows).every(row => row && index(row.ball) && Number.isInteger(row.delta) &&
          row.delta >= -32768 && row.delta <= 32767)) ||
      !spec || !Array.isArray(spec.maxSizeBalls) || new Set(spec.maxSizeBalls).size !== spec.maxSizeBalls.length ||
      !Array.from(base.frameRotations).every(frame => Array.isArray(frame) && frame.length === count &&
        Array.from(frame).every(rotation => Array.isArray(rotation) && rotation.length === 3 &&
          [0, 1, 2].every(axis => Number.isInteger(rotation[axis]) && rotation[axis] >= -128 && rotation[axis] <= 127))) ||
      !Array.from(spec.maxSizeBalls).every(index) || (spec.tongue !== null &&
        (!spec.tongue || !["jaw", "first", "second"].every(key => index(spec.tongue[key])) ||
          new Set([spec.tongue.jaw, spec.tongue.first, spec.tongue.second]).size !== 3))) {
    throw new Error("Secondary composition requires dense raw base frames, size records and explicit native size/tongue metadata.");
  }
  const frameIds = base.resourceFrameIds ?? base.frameIds;
  if (!Array.isArray(timeline) || timeline.length !== frames || !Array.from(timeline).every(slots =>
      Array.isArray(slots) && slots.length <= 5 && Array.from(slots).every(slot => slot &&
        [slot.reference, slot.target].every(value => Number.isInteger(value) && value >= 0 && value < frames) &&
        typeof slot.unrotated === "boolean")) ||
      (frameIds != null && (!Array.isArray(frameIds) || frameIds.length !== frames ||
        !Array.from(frameIds).every(value => Number.isInteger(value) && value >= 0 && value <= 0x7fffffff)))) {
    throw new Error("Secondary composition requires up to five explicit frame pairs per primary frame.");
  }
  const short = value => (value << 16) >> 16;
  const maxima = new Set(spec.maxSizeBalls);
  const tongues = spec.tongue === null ? [] : [spec.tongue.first, spec.tongue.second];
  const rawFrames = [], frameRotations = [], changes = [];
  let applied = 0;
  base.rawFrames.forEach((frame, frameIndex) => {
    const output = { points: frame.map(point => [...point]),
      rotations: base.frameRotations[frameIndex].map(rotation => [...rotation]),
      changes: base.sizing.changes[frameIndex].map(row => ({ ...row })) };
    let primary = { points: frame, rotations: base.frameRotations[frameIndex], changes: base.sizing.changes[frameIndex] };
    for (const slot of timeline[frameIndex]) {
      if ((frameIds?.[slot.reference] ?? slot.reference) === (frameIds?.[slot.target] ?? slot.target)) continue;
      const before = base.rawFrames[slot.reference], after = base.rawFrames[slot.target];
      const sizes = Array(count).fill(0), extra = Array(count).fill(0), original = Array(count).fill(0);
      for (const row of base.sizing.changes[slot.reference]) sizes[row.ball] = (sizes[row.ball] - row.delta) | 0;
      for (const row of base.sizing.changes[slot.target]) sizes[row.ball] = (sizes[row.ball] + row.delta) | 0;
      for (const ball of tongues) extra[ball] = sizes[ball] = Math.max(0, sizes[ball]);
      for (const { ball, delta } of primary.changes) {
        if (maxima.has(ball)) {
          original[ball] = Math.max(0, delta);
          sizes[ball] = Math.max(sizes[ball], original[ball]);
        } else sizes[ball] = (sizes[ball] + delta) | 0;
      }
      for (let ball = 0; ball < count; ball++) {
        let offset = after[ball].map((value, axis) => value - before[ball][axis]);
        if (!slot.unrotated) offset = rotateRawOffset(offset, output.rotations[ball]);
        output.points[ball] = output.points[ball].map((value, axis) => short(value + offset[axis]));
      }
      if (tongues.some(ball => sizes[ball] > 0)) {
        const jaw = spec.tongue.jaw;
        for (const ball of tongues) {
          const originalOffset = primary.points[ball].map((value, axis) => value - primary.points[jaw][axis]);
          let offset = after[ball].map((value, axis) => value - before[jaw][axis]);
          if (!slot.unrotated) offset = rotateRawOffset(offset, output.rotations[jaw]);
          const total = (extra[ball] + original[ball]) | 0;
          if (total > 0) {
            const percent = Math.trunc(Math.imul(extra[ball], 100) / total);
            offset = offset.map((value, axis) =>
              (originalOffset[axis] + Math.trunc(Math.imul(value - originalOffset[axis], percent) / 100)) | 0);
          }
          output.points[ball] = primary.points[jaw].map((value, axis) => short(value + offset[axis]));
          output.rotations[ball] = [...primary.rotations[jaw]];
        }
      }
      output.changes = sizes.flatMap((value, ball) => value === 0 ? [] : [{ ball, delta: short(value) }]);
      // Later native calls reuse the scratch frame as both source and destination.
      primary = output;
      applied++;
    }
    rawFrames.push(output.points);
    frameRotations.push(output.rotations);
    changes.push(output.changes);
  });
  return { ...base, rawFrames, frameRotations, sizing: { ...base.sizing, changes },
    secondaryFrameStats: { applied } };
}

export function prepareBodyModel(base, {
  attachments = false, projections = false, moves = false, head = false, extensions = false, legs = false,
  ears = false, feet = false, sizes = false, scales = false, fatness = 50, age = null, ageAnatomy = false,
  headRotations = null, secondaryFrames = null, actorRotations = null, coordinateTransforms = null,
  nativeAddedPoseMetadata = null, retainUnscaledFrames = false, allowInactiveProjections = false,
  afterAgeAnatomy = null,
} = {}) {
  if (base.nativeShading !== undefined || base.nativeDepthOrder !== undefined || base.frameAddedActivity !== undefined ||
      base.actorRotationFrames !== undefined || base.coordinateTransformFrames !== undefined) {
    throw new Error("Prepare geometry before preparing native shading or depth order.");
  }
  if (actorRotations !== null) {
    validateActorRotationRequests(actorRotations, base.frames.length);
    if (base.motionFrames !== undefined || base.frameGlueBalls !== undefined) {
      throw new Error("Prepared actor rotations cannot be combined with unapplied script motion/glue.");
    }
  }
  if (coordinateTransforms !== null) {
    validateNativeCoordinateTransforms(coordinateTransforms, base.frames.length);
    if (base.motionFrames !== undefined || base.frameGlueBalls !== undefined) {
      throw new Error("Prepared coordinate transforms cannot be combined with unapplied script motion/glue.");
    }
  }
  if (secondaryFrames !== null) {
    if (!sizes || !moves) throw new Error("Secondary frames require native sizing and rotated Move processing.");
    base = secondaryFrameModel(base, secondaryFrames);
  }
  if (typeof ageAnatomy !== "boolean" || (ageAnatomy && age === null)) {
    throw new Error("Partial age anatomy requires an explicit native age and a boolean option.");
  }
  if (age !== null) {
    if (!Number.isInteger(age) || age < 0 || age > 100) throw new Error("Native age must be an integer from 0 through 100.");
    if (!sizes || !scales) throw new Error("Age scales require native frame sizing and a breed scale profile.");
  }
  if (scales && !sizes) throw new Error("Breed default scales require native frame sizing.");
  if (!Number.isInteger(fatness) || fatness < 0 || fatness > 100) {
    throw new Error("Native fatness must be an integer from 0 through 100.");
  }
  if (fatness !== 50 && !sizes) throw new Error("Non-neutral fatness requires native frame sizing.");
  if (ageAnatomy) base = nativeAgeAnatomyModel(base, age);
  if (typeof afterAgeAnatomy === "function") base = afterAgeAnatomy(base);
  if (extensions || legs) base = rawAnatomyModel(base, { extensions, legs });
  if (head) base = rawEnlargementModel(base, "head", extensions || legs ? base.frames : base.rawFrames);
  if (ears) base = rawEarModel(base, head || extensions || legs ? base.frames : base.rawFrames);
  if (feet) base = rawEnlargementModel(base, "feet", ears || head || extensions || legs ? base.frames : base.rawFrames);
  if (head || extensions || legs || ears || feet) {
    base = rawMoveModel(base, { frames: base.frames, rotate: moves });
  } else if (moves || ageAnatomy) {
    base = rawMoveModel(base, { rotate: moves });
  }
  let model = projectBodyModel(base, { attachments, projections, nativeAddedPoseMetadata, allowInactiveProjections });
  if (retainUnscaledFrames) model = { ...model, unscaledFrames: model.frames };
  if (headRotations !== null) {
    bodyTextureRequests(model);
    model = prepareNativeLiveHeadRotationModel(model, headRotations);
  }
  if (model.horseHair && model.frames.length > 0) {
    const sim = createHorseHairState(model.horseHair, model.frames[0]);
    if (sim) {
      const nextFrames = model.frames.map((frame, idx) => {
        const res = stepHorseHairState(model.horseHair, sim, frame, { steps: idx === 0 ? 12 : 1 });
        if (!res.positions.size) return frame;
        const copy = frame.slice();
        for (const [ball, pos] of res.positions) {
          if (ball >= 0 && ball < copy.length) copy[ball] = pos;
        }
        return copy;
      });
      model = { ...model, frames: nextFrames };
    }
  }
  if (actorRotations !== null) actorRotations = actorRotations.map((rotation, frame) =>
    resolveActorRotation(model, rotation, model.frameRotations[frame]));
  if (scales) model = nativeScaleModel(model, age, actorRotations, coordinateTransforms);
  else if (actorRotations !== null || coordinateTransforms !== null) model = {
    ...model, frames: prepareNativeLiveCoordinateTransform(model, { actorRotations, coordinateTransforms }),
  };
  if (actorRotations !== null) model = { ...model, actorRotationFrames: actorRotations.map(rotation => ({ ...rotation })) };
  if (coordinateTransforms !== null) model = { ...model, coordinateTransformFrames: coordinateTransforms.map(transform => ({
    scaleOffsets: transform.scaleOffsets.slice(), auxiliaryRotation: { ...transform.auxiliaryRotation },
  })) };
  if (sizes) model = nativeFrameSizeModel(model, { head, feet, scale: scales ? model.scaleStats.balls : 256, fatness });
  if (!head && !extensions && !legs && !ears && !feet && !sizes && headRotations === null &&
      actorRotations === null && coordinateTransforms === null) return model;
  return {
    ...model,
    limitations: [
      ...(secondaryFrames !== null ? [
        "Explicit secondary frame pairs compose raw positions and size records before anatomy, Move and attachments.",
        "Frame pairs are caller-selected snapshots; secondary script scheduling and live world-look commands remain disabled.",
      ] : []),
      ...(headRotations !== null ? [
        "Explicit head angles rotate native head members around the neck after projections/attachments and before scale.",
        "Matching head texture bases are rotated after raw animation bases. Eye targeting and automatic head tracking are not simulated.",
      ] : []),
      ...(actorRotations !== null ? [
        "Explicit actor yaw/pitch/roll and resolved tilt rotate scaled coordinates before signed-short storage.",
        "Coats, eye bases and paintballs use the same post-head actor rotation. Auto tilt uses the native raw reference ball; automatic playback is not inferred.",
      ] : []),
      ...(coordinateTransforms !== null ? [
        "Per-axis point-scale offsets and auxiliary rotations affect coordinates before primary actor rotation and final short storage.",
        "Radii and coat, eye and paint direction bases do not receive these coordinate-only modifiers.",
      ] : []),
      extensions
        ? "Body and face extensions use pose-derived directions and native fixed ball lists before head enlargement and Move."
        : "Body and face extension are off.",
      legs
        ? "Static leg extension runs between body and face, rebuilds native limb chains and translates torso points from joint midpoints."
        : "Static leg extension is off.",
      ...(head ? [
        "Head spacing uses the native species pivot and head-area membership before Move, Project Ball and attachments.",
        "Head size scaling applies to BHD sizes before breed offsets.",
      ] : ["Head enlargement is off."]),
      ears ? "Ear extension uses native sequential base-point projections after head enlargement." : "Ear extension is off.",
      feet
        ? "Feet spacing uses fixed toe/paw pairs; BHD sizing follows hand/foot body areas before breed offsets. Both precede Move."
        : "Feet enlargement is off.",
      moves ? "Move uses raw reference-ball rotations." : "Move still uses prototype fixed XYZ shifts after the enabled anatomical stages.",
      projections ? "Project Ball uses its two native passes around attachment construction." : "Project Ball is off.",
      attachments ? "Group-0 attachments use raw parent offsets; inactive groups remain hidden." : "Added balls are excluded.",
      sizes
        ? `Native frame sizing uses BDT deltas, referenced added sizes and integer radii clamped to 0..64 at ball scale ${model.sizeStats.scale}/256.`
        : "Native frame sizing is off; preview radii remain static approximations.",
      ...(sizes ? [
        scales
          ? `Breed points use signed fixed-point scale ${model.scaleStats.points}/256 after attachments and both Project Ball passes; inactive groups remain hidden.`
          : "Breed default scales are off; point and ball factors remain neutral (256/256).",
        `Native fatness is ${fatness}/100 (50 is neutral); Thin/Fat offsets precede frame deltas and radius conversion.`,
        "Referenced added balls inherit the base radius but ignore their own Thin/Fat offset. Full anatomical growth, biorhythms and eye-expression offsets are not simulated.",
        ...(age !== null ? [
          ageAnatomy
            ? "Partial age anatomy: base size offsets and enabled body/face, leg, head, ear and feet stages are blended before geometry and sizing."
            : "Age scales only: native age interpolation and early scale offsets apply, but adult anatomy, coats, attachments and Thin/Fat tables are retained.",
          ...(ageAnatomy ? [
            "Age-dependent Thin/Fat tables are blended before fatness adjustment. Age Move matches target/reference pairs, retaining unmatched rows at full strength.",
            ...(model.ageAnatomyStats.moves.juvenileOnly ? [
              `${model.ageAnatomyStats.moves.juvenileOnly} juvenile-only Move rows remain active even at age 100; this profile can differ from the adult template at that age.`,
            ] : []),
            "Age Project Ball compares row positions, blends matching endpoints and fades unmatched rows toward 100%; its checkbox still controls both projection passes.",
            ...(model.ageAnatomyStats.projections.mismatched.length ? [
              `Project Ball endpoint mismatch in source rows ${model.ageAnatomyStats.projections.mismatched.map(index => index + 1).join(", ")}: juvenile rows are ignored; adult endpoints fade toward 100% as in the original engine.`,
            ] : []),
            "Age added balls retain the adult inventory and styling, flatten parent chains, and blend offsets, own sizes and fuzz when list counts agree. Ball fuzz rendering requires the native surface pass.",
            ...(!model.ageAnatomyStats.added.compatible ? [
              `Added-ball list count mismatch (${model.ageAnatomyStats.added.adultCount} adult, ${model.ageAnatomyStats.added.juvenileCount} juvenile): native fallback retains all adult added parameters.`,
            ] : []),
            ...(model.ageAnatomyStats.added.flattened ? [
              `${model.ageAnatomyStats.added.flattened} added parent chains use native flattened offsets before rotation; this can differ from older chained-offset profiles even at age 100.`,
            ] : []),
            "Adult added-ball parents, groups, size references, coats and whisker connections are retained; referenced added radii combine blended base radii and blended own sizes.",
            "Early-age offsets affect scale factors only, not anatomical fields. This is not full kitten/puppy rendering.",
          ] : []),
          "Native age is an internal value, not calendar days. Genetic variation and other actor scale channels remain excluded.",
        ] : ["Age-dependent scales and other actor scale channels are not applied."]),
      ] : []),
      "Dynamic leg adjustments, full anatomical growth and automatic actor/head tracking remain unimplemented.",
      "Whiskers follow their animated root/tip points, use tip colors and draw with their root; tip circles and textures are suppressed. Native random twitch is not simulated.",
      sizes
        ? "Native radius arithmetic is reconstructed; depth sorting remains approximate. Native ball coverage/fuzz and paintballs require their surface passes."
        : "Final radius conversion, added-ball size offsets and depth sorting remain approximate. Native ball coverage/fuzz and paintballs require sizing and their surface passes.",
    ],
  };
}

function projectBodyModel(base, { attachments, projections, nativeAddedPoseMetadata, allowInactiveProjections = false }) {
  if (!projections) return attachments ? rawAttachmentModel(base, nativeAddedPoseMetadata) : base;
  bodyTextureRequests(base);
  if (base.balls.length !== base.baseBallCount || !Array.isArray(base.attachments?.balls) ||
      !Array.isArray(base.projections) || base.projections.length > 512) {
    throw new Error("Project Ball requires a base-only model, attachment metadata and at most 512 rules.");
  }
  const balls = [...base.balls, ...base.attachments.balls];
  validateProjectRows(base.projections, balls.length);
  const baseRules = [], addedRules = [];
  for (const row of base.projections) {
    if (row.anchor < base.baseBallCount && row.target < base.baseBallCount) {
      baseRules.push(row);
    } else {
      if (!allowInactiveProjections && attachments &&
          [row.anchor, row.target].some(id => id >= base.baseBallCount && balls[id].addGroup !== 0)) {
        throw new Error("Project Ball involving inactive attachment groups is not supported.");
      }
      addedRules.push(row);
    }
  }
  const nativeBase = base.baseBallCount === 67 && ["cat", "dog"].includes(base.species);
  const frames = nativeBase ? prepareNativeLiveBaseProjectFrames(base.species, base.frames, baseRules)
    : base.frames.map(frame => frame.map(point => {
    if (point.some(value => !Number.isInteger(value) || value < -32768 || value > 32767)) {
      throw new Error("Project Ball requires signed 16-bit input coordinates.");
    }
    return [...point];
  }));
  if (!nativeBase) frames.forEach(frame => projectFrame(frame, baseRules));
  let model = { ...base, frames };
  if (attachments) {
    model = rawAttachmentModel(model, nativeAddedPoseMetadata);
    model.frames = prepareNativeLiveAddedProjectFrames(base.baseBallCount, model.frames, addedRules);
  }
  return {
    ...model,
    projectionStats: { base: baseRules.length, added: attachments ? addedRules.length : 0,
      excluded: attachments ? 0 : addedRules.length },
    limitations: [
      "Project Ball runs in native row order: base-only rules before attachments, then rules involving added balls.",
      attachments
        ? "Group-0 attachments use rotated parent offsets; later projections do not rebuild their children."
        : `${addedRules.length} added-ball projection rules are excluded because attachments are off.`,
      "Projection changes XYZ only, not sizes, rotation bytes, visibility or textures.",
      base.moveStats ? "Move offsets use raw reference-ball rotations before projection." : "Move offsets remain fixed XYZ prototype shifts.",
      "Anatomical enlargement and extension stages are off; dynamic actor/head adjustments remain unimplemented.",
      "Breed radii still use the prototype decoder; native ball coverage/fuzz requires sizing and the surface pass. Paintballs are unsupported.",
    ],
  };
}

function canvasSurface({ data, width, height }) {
  const image = new OffscreenCanvas(width, height), target = image.getContext("2d");
  if (!target) throw new Error("Canvas 2D is required for native surfaces.");
  target.putImageData(new ImageData(data, width, height), 0, 0);
  return image;
}

export class BaseTexturePreview {
  constructor(model, pixels, { eyelids = null, gaze = null, eyeBallStates = null,
    fur = null, lineFur = null, paintballs = false, ballViewport = null, lineViewport = null,
    nativeWhiskers = false, whiskerViewport = null, whiskerTwitchFrames = null,
    preparedGeometryCache = null, texturedIrises = false, transparentIndex = null, textureHistory = null } = {}) {
    if (preparedGeometryCache !== null &&
        (typeof preparedGeometryCache?.get !== "function" || typeof preparedGeometryCache?.dispose !== "function")) {
      throw new Error("Prepared geometry caching requires a synchronous disposable frame cache.");
    }
    this.preparedGeometryCache = preparedGeometryCache;
    this.transparentIndex = transparentIndex;
    this.disposed = false;
    if (eyeBallStates !== null) {
      if (eyelids !== null || gaze !== null) {
        throw new Error("BallState eye playback cannot be combined with explicit eyelid or gaze settings.");
      }
      if (!Array.isArray(eyeBallStates) || eyeBallStates.length !== model.frames.length) {
        throw new Error("BallState eye playback requires one complete state snapshot per geometry frame.");
      }
      const looks = Array.from(eyeBallStates, state => readNativeLookState(state));
      eyelids = looks.map(look => look.eyelids);
      gaze = looks.map(look => look.gaze);
    }
    if (model.nativeDepthOrder !== undefined) {
      if (fur === null || eyelids === null || (model.lines.length && lineFur === null)) {
        throw new Error("Prepared depth order requires native ball/line surfaces and the eye pass.");
      }
      const frames = model.nativeDepthOrder?.frames;
      const activeCount = model.nativeDepthOrder?.activeCount;
      const activeCounts = model.nativeDepthOrder?.activeCounts;
      const validCount = count => Number.isInteger(count) && count >= model.baseBallCount && count <= model.balls.length;
      if ((activeCounts === undefined ? !validCount(activeCount) :
          activeCount !== undefined || !Array.isArray(activeCounts) || activeCounts.length !== model.frames.length ||
          !Array.from(activeCounts).every(validCount)) ||
          !Array.isArray(frames) || frames.length !== model.frames.length) {
        throw new Error("Prepared depth order requires a complete ball permutation for every geometry frame.");
      }
      Array.from(frames).forEach(order => validateNativeDepthOrder(order, model.balls.length));
    }
    if (model.nativeShading !== undefined && (fur === null || (model.lines.length && lineFur === null))) {
      throw new Error("Native shaded materials require native ball and connecting-line surfaces.");
    }
    if (typeof paintballs !== "boolean" || (paintballs && fur === null)) {
      throw new Error("Paintball rendering requires native ball surfaces and an explicit boolean option.");
    }
    if (fur !== null && (!(fur instanceof NativeFuzzLookup) || !model.frameRadii)) {
      throw new Error("Native ball fur requires native frame sizing and an initialized fuzz lookup.");
    }
    this.fur = fur;
    if (lineFur !== null && (!(lineFur instanceof NativeLineFuzzLookup) || !model.frameRadii)) {
      throw new Error("Native line fur requires native frame sizing and an initialized line-fuzz lookup.");
    }
    this.lineFur = lineFur;
    this.lineSurfaces = null;
    this.lastLineFrame = -1;
    this.lastLineAngle = null;
    this.lastLineTextured = null;
    if (typeof nativeWhiskers !== "boolean" || (nativeWhiskers && !model.frameRadii) ||
        (whiskerViewport !== null && !nativeWhiskers)) {
      throw new Error("Native whiskers require an explicit boolean option and native frame sizing; their viewport requires the native pass.");
    }
    this.nativeWhiskers = nativeWhiskers;
    this.whiskerTwitchFrames = null;
    if (whiskerTwitchFrames !== null) {
      const count = validateWhiskers(model).length;
      if (!nativeWhiskers || !Array.isArray(whiskerTwitchFrames) || whiskerTwitchFrames.length !== model.frames.length ||
          !Array.from(whiskerTwitchFrames).every(row => row &&
            Object.hasOwn(row, "counter") !== Object.hasOwn(row, "ballState") &&
            (Object.hasOwn(row, "ballState") || signed32(row.counter)) && Array.isArray(row.samples) &&
            row.samples.length === count && Array.from(row.samples).every(sample =>
              sample === null || Number.isInteger(sample) && sample >= 0 && sample <= 32767))) {
        throw new Error("Native whisker twitch frames require the native pass, one BallState or signed counter per frame and one null/raw sample per connection.");
      }
      this.whiskerTwitchFrames = whiskerTwitchFrames.map(row => ({
        counter: Object.hasOwn(row, "ballState") ? readNativeWhiskerCounter(row.ballState) : row.counter,
        samples: row.samples.slice(),
      }));
    }
    this.whiskerSurfaces = null;
    this.lastWhiskerFrame = -1;
    this.whiskerViewport = null;
    if (whiskerViewport !== null) {
      nativeViewportContains(whiskerViewport, whiskerViewport);
      this.whiskerViewport = { left: whiskerViewport.left, top: whiskerViewport.top,
        right: whiskerViewport.right, bottom: whiskerViewport.bottom };
    }
    this.surfaces = null;
    this.lastSurfaceFrame = -1;
    this.lastSurfaceTextured = null;
    if (gaze !== null && eyelids === null) throw new Error("Iris gaze requires the native eyelid/eye pass.");
    if (Array.isArray(gaze)) {
      if (gaze.length !== model.frames.length) throw new Error("Iris gaze timeline must match the body frame count.");
      for (const frame of gaze) {
        if (frame == null) throw new Error("Iris gaze timeline requires an explicit mode for every frame.");
        irisGazeOffset([0, 0], frame);
      }
    } else {
      irisGazeOffset([0, 0], gaze);
    }
    const requests = bodyTextureRequests(model, {
      lineCoats: lineFur !== null, paintballs, eyePass: eyelids !== null, texturedIrises,
    });
    const dimensions = new Map();
    for (const [key, request] of requests) {
      if (!pixels.has(key)) throw new Error(`Missing required body texture ${key}`);
      if (model.nativeShading !== undefined) {
        const source = pixels.get(key);
        validateTextureSource(source);
        const previous = dimensions.get(request.index);
        if (previous && (previous.width !== source.width || previous.height !== source.height)) {
          throw new Error("Shaded remaps must retain the original texture dimensions.");
        }
        dimensions.set(request.index, source);
      }
    }
    this.model = model;
    if ((ballViewport !== null || lineViewport !== null || nativeWhiskers) &&
        (model.motionFrames !== undefined || model.frameGlueBalls !== undefined ||
        !Array.from(model.frames).every(frame => Array.isArray(frame) && Array.from(frame).every(point =>
          Array.isArray(point) && Array.from(point).every(value =>
            Number.isInteger(value) && value >= -32768 && value <= 32767))))) {
      throw new Error("Body viewports and native whiskers require signed-short geometry without unapplied motion/glue.");
    }
    this.ballAdmission = null;
    if (ballViewport !== null) {
      const viewport = { left: ballViewport.left, top: ballViewport.top, right: ballViewport.right, bottom: ballViewport.bottom };
      nativeViewportContains(viewport, viewport);
      if (fur === null) throw new Error("Body ball viewport requires native ball surfaces.");
      this.ballAdmission = model.frames.map((points, frame) => points.map(([x, y], index) => {
        const ball = model.nativeShading?.frames[frame].balls[index] ?? model.balls[index];
        const { extent } = nativeBallSize(model.frameRadii[frame][index], ball.fuzz, ball.outline);
        const half = Math.trunc(extent / 2);
        return extent > 0 && nativeViewportContains({
          left: x - half, top: y - half, right: x - half + extent, bottom: y - half + extent,
        }, viewport);
      }));
    }
    this.lineViewport = null;
    if (lineViewport !== null) {
      nativeLineViewport(lineViewport);
      if (lineFur === null) throw new Error("Body line viewport requires native line surfaces.");
      this.lineViewport = { left: lineViewport.left, top: lineViewport.top, right: lineViewport.right, bottom: lineViewport.bottom };
      for (const material of model.nativeShading?.frames ?? [model]) {
        for (const line of material.lines) nativeLineViewport(this.lineViewport, line.fuzz);
      }
    }
    this.lineTextureFrames = model.frames.map(() => new Map());
    if (lineFur !== null) {
      this.lineTextureFrames.forEach((sources, frame) => {
        const material = model.nativeShading?.frames[frame] ?? model;
        material.lines.forEach((line, index) => {
          const ball = lineTextureBall({ ...model, balls: material.balls }, line,
            model.frameAddedActivity === undefined ? null : frame);
          if (!ball) return;
          const source = pixels.get(`${ball.texture}:${ball.colorIndex}`);
          validateTextureSource(source);
          sources.set(index, source);
        });
      });
    }
    this.lineTextures = this.lineTextureFrames[0];
    this.traces = new Map();
    this.images = new Map();
    this.lastFrame = -1;
    const headMembers = new Set(model.headRotationBalls ?? []);
    this.eyelids = null;
    this.eyeImages = null;
    this.eyeBases = null;
    this.lastEyeFrame = -1;
    this.lastEyeTextured = null;
    if (eyelids !== null) {
      const eyes = model.eyes;
      if (!model.frameRadii || !eyes || !["left", "right"].every(side => eyes[side] &&
          [eyes[side].ball, eyes[side].iris].every(id => Number.isInteger(id) && id >= 0 && id < model.baseBallCount) &&
          [eyes[side].color, eyes[side].irisColor].every(color => typeof color === "string" && /^#[0-9a-f]{6}$/i.test(color))) ||
          typeof eyes.lidColor !== "string" || !/^#[0-9a-f]{6}$/i.test(eyes.lidColor) ||
          new Set([eyes.left.ball, eyes.left.iris, eyes.right.ball, eyes.right.iris]).size !== 4) {
        throw new Error("Eyelid rendering requires native frame sizing and valid eye/iris metadata.");
      }
      if (model.motionFrames?.some(frame => frame.yaw !== 0)) {
        throw new Error("Eyelid rendering does not yet support global actor yaw.");
      }
      const states = Array.isArray(eyelids) ? eyelids : model.frames.map(() => eyelids);
      if (states.length !== model.frames.length) throw new Error("Eyelid timeline must match the body frame count.");
      const poses = model.frameRotations.map((rotations, frame) => eyelidPose(states[frame],
        rotations[eyes.left.ball], rotations[eyes.right.ball],
        headMembers.has(eyes.left.ball) ? model.headRotationFrames[frame] : null,
        headMembers.has(eyes.right.ball) ? model.headRotationFrames[frame] : null,
        model.actorRotationFrames?.[frame] ?? null));
      const offsets = [];
      for (let frame = 0; frame < model.frames.length; frame++) {
        const pair = {};
        for (const side of ["left", "right"]) {
          const { ball, iris } = eyes[side];
          pair[side] = irisGazeOffset([0, 1].map(axis =>
            model.frames[frame][iris][axis] - model.frames[frame][ball][axis]), Array.isArray(gaze) ? gaze[frame] : gaze);
          const radius = model.frameRadii[frame][ball];
          if (radius) irisPosition(radius, pair[side], poses[frame][side]);
        }
        offsets.push(pair);
      }
      this.eyelids = { eyes, poses, offsets };
    }
    model.balls.forEach((ball, index) => {
      const nativeSizes = fur ? model.frameRadii.map((frame, id) => {
        const size = nativeBallSize(ballActiveAtFrame(model, index, id) ? frame[index] : 0, ball.fuzz, ball.outline);
        // The pen turns before clipping. Only an actual draw can wrap the accumulated angles.
        if (this.ballAdmission?.[id][index] === false) size.samplesTexture = false;
        return size;
      }) : null;
      const diameters = nativeSizes ? nativeSizes.map(size => size.diameter)
        : model.frameRadii?.map((frame, id) => frame[index] === 0 || !ballActiveAtFrame(model, index, id)
          ? 0 : Math.max(1, Math.round(frame[index] * BODY_SCALE * 2)));
      if (fur) nativeBallMaterial(ball.outline, ball.outlineColor, model.palette);
      if (fur && (typeof ball.color !== "string" || !/^#[0-9a-f]{6}$/i.test(ball.color))) {
        throw new Error("Native ball fur requires hexadecimal ball colors.");
      }
      if (!ball.visible || ball.whiskerTip ||
          (!texturedIrises && this.eyelids && [this.eyelids.eyes.left.iris, this.eyelids.eyes.right.iris].includes(index)) ||
          (diameters ? !diameters.some(value => value > 0) : ball.radius === 0) ||
          ball.texture < 0 || ball.colorIndex < 10 || ball.colorIndex >= 150) return;
      const sources = model.frames.map((_, frame) => {
        if (!ballActiveAtFrame(model, index, frame)) return null;
        const colorIndex = model.nativeShading?.frames[frame].balls[index].colorIndex ?? ball.colorIndex;
        const source = pixels.get(`${ball.texture}:${colorIndex}`);
        validateTextureSource(source);
        return source;
      });
      const source = sources.find(candidate => candidate !== null);
      if (sources.some(candidate => candidate !== null && (candidate.width !== source.width || candidate.height !== source.height ||
          candidate.surfaceWidth !== source.surfaceWidth || candidate.surfaceHeight !== source.surfaceHeight))) {
        throw new Error("Per-frame ball remaps must retain the original texture dimensions.");
      }
      const diameter = diameters ? diameters[0] : Math.max(1, Math.round(ball.radius * BODY_SCALE * 2));
      // With no angle pointer the pen samples the center and adds no motion to paint textures.
      const trace = ball.noTextureRotate
        ? model.frames.map(() => ({ horizontal: 0, vertical: 0, deltaX: 0, deltaY: 0 }))
        : rawOrientationTrace(model.frameRotations.map(frame => frame[index]),
        source.width, source.height, diameters || diameter,
        headMembers.has(index) ? model.headRotationFrames : null, nativeSizes?.map(size => size.samplesTexture) ?? null,
        model.actorRotationFrames ?? null, null, textureHistory ? (textureHistory.balls[index] ??= {}) : null,
        source.surfaceWidth, source.surfaceHeight);
      // Sources were validated above. Check the window without copying a
      // texture for every ball before the native surface pass samples it.
      optionalTexturePlacement(source.width, source.height, diameters ? diameters.find(value => value > 0) : diameter,
        0, 0, source.surfaceWidth, source.surfaceHeight);
      this.traces.set(index, { source, sources, diameter, diameters, trace });
    });
    this.paintballModel = paintballs ? paintballDispatchModel(model, this.eyelids !== null) : null;
    this.paintballs = paintballs ? preparePaintballRendering(this.paintballModel, pixels, this.traces, 0,
      this.ballAdmission, textureHistory?.paint) : null;
    this.paintballPixels = paintballs ? pixels : null;
    this.paintballAngle = 0;
    this.paintballStats = null;
  }

  dispose() {
    if (this.disposed) return;
    this.preparedGeometryCache?.dispose();
    this.disposed = true;
  }

  draw(context, frame, textured = true, {
    clear = true, x = context.canvas.width / 2, y = context.canvas.height - 45,
    angle = 0, viewScale = BODY_SCALE, shadow = true, surface = canvasSurface,
    attachedBalls = null, onAttachment = null, beforeBalls = null,
  } = {}) {
    if (this.disposed) throw new Error("Cannot draw a disposed body preview.");
    if (![x, y, angle, viewScale].every(Number.isFinite) || viewScale <= 0 || viewScale > 4) {
      throw new Error("Body display placement requires finite coordinates and a view scale above 0 through 4.");
    }
    if (!Number.isInteger(frame) || frame < 0 || frame >= this.model.frames.length) {
      throw new Error("Body preview frame is out of range.");
    }
    if (this.eyelids && angle !== 0) throw new Error("Eyelid rendering requires the neutral preview camera.");
    if (this.ballAdmission !== null && angle !== 0) {
      throw new Error("Body ball viewport requires the prepared neutral preview camera.");
    }
    if (this.lineViewport !== null && angle !== 0) {
      throw new Error("Body line viewport requires the prepared neutral preview camera.");
    }
    if (this.nativeWhiskers && angle !== 0) {
      throw new Error("Native whiskers require the prepared neutral preview camera.");
    }
    if ((this.model.nativeShading || this.model.nativeDepthOrder) && angle !== 0) {
      throw new Error("Native shading and depth order require the prepared neutral preview camera.");
    }
    if (this.paintballs && this.paintballAngle !== angle) {
      this.paintballs = preparePaintballRendering(this.paintballModel, this.paintballPixels, this.traces, angle, this.ballAdmission);
      this.paintballAngle = angle;
      this.lastSurfaceFrame = -1;
    }
    const material = this.model.nativeShading?.frames[frame] ?? this.model;
    const useCache = this.preparedGeometryCache !== null;
    const cached = useCache ? this.preparedGeometryCache.get(frame) : null;
    const framePoints = useCache ? cached.points : this.model.frames[frame];
    const radii = useCache ? cached.radii : this.model.frameRadii?.[frame];
    const balls = radii || this.model.nativeColorState || this.transparentIndex !== null ? material.balls.map((ball, index) => {
      const drawn = { ...ball, radius: radii?.[index] ?? ball.radius };
      // Both whisker passes use the tip color stored by the LNZ reader, independent of depth.
      if (ball.whiskerTip) {
        const tip = this.model.balls[index];
        drawn.color = tip.whiskerColor ?? tip.color;
        drawn.whiskerTransparent = this.transparentIndex !== null &&
          (tip.whiskerColorIndex ?? tip.colorIndex) === this.transparentIndex;
      }
      return drawn;
    }) : material.balls;
    const drawFrames = useCache ? this.model.frames.slice() : this.model.frames;
    if (useCache) drawFrames[frame] = framePoints;
    const frameModel = { ...this.model, balls, lines: material.lines, frames: drawFrames };
    if (this.nativeWhiskers && this.lastWhiskerFrame !== frame) {
      const points = framePoints, surfaces = new Map();
      const irises = new Set(this.eyelids ? ["left", "right"].map(side => this.eyelids.eyes[side].iris) : []);
      validateWhiskers(this.model).forEach(({ start, end }, index) => {
        const tip = balls[end];
        const inactive = this.model.frameAddedActivity === undefined
          ? tip.addGroup !== undefined && tip.addGroup !== 0 : !ballActiveAtFrame(this.model, end, frame);
        if (!ballVisibleAtFrame(this.model, start, frame) || !radii[start] ||
            this.model.balls[start].whiskerTip || irises.has(start) ||
            inactive || this.ballAdmission?.[frame][start] === false) return;
        const [ax, ay] = points[start], [bx, by] = points[end];
        const twitch = this.whiskerTwitchFrames?.[frame];
        const result = rasterNativeWhisker({ a: { x: ax, y: ay }, b: { x: bx, y: by },
          color: tip.color, transparent: tip.whiskerTransparent, viewport: this.whiskerViewport,
          twitch: twitch ? { counter: twitch.counter, nextRandom: () => {
            const sample = twitch.samples[index];
            if (sample === null) throw new Error(`Missing native whisker random sample at frame ${frame}, connection ${index}.`);
            return sample;
          } } : null });
        if (result === null) { surfaces.set(index, null); return; }
        surfaces.set(index, { image: surface(result), offsetX: result.offsetX, offsetY: result.offsetY });
      });
      this.whiskerSurfaces = surfaces;
      this.lastWhiskerFrame = frame;
    }
    if (this.lineFur && (this.lastLineFrame !== frame || this.lastLineAngle !== angle || this.lastLineTextured !== textured)) {
      const points = projectModel(frameModel, 0, angle, 1, frame);
      const surfaces = new Map();
      material.lines.forEach((line, index) => {
        if (ballVisibleAtFrame(this.model, line.start, frame) && ballVisibleAtFrame(this.model, line.end, frame)) surfaces.set(index, null);
      });
      const irises = new Set(this.eyelids ? ["left", "right"].map(side => this.eyelids.eyes[side].iris) : []);
      const sequence = modelDrawSequence(frameModel, points, { frame, irises,
        ballOrder: this.model.nativeDepthOrder?.frames[frame] ?? null });
      for (const { kind, line, index } of sequence) {
        if (kind !== "line") continue;
        const a = { x: Math.trunc(points[line.start].x), y: Math.trunc(points[line.start].y) };
        const b = { x: Math.trunc(points[line.end].x), y: Math.trunc(points[line.end].y) };
        const result = rasterNativeLine({ ...line, a, b, lookup: this.lineFur,
          transparentIndex: this.transparentIndex,
          viewport: this.lineViewport,
          source: textured ? this.lineTextureFrames[frame].get(index) ?? null : null,
          skipOversizedTexture: true,
          outline: line.extra?.[0] ?? -2,
          startRadius: radii[line.start], endRadius: radii[line.end] });
        if (result === null) continue;
        surfaces.set(index, { image: surface(result), placement: result.placement,
          offsetX: result.offsetX + a.x - points[line.start].x,
          offsetY: result.offsetY + a.y - points[line.start].y });
      }
      this.lineSurfaces = surfaces;
      this.lastLineFrame = frame;
      this.lastLineAngle = angle;
      this.lastLineTextured = textured;
    }
    if (this.fur && (this.lastSurfaceFrame !== frame || this.lastSurfaceTextured !== textured)) {
      const surfaces = new Map();
      const eyeBases = new Map();
      const eyeColors = new Map(this.eyelids ? ["left", "right"].map(side =>
        [this.eyelids.eyes[side].ball, this.eyelids.eyes[side].color]) : []);
      const paintballStats = { markings: 0, pixels: 0 };
      material.balls.forEach((ball, index) => {
        const radius = radii[index];
        if (!ballVisibleAtFrame(this.model, index, frame) || ball.whiskerTip || radius === 0) return;
        if (this.ballAdmission?.[frame][index] === false) {
          surfaces.set(index, null);
          return;
        }
        const texture = textured ? this.traces.get(index) : null;
        const marks = this.paintballs?.byBall.get(index) ?? [];
        const result = rasterNativeBall({ radius, fuzz: ball.fuzz, color: eyeColors.get(index) ?? ball.color, lookup: this.fur,
          paintParent: marks.length > 0,
          transparentIndex: this.transparentIndex, colorIndex: ball.colorIndex, outlineColorIndex: ball.outlineColorIndex,
          outline: ball.outline, outlineColor: ball.outlineColor, palette: this.model.palette,
          source: texture?.sources[frame] ?? null, horizontal: texture?.trace[frame].horizontal ?? 0,
          vertical: texture?.trace[frame].vertical ?? 0 });
        for (let i = marks.length - 1; i >= 0; i--) {
          const id = marks[i], state = this.paintballs.frames[frame][id];
          if (!state) continue;
          const paint = rasterNativePaintball({ parent: { ...ball, radius }, geometry: state.geometry,
            transparentIndex: this.transparentIndex,
            mark: this.paintballs.rowFrames[frame][id], lookup: this.fur,
            source: textured ? this.paintballs.sourceFrames[frame].get(id) ?? null : null,
            horizontal: state.horizontal, vertical: state.vertical });
          if (!paint) continue;
          if (paint.width !== result.width || paint.height !== result.height ||
              paint.offsetX !== result.offsetX || paint.offsetY !== result.offsetY) {
            throw new Error("Paintball surface does not match its prepared parent.");
          }
          for (let at = 0; at < paint.data.length; at += 4) {
            if (paint.data[at + 3]) result.data.set(paint.data.subarray(at, at + 4), at);
          }
          if (paint.paintedPixels) paintballStats.markings++;
          paintballStats.pixels += paint.paintedPixels;
        }
        if (eyeColors.has(index)) eyeBases.set(index, result);
        surfaces.set(index, { image: surface(result), offsetX: result.offsetX, offsetY: result.offsetY });
      });
      this.surfaces = surfaces;
      this.eyeBases = eyeBases;
      this.lastSurfaceFrame = frame;
      this.lastSurfaceTextured = textured;
      this.paintballStats = this.paintballs ? paintballStats : null;
    }
    if (this.eyelids && (this.lastEyeFrame !== frame || (this.fur && this.lastEyeTextured !== textured))) {
      const images = new Map();
      const { eyes, poses, offsets } = this.eyelids;
      for (const side of ["left", "right"]) {
        const { ball, iris, color, irisColor } = eyes[side];
        const radius = radii[ball];
        let image = null;
        let placement = {};
        if (radius && this.model.balls[ball].visible && !this.model.balls[ball].whiskerTip &&
            this.ballAdmission?.[frame][ball] !== false) {
          const input = {
            radius, irisRadius: this.model.balls[iris].visible ? radii[iris] : 0,
            offset: offsets[frame][side],
            pose: poses[frame][side], eyeColor: color, irisColor, lidColor: eyes.lidColor,
          };
          const parentSurface = this.fur ? this.eyeBases.get(ball) : null;
          const texture = textured ? this.traces.get(iris) : null;
          if (this.fur && !parentSurface) throw new Error("Missing prepared native eye surface.");
          const result = this.fur ? rasterNativeEye({
            eye: { ...this.model.balls[ball], radius, color },
            iris: { ...this.model.balls[iris], radius: input.irisRadius, color: irisColor },
            offset: input.offset, pose: input.pose, lidColor: input.lidColor, lookup: this.fur,
            parentSurface, transparentIndex: this.transparentIndex, lidColorIndex: eyes.colorIndex,
            irisSource: texture?.sources[frame] ?? null, irisHorizontal: texture?.trace[frame].horizontal ?? 0,
            irisVertical: texture?.trace[frame].vertical ?? 0,
          }) : rasterEye(input);
          if (this.fur) placement = { offsetX: result.offsetX, offsetY: result.offsetY };
          image = surface(result);
        }
        images.set(ball, { image, iris, ...placement });
      }
      this.eyeImages = images;
      this.lastEyeFrame = frame;
      this.lastEyeTextured = textured;
    }
    if (!this.fur && this.lastFrame !== frame && textured) {
      const images = new Map();
      for (const [index, { source, diameter: fixedDiameter, diameters, trace }] of this.traces) {
        const diameter = diameters ? diameters[frame] : fixedDiameter;
        if (diameter === 0) continue;
        const state = trace[frame];
        if (state.placement === null || diameter > (source.surfaceWidth ?? 256) || diameter > (source.surfaceHeight ?? 256)) continue;
        const result = sampleTexture(source, diameter, state.horizontal, state.vertical);
        const canvas = new OffscreenCanvas(diameter, diameter);
        const target = canvas.getContext("2d");
        if (!target) throw new Error("Canvas 2D is required for body textures.");
        target.putImageData(new ImageData(result.data, diameter, diameter), 0, 0);
        images.set(index, canvas);
      }
      this.images = images;
      this.lastFrame = frame;
    }
    if (clear) context.clearRect(0, 0, context.canvas.width, context.canvas.height);
    const explicitFrame = Boolean(this.model.motionFrames) || this.model.frameAddedActivity !== undefined;
    const model = { ...frameModel, frames: explicitFrame ? frameModel.frames : [framePoints] };
    return drawModel(context, model, {
      time: 0, frame: explicitFrame ? frame : null, angle, scale: viewScale, x, y, shadow,
      centered: true, ballImages: textured ? this.images : null, eyeImages: this.eyeImages, ballSurfaces: this.surfaces,
      lineSurfaces: this.lineSurfaces, whiskerSurfaces: this.whiskerSurfaces,
      ballOrder: this.model.nativeDepthOrder?.frames[frame] ?? null,
      attachedBalls, onAttachment, beforeBalls,
    });
  }
}
