import { runTrace, TRACE_LIMITS } from "/script-vm.js";
import { createTransitionModel } from "/transitions.js";
import { normalizePetzAngle, YawDrift } from "/motion.js";

const results = [];
const op = (command, ...args) => ({ command, arguments: args });
const rand = (low, high) => op("rand2", low, high);
const script = (body, id = 1, variant = 0) => ({
  action: { id }, scriptIndex: variant,
  script: { instructions: [op("startPos"), ...body, op("endPos")].map((item, i) => ({ ...item, word_offset: i })) },
});
function assert(condition, message) {
  if (!condition) throw new Error(message);
}
function equal(actual, expected) {
  assert(JSON.stringify(actual) === JSON.stringify(expected), `${JSON.stringify(actual)} != ${JSON.stringify(expected)}`);
}
async function test(name, work) {
  try { await work(); results.push(`PASS ${name}`); }
  catch (cause) { results.push(`FAIL ${name}: ${cause.message}`); }
}
const noCalls = async () => { throw new Error("Unexpected resolver call"); };
const run = (body, seed = 1) => runTrace(script(body), [], noCalls, seed);
const action = (id, from, to, eligible = true) => ({
  id, startState: from, endState: to, transitionEligible: eligible, scriptCount: 1,
});
const stateModel = actions => createTransitionModel({
  stateCount: 20, startState: 19, headerWords: [0, 0], actions,
});
function stateScript(body, descriptor) {
  const result = script(body, descriptor.id);
  result.action.start_state = descriptor.startState;
  result.action.end_state = descriptor.endState;
  return result;
}
async function rejects(work, pattern) {
  try { await work(); } catch (cause) {
    assert(pattern.test(cause.message), cause.message);
    return;
  }
  throw new Error(`Expected rejection: ${pattern}`);
}

