import { runTrace, TRACE_LIMITS } from "/script-vm.js";
import { traceAction } from "/script-trace.js";
import { goalRequestWeight, chooseGoalRequest, idleGoalFilter, initialIdlePlan, idleActionForSpecies } from "/goal-selection.js";
import { createTransitionModel } from "/transitions.js";
import { normalizePetzAngle, YawMotion, headAimTrace } from "/motion.js";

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
await test("native head aim advances with default acceleration and damping without input mutation", () => {
  const initial = [0, 0, 0], target = [64, -64, 0];
  const trace = headAimTrace(initial, target, 80);
  equal(trace.slice(0, 3), [[3, -3, 0], [9, -9, 0], [18, -18, 0]]);
  equal(trace.at(-1), target);
  equal(initial, [0, 0, 0]);
  equal(target, [64, -64, 0]);
  trace[0][0] = 99;
  equal(trace[1], [9, -9, 0]);
  equal(headAimTrace([8, 9, 10], [8, 9, 10], 2), [[8, 9, 10], [8, 9, 10]]);
});
await test("native head yaw crosses the front rather than taking the body-yaw angle shortcut", () => {
  const trace = headAimTrace([120, 120, 120], [-120, -120, -120], 1);
  equal(trace, [[117, 123, 123]]);
  equal(headAimTrace([-120, -120, -120], [120, 120, 120], 1), [[-117, -123, -123]]);
  const yaw = new YawMotion();
  yaw.yaw = 120;
  yaw.enableAim(0, true);
  yaw.setTarget(0, -120);
  equal(yaw.advance().yaw, 123);
});
await test("native head aim validates its finite frame budget and every angle", async () => {
  for (const args of [
    [[0, 0, 0], [0, 0, 0], 0], [[0, 0, 0], [0, 0, 0], 257],
    [[0, 0, 0], [0, 0, 0], 1.5], [new Array(3), [0, 0, 0], 1],
    [[0, 0, 0], [129, 0, 0], 1], [[-129, 0, 0], [0, 0, 0], 1],
    [[0, 0, 0], [0, NaN, 0], 1],
  ]) await rejects(() => headAimTrace(...args), /Head aim requires/);
});
await test("default native idle filter permits infants but excludes newborns, wrong context and real targets", () => {
  for (let age = 0; age <= 100; age++) {
    for (const context of [-1, 0, 1, 2, 3, 4]) {
      for (const primary of [false, true]) for (const secondary of [false, true]) {
        const eligible = age >= 6 && context === 3 && !primary && !secondary;
        const result = idleGoalFilter(age, context, primary, secondary);
        equal([result.eligible, result.filterValue, result.priority], [eligible, eligible ? 50 : 0, eligible ? 75 : null]);
        if (eligible) equal(result.reason, null);
        else assert(typeof result.reason === "string", "Idle rejection had no reason");
      }
    }
  }
  equal(idleGoalFilter(5, 0, true, true).reason, "newborn");
  equal(idleGoalFilter(6, 0, true, true).reason, "search-context");
  equal(idleGoalFilter(6, 3, true, true).reason, "primary-target");
  equal(idleGoalFilter(6, 3, false, true).reason, "secondary-target");
  equal(goalRequestWeight(idleGoalFilter(12, 3, false, false).filterValue, 100), 100);
});
await test("initial idle planning preserves native random consumption and separates species from the shell field", () => {
  let calls = 0;
  for (const shellMode of [-0x80000000, -1, 0, 1, 2, 0x7fffffff]) for (const parameter of [-1, 0, 1, 10]) {
    const plan = initialIdlePlan("dog", shellMode, parameter, () => { calls++; return 0; });
    equal(plan, { planIndex: 53, parameters: [shellMode === 0 ? 601 : parameter === 0 ? 389 : 390,
      parameter === 0 ? 1 : 0, 0] });
  }
  equal(calls, 0);
  for (let sample = 0; sample < 32768; sample++) {
    const plan = initialIdlePlan("cat", 1, 0, () => { calls++; return sample; });
    equal(plan, Math.floor(sample / 4) % 100 < 50
      ? { planIndex: 12, parameters: null } : { planIndex: 53, parameters: [389, 1, 0] });
  }
  equal(calls, 32768);
  equal(initialIdlePlan("cat", 0, -1, () => 200), { planIndex: 53, parameters: [601, 0, 0] });
});
await test("verified idle unified actions map to different species SCP IDs without a fallback", async () => {
  equal([389, 390, 601].map(id => idleActionForSpecies("cat", id)), [816, 1565, 1148]);
  equal([389, 390, 601].map(id => idleActionForSpecies("dog", id)), [260, 1542, 1235]);
  for (const args of [["cat", 0], ["dog", 620], ["cat", "389"], ["other", 389], ["__proto__", 389], [["cat"], 389]]) {
    await rejects(() => idleActionForSpecies(...args), /Idle action mapping/);
  }
});
await test("idle primitives reject malformed or unavailable runtime inputs rather than inventing them", async () => {
  for (const args of [[-1, 3, false, false], [101, 3, false, false], [5.5, 3, false, false],
    [12, 3.1, false, false], [12, NaN, false, false], [12, 3, 0, false], [12, 3, false, null]]) {
    await rejects(() => idleGoalFilter(...args), /Idle eligibility/);
  }
  for (const args of [["cat", 0x80000000, 0], ["cat", true, 0], ["dog", 1, NaN], ["bird", 0, 0],
    ["cat", 0, 0x80000000]]) {
    await rejects(() => initialIdlePlan(...args, () => 0), /Idle planning/);
  }
  await rejects(() => initialIdlePlan("dog", 1, 0, null), /Idle planning/);
  await rejects(() => initialIdlePlan("cat", 1, 0, () => 32768), /rand sample/);
});

