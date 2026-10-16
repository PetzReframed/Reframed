import { drawModel, projectModel, validateWhiskers, validateNativeDepthOrder,
  createNativeDepthOrderState, setNativeDepthOrderGroup, stepNativeDepthOrderState,
  validateNativeDepthOrderState, validateAddedActivityFrames, ballActiveAtFrame, ballVisibleAtFrame } from "./renderer.js";
import { rawOrientationTrace, rotateRawPoint, rotateRawOffset, rotateNativeAddedOffset, rotateHeadPoint } from "./texture-orientation.js";
import { sampleTexture, validateTextureSource } from "./texture-placement.js";
import { eyelidPose, irisGazeOffset, irisPosition, rasterEye, rasterNativeEye, applyScriptLookCommand } from "./eyelids.js";
import { randomSample } from "./goal-selection.js";
import { setNativeFudgerTargets } from "./motion.js";
import { createTransitionModel } from "./transitions.js";
import { NativeFuzzLookup, nativeBallSize, nativeBallMaterial, rasterNativeBall } from "./ball-surface.js";
import { NativeLineFuzzLookup, rasterNativeLine } from "./line-surface.js";
import { paintballTextureRequests, preparePaintballRendering, rasterNativePaintball } from "./paintball-surface.js";
import { createNativeShadeState, stepNativeShadeState, nativeShadeMaterials, nativeSignedRound } from "./color-state.js";

export const BODY_SCALE = .75;

const signed32 = value => Number.isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff;
const signedRect = rect => rect && ["left", "top", "right", "bottom"].every(key => signed32(rect[key]));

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

export const NATIVE_PRIMARY_LIMITS = Object.freeze({ words: 4096, blocks: 9, queues: 6, instructions: 20000 });