await test("inclusive ascending, descending and singleton sequences", async () => {
  equal((await run([op("sequence2", 1, 3), op("sequence2", 3, 1), op("sequence2", 9, 9)])).frameIds, [1, 2, 3, 3, 2, 1, 9]);
});
await test("counted nested loops execute the exact number of iterations", async () => {
  equal((await run([op("startBlockLoop1", 2), op("frame", 1), op("startBlockLoop1", 3),
    op("frame", 2), op("endBlock0"), op("endBlock0"), op("frame", 9)])).frameIds, [1, 2, 2, 2, 1, 2, 2, 2, 9]);
});
await test("zero loop skips its whole nested body", async () => {
  equal((await run([op("startBlockLoop1", 0), op("startBlockLoop1", 3),
    op("frame", 2), op("endBlock0"), op("endBlock0"), op("frame", 9)])).frameIds, [9]);
});
await test("literal-bound random endpoints and seed replay", async () => {
  equal((await run([rand(10, 13)], 1972)).frameIds, [10]);
  equal((await run([rand(10, 13)], 1500)).frameIds, [13]);
  const body = Array.from({ length: 20 }, () => rand(10, 20));
  equal(await run(body, 42), await run(body, 42));
  assert(JSON.stringify((await run(body, 42)).frameIds) !== JSON.stringify((await run(body, 43)).frameIds), "Seeds must affect choices");
});
await test("sequence randomness is expanded once before loops", async () => {
  const trace = await run([op("startBlockLoop1", 3), op("sequence2", rand(1, 4), 5), op("endBlock0")]);
  const length = trace.frameIds.length / 3;
  equal(trace.frameIds.slice(0, length), trace.frameIds.slice(length, length * 2));
  equal(trace.frameIds.slice(0, length), trace.frameIds.slice(length * 2));
});
await test("calls return to caller, repetitions execute in preparation order", async () => {
  const choices = [];
  const root = script([op("frame", 0), op("playAction2", 2, 3), op("frame", 9)]);
  const result = await runTrace(root, [{ id: 2, scriptCount: 8 }], async (id, variant) => {
    choices.push(variant);
    return script([op("frame", variant + 10)], id, variant);
  }, 1);
  equal(result.frameIds, [0, ...choices.map(i => i + 10), 9]);
  equal(result.calls, 4);
  equal(result.events.filter(event => event.startsWith("Enter")).length, 4);
});
await test("zero and negative call counts do not resolve missing actions", async () => {
  equal((await run([op("playAction2", 123, 0), op("playAction2", 123, -1)])).frameIds, []);
});
await test("random loop count is inclusive and evaluated at entry", async () => {
  equal((await run([op("startBlockLoop1", rand(2, 2)), op("frame", 7), op("endBlock0")])).frameIds, [7, 7]);
});
await test("unsupported effects fail even in a zero-count block", async () => {
  await rejects(() => run([op("startBlockLoop1", 0), op("enableFudgeAim1", 1), op("endBlock0")]), /Unsupported enableFudgeAim1.*pool word/);
});
await test("missing action fails without resource fallback", async () => {
  await rejects(() => run([op("playAction2", 123, 1)]), /missing.*selected resource/);
});
await test("resolver failures remain explicit", async () => {
  await rejects(() => runTrace(script([op("playAction2", 2, 1)]), [{ id: 2, scriptCount: 1 }],
    async () => { throw new Error("Network unavailable"); }), /Network unavailable/);
});
await test("wrong resolved variant fails", async () => {
  await rejects(() => runTrace(script([op("playAction2", 2, 1)]), [{ id: 2, scriptCount: 1 }],
    async () => script([], 3)), /does not match/);
});
await test("recursive calls hit the depth bound", async () => {
  const recursive = script([op("playAction2", 1, 1)]);
  await rejects(() => runTrace(recursive, [{ id: 1, scriptCount: 1 }], async () => recursive), /depth limit/);
});
await test("call count is bounded before allocating children", async () => {
  await rejects(() => run([op("playAction2", 1, TRACE_LIMITS.calls)]), /call budget/);
});
await test("native 999 infinite-loop sentinel cannot freeze browser", async () => {
  await rejects(() => run([op("startBlockLoop1", 999), op("endBlock0")]), /Instruction budget/);
});
await test("frame limit is exact including loop-generated frames", async () => {
  equal((await run([op("sequence2", 0, 4095)])).frameIds.length, 4096);
  await rejects(() => run([op("sequence2", 0, 4096)]), /frame limit/);
  await rejects(() => run([op("startBlockLoop1", 4097), op("frame", 1), op("endBlock0")]), /frame limit/);
});
await test("malformed loop nesting and boundary markers fail", async () => {
  await rejects(() => run([op("endBlock0")]), /Unmatched/);
  await rejects(() => run([op("startBlockLoop1", 1)]), /Unclosed/);
  await rejects(() => run([op("endPos")]), /Interior/);
  await rejects(() => run([op("startBlockLoop1", -1), op("endBlock0")]), /Negative/);
});
await test("block nesting bound is enforced", async () => {
  await rejects(() => run([...Array.from({ length: 17 }, () => op("startBlockLoop1", 1)),
    ...Array.from({ length: 17 }, () => op("endBlock0"))]), /nesting limit/);
});
await test("nested/reversed random bounds are rejected rather than guessed", async () => {
  await rejects(() => run([rand(rand(1, 2), 3)]), /literal/);
  await rejects(() => run([rand(3, 1)]), /ordered/);
});
await test("invalid seeds, frame IDs and operand counts fail", async () => {
  for (const seed of [-1, 1.5, 0x100000000, NaN]) await rejects(() => run([], seed), /Seed/);
  await rejects(() => run([op("frame", -1)]), /frame ID/);
  await rejects(() => run([op("frame", 0x40000000)]), /frame ID/);
  await rejects(() => run([op("sequence2", 1)]), /operands/);
});
await test("source scripts remain unchanged", async () => {
  const root = script([op("startBlockLoop1", 2), op("sequence2", 3, 1), op("endBlock0")]);
  const before = JSON.stringify(root);
  await runTrace(root, [], noCalls);
  equal(JSON.stringify(root), before);
});