await test("native goal weights truncate attitude before multiplying the filter result", () => {
  for (let attitude = 0; attitude <= 100; attitude++) {
    for (let filter = 0; filter <= 100; filter++) {
      equal(goalRequestWeight(filter, attitude), filter * (attitude < 50 ? 0 : attitude < 100 ? 1 : 2));
    }
  }
  equal([49, 50, 99, 100].map(attitude => goalRequestWeight(50, attitude)), [0, 50, 50, 100]);
});
await test("native goal choice preserves inclusive boundaries, zero entries and registry order", () => {
  const weights = [0, 50, 0, 100, 0], before = JSON.stringify(weights);
  for (let sample = 0; sample < 32768; sample++) {
    const draw = Math.floor(sample / 4) % 151;
    equal(chooseGoalRequest(weights, () => sample), { index: draw <= 50 ? 1 : 3, total: 150, draw });
  }
  equal(JSON.stringify(weights), before);
  equal(chooseGoalRequest([1, 1], () => 0).index, 0);
  equal(chooseGoalRequest([1, 1], () => 4).index, 0);
  equal(chooseGoalRequest([1, 1], () => 8).index, 1);
});
await test("goal choice consumes exactly one rand result only for a positive total", () => {
  let calls = 0;
  const random = () => { calls++; return 32767; };
  equal(chooseGoalRequest([], random), { index: null, total: 0, draw: null });
  equal(chooseGoalRequest([0, 0], random), { index: null, total: 0, draw: null });
  equal(calls, 0);
  equal(chooseGoalRequest([5], random), { index: 0, total: 5, draw: 1 });
  equal(calls, 1);
  equal(chooseGoalRequest([0, 0x7ffffffe], random), { index: 1, total: 0x7ffffffe, draw: 8191 });
  equal(goalRequestWeight(0x3fffffff, 100), 0x7ffffffe);
});
await test("goal primitives reject unsupported overflow and invalid inputs without drawing randomness", async () => {
  for (const args of [[-1, 50], [1.5, 50], [1, 101], [1, -1], [1, 50.5],
    [0x40000000, 100], [0x7fffffff, 50], [Infinity, 50], [true, 50]]) {
    await rejects(() => goalRequestWeight(...args), /Goal weight/);
  }
  let calls = 0;
  for (const weights of [null, [-1], [1.1], [true], [NaN], Array(2), Array(4097).fill(0),
    [0x7ffffffe, 1], [0x7fffffff]]) {
    await rejects(() => chooseGoalRequest(weights, () => { calls++; return 0; }), /Goal/);
  }
  equal(calls, 0);
  for (const sample of [-1, 32768, .5, NaN, true]) {
    await rejects(() => chooseGoalRequest([1], () => sample), /rand sample/);
  }
  await rejects(() => chooseGoalRequest([1], null), /Goal selection/);
});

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
  await rejects(() => run([op("startBlockLoop1", 0), op("alignBallToPtSetup3", 0, 0, 0), op("endBlock0")]), /Unsupported alignBallToPtSetup3.*pool word/);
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
  await rejects(() => runTrace(root, actions, async () => stateScript([op("alignBallToPtSetup3", 0, 0, 0)], actions[0]), 1,
    { model: stateModel(actions), initialState: 1 }), /Unsupported alignBallToPtSetup3/);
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
  await rejects(() => run([op("startBlockChance1", 0), op("alignBallToPtSetup3", 0, 0, 0), op("endBlock0")]), /Unsupported/);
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
  equal(trace.finalMotion, { yaw: 6, channelYaw: 6, drift: 2, mode: "drift", target: 0, aimEnabled: false,
    velocity: 0, rate: 10, acceleration: 10 / 3, damping: .9, braking: 0,
    alignment: { target: 0, pending: false, remaining: 0, increment: 0, accumulated: 0 } });
});
await test("drift wraps both directions and records the commanded step", async () => {
  const trace = await run([op("setFudgerDrift2", 0, 127), op("sequence2", 0, 2),
    op("setFudgerDrift2", 0, -128), op("sequence2", 3, 4)]);
  equal(trace.motionFrames.map(item => item.yaw), [127, -2, 125, -3, 125]);
  equal(trace.motionFrames.map(item => item.step), [127, 127, 127, -128, -128]);
});
await test("drift uses signed 32-bit addition before native normalization", () => {
  const motion = new YawMotion();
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
  equal([trace.finalMotion.yaw, trace.finalMotion.drift, trace.finalMotion.mode], [6, -5, "drift"]);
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
  equal([trace.finalMotion.yaw, trace.finalMotion.drift, trace.finalMotion.mode], [0, 5, "drift"]);
  equal((await run([op("frame", 0)])).motionFrames, [{ yaw: 0, step: 0 }]);
});
await test("other channels, alignment and invalid motion values are rejected", async () => {
  for (const channel of [-1, 1, 58, 59, 72]) {
    await rejects(() => run([op("setFudgerDrift2", channel, 2)]), /Unsupported Fudger channel/);
  }
  await rejects(() => run([op("alignBallToPtSetup3", 0, 0, 0)]), /Unsupported/);
  for (const value of [NaN, 1.5, 0x80000000, -0x80000001]) {
    await rejects(() => new YawMotion().set(0, value), /signed 32-bit/);
    await rejects(() => normalizePetzAngle(value), /signed 32-bit/);
  }
});

