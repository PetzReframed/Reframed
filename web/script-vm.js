import { YawDrift } from "./motion.js";

// Only verified global yaw drift is applied; other motion channels remain unsupported.
export const TRACE_LIMITS = Object.freeze({ frames: 4096, instructions: 20000, calls: 256, depth: 32, blocks: 16 });

const arities = new Map([
  ["startPos", 0], ["endPos", 0], ["frame", 1], ["sequence2", 2],
  ["rand2", 2], ["playAction2", 2], ["startBlockLoop1", 1], ["endBlock0", 0],
  ["cueCode1", 1], ["startBlockChance1", 1], ["startBlockElse0", 0],
  ["setFudgerDrift2", 2],
]);
const blockStarts = new Set(["startBlockLoop1", "startBlockChance1", "startBlockElse0"]);

export async function runTrace(root, actions, resolveAction, seed = 1, transition = null) {
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) throw new Error("Seed must be an unsigned 32-bit integer");
  let randomState = seed;
  let instructions = 0;
  let calls = 0;
  const frameIds = [];
  const motion = new YawDrift();
  const motionFrames = [];
  const frameCueMasks = [];
  const cues = [];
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
  function tick() {
    if (++instructions > TRACE_LIMITS.instructions) throw new Error("Instruction budget exceeded (possibly an infinite loop)");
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
          frameIds.push(...frames);
          for (let i = 0; i < frames.length; i++) motionFrames.push(motion.advance());
          frameCueMasks.push(pendingCueMask, ...Array(frames.length - 1).fill(0));
          pendingCueMask = 0;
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
        case "setFudgerDrift2": {
          const channel = value(args[0]);
          const drift = value(args[1]);
          motion.set(channel, drift);
          events.push(`Yaw drift ${drift} units/frame at output boundary ${frameIds.length} (action ${current.action.id}, pool word ${word})`);
          break;
        }
        case "startBlockLoop1":
        case "startBlockChance1":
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
      frameCueMasks, cues, completionCueMask: pendingCueMask, events, instructions, calls, seed,
      ...(transition ? { initialState: transition.initialState, finalState: state, transitionCount } : {}) };
  } catch (cause) {
    throw new Error(`Action ${current.action.id}, variant ${current.scriptIndex}${word === null ? "" : `, pool word ${word}`}: ${cause.message}`);
  }
}