await test("transition paths prefer the shortest eligible chain up to five actions", async () => {
  for (let length = 1; length <= 5; length++) {
    const actions = Array.from({ length }, (_, i) => action(i + 1, i + 1, i + 2));
    equal(stateModel(actions).plan(1, length + 1).actionIds, actions.map(a => a.id));
  }
  equal(stateModel([action(1, 1, 2), action(2, 2, 3), action(3, 1, 3)]).plan(1, 3).actionIds, [3]);
  await rejects(async () => stateModel(Array.from({ length: 6 }, (_, i) => action(i + 1, i + 1, i + 2))).plan(1, 7), /five actions/);
});
await test("transition eligibility is not inferred from differing states", async () => {
  await rejects(async () => stateModel([action(1, 1, 2, false)]).plan(1, 2), /No eligible transition/);
  await rejects(async () => stateModel([action(0, 1, 2)]).plan(1, 2), /No eligible transition/);
});
await test("duplicate edges retain lowest action ID and report a warning", async () => {
  const model = stateModel([action(5, 1, 2), action(2, 1, 2)]);
  equal(model.plan(1, 2).actionIds, [2]);
  equal(model.warnings.length, 1);
});
await test("native four-step tie order prioritizes the last intermediate before the middle", async () => {
  const model = stateModel([action(1, 1, 2), action(2, 2, 3), action(3, 3, 8), action(4, 8, 10),
    action(5, 2, 4), action(6, 4, 7), action(7, 7, 10)]);
  equal(model.plan(1, 10).actionIds, [1, 5, 6, 7]);
});
await test("native five-step tie order is not ordinary breadth-first order", async () => {
  const model = stateModel([action(1, 1, 2), action(2, 2, 3), action(3, 3, 4), action(4, 4, 9), action(5, 9, 10),
    action(6, 2, 5), action(7, 5, 6), action(8, 6, 8), action(9, 8, 10)]);
  equal(model.plan(1, 10).actionIds, [1, 6, 7, 8, 9]);
});
await test("default and preserve states follow native bypass and state-update rules", async () => {
  const model = stateModel([]);
  equal(model.plan(1, 1), { actionIds: [], state: 1 });
  equal(model.plan(1, 0), { actionIds: [], state: 1 });
  equal(model.plan(0, 2), { actionIds: [], state: 0 });
  equal(model.plan(1, 19), { actionIds: [], state: 19 });
  equal(model.plan(19, 2), { actionIds: [], state: 19 });
  equal(model.advance(3, 0), 3);
  equal(model.advance(3, 5), 5);
  await rejects(async () => model.plan(-1, 2), /Invalid state/);
  await rejects(async () => model.plan(1, 20), /Invalid state/);
});
await test("unsupported downloaded state tables fail explicitly", async () => {
  await rejects(async () => createTransitionModel({ stateCount: 20, startState: 19, headerWords: [0, 2], actions: [] }), /downloaded/);
});
await test("transition search is bounded even with a dense unreachable graph", async () => {
  const actions = [];
  const add = (from, to) => actions.push(action(actions.length + 1, from, to));
  for (let i = 0; i < 40; i++) {
    add(1, 2 + i);
    add(100 + i, 150);
    for (let j = 0; j < 40; j++) {
      add(2 + i, 50 + j);
      add(50 + i, 160 + j);
    }
  }
  const model = createTransitionModel({ stateCount: 256, startState: 255, headerWords: [0, 0], actions });
  await rejects(async () => model.plan(1, 150), /search budget/);
});
await test("automatic bridges execute before the selected root and update final state", async () => {
  const rootAction = action(9, 3, 4, false);
  const actions = [action(1, 1, 2), action(2, 2, 3), rootAction];
  const resolve = async id => stateScript([op("frame", id)], actions.find(a => a.id === id));
  const result = await runTrace(await resolve(9), actions, resolve, 1, { model: stateModel(actions), initialState: 1 });
  equal(result.frameIds, [1, 2, 9]);
  equal([result.initialState, result.finalState, result.transitionCount], [1, 4, 2]);
});
await test("repeated calls plan from preceding declared ends, nested calls from live state", async () => {
  const actions = [action(1, 1, 2), action(2, 3, 2), action(3, 3, 4),
    action(8, 2, 3, false), action(9, 0, 0, false), action(10, 4, 5, false)];
  const resolve = async id => stateScript(id === 9
    ? [op("playAction2", 8, 2), op("playAction2", 10, 1)] : [op("frame", id)], actions.find(a => a.id === id));
  const result = await runTrace(await resolve(9), actions, resolve, 1, { model: stateModel(actions), initialState: 1 });
  equal(result.frameIds, [1, 8, 2, 8, 3, 10]);
  equal([result.finalState, result.transitionCount], [5, 3]);
});
await test("unsupported bridge instructions and absent routes never produce fallback playback", async () => {
  const actions = [action(1, 1, 2), action(2, 2, 3, false)];
  const root = stateScript([op("frame", 2)], actions[1]);
  await rejects(() => runTrace(root, actions, async () => stateScript([op("enableFudgeAim1", 0)], actions[0]), 1,
    { model: stateModel(actions), initialState: 1 }), /Unsupported enableFudgeAim1/);
  await rejects(() => runTrace(root, actions, noCalls, 1,
    { model: stateModel(actions), initialState: 7 }), /No eligible transition/);
});