await test("native yaw baseline is idle with aiming disabled and recovered rate defaults", () => {
  equal(new YawMotion().snapshot(), { yaw: 0, channelYaw: 0, drift: 0, mode: "idle", target: 0, aimEnabled: false,
    velocity: 0, rate: 10, acceleration: 10 / 3, damping: .9, braking: 0,
    alignment: { target: 0, pending: false, remaining: 0, increment: 0, accumulated: 0 } });
});
await test("setting a target selects aim but does not enable it", async () => {
  const trace = await run([op("setFudgerTarget2", 0, 20), op("sequence2", 0, 2)]);
  equal(trace.motionFrames, Array.from({ length: 3 }, () => ({ yaw: 0, step: 0 })));
  equal([trace.finalMotion.mode, trace.finalMotion.target, trace.finalMotion.aimEnabled], ["aim", 20, false]);
});
await test("aim accelerates, brakes and captures its target in both directions", async () => {
  for (const sign of [1, -1]) {
    const trace = await run([op("setFudgeAimDefaults5", 0, 1000, 5, 100, 0),
      op("setFudgerTarget2", 0, sign * 20), op("enableFudgeAim1", 0), op("sequence2", 0, 6)]);
    equal(trace.motionFrames.map(item => item.yaw), [2, 6, 12, 16, 18, 20, 20].map(yaw => yaw * sign));
    equal(trace.motionFrames.map(item => item.step), [2, 4, 6, 4, 2, 2, 0].map(step => step * sign));
    equal(trace.finalMotion.velocity, 0);
  }
});
await test("aim rounds signed halves away from zero before damping velocity", async () => {
  for (const sign of [1, -1]) {
    const trace = await run([op("setFudgeAimDefaults5", 0, 400, 2, 50, 0),
      op("setFudgerTarget2", 0, 30 * sign), op("enableFudgeAim1", 0), op("sequence2", 0, 2)]);
    equal(trace.motionFrames.map(item => item.yaw), [2, 5, 9].map(yaw => yaw * sign));
    equal(trace.finalMotion.velocity, 1.75 * sign);
  }
});
await test("native half-turn ties choose positive rotation even for target -128", async () => {
  for (const target of [-128, 128, 384]) {
    const trace = await run([op("setFudgeAimDefaults5", 0, 1000, 5, 100, 0),
      op("setFudgerTarget2", 0, target), op("enableFudgeAim1", 0), op("frame", 0)]);
    equal(trace.motionFrames, [{ yaw: 2, step: 2 }]);
  }
});
await test("wrapped aiming retains native raw-target braking and capture behavior", async () => {
  const trace = await run([op("setFudgerDrift2", 0, 126), op("frame", 0),
    op("setFudgeAimDefaults5", 0, 1000, 5, 100, 0), op("setFudgerTarget2", 0, -126),
    op("enableFudgeAim1", 0), op("sequence2", 1, 6)]);
  equal(trace.motionFrames.map(item => item.yaw), [126, 128, -124, -122, -122, -124, -126]);
  equal(trace.motionFrames.map(item => item.step), [126, 2, 4, 2, 0, -2, -2]);
});
await test("aim disabling freezes velocity; reenabling resumes it without affecting drift", async () => {
  const trace = await run([op("setFudgeAimDefaults5", 0, 1000, 5, 100, 0),
    op("setFudgerTarget2", 0, 20), op("enableFudgeAim1", 0), op("frame", 0),
    op("disableFudgeAim1", 0), op("sequence2", 1, 2), op("enableFudgeAim1", 0), op("frame", 3),
    op("setFudgerDrift2", 0, -3), op("disableFudgeAim1", 0), op("frame", 4)]);
  equal(trace.motionFrames.map(item => item.yaw), [2, 2, 2, 6, 3]);
  equal(trace.finalMotion.velocity, 4);
});
await test("rate and enable commands do not switch idle or drift to aim", async () => {
  const trace = await run([op("enableFudgeAim1", 0), op("setFudgerRate2", 0, 200),
    op("frame", 0), op("setFudgerDrift2", 0, 3), op("setFudgerRate2", 0, 1000), op("frame", 1)]);
  equal(trace.motionFrames.map(item => item.yaw), [0, 3]);
  equal(trace.finalMotion.mode, "drift");
});
await test("rate changes scale hundredths, clamp acceleration to one and preserve velocity", () => {
  const motion = new YawMotion();
  motion.setTarget(0, 40); motion.enableAim(0, true); motion.advance();
  const velocity = motion.velocity;
  motion.setRate(0, 50);
  equal([motion.rate, motion.acceleration, motion.velocity], [.5, 1, velocity]);
});
await test("zero rate clamps movement but permits native near-target capture", async () => {
  const trace = await run([op("setFudgerRate2", 0, 0), op("enableFudgeAim1", 0),
    op("setFudgerTarget2", 0, 20), op("frame", 0), op("setFudgerTarget2", 0, 1), op("frame", 1)]);
  equal(trace.motionFrames.map(item => item.yaw), [0, 1]);
});
await test("defaults retain negative optional fields and reset restores stored rates only", () => {
  const motion = new YawMotion();
  motion.setDefaults(0, 800, 4, 50, 2);
  motion.setDefaults(0, 400, -1, -1, -1);
  equal([motion.rate, motion.acceleration, motion.damping, motion.braking], [4, 1, .5, 2]);
  motion.setRate(0, 1600); motion.setTarget(0, 40); motion.enableAim(0, true); motion.advance();
  const { yaw, velocity } = motion.snapshot();
  motion.reset(0);
  equal([motion.rate, motion.acceleration, motion.damping, motion.braking], [4, 1, .5, 2]);
  equal([motion.mode, motion.yaw, motion.velocity, motion.aimEnabled, motion.target], ["idle", yaw, velocity, true, 40]);
  equal(motion.advance(), { yaw, step: 0 });
});
await test("braking parameter divides predicted stopping distance", async () => {
  const trace = await run([op("setFudgeAimDefaults5", 0, 1000, 5, 100, 1),
    op("setFudgerTarget2", 0, 20), op("enableFudgeAim1", 0), op("sequence2", 0, 4)]);
  equal(trace.motionFrames.map(item => item.yaw), [2, 6, 12, 20, 26]);
});
await test("called scripts inherit aim settings and completion targets do not rewrite frames", async () => {
  const root = script([op("setFudgeAimDefaults5", 0, 1000, 5, 100, 0),
    op("enableFudgeAim1", 0), op("setFudgerTarget2", 0, 20), op("playAction2", 2, 2),
    op("frame", 9), op("setFudgerTarget2", 0, -20)]);
  const child = script([op("frame", 0)], 2);
  const trace = await runTrace(root, [{ id: 2, scriptCount: 1 }], async () => child);
  equal(trace.motionFrames.map(item => item.yaw), [2, 6, 12]);
  equal([trace.finalMotion.yaw, trace.finalMotion.target], [12, -20]);
});
await test("random motion operands follow source order and are evaluated only on selected paths", async () => {
  const trace = await run([op("startBlockChance1", 0), op("setFudgerTarget2", 0, rand(-20, 20)),
    op("endBlock0"), op("setFudgeAimDefaults5", rand(0, 0), rand(400, 500), rand(2, 4), rand(50, 100), rand(0, 2)),
    op("enableFudgeAim1", 0), op("setFudgerTarget2", 0, rand(10, 30)), op("cueCode1", 19), op("sequence2", 0, 1)]);
  equal([trace.finalMotion.rate, trace.finalMotion.acceleration, trace.finalMotion.damping,
    trace.finalMotion.braking, trace.finalMotion.target], [4.5, 1.125, .52, 1, 26]);
  equal(trace.motionFrames.map(item => item.yaw), [1, 3]);
  equal(trace.frameCueMasks, [1 << 19, 0]);
});
await test("automatic transitions share the yaw controller with their destination action", async () => {
  const actions = [action(1, 1, 2), action(2, 2, 3, false)];
  const bridge = stateScript([op("setFudgeAimDefaults5", 0, 1000, 5, 100, 0),
    op("setFudgerTarget2", 0, 20), op("frame", 0)], actions[0]);
  const root = stateScript([op("enableFudgeAim1", 0), op("frame", 1)], actions[1]);
  const trace = await runTrace(root, actions, async () => bridge, 1,
    { model: stateModel(actions), initialState: 1 });
  equal(trace.motionFrames, [{ yaw: 0, step: 0 }, { yaw: 2, step: 2 }]);
  equal([trace.finalState, trace.transitionCount, trace.finalMotion.target], [3, 1, 20]);
});
await test("unsupported channel expressions are blocked even inside skipped branches", async () => {
  for (const channel of [1, 59, rand(0, 1)]) {
    await rejects(() => run([op("startBlockChance1", 0), op("setFudgerTarget2", channel, 20), op("endBlock0")]), /Unsupported Fudger channel/);
  }
});
await test("invalid and unverified aim parameters fail explicitly", async () => {
  for (const args of [[0, -1, 3, 90, 0], [0, 1000, 0, 90, 0], [0, 1000, 3, 101, 0],
    [0, 1000, 3, 90, 0x7fffffff]]) {
    await rejects(() => run([op("setFudgeAimDefaults5", ...args)]), /Unsupported aim defaults/);
  }
  await rejects(() => run([op("setFudgerRate2", 0, -1)]), /Negative aim rates/);
  await rejects(() => run([op("setFudgerNow2", 0, 10)]), /Unsupported/);
});
await test("aim stopping prediction shares the VM work budget", async () => {
  await rejects(() => run([op("setFudgeAimDefaults5", 0, 0x7fffffff, 0x7fffffff, 100, 0x7ffffffe),
    op("enableFudgeAim1", 0), op("setFudgerTarget2", 0, 128),
    op("sequence2", 0, TRACE_LIMITS.frames - 1)]), /Instruction budget exceeded/);
});

