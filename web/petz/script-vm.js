import { YawMotion } from "./motion.js";

// Global yaw only; joint deformation, positional alignment and world targets remain unsupported.
export const TRACE_LIMITS = Object.freeze({ frames: 4096, instructions: 20000, calls: 256, depth: 32, blocks: 16, sounds: 256 });

const arities = new Map([
  ["startPos", 0], ["endPos", 0], ["frame", 1], ["sequence2", 2],
  ["rand2", 2], ["playAction2", 2], ["startBlockLoop1", 1], ["endBlock0", 0],
  ["cueCode1", 1], ["startBlockChance1", 1], ["startBlockElse0", 0], ["startBlockCallback2", 2],
  ["setFudgerDrift2", 2],
  ["setFudgerTarget2", 2], ["setFudgerRate2", 2], ["setFudgeAimDefaults5", 5],
  ["enableFudgeAim1", 1], ["disableFudgeAim1", 1], ["resetFudger1", 1],
  ["alignFudgeBallToPtSetup2", 2], ["alignBallToPtGo0", 0], ["alignBallToPtStop0", 0],
  ["glueScripts0", 0], ["glueScriptsBall1", 1],
  ["soundPlay1", 1], ["soundPlay2", 2], ["soundPlay3", 3], ["soundPlay4", 4], ["soundPlay5", 5],
]);
const motionCommands = new Set(["setFudgerDrift2", "setFudgerTarget2", "setFudgerRate2",
  "setFudgeAimDefaults5", "enableFudgeAim1", "disableFudgeAim1", "resetFudger1",
  "alignFudgeBallToPtSetup2"]);
const blockStarts = new Set(["startBlockLoop1", "startBlockChance1", "startBlockElse0", "startBlockCallback2"]);