const nativePrimaryCommands = new Map([
  [0x40000000, { command: "startPos", arity: 0 }],
  [0x40000001, { command: "actionDone0", arity: 0 }],
  [0x40000002, { command: "actionStart1", arity: 1 }],
  [0x40000003, { command: "alignScripts0", arity: 0 }],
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

export function stepNativePrimaryCommands(state, input = null, nextRandom = null) {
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
    callStack = Array.from(state.callStack, parent => {
      if (!parent || !signed32(parent.plannedState) || parent.plannedState < 0 || !signed32(parent.currentAction)) {
        throw new Error("Native parent queues require saved planned state and current action.");
      }
      const parentEntries = nativePrimaryQueueEntries(parent.words, parent.cursor);
      if (!parentEntries.some(entry => entry.opcode === 0x40000027 && entry.end === parent.cursor)) {
        throw new Error("Native parent cursor must resume immediately after a playAction2 operand list.");
      }
      return { words: [...parent.words], cursor: parent.cursor, plannedState: parent.plannedState,
        currentAction: parent.currentAction, entries: parentEntries };
    });
  }
  let blockState = nativePrimaryBlockState(state.blockState, entries, state.cursor, callStack);
  let byCursor = new Map(entries.map(entry => [entry.cursor, entry]));
  let words = [...state.words];
  const ballState = new Uint8Array(state.ballState), view = new DataView(ballState.buffer), events = [];
  let channels = [...state.channels], slots = state.slots.map(slot => ({ ...slot, words: [...slot.words] }));
  let look = state.look === null ? null : { ...state.look, lookAtUserPending: false };
  let cursor = state.cursor, selector = state.selector, frameId = null;
  let scriptFrameCount = state.scriptFrameCount;
  let instructions = 0;
  const tick = () => {
    if (++instructions > NATIVE_PRIMARY_LIMITS.instructions) {
      throw new Error("Native primary instruction budget exceeded; a frame-free loop cannot yield.");
    }
  };
  while (true) {
    if (cursor >= words.length) {
      if (!callStack?.length) break;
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
      frameId = token.value;
      view.setInt32(0, frameId, true);
      events.push({ kind: "frame", frameId, wordOffset });
      break;
    }
    const { command } = nativePrimaryCommands.get(opcode);
    if (command === "startPos") {
      cursor++;
      events.push({ kind: "source-start", wordOffset });
    } else if (command === "alignScripts0") {
      actionState.alignmentPending = true;
      cursor++;
      events.push({ kind: "alignment-request", wordOffset });
    } else if (command === "actionStart1") {
      const token = readNativeStackOperand(words, cursor + 1, nextRandom);
      actionState = applyNativeActionBoundary(actionState, token.value, input?.actionBoundary,
        view.getInt32(0, true), nextRandom);
      cursor = token.cursor;
      scriptFrameCount = 0;
      events.push({ kind: "action-start", actionId: token.value, liveState: actionState.liveState, wordOffset });
    } else if (command === "actionDone0") {
      if (typeof channels[0]?.aimEnabled !== "boolean") throw new Error("Native action completion requires the existing yaw aim channel.");
      const actionId = actionState.currentAction;
      actionState = applyNativeActionBoundary(actionState, null, input?.actionBoundary,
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
      const next = applyScriptLookCommand({ ...look, channels: named }, command,
        { ...input?.look, bodyYaw: view.getInt32(0x40, true) }, nextRandom);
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
  const complete = cursor === words.length;
  if (complete && actionState !== undefined) actionState.plannedState = actionState.liveState;
  return { state: { ...state, words: [...words], cursor, ballState, channels, slots, look, selector,
    ...(blockState === undefined ? {} : { blockState }),
    ...(actionState === undefined ? {} : { actionState }),
    ...(callStack === undefined ? {} : { callStack: callStack.map(({ entries: _, ...parent }) => parent) }),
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

export function prepareNativeDepthOrder(model) {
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
  let { state } = setNativeDepthOrderGroup(createNativeDepthOrderState(model.baseBallCount, model.balls.length), {
    group: 0, value: 1, force: true,
    addedGroups: added.map(ball => ball.addGroup), headBalls: members ?? [],
  });
  const frames = model.frames.map((_, frame) => {
    nativeFrameBounds(model, frame);
    state = stepNativeDepthOrderState(state, {
      depths: model.frames[frame].map(point => point[2]), forceReset: false,
      headBall, eyeBalls, mouthBalls,
    });
    return state.order;
  });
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
      model.headRotationFrames !== undefined ||
      !Array.isArray(input.frames) || !input.frames.length || input.frames.length > 256 ||
      !Array.isArray(model.frames) || input.frames.length !== model.frames.length ||
      !head || !Number.isInteger(head.pivot) || head.pivot < 0 || head.pivot >= baseCount ||
      !Array.isArray(head.balls) || new Set(head.balls).size !== head.balls.length ||
      !Array.from(head.balls).every(ball => Number.isInteger(ball) && ball >= 0 && ball < count)) {
    throw new Error("Group timelines require explicit frame snapshots, native head metadata and a projection flag, before activity/material/order preparation.");
  }
  validateNativeDepthOrderState(input.state);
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
  for (const snapshot of input.frames) {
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
        const scaled = points[ball].map(value => Math.imul(value, snapshot.pointScale) >> 8);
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
    ...(input.projections ? { projectionStats: {
      base: baseProjections, added: model.projections.length - baseProjections, excluded: 0,
    } } : {}),
  }, activities);
  return { model: { ...prepared, nativeDepthOrder: { activeCounts, frames: orders }, nativeGroupTimeline: trace },
    state, geometry };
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
  const previousQuery = cache.queryGeometry(previousState, computeGeometry);
  if (glueBall >= previousQuery.points.length) throw new Error("Native glue ball is absent from previous geometry.");
  const previousPoint = previousQuery.points[glueBall], previousOrigin = shortBounds(previousQuery.bounds);
  const currentBoundsQuery = cache.queryGeometry(currentState, computeGeometry);
  // Generation may change the key; native glue queries current geometry again after saving its bounds.
  const currentQuery = cache.queryGeometry(currentState, computeGeometry);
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
  const query = state => computeGeometry === undefined ? cache.query(state, computeBounds) : cache.queryGeometry(state, computeGeometry);
  const currentQuery = query(currentState);
  const oldTransform = previousState.slice(0x40, 0x50);
  previousState.set(currentState.subarray(0x40, 0x50), 0x40);
  previousState[0x50] = 1;
  const previousQuery = query(previousState);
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

export function bodyTextureRequests(model, { lineCoats = false, paintballs = false, eyePass = false } = {}) {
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
      for (const [key, request] of bodyTextureRequests(view, { lineCoats, paintballs, eyePass })) requests.set(key, request);
    }
    if (requests.size > 64) throw new Error("Body preview exceeds the 64-texture limit.");
    return requests;
  }
  const requests = new Map();
  const irises = eyePass ? new Set([model.eyes?.left?.iris, model.eyes?.right?.iris]) : new Set();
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
    for (const [key, request] of paintballTextureRequests(model)) requests.set(key, request);
  }
  if (requests.size > 64) throw new Error("Body preview exceeds the 64-texture limit.");
  return requests;
}

export function rawAttachmentModel(base) {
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
  if (!Array.isArray(paintballs) || !Array.isArray(addedPaintballs) || paintballs.length + addedPaintballs.length > 512) {
    throw new Error("Paintball attachments require arrays with at most 512 total markings.");
  }
  const balls = [...base.balls, ...base.attachments.balls];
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
  const model = {
    ...base, balls, lines: [...base.lines, ...base.attachments.lines], frames, frameRotations,
    whiskers: [...validateWhiskers(base), ...addedWhiskers],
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

// Both native face routines offset utility ball 65 twice; this is not a deduplicated set.
const EXTENSION_RULES = {
  cat: {
    body: { from: 6, to: 3, balls: [3, 43, 44, 45, 46, 47, 48, 26, 25, 33, 32, 1, 0, 42, 41, 52, 53, 54, 49, 50, 51, 34, 35], half: 2 },
    face: { from: 29, to: 37, balls: [37, 40, 7, 31, 30, 55, 56, 4, 5, 57, 58, 59, 60, 61, 62, 65, 65] },
  },
  dog: {
    body: { from: 50, to: 49, balls: [49, 57, 58, 59, 60, 61, 62, 0, 24, 12, 36, 19, 43, 20, 21, 22, 44, 45, 46, 40, 16], half: 48 },
    face: { from: 53, to: 55, balls: [55, 56, 51, 39, 15, 63, 64, 17, 41, 65, 65] },
  },
};

const LEG_RULES = {
  cat: {
    // Native cat front chains deliberately share the hind chains' reference balls.
    hind: [[42, 1, 33, 26], [41, 0, 32, 25]],
    front: [[42, 64, 13, 39], [41, 63, 12, 38]],
    rear: [3, 43, 44, 45, 46, 47, 48],
    fore: [10, 11, 8, 9, 15, 28, 14, 27, 24, 29, 7, 40, 31, 30, 55, 56, 36, 37, 6, 4, 5, 57, 58, 59, 60, 61, 62, 65, 65],
    belly: 2,
  },
  dog: {
    hind: [[36, 24, 40, 43], [12, 0, 16, 19]],
    front: [[37, 47, 31, 42], [13, 23, 7, 18]],
    rear: [49, 57, 58, 59, 60, 61, 62],
    fore: [1, 2, 3, 25, 26, 27, 4, 5, 6, 28, 29, 30, 32, 38, 8, 14, 52, 53, 51, 56, 39, 15, 63, 64, 54, 55, 50, 17, 41, 65, 65],
    belly: 48,
  },
};

function rawVectorLength(vector) {
  return Math.trunc(Math.sqrt(vector.reduce((sum, value) => sum + value * value, 0)));
}

function scaleRawVector(vector, numerator, denominator) {
  return denominator === 0 ? vector : vector.map(value =>
    (Math.trunc(Math.imul(value, numerator) / denominator) << 16) >> 16);
}

function rawDifference(a, b) {
  return a.map((value, axis) => ((value - b[axis]) << 16) >> 16);
}

function rawSum(a, b) {
  return a.map((value, axis) => ((value + b[axis]) << 16) >> 16);
}

function rawMidpoint(a, b) {
  return a.map((value, axis) => Math.trunc((value + b[axis]) / 2));
}

function translatePoints(points, targets, offset) {
  for (const target of targets) points[target] = rawSum(points[target], offset);
}

function extendFrame(points, rule, amount) {
  if (amount === 0) return;
  const vector = rawDifference(points[rule.from], points[rule.to]);
  const length = rawVectorLength(vector);
  // The native routine truncates length first, then wraps each normalized offset to a short.
  const offset = scaleRawVector(vector, -amount, length);
  translatePoints(points, rule.balls, offset);
  if (rule.half !== undefined) {
    points[rule.half] = rawSum(points[rule.half], offset.map(value => Math.trunc(value / 2)));
  }
}

function extendLegPair(points, chains, amount) {
  const [right, left] = chains;
  const before = rawMidpoint(points[right[3]], points[left[3]]);
  for (const chain of chains) {
    // Capture all three original directions before rebuilding from the fixed reference.
    const vectors = chain.slice(1).map((id, segment) => rawDifference(points[id], points[chain[segment]]));
    vectors.forEach((vector, segment) => {
      const length = rawVectorLength(vector);
      const extension = segment === 0 ? Math.trunc(amount / 5) : amount;
      const scaled = scaleRawVector(vector, (length + extension) | 0, length);
      points[chain[segment + 1]] = rawSum(points[chain[segment]], scaled);
    });
  }
  return rawDifference(rawMidpoint(points[right[3]], points[left[3]]), before);
}

function extendLegFrame(points, rules, legs) {
  // The native caller skips only when both parameters are zero.
  if (legs.front === 0 && legs.hind === 0) return;
  const rear = extendLegPair(points, rules.hind, legs.hind);
  translatePoints(points, rules.rear, rear);
  const fore = extendLegPair(points, rules.front, legs.front);
  translatePoints(points, rules.fore, fore);
  points[rules.belly] = rawSum(points[rules.belly], rawMidpoint(rear, fore));
}

function rawAnatomyModel(base, { extensions, legs }) {
  bodyTextureRequests(base);
  const validOffsets = (value, names) => value && names.every(name => Number.isInteger(value[name]) &&
    value[name] >= -2147483648 && value[name] <= 2147483647);
  if (!Object.hasOwn(EXTENSION_RULES, base.species) || base.baseBallCount !== 67 || base.balls.length !== 67 ||
      (extensions && !validOffsets(base.extensions, ["body", "face"])) ||
      (legs && !validOffsets(base.legs, ["front", "hind"])) ||
      !Array.isArray(base.rawFrames) || base.rawFrames.length !== base.frames.length) {
    throw new Error("Anatomical extensions require a stock cat/dog skeleton, integer offsets and aligned raw frames.");
  }
  bodyTextureRequests({ ...base, frames: base.rawFrames });
  const rules = EXTENSION_RULES[base.species];
  const frames = base.rawFrames.map(frame => {
    const points = frame.map(point => {
      if (point.some(value => !Number.isInteger(value) || value < -32768 || value > 32767)) {
        throw new Error("Anatomical extensions require signed 16-bit raw coordinates.");
      }
      return [...point];
    });
    if (extensions) extendFrame(points, rules.body, base.extensions.body);
    if (legs) extendLegFrame(points, LEG_RULES[base.species], base.legs);
    if (extensions) extendFrame(points, rules.face, base.extensions.face);
    return points;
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
};
const FEET_RULES = {
  cat: [[23, 19], [23, 20], [23, 21], [22, 16], [22, 17], [22, 18],
    [42, 52], [42, 53], [42, 54], [41, 49], [41, 50], [41, 51]],
  dog: [[37, 33], [37, 34], [37, 35], [13, 9], [13, 10], [13, 11],
    [36, 44], [36, 45], [36, 46], [12, 20], [12, 21], [12, 22]],
};

function projectRawFrames(base, source, rules, label) {
  if (!Array.isArray(source) || source.length !== base.frames.length) {
    throw new Error(`${label} requires aligned raw frames.`);
  }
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
  const frames = projectRawFrames(base, source, percent === 100 ? [] : rules, "Ear extension");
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
      (area === "feet" && (!Object.hasOwn(FEET_RULES, base.species) || base.baseBallCount !== 67)) ||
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
  const pointPercent = (spec.percent - spec.balance) | 0;
  const sizePercent = (spec.percent + spec.balance) | 0;
  const pairs = area === "head" ? spec.balls.map(target => [spec.pivot, target]) : FEET_RULES[base.species];
  const rules = pairs.map(([anchor, target]) => ({ anchor, target, percent: pointPercent }));
  // The native caller tests the first value, not the effective percentage.
  const frames = projectRawFrames(base, source, spec.percent === 100 ? [] : rules, label);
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
  const frames = source.map((frame, frameIndex) => {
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

function nativeAgeProjections(base, adult, juvenile, weight, count) {
  for (const rows of [base.projections, adult, juvenile]) validateProjectRows(rows, count);
  const sameEndpoints = (a, b) => a.anchor === b.anchor && a.target === b.target;
  if (base.projections.length !== adult.length || adult.some((row, index) =>
    !sameEndpoints(row, base.projections[index]) || row.percent !== base.projections[index].percent)) {
    throw new Error("Partial age Project Ball metadata does not match the adult rows.");
  }
  const stats = { matched: 0, mismatched: [], adultOnly: Math.max(0, adult.length - juvenile.length),
    juvenileOnly: Math.max(0, juvenile.length - adult.length) };
  const projections = Array.from({ length: Math.max(adult.length, juvenile.length) }, (_, index) => {
    const parent = adult[index], child = juvenile[index];
    if (!parent) return { ...child, percent: nativeAgeValue(100, child.percent, weight) };
    if (child && sameEndpoints(parent, child)) {
      stats.matched++;
      return { ...parent, percent: nativeAgeValue(parent.percent, child.percent, weight) };
    }
    // Native mismatched slots report an error and fade the adult rule, without searching or appending.
    if (child) stats.mismatched.push(index);
    return { ...parent, percent: nativeAgeValue(parent.percent, 100, weight) };
  });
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
  const projection = nativeAgeProjections(base, adult.projections, juvenile.projections, juvenileWeight, count);
  const originalFat = nativeThinFatTable(base.sizing.thinFat, count);
  const adultFat = nativeThinFatTable(adult.thinFat, count);
  const juvenileFat = nativeThinFatTable(juvenile.thinFat, count);
  if (adultFat.some((row, index) => row.some((value, side) => value !== originalFat[index][side]))) {
    throw new Error("Partial age Thin/Fat metadata does not match the adult tables.");
  }
  const blendedFat = adultFat.map((row, index) =>
    row.map((value, side) => nativeAgeValue(value, juvenileFat[index][side], juvenileWeight)));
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
  model.head.sizeOffsets = model.feet.sizeOffsets = sizeOffsets;
  return { ...model, ageAnatomyStats: { age, juvenileWeight,
    changedBaseOffsets: sizeOffsets.filter((value, index) => value !== adult.sizeOffsets[index]).length,
    changedThinFat: blendedFat.filter((row, index) => row.some((value, side) => value !== adultFat[index][side])).length,
    moves: move.stats, projections: projection.stats, added: added.stats } };
}

function nativeScaleModel(base, age) {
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
  const frames = base.frames.map(frame => frame.map((point, index) => {
    if (point.some(value => !Number.isInteger(value) || value < -32768 || value > 32767)) {
      throw new Error("Breed point scaling requires signed-short coordinates after geometry adjustments.");
    }
    if (index >= base.baseBallCount && base.balls[index].addGroup !== 0) return [0x5000, 0x5000, 0x5000];
    return point.map(value => ((Math.imul(value, spec.points) >> 8) << 16) >> 16);
  }));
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

function nativeFatnessOffsets(base, fatness) {
  const offsets = Array(base.balls.length).fill(0);
  if (fatness === 50) return offsets;
  const rows = base.sizing.thinFat;
  const additions = base.attachments?.balls;
  if (!Array.isArray(additions)) throw new Error("Native fatness requires the adult attachment inventory.");
  validateThinFatRows(rows, base.baseBallCount + additions.length);
  for (const row of rows) {
    if (row.ball >= offsets.length) continue;
    const endpoint = fatness < 50 ? row.thin : row.fat;
    const factor = fatness < 50 ? fatness : 100 - fatness;
    offsets[row.ball] = (endpoint - Math.trunc(Math.imul(endpoint, factor) / 50)) | 0;
  }
  return offsets;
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
  const fatnessOffsets = nativeFatnessOffsets(base, fatness);
  const additions = base.balls.slice(count);
  for (const ball of additions) {
    if (!int32(ball.sizeValue) || (ball.sizeReference !== null &&
        (!Number.isInteger(ball.sizeReference) || ball.sizeReference < 0 || ball.sizeReference >= count))) {
      throw new Error("Native frame sizing requires signed 32-bit added sizes and base-ball size references.");
    }
  }
  const geometry = { diameters: additions.map(ball => ball.addGroup === 0 ? ball.sizeValue : 0),
    addedActivity: additions.map(ball => ball.addGroup === 0 ? 1 : 0) };
  const sizeOffsets = fatnessOffsets.map((value, index) =>
    index < count ? (spec.sizeOffsets[index] + value) | 0 : value);
  const frameRadii = spec.changes.map(changes => stepNativeFrameRadii(additions, geometry, {
    baseBallCount: count, activeCount: base.balls.length, baseDiameters: sizes, sizeOffsets, changes,
    radii: Array(base.balls.length).fill(0), scale, drawSmallBalls: spec.drawSmallBalls,
    eyeOffsets: [{ ball: -1, delta: 0 }, { ball: -1, delta: 0 }],
  }).radii);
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

function headRotationModel(base, rotations) {
  bodyTextureRequests(base);
  validateHeadRotations(rotations, base.frames.length);
  const spec = base.headRotation;
  const total = base.baseBallCount + (base.attachments?.balls.length ?? 0);
  if (!spec || !Number.isInteger(spec.pivot) || spec.pivot < 0 || spec.pivot >= base.baseBallCount ||
      !Array.isArray(spec.balls) || spec.balls.length > total || new Set(spec.balls).size !== spec.balls.length ||
      !Array.from(spec.balls).every(id => Number.isInteger(id) && id >= 0 && id < total)) {
    throw new Error("Head rotation requires a valid native neck pivot and complete head-ball membership.");
  }
  const members = spec.balls.filter(id => id < base.balls.length &&
    (id < base.baseBallCount || base.balls[id].addGroup === 0));
  const frames = base.frames.map((frame, index) => {
    if (!frame.every(point => [0, 1, 2].every(axis =>
      Number.isInteger(point[axis]) && point[axis] >= -32768 && point[axis] <= 32767))) {
      throw new Error("Head geometry requires signed 16-bit coordinates before native scaling.");
    }
    const points = frame.map(point => [...point]);
    for (const ball of members) {
      points[ball] = rotateHeadPoint(frame[ball], rotations[index], frame[spec.pivot])
        .map(value => (value << 16) >> 16);
    }
    return points;
  });
  return { ...base, frames, headRotationFrames: rotations.map(rotation => [...rotation]), headRotationBalls: members,
    headRotationStats: { pivot: spec.pivot, balls: members.length } };
}

export function prepareBodyModel(base, {
  attachments = false, projections = false, moves = false, head = false, extensions = false, legs = false,
  ears = false, feet = false, sizes = false, scales = false, fatness = 50, age = null, ageAnatomy = false,
  headRotations = null, secondaryFrames = null,
} = {}) {
  if (base.nativeShading !== undefined || base.nativeDepthOrder !== undefined || base.frameAddedActivity !== undefined) {
    throw new Error("Prepare geometry before preparing native shading or depth order.");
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
  if (extensions || legs) base = rawAnatomyModel(base, { extensions, legs });
  if (head) base = rawEnlargementModel(base, "head", extensions || legs ? base.frames : base.rawFrames);
  if (ears) base = rawEarModel(base, head || extensions || legs ? base.frames : base.rawFrames);
  if (feet) base = rawEnlargementModel(base, "feet", ears || head || extensions || legs ? base.frames : base.rawFrames);
  if (head || extensions || legs || ears || feet) {
    base = rawMoveModel(base, { frames: base.frames, rotate: moves });
  } else if (moves || ageAnatomy) {
    base = rawMoveModel(base, { rotate: moves });
  }
  let model = projectBodyModel(base, { attachments, projections });
  if (headRotations !== null) model = headRotationModel(model, headRotations);
  if (scales) model = nativeScaleModel(model, age);
  if (sizes) model = nativeFrameSizeModel(model, { head, feet, scale: scales ? model.scaleStats.balls : 256, fatness });
  if (!head && !extensions && !legs && !ears && !feet && !sizes && headRotations === null) return model;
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

function projectBodyModel(base, { attachments, projections }) {
  if (!projections) return attachments ? rawAttachmentModel(base) : base;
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
      if (attachments && [row.anchor, row.target].some(id => id >= base.baseBallCount && balls[id].addGroup !== 0)) {
        throw new Error("Project Ball involving inactive attachment groups is not supported.");
      }
      addedRules.push(row);
    }
  }
  const frames = base.frames.map(frame => frame.map(point => {
    if (point.some(value => !Number.isInteger(value) || value < -32768 || value > 32767)) {
      throw new Error("Project Ball requires signed 16-bit input coordinates.");
    }
    return [...point];
  }));
  frames.forEach(frame => projectFrame(frame, baseRules));
  let model = { ...base, frames };
  if (attachments) {
    model = rawAttachmentModel(model);
    model.frames.forEach(frame => projectFrame(frame, addedRules));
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

export class BaseTexturePreview {
  constructor(model, pixels, { eyelids = null, gaze = null, fur = null, lineFur = null, paintballs = false } = {}) {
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
    const requests = bodyTextureRequests(model, { lineCoats: lineFur !== null, paintballs, eyePass: eyelids !== null });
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
        headMembers.has(eyes.right.ball) ? model.headRotationFrames[frame] : null));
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
      const nativeSizes = fur ? model.frameRadii.map((frame, id) =>
        nativeBallSize(ballActiveAtFrame(model, index, id) ? frame[index] : 0, ball.fuzz, ball.outline)) : null;
      const diameters = nativeSizes ? nativeSizes.map(size => size.diameter)
        : model.frameRadii?.map((frame, id) => frame[index] === 0 || !ballActiveAtFrame(model, index, id)
          ? 0 : Math.max(1, Math.round(frame[index] * BODY_SCALE * 2)));
      if (fur) nativeBallMaterial(ball.outline, ball.outlineColor, model.palette);
      if (fur && (typeof ball.color !== "string" || !/^#[0-9a-f]{6}$/i.test(ball.color))) {
        throw new Error("Native ball fur requires hexadecimal ball colors.");
      }
      if (!ball.visible || ball.whiskerTip ||
          (this.eyelids && [this.eyelids.eyes.left.iris, this.eyelids.eyes.right.iris].includes(index)) ||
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
      if (sources.some(candidate => candidate !== null && (candidate.width !== source.width || candidate.height !== source.height))) {
        throw new Error("Per-frame ball remaps must retain the original texture dimensions.");
      }
      const diameter = diameters ? diameters[0] : Math.max(1, Math.round(ball.radius * BODY_SCALE * 2));
      const trace = rawOrientationTrace(model.frameRotations.map(frame => frame[index]),
        source.width, source.height, diameters || diameter,
        headMembers.has(index) ? model.headRotationFrames : null, nativeSizes?.map(size => size.samplesTexture) ?? null);
      // Validate pixel payloads before any partial body can be drawn.
      sampleTexture(source, diameters ? diameters.find(value => value > 0) : diameter);
      this.traces.set(index, { source, sources, diameter, diameters, trace });
    });
    this.paintballs = paintballs ? preparePaintballRendering(model, pixels, this.traces) : null;
    this.paintballPixels = paintballs ? pixels : null;
    this.paintballAngle = 0;
    this.paintballStats = null;
    if (this.paintballs && this.eyelids) {
      const eyes = this.eyelids.eyes;
      const ids = new Set([eyes.left.iris, eyes.right.iris]);
      if ([...this.paintballs.byBall.keys()].some(id => ids.has(id))) {
        throw new Error("Paintballs on iris parents are not yet supported with the separate eyelid pass.");
      }
    }
  }

  draw(context, frame, textured = true, {
    clear = true, x = context.canvas.width / 2, y = context.canvas.height - 45,
    angle = 0, viewScale = BODY_SCALE,
  } = {}) {
    if (![x, y, angle, viewScale].every(Number.isFinite) || viewScale <= 0 || viewScale > 4) {
      throw new Error("Body display placement requires finite coordinates and a view scale above 0 through 4.");
    }
    if (!Number.isInteger(frame) || frame < 0 || frame >= this.model.frames.length) {
      throw new Error("Body preview frame is out of range.");
    }
    if (this.eyelids && angle !== 0) throw new Error("Eyelid rendering requires the neutral preview camera.");
    if ((this.model.nativeShading || this.model.nativeDepthOrder) && angle !== 0) {
      throw new Error("Native shading and depth order require the prepared neutral preview camera.");
    }
    if (this.paintballs && this.paintballAngle !== angle) {
      this.paintballs = preparePaintballRendering(this.model, this.paintballPixels, this.traces, angle);
      this.paintballAngle = angle;
      this.lastSurfaceFrame = -1;
    }
    const material = this.model.nativeShading?.frames[frame] ?? this.model;
    if (this.lineFur && (this.lastLineFrame !== frame || this.lastLineAngle !== angle || this.lastLineTextured !== textured)) {
      const points = projectModel(this.model, 0, angle, 1, frame);
      const surfaces = new Map();
      material.lines.forEach((line, index) => {
        if (!ballVisibleAtFrame(this.model, line.start, frame) || !ballVisibleAtFrame(this.model, line.end, frame)) return;
        const a = { x: Math.trunc(points[line.start].x), y: Math.trunc(points[line.start].y) };
        const b = { x: Math.trunc(points[line.end].x), y: Math.trunc(points[line.end].y) };
        const result = rasterNativeLine({ ...line, a, b, lookup: this.lineFur,
          source: textured ? this.lineTextureFrames[frame].get(index) ?? null : null,
          outline: line.extra?.[0] ?? -2,
          startRadius: this.model.frameRadii[frame][line.start], endRadius: this.model.frameRadii[frame][line.end] });
        if (result === null) { surfaces.set(index, null); return; }
        const image = new OffscreenCanvas(result.width, result.height), target = image.getContext("2d");
        if (!target) throw new Error("Canvas 2D is required for native line fur.");
        target.putImageData(new ImageData(result.data, result.width, result.height), 0, 0);
        surfaces.set(index, { image, placement: result.placement,
          offsetX: result.offsetX + a.x - points[line.start].x,
          offsetY: result.offsetY + a.y - points[line.start].y });
      });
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
        const radius = this.model.frameRadii[frame][index];
        if (!ballVisibleAtFrame(this.model, index, frame) || ball.whiskerTip || radius === 0) return;
        const texture = textured ? this.traces.get(index) : null;
        const result = rasterNativeBall({ radius, fuzz: ball.fuzz, color: eyeColors.get(index) ?? ball.color, lookup: this.fur,
          outline: ball.outline, outlineColor: ball.outlineColor, palette: this.model.palette,
          source: texture?.sources[frame] ?? null, horizontal: texture?.trace[frame].horizontal ?? 0,
          vertical: texture?.trace[frame].vertical ?? 0 });
        const marks = this.paintballs?.byBall.get(index) ?? [];
        for (let i = marks.length - 1; i >= 0; i--) {
          const id = marks[i], state = this.paintballs.frames[frame][id];
          if (!state) continue;
          const paint = rasterNativePaintball({ parent: { ...ball, radius }, geometry: state.geometry,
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
        const image = new OffscreenCanvas(result.width, result.height);
        const target = image.getContext("2d");
        if (!target) throw new Error("Canvas 2D is required for native ball fur.");
        target.putImageData(new ImageData(result.data, result.width, result.height), 0, 0);
        surfaces.set(index, { image, offsetX: result.offsetX, offsetY: result.offsetY });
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
        const radius = this.model.frameRadii[frame][ball];
        let image = null;
        let placement = {};
        if (radius && this.model.balls[ball].visible && !this.model.balls[ball].whiskerTip) {
          const input = {
            radius, irisRadius: this.model.balls[iris].visible ? this.model.frameRadii[frame][iris] : 0,
            offset: offsets[frame][side],
            pose: poses[frame][side], eyeColor: color, irisColor, lidColor: eyes.lidColor,
          };
          const parentSurface = this.fur ? this.eyeBases.get(ball) : null;
          if (this.fur && !parentSurface) throw new Error("Missing prepared native eye surface.");
          const result = this.fur ? rasterNativeEye({
            eye: { ...this.model.balls[ball], radius, color },
            iris: { ...this.model.balls[iris], radius: input.irisRadius, color: irisColor },
            offset: input.offset, pose: input.pose, lidColor: input.lidColor, lookup: this.fur,
            parentSurface,
          }) : rasterEye(input);
          if (this.fur) placement = { offsetX: result.offsetX, offsetY: result.offsetY };
          image = new OffscreenCanvas(result.width, result.height);
          const target = image.getContext("2d");
          if (!target) throw new Error("Canvas 2D is required for eyelid rendering.");
          target.putImageData(new ImageData(result.data, result.width, result.height), 0, 0);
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
    const balls = this.model.frameRadii
      ? material.balls.map((ball, index) => ({ ...ball, radius: this.model.frameRadii[frame][index] })) : material.balls;
    const explicitFrame = Boolean(this.model.motionFrames) || this.model.frameAddedActivity !== undefined;
    const model = { ...this.model, balls, lines: material.lines, frames: explicitFrame ? this.model.frames : [this.model.frames[frame]] };
    return drawModel(context, model, {
      time: 0, frame: explicitFrame ? frame : null, angle, scale: viewScale, x, y,
      centered: true, ballImages: textured ? this.images : null, eyeImages: this.eyeImages, ballSurfaces: this.surfaces,
      lineSurfaces: this.lineSurfaces,
      ballOrder: this.model.nativeDepthOrder?.frames[frame] ?? null,
    });
  }
}