await test("alignment go without a pending request is an explicit no-op", async () => {
  const trace = await run([op("setFudgerDrift2", 0, 2), op("alignBallToPtGo0"),
    op("rand2", 10, 20), op("alignBallToPtStop0"), op("frame", 0)]);
  equal(trace.frameIds, [12, 0]);
  equal(trace.motionFrames.map(item => item.yaw), [2, 4]);
  equal(trace.alignmentRequest, { armed: false, queued: false });
  assert(trace.events.some(event => event.includes("no pending setup")), "Missing no-setup explanation");
});
await test("timed alignment starts after the triggering frame and ends at the counted boundary", async () => {
  const trace = await run([op("alignFudgeBallToPtSetup2", 0, 8), op("alignBallToPtGo0"),
    op("sequence2", 0, 4), op("alignBallToPtStop0"), op("frame", 5)]);
  equal(trace.motionFrames.map(item => item.yaw), [0, 2, 4, 6, 8, 8]);
  equal(trace.finalMotion.mode, "idle");
  equal(trace.finalMotion.aimEnabled, false);
  equal(trace.finalMotion.alignment, { target: 8, pending: false, remaining: 0, increment: 2, accumulated: 8 });
});
await test("fractional alignment truncates cumulative changes in both directions", async () => {
  for (const sign of [-1, 1]) {
    const trace = await run([op("alignFudgeBallToPtSetup2", 0, sign * 10), op("alignBallToPtGo0"),
      op("sequence2", 0, 4)]);
    equal(trace.motionFrames.map(item => item.yaw), [0, 2, 5, 7, 10].map(yaw => yaw * sign));
    equal(trace.motionFrames.map(item => item.step), [0, 2, 3, 2, 3].map(step => step * sign));
  }
});
await test("alignment uses the post-frame heading rather than the heading at the go command", async () => {
  const trace = await run([op("setFudgerDrift2", 0, 2), op("alignFudgeBallToPtSetup2", 0, 10),
    op("alignBallToPtGo0"), op("sequence2", 0, 4)]);
  equal(trace.motionFrames.map(item => item.yaw), [2, 4, 6, 8, 10]);
});
await test("alignment wraps by shortest direction with positive half-turn ties", () => {
  const motion = new YawMotion();
  motion.set(0, 126); motion.advance(); motion.setupAlignment(0, -126); motion.beginAlignment(2);
  equal([motion.advance(), motion.advance()], [{ yaw: 128, step: 2 }, { yaw: -126, step: 2 }]);
  for (const target of [-128, 128]) {
    const half = new YawMotion();
    half.setupAlignment(0, target); half.beginAlignment(2);
    equal([half.advance().yaw, half.advance().yaw], [64, 128]);
  }
});
await test("setup does not change mode; zero following frames retain the channel setup", async () => {
  const trace = await run([op("setFudgerDrift2", 0, 3), op("alignFudgeBallToPtSetup2", 0, 20),
    op("frame", 0), op("alignBallToPtGo0"), op("frame", 1), op("alignBallToPtStop0")]);
  equal(trace.motionFrames.map(item => item.yaw), [3, 6]);
  equal([trace.finalMotion.mode, trace.finalMotion.alignment.pending], ["drift", true]);
  equal(trace.alignmentRequest, { armed: false, queued: false });
});
await test("alignment commands without frames report pending state without inventing a pose", async () => {
  const trace = await run([op("alignFudgeBallToPtSetup2", 0, 20), op("alignBallToPtGo0")]);
  equal(trace.motionFrames, []);
  equal(trace.alignmentRequest, { armed: false, queued: true });
  equal([trace.finalMotion.mode, trace.finalMotion.alignment.pending], ["idle", true]);
});
await test("lookahead counts prepared sequence frames but does not expand loops or execute branches", async () => {
  const trace = await run([op("alignFudgeBallToPtSetup2", 0, 12), op("alignBallToPtGo0"), op("frame", 0),
    op("startBlockLoop1", 2), op("sequence2", 1, 2), op("endBlock0"),
    op("startBlockChance1", 0), op("frame", 3), op("endBlock0"), op("alignBallToPtStop0")]);
  equal(trace.motionFrames.map(item => item.yaw), [0, 4, 8, 12, 12]);
  assert(trace.events.some(event => event.includes("3 following frames")), "Lookahead used runtime rather than lexical frame count");
});
await test("stop is a counting delimiter, not immediate cancellation of an active alignment", async () => {
  const trace = await run([op("alignFudgeBallToPtSetup2", 0, 8), op("alignBallToPtGo0"), op("frame", 0),
    op("startBlockChance1", 0), op("sequence2", 1, 4), op("endBlock0"),
    op("alignBallToPtStop0"), op("frame", 5)]);
  equal(trace.motionFrames.map(item => item.yaw), [0, 2]);
  equal([trace.finalMotion.mode, trace.finalMotion.alignment.remaining], ["align", 3]);
});
await test("lookahead consumes random frame draws but not random command operands", async () => {
  const trace = await run([op("alignFudgeBallToPtSetup2", 0, 8), op("alignBallToPtGo0"), op("frame", 0),
    op("rand2", 10, 20), op("setFudgerRate2", 0, rand(100, 200)), op("alignBallToPtStop0")]);
  equal(trace.frameIds, [0, 14]);
  equal(trace.motionFrames.map(item => item.yaw), [0, 8]);
  equal(trace.finalMotion.rate, 1.5);
});
await test("alignment setup crosses calls and lookahead stays in the current script", async () => {
  const root = script([op("alignFudgeBallToPtSetup2", 0, 8), op("playAction2", 2, 1), op("frame", 9)]);
  const child = script([op("alignBallToPtGo0"), op("sequence2", 0, 2)], 2);
  const trace = await runTrace(root, [{ id: 2, scriptCount: 1 }], async () => child);
  equal(trace.motionFrames.map(item => item.yaw), [0, 4, 8, 8]);
  equal(trace.finalMotion.alignment.remaining, 0);
});
await test("lookahead skips call operands while child frames still advance an active alignment", async () => {
  const root = script([op("alignFudgeBallToPtSetup2", 0, 8), op("alignBallToPtGo0"),
    op("frame", 0), op("playAction2", 2, 1), op("frame", 9)]);
  const child = script([op("sequence2", 1, 2)], 2);
  const trace = await runTrace(root, [{ id: 2, scriptCount: 1 }], async () => child);
  equal(trace.motionFrames.map(item => item.yaw), [0, 8, 8, 8]);
  assert(trace.events.some(event => event.includes("1 following frames")), "Lookahead expanded a child call");
});
await test("reenabling aim does not override alignment and later targets can switch it to aim", () => {
  const motion = new YawMotion();
  motion.setupAlignment(0, 8); motion.beginAlignment(4); motion.enableAim(0, true);
  equal(motion.advance(), { yaw: 2, step: 2 });
  motion.setTarget(0, 20);
  equal(motion.mode, "aim");
  equal(motion.advance(), { yaw: 5, step: 3 });
});
await test("alignment snapshots are detached and invalid channels/targets are rejected", async () => {
  const motion = new YawMotion();
  motion.setupAlignment(0, 8); motion.beginAlignment(4);
  const snapshot = motion.snapshot();
  motion.advance();
  equal(snapshot.alignment.remaining, 4);
  for (const target of [-129, 129, 1.5]) {
    await rejects(() => run([op("alignFudgeBallToPtSetup2", 0, target)]), /Alignment targets|Unsupported operand/);
  }
  await rejects(() => run([op("alignFudgeBallToPtSetup2", 1, 8)]), /Unsupported Fudger channel/);
  await rejects(() => run([op("alignBallToPtSetup3", 0, 20, 30)]), /Unsupported alignBallToPtSetup3/);
});
await test("lookahead shares the work budget even when counted future frames are skipped", async () => {
  await rejects(() => run([op("startBlockLoop1", 10), op("alignFudgeBallToPtSetup2", 0, 128),
    op("alignBallToPtGo0"), op("frame", 0), op("startBlockChance1", 0),
    op("sequence2", 1, 4090), op("endBlock0"), op("endBlock0")]), /Instruction budget exceeded/);
});