await test("chance uses a strict less-than threshold over 0 through 99", async () => {
  const body = threshold => [op("startBlockChance1", threshold), op("frame", 7), op("endBlock0"),
    op("startBlockElse0"), op("frame", 8), op("endBlock0")];
  equal((await run(body(23), 1)).frameIds, [8]);
  equal((await run(body(24), 1)).frameIds, [7]);
  equal((await run(body(0), 1)).frameIds, [8]);
  equal((await run(body(100), 1)).frameIds, [7]);
  equal((await run(body(-1), 1)).frameIds, [8]);
  equal((await run(body(101), 1)).frameIds, [7]);
});
await test("chance evaluates random operands before drawing its probability roll", async () => {
  const trace = await run([op("startBlockChance1", rand(30, 30)), op("frame", 1), op("endBlock0"),
    op("startBlockElse0"), op("frame", 2), op("endBlock0")], 1);
  equal(trace.frameIds, [2]);
  assert(trace.events.some(event => event.startsWith("Chance 36 < 30: skip")), "Wrong random draw order");
});
await test("nested chance blocks and else do not overwrite their outer block result", async () => {
  equal((await run([op("startBlockChance1", 100), op("startBlockChance1", 0), op("frame", 1),
    op("endBlock0"), op("startBlockElse0"), op("frame", 2), op("endBlock0"), op("endBlock0"),
    op("startBlockElse0"), op("frame", 3), op("endBlock0")])).frameIds, [2]);
});
await test("else uses the original loop count, not its decremented remainder", async () => {
  equal((await run([op("startBlockLoop1", 2), op("frame", 1), op("endBlock0"),
    op("startBlockElse0"), op("frame", 2), op("endBlock0")])).frameIds, [1, 1]);
  equal((await run([op("startBlockLoop1", 0), op("frame", 1), op("endBlock0"),
    op("startBlockElse0"), op("frame", 2), op("endBlock0")])).frameIds, [2]);
});
await test("successive else blocks invert the result each time", async () => {
  equal((await run([op("startBlockChance1", 0), op("endBlock0"),
    op("startBlockElse0"), op("frame", 1), op("endBlock0"),
    op("startBlockElse0"), op("frame", 2), op("endBlock0"),
    op("startBlockElse0"), op("frame", 3), op("endBlock0")])).frameIds, [1, 3]);
});
await test("block results survive calls at the same runtime nesting depth", async () => {
  const child = script([op("startBlockChance1", 0), op("endBlock0")], 2);
  const root = script([op("startBlockChance1", 100), op("endBlock0"), op("playAction2", 2, 1),
    op("startBlockElse0"), op("frame", 9), op("endBlock0")]);
  const trace = await runTrace(root, [{ id: 2, scriptCount: 1 }], async () => child);
  equal(trace.frameIds, [9]);
});
await test("else without an initialized block result fails rather than inventing state", async () => {
  await rejects(() => run([op("startBlockElse0"), op("frame", 1), op("endBlock0")]), /no previous block result/);
});
await test("runtime block depth is bounded across recursive action calls", async () => {
  const root = script([op("startBlockChance1", 100), op("playAction2", 1, 1), op("endBlock0")]);
  await rejects(() => runTrace(root, [{ id: 1, scriptCount: 1 }], async () => root), /Runtime block nesting/);
});
await test("unselected branches do not resolve calls or emit cues", async () => {
  const trace = await run([op("startBlockChance1", 0), op("playAction2", 999, 1), op("cueCode1", 4),
    op("endBlock0"), op("frame", 1)]);
  equal(trace.cues, []);
  equal(trace.frameCueMasks, [0]);
});
await test("cue bits accumulate idempotently until the next frame, then reset", async () => {
  const trace = await run([op("cueCode1", 0), op("cueCode1", 31), op("cueCode1", 31),
    op("sequence2", 2, 4), op("cueCode1", 5), op("frame", 8)]);
  equal(trace.frameCueMasks, [0x80000001, 0, 0, 32]);
  equal(trace.completionCueMask, 0);
  equal(trace.cues.map(cue => [cue.code, cue.frameIndex]), [[0, 0], [31, 0], [31, 0], [5, 3]]);
  equal([trace.cues[0].actionId, trace.cues[0].scriptIndex, trace.cues[0].wordOffset], [1, 0, 1]);
});
await test("cues cross calls and returns without becoming action-scoped flags", async () => {
  const child = script([op("frame", 2), op("cueCode1", 3)], 2);
  const trace = await runTrace(script([op("cueCode1", 1), op("playAction2", 2, 1), op("frame", 4)]),
    [{ id: 2, scriptCount: 1 }], async () => child);
  equal(trace.frameCueMasks, [2, 8]);
  equal(trace.cues.map(cue => cue.actionId), [1, 2]);
});
await test("cues after the final frame remain completion signals, not retroactive frame flags", async () => {
  const trace = await run([op("frame", 2), op("cueCode1", 19)]);
  equal(trace.frameCueMasks, [0]);
  equal(trace.completionCueMask, 1 << 19);
  equal(trace.cues[0].frameIndex, trace.frameIds.length);
  const empty = await run([op("cueCode1", 4)]);
  equal(empty.frameCueMasks, []);
  equal(empty.completionCueMask, 16);
});
await test("cue operands support literal-bound random values and reject invalid IDs", async () => {
  equal((await run([op("cueCode1", rand(7, 7)), op("frame", 0)])).frameCueMasks, [128]);
  for (const code of [-1, 32]) await rejects(() => run([op("cueCode1", code)]), /Cue code/);
});
await test("unsupported effects in false chance branches still fail preflight", async () => {
  await rejects(() => run([op("startBlockChance1", 0), op("enableFudgeAim1", 0), op("endBlock0")]), /Unsupported/);
});