export async function runTrace(root, actions, resolveAction, seed = 1, transition = null, resolveGlue = null, resolveCallback = null) {
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) throw new Error("Seed must be an unsigned 32-bit integer");
  let randomState = seed;
  let instructions = 0;
  let calls = 0;
  const frameIds = [];
  const motion = new YawMotion();
  const motionFrames = [];
  const frameGlueBalls = [];
  let pendingGlue = null;
  let alignmentArmed = false;
  let alignmentQueued = false;
  const frameCueMasks = [];
  const cues = [];
  const sounds = [];
  let pendingCueMask = 0;
  let blockDepth = 0;
  const previousBlocks = [];
  const events = [];
  const actionCounts = new Map(actions.map(action => [action.id, action.scriptCount]));
  let state = transition?.initialState;
  let transitionCount = 0;
  function randomInteger(low, high) {
    if (!Number.isInteger(low) || !Number.isInteger(high) || low < -0x80000000 ||
        high > 0x7fffffff || high < low || high - low >= 0x7fffffff) {
      throw new Error("rand2 requires ordered literal signed bounds with a bounded span");
    }
    // Reproducible research RNG, deliberately not presented as the game's RNG.
    randomState = (Math.imul(randomState, 1664525) + 1013904223) >>> 0;
    return low + Math.floor((randomState / 0x100000000) * (high - low + 1));
  }
  function value(operand) {
    if (Number.isInteger(operand) && operand >= -0x80000000 && operand <= 0x7fffffff) return operand;
    if (operand?.command !== "rand2" || operand.arguments?.length !== 2) throw new Error("Unsupported operand");
    return randomInteger(...operand.arguments);
  }
  function frame(value) {
    if (!Number.isInteger(value) || value < 0 || value >= 0x40000000) throw new Error("Invalid frame ID");
    return value;
  }
  function tick(amount = 1) {
    instructions += amount;
    if (instructions > TRACE_LIMITS.instructions) throw new Error("Instruction budget exceeded (possibly an infinite loop)");
  }
  function alignmentFrameCount(context, index, remaining) {
    let count = remaining;
    tick(remaining);
    for (let i = index + 1; i < context.code.length; i++) {
      tick();
      const { command, arguments: args } = context.code[i];
      if (command === "alignBallToPtStop0" || command === "endPos" || command === "startPos") break;
      if (command === "sequence2") {
        const length = context.sequences.get(i).length;
        count += length;
        tick(length);
      } else if (command === "frame" || command === "rand2") {
        // Native lookahead rewinds the script cursor, but not random draws for frame tokens.
        frame(command === "rand2" ? randomInteger(...args) : value(args[0]));
        count++;
      }
    }
    return count;
  }
  function prepare(detail, depth, isTransition = false) {
    if (depth >= TRACE_LIMITS.depth) throw new Error("Action call depth limit exceeded");
    if (++calls > TRACE_LIMITS.calls) throw new Error("Action call budget exceeded");
    const code = detail.script.instructions;
    if (!Array.isArray(code) || code.length < 2 || code[0].command !== "startPos" ||
        code.at(-1).command !== "endPos") throw new Error("Invalid script boundaries");
    const ends = new Map();
    const sequences = new Map();
    const blocks = [];
    let expanded = 0;
    code.forEach((instruction, index) => {
      tick();
      const { command, arguments: args } = instruction;
      if (!arities.has(command)) throw new Error(`Unsupported ${command} at pool word ${instruction.word_offset}; no effects were skipped`);
      if (!Array.isArray(args) || args.length !== arities.get(command)) throw new Error(`Invalid operands for ${command}`);
      if (command === "startBlockCallback2" && typeof resolveCallback !== "function") {
        throw new Error(`Callback block at pool word ${instruction.word_offset} requires an explicit runtime callback resolver; no effects were skipped`);
      }
      if (motionCommands.has(command) && args[0] !== 0 &&
          !(args[0]?.command === "rand2" && args[0].arguments?.length === 2 &&
            args[0].arguments.every(bound => bound === 0))) {
        throw new Error(`Unsupported Fudger channel operand for ${command} at pool word ${instruction.word_offset}; only channel 0 is enabled`);
      }
      if ((command === "startPos" && index !== 0) || (command === "endPos" && index !== code.length - 1)) {
        throw new Error("Interior script boundary");
      }
      if (blockStarts.has(command)) {
        blocks.push(index);
        if (blocks.length > TRACE_LIMITS.blocks) throw new Error("Block nesting limit exceeded");
      } else if (command === "endBlock0") {
        if (!blocks.length) throw new Error("Unmatched endBlock0");
        ends.set(blocks.pop(), index);
      } else if (command === "sequence2") {
        // The original PushScript expands sequences before any loop executes.
        const start = frame(value(args[0]));
        const stop = frame(value(args[1]));
        const length = Math.abs(stop - start) + 1;
        expanded += length;
        if (expanded > TRACE_LIMITS.frames) throw new Error("Sequence expansion exceeds frame limit");
        sequences.set(index, Array.from({ length }, (_, i) => start + i * (stop >= start ? 1 : -1)));
      }
    });
    if (blocks.length) throw new Error("Unclosed script block");
    return { detail, depth, code, ends, sequences, pc: 0, loops: [], isTransition };
  }
  let current = root;
  let word = null;
  async function resolve(id) {
    const variants = actionCounts.get(id);
    if (!Number.isInteger(variants) || variants <= 0) throw new Error(`Action ${id} is missing or empty in the selected resource; no breed/species fallback`);
    const variant = randomInteger(0, variants - 1);
    const child = await resolveAction(id, variant);
    if (child.action.id !== id || child.scriptIndex !== variant) throw new Error("Resolved action/variant does not match request");
    current = child;
    word = null;
    return child;
  }
  async function schedule(detail, depth, plannedState) {
    const contexts = [];
    if (transition) {
      const plan = transition.model.plan(plannedState, detail.action.start_state);
      for (const id of plan.actionIds) contexts.push(prepare(await resolve(id), depth, true));
      plannedState = transition.model.advance(plan.state, detail.action.end_state);
    }
    current = detail;
    word = null;
    contexts.push(prepare(detail, depth));
    return { contexts, plannedState };
  }
  function updateState(declared, boundary) {
    if (!transition) return;
    const next = transition.model.advance(state, declared);
    events.push(`State ${state} -> ${next} (${boundary} action ${current.action.id})`);
    state = next;
  }
  try {
    if (transition) {
      transition.model.validateState(state);
      events.push(...transition.model.warnings);
    }
    const stack = (await schedule(root, 0, state)).contexts.reverse();
    while (stack.length) {
      const context = stack.at(-1);
      current = context.detail;
      const index = context.pc++;
      const instruction = context.code[index];
      word = instruction.word_offset;
      tick();
      const args = instruction.arguments;
      switch (instruction.command) {
        case "startPos":
          if (context.isTransition) {
            transitionCount++;
            events.push(`Automatic transition action ${current.action.id}`);
          }
          events.push(`Enter action ${current.action.id}, variant ${current.scriptIndex}, depth ${context.depth}`);
          updateState(current.action.start_state, "start");
          break;
        case "endPos":
          updateState(current.action.end_state, "end");
          events.push(`Return action ${current.action.id}, variant ${current.scriptIndex}`);
          stack.pop();
          break;
        case "frame":
        case "rand2":
        case "sequence2": {
          const frames = instruction.command === "sequence2" ? context.sequences.get(index)
            : [frame(instruction.command === "rand2" ? randomInteger(...args) : value(args[0]))];
          if (frameIds.length + frames.length > TRACE_LIMITS.frames) throw new Error("Trace exceeds frame limit");
          const firstFrame = frameIds.length;
          frameIds.push(...frames);
          for (let i = 0; i < frames.length; i++) {
            const pose = motion.advance(tick);
            let glueBall = null;
            if (pendingGlue !== null) {
              const outputIndex = firstFrame + i;
              if (!outputIndex) throw new Error("Glue requires a preceding emitted pose; no initial actor pose is supplied");
              if (!resolveGlue) throw new Error("Glue requires a frame-metadata resolver; no effect was skipped");
              const pair = [frameIds[outputIndex - 1], frames[i]];
              const info = await resolveGlue(pair);
              if (!Array.isArray(info?.frameIds) || info.frameIds.length !== 2 ||
                  info.frameIds.some((id, j) => id !== pair[j]) ||
                  !Number.isInteger(info.baseBallCount) || info.baseBallCount < 1 || info.baseBallCount > 256 ||
                  !Number.isInteger(info.defaultGlueBall) || info.defaultGlueBall < 0 || info.defaultGlueBall >= info.baseBallCount ||
                  !Array.isArray(info.frameHeadings) || info.frameHeadings.length !== 2 ||
                  info.frameHeadings.some(heading => heading !== null &&
                    (!Number.isInteger(heading) || heading < -128 || heading > 128))) {
                throw new Error("Invalid or mismatched glue frame metadata");
              }
              glueBall = pendingGlue >= 0 && pendingGlue < info.baseBallCount ? pendingGlue : info.defaultGlueBall;
              const [previous, next] = info.frameHeadings;
              const difference = previous === null || next === null ? 0 : next - previous;
              const correction = Math.abs(difference) > 6 ? motion.correctFrameHeading(difference) : 0;
              pose.yaw = motion.yaw;
              pose.step += correction;
              events.push(`Glue ball ${glueBall} at output frame ${outputIndex + 1}; heading correction ${correction} (action ${current.action.id}, pool word ${word})`);
              pendingGlue = null;
            }
            motionFrames.push(pose);
            frameGlueBalls.push(glueBall);
            if (alignmentQueued) {
              alignmentQueued = false;
              const count = alignmentFrameCount(context, index, frames.length - i - 1);
              const started = motion.beginAlignment(count);
              events.push(`Yaw alignment ${started ? "started" : "not started"} after output frame ${firstFrame + i + 1}: ${count} following frames (action ${current.action.id}, pool word ${word})`);
            }
          }
          frameCueMasks.push(pendingCueMask, ...Array(frames.length - 1).fill(0));
          pendingCueMask = 0;
          break;
        }
        case "soundPlay1":
        case "soundPlay2":
        case "soundPlay3":
        case "soundPlay4":
        case "soundPlay5": {
          const choices = args.map(value).filter(id => id >= 0);
          if (!choices.length) {
            events.push(`Sound play: no nonnegative candidates (action ${current.action.id}, pool word ${word})`);
            break;
          }
          if (sounds.length >= TRACE_LIMITS.sounds) throw new Error("Sound event budget exceeded");
          const id = choices[randomInteger(0, choices.length - 1)];
          sounds.push({ id, frameIndex: frameIds.length, actionId: current.action.id,
            scriptIndex: current.scriptIndex, wordOffset: word });
          events.push(`Sound ${id} at output boundary ${frameIds.length} (action ${current.action.id}, pool word ${word})`);
          break;
        }
        case "cueCode1": {
          const code = value(args[0]);
          if (code < 0 || code > 31) throw new Error("Cue code must be between 0 and 31");
          pendingCueMask = (pendingCueMask | (1 << code)) >>> 0;
          cues.push({ code, frameIndex: frameIds.length, actionId: current.action.id,
            scriptIndex: current.scriptIndex, wordOffset: word });
          events.push(`Cue ${code} at output boundary ${frameIds.length} (action ${current.action.id}, pool word ${word})`);
          break;
        }
        case "glueScripts0":
        case "glueScriptsBall1":
          pendingGlue = instruction.command === "glueScripts0" ? -1 : value(args[0]);
          events.push(`Glue request ${pendingGlue} at output boundary ${frameIds.length} (action ${current.action.id}, pool word ${word})`);
          break;
        case "setFudgerDrift2": {
          const channel = value(args[0]);
          const drift = value(args[1]);
          motion.set(channel, drift);
          events.push(`Yaw drift ${drift} units/frame at output boundary ${frameIds.length} (action ${current.action.id}, pool word ${word})`);
          break;
        }
        case "setFudgerTarget2":
        case "alignFudgeBallToPtSetup2":
        case "setFudgerRate2":
        case "setFudgeAimDefaults5":
        case "enableFudgeAim1":
        case "disableFudgeAim1":
        case "resetFudger1": {
          const operands = args.map(value);
          const [channel, setting, accelerationFrames, damping, braking] = operands;
          switch (instruction.command) {
            case "alignFudgeBallToPtSetup2":
              motion.setupAlignment(channel, setting);
              alignmentArmed = true;
              break;
            case "setFudgerTarget2": motion.setTarget(channel, setting); break;
            case "setFudgerRate2": motion.setRate(channel, setting); break;
            case "setFudgeAimDefaults5": motion.setDefaults(channel, setting, accelerationFrames, damping, braking); break;
            case "enableFudgeAim1": motion.enableAim(channel, true); break;
            case "disableFudgeAim1": motion.enableAim(channel, false); break;
            case "resetFudger1": motion.reset(channel); break;
          }
          events.push(`Yaw ${instruction.command}(${operands.join(", ")}) at output boundary ${frameIds.length} (action ${current.action.id}, pool word ${word})`);
          break;
        }
        case "alignBallToPtGo0":
          if (alignmentArmed) {
            alignmentArmed = false;
            alignmentQueued = true;
            events.push(`Yaw alignment queued for the next frame boundary (action ${current.action.id}, pool word ${word})`);
          } else {
            events.push(`Alignment go: no pending setup (action ${current.action.id}, pool word ${word})`);
          }
          break;
        case "alignBallToPtStop0":
          events.push(`Alignment stop marker (action ${current.action.id}, pool word ${word}); no immediate mode change`);
          break;
        case "startBlockLoop1":
        case "startBlockChance1":
        case "startBlockCallback2":
        case "startBlockElse0": {
          let count;
          if (instruction.command === "startBlockLoop1") {
            count = value(args[0]);
            if (count < 0) throw new Error("Negative loop counts are not supported");
          } else if (instruction.command === "startBlockChance1") {
            const threshold = value(args[0]);
            const roll = randomInteger(0, 99);
            count = Number(roll < threshold);
            events.push(`Chance ${roll} < ${threshold}: ${count ? "enter" : "skip"} (action ${current.action.id}, pool word ${word})`);
          } else if (instruction.command === "startBlockCallback2") {
            const type = value(args[0]), parameter = value(args[1]);
            count = resolveCallback(type, parameter);
            if (!Number.isInteger(count) || count < 0 || count > 0x7fffffff) {
              throw new Error("Runtime callback must return a nonnegative signed integer block count synchronously.");
            }
            events.push(`Callback ${type}(${parameter}): ${count} at output boundary ${frameIds.length} (action ${current.action.id}, pool word ${word})`);
          } else {
            if (previousBlocks[blockDepth] === undefined) throw new Error("Else has no previous block result at this nesting depth");
            count = Number(previousBlocks[blockDepth] === 0);
            events.push(`Else: ${count ? "enter" : "skip"} (action ${current.action.id}, pool word ${word})`);
          }
          previousBlocks[blockDepth] = count;
          if (count === 0) context.pc = context.ends.get(index) + 1;
          else {
            if (++blockDepth > TRACE_LIMITS.blocks) throw new Error("Runtime block nesting limit exceeded");
            context.loops.push({ start: context.pc, remaining: count });
          }
          break;
        }
        case "endBlock0": {
          const loop = context.loops.at(-1);
          // 999 is the original engine's non-decrementing loop sentinel.
          if (loop.remaining !== 999) loop.remaining--;
          if (loop.remaining > 0) context.pc = loop.start;
          else {
            context.loops.pop();
            blockDepth--;
          }
          break;
        }
        case "playAction2": {
          const id = value(args[0]);
          const count = value(args[1]);
          if (count <= 0) break;
          if (calls + count > TRACE_LIMITS.calls) throw new Error("Action call budget exceeded");
          // Native calls append every repetition to one child queue before executing it.
          const children = [];
          let plannedState = state;
          for (let repeat = 0; repeat < count; repeat++) {
            const scheduled = await schedule(await resolve(id), context.depth + 1, plannedState);
            children.push(...scheduled.contexts);
            plannedState = scheduled.plannedState;
          }
          stack.push(...children.reverse());
          break;
        }
      }
    }
    return { frameIds, motionFrames, finalMotion: motion.snapshot(),
      frameGlueBalls, completionGlue: pendingGlue,
      alignmentRequest: { armed: alignmentArmed, queued: alignmentQueued },
      frameCueMasks, cues, sounds, completionCueMask: pendingCueMask, events, instructions, calls, seed,
      ...(transition ? { initialState: transition.initialState, finalState: state, transitionCount } : {}) };
  } catch (cause) {
    throw new Error(`Action ${current.action.id}, variant ${current.scriptIndex}${word === null ? "" : `, pool word ${word}`}: ${cause.message}`);
  }
}