const glueInfo = (frameIds, headings = [0, 0]) =>
  ({ frameIds, frameHeadings: headings, baseBallCount: 67, defaultGlueBall: 50 });
const runGlue = (body, resolver = async ids => glueInfo(ids)) =>
  runTrace(script(body), [], noCalls, 1, null, resolver);

await test("shared script loader caches calls and glue pairs and honors the saved default anchor", async () => {
  const original = globalThis.fetch;
  const calls = [];
  const root = script([op("frame", 0), op("glueScripts0"), op("playAction2", 2, 1),
    op("frame", 0), op("glueScripts0"), op("playAction2", 2, 1)]);
  try {
    globalThis.fetch = async (url, options) => {
      calls.push({ url, options });
      const result = options ? glueInfo(JSON.parse(options.body).frameIds) : script([op("frame", 1)], 2);
      return new Response(JSON.stringify(result));
    };
    const options = { breedId: "cat-test", source: "species:CAT", defaultGlueBall: 7 };
    const trace = await traceAction(root, [{ id: 2, scriptCount: 1 }], options);
    equal(trace.frameIds, [0, 1, 0, 1]);
    equal(trace.frameGlueBalls, [null, 7, null, 7]);
    equal(calls.length, 2);
    assert(calls.some(call => call.url === "/api/scripts/cat-test?source=species%3ACAT&action=2&script=0"),
      "Wrong source or variant");
    equal(JSON.parse(calls.find(call => call.options).options.body), { frameIds: [0, 1] });
    const stock = await traceAction(root, [{ id: 2, scriptCount: 1 }], { ...options, defaultGlueBall: undefined });
    equal(stock.frameGlueBalls, [null, 50, null, 50]);
    globalThis.fetch = async () => new Response('{"error":"Fixture script unavailable"}', { status: 422 });
    await rejects(() => traceAction(root, [{ id: 2, scriptCount: 1 }], options), /Fixture script unavailable/);
  } finally { globalThis.fetch = original; }
});

await test("glue affects only the next emitted frame, retaining cues and completion requests", async () => {
  const pairs = [];
  const trace = await runGlue([op("sequence2", 10, 12), op("glueScripts0"), op("cueCode1", 22),
    op("sequence2", 20, 22), op("glueScriptsBall1", 6)], async ids => {
    pairs.push(ids); return glueInfo(ids);
  });
  equal(pairs, [[12, 20]]);
  equal(trace.frameGlueBalls, [null, null, null, 50, null, null]);
  equal(trace.frameCueMasks, [0, 0, 0, 1 << 22, 0, 0]);
  equal(trace.completionGlue, 6);
  equal(trace.motionFrames.map(frame => frame.yaw), [0, 0, 0, 0, 0, 0]);
});
await test("last glue wins and invalid explicit indices select the base default", async () => {
  for (const index of [-1, 0, 6, 66, 67, 0x7fffffff]) {
    const trace = await runGlue([op("frame", 0), op("glueScripts0"), op("glueScriptsBall1", rand(index, index)), op("frame", 1)]);
    equal(trace.frameGlueBalls, [null, index >= 0 && index < 67 ? index : 50]);
  }
});
await test("glue correction threshold excludes both -6 and +6", async () => {
  for (const difference of [-7, -6, 0, 6, 7]) {
    const trace = await runGlue([op("frame", 0), op("glueScripts0"), op("frame", 1)],
      async ids => glueInfo(ids, [0, difference]));
    equal(trace.motionFrames[1].yaw, Math.abs(difference) > 6 ? difference : 0);
    equal(trace.finalMotion.channelYaw, 0);
  }
});
await test("glue compares raw headings across wrap but interpolates the short correction", async () => {
  const trace = await runGlue([op("frame", 0), op("glueScripts0"), op("frame", 1)],
    async ids => glueInfo(ids, [127, -127]));
  equal(trace.motionFrames[1], { yaw: 2, step: 2 });
});
await test("glue physical correction preserves native signed half-turn endpoints", () => {
  const motion = new YawMotion();
  motion.set(0, 128); motion.advance();
  equal(motion.correctFrameHeading(-256), 0);
  equal([motion.yaw, motion.channelYaw], [-128, 128]);
});
await test("invalid raw frame headings suppress rotation without suppressing anchoring", async () => {
  for (const headings of [[null, 64], [64, null], [null, null]]) {
    const trace = await runGlue([op("frame", 0), op("glueScripts0"), op("frame", 1)],
      async ids => glueInfo(ids, headings));
    equal(trace.frameGlueBalls, [null, 50]);
    equal(trace.motionFrames[1], { yaw: 0, step: 0 });
  }
});
await test("glue correction follows motion but timed setup reads the pre-glue channel", async () => {
  const trace = await runGlue([op("frame", 0), op("setFudgerDrift2", 0, 2),
    op("alignFudgeBallToPtSetup2", 0, 10), op("alignBallToPtGo0"), op("glueScripts0"),
    op("sequence2", 1, 5)], async ids => glueInfo(ids, [0, 64]));
  equal(trace.motionFrames.map(frame => frame.yaw), [0, 66, 68, 70, 72, 74]);
  equal(trace.finalMotion.alignment.increment, 2);
});
await test("next drift update consumes glue-corrected physical heading", async () => {
  const trace = await runGlue([op("setFudgerDrift2", 0, 2), op("frame", 0),
    op("glueScripts0"), op("sequence2", 1, 2)], async ids => glueInfo(ids, [0, 64]));
  equal(trace.motionFrames.map(frame => frame.yaw), [2, 68, 70]);
  equal(trace.finalMotion.channelYaw, 70);
});
await test("glue crosses call and return boundaries", async () => {
  const root = script([op("frame", 0), op("glueScriptsBall1", 6), op("playAction2", 2, 1), op("frame", 2)]);
  const trace = await runTrace(root, [{ id: 2, scriptCount: 1 }],
    async () => script([op("frame", 1), op("glueScripts0")], 2), 1, null, async ids => glueInfo(ids));
  equal(trace.frameGlueBalls, [null, 6, 50]);
});
await test("glue follows actual loops and skips rather than lexical frames", async () => {
  const pairs = [];
  const trace = await runGlue([op("frame", 0), op("startBlockLoop1", 2), op("glueScripts0"),
    op("startBlockChance1", 0), op("frame", 9), op("endBlock0"),
    op("sequence2", 1, 2), op("endBlock0")], async ids => { pairs.push(ids); return glueInfo(ids); });
  equal(pairs, [[0, 1], [2, 1]]);
  equal(trace.frameGlueBalls, [null, 50, null, 50, null]);
});
await test("initial-pose absence and missing metadata fail without partial playback", async () => {
  await rejects(() => runGlue([op("glueScripts0"), op("frame", 0)]), /preceding emitted pose/);
  await rejects(() => run([op("frame", 0), op("glueScripts0"), op("frame", 1)]), /frame-metadata resolver/);
  await rejects(() => runGlue([op("frame", 0), op("glueScripts0"), op("frame", 1)],
    async () => { throw new Error("Metadata unavailable"); }), /Metadata unavailable/);
});
await test("malformed or mismatched glue metadata is rejected", async () => {
  for (const change of [{ frameIds: [1, 0] }, { frameHeadings: [0, 129] },
    { frameHeadings: [NaN, 0] }, { frameHeadings: [0] }, { baseBallCount: 0 },
    { defaultGlueBall: 67 }, { defaultGlueBall: -1 }]) {
    await rejects(() => runGlue([op("frame", 0), op("glueScripts0"), op("frame", 1)],
      async ids => ({ ...glueInfo(ids), ...change })), /Invalid or mismatched/);
  }
});
await test("unconsumed glue never invents a final pose or resolves geometry", async () => {
  const trace = await runGlue([op("glueScripts0")], noCalls);
  equal(trace.frameGlueBalls, []);
  equal(trace.completionGlue, -1);
});
await test("head-tracking and predictive positioning remain blocked with glue", async () => {
  await rejects(() => runGlue([op("lookAtUser0"), op("glueScripts0")]), /Unsupported lookAtUser0/);
  await rejects(() => runGlue([op("alignBallToPtSetup3", 0, 0, 0), op("glueScripts0")]), /Unsupported alignBallToPtSetup3/);
});