await test("native angles use 256 units and preserve signed half-turn endpoints", () => {
  for (const [input, expected] of [[0, 0], [128, 128], [-128, -128], [129, -127],
    [-129, 127], [256, 0], [-256, 0], [384, 128], [-384, -128],
    [0x7fffffff, -1], [-0x80000000, 0]]) equal(normalizePetzAngle(input), expected);
});
await test("yaw starts at zero and advances once per sequence frame, including reverse sequences", async () => {
  const trace = await run([op("frame", 0), op("setFudgerDrift2", 0, 2), op("sequence2", 5, 3)]);
  equal(trace.frameIds, [0, 5, 4, 3]);
  equal(trace.motionFrames, [{ yaw: 0, step: 0 }, { yaw: 2, step: 2 }, { yaw: 4, step: 2 }, { yaw: 6, step: 2 }]);
  equal(trace.finalMotion, { yaw: 6, drift: 2 });
});
await test("drift wraps both directions and records the commanded step", async () => {
  const trace = await run([op("setFudgerDrift2", 0, 127), op("sequence2", 0, 2),
    op("setFudgerDrift2", 0, -128), op("sequence2", 3, 4)]);
  equal(trace.motionFrames.map(item => item.yaw), [127, -2, 125, -3, 125]);
  equal(trace.motionFrames.map(item => item.step), [127, 127, 127, -128, -128]);
});
await test("drift uses signed 32-bit addition before native normalization", () => {
  const motion = new YawDrift();
  motion.set(0, 0x7fffffff);
  equal(motion.advance(), { yaw: -1, step: 0x7fffffff });
  motion.set(0, -0x80000000);
  equal(motion.advance(), { yaw: -1, step: -0x80000000 });
});
await test("zero drift holds yaw; completion directives do not change earlier frames", async () => {
  const trace = await run([op("setFudgerDrift2", 0, 3), op("cueCode1", 19), op("sequence2", 0, 1),
    op("setFudgerDrift2", 0, 0), op("frame", 2), op("setFudgerDrift2", 0, -5)]);
  equal(trace.motionFrames, [{ yaw: 3, step: 3 }, { yaw: 6, step: 3 }, { yaw: 6, step: 0 }]);
  equal(trace.frameCueMasks, [1 << 19, 0, 0]);
  equal(trace.finalMotion, { yaw: 6, drift: -5 });
});
await test("yaw and drift persist across calls, repetitions and parent resumption", async () => {
  const root = script([op("setFudgerDrift2", 0, 2), op("playAction2", 2, 2), op("frame", 9)]);
  const child = script([op("startBlockLoop1", 2), op("frame", 1), op("endBlock0")], 2);
  const trace = await runTrace(root, [{ id: 2, scriptCount: 1 }], async () => child);
  equal(trace.motionFrames.map(item => item.yaw), [2, 4, 6, 8, 10]);
});
await test("motion randomness is reproducible and skipped branches do not set drift", async () => {
  const body = [op("startBlockChance1", 0), op("setFudgerDrift2", 0, 20), op("endBlock0"),
    op("setFudgerDrift2", 0, rand(2, 5)), op("frame", 1)];
  equal((await run(body)).motionFrames, [{ yaw: 3, step: 3 }]);
  equal((await run(body)).motionFrames, (await run(body)).motionFrames);
});
await test("empty traces expose final drift without advancing yaw; runs are isolated", async () => {
  const trace = await run([op("setFudgerDrift2", 0, 5)]);
  equal(trace.motionFrames, []);
  equal(trace.finalMotion, { yaw: 0, drift: 5 });
  equal((await run([op("frame", 0)])).motionFrames, [{ yaw: 0, step: 0 }]);
});
await test("other channels, aiming and invalid motion values are rejected", async () => {
  for (const channel of [-1, 1, 58, 59, 72]) {
    await rejects(() => run([op("setFudgerDrift2", channel, 2)]), /Unsupported Fudger channel/);
  }
  await rejects(() => run([op("setFudgerTarget2", 0, 30)]), /Unsupported/);
  for (const value of [NaN, 1.5, 0x80000000, -0x80000001]) {
    await rejects(() => new YawDrift().set(0, value), /signed 32-bit/);
    await rejects(() => normalizePetzAngle(value), /signed 32-bit/);
  }
});

if (new URLSearchParams(location.search).get("installed") === "1") {
  async function read(url, options) {
    const response = await fetch(url, options);
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || `HTTP ${response.status}`);
    return result;
  }
  for (const [species, action, count, calls, first, last] of [
    ["cat", 454, 19, 2, 6633, 6651], ["dog", 305, 18, 3, 0, 16],
    ["cat", 583, 99, 4, 10564, 10596], ["dog", 1148, 20, 5, 7638, 7642],
  ]) {
    await test(`installed ${species} action ${action}: calls, loops and frame geometry`, async () => {
      const catalog = await read("/api/catalog");
      const breed = catalog.breeds.find(item => item.species === species);
      assert(breed, `Missing ${species} breed`);
      const base = `/api/scripts/${breed.id}?source=species:${species.toUpperCase()}`;
      const summary = await read(base);
      const cache = new Map();
      const resolve = async (id, variant) => {
        const key = `${id}:${variant}`;
        if (!cache.has(key)) cache.set(key, await read(`${base}&action=${id}&script=${variant}`));
        return cache.get(key);
      };
      const trace = await runTrace(await resolve(action, 0), summary.actions, resolve, 1);
      equal([trace.frameIds.length, trace.calls, trace.frameIds[0], trace.frameIds.at(-1)], [count, calls, first, last]);
      if (action === 454) equal(trace.frameIds, Array.from({ length: 19 }, (_, i) => 6633 + i));
      if (action === 583) equal(trace.frameIds, Array.from({ length: 99 }, (_, i) => 10564 + i % 33));
      if (action === 1148) equal(trace.frameIds, Array.from({ length: 20 }, (_, i) => 7638 + i % 5));
      const model = await read(`/api/frames/${breed.id}`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ frameIds: trace.frameIds }),
      });
      equal(model.frameIds, trace.frameIds);
      equal(model.frames.length, count);
      equal(model.baseBallCount, 67);
      assert(model.frames.every(frame => frame.length === model.balls.length &&
        frame.every(point => point.length === 3 && point.every(Number.isFinite))), "Incomplete breed frame geometry");
      const { drawModel } = await import("/renderer.js");
      const canvas = new OffscreenCanvas(640, 480);
      const ctx = canvas.getContext("2d");
      drawModel(ctx, model, { time: 0, angle: -30, scale: .9, x: 320, y: 380, centered: true });
      const pixels = ctx.getImageData(0, 0, 640, 360).data;
      let visible = 0;
      for (let i = 3; i < pixels.length; i += 4) if (pixels[i]) visible++;
      assert(visible > 1000, `Pet not visibly rendered above ground: ${visible} pixels`);
    });
  }
  await test("installed CAT action 1244 drives visible yaw drift through all fifteen frames", async () => {
    const catalog = await read("/api/catalog");
    const breed = catalog.breeds.find(item => item.species === "cat");
    const base = `/api/scripts/${breed.id}?source=species:CAT`;
    const summary = await read(base);
    const resolve = (id, variant) => read(`${base}&action=${id}&script=${variant}`);
    const root = await resolve(1244, 0);
    const before = JSON.stringify(root);
    const trace = await runTrace(root, summary.actions, resolve, 1);
    equal(trace.frameIds, Array.from({ length: 15 }, (_, i) => 2844 + i));
    equal(trace.motionFrames, Array.from({ length: 15 }, (_, i) => ({ yaw: 2 * (i + 1), step: 2 })));
    equal(trace.finalMotion, { yaw: 30, drift: 0 });
    equal(JSON.stringify(root), before);
    const model = await read(`/api/frames/${breed.id}`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ frameIds: trace.frameIds }),
    });
    equal(model.frames.length, trace.motionFrames.length);
    const { drawModel } = await import("/renderer.js");
    const pixels = motionFrames => {
      const canvas = new OffscreenCanvas(640, 480);
      const ctx = canvas.getContext("2d");
      drawModel(ctx, { ...model, motionFrames }, {
        time: 14 / 15, angle: 0, scale: .9, x: 320, y: 380, centered: true,
      });
      return ctx.getImageData(0, 0, 640, 360).data;
    };
    const plain = pixels(undefined), turned = pixels(trace.motionFrames);
    let changed = 0, visible = 0;
    for (let i = 0; i < plain.length; i += 4) {
      if (turned[i + 3]) visible++;
      if (plain[i] !== turned[i] || plain[i + 1] !== turned[i + 1] ||
          plain[i + 2] !== turned[i + 2] || plain[i + 3] !== turned[i + 3]) changed++;
    }
    assert(visible > 1000 && changed > 1000, `Yaw not visibly applied: ${visible} visible, ${changed} changed pixels`);
  });
  await test("installed CAT action 12 inserts action 10 from state 40", async () => {
    const catalog = await read("/api/catalog");
    const breed = catalog.breeds.find(item => item.species === "cat");
    const base = `/api/scripts/${breed.id}?source=species:CAT`;
    const summary = await read(base);
    const resolve = (id, variant) => read(`${base}&action=${id}&script=${variant}`);
    const trace = await runTrace(await resolve(12, 0), summary.actions, resolve, 1,
      { model: createTransitionModel(summary), initialState: 40 });
    equal(trace.frameIds, [...Array.from({ length: 8 }, (_, i) => 15258 + i),
      ...Array.from({ length: 15 }, (_, i) => 8796 + i)]);
    equal([trace.finalState, trace.transitionCount], [116, 1]);
    const model = await read(`/api/frames/${breed.id}`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ frameIds: trace.frameIds }),
    });
    equal(model.frameIds, trace.frameIds);
    equal(model.frames.length, 23);
  });
  await test("installed CAT action 15 preserves both cue offsets and frame masks", async () => {
    const catalog = await read("/api/catalog");
    const breed = catalog.breeds.find(item => item.species === "cat");
    const base = `/api/scripts/${breed.id}?source=species:CAT`;
    const summary = await read(base);
    const resolve = (id, variant) => read(`${base}&action=${id}&script=${variant}`);
    const trace = await runTrace(await resolve(15, 0), summary.actions, resolve, 1);
    equal(trace.frameIds, Array.from({ length: 12 }, (_, i) => 2807 + i));
    equal(trace.cues.map(cue => [cue.code, cue.frameIndex]), [[19, 8], [20, 11]]);
    equal(trace.frameCueMasks, Array.from({ length: 12 }, (_, i) => i === 8 ? 1 << 19 : i === 11 ? 1 << 20 : 0));
    equal(trace.completionCueMask, 0);
  });
  await test("installed CAT action 1250 selects both original chance/else paths reproducibly", async () => {
    const catalog = await read("/api/catalog");
    const breed = catalog.breeds.find(item => item.species === "cat");
    const base = `/api/scripts/${breed.id}?source=species:CAT`;
    const summary = await read(base);
    const resolve = (id, variant) => read(`${base}&action=${id}&script=${variant}`);
    for (const [seed, first, child] of [[1, 11176, 76], [1500, 11201, 80]]) {
      const trace = await runTrace(await resolve(1250, 1), summary.actions, resolve, seed);
      equal(trace.frameIds, Array.from({ length: 9 }, (_, i) => first + i));
      equal(trace.frameCueMasks, Array(9).fill(0));
      equal(trace.calls, 2);
      assert(trace.events.includes(`Enter action ${child}, variant 0, depth 1`), "Wrong branch action");
    }
  });
  await test("installed cue-bearing transition 525 precedes CAT action 10", async () => {
    const catalog = await read("/api/catalog");
    const breed = catalog.breeds.find(item => item.species === "cat");
    const base = `/api/scripts/${breed.id}?source=species:CAT`;
    const summary = await read(base);
    const resolve = (id, variant) => read(`${base}&action=${id}&script=${variant}`);
    const trace = await runTrace(await resolve(10, 0), summary.actions, resolve, 1,
      { model: createTransitionModel(summary), initialState: 130 });
    equal(trace.frameIds, [...Array.from({ length: 9 }, (_, i) => 2829 + i),
      ...Array.from({ length: 8 }, (_, i) => 15258 + i)]);
    equal(trace.frameCueMasks, Array.from({ length: 17 }, (_, i) => i === 8 ? (1 << 19) | (1 << 20) : 0));
    equal(trace.cues.map(cue => [cue.actionId, cue.code, cue.frameIndex]), [[525, 19, 8], [525, 20, 8]]);
    equal([trace.finalState, trace.transitionCount], [130, 1]);
    const model = await read(`/api/frames/${breed.id}`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ frameIds: trace.frameIds }),
    });
    equal(model.frameIds, trace.frameIds);
    equal(model.frames.length, 17);
  });
}

document.getElementById("results").textContent = `${results.join("\n")}\n\n${results.filter(line => line.startsWith("PASS")).length}/${results.length} passed`;
document.title = results.every(line => line.startsWith("PASS")) ? "PASS: script runner" : "FAIL: script runner";