await test("sound play selects one candidate, not all operands", async () => {
  const trace = await run([op("soundPlay5", -1, 10, -1, 20, 30), op("frame", 0)]);
  equal(trace.sounds.map(event => [event.id, event.frameIndex]), [[10, 0]]);
  equal((await run([op("soundPlay3", 10, 20, 30)], 1500)).sounds.map(event => event.id), [30]);
});
await test("single-candidate sounds still consume the native choice draw", async () => {
  equal((await run([op("soundPlay1", 7), rand(0, 99)])).frameIds, [36]);
  equal((await run([op("soundPlay2", -1, -2), rand(0, 99)])).frameIds, [23]);
});
await test("sound operands resolve before candidate selection", async () => {
  const trace = await run([op("soundPlay2", rand(9, 9), -1), op("frame", 0)]);
  equal(trace.sounds.map(event => event.id), [9]);
});
await test("sound boundaries preserve command order and completion requests", async () => {
  const trace = await run([op("soundPlay1", 1), op("cueCode1", 22), op("sequence2", 0, 2),
    op("soundPlay2", 2, 2), op("soundPlay1", 3)]);
  equal(trace.sounds.map(event => [event.id, event.frameIndex]), [[1, 0], [2, 3], [3, 3]]);
  equal(trace.frameCueMasks, [1 << 22, 0, 0]);
  equal(trace.completionCueMask, 0);
});
await test("sound events follow calls, returns, repetitions and skipped blocks", async () => {
  const trace = await runTrace(script([op("soundPlay1", 1), op("playAction2", 2, 2), op("soundPlay1", 3)]),
    [{ id: 2, scriptCount: 1 }], async () => script([op("startBlockChance1", 0),
      op("soundPlay1", 99), op("endBlock0"), op("soundPlay1", 2), op("frame", 0)], 2));
  equal(trace.sounds.map(event => [event.id, event.frameIndex]), [[1, 0], [2, 0], [2, 1], [3, 2]]);
});
await test("sound event budget is exact and prevents sound-only infinite loops", async () => {
  equal((await run([op("startBlockLoop1", 256), op("soundPlay1", 1), op("endBlock0")])).sounds.length, 256);
  await rejects(() => run([op("startBlockLoop1", 999), op("soundPlay1", 1), op("endBlock0")]), /Sound event budget/);
});
await test("unimplemented sound controls remain explicit failures", async () => {
  for (const instruction of [op("soundStop0"), op("soundQueue1", 1), op("soundSetPitch1", 20)]) {
    await rejects(() => run([op("startBlockLoop1", 0), instruction, op("endBlock0")]), /Unsupported/);
  }
});

function soundFixture(id) {
  const data = new ArrayBuffer(50), bytes = new Uint8Array(data), view = new DataView(data);
  for (const [offset, text] of [[0, "RIFF"], [8, "WAVEfmt "], [36, "data"]]) {
    bytes.set(new TextEncoder().encode(text), offset);
  }
  for (const [offset, value] of [[4, 42], [16, 16], [24, 22050], [28, 44100], [40, 6]]) view.setUint32(offset, value, true);
  for (const [offset, value] of [[20, 1], [22, 1], [32, 2], [34, 16], [44, id], [46, 0], [48, 0]]) view.setInt16(offset, value, true);
  return { metadata: { id, sampleCount: 3, sampleRate: 22050, channels: 1 }, data };
}
function soundContext() {
  const starts = [], sources = [];
  return { starts, sources, destination: {},
    createBufferSource() {
      const source = { connect() {}, disconnect() { this.disconnected = true; },
        start() { starts.push(Math.round(this.buffer.getChannelData(0)[0] * 32768)); },
        stop() { this.stopped = true; } };
      sources.push(source);
      return source;
    } };
}
await test("PCM preview preserves source sample rate and dispatches each boundary once", async () => {
  const { SoundPreview } = await import("/audio.js");
  const context = soundContext(), preview = new SoundPreview(context);
  const calls = [];
  await preview.prepare([{ id: 3, frameIndex: 0 }, { id: 3, frameIndex: 2 }, { id: 9, frameIndex: 3 }],
    async id => { calls.push(id); return soundFixture(id); });
  equal(calls, [3, 9]);
  preview.advance(0); preview.advance(0); preview.advance(1);
  equal(context.starts, [3]);
  preview.advance(2); preview.advance(3);
  equal(context.starts, [3, 3, 9]);
  equal(preview.buffers.get(3).sampleRate, 22050);
  context.sources[0].onended();
  equal(preview.active.size, 2);
  preview.stop();
  assert(context.sources.every(source => source.disconnected), "Audio nodes were not disconnected");
});
await test("stopping a preview cancels voices and prevents scrub-triggered replay", async () => {
  const { SoundPreview } = await import("/audio.js");
  const context = soundContext(), preview = new SoundPreview(context);
  await preview.prepare([{ id: 1, frameIndex: 0 }, { id: 2, frameIndex: 3 }], async id => soundFixture(id));
  preview.advance(0); preview.stop(); preview.advance(3);
  equal(context.starts, [1]);
  assert(context.sources[0].stopped, "Playing voice was not stopped");
});
await test("audio preparation failures never start partial playback", async () => {
  const { SoundPreview } = await import("/audio.js");
  const context = soundContext(), preview = new SoundPreview(context);
  await rejects(() => preview.prepare([{ id: 1, frameIndex: 0 }], async () => soundFixture(2)), /metadata/);
  await rejects(() => preview.prepare([{ id: 1, frameIndex: 0 }], async () => { throw new Error("Missing clip"); }), /Missing clip/);
  await rejects(() => preview.prepare(Array.from({ length: 33 }, (_, id) => ({ id, frameIndex: 0 })), noCalls), /32 distinct/);
  equal(context.starts, []);
});
await test("simultaneous sound voices are bounded", async () => {
  const { SoundPreview } = await import("/audio.js");
  const preview = new SoundPreview(soundContext());
  await preview.prepare(Array.from({ length: 33 }, () => ({ id: 1, frameIndex: 0 })), async id => soundFixture(id));
  await rejects(async () => preview.advance(0), /32 simultaneous/);
  preview.stop();
  equal(preview.active.size, 0);
});

await test("shared sound resolver preserves metadata and rejects both request failure stages", async () => {
  const { resolveSound } = await import("/audio.js");
  const original = globalThis.fetch;
  const calls = [], fixture = soundFixture(3);
  try {
    globalThis.fetch = async url => {
      calls.push(url);
      return url.startsWith("/api/sounds/")
        ? new Response(JSON.stringify({ ...fixture.metadata, url: "/fixture.wav" }))
        : new Response(fixture.data);
    };
    const result = await resolveSound("cat-test", 3);
    equal(calls, ["/api/sounds/cat-test?id=3", "/fixture.wav"]);
    equal([...new Uint8Array(result.data)], [...new Uint8Array(fixture.data)]);
    equal(result.metadata.id, 3);
    globalThis.fetch = async () => new Response('{"error":"Missing native sound"}', { status: 422 });
    await rejects(() => resolveSound("cat-test", 3), /Missing native sound/);
    globalThis.fetch = async url => url.startsWith("/api/sounds/")
      ? new Response('{"url":"/fixture.wav"}') : new Response('{"error":"Missing WAV"}', { status: 404 });
    await rejects(() => resolveSound("cat-test", 3), /Missing WAV/);
  } finally { globalThis.fetch = original; }
});
await test("audio activation reports blocked and rejected resume and always clears its timeout", async () => {
  const { resumeSoundContext } = await import("/audio.js");
  let called = 0;
  await resumeSoundContext({ state: "running", resume() { called++; return Promise.resolve(); } });
  equal(called, 1);
  await rejects(() => resumeSoundContext({ state: "suspended", resume: async () => {} }), /blocked/);
  await rejects(() => resumeSoundContext({ resume: async () => { throw new Error("Resume rejected"); } }), /Resume rejected/);
  const originalSet = globalThis.setTimeout, originalClear = globalThis.clearTimeout;
  let delay, cleared;
  try {
    globalThis.setTimeout = (work, milliseconds) => { delay = milliseconds; queueMicrotask(work); return 42; };
    globalThis.clearTimeout = id => { cleared = id; };
    await rejects(() => resumeSoundContext({ resume: () => new Promise(() => {}) }), /did not start/);
    equal([delay, cleared], [5000, 42]);
  } finally {
    globalThis.setTimeout = originalSet;
    globalThis.clearTimeout = originalClear;
  }
});
await test("a voice which fails to start is disconnected before the error escapes", async () => {
  const { SoundPreview } = await import("/audio.js");
  const context = soundContext(), create = context.createBufferSource.bind(context);
  context.createBufferSource = () => {
    const source = create();
    source.start = () => { throw new Error("Source start rejected"); };
    return source;
  };
  const preview = new SoundPreview(context);
  await preview.prepare([{ id: 1, frameIndex: 0 }], async id => soundFixture(id));
  await rejects(() => preview.advance(0), /Source start rejected/);
  assert(context.sources[0].disconnected && context.sources[0].onended === null, "Failed source leaked");
  equal(preview.active.size, 0);
});

if (new URLSearchParams(location.search).get("installed") === "1") {
  async function read(url, options) {
    const response = await fetch(url, options);
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || `HTTP ${response.status}`);
    return result;
  }
  await test("installed Bulldog DOG 133 resolves and decodes both original sniff requests", async () => {
    const catalog = await read("/api/catalog");
    const breed = catalog.breeds.find(item => item.name === "Bulldog");
    const base = `/api/scripts/${breed.id}?source=species:DOG`;
    const summary = await read(base);
    const resolve = (id, variant) => read(`${base}&action=${id}&script=${variant}`);
    const trace = await runTrace(await resolve(133, 0), summary.actions, resolve, 1);
    equal(trace.frameIds, Array.from({ length: 15 }, (_, i) => 2980 + i));
    equal(trace.sounds.map(event => [event.id, event.frameIndex]), [[386, 0], [386, 9]]);
    const { SoundPreview } = await import("/audio.js");
    const context = soundContext(), preview = new SoundPreview(context);
    await preview.prepare(trace.sounds, async id => {
      const metadata = await read(`/api/sounds/${breed.id}?id=${id}`);
      equal([metadata.name, metadata.sampleRate, metadata.sampleCount], ["BD_SNIFF01", 22050, 5538]);
      const response = await fetch(metadata.url);
      assert(response.ok && response.headers.get("Content-Type") === "audio/wav", "Missing PCM audio response");
      return { metadata, data: await response.arrayBuffer() };
    });
    const buffer = preview.buffers.get(386);
    assert(buffer.getChannelData(0).some(sample => Math.abs(sample) > .001), "Decoded original sniff is silent");
    preview.advance(0); preview.advance(8); preview.advance(9);
    equal(context.sources.length, 2);
    preview.stop();
    const response = await fetch(`/api/sounds/${breed.id}?id=429`);
    equal(response.status, 422);
    assert((await response.json()).error.includes("XTRA01"), "Missing original sound was hidden");
  });
  for (const [actionId, firstSequence, secondSequence, glueIndex] of [
    [205, [3461, 3462, 3463, 3464, 3465], [3476, 3477, 3478, 3479, 3480], 5],
    [98, [3519, 3518, 3517, 3516, 3515, 3514, 3513, 3512, 3511], [3496, 3495, 3494, 3493, 3492, 3491], 9],
    [204, [3491, 3492, 3493, 3494, 3495, 3496], [3511, 3512, 3513, 3514, 3515, 3516, 3517, 3518, 3519], 6],
  ]) {
    await test(`installed DOG action ${actionId} joins original poses at the chest anchor`, async () => {
      const catalog = await read("/api/catalog");
      const breed = catalog.breeds.find(item => item.species === "dog");
      const base = `/api/scripts/${breed.id}?source=species:DOG`;
      const summary = await read(base);
      const resolve = (id, variant) => read(`${base}&action=${id}&script=${variant}`);
      const geometry = frameIds => read(`/api/frames/${breed.id}`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ frameIds }),
      });
      const trace = await runTrace(await resolve(actionId, 0), summary.actions, resolve, 1, null, geometry);
      equal(trace.frameIds, [...firstSequence, ...secondSequence]);
      equal(trace.frameGlueBalls, trace.frameIds.map((_, i) => i === glueIndex ? 50 : null));
      if (actionId !== 205) equal(trace.frameCueMasks[glueIndex], 1 << 22);
      const model = await geometry(trace.frameIds);
      if (actionId === 205) equal(model.frameHeadings.slice(4, 6), [61, 59]);
      const { prepareTraceModel, projectModel, drawModel } = await import("/renderer.js");
      const glued = prepareTraceModel(model, trace);
      for (const angle of [-80, -30, 0, 90]) {
        const before = projectModel(glued, (glueIndex - 1) / 15, angle, .9)[50];
        for (let sample = 0; sample <= 20; sample++) {
          const point = projectModel(glued, (glueIndex - 1 + sample / 20) / 15, angle, .9)[50];
          assert(Math.abs(point.x - before.x) < 1e-6 && Math.abs(point.y - before.y) < 1e-6,
            `Chest slid at angle ${angle}, interpolation sample ${sample}`);
        }
      }
      if (actionId === 205) {
        const plain = { ...model, motionFrames: trace.motionFrames };
        const a = projectModel(plain, 4 / 15, -30, 1)[50], b = projectModel(plain, 5 / 15, -30, 1)[50];
        assert(Math.hypot(a.x - b.x, a.y - b.y) > 50, "Fixture must expose the uncorrected jump");
      }
      const ctx = new OffscreenCanvas(640, 480).getContext("2d");
      drawModel(ctx, glued, { time: glueIndex / 15, angle: -30, scale: .9, x: 320, y: 380, centered: true });
      const pixels = ctx.getImageData(0, 0, 640, 360).data;
      let visible = 0;
      for (let i = 3; i < pixels.length; i += 4) if (pixels[i]) visible++;
      assert(visible > 1000, `Glued pet is not visibly rendered: ${visible} pixels`);
    });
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
  await test("installed CAT action 1 enables aiming without inventing a world target", async () => {
    const catalog = await read("/api/catalog");
    const breed = catalog.breeds.find(item => item.species === "cat");
    const base = `/api/scripts/${breed.id}?source=species:CAT`;
    const summary = await read(base);
    const resolve = (id, variant) => read(`${base}&action=${id}&script=${variant}`);
    const root = await resolve(1, 0);
    const before = JSON.stringify(root);
    const trace = await runTrace(root, summary.actions, resolve);
    equal(trace.frameIds, Array.from({ length: 21 }, (_, i) => 12576 + i));
    equal(trace.cues.map(cue => [cue.code, cue.frameIndex]), [[19, 2], [22, 10], [20, 12], [21, 20]]);
    equal(trace.motionFrames, Array.from({ length: 21 }, () => ({ yaw: 0, step: 0 })));
    equal([trace.finalMotion.mode, trace.finalMotion.aimEnabled], ["idle", true]);
    equal(JSON.stringify(root), before);

    // A synthetic caller supplies the target; the installed child script is unchanged.
    const caller = script([op("setFudgeAimDefaults5", 0, 1000, 5, 100, 0),
      op("setFudgerTarget2", 0, 20), op("playAction2", 1, 1)], 99999);
    const aiming = await runTrace(caller, summary.actions, resolve);
    equal(aiming.frameIds, trace.frameIds);
    equal(aiming.frameCueMasks, trace.frameCueMasks);
    equal(aiming.motionFrames.map(item => item.yaw), [2, 6, 12, 16, 18, ...Array(16).fill(20)]);
    const model = await read(`/api/frames/${breed.id}`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ frameIds: aiming.frameIds }),
    });
    const { drawModel } = await import("/renderer.js");
    const pixels = motionFrames => {
      const canvas = new OffscreenCanvas(640, 480);
      const ctx = canvas.getContext("2d");
      drawModel(ctx, { ...model, motionFrames }, {
        time: 5 / 15, angle: 0, scale: .9, x: 320, y: 380, centered: true,
      });
      return ctx.getImageData(0, 0, 640, 360).data;
    };
    const plain = pixels(trace.motionFrames), turned = pixels(aiming.motionFrames);
    let changed = 0;
    for (let i = 0; i < plain.length; i += 4) {
      if (plain[i] !== turned[i] || plain[i + 1] !== turned[i + 1] ||
          plain[i + 2] !== turned[i + 2] || plain[i + 3] !== turned[i + 3]) changed++;
    }
    assert(changed > 1000, `Accelerated target not visibly applied: ${changed} changed pixels`);
  });
  await test("installed DOG action 291 turns during its child's enabled-aim window", async () => {
    const catalog = await read("/api/catalog");
    const breed = catalog.breeds.find(item => item.species === "dog");
    const base = `/api/scripts/${breed.id}?source=species:DOG`;
    const summary = await read(base);
    const resolve = (id, variant) => read(`${base}&action=${id}&script=${variant}`);
    const trace = await runTrace(await resolve(291, 9), summary.actions, resolve);
    equal(trace.frameIds, Array.from({ length: 21 }, (_, i) => 8175 + i));
    equal(trace.motionFrames.map(item => item.yaw), [...Array(6).fill(0), 3, 9, 18, 28, 38, 48, 58, ...Array(8).fill(58)]);
    equal([trace.finalMotion.target, trace.finalMotion.aimEnabled, trace.finalMotion.yaw], [119, false, 58]);
    equal(trace.cues.map(cue => [cue.code, cue.frameIndex]), [[0, 13], [27, 13]]);
    assert(trace.events.some(event => event.includes("no pending setup")), "No-setup alignment not explained");
    const model = await read(`/api/frames/${breed.id}`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ frameIds: trace.frameIds }),
    });
    const { projectModel } = await import("/renderer.js");
    const turned = projectModel({ ...model, motionFrames: trace.motionFrames }, 12 / 15, 0, 1);
    const plain = projectModel(model, 12 / 15, 0, 1);
    assert(turned.some((point, i) => Math.abs(point.x - plain[i].x) > 50), "Original dog's turning was not projected");
  });
  await test("installed CAT action 398 performs timed yaw alignment for a synthetic caller", async () => {
    const catalog = await read("/api/catalog");
    const breed = catalog.breeds.find(item => item.species === "cat");
    const base = `/api/scripts/${breed.id}?source=species:CAT`;
    const summary = await read(base);
    const resolve = (id, variant) => read(`${base}&action=${id}&script=${variant}`);
    const child = await resolve(398, 0);
    const before = JSON.stringify(child);
    const caller = script([op("alignFudgeBallToPtSetup2", 0, 128), op("playAction2", 398, 1)], 99999);
    const trace = await runTrace(caller, summary.actions, async () => child);
    equal(trace.frameIds, [...Array.from({ length: 12 }, (_, i) => 1282 + i), 1293, 1294, 1295, 1296, 1297]);
    equal(trace.motionFrames.map(item => item.yaw), [0, 0, 0, 0, 16, 32, 48, 64, 80, 96, 112, 128, 128, 128, 128, 128, 128]);
    equal(trace.cues.map(cue => [cue.code, cue.frameIndex]), [[23, 10], [24, 10], [25, 10], [26, 10], [0, 12]]);
    equal([trace.finalMotion.mode, trace.finalMotion.alignment.remaining], ["idle", 0]);
    equal(JSON.stringify(child), before);
    assert(trace.events.some(event => event.includes("after output frame 4: 8 following frames")), "Wrong alignment start/count");
    const model = await read(`/api/frames/${breed.id}`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ frameIds: trace.frameIds }),
    });
    const { projectModel } = await import("/renderer.js");
    const turned = projectModel({ ...model, motionFrames: trace.motionFrames }, 7 / 15, 0, 1);
    const plain = projectModel(model, 7 / 15, 0, 1);
    assert(turned.some((point, i) => Math.abs(point.x - plain[i].x) > 50), "Timed yaw was not projected");
  });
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
    equal([trace.finalMotion.yaw, trace.finalMotion.drift, trace.finalMotion.mode], [30, 0, "drift"]);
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
