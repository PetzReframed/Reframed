// The baby's goal manager (createGoalManager in web/babyz/entry-playback.mjs): GoalManager's slots, AddGoal's rules,
// UpdateGoals and the plans' steps, on a page that records what the plans ask of it (babyz/autonomous-play.md).
import assert from "node:assert/strict";
import test from "node:test";
import {createGoalManager, searchEventGoals} from "../../web/babyz/entry-playback.mjs";

// The page the manager drives: its shell count of updates, the goals its draw adds in turn, the words its generator
// gives, and the calls the plans make.
function page({asleep = false, fails = () => false, words = []} = {}) {
  let frames = 0;
  const calls = [];
  const record = name => (...args) => { calls.push([name, ...args]); };
  return {
    calls, next: [], words,
    tick(count = 1) { frames += count; },
    frames: () => frames,
    asleep: () => asleep,
    hasPause: () => true, handToy: () => null, inHand: () => false, diaper: () => 0, energy: () => 50,
    random() {
      assert.ok(words.length, "unexpected random draw");
      return words.shift();
    },
    started: record("started"), spriteWord: () => null,
    generate(manager) {
      calls.push(["generate"]);
      const goal = this.next.shift();
      if (goal) manager.addGoal(goal);
    },
    playScript: record("playScript"), lookAround: record("lookAround"), highchair: record("highchair"),
    inCrib: record("inCrib"), sleep: record("sleep"), reach: record("reach"), vocalize: record("vocalize"),
    lookAtRandomPoint: record("lookAtRandomPoint"), lookAtUser: record("lookAtUser"),
    lookAtUserEarCock: record("lookAtUserEarCock"),
    reachFails(toy, seconds) {
      calls.push(["reachFails", toy, seconds]);
      return fails(seconds);
    },
  };
}
const goalsOf = manager => manager.slots.filter(slot => slot.id !== -1)
  .map(({id, priority, status}) => [id, priority, status]);

function investigating(words, size = 40, toy = {}) {
  const view = page({words}), steps = [];
  const room = {present: true, near: true};
  Object.assign(view, {
    canInvestigate: item => room.present && item === toy,
    toyAboveHorizon: () => room.high,
    toySize: () => size,
    rootedToy: () => false,
    locomoteToSprite(item, options) {
      assert.equal(item, toy);
      assert.deepEqual(options, {reach: 100, tolerance: 32, area: 1, sit: true, waitBelow: false});
      steps.push("approach");
      return true;
    },
    watch(item, action) { assert.equal(item, toy); steps.push(action); },
    reached(item, options) {
      assert.equal(item, toy);
      assert.equal(options.tolerance, 32);
      return room.near;
    },
    learnToy(item) { assert.equal(item, toy); steps.push("learn"); },
  });
  const goals = createGoalManager(view);
  goals.addGoal({id: 16, priority: 75, sprite: toy});
  goals.update();
  return {goals, steps, room, view};
}

test("investigation can finish immediately or after approaching a small toy", () => {
  const quick = investigating([29 * 4, 13, 27]);
  assert.deepEqual(quick.steps, ["learn"]);
  assert.deepEqual(quick.view.words, [27], "the reward consumes one draw after discovery");
  assert.deepEqual(goalsOf(quick.goals), []);
  const close = investigating([30 * 4, 24 * 4, 13]);
  assert.deepEqual(close.steps, ["approach"]);
  close.goals.setPlanStepStatus(3);
  assert.deepEqual(close.steps, ["approach", "learn"]);
  assert.deepEqual(goalsOf(close.goals), []);
  assert.deepEqual(close.view.words, []);
});

test("a bottle, dropper and spoon skip the approach and the discovery roll", () => {
  for (const dataset of [{suckle: "", nippleBall: "0,-6"}, {suckle: "", toyKind: "medicine-dropper"},
                         {mouthBall: "2,0"}]) {
    const {goals, steps, view} = investigating([13, 99 * 4], 40, {dataset});
    assert.deepEqual(steps, ["learn"]);
    assert.deepEqual(goalsOf(goals), []);
    assert.deepEqual(view.words, [99 * 4]);
  }
});

test("a rooted flower doesn't skip the watch for a small toy", () => {
  const {goals, steps, view} = investigating([30 * 4, 0, 49 * 4, 0, 13]);
  view.rootedToy = () => true;
  goals.setPlanStepStatus(3);
  assert.deepEqual(steps, ["approach", 49]);
  goals.setPlanStepStatus(3);
  assert.deepEqual(steps, ["approach", 49, "learn"]);
  assert.deepEqual(view.words, []);
});

test("a baby watches with action 49 or 51 and learns the class when the watch ends", () => {
  for (const [size, skip, pick, action] of [[99, 25, 49, 49], [100, 0, 50, 51]]) {
    const {goals, steps, view} = investigating([30 * 4, skip * 4, pick * 4, 50 * 4, 13], size);
    goals.setPlanStepStatus(3);
    assert.deepEqual(steps, ["approach", action]);
    assert.equal(goals.active().plan.step, 5);
    goals.update();
    assert.deepEqual(steps, ["approach", action]);
    goals.setPlanStepStatus(3);
    assert.deepEqual(steps, ["approach", action, "learn"]);
    assert.deepEqual(goalsOf(goals), []);
    assert.deepEqual(view.words, []);
  }
});

test("a raised toy the baby can still reach goes from the approach to a watch", () => {
  const {goals, steps, room} = investigating([120, 100, 0, 200, 13]);
  room.high = true;
  goals.update();
  assert.deepEqual(steps, ["approach", 49]);
  goals.setPlanStepStatus(3);
  assert.deepEqual(steps, ["approach", 49, "learn"]);
  assert.deepEqual(goalsOf(goals), []);
});

test("an investigation follows a toy that moves but never learns a toy put away mid-watch", () => {
  const {goals, steps, room, view} = investigating([120, 100, 0, 100, 200]);
  goals.setPlanStepStatus(3);
  room.near = false;
  goals.update();
  assert.deepEqual(steps, ["approach", 49, "approach"]);
  room.near = true;
  goals.setPlanStepStatus(3);
  room.present = false;
  goals.update();
  assert.deepEqual(steps, ["approach", 49, "approach", 51]);
  assert.deepEqual(goalsOf(goals), []);
  assert.deepEqual(view.words, []);
});

test("a first greeting approaches the partner and can repeat for ten seconds before testing its end", () => {
  const view = page({words: [0, 0]});
  const other = {value: 100, together: true}, pose = {};
  const greetings = [], expressions = [], removed = [];
  Object.assign(view, {
    meeting: target => target === pose && other,
    goToSprite(sprite, options) {
      assert.equal(sprite, other);
      assert.deepEqual(options, {reach: 200, tolerance: 50});
      return true;
    },
    greet: (...args) => greetings.push(args),
    feel: (...args) => expressions.push(args),
    unfeel: token => { if (token) removed.push(token); },
  });
  const goals = createGoalManager(view);
  goals.addGoal({id: 10, sprite: pose, priority: 98});
  goals.update();
  assert.deepEqual(view.calls, [["started", "faceToFace"]]);
  assert.deepEqual(goals.free, {look: 1, talk: false});
  assert.deepEqual(expressions, [[0, 1]]);
  assert.deepEqual(greetings, []);
  view.tick(42);
  goals.setPlanStepStatus(3);
  assert.deepEqual(greetings, [[pose, 664]]);
  view.tick(139);
  goals.setPlanStepStatus(3);
  assert.equal(greetings.length, 2);
  view.tick();
  view.words.push(79 * 4, 80 * 4, 95 * 4);
  goals.setPlanStepStatus(3);
  assert.equal(greetings.length, 3);
  assert.deepEqual(view.words, [80 * 4, 95 * 4]);
  goals.setPlanStepStatus(3);
  assert.deepEqual(goalsOf(goals), []);
  assert.deepEqual(removed, [1]);
  assert.deepEqual(view.words, []);
});

test("an unhappy greeting stops when the other baby turns away after answering", () => {
  const view = page({words: [4, 0]});
  const pose = {}, other = {value: 0, together: false};
  const greetings = [], expressions = [], removed = [];
  Object.assign(view, {
    meeting: () => other, goToSprite: () => true,
    greet: (...args) => greetings.push(args),
    feel: (...args) => expressions.push(args),
    unfeel: token => { if (token) removed.push(token); },
  });
  const goals = createGoalManager(view);
  goals.addGoal({id: 10, sprite: pose, priority: 98});
  goals.update();
  goals.setPlanStepStatus(3);
  assert.deepEqual(greetings, [[pose, 665]]);
  goals.update();  // The other baby can still be on the way.
  assert.deepEqual(expressions, [[2, 1]]);
  other.together = true;
  goals.update();  // Refresh at the one percent draw.
  assert.deepEqual(expressions, [[2, 1], [2, 1]]);
  other.together = false;
  goals.update();
  assert.deepEqual(goalsOf(goals), []);
  assert.deepEqual(removed, [1, 2]);
  assert.deepEqual(view.words, []);
});

test("an empty manager draws a goal, whose plan starts its first action in the same update", () => {
  // Babble's first Execute draws its phoneme, word 28 phoneme 7. The next update draws the 5 percent vocalization,
  // which word 20, a 5, fails.
  const view = page({words: [28, 20]});
  const goals = createGoalManager(view);
  view.next.push({id: 0, priority: 75});
  goals.update();
  // Babble's step 0 goes to step 4, which plays action 2, and the step runs on in phase 1.
  assert.deepEqual(view.calls, [["generate"], ["started", "babble"], ["playScript", 2]]);
  const {id, status, ends, plan} = goals.active();
  assert.deepEqual([id, status, ends, plan.id, plan.step, plan.status, plan.phoneme], [0, 1, true, 0, 5, 1, 7]);
  view.calls.length = 0;
  goals.update();
  assert.deepEqual(view.calls, []);
  assert.deepEqual(view.words, []);
});

test("Babble plays action 2 again until it has run 5 seconds and a 10 percent draw lets it go on", () => {
  const view = page({words: [28]});
  const goals = createGoalManager(view);
  view.next.push({id: 0, priority: 75});
  goals.update();
  view.calls.length = 0;
  // Within 5 seconds the end of the action plays it again without a draw.
  goals.setPlanStepStatus(3);
  assert.deepEqual(view.calls, [["playScript", 2]]);
  // 5 seconds of 14 updates in, the update draws the vocalization and the look, both failed by word 20.
  view.tick(70);
  view.words.push(20, 20);
  goals.update();
  // Word 356, an 89, is below 90 and plays the action again. Word 360, a 90, lets the plan go on to step 8, which
  // succeeds, and the next update draws no goal.
  view.words.push(356);
  goals.setPlanStepStatus(3);
  view.words.push(360);
  goals.setPlanStepStatus(3);
  assert.deepEqual(view.calls, [["playScript", 2], ["playScript", 2], ["generate"]]);
  assert.equal(goals.active().id, -1);
  assert.deepEqual(view.words, []);
});

test("Babble vocalizes at 5 percent once its wait has run out and looks at 5 percent more than 2 seconds apart", () => {
  const view = page({words: [28]});
  const goals = createGoalManager(view);
  view.next.push({id: 0, priority: 75});
  goals.update();
  view.calls.length = 0;
  // Word 16, a 4, vocalizes the phoneme, and the next 27 updates draw nothing.
  view.tick();
  view.words.push(16);
  goals.update();
  for (let update = 0; update < 27; update++) {
    view.tick();
    goals.update();
  }
  assert.deepEqual(view.calls, [["vocalize", 7]]);
  // At update 29 the wait has run out. At update 42, the third second, the look's draw follows the vocalization's.
  view.tick();
  view.words.push(20);
  goals.update();
  for (let update = 30; update < 42; update++) {
    view.tick();
    view.words.push(20);
    goals.update();
  }
  view.tick();
  // Word 0 looks, and word 36, a 9, looks at a random point.
  view.words.push(20, 0, 36);
  goals.update();
  // In the sixth second word 40, a 10, and word 196, a 49, look at the user, and in the ninth word 200, a 50, with an
  // ear cocked.
  view.tick(42);
  view.words.push(20, 0, 40, 196);
  goals.update();
  view.tick(42);
  view.words.push(20, 0, 40, 200);
  goals.update();
  assert.deepEqual(view.calls.slice(1), [["lookAtRandomPoint"], ["lookAtUser"], ["lookAtUserEarCock"]]);
  assert.deepEqual(view.words, []);
});

// Plan 43 faces the player, picks 294 and sound 25 and asks twice, then starts its search.
test("a spoken word turns the baby to listen, then limits replies to one every 28 updates", () => {
  const view = page({words: [0, 0, 0]});
  let phrase = {frame: 3, concept: 94}, turn = 60;
  Object.assign(view, {
    turn: () => turn, corePose: () => 2, locomoteToCursor() { view.calls.push(["turn"]); return true; },
    phrase: () => phrase, loud: () => true,
    listen: word => { view.calls.push(["learn", word.frame]); return {syllables: [word.frame], tone: 4}; },
    listenEyes: wide => view.calls.push(["eyes", wide]),
    reply: token => view.calls.push(["say", token.syllables[0]]),
    wantWord: concept => view.calls.push(["want", concept]),
  });
  const goals = createGoalManager(view);
  view.tick(3);
  goals.addGoal({id: 29, priority: 98});
  view.words.push(0);
  goals.update();
  assert.deepEqual(view.calls.splice(0), [["started", "reactToSound"], ["eyes", true], ["learn", 3],
                                         ["turn"], ["lookAtUserEarCock"]]);
  assert.deepEqual(goals.free, {look: 0, talk: false});
  turn = 0;
  goals.setPlanStepStatus(3);
  assert.deepEqual(view.calls.splice(0), [["playScript", 2]]);
  phrase = {frame: 5, concept: 93};
  view.tick(2);
  goals.update();
  assert.deepEqual(view.calls.splice(0), [["lookAtUserEarCock"], ["say", 3]]);
  phrase = {frame: 6, concept: 93};
  view.words.push(0);
  for (let i = 1; i <= 28; i++) {
    view.tick();
    goals.update();
    assert.deepEqual(view.calls.splice(0), [...(i === 1 ? [["learn", 6]] : []),
                                           ["lookAtUserEarCock"], ...(i === 28 ? [["say", 6]] : [])]);
  }
  view.tick(40);
  goals.setPlanStepStatus(3);
  assert.deepEqual(view.calls, [["eyes", false], ["want", 93], ["generate"]]);
  assert.deepEqual(goalsOf(goals), []);
  assert.deepEqual(view.words, []);
});

function teachingConversation() {
  const view = page({words: [0]});
  const toy = {dataset: {toySize: "50"}}, phrase = {frame: 1, concept: 88};
  Object.assign(view, {
    turn: () => 0, corePose: () => 2,
    beginLesson: word => ({token: {action: 117}, word}),
    continueLesson: (lesson, attempt, feedback) => {
      view.calls.push(["feedback", feedback.concept]);
      return {word: attempt, token: {action: 111}};
    },
    phrase: () => phrase, loud: () => false, looksAt: () => false, listenEyes: wide => view.calls.push(["eyes", wide]),
    reply: token => view.calls.push(["say", token.action ?? token.tone]),
    toyThere: target => target === toy, reached: () => true, findWant: () => toy,
    locomoteToSprite(target, options) { view.calls.push(["walk", target, options.tolerance]); return true; },
    lessonFinished: target => view.calls.push(["finish", target]), holding: () => false,
    toySize: () => 50, crying: () => true, toyAboveHorizon: () => false,
    pickUp: () => true, inHand: () => false,
  });
  const goals = createGoalManager(view);
  goals.addGoal({id: 36, priority: 98, sprite: toy, lesson: phrase});
  goals.update();
  return {goals, view, toy};
}

test("teaching follows a moved toy, listens to a correction and waits before trying again", () => {
  const {goals, view, toy} = teachingConversation();
  assert.deepEqual(view.calls.splice(0), [["started", "teach"], ["eyes", true], ["walk", toy, 32]]);
  assert.equal(goals.free.look, 1);
  goals.setPlanStepStatus(3);
  assert.deepEqual(view.calls.splice(0), [["playScript", 2]]);
  view.tick();
  goals.update();
  assert.deepEqual(view.calls.splice(0), [["say", 117]]);
  view.tick(28);
  view.phrase = () => ({frame: 29, concept: 4});
  view.words.push(...Array(70).fill(200));
  for (let i = 0; i < 29; i++) goals.update();
  assert.deepEqual(view.calls.splice(0), [["feedback", 4], ["say", 111], ["lookAtUserEarCock"]]);
  view.tick(15);
  for (let i = 0; i < 30; i++) goals.update();
  assert.deepEqual(view.calls.splice(0), [["say", 1]]);
  view.reached = () => false;
  goals.update();
  assert.deepEqual(view.calls.splice(0), [["walk", toy, 32]]);
  assert.equal(goals.active().plan.step, 41);
  view.toyThere = () => false;
  goals.update();
  assert.deepEqual(goalsOf(goals), []);
});

test("after naming a toy the baby looks for it again to play", () => {
  const {goals, view, toy} = teachingConversation();
  goals.setPlanStepStatus(3);
  goals.addGoal({id: 0, priority: 50});
  view.words.push(396, 200, 200);
  view.tick(11 * 14);
  view.calls.length = 0;
  goals.setPlanStepStatus(3);
  assert.deepEqual(view.calls.slice(0, 3), [["eyes", false], ["finish", toy], ["started", "playWithSprite"]]);
  assert.equal(goals.active().sprite, toy);
  assert.deepEqual(goalsOf(goals), [[23, 98, 1]]);
  assert.deepEqual(view.words, [], "reinforcement precedes the choice of how to play");
});

function reaction(turn = 0) {
  const view = page({words: [156]});
  Object.assign(view, {
    turn: () => turn, corePose: () => 3, locomoteToCursor() { view.calls.push(["turn"]); return true; },
    requestSound: sound => view.calls.push(["request", sound]),
    feel(...data) { view.calls.push(["feel", ...data]); return 5; },
    unfeel(token) { if (token) view.calls.push(["unfeel", token]); },
  });
  const goals = createGoalManager(view);
  goals.addGoal({id: 28, priority: 98});
  goals.update();
  return {goals, view};
}

test("a no from the player turns the baby first at 60 degrees, then repeats its core pose for five seconds", () => {
  const {goals, view} = reaction(-60);
  assert.deepEqual(view.calls.splice(0), [["started", "reactToNo"], ["feel", 1, 40], ["turn"], ["lookAtUserEarCock"]]);
  assert.equal(goals.active().plan.id, 31);
  assert.equal(goals.active().plan.step, 1);
  assert.equal(goals.free.look, 0);
  assert.equal(goals.free.talk, false);
  const pose = [["playScript", 3], ["lookAtUserEarCock"], ["request", 112]];
  goals.setPlanStepStatus(3);
  assert.deepEqual(view.calls.splice(0), pose);
  view.tick(69);
  goals.setPlanStepStatus(3);
  assert.deepEqual(view.calls.splice(0), pose);
  view.tick();
  view.words.push(36);
  goals.setPlanStepStatus(3);
  assert.deepEqual(view.calls.splice(0), pose);
  view.words.push(40, 12);
  goals.setPlanStepStatus(3);
  assert.deepEqual(view.calls, [["unfeel", 5], ["feel", 1, 1, {seconds: 6}], ["generate"]]);
  assert.deepEqual(goalsOf(goals), []);
  assert.deepEqual(view.words, []);
});

test("while reacting to no a baby already facing the player can look up and repeat its sound", () => {
  const {goals, view} = reaction(59);
  assert.equal(goals.active().plan.step, 5);
  assert.deepEqual(view.calls.splice(0).slice(2), [["playScript", 3], ["lookAtUserEarCock"], ["request", 112]]);
  view.words.push(8, 4, 240, 0, 236, 296);
  goals.update();
  assert.deepEqual(view.calls, []);
  goals.update();
  assert.deepEqual(view.calls.splice(0), [["lookAtUserEarCock"]]);
  goals.update();
  assert.deepEqual(view.calls.splice(0), [["lookAtUserEarCock"], ["request", 112]]);
  goals.setPlanStepStatus(4);
  assert.deepEqual(view.calls, [["unfeel", 5], ["generate"]]);
  assert.deepEqual(view.words, []);
});

test("a cry follows the requested toy through plan second three and skips its refusal after the draw", () => {
  // At 55 updates the plan still counts three seconds. At 56 it counts four and tests the offer.
  for (const [kind, concept, draw, follows, refuses] of [
    ["duo-ball", 88, 79, true, false], ["rattle", 88, 79, false, true],
    ["rattle", 88, 80, false, false], ["rattle", -1, 79, false, true],
  ]) {
    const toy = {dataset: {toyKind: kind}};
    const view = page({words: [draw * 4]});
    Object.assign(view, {
      crying: () => true, cryingSound: () => 106, cryConcept: () => concept,
      handToy: () => toy, lookAtSprite: sprite => view.calls.push(["watch", sprite]),
      offered: () => toy, scriptState: () => 24, resetStack: () => view.calls.push(["stop"]),
    });
    const goals = createGoalManager(view);
    goals.addGoal({id: 5, priority: 99});
    goals.update();
    assert.deepEqual(view.calls.splice(0), [["started", "cry"], ["playScript", 358]]);
    view.tick(55);
    goals.update();
    assert.deepEqual(view.calls.splice(0), follows ? [["watch", toy]] : []);
    assert.deepEqual(view.words, [draw * 4]);
    view.tick();
    goals.update();
    assert.deepEqual(view.calls, refuses ? [["stop"]] : []);
    assert.equal(goals.active().plan.value, refuses ? 347 : 358);
    assert.deepEqual(view.words, []);
  }
});

test("the baby nods through both sob sounds and aims back at zero once", () => {
  let sound = 105;
  const view = page({words: [199]});
  Object.assign(view, {
    crying: () => true, cryingSound: () => sound, cryConcept: () => -1,
    aimCry: target => view.calls.push(["nod", target]), resetStack: () => view.calls.push(["stop"]),
  });
  const goals = createGoalManager(view);
  goals.addGoal({id: 5, priority: 99});
  goals.update();
  view.calls.length = 0;
  for (sound of [105, 107, 106, 106]) {
    view.tick();
    goals.update();
  }
  assert.deepEqual(view.calls, [["nod", 20], ["stop"], ["nod", 20], ["nod", 0]]);
  assert.equal(goals.active().plan.value, 390);
  assert.deepEqual(view.words, []);
});

test("a cry tests an offer on the next two-second boundary even after time away", () => {
  const view = page({words: [0]});
  Object.assign(view, {
    crying: () => true, cryingSound: () => 106, cryConcept: () => -1,
    offered: () => ({dataset: {toyKind: "rattle"}}), scriptState: () => 24,
    resetStack: () => view.calls.push(["stop"]),
  });
  const goals = createGoalManager(view);
  goals.addGoal({id: 5, priority: 99});
  goals.update();
  view.tick(14); // Time away advances the clock without running the plan.
  view.tick(13);
  goals.update();
  assert.deepEqual(view.words, [0]);
  view.tick();
  goals.update();
  assert.equal(goals.active().plan.value, 347);
  assert.deepEqual(view.words, []);
});

function seekingPlan({concept = 108, fullness = 9, offered = null, upset = 100, tone = 0, syllables} = {}) {
  const view = page({words: [0, upset, ...(concept === 31 ? [0, 0] : []), 0, tone, 200, 200]});
  Object.assign(view, {
    want: () => concept, turn: () => 0, corePose: () => 2, feel: () => null, offered: () => offered,
    tokens: [], replies: [], crying: () => false, markPlayerWant() {},
    askToken(word) { view.tokens.push(word); return {actions: [25], syllables}; },
    reply(word, sound) { view.replies.push(word); view.calls.push(["request", sound]); },
    markSearch: () => view.calls.push(["mark"]),
    findWant: word => { view.calls.push(["search", word]); return null; },
    fullness: () => fullness, cryFor: word => view.calls.push(["cry", word]),
    searchPoint: () => [100, 200],
    locomoteToPoint(point) { view.calls.push(["move", point]); return true; },
  });
  const goals = createGoalManager(view);
  goals.addGoal({id: 39, priority: 99});
  goals.update();
  goals.setPlanStepStatus(3);
  goals.setPlanStepStatus(3);
  assert.equal(goals.active().plan.step, 9);
  return {goals, view};
}

test("the search keeps one word and chooses a fresh tone on each request", () => {
  // Word 8 picks the third tone except for a happy request for the player, which has just two.
  for (const [concept, upset, first] of [[108, 76, 2], [108, 80, 3], [31, 76, 1]]) {
    const syllables = [1, 0];
    const {goals, view} = seekingPlan({concept, upset, tone: 8, syllables});
    assert.deepEqual(view.replies, [{syllables, tone: first}]);
    view.tick();
    view.words.push(0, 0, 4); // A running search gets another chance and draws tone 4.
    goals.update();
    assert.deepEqual(view.tokens, [concept]);
    assert.deepEqual(view.replies, [{syllables, tone: first}, {syllables, tone: 4}]);
    assert.equal(goals.active().plan.talkWait, 28);
    assert.deepEqual(view.words, []);
  }
});

test("a search refuses the wrong offer with action 347 and keeps asking at the sight of a matching toy", () => {
  const offered = {dataset: {toyKind: "star-ball"}};
  for (const [concept, action, remaining] of [[108, 347, [200]], [88, 294, []]]) {
    const {view} = seekingPlan({offered, concept});
    assert.deepEqual(view.calls.slice(1), [["playScript", 294], ["lookAtUser"], ["playScript", 294],
                                           ["request", 25], ["lookAtUser"], ["playScript", action]]);
    assert.deepEqual(view.words, remaining);
  }
});

test("a missing food starts a cry below 10 fullness or at a draw below 10 percent up to fullness 29", () => {
  for (const [concept, fullness, draws, cry] of [[108, 9, [], true], [116, 10, [36], true], [109, 29, [40], false],
                                                [108, 30, [], false], [107, 0, [], false]]) {
    const {goals, view} = seekingPlan({concept, fullness});
    view.calls.length = 0;
    view.tick(9);
    view.words.push(200);
    goals.update();
    assert.deepEqual(view.calls, []);
    view.tick();
    view.words.push(...draws, 200);
    goals.update();
    assert.deepEqual(view.calls, cry ? [["search", concept], ["cry", concept]] : [["search", concept]]);
    assert.deepEqual(view.words, []);
  }
});

test("after seven actions the search can move, ask again after five seconds away and give up", () => {
  const {goals, view} = seekingPlan();
  const finish = (...words) => {
    view.words.push(...words);
    goals.setPlanStepStatus(3);
  };
  // Word 360 gives a 90, ending the repetitions. A 50 chooses a walk.
  for (let i = 0; i < 6; i++) finish(200);
  finish(360, 200);
  assert.deepEqual(view.calls.at(-1), ["move", [100, 200]]);
  assert.equal(goals.active().plan.step, 13);
  view.tick(84);
  view.words.push(200);
  goals.update();
  assert.equal(goals.active().plan.step, 9);
  assert.equal(goals.active().plan.seek.count, 4);
  for (let i = 0; i < 3; i++) finish(200);
  finish(360, 196);
  assert.deepEqual(view.calls.slice(-2), [["mark"], ["generate"]]);
  assert.equal(goals.active().id, -1);
  assert.deepEqual(view.words, []);
});

test("LookAroundAtToys and the idle goal start action 2 and action 10", () => {
  for (const [goal, calls] of [[17, [["started", "lookAroundAtToys"], ["lookAround", 2]]],
                               [14, [["started", "idle"], ["playScript", 10]]]]) {
    const view = page();
    const goals = createGoalManager(view);
    goals.addGoal({id: goal, priority: 75});
    goals.update();
    assert.deepEqual(view.calls, calls);
  }
});

test("LookAroundAtToys and the idle goal succeed when their state ends the step, and the next goal is drawn", () => {
  for (const goal of [17, 14]) {
    const view = page();
    const goals = createGoalManager(view);
    goals.addGoal({id: goal, priority: 75});
    goals.update();
    view.calls.length = 0;
    goals.setPlanStepStatus(3);
    assert.deepEqual(view.calls, [["generate"]]);
    assert.equal(goals.active().id, -1);
  }
});

test("a landing deletes the goal its Execute marked and draws the next at once", () => {
  const view = page();
  const goals = createGoalManager(view);
  goals.begin(8, 99);
  assert.deepEqual(goalsOf(goals), [[8, 99, 1]]);
  // The held state turns goal processing off, and the goals wait.
  goals.held();
  view.next.push({id: 17, priority: 75});
  goals.update();
  assert.deepEqual(view.calls, []);
  goals.resumeAfterHeld(true);
  assert.deepEqual(view.calls, [["generate"], ["started", "lookAroundAtToys"], ["lookAround", 2]]);
  assert.deepEqual(goalsOf(goals), [[17, 75, 1]]);
});

test("the crib's goal replaces the active one, and lifting the baby from the crib deletes it", () => {
  // Word 0 is the phoneme of the Babble drawn at the end.
  const view = page({words: [0]});
  const goals = createGoalManager(view);
  goals.begin(8, 99);
  goals.held();
  goals.addGoal({id: 15, priority: 100});
  assert.deepEqual(goalsOf(goals), [[15, 100, 0]]);
  goals.resumeAfterHeld(true);
  assert.deepEqual(view.calls, [["started", "inCrib"], ["inCrib"]]);
  // Lifted, the baby has no goal left. The landing resumes the planner, and only the next update draws a goal.
  goals.held();
  assert.deepEqual(goalsOf(goals), []);
  view.calls.length = 0;
  view.next.push({id: 0, priority: 75});
  goals.resumeAfterHeld(true);
  assert.deepEqual(view.calls, []);
  goals.update();
  assert.deepEqual(view.calls, [["generate"], ["started", "babble"], ["playScript", 2]]);
});

test("the high chair's goal starts its state and goes when the baby is lifted", () => {
  const view = page();
  const goals = createGoalManager(view);
  goals.held();
  goals.addGoal({id: 12, priority: 100});
  goals.resumeAfterHeld(true);
  assert.deepEqual(view.calls, [["started", "highchair"], ["highchair"]]);
  goals.held();
  assert.equal(goals.active().id, -1);
});

test("the high chair draws once for a cry by the time spent reaching and sits again after ten seconds", () => {
  const toy = {dataset: {toyKind: "rattle"}};
  for (const [comforting, draw, cries] of [[true, 49, true], [true, 50, false], [false, 19, true], [false, 20, false]]) {
    const view = page();
    view.offered = () => toy;
    view.toyThere = sprite => sprite === toy;
    view.toyDistance = () => 400;
    view.comforting = () => comforting;
    view.cryFor = concept => view.calls.push(["cry", concept]);
    view.feel = (id, strength, detail) => view.calls.push(["feel", id, strength, detail]);
    const goals = createGoalManager(view);
    goals.held();
    goals.addGoal({id: 12, priority: 100});
    goals.resumeAfterHeld(true);
    view.tick(30 * 14);  // Time already spent sitting does not shorten step 49.
    goals.setPlanStepStatus(3);
    assert.equal(goals.active().plan.step, 49);
    assert.deepEqual(view.calls.at(-1), ["reach", toy]);
    view.calls.length = 0;
    view.tick(8 * 14 - 1);
    goals.update();
    assert.deepEqual(view.calls, []);
    view.words.push(draw * 4);
    if (!cries) view.words.push(0, 8);  // rand2(2, 4) gives four seconds for emotion 2.
    view.tick();
    goals.update();
    view.tick(3 * 14 - 1);
    goals.update();
    assert.deepEqual(view.calls, [cries ? ["cry", 90] : ["feel", 2, 25, {seconds: 4, about: toy}]]);
    assert.deepEqual(view.words, []);
    view.tick();
    goals.update();
    assert.equal(goals.active().plan.step, 1);
    assert.deepEqual(view.calls.at(-1), ["highchair"]);
  }
});

test("a new ordinary goal moves earlier choices down one tier and a repeated target changes nothing", () => {
  const goals = createGoalManager(page()), toy = {};
  goals.addGoal({id: 14, priority: 75});
  goals.addGoal({id: 17, priority: 75});
  goals.addGoal({id: 2, priority: 75, sprite: toy, peer: {}});
  assert.deepEqual(goalsOf(goals), [[2, 75, 0], [17, 60, 0], [14, 50, 0]]);
  const other = {};
  goals.addGoal({id: 2, priority: 75, sprite: toy, peer: other});
  assert.notEqual(goals.active().peer, other);
  assert.deepEqual(goalsOf(goals), [[2, 75, 0], [17, 60, 0], [14, 50, 0]]);
});

test("an investigation waits behind ordinary play unless the player is holding its toy", () => {
  const view = page(), toy = {}, goals = createGoalManager(view);
  view.inHand = () => false;
  goals.addGoal({id: 14, priority: 75});
  goals.addGoal({id: 16, priority: 75, sprite: toy, action: 1});
  assert.deepEqual(goalsOf(goals), [[14, 75, 0], [16, 50, 0]]);
  // The second duplicate check uses the adjusted priority. Keep the original investigation.
  goals.addGoal({id: 16, priority: 75, sprite: toy, action: 2});
  assert.equal(goals.slots[1].action, 1);
  assert.deepEqual(goalsOf(goals), [[14, 75, 0], [16, 50, 0]]);
  view.inHand = sprite => sprite === toy;
  goals.addGoal({id: 16, priority: 75, sprite: toy});
  assert.deepEqual(goalsOf(goals), [[16, 75, 0], [14, 60, 0]]);
  assert.equal(goals.active().action, 0);
});

test("AddGoal places a goal by priority, refuses repeats and priority 0, and trims goals at 50", () => {
  const goals = createGoalManager(page());
  goals.addGoal({id: 14, priority: 75});
  // A new ordinary goal lowers the previous one. Higher priorities stay ahead of both.
  goals.addGoal({id: 0, priority: 75});
  goals.addGoal({id: 17, priority: 80});
  assert.deepEqual(goalsOf(goals), [[17, 80, 0], [0, 75, 0], [14, 60, 0]]);
  // The same goal at the same or a lower priority is refused. At a higher one the old goal goes.
  goals.addGoal({id: 14, priority: 60});
  goals.addGoal({id: 14, priority: 90});
  assert.deepEqual(goalsOf(goals), [[14, 90, 0], [17, 80, 0], [0, 75, 0]]);
  goals.addGoal({id: 9, priority: 0});
  // From 98 a goal goes before one of its own priority. Another sprite makes another goal.
  goals.addGoal({id: 26, priority: 99, sprite: "ball"});
  goals.addGoal({id: 26, priority: 99, sprite: "rattle"});
  assert.deepEqual(goalsOf(goals).map(([id, priority]) => [id, priority]),
                   [[26, 99], [26, 99], [14, 90], [17, 80], [0, 75]]);
  assert.equal(goals.active().sprite, "rattle");
  // TrimGoals(50, 2) keeps two goals of priority 50 after slot 0 and deletes the first.
  for (const id of [1, 2, 3]) goals.addGoal({id, priority: 50});
  assert.deepEqual(goalsOf(goals).slice(-2).map(([id]) => id), [2, 3]);
});

test("putting a toy in the chest removes each mention in the goal and plan, keeping a second copy", () => {
  const view = page(), goals = createGoalManager(view);
  const toy = {dataset: {toyKind: "block"}}, second = {dataset: {...toy.dataset}};
  goals.addGoal({id: 21, priority: 99, sprite: toy});
  goals.addGoal({id: 21, priority: 98, sprite: second, peer: toy});
  goals.addGoal({id: 23, priority: 75, sprite: second});
  goals.addGoal({id: 37, priority: 60});
  goals.addGoal({id: 2, priority: 50});
  goals.addGoal({id: 4, priority: 25, sprite: {toy}});
  goals.slots[3].plan.target = toy;
  goals.slots[4].plan.held = toy;
  // The active plan is deleted directly. Only a dispatch to CleanUp would end its emotion.
  goals.active().status = 1;
  view.unfeel = () => assert.fail("unexpected plan cleanup");
  goals.putAway(toy);
  assert.deepEqual(goalsOf(goals), [[23, 75, 0]]);
  assert.equal(goals.active().sprite, second);
  assert.deepEqual(view.calls, []);
});

test("a chest drop can make a baby put down another toy unless the next goal protects it", () => {
  for (const [word, id] of [[96, 6], [100, 37]]) {
    const view = page(), goals = createGoalManager(view);
    const held = {}, stored = {};
    goals.addGoal({id: 23, priority: 75, sprite: held});
    goals.addGoal({id: 15, priority: 100});
    view.heldSprite = () => held;
    goals.putAway(stored);
    assert.deepEqual(goalsOf(goals), [[15, 100, 0], [23, 75, 0]]);
    goals.deleteAll(-1);
    goals.addGoal({id: 23, priority: 75, sprite: held});
    goals.putAway(stored);
    assert.deepEqual(goalsOf(goals), [[23, 75, 0]]);
    goals.deleteAll(-1);
    view.words.push(word);
    goals.putAway(stored);
    assert.deepEqual(goalsOf(goals), [[id, 99, 0]]);
    assert.equal(goals.active().sprite, id === 6 ? null : held);
  }
});

test("an asleep baby takes only priority 100 or goal 9, or a goal into an empty manager", () => {
  const goals = createGoalManager(page({asleep: true}));
  goals.addGoal({id: 14, priority: 75});
  goals.addGoal({id: 0, priority: 99});
  goals.addGoal({id: 15, priority: 100});
  goals.addGoal({id: 9, priority: 99});
  assert.deepEqual(goalsOf(goals).map(([id]) => id), [15, 9, 14]);
});

test("a running goal a higher one displaces waits with status 2 and resumes when that goal ends", () => {
  const view = page();
  const goals = createGoalManager(view);
  // Goal 40 has no plan on the page, and its Execute leaves byte 0x15c clear.
  goals.addGoal({id: 40, priority: 60});
  goals.update();
  // UpdateGoals returns an active goal at priority 60 to 75.
  assert.deepEqual(goalsOf(goals), [[40, 75, 1]]);
  goals.addGoal({id: 26, priority: 99, sprite: "ball"});
  assert.deepEqual(goalsOf(goals), [[26, 99, 0], [40, 75, 2]]);
  goals.update();
  assert.deepEqual(view.calls.splice(0), [["reach", "ball"]]);
  view.words.push(80);
  goals.planFailure();
  assert.deepEqual(goalsOf(goals), [[19, 99, 1], [40, 75, 2]]);
  assert.deepEqual(view.calls.splice(0), [["started", "pause"], ["playScript", 48]]);
  goals.setPlanStepStatus(3);
  assert.deepEqual(goalsOf(goals), [[40, 75, 1]]);
  assert.deepEqual(view.calls, []);
});

function afterReach(words, {energy = 50, dirty = false, next, held, distance} = {}) {
  const view = page({words}), goals = createGoalManager(view);
  Object.assign(view, {
    diaper: () => dirty ? 1 : 0, energy: () => energy,
    feel: (...args) => view.calls.push(["feel", ...args]),
    inHand: toy => toy === held, handToy: () => held, toyDistance: () => distance,
    turn: () => 0,
  });
  if (next !== null) goals.addGoal(next ?? {id: 14, priority: 75});
  goals.addGoal({id: 26, priority: 99, sprite: "ball"});
  goals.update();
  assert.deepEqual(view.calls.splice(0), [["feel", 4, 50, {about: "ball"}], ["reach", "ball"]]);
  goals.planFailure();
  return {goals, view};
}

test("a pause reuses the sitting plan before idle and keeps both automatic looks and speech", () => {
  const {goals, view} = afterReach([80]);
  assert.deepEqual(goalsOf(goals), [[19, 99, 1], [14, 75, 0]]);
  assert.deepEqual(view.calls, [["started", "pause"], ["playScript", 48]]);
  assert.deepEqual(goals.free, {look: 2, talk: true});
  goals.setPlanStepStatus(3);
  assert.deepEqual(goalsOf(goals), [[14, 75, 1]]);
  assert.equal(goals.active().plan.value, 10);
});

test("a low-energy pause can repeat once and a dirty diaper can change the action on either pass", () => {
  const {goals, view} = afterReach([396, 356, 12, 296, 296, 360], {energy: 24, dirty: true});
  assert.deepEqual(view.calls, [["feel", 2, 25, {seconds: 6}], ["started", "pause"], ["playScript", 695]]);
  goals.setPlanStepStatus(3);
  assert.deepEqual(view.calls.slice(-2), [["started", "pause"], ["playScript", 48]]);
  assert.equal(goals.active().tries, 1);
  goals.setPlanStepStatus(3);
  assert.deepEqual(goalsOf(goals), [[14, 75, 1]]);
  assert.deepEqual(view.words, []);
});

test("a pause skips an empty queue, the same target, the player's toy and urgent work without a draw", () => {
  for (const next of [null, {id: 40, priority: 50, sprite: "ball"}, {id: 40, priority: 50, sprite: "held"},
                      {id: 40, priority: 98}]) {
    const {goals} = afterReach([], {next, held: "held", distance: 300});
    assert.equal(goals.active().id, next ? 40 : -1);
  }
});

test("nearby hand play can skip the pause and a look around can take its place", () => {
  const near = afterReach([356], {held: "other", distance: 259});
  assert.equal(near.goals.active().id, 14);
  const far = afterReach([76], {held: "other", distance: 260});
  assert.deepEqual(goalsOf(far.goals), [[17, 75, 1], [14, 60, 0]]);
  const continued = afterReach([360, 80], {held: "other", distance: 259});
  assert.equal(continued.goals.active().id, 19);
});

test("plan 29 can ask for a sound before reaching unless the baby is crying", () => {
  for (const [crying, words, sound] of [[false, [196, 0], 23], [false, [196, 4], 111], [false, [200]], [true, []]]) {
    const view = page({words});
    Object.assign(view, {hasVoice: () => true, crying: () => crying,
      requestSound: (...args) => view.calls.push(["sound", ...args])});
    const goals = createGoalManager(view);
    goals.addGoal({id: 26, priority: 99, sprite: "ball"});
    goals.update();
    assert.deepEqual(view.calls, sound ? [["sound", sound], ["reach", "ball"]] : [["reach", "ball"]]);
    assert.deepEqual(view.words, []);
  }
});

test("plan 29 checks the reach from the next update and fails after more than 10 seconds of 14 updates", () => {
  const view = page({fails: seconds => seconds > 10, words: [0, 0, 0]});
  const goals = createGoalManager(view);
  goals.deleteAll(-1);
  goals.addGoal({id: 26, priority: 99, sprite: "ball"});
  goals.update();
  view.tick();
  goals.update();
  view.tick(152);
  goals.update();
  assert.deepEqual(view.calls, [["reach", "ball"], ["reachFails", "ball", 0], ["reachFails", "ball", 10]]);
  // In its tenth second, past the seventh, the plan drew once for a cry about a sprite without a word concept:
  // percentChance(50), word 0, then rand2(2, 4), word 0, for an emotion.
  assert.deepEqual(view.words, [0]);
  // The 154th update after the start is the 11th second: goal 26 ends, and the next goal is drawn at once.
  view.next.push({id: 0, priority: 75});
  view.tick();
  goals.update();
  assert.deepEqual(view.calls.slice(3), [["reachFails", "ball", 11], ["generate"], ["started", "babble"],
                                        ["playScript", 2]]);
});

test("a fumble's status 4 fails the reach, and the next goal is drawn at once", () => {
  const view = page();
  const goals = createGoalManager(view);
  goals.addGoal({id: 26, priority: 99, sprite: "ball"});
  goals.update();
  view.next.push({id: 14, priority: 75});
  goals.setPlanStepStatus(4);
  assert.deepEqual(view.calls, [["reach", "ball"], ["generate"], ["started", "idle"], ["playScript", 10]]);
});

test("ordinary and urgent sleep both interrupt babbling without leaving the babble queued", () => {
  for (const priority of [75, 99]) {
    const view = page({words: [0]});
    const goals = createGoalManager(view);
    goals.addGoal({id: 0, priority: 75});
    goals.update();
    view.calls.length = 0;
    goals.addGoal({id: 32, priority});
    assert.deepEqual(goalsOf(goals), [[32, priority, 0]]);
    goals.update();
    assert.deepEqual(view.calls, [["started", "sleep"], ["sleep", false]]);
    assert.deepEqual(goalsOf(goals), [[32, priority, 1]]);
  }
});

test("a completed sit or nap draws once for the pillow before the next goal", () => {
  for (const id of [18, 32]) for (const result of [3, 4]) {
    const view = page({words: [95 * 4, 7]});
    const pillow = {};
    view.onPillow = toy => assert.equal(toy, pillow);
    const goals = createGoalManager(view);
    goals.addGoal({id, priority: 99, sprite: pillow, sleepy: id === 32});
    goals.update();
    assert.equal(goals.active().plan.step, 1);
    goals.setPlanStepStatus(result);
    assert.deepEqual(view.words, result === 3 ? [7] : [95 * 4, 7]);
  }
});

test("the floor sleep's plan succeeds when its state ends step 0, and the next goal is drawn at once", () => {
  const view = page({words: [0]});
  const goals = createGoalManager(view);
  goals.begin(8, 99);
  goals.held();
  goals.deleteAll(-1);
  goals.addGoal({id: 32, priority: 99, sleepy: true});
  goals.resumeAfterHeld(true);
  goals.update();
  assert.deepEqual(view.calls, [["started", "sleep"], ["sleep", true]]);
  view.next.push({id: 0, priority: 75});
  goals.setPlanStepStatus(3);
  assert.deepEqual(view.calls.slice(2), [["generate"], ["started", "babble"], ["playScript", 2]]);
  assert.deepEqual(goalsOf(goals), [[0, 75, 1]]);
});

test("the babble and LookAroundAtToys turn a baby turned 60 or more either way back to the player before they play", () => {
  // Step 0 goes on to step 4 for a turn below 60 either way (VA 0x568ab9, 0x56f074). A larger turn locomotes the baby
  // to the cursor first, which the page stands in for by turning it back to 0 at once, and then has it look at the
  // player. Babble's first Execute draws its phoneme.
  for (const [turn, faced] of [[0, false], [59, false], [-59, false], [60, true], [-60, true], [128, true]]) {
    for (const [goal, words, play] of [[0, [28], [["started", "babble"], ["playScript", 2]]],
                                       [17, [], [["started", "lookAroundAtToys"], ["lookAround", 2]]]]) {
      const view = page({words});
      Object.assign(view, {turn: () => turn, faceUser: () => view.calls.push(["faceUser"])});
      const goals = createGoalManager(view);
      goals.addGoal({id: goal, priority: 75});
      goals.update();
      assert.deepEqual(view.calls, [play[0], ...(faced ? [["faceUser"], ["lookAtUser"]] : []), play[1]],
                       `turn ${turn}, goal ${goal}`);
    }
  }
  // A page that does not turn the baby leaves the turn out.
  const view = page({words: [28]});
  const goals = createGoalManager(view);
  goals.addGoal({id: 0, priority: 75});
  goals.update();
  assert.deepEqual(view.calls, [["started", "babble"], ["playScript", 2]]);
});

test("Babble saves the resting pose before a turn and reuses it on the next repeat", () => {
  const view = page({words: [28]});
  // The baby starts in state 2 (action 1). The spin takes it to state 4 (action 3).
  let pose = 1;
  Object.assign(view, {turn: () => 90, babblePose: () => pose, locomoteToCursor() { pose = 3; return true; }});
  const goals = createGoalManager(view);
  goals.addGoal({id: 0, priority: 75});
  goals.update();
  assert.deepEqual(view.calls, [["started", "babble"], ["lookAtUser"]]);
  assert.equal(pose, 3);
  goals.setPlanStepStatus(3);
  goals.setPlanStepStatus(3);
  assert.deepEqual(view.calls.slice(2), [["playScript", 1], ["playScript", 1]]);
});

// The page of the goal that plays with a toy (babyz/autonomous-play.md#walking-toward-a-toy): a toy with its size,
// whether it is still shown, lies above the horizon or above the baby, and a walk the page can or cannot start. With
// `plays` the page also starts the pick-up and the swat (babyz/toys.md#playing-with-the-toy): the toy keeps whether
// the baby holds it and how far from the baby it lies.
function playPage({size = 50, walks = true, plays = false, words = []} = {}) {
  const view = page({words});
  const toy = {size, there: true, horizon: false, above: false, held: false, distance: 0};
  const start = name => sprite => {
    view.calls.push([name, sprite === toy]);
    return plays;
  };
  return Object.assign(view, {
    toy,
    crying: () => false,
    requestSound: action => { view.calls.push(["requestSound", action]); },
    toyThere: sprite => sprite.there,
    toySize: sprite => sprite.size,
    toyAboveHorizon: sprite => sprite.horizon,
    toyAbove: sprite => sprite.above,
    locomoteToSprite(sprite, options) {
      view.calls.push(["locomoteToSprite", options]);
      return walks;
    },
    pickUp: start("pickUp"), swat: start("swat"),
    holding: sprite => sprite.held,
    toyDistance: sprite => sprite.distance,
    letGo() {
      view.calls.push(["letGo"]);
      toy.held = false;
    },
  });
}

test("the goal that plays with a toy picks it up at 80 percent, asks for a sound at 50 and ends beside the toy", () => {
  // Word 80, a 20, is not below 20: plan 23. Word 0 asks for a sound, word 4 for the second of the two, and word 40,
  // a 10, leaves byte 0x461c clear.
  const view = playPage({words: [80, 0, 4, 40]});
  const goals = createGoalManager(view);
  view.next.push({id: 23, priority: 75, sprite: view.toy});
  goals.update();
  assert.deepEqual(view.calls, [["generate"], ["requestSound", 111], ["started", "playWithSprite"],
                                ["locomoteToSprite", {reach: 100, tolerance: 32, area: 2, sit: false}]]);
  // The goal leaves byte 0x15c clear.
  const {status, ends, phase, plan} = goals.active();
  assert.deepEqual([status, ends, phase, plan.id, plan.step], [1, false, 1, 23, 1]);
  // The walk ends step 0. On a page that does not play the pick-up, step 4 ends the plan, and the goal ends with it.
  view.calls.length = 0;
  goals.setPlanStepStatus(3);
  assert.deepEqual(view.calls, [["pickUp", true], ["generate"]]);
  assert.equal(goals.active().id, -1);
  assert.deepEqual(view.words, []);
});

test("the pick-up's step ends the plan for a baby that holds the toy, and the goal draws its phase and ends", () => {
  const view = playPage({plays: true, words: [80, 200, 40]});
  const goals = createGoalManager(view);
  view.next.push({id: 23, priority: 75, sprite: view.toy});
  goals.update();
  // Step 4 turns the automatic look off, starts the pick-up and waits for its state.
  view.calls.length = 0;
  goals.setPlanStepStatus(3);
  assert.deepEqual(view.calls, [["pickUp", true]]);
  const {plan} = goals.active();
  assert.deepEqual([plan.id, plan.step, plan.resume, goals.free.look], [23, 5, 0, 0]);
  // The successful pickup draws its reward first. Only then do 80 and 90 select phase 4.
  // The page plays none of those phases, so it lets the toy go and the goal ends.
  view.toy.held = true;
  view.words.push(0, 320, 360);
  view.calls.length = 0;
  goals.setPlanStepStatus(3);
  assert.deepEqual(view.calls, [["letGo"], ["generate"]]);
  assert.equal(goals.active().id, -1);
  assert.deepEqual(view.words, []);
});

// A page that also plays with the toy the baby holds, puts it down, throws it and brings it to the hand
// (babyz/toys.md#playing-with-the-toy). The baby's draw point lies at x 500 and the baby at `turn`. `hand` is the
// hand's point, none before the pointer has moved over the room, and `moves` whether the page starts the moves to a
// point and to the cursor that the held toy's plans ask for.
function holdPage({turn = 0, hand = null, moves = true, ...options} = {}) {
  const view = playPage({plays: true, ...options});
  const move = name => (...args) => {
    view.calls.push([name, ...args]);
    return moves;
  };
  return Object.assign(view, {
    heldSprite: () => view.toy.held ? view.toy : null,
    playsHeld: () => true,
    drawPlayPoint() {
      view.calls.push(["drawPlayPoint"]);
      return [300, 650];
    },
    locomoteToPoint: move("locomoteToPoint"), locomoteToCursor: move("locomoteToCursor"),
    locomoteToHand(options) {
      view.calls.push(["locomoteToHand", options]);
      return moves && Boolean(hand);
    },
    drop(...args) {
      view.calls.push(["drop", ...args]);
      return view.toy.held;
    },
    throwHeld(target) {
      view.calls.push(["throwHeld", target]);
      return view.toy.held;
    },
    watch: toy => { view.calls.push(["watch", toy === view.toy]); },
    turn: () => turn,
    handPoint: () => hand,
    throwLeft: target => (target === "hand" ? hand[0] : target.x) < 500,
  });
}

test("a successful offer clears the waiting goals and starts held play at priority 98", () => {
  const view = holdPage({size: 50});
  const goals = createGoalManager(view);
  goals.addGoal({id: 26, priority: 99, sprite: view.toy});
  goals.update();
  goals.addGoal({id: 14, priority: 75});
  view.toy.held = true;
  // Step 4 rewards the reach before goal 23 draws phase 2 and plan 27 starts metascript 53.
  view.words.push(380, 0, 200);
  goals.setPlanStepStatus(3);
  assert.deepEqual(goalsOf(goals), [[23, 98, 1]]);
  assert.deepEqual(view.words, []);
  assert.equal(goals.active().sprite, view.toy);
  assert.equal(goals.active().plan.id, 27);
  assert.deepEqual(view.calls, [["reach", view.toy], ["playScript", 53]]);
});

test("goal 21 and ordinary play can both answer a glance at a loose block", () => {
  const toy = {dataset: {toyKind: "block"}};
  function glance(event, options = {}, crying = false) {
    return searchEventGoals(event, toy, [200, 200, 300, 300], [0, 0, 1024, 768], crying, false, null,
                            () => true, options);
  }
  const build = {name: "playBlocks", weight: 26, priority: 25, sprite: toy};
  const play = {name: "playWithSprite", weight: 26, priority: 25, sprite: toy};
  assert.deepEqual(glance(19, {energy: 15}), [build, play]);
  assert.deepEqual(glance(21), [{...build, priority: 98}, {...play, priority: 98}]);
  assert.deepEqual(glance(21, {afterLook: true}), [{...build, weight: 52, priority: 75},
                                                    {...play, weight: 52, priority: 75}]);
  assert.deepEqual(glance(19, {energy: 14}), [play]);
  assert.deepEqual(glance(19, {building: true}), [play]);
  assert.deepEqual(glance(19, {playingWithBlock: true}), [build]);
  assert.deepEqual(glance(19, {}, true), []);
  assert.deepEqual(glance(19, {cryConcept: 96}, true), [build, play]);
  toy.dataset.blockStructure = "host";
  assert.deepEqual(glance(19), [play]);
});

test("the two play goals match the baby's saved traits before the cursor halves their weights", () => {
  const toy = {dataset: {toyKind: "block"}};
  const weights = (goalTraits, afterLook) =>
    searchEventGoals(21, toy, [200, 200, 300, 300], [0, 0, 1024, 768], false, false, null, () => true,
                     {goalTraits, afterLook}).map(({weight}) => weight);
  const row = (value, range = 0) => ({value, range});
  const mask = value => ({value, mask: true});
  for (const [traits, total] of [
    [[], 52], [[row(100), row(100), row(0)], 150], [[row(0), row(0), row(100)], 17],
    // DontCare is 50. Two masks include bit 2, but the target of the third is zero.
    [[row(-1), mask(-1), row(-1)], 83], [[mask(-2147483644), mask(2), mask(4)], 67],
    // The base values give overlaps 76, 35 and 50. Truncate the average and the third
    // separately. The first trait's temporary change and its timer belong to feeding.
    [[Object.freeze({value: 75, range: 25, drift: -20, rate: 1, deadline: 0}), {value: 50}, row(50, 49)], 88],
  ]) {
    assert.deepEqual(weights(traits, true), [total, total]);
    assert.deepEqual(weights(traits, false), [Math.trunc(total / 2), Math.trunc(total / 2)]);
  }
});

test("instrument choice weighs the matching adjective states and values before adding the class association", () => {
  const spriteTraits = [], spriteAssociations = new Map();
  const values = Array(39).fill(-1);
  values[2] = 37;
  values[8] = 100;
  const piano = {type: 37, kind: 6, noisy: 100, toy: {dataset: {toyClass: "10044", toyAdjectives: values.join()}}};
  const music = (sprite = piano, event = 13, milliseconds = 0) =>
    searchEventGoals(event, sprite, [200, 200, 300, 300], [0, 0, 1024, 768], false, false, null, () => true,
                     {spriteTraits, spriteAssociations, milliseconds}).find(goal => goal.name === "playMusic").weight;
  assert.equal(music(), 117);
  // State 37 selects bit 5 in the original 32-bit mask. The unknowns on either side are skipped.
  spriteTraits[2] = {value: 32, mask: true, weight: 1};
  spriteTraits[3] = {value: 32, mask: true, weight: 100, mode: 2};
  spriteTraits[8] = {value: -1, weight: 100, mode: 2};
  assert.equal(music(), 133);
  // A distance of 15 with a width of 59 scores 75. Its weight 3 becomes 3 - trunc(3*75/100) = 1.
  // Together the two scores give 87 and the match to 100 gives 88.
  spriteTraits[8] = {value: 85, range: 59, weight: 3, mode: 2};
  assert.equal(music(), 129);
  spriteAssociations.set(10044, 2);
  assert.equal(music(piano, 17), 530);
  spriteAssociations.set(10044, -100);
  assert.equal(music(), 100);
  spriteAssociations.set(10044, 100);
  assert.equal(music(), 133);
  assert.equal(music({...piano, toy: {}}), 117);
  spriteAssociations.clear();
  spriteTraits[2] = {value: 2, mask: true, weight: 100};
  spriteTraits[8] = {value: 100, weight: 100, mode: 2};
  assert.equal(music(), 117); // No positive weight remains.
  // The real descriptor keeps its updated deadline through further comparisons.
  spriteTraits[8] = {value: 79, range: 24, weight: 100, drift: 20, rate: 1, deadline: 0};
  assert.equal(music(), 132);
  assert.equal(music(piano, 13, 60 * 17), 131);
  assert.equal(spriteTraits[8].deadline, 120);
  assert.equal(music(piano, 13, 120 * 17), 131);
  assert.equal(music(piano, 13, 180 * 17), 129);
});

test("a class memory by itself affects play and sleep before cursor or energy scaling", () => {
  const spriteAssociations = new Map([[10006, -60], [10023, 50]]);
  const weights = (toyKind, toyClass, afterLook) =>
    searchEventGoals(21, {dataset: {toyKind, toyClass}}, [200, 200, 300, 300], [0, 0, 1024, 768], false, false,
                     null, () => true, {spriteAssociations, afterLook, energy: toyKind === "block" ? 50 : 9})
      .map(({name, weight}) => [name, weight]);
  assert.deepEqual(weights("block", "10006", false), [["playBlocks", 17], ["playWithSprite", 17]]);
  assert.deepEqual(weights("block", "10006", true), [["playBlocks", 35], ["playWithSprite", 35]]);
  assert.deepEqual(weights("teddy-bear", "10023", true), [["playWithSprite", 68], ["sleep", 580]]);
});

test("the cursor halves play weight on pickup and release and a throw raises priority", () => {
  const search = (event, sprite, options = {}) =>
    searchEventGoals(event, sprite, [200, 200, 300, 300], [0, 0, 1024, 768], false, false, null, () => true,
                     {fromHand: true, inHand: event === 2, ...options})
      .map(({name, priority, weight}) => [name, priority, weight]);
  const ball = {dataset: {toyKind: "star-ball"}};
  const drum = {type: 25, kind: 6, noisy: 100, toy: {}};
  const block = {dataset: {toyKind: "block"}};
  const treat = {dataset: {toyKind: "cookie", edible: "100"}};
  for (const event of [2, 3, 5]) {
    const priority = event === 5 ? 98 : 25;
    const play = ["playWithSprite", priority, 26];
    assert.deepEqual(search(event, ball), [play]);
    assert.deepEqual(search(event, drum), [["playMusic", priority, 117]]);
    assert.deepEqual(search(event, block), event === 2 ? [play] : [["playBlocks", priority, 26], play]);
    assert.deepEqual(search(event, treat), [event === 2 ? ["eat", 98, 840] : ["eat", 75, 84], play]);
    assert.deepEqual(search(event, {type: 39, kind: 6, toy: {}}), []);
  }
  assert.deepEqual(search(2, treat, {fullness: 95, activeTarget: treat}), [["playWithSprite", 25, 26]]);
  assert.deepEqual(search(4, ball, {inHand: true}), [["playWithSprite", 98, 26]]);
  assert.deepEqual(search(4, block, {inHand: true}), [["playWithSprite", 98, 26]]);
  assert.deepEqual(search(4, {type: 39, kind: 6, toy: {}}, {inHand: true}), []);
  assert.deepEqual(search(5, ball, {fromHand: false}), [["playWithSprite", 75, 52]]);
});

test("looking at a soft toy adds sleep after ordinary play, while a toy in the hand cannot", () => {
  const sprite = {dataset: {toyKind: "blue-pillow"}};
  const answers = (energy, options) => searchEventGoals(21, sprite, [100, 100, 300, 300], [0, 0, 1024, 768],
    false, false, null, () => true, {afterLook: true, energy, ...options});
  const play = {name: "playWithSprite", weight: 52, priority: 75, sprite};
  assert.deepEqual(answers(9), [play, {name: "sleep", weight: 420, priority: 99, sprite}]);
  assert.deepEqual(answers(30), [play]);
  assert.deepEqual(answers(9, {canSleep: false}), [play]);
  for (const options of [{afterLook: false}, {inHand: true}, {fromHand: true}]) {
    assert.equal(answers(9, options).some(goal => goal.name === "sleep"), false);
  }
  for (const kind of ["white-pillow", "teddy-bear", "panda-bear", "clown-doll", "pink-rag-doll", "brown-rag-doll",
                      "sponge", "rag", "towel"]) {
    sprite.dataset.toyKind = kind;
    assert.deepEqual(answers(10), [play, {name: "sleep", weight: 42, priority: 75, sprite}], kind);
  }
  for (const kind of ["big-teddy-bear", "dogz-plush", "catz-plush", "blue-brush"]) {
    sprite.dataset.toyKind = kind;
    assert.deepEqual(answers(9), [play], kind);
  }
});

test("a tired baby checks the individual toy's softness before settling down", () => {
  const values = Array(39).fill(-1);
  const sleepy = (toyKind, soft) => {
    values[23] = soft;
    const toy = {dataset: {toyKind, toyAdjectives: values.join()}};
    return searchEventGoals(21, toy, [100, 100, 300, 300], [0, 0, 1024, 768], false, false, null,
      () => true, {afterLook: true, energy: 10}).some(goal => goal.name === "sleep");
  };
  for (const kind of ["blue-pillow", "dogz-plush"]) {
    assert.equal(sleepy(kind, 74), false);
    assert.equal(sleepy(kind, 75), true);
  }
  // A fresh pillow and plush can carry a partial list with Soft still unset.
  assert.equal(sleepy("blue-pillow", -1), true);
  assert.equal(sleepy("dogz-plush", -1), false);
});

test("looking around can suggest playing an instrument but cannot start reading an untouched book", () => {
  const search = sprite => searchEventGoals(21, sprite, [200, 200, 300, 300], [0, 0, 1024, 768],
                                             false, false, null, () => true, {afterLook: true});
  const drum = {type: 25, kind: 6, noisy: 100, toy: {}};
  assert.deepEqual(search(drum), [{name: "playMusic", weight: 117, priority: 75, sprite: drum}]);
  assert.deepEqual(search({type: 39, kind: 6, concept: 103, toy: {}}), []);
});

test("a fall gives the loose block full weight and leaves an intact base to ordinary play", () => {
  const toy = {dataset: {toyKind: "block"}};
  const sprite = {type: 6, kind: 6, concept: 96, toy};
  const search = () => searchEventGoals(17, sprite, [200, 200, 300, 300], [0, 0, 1024, 768]);
  const play = {name: "playWithSprite", weight: 52, priority: 25, sprite: toy};
  assert.deepEqual(search(), [{...play, name: "playBlocks"}, play]);
  toy.dataset.blockStructure = "host";
  assert.deepEqual(search(), [play]);
});

test("a landing beside a block tower starts plan 25 with an empty hand and no approach", () => {
  const view = holdPage({turn: -60});
  const base = {dataset: {toyKind: "block"}};
  Object.assign(view, {basePoint: toy => toy === base && [320, 420], baseMoved: () => false,
    playBlocks: tower => view.calls.push(["playBlocks", tower])});
  const goals = createGoalManager(view);
  goals.addGoal({id: 21, priority: 99, peer: base});
  goals.update();
  const {phase, sprite, plan} = goals.active();
  assert.deepEqual([phase, sprite, plan.id, plan.step], [2, null, 25, 9]);
  assert.deepEqual(view.calls.at(-1), ["playBlocks", {base, point: [320, 420], fell: false, anchor: null}]);
  assert.equal(view.calls.some(([name]) => name === "pickUp" || name === "locomoteToCursor"), false);
});

test("a bucket starts plan 25 without grabbing the bucket or treating it as the base", () => {
  const view = holdPage({turn: 60});
  const bucket = {dataset: {toyKind: "block-bucket"}};
  Object.assign(view, {basePoint: toy => toy === bucket && [360, 420], baseMoved: () => false,
    playBlocks: tower => view.calls.push(["playBlocks", tower])});
  const goals = createGoalManager(view);
  goals.addGoal({id: 21, priority: 99, sprite: bucket});
  goals.update();
  const {phase, sprite, plan} = goals.active();
  assert.deepEqual([phase, sprite, plan.id, plan.step], [2, null, 25, 9]);
  assert.equal(plan.tower.bucket, bucket);
  assert.deepEqual(plan.tower.bucketPoint, [360, 420]);
  assert.equal(plan.tower.base, null);
  assert.equal(view.calls.at(-1)[0], "playBlocks");
});

test("the block goal keeps its place from the ordinary pickup into plan 25", () => {
  const view = holdPage({turn: -1, words: [40, 176]});
  view.toy.dataset = {toyKind: "block"};
  view.inHand = () => false;
  const goals = createGoalManager(view);
  goals.addGoal({id: 21, priority: 25, sprite: view.toy});
  goals.update();
  const current = () => {
    const {id, priority, phase, ends, plan} = goals.active();
    return [id, priority, phase, ends, plan.id, plan.step];
  };
  assert.deepEqual(current(), [21, 99, 1, false, 23, 1]);
  goals.setPlanStepStatus(3);
  assert.deepEqual(view.calls.at(-1), ["pickUp", true]);
  view.toy.held = true;
  goals.setPlanStepStatus(3);
  assert.deepEqual(current(), [21, 99, 2, true, 25, 5]);
  assert.deepEqual(view.calls.at(-1), ["locomoteToCursor", -60, -55]);
  assert.deepEqual(view.words, []);
});

test("a block handoff raises goal 21 to 99 and a nearby offer can extend its request to 30 seconds", () => {
  for (const distance of [399, 400]) {
    const view = holdPage({turn: 1, words: [376]});
    view.toy.dataset = {toyKind: "block"};
    view.toy.distance = distance;
    Object.assign(view, {baseMoved: () => false, offeredBlock: () => view.toy,
                         setWant: (...args) => view.calls.push(["want", ...args]),
                         playBlocks: () => view.calls.push(["playBlocks"])});
    const goals = createGoalManager(view);
    goals.addGoal({id: 26, priority: 99, sprite: view.toy});
    goals.update();
    view.toy.held = true;
    goals.setPlanStepStatus(3);
    assert.deepEqual(goalsOf(goals), [[21, 99, 1]]);
    assert.deepEqual(view.words, []);
    assert.equal(goals.active().plan.id, 25);
    assert.deepEqual(view.calls.at(-1), ["locomoteToCursor", 55, 60]);
    goals.setPlanStepStatus(3);
    view.toy.held = false;
    goals.setPlanStepStatus(3);
    assert.deepEqual(view.calls.slice(-4), [["playBlocks"], ["letGo"], ["want", 96, 50], ["reach", null]]);
    view.tick(21 * 14 - 1);
    goals.update();
    assert.equal(goals.active().plan.step, 1);
    view.words.push(4);
    view.tick();
    goals.update();
    if (distance === 399) {
      assert.equal(goals.active().id, 21);
      view.tick(9 * 14);
      view.words.push(4);
      goals.update();
    }
    assert.equal(goals.active().id, -1);
    assert.deepEqual(view.words, []);
  }
});

test("the builder hears a fall during play or a request and keeps the brief expression after stopping", () => {
  for (const [choice, action] of [108, 112, 118, 118].entries()) {
    const view = holdPage({turn: 1});
    Object.assign(view.toy, {held: true, dataset: {toyKind: "block"}});
    const expressions = [];
    Object.assign(view, {
      baseMoved: () => false, playBlocks() {}, setWant() {},
      feel(emotion, strength, options) {
        const token = {emotion, strength, ...options};
        expressions.push(token);
        return token;
      },
      unfeel(token) {
        if (token) expressions.splice(expressions.indexOf(token), 1);
      },
    });
    const goals = createGoalManager(view);
    goals.addGoal({id: 21, priority: 98, sprite: view.toy});
    goals.update();
    const {plan} = goals.active();
    plan.tower.fell = true; // A fall while turning is forgotten as step 8 starts.
    goals.setPlanStepStatus(3);
    assert.equal(plan.step, 9);
    assert.equal(plan.tower.fell, false);
    view.toy.held = false;
    if (choice % 2) {
      goals.setPlanStepStatus(3);
      assert.equal(plan.step, 1);
      assert.deepEqual(expressions, [{emotion: 4, strength: 50}]);
    }
    plan.tower.fell = true;
    const longest = choice >= 2;
    view.words.push(choice * 4, longest ? 8 : 0, longest ? 296 : 0);
    goals.update();
    assert.equal(goals.active().id, -1);
    assert.deepEqual(view.calls.filter(([name]) => name === "requestSound"), [["requestSound", action]]);
    assert.deepEqual(expressions, [{emotion: 2, strength: longest ? 75 : 1, seconds: longest ? 5 : 3}]);
    assert.deepEqual(view.words, []);
  }
});

// The goal that plays with the toy, up to the pick-up's last step with the toy in the baby's hands.
function pickedUp(view) {
  const goals = createGoalManager(view);
  view.words.push(80, 200, 40, 176); // Swat, sound, sit and the reward when pickup succeeds.
  view.next.push({id: 23, priority: 75, sprite: view.toy});
  goals.update();
  goals.setPlanStepStatus(3);
  view.toy.held = true;
  view.calls.length = 0;
  return goals;
}

test("a baby that holds the toy plays with it: plan 27 plays its metascript, again at 30 percent, and succeeds", () => {
  for (const [size, metascript] of [[50, 53], [74, 53], [75, 289]]) {
    const view = holdPage({size});
    const goals = pickedUp(view);
    // The goal starts again one phase on and draws the phase of a held toy: word 0, below 75, phase 2. Plan 27 draws a
    // percent, word 200, a 50, not below 30: no point to go to. Step 4 looks in mode 1 and plays the metascript.
    view.words.push(0, 200);
    goals.setPlanStepStatus(3);
    assert.deepEqual(view.calls, [["playScript", metascript]], `size ${size}`);
    const {phase, ends, plan} = goals.active();
    assert.deepEqual([phase, ends, plan.id, plan.value, plan.step, goals.free.look], [2, false, 27, metascript, 5, 1]);
  }
  const view = holdPage();
  const goals = pickedUp(view);
  // Word 100, a 25, is below 30: the plan draws a point of the room first and goes there with the turns from -64 to 64
  // as its range. The move's end ends step 0, and step 4 plays the metascript.
  view.words.push(0, 100);
  goals.setPlanStepStatus(3);
  assert.deepEqual(view.calls, [["drawPlayPoint"], ["locomoteToPoint", [300, 650], {low: -64, high: 64}]]);
  assert.deepEqual([goals.active().plan.step, goals.active().plan.point], [1, [300, 650]]);
  goals.setPlanStepStatus(3);
  assert.deepEqual(view.calls.slice(2), [["playScript", 53]]);
  // The plan runs on while the baby holds the toy.
  view.tick();
  goals.update();
  assert.equal(view.calls.length, 3);
  // The metascript ends the step: a percent below 30, word 0, plays it again within 15 seconds of 14 updates.
  view.words.push(0);
  goals.setPlanStepStatus(3);
  assert.deepEqual(view.calls.slice(3), [["playScript", 53]]);
  assert.equal(goals.active().plan.step, 5);
  // Past 15 seconds the repeat test is skipped. After the reward draw, 75 ends the goal
  // with the toy in the baby's hands. Word 0 starts the drop before the next draw.
  view.tick(210);
  view.words.push(176, 300, 0);
  view.calls.length = 0;
  goals.setPlanStepStatus(3);
  assert.deepEqual(view.calls, [["started", "dropSprite"], ["drop"]]);
  assert.equal(goals.active().id, 6);
  assert.equal(view.toy.held, true);
  assert.deepEqual(view.words, []);
  // A page that cannot make the move plays the metascript at once, and a move that fails fails the plan: rand2(2, 3),
  // word 0, gives 2, not above phase 2, and the goal ends.
  const still = holdPage({moves: false});
  const standing = pickedUp(still);
  still.words.push(0, 100);
  standing.setPlanStepStatus(3);
  assert.deepEqual(still.calls, [["drawPlayPoint"], ["locomoteToPoint", [300, 650], {low: -64, high: 64}],
                                 ["playScript", 53]]);
  assert.deepEqual(still.words, []);
  const failing = holdPage();
  const manager = pickedUp(failing);
  failing.words.push(0, 100);
  manager.setPlanStepStatus(3);
  failing.words.push(0, 100, 0);
  failing.calls.length = 0;
  manager.setPlanStepStatus(4);
  assert.deepEqual(failing.calls, [["started", "throwSpriteAtSprite"], ["throwHeld", null]]);
  assert.deepEqual([manager.active().id, failing.words], [37, []]);
});

test("after the play the goal goes on to phase 3 at 75 percent and throws the toy with plan 41", () => {
  const view = holdPage();
  const goals = pickedUp(view);
  view.words.push(0, 200);
  goals.setPlanStepStatus(3);
  // The metascript ends: word 200, a 50, does not play it again, and after the reward word 0 moves the goal on to phase 3, which draws
  // a percent for what the baby throws at, word 0, below 50: what FindABabyOrWallToThrowAt finds, nothing on a page of
  // one baby. Plan 41 goes to step 4 at once, turns automatic talking and the automatic look off and throws the toy.
  view.words.push(200, 376, 0, 0);
  view.calls.length = 0;
  goals.setPlanStepStatus(3);
  assert.deepEqual(view.calls, [["throwHeld", null]]);
  const {phase, plan} = goals.active();
  assert.deepEqual([phase, plan.id, plan.step, plan.target, plan.held, goals.free.talk, goals.free.look],
                   [3, 41, 5, null, view.toy, false, 0]);
  // The throw's state ends the step. Word 200, a 50, does not end a plan without a target in step 6, and step 8 watches
  // the toy. The watch's end goes on to step 16. Rewarding the throw takes one more draw before the goal ends.
  view.toy.held = false;
  view.words.push(200, 176);
  view.calls.length = 0;
  goals.setPlanStepStatus(3);
  assert.deepEqual(view.calls, [["watch", true]]);
  view.calls.length = 0;
  goals.setPlanStepStatus(3);
  assert.deepEqual(view.calls, [["generate"]]);
  assert.equal(goals.active().id, -1);
  assert.deepEqual(view.words, []);
  // Word 0 in step 6, below 50, ends the plan without the watch. A goal that draws phase 3 for the held toy, word
  // 320, an 80, and word 0, throws it in the same way.
  const other = holdPage();
  const manager = pickedUp(other);
  other.words.push(320, 0, 0);
  manager.setPlanStepStatus(3);
  assert.deepEqual(other.calls, [["throwHeld", null]]);
  other.toy.held = false;
  other.words.push(0, 176);
  other.calls.length = 0;
  manager.setPlanStepStatus(3);
  assert.deepEqual(other.calls, [["generate"]]);
  assert.deepEqual(other.words, []);
});

test("a playmate takes precedence over the cursor below 50 and can also be the target of goal 37", () => {
  const peer = {x: 780}, view = holdPage({hand: [300, 650]});
  view.findThrowTarget = () => peer;
  const goals = pickedUp(view);
  view.words.push(320, 0, 196);
  goals.setPlanStepStatus(3);
  assert.deepEqual(view.calls, [["locomoteToCursor", -30, -10]]);
  assert.equal(goals.active().plan.target, peer);
  goals.setPlanStepStatus(3);
  assert.deepEqual(view.calls.at(-1), ["throwHeld", peer]);

  const other = holdPage({turn: -20});
  other.findThrowTarget = () => peer;
  other.toy.held = true;
  const next = createGoalManager(other);
  other.words.push(100, 0);
  next.addGoal({id: 14, priority: 75});
  next.update();
  assert.deepEqual(other.calls, [["started", "throwSpriteAtSprite"], ["throwHeld", peer]]);
});

test("a directed throw keeps the chosen peer through pickup and remembers a hit once", () => {
  const peer = {x: 750}, view = holdPage({words: [40, 176, 196], turn: -20});
  const goals = createGoalManager(view);
  let hit = false;
  Object.assign(view, {
    meeting: target => peer === target && peer,
    inHand: () => false,
    findThrowTarget: () => assert.fail("already has a target"),
    feel(emotion, strength) {
      view.calls.push(["feel", emotion, strength]);
      return emotion;
    },
    unfeel(emotion) { if (emotion != null) view.calls.push(["unfeel", emotion]); },
    recordThrowHit(target) {
      assert.equal(target, peer);
      view.calls.push(["check", hit]);
      return hit;
    },
  });
  goals.addGoal({id: 37, priority: 98, sprite: view.toy, peer});
  goals.update();
  assert.equal(goals.active().plan.id, 23);
  goals.setPlanStepStatus(3);
  assert.deepEqual(view.calls.at(-1), ["pickUp", true]);
  view.toy.held = true;
  goals.setPlanStepStatus(3);
  assert.deepEqual(view.calls.slice(-2), [["throwHeld", peer], ["feel", 5, 50]]);
  assert.deepEqual(view.words, []);
  view.toy.held = false;
  view.calls.length = 0;
  goals.update();
  hit = true;
  goals.update();
  goals.update();
  assert.deepEqual(view.calls, [["check", false], ["check", true]]);
  goals.setPlanStepStatus(3);
  assert.deepEqual(view.calls.at(-1), ["watch", true]);
  goals.setPlanStepStatus(3);
  assert.deepEqual(view.calls.at(-1), ["playScript", 65]);
  view.words.push(176);
  goals.setPlanStepStatus(3);
  assert.deepEqual(view.words, []);
  assert.deepEqual(view.calls.slice(-2), [["unfeel", 5], ["generate"]]);
});

test("a playmate leaving during the turn cancels the aimed throw", () => {
  const peer = {x: 750}, view = holdPage();
  const goals = createGoalManager(view);
  view.toy.held = true;
  view.meeting = () => peer;
  view.inHand = () => false;
  goals.addGoal({id: 37, priority: 98, sprite: view.toy, peer});
  goals.update();
  assert.deepEqual(view.calls.at(-1), ["locomoteToCursor", -30, -10]);
  view.meeting = () => null;
  goals.setPlanStepStatus(3);
  assert.deepEqual(view.calls.slice(-2), [["letGo"], ["generate"]]);
  assert.equal(view.toy.held, false);
});

test("plan 41 throws at the hand at a percent of 50, at once for a baby turned toward it and else after a turn", () => {
  // Word 200, a 50, takes the cursor as the target, whose point the page takes from the hand. A baby turned above 0,
  // to the left, with the hand left of its draw point, or below 0 with the hand right of it, throws at once. At turn 0
  // it first turns in place in locomotion mode 11, from 10 to 30 for a hand on its left and from -30 to -10 for one on
  // its right.
  for (const [turn, hand, calls] of [[20, [300, 650], [["throwHeld", "hand"]]],
                                     [-20, [700, 650], [["throwHeld", "hand"]]],
                                     [0, [300, 650], [["locomoteToCursor", 10, 30]]],
                                     [0, [700, 650], [["locomoteToCursor", -30, -10]]],
                                     [-20, [300, 650], [["locomoteToCursor", 10, 30]]]]) {
    const view = holdPage({turn, hand});
    const goals = pickedUp(view);
    view.words.push(320, 0, 200);
    goals.setPlanStepStatus(3);
    assert.deepEqual(view.calls, calls, `turn ${turn}, hand ${hand}`);
    assert.deepEqual([goals.active().plan.id, goals.active().plan.target], [41, "hand"]);
  }
  // The turn's end ends step 0, and step 4 throws. A target keeps step 6 from drawing and step 10 from ending the plan:
  // step 12 plays metascript 65, and its end goes on to step 16, where the plan succeeds.
  const view = holdPage({hand: [300, 650]});
  const goals = pickedUp(view);
  view.words.push(320, 0, 200);
  goals.setPlanStepStatus(3);
  view.calls.length = 0;
  goals.setPlanStepStatus(3);
  assert.deepEqual(view.calls, [["throwHeld", "hand"]]);
  view.toy.held = false;
  view.calls.length = 0;
  goals.setPlanStepStatus(3);
  assert.deepEqual(view.calls, [["watch", true]]);
  goals.setPlanStepStatus(3);
  assert.deepEqual(view.calls.slice(1), [["playScript", 65]]);
  view.calls.length = 0;
  view.words.push(176);
  goals.setPlanStepStatus(3);
  assert.deepEqual(view.calls, [["generate"]]);
  assert.deepEqual(view.words, []);
  // Without the hand's point the percent of 50 takes no target. A turn that fails fails the plan: rand2(2, 3), word 4,
  // gives 3, and the goal, whose phase 3 does not lie below it, ends.
  const lost = holdPage();
  const manager = pickedUp(lost);
  lost.words.push(320, 0, 200);
  manager.setPlanStepStatus(3);
  assert.deepEqual(lost.calls, [["throwHeld", null]]);
  const turning = holdPage({hand: [300, 650]});
  const failed = pickedUp(turning);
  turning.words.push(320, 0, 200);
  failed.setPlanStepStatus(3);
  turning.words.push(4, 0);
  turning.calls.length = 0;
  failed.setPlanStepStatus(4);
  assert.deepEqual(turning.calls, [["started", "dropSprite"], ["drop"]]);
  assert.deepEqual([failed.active().id, turning.words], [6, []]);
});

function hoardingBaby() {
  const view = holdPage({words: [40, 176]});
  const next = {...view.toy}, remaining = [view.toy, next];
  Object.assign(view, {
    findHoardingSprite: () => remaining.shift(),
    inHand: () => false,
    haulTo: () => [780, 650],
    spriteWord: toy => toy === view.toy ? {actions: [120, 126]} : null,
    reply: (word, action) => view.calls.push(["name", word.actions, action]),
  });
  const goals = createGoalManager(view);
  goals.addGoal({id: 13, priority: 75});
  goals.update();
  return {view, goals, next};
}

test("gathering toys returns to the same spot, names the toy on the way and goes back for another", () => {
  const {view, goals, next} = hoardingBaby();
  const {toy, words, calls} = view;
  assert.deepEqual([goals.active().phase, goals.active().plan.id], [2, 23]);
  goals.setPlanStepStatus(3);
  assert.deepEqual(calls.at(-1), ["pickUp", true]);
  toy.held = true;
  goals.setPlanStepStatus(3);
  assert.deepEqual([goals.active().phase, goals.active().plan.id], [3, 16]);
  assert.deepEqual(calls.at(-1), ["locomoteToPoint", [780, 650]]);
  assert.deepEqual(goals.free, {look: 1, talk: true});
  calls.length = 0;
  words.push(4, 0, 0, 176, 40);
  goals.update();
  assert.deepEqual(calls, []);
  goals.update();
  goals.setPlanStepStatus(3);
  toy.held = false;
  goals.update(); // The last drop frames can still name the toy.
  assert.deepEqual(calls, [["name", [120, 126], 120], ["drop", false], ["name", [120, 126], 120]]);
  goals.setPlanStepStatus(3);
  assert.equal(goals.active().sprite, next);
  assert.equal(goals.active().plan.id, 23);
  assert.deepEqual(words, []);
  goals.setPlanStepStatus(4);
  assert.deepEqual(goalsOf(goals), []);
});

test("losing a toy on the way to the pile ends collection without a drop or another pickup", () => {
  const {view, goals} = hoardingBaby();
  goals.setPlanStepStatus(3);
  view.toy.held = true;
  goals.setPlanStepStatus(3);
  view.toy.held = false;
  view.calls.length = 0;
  goals.update();
  assert.deepEqual(view.calls, [["generate"]]);
  assert.deepEqual(goalsOf(goals), []);
});

function giftPage({missing = false, word = null} = {}) {
  const view = holdPage({words: missing ? [] : [40]});
  const peer = {}, goals = createGoalManager(view);
  Object.assign(view, {
    peer, goals,
    meeting: pose => pose === peer && peer,
    findGift: () => missing ? null : view.toy,
    inHand: () => false,
    spriteWord: toy => toy === view.toy ? word : null,
    goToSprite(other, options) {
      view.calls.push(["goToSprite", other === peer, options]);
      return true;
    },
    offerGift: (other, toy) => view.calls.push(["offer", other === peer, toy === view.toy]),
    watch: other => view.calls.push(["watch", other === peer]),
    reply: (token, sound) => view.calls.push(["name", token === word, sound]),
    greet: (other, action) => view.calls.push(["greet", other === peer, action]),
  });
  goals.addGoal({id: 2, priority: 98, peer});
  goals.update();
  return view;
}

function carryingGift(word) {
  const view = giftPage({word});
  const {goals, toy} = view;
  assert.deepEqual([goals.active().phase, goals.active().plan.id, goals.active().ends], [1, 23, false]);
  assert.equal(goals.active().sprite, toy);
  goals.setPlanStepStatus(3);
  assert.deepEqual(view.calls.at(-1), ["pickUp", true]);
  toy.held = true;
  view.words.push(176); // Reward the pickup before the trip.
  goals.setPlanStepStatus(3);
  assert.deepEqual([goals.active().phase, goals.active().plan.id, goals.active().ends], [2, 2, true]);
  assert.deepEqual(view.calls.at(-1), ["goToSprite", true, {reach: 200, tolerance: 50}]);
  assert.deepEqual(goals.free, {talk: false, look: 1});
  view.calls.length = 0;
  return view;
}

test("offering a named toy watches the recipient and repeats the word before dropping and gesturing", () => {
  const {goals, words, toy, calls} = carryingGift({actions: [120, 126]});
  words.push(4, 0, 79 * 4, 74 * 4, 75 * 4);
  goals.update();  // One percent on the way.
  goals.update();
  assert.deepEqual(calls, [["name", true, 120]]);
  calls.length = 0;
  goals.setPlanStepStatus(3);
  goals.setPlanStepStatus(3);
  goals.setPlanStepStatus(3);
  assert.deepEqual(calls, [["offer", true, true], ["name", true, 120], ["watch", true],
                          ["name", true, 120], ["watch", true], ["drop", false]]);
  toy.held = false;
  goals.setPlanStepStatus(3);
  assert.deepEqual(calls.at(-1), ["greet", true, 667]);
  words.push(88);  // HandleRewarded after the gesture.
  goals.setPlanStepStatus(3);
  assert.deepEqual(goalsOf(goals), []);
  assert.deepEqual(words, []);
});

test("a gift without a word or at the 80 percent boundary still gets the drop and gesture", () => {
  for (const word of [null, {actions: [27]}]) {
    const {goals, words, toy, calls} = carryingGift(word);
    if (word) words.push(80 * 4);
    goals.setPlanStepStatus(3);
    toy.held = false;
    goals.setPlanStepStatus(3);
    assert.deepEqual(calls, [["drop", false], ["greet", true, 667]]);
    assert.deepEqual(words, []);
  }
});

test("a missing toy, another hand or a departing recipient ends the gift without a speech or gesture", () => {
  assert.deepEqual(goalsOf(giftPage({missing: true}).goals), []);
  const grabbed = giftPage();
  grabbed.inHand = () => true;
  grabbed.goals.update();
  assert.deepEqual(goalsOf(grabbed.goals), []);
  const before = giftPage();
  before.meeting = () => null;
  before.goals.update();
  assert.deepEqual(goalsOf(before.goals), []);
  const left = carryingGift({actions: [27]});
  left.meeting = () => null;
  left.goals.update();
  assert.deepEqual(left.calls, [["letGo"], ["generate"]]);
  assert.deepEqual(goalsOf(left.goals), []);
});

test("a recipient playing with the gift keeps the relocation draw but stays in place", () => {
  const view = holdPage({words: [80, 200, 40, 176, 0, 0]});
  const goals = createGoalManager(view);
  goals.addGoal({id: 23, priority: 98, sprite: view.toy, action: 1});
  goals.update();
  goals.setPlanStepStatus(3);
  view.toy.held = true;
  view.calls.length = 0;
  goals.setPlanStepStatus(3);
  assert.deepEqual(view.calls, [["playScript", 53]]);
  assert.deepEqual(view.words, []);
});

test("phase 4 brings the toy to the hand with plan 2, puts it down there and watches it", () => {
  // The goal draws the phase of a held toy, word 320, an 80, and word 360, a 90: phase 4, plan 2, which turns automatic
  // talking off, looks in mode 1 and goes to the cursor, whose point the page takes from the hand, with a reach of 200
  // and an angle tolerance of 50.
  const view = holdPage({hand: [520, 700]});
  const goals = pickedUp(view);
  view.words.push(320, 360);
  goals.setPlanStepStatus(3);
  assert.deepEqual(view.calls, [["locomoteToHand", {reach: 200, tolerance: 50}]]);
  const {phase, plan} = goals.active();
  assert.deepEqual([phase, plan.id, plan.step, plan.target, plan.held, goals.free.talk, goals.free.look],
                   [4, 2, 1, "hand", view.toy, false, 1]);
  // The move's end ends step 0, and step 8 puts the toy down with byte 0x760c clear: the hand does not take it.
  view.calls.length = 0;
  goals.setPlanStepStatus(3);
  assert.deepEqual(view.calls, [["drop", false]]);
  // The drop's state ends the step, and step 36 watches the toy. The watch's end ends the plan and the goal.
  view.toy.held = false;
  view.calls.length = 0;
  goals.setPlanStepStatus(3);
  assert.deepEqual(view.calls, [["watch", true]]);
  view.calls.length = 0;
  view.words.push(88);  // HandleRewarded after watching the drop.
  goals.setPlanStepStatus(3);
  assert.deepEqual(view.calls, [["generate"]]);
  assert.equal(goals.active().id, -1);
  assert.deepEqual(view.words, []);
  // A baby that no longer holds the toy on its way fails the plan, and so does a page without the hand's point at
  // once. Phase 4 lies above every draw of rand2(2, 3), word 0, and the goal ends.
  const dropped = holdPage({hand: [520, 700]});
  const manager = pickedUp(dropped);
  dropped.words.push(320, 360);
  manager.setPlanStepStatus(3);
  dropped.toy.held = false;
  dropped.words.push(0);
  dropped.calls.length = 0;
  dropped.tick();
  manager.update();
  assert.deepEqual([dropped.calls, manager.active().id], [[["generate"]], -1]);
  const handless = holdPage();
  const other = pickedUp(handless);
  handless.words.push(320, 360, 0, 0);
  other.setPlanStepStatus(3);
  assert.deepEqual(handless.calls, [["locomoteToHand", {reach: 200, tolerance: 50}], ["started", "dropSprite"], ["drop"]]);
  assert.deepEqual(handless.words, []);
});

function namedToyForHand() {
  const view = holdPage({hand: [520, 700]});
  const word = {actions: [120, 126]};
  view.spriteWord = toy => toy === view.toy ? word : null;
  view.reply = (token, sound) => view.calls.push(["name", token === word, sound]);
  view.watch = target => view.calls.push(["watch", target === view.toy ? "toy" : target]);
  const goals = pickedUp(view);
  view.words.push(300, 360);
  goals.setPlanStepStatus(3);
  view.calls.length = 0;
  return {...view, goals};
}

test("a baby bringing a named toy to the hand can call on the way, repeat to the player and watch the drop", () => {
  const {goals, words, toy, calls} = namedToyForHand();
  words.push(4, 0, 79 * 4, 74 * 4, 75 * 4);
  goals.update();
  goals.update();
  assert.deepEqual(calls, [["name", true, 120]]);
  calls.length = 0;
  goals.setPlanStepStatus(3);
  goals.setPlanStepStatus(3);
  goals.setPlanStepStatus(3);
  assert.deepEqual(calls, [["name", true, 120], ["watch", "hand"],
                           ["name", true, 120], ["watch", "hand"], ["drop", false]]);
  toy.held = false;
  goals.setPlanStepStatus(3);
  words.push(88);
  goals.setPlanStepStatus(3);
  assert.deepEqual(calls.slice(-2), [["watch", "toy"], ["generate"]]);
  assert.deepEqual(goalsOf(goals), []);
  assert.deepEqual(words, []);
});

test("a named toy for the hand goes straight to the drop at 80 percent and a tug during the word ends the offer", () => {
  const quiet = namedToyForHand();
  quiet.words.push(80 * 4);
  quiet.goals.setPlanStepStatus(3);
  assert.deepEqual(quiet.calls, [["drop", false]]);
  assert.deepEqual(quiet.words, []);

  const {goals, words, toy, calls} = namedToyForHand();
  words.push(0);
  goals.setPlanStepStatus(3);
  assert.deepEqual(calls, [["name", true, 120], ["watch", "hand"]]);
  toy.held = false;
  words.push(0); // Failed plan, phase 4 is past the last retry.
  goals.update();
  assert.deepEqual(calls.slice(2), [["generate"]]);
  assert.deepEqual(goalsOf(goals), []);
  assert.deepEqual(words, []);
});

test("a baby that loses the toy fails plan 27, and the goal ends or starts again with the walk", () => {
  for (const [word, again] of [[0, false], [4, true]]) {
    const view = holdPage();
    const goals = pickedUp(view);
    view.words.push(0, 200);
    goals.setPlanStepStatus(3);
    // The failure draws rand2(2, 3): word 0 gives 2, not above phase 2, and the goal ends. Word 4 gives 3, and the
    // goal starts again in phase 1: the pick-up (word 80), no sound (word 200) and byte 0x461c clear (word 40).
    view.toy.held = false;
    view.words.push(word, ...(again ? [80, 200, 40] : []));
    view.calls.length = 0;
    view.tick();
    goals.update();
    assert.deepEqual(view.calls, again ? [["started", "playWithSprite"],
                                          ["locomoteToSprite", {reach: 100, tolerance: 32, area: 2, sit: false}]]
      : [["generate"]]);
    assert.equal(goals.active().id, again ? 23 : -1);
    if (again) assert.deepEqual([goals.active().phase, goals.active().plan.id], [1, 23]);
    assert.deepEqual(view.words, []);
  }
});

test("finishing a reach with a toy in hand chooses a drop or throw even with nothing else queued", () => {
  for (const [words, id] of [[[96], 6], [[100, 0], 37]]) {
    const view = holdPage({words}), goals = createGoalManager(view);
    goals.addGoal({id: 26, priority: 99, sprite: view.toy});
    goals.update();
    view.toy.held = true;
    goals.planFailure();
    assert.deepEqual(goalsOf(goals), [[id, 99, 1]]);
    assert.equal(goals.active().sprite, id === 6 ? null : view.toy);
    assert.deepEqual(view.words, []);
  }
});

test("play with the same instrument keeps it when a goal arrives or the previous activity ends", () => {
  const view = instrumentPage(), goals = createGoalManager(view);
  view.heldSprite = () => view.toy;
  goals.addGoal({id: 22, priority: 75, sprite: view.instrument});
  assert.deepEqual(goalsOf(goals), [[22, 75, 0]]);
  goals.addGoal({id: 26, priority: 100, sprite: view.toy});
  goals.update();
  goals.planFailure();
  assert.equal(goals.active().id, 22);
  assert.deepEqual(view.calls.at(-1), ["goToInstrument", true]);
  assert.deepEqual(view.words, []);
});

test("a goal that goes into slot 0 of a baby that holds a toy adds the drop before it", () => {
  const view = holdPage();
  view.toy.held = true;
  const goals = createGoalManager(view);
  // The goal that plays with the held toy, a goal at priority 100 and a goal behind slot 0 add nothing.
  goals.addGoal({id: 23, priority: 75, sprite: view.toy});
  goals.addGoal({id: 15, priority: 100});
  goals.addGoal({id: 14, priority: 75});
  assert.deepEqual(goalsOf(goals), [[15, 100, 0], [14, 75, 0], [23, 60, 0]]);
  goals.deleteAll(-1);
  // Any other goal draws a percent, word 0, and goal 6, the drop, goes before it at priority 99.
  view.words.push(0);
  goals.addGoal({id: 14, priority: 75});
  assert.deepEqual(goalsOf(goals), [[6, 99, 0], [14, 75, 0]]);
  assert.deepEqual(view.words, []);
  // Goal 6 marks byte 0x15c and selects plan 8, whose step 0 starts the drop.
  goals.update();
  assert.deepEqual(view.calls, [["started", "dropSprite"], ["drop"]]);
  assert.deepEqual([goals.active().ends, goals.active().plan.id, goals.active().plan.step], [true, 8, 1]);
  // The drop's state ends the step, the plan succeeds, and the goal that waited starts.
  view.toy.held = false;
  view.calls.length = 0;
  goals.setPlanStepStatus(3);
  assert.deepEqual(view.calls, [["started", "idle"], ["playScript", 10]]);
  assert.deepEqual(goalsOf(goals), [[14, 75, 1]]);
  // A baby that holds nothing adds no drop, and a page that cannot play the drop lets go and succeeds at once.
  goals.deleteAll(-1);
  goals.addGoal({id: 0, priority: 75});
  assert.deepEqual(goalsOf(goals), [[0, 75, 0]]);
  goals.deleteAll(-1);
  view.calls.length = 0;
  goals.addGoal({id: 6, priority: 99});
  goals.update();
  assert.deepEqual(view.calls, [["started", "dropSprite"], ["drop"], ["letGo"], ["generate"]]);
});

test("from 25 percent the goal that goes before it is goal 37, which throws the held toy away with plan 41", () => {
  const view = holdPage();
  view.toy.held = true;
  const goals = createGoalManager(view);
  // Word 100, a 25, adds goal 37 at priority 99 with the held sprite.
  view.words.push(100);
  goals.addGoal({id: 14, priority: 75});
  assert.deepEqual(goalsOf(goals), [[37, 99, 0], [14, 75, 0]]);
  assert.equal(goals.active().sprite, view.toy);
  // At status 0 it leaves byte 0x15c clear, takes phase 2 for the toy the baby holds and draws a percent for what it
  // throws at, word 0, what FindABabyOrWallToThrowAt finds: nothing on a page of one baby. Plan 41 goes to step 4 at
  // once and throws the toy.
  view.words.push(0);
  goals.update();
  assert.deepEqual(view.calls, [["started", "throwSpriteAtSprite"], ["throwHeld", null]]);
  const {phase, ends, plan} = goals.active();
  assert.deepEqual([phase, ends, plan.id, plan.step, plan.target], [2, false, 41, 5, null]);
  // Word 0 ends the throw in step 6. After the reward draw, word 80 puts the sitting pause ahead of idle.
  view.toy.held = false;
  view.words.push(0, 176, 80);
  view.calls.length = 0;
  goals.setPlanStepStatus(3);
  assert.deepEqual(view.calls.splice(0), [["started", "pause"], ["playScript", 48]]);
  goals.setPlanStepStatus(3);
  assert.deepEqual(view.calls, [["started", "idle"], ["playScript", 10]]);
  assert.deepEqual(goalsOf(goals), [[14, 75, 1]]);
  assert.deepEqual(view.words, []);
});

test("goal 37 starts again after a failed plan, and for a toy the baby no longer holds it picks the toy up", () => {
  const view = holdPage();
  view.toy.held = true;
  const goals = createGoalManager(view);
  view.words.push(100, 0);
  goals.addGoal({id: 0, priority: 75});
  goals.update();
  // The throw's state ends the step with status 4 for a baby that let the toy go before its cue, and the plan fails.
  // The toy does not lie above the horizon and one plan has failed: the goal starts again at status 0. The baby holds
  // nothing, so it takes phase 1 and plan 23, the pick-up, whose step 0 draws for byte 0x461c, word 40, a 10.
  view.toy.held = false;
  view.words.push(40);
  view.calls.length = 0;
  goals.setPlanStepStatus(4);
  assert.deepEqual(view.calls, [["started", "throwSpriteAtSprite"],
                                ["locomoteToSprite", {reach: 100, tolerance: 32, area: 2, sit: false}]]);
  const {id, status, phase, tries, plan} = goals.active();
  assert.deepEqual([id, status, phase, tries, plan.id, plan.value, plan.step], [37, 1, 1, 1, 23, 0, 1]);
  // The pick-up's end with the toy in the hands starts the goal again in phase 2, which throws it.
  goals.setPlanStepStatus(3);
  view.toy.held = true;
  view.words.push(176, 0);
  view.calls.length = 0;
  goals.setPlanStepStatus(3);
  assert.deepEqual(view.calls, [["started", "throwSpriteAtSprite"], ["throwHeld", null]]);
  assert.deepEqual([goals.active().phase, goals.active().plan.id], [2, 41]);
  // A toy above the horizon ends the failed throw. The baby must still put it down
  // before the waiting babble starts with its phoneme.
  view.toy.horizon = true;
  view.words.push(0, 0);
  view.calls.length = 0;
  goals.setPlanStepStatus(4);
  assert.deepEqual(view.calls.splice(0), [["started", "dropSprite"], ["drop"]]);
  view.toy.held = false;
  goals.setPlanStepStatus(3);
  assert.deepEqual(view.calls, [["started", "babble"], ["playScript", 2]]);
  assert.deepEqual(goalsOf(goals), [[0, 75, 1]]);
  assert.deepEqual(view.words, []);
});

test("a pick-up that takes nothing fails its plan, and the goal starts again with the walk", () => {
  const view = playPage({plays: true, words: [80, 200, 40]});
  const goals = createGoalManager(view);
  view.next.push({id: 23, priority: 75, sprite: view.toy});
  goals.update();
  goals.setPlanStepStatus(3);
  // Status 4 fails the plan. The goal draws rand2(2, 3), word 0, above its phase 1, and starts again: the pick-up
  // (word 80), no sound (word 200) and byte 0x461c clear (word 40).
  view.words.push(0, 80, 200, 40);
  view.calls.length = 0;
  goals.setPlanStepStatus(4);
  assert.deepEqual(view.calls, [["started", "playWithSprite"],
                                ["locomoteToSprite", {reach: 100, tolerance: 32, area: 2, sit: false}]]);
  const {status, phase, tries, plan} = goals.active();
  assert.deepEqual([status, phase, tries, plan.id, plan.step], [1, 1, 1, 23, 1]);
  assert.deepEqual(view.words, []);
});

test("the swat names the toy during the walk and at the toy, only on a one percent draw", () => {
  const view = playPage({size: 100, plays: true, words: [200, 0]});
  const word = {actions: [120, 126]};
  view.spriteWord = toy => toy === view.toy ? word : null;
  view.reply = (...args) => view.calls.push(["said", ...args]);
  const goals = createGoalManager(view);
  goals.addGoal({id: 23, priority: 75, sprite: view.toy});
  goals.update();
  for (const step of [1, 5]) {
    if (step === 5) goals.setPlanStepStatus(3);
    assert.equal(goals.active().plan.step, step);
    view.calls.length = 0;
    view.words.push(4, 0);
    goals.update();
    assert.deepEqual(view.calls, []);
    goals.update();
    assert.deepEqual(view.calls, [["said", word, 120]]);
  }
});

test("the swat goes on until its plan's seconds run out, and walks again to a toy pushed out of reach", () => {
  // Word 200 asks for no sound, and word 0 draws 30 seconds.
  const view = playPage({size: 100, plays: true, words: [200, 0]});
  const goals = createGoalManager(view);
  view.next.push({id: 23, priority: 75, sprite: view.toy});
  goals.update();
  // The walk ends step 0, and step 4 starts the swat, whose state does not end the step.
  view.calls.length = 0;
  goals.setPlanStepStatus(3);
  assert.deepEqual(view.calls, [["swat", true]]);
  assert.deepEqual([goals.active().plan.step, goals.active().plan.resume], [5, 0]);
  // Each update of the swat draws a percent while the toy lies within 130 pixels.
  view.tick();
  view.toy.distance = 130;
  view.words.push(0);
  goals.update();
  assert.deepEqual([view.calls.length, view.words.length, goals.active().plan.step], [1, 0, 5]);
  // A toy further away sends the plan back to step 0, the walk.
  view.tick();
  view.toy.distance = 131;
  view.calls.length = 0;
  goals.update();
  assert.deepEqual(view.calls, [["locomoteToSprite", {reach: 86, tolerance: 32, area: 1, sit: false}]]);
  assert.equal(goals.active().plan.step, 1);
  // The walk ends again and the swat starts again. Past 30 seconds of 14 updates the plan succeeds, and the goal
  // ends after the swat.
  goals.setPlanStepStatus(3);
  view.toy.distance = 0;
  view.calls.length = 0;
  view.tick(434);
  view.words.push(380); // Reward for the swatted toy.
  goals.update();
  assert.deepEqual(view.calls, [["generate"]]);
  assert.equal(goals.active().id, -1);
  assert.deepEqual(view.words, []);
});

test("a toy of size 100 is swatted without a draw, and the swat's walk ends after the seconds its plan drew", () => {
  // Word 200, a 50, asks for no sound, and word 0 draws 30 seconds.
  const view = playPage({size: 100, words: [200, 0]});
  const goals = createGoalManager(view);
  view.next.push({id: 23, priority: 75, sprite: view.toy});
  goals.update();
  assert.deepEqual(view.calls, [["generate"], ["started", "playWithSprite"],
                                ["locomoteToSprite", {reach: 86, tolerance: 32, area: 1, sit: false}]]);
  assert.deepEqual([goals.active().plan.id, goals.active().plan.value], [38, 30]);
  // Each update of the walk draws a percent. Past 30 seconds of 14 updates the plan succeeds.
  view.tick();
  view.words.push(0);
  goals.update();
  assert.equal(goals.active().id, 23);
  view.calls.length = 0;
  view.tick(434);
  view.words.push(380); // Reward for the swatted toy.
  goals.update();
  assert.deepEqual(view.calls, [["generate"]]);
  assert.equal(goals.active().id, -1);
  assert.deepEqual(view.words, []);
});

test("the swat fails for a toy near the horizon or above the baby, and a failed plan starts again three times", () => {
  // A toy that is gone fails step 0 of the pick-up. Each failure draws rand2(2, 3), word 0, and the goal starts again
  // with its draws for the plan, word 80, and the sound, word 200, until the fourth failure ends it.
  const view = playPage({words: [80, 200, 0, 80, 200, 0, 80, 200, 0, 80, 200, 0]});
  view.toy.there = false;
  const goals = createGoalManager(view);
  view.next.push({id: 23, priority: 75, sprite: view.toy});
  goals.update();
  assert.deepEqual(view.calls, [["generate"], ...Array(4).fill(["started", "playWithSprite"]), ["generate"]]);
  assert.equal(goals.active().id, -1);
  assert.deepEqual(view.words, []);
  // A toy above the horizon is not tried again: the failure draws and the goal ends.
  const high = playPage({words: [80, 200, 0]});
  Object.assign(high.toy, {there: false, horizon: true});
  const ended = createGoalManager(high);
  high.next.push({id: 23, priority: 75, sprite: high.toy});
  ended.update();
  assert.deepEqual(high.calls, [["generate"], ["started", "playWithSprite"], ["generate"]]);
  // The swat's step 0 fails for a toy less than 100 pixels below the horizon, and its step 1 for one above the baby.
  const swat = playPage({size: 100, words: [200, 0, 0]});
  swat.toy.horizon = true;
  const swats = createGoalManager(swat);
  swat.next.push({id: 23, priority: 75, sprite: swat.toy});
  swats.update();
  assert.deepEqual(swat.calls, [["generate"], ["started", "playWithSprite"], ["generate"]]);
  const above = playPage({size: 100, words: [200, 0]});
  const walking = createGoalManager(above);
  above.next.push({id: 23, priority: 75, sprite: above.toy});
  walking.update();
  Object.assign(above.toy, {above: true, horizon: true});
  above.tick();
  above.words.push(0);
  walking.update();
  assert.equal(walking.active().id, -1);
  assert.deepEqual(above.words, []);
});

// The page of the reaction to clothes (babyz/clothing.md#the-reaction-on-the-pages): a room with the closet's mirror
// `distance` pixels from the baby, or without one, and a walk the page can or cannot start.
function clothesPage({mirror = [700, 200], distance = 500, walks = true, crying = false, words = []} = {}) {
  const view = page({words});
  const record = name => (...args) => { view.calls.push([name, ...args]); };
  return Object.assign(view, {
    mirror: () => mirror, mirrorDistance: () => distance, crying: () => crying,
    markClothed: record("markClothed"), clothesSound: record("clothesSound"), lookForward: record("lookForward"),
    admire: record("admire"), unfeel: record("unfeel"),
    feel(emotion, strength) {
      view.calls.push(["feel", emotion, strength]);
      return `feeling ${strength}`;
    },
    goToMirror(near) {
      view.calls.push(["goToMirror", near]);
      return walks;
    },
  });
}

test("a dressed baby delights in its clothes, goes to the mirror at 50 percent and admires itself there", () => {
  // Word 0 takes the one mirror and word 40, a 10, strength 30.
  const view = clothesPage({words: [0, 40]});
  const goals = createGoalManager(view);
  goals.addGoal({id: 25, priority: 99});
  goals.update();
  assert.deepEqual(view.calls, [["started", "reactToClothing"], ["markClothed"], ["feel", 4, 30], ["clothesSound"],
                                ["playScript", 479]]);
  assert.deepEqual(goals.free, {look: 1, talk: false});
  assert.deepEqual([goals.active().ends, goals.active().plan.id, goals.active().plan.step], [true, 30, 1]);
  // While the metascript plays, word 12, a 3, asks for no other sound and word 8, a 2, for one.
  view.calls.length = 0;
  view.words.push(12, 8);
  goals.update();
  assert.deepEqual(view.calls, []);
  goals.update();
  assert.deepEqual(view.calls, [["clothesSound"]]);
  // At its end word 200, a 50, lets the baby go: the delight ends, and it goes left of the mirror and then under it.
  view.calls.length = 0;
  view.words.push(200);
  goals.setPlanStepStatus(3);
  assert.deepEqual(view.calls, [["lookForward"], ["unfeel", "feeling 30"], ["goToMirror", false]]);
  assert.equal(goals.active().plan.step, 5);
  goals.setPlanStepStatus(3);
  assert.deepEqual(view.calls.slice(3), [["goToMirror", true]]);
  // In front of the mirror the delight comes back, at strength 20 for word 0.
  view.calls.length = 0;
  view.words.push(0);
  goals.setPlanStepStatus(3);
  assert.deepEqual(view.calls, [["feel", 4, 20], ["clothesSound"], ["admire"]]);
  assert.equal(goals.active().plan.step, 13);
  // It admires itself again without a percent draw within 5 seconds of 14 updates, and after them at a draw below 75
  // (word 296, a 74). Word 300, a 75, ends the plan, which takes the delight away, and the goal with it.
  view.tick(69);
  view.words.push(0);
  goals.setPlanStepStatus(3);
  view.tick(1);
  view.words.push(296, 0);
  goals.setPlanStepStatus(3);
  assert.deepEqual(view.calls.filter(([name]) => name === "admire").length, 3);
  assert.deepEqual(view.words, []);
  view.calls.length = 0;
  view.words.push(300);
  goals.setPlanStepStatus(3);
  assert.deepEqual(view.calls, [["unfeel", "feeling 20"], ["generate"]]);
  assert.equal(goals.active().id, -1);
  assert.deepEqual(view.words, []);
});

test("the delight ends where it is without a mirror near enough or at 50 percent, and a blocked way fails it", () => {
  // Without a mirror nothing draws for it, and neither that nor one 901 pixels away leaves a percent draw. Word 196 is
  // a 49.
  const cases = [[{mirror: null, words: [40]}, []], [{distance: 901, words: [0, 40]}, []],
                 [{distance: 900, words: [0, 40]}, [196]]];
  for (const [options, draws] of cases) {
    const view = clothesPage(options);
    const goals = createGoalManager(view);
    goals.addGoal({id: 25, priority: 99});
    goals.update();
    view.calls.length = 0;
    view.words.push(...draws);
    goals.setPlanStepStatus(3);
    assert.deepEqual(view.calls, [["lookForward"], ["unfeel", "feeling 30"], ["generate"]]);
    assert.deepEqual(view.words, []);
  }
  // A crying baby asks for no sound while the metascript plays, and draws none.
  const blocked = clothesPage({walks: false, crying: true, words: [0, 40]});
  const goals = createGoalManager(blocked);
  goals.addGoal({id: 25, priority: 99});
  goals.update();
  goals.update();
  blocked.calls.length = 0;
  blocked.words.push(200);
  goals.setPlanStepStatus(3);
  assert.deepEqual(blocked.calls, [["lookForward"], ["unfeel", "feeling 30"], ["goToMirror", false],
                                   ["unfeel", "feeling 30"], ["generate"]]);
  assert.equal(goals.active().id, -1);
});

test("after a tickle a goal whose byte 0x15c is set is deleted, and any other starts its plan step again", () => {
  // CleanUpAfterTickling (VA 0x5ced53, babyz/autonomous-play.md#tickling). Babble sets the byte: the goal is deleted
  // and the next one drawn, whose plan starts in the same call. Word 28 is each Babble's phoneme.
  const view = page({words: [28, 28]});
  const goals = createGoalManager(view);
  view.next.push({id: 0, priority: 75});
  goals.update();
  view.calls.length = 0;
  view.next.push({id: 0, priority: 75});
  goals.afterTickling();
  assert.deepEqual(view.calls, [["generate"], ["started", "babble"], ["playScript", 2]]);
  assert.deepEqual(goalsOf(goals), [[0, 75, 1]]);
  assert.deepEqual(view.words, []);
  // HandleTickling runs only while goal processing is on, which a lift turns off.
  assert.equal(goals.processing(), true);
  goals.held();
  assert.equal(goals.processing(), false);
  // Without a goal the byte is clear: the plan step gets status 2 and the goals are updated, which draws one.
  const empty = page();
  const idle = createGoalManager(empty);
  idle.afterTickling();
  assert.deepEqual(empty.calls, [["generate"]]);
});

// The page of the reaction to music (babyz/autonomous-play.md#reacting-to-music): the Record Player as the goal's
// sprite, its draw point (650, 450), with the music style of the record on it and whether its song plays, the baby's
// energy and a walk to the player that the page can or cannot start.
function musicPage({style = 1, walks = true, crying = false, energy = 80, words = []} = {}) {
  const view = page({words});
  const record = name => (...args) => { view.calls.push([name, ...args]); };
  const player = {type: 47, concept: 104, rect: [600, 400, 700, 500], playing: () => view.playing, style: () => style};
  return Object.assign(view, {
    player, playing: true, crying: () => crying, energy: () => energy,
    gotConcept() {}, want: () => -1, wantUrgency: () => 100, setWant: record("setWant"),
    requestSound: record("requestSound"), setEnergy: record("setEnergy"), watch: record("watch"),
    unfeel: record("unfeel"),
    feel(emotion, strength, options) {
      view.calls.push(["feel", emotion, strength, options]);
      return `feeling ${strength}`;
    },
    goToSprite(sprite) {
      view.calls.push(["goToSprite", sprite]);
      return walks;
    },
  });
}
// Goal 27 about the page's player, added at priority 99 as its filter answers, and its first update.
function reactToMusic(view) {
  const goals = createGoalManager(view);
  goals.addGoal({id: 27, priority: 99, sprite: view.player});
  goals.update();
  return goals;
}

test("a chase walks at least once, watches at 200 pixels and walks again below 200", () => {
  const view = page(), goals = createGoalManager(view);
  const sprite = {type: 10, rect: [295, 395, 305, 405]};
  let distance = 200;
  view.toyDistance = () => distance;
  view.goToSprite = (target, settings) => view.calls.push(["walk", target, settings]);
  view.watch = target => view.calls.push(["watch", target]);
  goals.addGoal({id: 4, priority: 98, sprite});
  goals.update();
  const walk = ["walk", sprite, {reach: 100, tolerance: 32, walkFirst: true}];
  assert.deepEqual(view.calls, [["started", "chaseSprite"], walk]);
  assert.deepEqual([goals.active().ends, goals.active().plan.id, goals.active().plan.step], [true, 4, 1]);
  assert.deepEqual(goals.free, {look: 1, talk: false});
  view.calls.length = 0;
  goals.setPlanStepStatus(3);
  assert.deepEqual(view.calls, [["watch", sprite]]);
  view.words.push(0);
  goals.update();
  assert.deepEqual(view.words, []);
  goals.setPlanStepStatus(3);
  assert.deepEqual(view.calls, [["watch", sprite], ["watch", sprite]]);
  distance = 199;
  goals.update();
  assert.deepEqual(view.calls.at(-1), walk);
  assert.equal(goals.active().plan.step, 1);
  // Another event about this sprite keeps the chase. Removing it ends the plan.
  goals.addGoal({id: 4, priority: 98, sprite});
  assert.deepEqual(goalsOf(goals), [[4, 98, 1]]);
  sprite.rect = null;
  goals.update();
  assert.deepEqual(goalsOf(goals), []);
});

test("standing practice limits automatic looks and chatter through a walk and a retry", () => {
  const view = page({words: [0]});
  const goals = createGoalManager(view);
  const attempts = [];
  Object.assign(view, {
    tryToStand() { attempts.push(["stand", {...goals.free}]); return true; },
    tryToWalk() { attempts.push(["walk", {...goals.free}]); return true; },
  });
  goals.addGoal({id: 38, priority: 99});
  goals.update();
  goals.setPlanStepStatus(3); // Upright, ready for the walking step.
  view.tick(14);
  goals.setPlanStepStatus(3); // A fall within 30 seconds restarts the stand.
  assert.deepEqual(attempts, [["stand", {look: 1, talk: false}],
                              ["walk", {look: 1, talk: false}],
                              ["stand", {look: 1, talk: false}]]);
  assert.deepEqual(view.words, []);
});

test("a baby that can crawl draws for a reach before it checks whether the target flies", () => {
  for (const [canCrawl, draw, flies, expected] of [
    [false, null, 10, 4], [true, 49, 10, 29], [true, 50, 10, 4], [true, 0, -1, 4],
  ]) {
    const view = page({words: draw === null ? [] : [draw * 4]});
    view.canCrawl = () => canCrawl;
    view.goToSprite = () => true;
    const goals = createGoalManager(view), sprite = {flies, rect: [100, 50, 110, 60]};
    goals.addGoal({id: 4, priority: 98, sprite});
    goals.update();
    assert.equal(goals.active().plan.id, expected);
    assert.deepEqual(view.words, []);
    if (expected === 29) {
      assert.deepEqual(view.calls.at(-1), ["reach", sprite]);
      assert.equal(goals.free.look, 0);
      sprite.rect = null;
      goals.update();
      assert.deepEqual(goalsOf(goals), []);
    }
  }
});

test("touching a flying sprite rewards a successful reach exactly once", () => {
  const view = page({words: [0, 380]});
  view.canCrawl = () => true;
  const goals = createGoalManager(view);
  goals.addGoal({id: 4, priority: 98, sprite: {flies: 10, rect: [100, 50, 110, 60]}});
  goals.update();
  assert.equal(goals.active().plan.id, 29);
  assert.deepEqual(view.words, [380]);
  goals.setPlanStepStatus(3);
  assert.deepEqual(view.words, []);
  assert.deepEqual(goalsOf(goals), []);
});

test("after seven seconds the reach can start one cry for the butterfly", () => {
  for (const draw of [49, 50]) {
    const view = page({words: [0, 396, draw * 4, 0, 0]});
    const sprite = {flies: 10, rect: [100, 50, 110, 60], concept: 101};
    const cries = [];
    view.canCrawl = () => true;
    view.comforting = toy => {
      assert.equal(toy, sprite);
      assert.equal(view.random(), 396);
      return true;
    };
    view.cryFor = concept => cries.push(concept);
    const goals = createGoalManager(view);
    goals.addGoal({id: 4, priority: 98, sprite});
    goals.update();
    view.tick(7 * 14);
    goals.update();
    assert.equal(view.words.length, 4);
    view.tick(14);
    goals.update();
    view.tick(14);
    goals.update();
    assert.deepEqual(cries, draw === 49 ? [101] : []);
    assert.equal(view.words.length, draw === 49 ? 2 : 0);
    assert.equal(goals.active().plan.cryDrawn, true);
    goals.deleteAll(-1);
    assert.equal(goals.active().plan.cryDrawn, false);
  }
});

test("a chase can end on every 14th update from 15 seconds at a draw below 5", () => {
  const view = page(), goals = createGoalManager(view);
  view.goToSprite = () => true;
  goals.addGoal({id: 4, priority: 98, sprite: {rect: [290, 100, 310, 120]}});
  goals.update();
  for (const [updates, draws] of [[196, [0]], [14, [20, 0]], [1, [0]]]) {
    view.tick(updates);
    view.words.push(...draws);
    goals.update();
    assert.deepEqual(view.words, []);
    assert.equal(goals.active().plan.step, 1);
  }
  view.tick(13);
  view.words.push(16, 380); // Timeout, then reward. No word draw.
  goals.update();
  assert.deepEqual(goalsOf(goals), []);
  assert.deepEqual(view.words, []);
});

test("the reaction to music walks to the Record Player, dances, sings along and watches it when the song ends", () => {
  const view = musicPage();
  const goals = reactToMusic(view);
  // Goal 27 leaves byte 0x15c clear. Its plan turns automatic talking off, sets the look mode to 1 and goes to the
  // player.
  assert.deepEqual(view.calls, [["started", "reactToMusic"], ["goToSprite", view.player]]);
  assert.deepEqual(goals.free, {look: 1, talk: false});
  assert.deepEqual([goals.active().ends, goals.active().plan.id, goals.active().plan.step], [false, 7, 1]);
  // On the way word 20, a 5, asks for no sound, and word 16, a 4, asks once for sound 111 at word 8 and gives the baby
  // emotion 0 about the player for 3 seconds.
  view.calls.length = 0;
  view.words.push(20, 16, 8);
  goals.update();
  goals.update();
  goals.update();
  assert.deepEqual(view.calls, [["requestSound", 111], ["feel", 0, 100, {seconds: 3, about: view.player}]]);
  assert.deepEqual(view.words, []);
  // At the player the record's style 1 makes the baby dance: metascript 382 at the player's draw point.
  view.calls.length = 0;
  goals.setPlanStepStatus(3);
  assert.deepEqual(view.calls, [["playScript", 382, [650, 450]]]);
  // While it dances, word 4, a 1, passes the chance of 2 to sing and word 0 picks sound 24. Word 4 then replaces the
  // emotion with one that stays, of strength 50 for word 160, and word 0 sets the singing along.
  view.calls.length = 0;
  view.words.push(4, 0, 4, 160, 0);
  goals.update();
  assert.deepEqual(view.calls, [["requestSound", 24], ["unfeel", "feeling 100"],
                                ["feel", 0, 50, {about: view.player}]]);
  // Singing along raises the chance to 6: word 20, a 5, sings sound 25 for words 80 and 0, a 20 and a 0, and word 8,
  // a 2, keeps the emotion.
  view.calls.length = 0;
  view.words.push(20, 80, 0, 8);
  goals.update();
  assert.deepEqual(view.calls, [["requestSound", 25]]);
  // The dance plays again when it ends.
  view.calls.length = 0;
  goals.setPlanStepStatus(3);
  assert.deepEqual(view.calls, [["playScript", 382, [650, 450]]]);
  // A song that no longer plays sends the plan to its watch in the next update whose shell count 14 divides. Word 396,
  // a 99, sings nothing and keeps the emotion.
  view.playing = false;
  view.calls.length = 0;
  view.tick(13);
  view.words.push(396, 396);
  goals.update();
  assert.deepEqual(view.calls, []);
  view.tick();
  view.words.push(396, 396);
  goals.update();
  assert.deepEqual(view.calls, [["watch", view.player]]);
  // The watch draws nothing, and the plan draws for its reward at the end. CleanUp takes the emotion away and draws two
  // percents, and the next goal is drawn.
  view.calls.length = 0;
  goals.update();
  view.words.push(380, 0, 0);
  goals.setPlanStepStatus(3);
  assert.deepEqual(view.calls, [["unfeel", "feeling 50"], ["setWant", 104, 25], ["generate"]]);
  assert.equal(goals.active().id, -1);
  assert.deepEqual(view.words, []);
});

test("a dance watches the first partner below 30 percent and stays with that baby below 75 percent", () => {
  const view = musicPage(), goals = reactToMusic(view);
  const partners = [{}, {}, {}];
  view.dancePartners = () => partners;
  goals.setPlanStepStatus(3);
  view.calls.length = 0;
  // The first baby misses, the second wins, and the next word sets the strength, without a draw for the third.
  view.words.push(30 * 4, 29 * 4, 90 * 4);
  goals.setPlanStepStatus(3);
  const plan = goals.active().plan;
  assert.deepEqual([plan.step, plan.resume, plan.paired], [13, 8, true]);
  assert.equal(plan.target, partners[1]);
  assert.deepEqual(view.calls, [["watch", partners[1]], ["unfeel", null], ["feel", 4, 100, {about: partners[1]}]]);
  view.calls.length = 0;
  // A watch can repeat without a fresh search or a singing draw.
  goals.update();
  view.words.push(74 * 4, 0);
  goals.setPlanStepStatus(3);
  assert.deepEqual(view.calls, [["watch", partners[1]], ["unfeel", "feeling 100"],
                                ["feel", 4, 10, {about: partners[1]}]]);
  view.calls.length = 0;
  view.words.push(75 * 4);
  goals.setPlanStepStatus(3);
  assert.deepEqual(view.calls, [["playScript", 382, [650, 450]]]);
  assert.deepEqual([plan.step, plan.paired, plan.target], [9, false, null]);
  assert.deepEqual(view.words, []);
});

test("a dance with no available partner repeats solo and a stopped record ends a watch", () => {
  const view = musicPage(), goals = reactToMusic(view);
  goals.setPlanStepStatus(3);
  view.calls.length = 0;
  view.dancePartners = () => [];
  goals.setPlanStepStatus(3);
  assert.deepEqual(view.calls, [["playScript", 382, [650, 450]]]);
  view.dancePartners = () => [{}];
  view.words.push(0, 0);
  goals.setPlanStepStatus(3);
  view.playing = false;
  view.calls.length = 0;
  view.tick(14);
  goals.update();
  assert.deepEqual(view.calls, [["watch", view.player]]);
  assert.equal(goals.active().plan.step, 17);
  assert.deepEqual(view.words, []);
});

test("a baby can ask for another record only after both draws and without another want", () => {
  for (const [urgency, draws, want, asks] of [
    [0, [0], -1, false], [50, [200], -1, false], [50, [196, 200], -1, false],
    [50, [196, 196], -1, true], [100, [396, 0], 103, false],
  ]) {
    const view = musicPage({walks: false, words: draws.slice()});
    view.want = () => want;
    view.wantUrgency = () => urgency;
    reactToMusic(view);
    assert.deepEqual(view.words, []);
    assert.deepEqual(view.calls.filter(([call]) => call === "setWant"), asks ? [["setWant", 104, 25]] : []);
  }
});

test("a lullaby makes the baby listen, and sleepy at percent draws that depend on its energy", () => {
  // Below energy 50 a percent draw below 50 sets the energy to 10, and else one below 10, and from energy 50 only one
  // below 10: words 196 and 36 are a 49 and a 9. Step 44 then draws its percent, word 400, and plays metascript 387,
  // and a resumed plan would start again at step 0.
  const cases = [[40, [196], true], [40, [200, 36], true], [40, [200, 40], false], [50, [36], true],
                 [50, [40], false]];
  for (const [energy, words, sleepy] of cases) {
    const view = musicPage({style: 2, energy});
    const goals = reactToMusic(view);
    view.calls.length = 0;
    view.words.push(...words, 400);
    goals.setPlanStepStatus(3);
    assert.deepEqual(view.calls, [...(sleepy ? [["setEnergy", 10]] : []), ["playScript", 387, [650, 450]]],
                     String(words));
    assert.deepEqual([goals.active().plan.step, goals.active().plan.resume], [45, 0]);
    assert.deepEqual(view.words, []);
  }
  // While it listens the baby sings at a chance of 1: word 0 sings sound 379 for words 396, 396 and 396. Word 4 gives
  // it emotion 10 at strength 10, word 0, and the draw for singing along, word 0, does not set it for a lullaby.
  const view = musicPage({style: 2, energy: 50, words: [40, 400]});
  const goals = reactToMusic(view);
  goals.setPlanStepStatus(3);
  view.calls.length = 0;
  view.words.push(0, 396, 396, 396, 4, 0, 0);
  goals.update();
  assert.deepEqual(view.calls, [["requestSound", 379], ["unfeel", null], ["feel", 10, 10, {about: view.player}]]);
  assert.equal(goals.active().plan.along, false);
  assert.deepEqual(view.words, []);
});

test("a crying baby and a player without a record listen, and a crying baby plays metascript 65 at 20 percent", () => {
  // Word 76, a 19, takes metascript 65 for a crying baby, and word 80, a 20, metascript 387. A record to dance to does
  // not make a crying baby dance. A player without a record has no music style, and its baby listens. When the
  // metascript ends, step 46 plays the step again with a new draw.
  const cases = [[{crying: true}, 76, 65], [{crying: true}, 80, 387], [{style: null}, 76, 387]];
  for (const [options, word, script] of cases) {
    const view = musicPage(options);
    const goals = reactToMusic(view);
    for (let i = 0; i < 2; i++) {
      view.calls.length = 0;
      view.words.push(word);
      goals.setPlanStepStatus(3);
      assert.deepEqual(view.calls, [["playScript", script, [650, 450]]]);
    }
    assert.deepEqual(view.words, []);
  }
});

test("a blocked walk fails the reaction to music, and a song that ends on the way sends the baby to its watch", () => {
  // The failed plan's CleanUp takes away no emotion and draws its two percents, and the next goal is drawn.
  const blocked = musicPage({walks: false, words: [0, 0]});
  const goals = reactToMusic(blocked);
  assert.deepEqual(blocked.calls, [["started", "reactToMusic"], ["goToSprite", blocked.player], ["unfeel", null],
                                   ["setWant", 104, 25], ["generate"]]);
  assert.equal(goals.active().id, -1);
  assert.deepEqual(blocked.words, []);
  // Time in the hand advances the shell clock while the planner pauses. The first poll
  // at a multiple of 14 belongs to the shell. Word 396 skips the sound on the way.
  const view = musicPage();
  const walking = reactToMusic(view);
  view.playing = false;
  view.tick(); // A held update.
  view.tick(13);
  view.calls.length = 0;
  view.words.push(396);
  walking.update();
  assert.deepEqual(view.calls, [["watch", view.player]]);
  assert.deepEqual(view.words, []);
});

test("putting away the Record Player ends the walk, dance, partner watch, final watch or listening", () => {
  for (const step of [1, 9, 13, 17, 45]) {
    const view = musicPage({style: step === 45 ? null : 1});
    let stored = false;
    view.player.inContainer = () => stored;
    const goals = reactToMusic(view);
    if (step === 17) {
      view.playing = false;
      view.tick(14);
      view.words.push(396);
      goals.update();
    } else if (step !== 1) {
      if (step === 45) view.words.push(396);
      goals.setPlanStepStatus(3);
      if (step === 13) {
        view.dancePartners = () => [{}];
        view.words.push(0, 0);
        goals.setPlanStepStatus(3);
      }
    }
    assert.equal(goals.active().plan.step, step);
    view.calls.length = 0;
    stored = true;
    view.playing = false;
    view.tick();
    // The walking sound draw precedes the container check. The singing and
    // emotion draws follow it, so only the two cleanup draws remain.
    if (step === 1) view.words.push(396);
    view.words.push(0, 0);
    goals.update();
    assert.deepEqual(view.calls, [["unfeel", step === 13 ? "feeling 10" : null], ["setWant", 104, 25], ["generate"]]);
    assert.equal(goals.active().id, -1);
    assert.deepEqual(view.words, []);
  }
});

test("the search of an event answers the Record Player's events 17 and 13 with goal 27 after AmIOKToDoStuff", () => {
  // Of the filters that answer context 0, those of goals 4, 20, 21, 23 and 27 ask AmIOKToDoStuff in that order, but
  // goal 23's not for a crying baby, which it refuses first. Goal 23 answers the player at weight 52, and goal 27 event
  // 17 or 13 about a sprite of toy type 47 at weight 500. Each answer shows its sprite's toy type.
  const shell = [0, 0, 1024, 768], inside = [200, 200, 300, 300], player = {type: 47}, asked = [];
  const cry = () => {
    asked.push("cry");
    return true;
  };
  const ok = answer => () => {
    asked.push("ok");
    return answer;
  };
  const found = goals => goals.map(({name, weight, sprite}) => sprite ? [name, weight, sprite.type] : [name, weight]);
  const both = [["playWithSprite", 52, 47], ["reactToMusic", 500, 47]];
  const cases = [[17, player, true, both], [13, player, true, both], [5, player, true, [["playWithSprite", 52, 47]]],
                 [17, {type: 46}, true, [["playWithSprite", 52, 46]]], [17, player, false, []]];
  for (const [event, sprite, answer, goals] of cases) {
    asked.length = 0;
    assert.deepEqual(found(searchEventGoals(event, sprite, inside, shell, false, false, cry, ok(answer))), goals);
    assert.deepEqual(asked, Array(5).fill("ok"));
  }
  // A crying baby: the cry's filter runs after goal 4's test and answers first, and the poop is not answered. Near the
  // shell's edge the cry is not asked.
  asked.length = 0;
  assert.deepEqual(found(searchEventGoals(17, player, inside, shell, true, true, cry, ok(true))),
                   [["cry", 500], ["reactToMusic", 500, 47]]);
  assert.deepEqual(asked, ["ok", "cry", "ok", "ok", "ok"]);
  asked.length = 0;
  assert.deepEqual(found(searchEventGoals(17, player, [50, 200, 150, 300], shell, true, true, cry, ok(true))),
                   [["reactToMusic", 500, 47]]);
  assert.deepEqual(asked, Array(4).fill("ok"));
  // The poop answers between goals 23 and 27, and the cry is not asked of a baby that does not cry.
  asked.length = 0;
  assert.deepEqual(found(searchEventGoals(17, player, inside, shell, false, true, cry, ok(true))),
                   [["playWithSprite", 52, 47], ["poop", 500], ["reactToMusic", 500, 47]]);
  assert.deepEqual(asked, Array(5).fill("ok"));
});

// The page of the play at an instrument (babyz/autonomous-play.md#playing-music): the Floor Piano, toy type 37, or the
// Drum, toy type 25, as the goal's sprite with the toy it shows, whether that toy is still shown, lies less than 100
// pixels below the horizon or above the baby, the baby's turn and how far the bottom of its draw rectangle lies below
// the instrument's, and a walk and a play that the page can or cannot start.
function instrumentPage({type = 37, walks = true, plays = true, words = []} = {}) {
  const view = page({words});
  const toy = {there: true, horizon: false, above: false};
  return Object.assign(view, {
    toy, instrument: {type, kind: 6, noisy: 100, toy}, turned: 0, below: 0,
    toyThere: sprite => sprite.there,
    toyAboveHorizon(sprite, margin) {
      view.calls.push(["toyAboveHorizon", sprite === toy, margin]);
      return sprite.horizon;
    },
    toyAbove: sprite => sprite.above,
    turn: () => view.turned,
    bottomBelow: () => view.below,
    goToInstrument(sprite) {
      view.calls.push(["goToInstrument", sprite === toy]);
      return walks;
    },
    locomoteToSprite(sprite, options) {
      view.calls.push(["locomoteToSprite", sprite === toy, options]);
      return walks;
    },
    dockToDrum(sprite) {
      view.calls.push(["dockToDrum", sprite === toy]);
      return !sprite.held;
    },
    playMusic(sprite) {
      view.calls.push(["playMusic", sprite === toy]);
      return plays;
    },
  });
}
// Goal 22 about the page's instrument, added at priority 98 as its filter answers event 17, and its first update.
function playMusic(view) {
  const goals = createGoalManager(view);
  goals.addGoal({id: 22, priority: 98, sprite: view.instrument});
  goals.update();
  return goals;
}

test("goal 22 goes beside the Floor Piano and to it, plays it, and succeeds when the play ends its step", () => {
  const view = instrumentPage();
  const goals = playMusic(view);
  // Goal 22 sets byte 0x15c, and step 0 of its plan 26 goes to a point beside the instrument.
  assert.deepEqual(view.calls, [["started", "playMusic"], ["goToInstrument", true]]);
  assert.deepEqual([goals.active().ends, goals.active().plan.id, goals.active().plan.step], [true, 26, 1]);
  // The walk ends step 0. Step 4 tests the instrument against the horizon and goes to it.
  view.calls.length = 0;
  goals.setPlanStepStatus(3);
  assert.deepEqual(view.calls, [["toyAboveHorizon", true, 100],
                                ["locomoteToSprite", true, {mode: 4, reach: 86, tolerance: 32, area: 1, sit: false}]]);
  assert.equal(goals.active().plan.step, 5);
  // At the instrument a baby at turn -32, the bottom of whose draw rectangle lies 10 pixels below the instrument's,
  // plays it in step 12.
  Object.assign(view, {turned: -32, below: 10});
  view.calls.length = 0;
  goals.setPlanStepStatus(3);
  assert.deepEqual(view.calls, [["playMusic", true]]);
  assert.equal(goals.active().plan.step, 13);
  // Step 16 draws once for the instrument before the next goal starts.
  view.calls.length = 0;
  view.words.push(380);
  goals.setPlanStepStatus(3);
  assert.deepEqual(view.calls, [["generate"]]);
  assert.equal(goals.active().id, -1);
  assert.deepEqual(view.words, []);
});

function occupiedInstrument(stage, draws, type = 37) {
  const view = instrumentPage({type, words: draws.map(draw => draw * 4)});
  const partner = {present: true, playing: () => partner.present, holder: () => type === 25 ? "player" : null};
  Object.assign(view, {
    musicStage: () => stage,
    musicPartner: toy => toy === view.toy && partner,
    goToSprite(sprite, options) {
      view.calls.push(["approach", sprite === partner, options]);
      return true;
    },
    watch(target, action) { view.calls.push(["watch", target, action]); },
    playMusic(toy, peer) {
      view.calls.push(["clap", toy, peer === partner]);
      return true;
    },
  });
  return {view, partner, goals: playMusic(view)};
}

test("plan 26 approaches a Drum in another baby's hands, then reuses the sitting pose to watch both", () => {
  // The arrival picks action 3. A beginner draws only the target. A draw of 79 repeats and 80 ends the visit.
  const {view, goals} = occupiedInstrument(0, [0, 49, 79, 50, 80, 95], 25);
  assert.deepEqual(view.calls, [["started", "playMusic"], ["approach", true, {reach: 200, tolerance: 64}]]);
  assert.deepEqual([goals.active().plan.step, goals.free.look, goals.free.talk], [69, 1, false]);
  goals.setPlanStepStatus(3);
  assert.deepEqual(view.calls.at(-1), ["watch", view.toy, 3]);
  assert.equal(goals.active().plan.step, 73);
  goals.setPlanStepStatus(3);
  assert.deepEqual(view.calls.at(-1), ["watch", "player", 3]);
  goals.setPlanStepStatus(3);
  assert.deepEqual(view.calls.at(-1), ["generate"]);
  assert.equal(goals.active().id, -1);
  assert.deepEqual(view.words, []);
});

test("a partner claps without an instrument at half the draws, with a second chance at stage seven", () => {
  for (const [stage, draws, expected] of [
    [1, [0, 49], ["clap", null, true]], [4, [1, 50, 50], ["watch", null, 2]],
    [7, [1, 49], ["clap", null, true]], [7, [2, 50, 89], ["clap", null, true]],
    [7, [2, 50, 90, 50], ["watch", null, 1]],
  ]) {
    const {view, goals} = occupiedInstrument(stage, draws);
    goals.setPlanStepStatus(3);
    assert.deepEqual(view.calls.at(-1), expected);
    assert.deepEqual(view.words, []);
  }
});

test("the musician leaving during the approach ends the visit before a watch or clap", () => {
  const {view, partner, goals} = occupiedInstrument(7, [1]);
  partner.present = false;
  goals.setPlanStepStatus(3);
  assert.deepEqual(view.calls.slice(2), [["generate"]]);
  assert.equal(goals.active().id, -1);
  assert.deepEqual(view.words, []);
});

test("goal 22 ends without a play for a baby turned away or too low at the Floor Piano", () => {
  // Step 6 goes on to step 16, which succeeds, for a baby turned more than 32 either way or the bottom of whose draw
  // rectangle lies more than 10 pixels below the instrument's.
  for (const [turned, below] of [[33, 0], [-33, 0], [0, 11]]) {
    const view = instrumentPage();
    const goals = playMusic(view);
    goals.setPlanStepStatus(3);
    Object.assign(view, {turned, below});
    view.calls.length = 0;
    view.words.push(380);
    goals.setPlanStepStatus(3);
    assert.deepEqual(view.calls, [["generate"]], `turn ${turned}, ${below} pixels below`);
    assert.equal(goals.active().id, -1);
    assert.deepEqual(view.words, []);
  }
});

test("a baby docks with the Drum before playing unless the hand takes it", () => {
  for (const held of [true, false]) {
    const view = instrumentPage({type: 25});
    const goals = playMusic(view);
    goals.setPlanStepStatus(3);
    view.calls.length = 0;
    view.toy.held = held;
    goals.setPlanStepStatus(3);
    assert.deepEqual(view.calls, held ? [["dockToDrum", true], ["generate"]] : [["dockToDrum", true]]);
    if (!held) {
      assert.equal(goals.active().plan.step, 9);
      goals.setPlanStepStatus(3);
      assert.deepEqual(view.calls.at(-1), ["playMusic", true]);
      view.words.push(380);
      goals.setPlanStepStatus(3);
    }
    assert.equal(goals.active().id, -1);
    assert.deepEqual(view.words, []);
  }
});

test("plan 26 fails for an instrument gone, near the horizon or above the baby, and a play that cannot start", () => {
  // Step 0 fails for an instrument that is gone and for a walk that cannot start.
  for (const [options, there, calls] of [[{}, false, []], [{walks: false}, true, [["goToInstrument", true]]]]) {
    const view = instrumentPage(options);
    view.toy.there = there;
    playMusic(view);
    assert.deepEqual(view.calls, [["started", "playMusic"], ...calls, ["generate"]]);
  }
  // Step 4 fails for an instrument whose draw point lies less than 100 pixels below the horizon.
  const high = instrumentPage();
  const rising = playMusic(high);
  high.toy.horizon = true;
  high.calls.length = 0;
  rising.setPlanStepStatus(3);
  assert.deepEqual(high.calls, [["toyAboveHorizon", true, 100], ["generate"]]);
  // On the way step 5 fails in the next update for an instrument whose draw point lies above the baby's.
  const above = instrumentPage();
  const walking = playMusic(above);
  walking.setPlanStepStatus(3);
  above.toy.above = true;
  above.calls.length = 0;
  above.tick();
  walking.update();
  assert.deepEqual(above.calls, [["generate"]]);
  // A page that cannot play the state fails step 12, and the state's status 4 fails the plan.
  const refused = instrumentPage({plays: false});
  const refusing = playMusic(refused);
  refusing.setPlanStepStatus(3);
  refused.calls.length = 0;
  refusing.setPlanStepStatus(3);
  assert.deepEqual(refused.calls, [["playMusic", true], ["generate"]]);
  const moved = instrumentPage();
  const playing = playMusic(moved);
  playing.setPlanStepStatus(3);
  playing.setPlanStepStatus(3);
  moved.calls.length = 0;
  playing.setPlanStepStatus(4);
  assert.deepEqual(moved.calls, [["generate"]]);
});

test("the search of an event answers the Floor Piano's and the Drum's events with goal 22", () => {
  // The instruments carry adjective 34 of 100. Goal 22 answers event 17 at priority 98 with weight 517 and event 13 at
  // priority 25 with weight 117, goal 23 refuses them before AmIOKToDoStuff, and goals 4, 20, 21, 22 and 27 ask it.
  const shell = [0, 0, 1024, 768], inside = [200, 200, 300, 300], asked = [];
  const piano = {type: 37, kind: 6, noisy: 100}, drum = {type: 25, kind: 6, noisy: 100};
  const ok = answer => () => {
    asked.push("ok");
    return answer;
  };
  const search = (event, sprite, {crying = false, answer = true, ...baby} = {}) => {
    asked.length = 0;
    return searchEventGoals(event, sprite, inside, shell, crying, false, null, ok(answer), baby)
      .map(({name, weight, priority, sprite: {type}}) => [name, weight, priority, type]);
  };
  assert.deepEqual(search(17, piano), [["playMusic", 517, 98, 37]]);
  assert.deepEqual(asked, Array(5).fill("ok"));
  assert.deepEqual(search(13, drum), [["playMusic", 117, 25, 25]]);
  assert.deepEqual(asked, Array(5).fill("ok"));
  // An active goal 22 and a crying baby at fullness 50 are refused before AmIOKToDoStuff. Energy is checked after it.
  for (const [baby, asks] of [[{playing: true}, 4], [{crying: true}, 4], [{answer: false}, 5], [{energy: 14}, 5]]) {
    assert.deepEqual(search(17, piano, baby), [], JSON.stringify(baby));
    assert.deepEqual(asked, Array(asks).fill("ok"));
  }
  assert.deepEqual(search(17, piano, {energy: 15}), [["playMusic", 517, 98, 37]]);
});

test("goal 22 tests eligibility before choosing an instrument and scores the chosen toy", () => {
  const piano = {type: 37, kind: 6, noisy: 100, toy: {dataset: {toyClass: "10044"}}};
  const drum = {type: 25, kind: 6, noisy: 100, toy: {dataset: {toyClass: "10025"}}};
  const spriteAssociations = new Map([[10044, -50], [10025, 50]]);
  const choices = [];
  const chooseInstrument = sprite => { choices.push(sprite); return drum; };
  const search = (event, options) => searchEventGoals(event, piano, [200, 200, 300, 300], [0, 0, 1024, 768],
    false, false, null, () => true, {spriteAssociations, chooseInstrument, ...options});
  assert.deepEqual(search(17, {playing: true}), []);
  assert.deepEqual(search(17, {energy: 14}), []);
  assert.deepEqual(choices, []);
  assert.deepEqual(search(17), [{name: "playMusic", weight: 533, priority: 98, sprite: drum}]);
  assert.deepEqual(search(13), [{name: "playMusic", weight: 133, priority: 25, sprite: drum}]);
  assert.deepEqual(choices, [piano, piano]);
});

test("the search of event 20 about the Medicine Dropper in the hand answers goal 34 at 534 after goal 23", () => {
  // The glance sends event 20 about the sprite in the hand. Goal 23 answers it with half its weight, 26, and goal 34
  // a sprite that can suckle, the Medicine Dropper, at 534 for a baby that does not cry as far inside the room as for
  // Babble. Another event about the dropper gives goal 23's full weight and no suckle.
  const shell = [0, 0, 1024, 768], inside = [200, 200, 300, 300];
  const dropper = {dataset: {suckle: "", medicine: "100"}}, ball = {dataset: {}};
  const found = goals => goals.map(({name, weight, sprite}) => [name, weight, sprite]);
  assert.deepEqual(found(searchEventGoals(20, dropper, inside, shell)),
                   [["playWithSprite", 26, dropper], ["suckleSprite", 534, dropper]]);
  assert.deepEqual(found(searchEventGoals(20, ball, inside, shell)), [["playWithSprite", 26, ball]]);
  assert.deepEqual(found(searchEventGoals(17, dropper, inside, shell)), [["playWithSprite", 52, dropper]]);
  // Near the shell's edge only goal 23 answers. A crying baby at fullness 50 takes neither.
  assert.deepEqual(found(searchEventGoals(20, dropper, [50, 200, 150, 300], shell)), [["playWithSprite", 26, dropper]]);
  assert.deepEqual(found(searchEventGoals(20, dropper, inside, shell, true, false, () => false)), []);
});

test("a hungry crying baby can take comfort from an instrument, the Record Player or the Medicine Dropper", () => {
  const shell = [0, 0, 1024, 768], inside = [200, 200, 300, 300];
  function choices(event, sprite, fullness, draws, playing = false) {
    const percent = () => { assert.ok(draws.length); return draws.shift(); };
    const goals = searchEventGoals(event, sprite, inside, shell, true, false, null, () => true,
                                   {fullness, percent, playing});
    assert.deepEqual(draws, []);
    return goals.map(goal => goal.name);
  }
  // Each check draws once at zero percent. Below fullness 30 the second draw passes below 10.
  // Only the instrument's goal 22 or the player's goal 23 passes here, after goals 7 and 21 and before 34.
  const play = [0, 10, 0, 10, 0, 9, 0, 10];
  for (const [type, event] of [[37, 17], [25, 13]]) {
    const instrument = {type, kind: 6, noisy: 100};
    assert.deepEqual(choices(event, instrument, 29, [...play]), ["playMusic"]);
    assert.deepEqual(choices(event, instrument, 30, [0, 0, 0, 0]), []);
    // An active goal 22 rules itself out before its own comfort check.
    assert.deepEqual(choices(event, instrument, 29, [0, 9, 0, 9, 0, 9], true), []);
  }
  const player = {type: 47};
  assert.deepEqual(choices(17, player, 29, [...play]), ["playWithSprite", "reactToMusic"]);
  assert.deepEqual(choices(13, player, 30, [0, 0, 0, 0]), ["reactToMusic"]);
  // Even below ten a dropper is not food. The play and suckle goals still draw independently.
  const dropper = {dataset: {suckle: "", medicine: "100"}};
  assert.deepEqual(choices(20, dropper, 9, [...play]), ["playWithSprite"]);
  assert.deepEqual(choices(20, dropper, 9, [0, 10, 0, 10, 0, 10, 0, 9]), ["suckleSprite"]);
  assert.deepEqual(choices(20, dropper, 9, [0, 10, 0, 10, 0, 10, 0, 10]), []);
});

test("a favorite toy comforts a crying baby even when all four comfort draws miss", () => {
  const shell = [0, 0, 1024, 768], inside = [200, 200, 300, 300];
  function choices(sprite, concept) {
    let draws = 0;
    const found = searchEventGoals(13, sprite, inside, shell, true, false, null, () => true,
      {favoriteToys: [concept], percent: () => { draws++; return 99; }});
    assert.equal(draws, 4);
    return found.map(goal => goal.name);
  }
  for (const [type, toyKind, concept] of [[23, "dogz-plush", 106], [13, "catz-plush", 107],
                                         [37, "floor-piano", 97], [25, "drum", 98]]) {
    const instrument = type === 37 || type === 25;
    const sprite = {type, kind: 6, noisy: instrument ? 100 : 0, toy: {dataset: {toyKind}}};
    assert.deepEqual(choices(sprite, concept), [instrument ? "playMusic" : "playWithSprite"]);
    assert.deepEqual(choices(sprite, 88), []);
  }
  assert.deepEqual(choices({type: 47}, 104), ["playWithSprite", "reactToMusic"]);
});

test("the Milk Bottle can comfort a crying baby through hunger or a cry for milk", () => {
  const bottle = {dataset: {suckle: "", nippleBall: "0,-24"}};
  function search(fullness, cryConcept, draws, ok = () => true, favoriteFood = -1, favoriteFoods = []) {
    const percent = () => { assert.ok(draws.length); return draws.shift(); };
    const result = searchEventGoals(20, bottle, [200, 200, 300, 300], [0, 0, 1024, 768], true, false, null, ok,
                                    {fullness, cryConcept, favoriteFood, favoriteFoods, percent});
    assert.deepEqual(draws, []);
    return result.map(goal => goal.name);
  }
  const both = ["playWithSprite", "suckleSprite"];
  // Below ten the edible bottle passes after its draw at zero percent, even when goal 21 fails its first test.
  assert.deepEqual(search(9, -1, [99, 99, 99], () => false), both);
  // At ten, goal 23 misses and goal 34 passes its own ten percent chance.
  assert.deepEqual(search(10, -1, [0, 10, 0, 10, 0, 10, 0, 9]), ["suckleSprite"]);
  // A cry for the bottle passes even when every comfort draw misses.
  assert.deepEqual(search(29, 108, Array(8).fill(99)), both);
  assert.deepEqual(search(30, 108, Array(4).fill(99)), both);
  assert.deepEqual(search(30, 33, Array(4).fill(0)), []);
  // Favorite milk passes even after the baby has eaten. Other favorites do not.
  assert.deepEqual(search(30, 33, Array(4).fill(99), undefined, 108), both);
  assert.deepEqual(search(30, 33, Array(4).fill(99), undefined, 112), []);
  assert.deepEqual(search(30, 33, Array(4).fill(99), undefined, 112, [108]), both);
});

test("the hunger check for comfort accepts jars and bowls, while an empty Spoon keeps only its food word", () => {
  const search = (dataset, fullness, favoriteFood = -1) =>
    searchEventGoals(19, {dataset}, [200, 200, 300, 300], [0, 0, 1024, 768], true, false, null, () => true,
                     {fullness, favoriteFood, noticed: true, percent: () => 99}).map(goal => goal.name);
  for (const foodKind of ["peas-food-jar", "oatmeal-food-bowl"]) {
    assert.deepEqual(search({foodKind}, 9), ["playWithSprite"]);
    assert.deepEqual(search({foodKind}, 10), []);
    assert.deepEqual(search({mouthBall: "0,-12", food: foodKind}, 9), ["eat", "playWithSprite"]);
  }
  const empty = {mouthBall: "0,-12", food: "", foodConcept: "peas-food-jar"};
  assert.deepEqual(search(empty, 9), []);
  assert.deepEqual(search(empty, 50, 111), []);
  assert.deepEqual(search(empty, 50, 112), ["playWithSprite"]);
});

test("the search of an event answers a plush, the Back Yard's DistantDog and a bubble filter by filter", () => {
  // A plush, toy type 23 or 13 and adjective 0 of 6, is asked of by goals 4, 20, 21, 23 and 27 and answered by goal
  // 23 at priority 25 with weight 52 for its toy. The DistantDog, adjective 0 of 5, a fixture's, is refused by goals 4,
  // 20, 21 and 27 before AmIOKToDoStuff and by goal 23 after it. A bubble, toy type 10 with Flies of 10, which the hand
  // cannot take, is chased by goal 4 at priority 98 with weight 500, and goal 23 refuses it after AmIOKToDoStuff.
  // Event 19 ends with goal 35's percent draw for a baby that does not cry.
  const shell = [0, 0, 1024, 768], inside = [200, 200, 300, 300], asked = [];
  const toy = {id: "playroom-dogz-plush"}, dog = {kind: 5};
  const bubble = {type: 10, flies: 10, mouselike: 20, grabable: false};
  const cry = () => {
    asked.push("cry");
    return true;
  };
  const ok = answer => () => {
    asked.push("ok");
    return answer;
  };
  const percent = () => {
    asked.push("percent");
    return 0;
  };
  const search = (event, sprite, {crying = false, poop = false, answer = true, ...baby} = {}) => {
    asked.length = 0;
    return searchEventGoals(event, sprite, inside, shell, crying, poop, cry, ok(answer), {percent, ...baby})
      .map(({name, weight, priority, sprite: of}) => [name, weight, priority, of]);
  };
  for (const type of [23, 13]) {
    assert.deepEqual(search(13, {type, kind: 6, toy}), [["playWithSprite", 52, 25, toy]]);
    assert.deepEqual(asked, Array(5).fill("ok"));
  }
  // For the DistantDog, goals 7, 23 and 34 draw comfort at zero percent. Goal 21 rules out a fixture first.
  const dogCases = [[{}, [], ["ok"]], [{poop: true}, [["poop", 500, undefined, undefined]], ["ok"]],
                    [{crying: true}, [["cry", 500, undefined, undefined]], ["cry", "percent", "percent", "percent"]]];
  for (const [baby, goals, asks] of dogCases) {
    assert.deepEqual(search(13, dog, baby), goals, JSON.stringify(baby));
    assert.deepEqual(asked, asks);
  }
  const chase = ["chaseSprite", 500, 98, bubble];
  assert.deepEqual(search(5, bubble), [chase]);
  assert.deepEqual(asked, Array(5).fill("ok"));
  assert.deepEqual(search(19, bubble), [chase]);
  assert.deepEqual(asked, [...Array(5).fill("ok"), "percent"]);
  // Failed tests and an energy below 25 lose the chase after AmIOKToDoStuff.
  for (const baby of [{answer: false}, {energy: 24}]) {
    assert.deepEqual(search(19, bubble, baby), [], JSON.stringify(baby));
    assert.deepEqual(asked, [...Array(5).fill("ok"), "percent"]);
  }
  assert.deepEqual(search(5, bubble, {energy: 25}), [chase]);
  // The bubble passes every comfort check. Goal 23 still refuses it after AmIOKToDoStuff, and goal 35 draws nothing.
  assert.deepEqual(search(19, bubble, {crying: true}), [chase, ["cry", 500, undefined, undefined]]);
  assert.deepEqual(asked, ["ok", "cry", "percent", "ok", "ok", "percent", "percent", "ok", "ok", "percent"]);
});

test("an energetic baby answers a book's page turn or drop with reading alone", () => {
  const book = {kind: 6, type: 39, concept: 103, toy: {}};
  for (const event of [13, 17]) {
    const calls = [];
    const ok = () => { calls.push("ok"); return true; };
    const search = (energy, number = event) =>
      searchEventGoals(number, book, [200, 200, 300, 300], [0, 0, 1024, 768], false, false, null, ok, {energy});
    assert.deepEqual(search(25), [{name: "pictureBook", weight: 500, priority: 98, sprite: book.toy}]);
    // Chase, picture book, blocks and reaction to music. Goal 23 rules out a book before this test.
    assert.equal(calls.length, 4);
    assert.deepEqual(search(24), []);
    assert.deepEqual(search(25, 19), []);
  }
});

test("the baby goes to a picture book, reads until it moves away and watches once when it does", () => {
  for (const change of ["held", "distant", "gone", "done"]) {
    const view = page({words: [16, 8]}), book = {dataset: {pictureBook: "1"}}, goals = createGoalManager(view);
    const record = name => (...args) => { view.calls.push([name, ...args]); };
    Object.assign(view, {
      toyThere: () => true, gotConcept: record("got"), readBook: record("read"), watch: record("watch"),
      requestSound: record("sound"), feel: record("feel"), inHand: () => false, facingBook: () => true,
    });
    view.locomoteToSprite = (...args) => { view.calls.push(["walk", ...args]); return true; };
    goals.addGoal({id: 20, priority: 98, sprite: book});
    goals.update();
    assert.deepEqual(view.calls, [["started", "pictureBook"], ["got", 103],
                                  ["walk", book, {reach: 200, tolerance: 128, area: 1, sit: false, waitBelow: false}]]);
    assert.deepEqual([goals.active().ends, goals.active().plan.id, goals.active().plan.step], [false, 24, 1]);
    assert.deepEqual(goals.free, {look: 0, talk: false});
    view.calls.length = 0;
    // A 4 percent draw on the way to the book. The sound is drawn only once.
    goals.update();
    goals.update();
    assert.deepEqual(view.calls, [["sound", 111], ["feel", 0, 100, {seconds: 3, about: book}]]);
    goals.setPlanStepStatus(3);
    goals.addGoal({id: 20, priority: 98, sprite: book});
    goals.update();
    assert.deepEqual(goalsOf(goals), [[20, 98, 1]]);
    assert.equal(goals.active().plan.step, 5);
    assert.deepEqual(view.calls.at(-1), ["read", book]);
    view.inHand = () => change === "held";
    view.facingBook = () => change !== "distant";
    view.toyThere = () => change !== "gone";
    if (change !== "gone") view.words.push(380);
    if (change === "done") goals.setPlanStepStatus(3);
    else goals.update();
    if (change === "held" || change === "distant") {
      assert.deepEqual(view.calls.at(-1), ["watch", book]);
      assert.equal(goals.active().plan.step, 37);
      goals.setPlanStepStatus(3);
    }
    assert.deepEqual(goalsOf(goals), []);
    assert.deepEqual(view.words, []);
  }
});

test("the Red Toy Car can draw a chase or ordinary toy play on a turn or a beep", () => {
  const toy = {dataset: {toyKind: "toy-car"}}, sprite = {type: 1, kind: 6, mouselike: 60, concept: 105, toy};
  const chase = {name: "chaseSprite", weight: 500, priority: 98, sprite};
  const play = {name: "playWithSprite", weight: 52, priority: 25, sprite: toy};
  const search = (event, energy, crying = false, cryConcept = -1) =>
    searchEventGoals(event, sprite, [200, 200, 300, 300], [0, 0, 1024, 768], crying, false, null, () => true,
                     {energy, cryConcept});
  for (const event of [19, 9]) {
    assert.deepEqual(search(event, 25), [chase, play]);
    assert.deepEqual(search(event, 24), [play]);
    assert.deepEqual(search(event, 25, true), [chase]);
    assert.deepEqual(search(event, 25, true, 105), [chase, play]);
  }
  sprite.mouselike = 50;
  assert.deepEqual(search(19, 25), [play]);
});

test("talking about a toy needs speech stage one and a word, after event 19's draw", () => {
  const shell = [0, 0, 1024, 768], inside = [200, 200, 300, 300];
  const toy = {kind: 6, type: 1, concept: 105};
  function search(event, {speechStage = 1, draw = 90, crying = false, rect = inside, sprite = toy, ...options} = {}) {
    const draws = [];
    const goals = searchEventGoals(event, sprite, rect, shell, crying, false, null, () => true,
      {speechStage, hasWord: concept => concept === 105, percent: () => { draws.push(draw); return draw; }, ...options});
    if (!crying) assert.deepEqual(draws, event === 19 ? [draw] : []);
    return goals.filter(goal => goal.name === "talkAboutSprite");
  }
  for (const event of [19, 20]) {
    assert.deepEqual(search(event, {speechStage: 0}), []);
    assert.deepEqual(search(event, {hasWord: () => false}), []);
    assert.deepEqual(search(event, {talking: true}), []);
    assert.deepEqual(search(event, {recordPlaying: true}), []);
    assert.deepEqual(search(event, {crying: true}), []);
    assert.deepEqual(search(event, {rect: [99, 200, 300, 300]}), []);
    assert.deepEqual(search(event, {sprite: {...toy, kind: 4}}), []);
    assert.deepEqual(search(event, {eating: true, sprite: {...toy, dataset: {edible: "100"}}}), []);
  }
  assert.deepEqual(search(19, {draw: 89}), []);
  assert.deepEqual(search(21), []);
  const talk = {name: "talkAboutSprite", priority: 75, weight: 67, sprite: toy, concept: 105};
  assert.deepEqual(search(19), [talk]);
  assert.deepEqual(search(20, {speechStage: 7, eating: true}), [{...talk, priority: 98}]);
  const sprite = {...toy, toy: {dataset: {toyClass: "10000"}}}, spriteAssociations = new Map([[10000, 50]]);
  assert.deepEqual(search(19, {sprite, spriteAssociations}), [{...talk, sprite, weight: 83}]);
  assert.deepEqual(search(20, {sprite, spriteAssociations}), [{...talk, sprite, weight: 83, priority: 98}]);
});

test("talking about a toy repeats a remembered word at least 28 updates apart while watching", () => {
  const view = page();
  const toy = {concept: 105}, word = {syllables: [0, 1], tone: 2};
  Object.assign(view, {
    corePose: () => 3,
    topicWord: concept => { view.calls.push(["word", concept]); return word; },
    lookAtSprite: sprite => view.calls.push(["look", sprite]),
    reply: token => view.calls.push(["say", token]),
  });
  const goals = createGoalManager(view);
  goals.addGoal({id: 35, priority: 98, sprite: toy, concept: toy.concept});
  goals.update();
  const watch = [["playScript", 3], ["look", toy]];
  assert.deepEqual(view.calls.splice(0), [["started", "talkAboutSprite"], ["word", 105], ...watch]);
  assert.equal(goals.active().plan.id, 39);
  assert.deepEqual(goals.free, {look: 0, talk: false});
  // Word 12 misses the 3 percent draw. On the next update 8 passes it and 0 looks at the toy again.
  function update(...words) {
    view.tick();
    view.words.push(...words);
    goals.update();
    assert.deepEqual(view.words, []);
  }
  update(12, 4);
  update(8, 0);
  assert.deepEqual(view.calls.splice(0), [["say", word], ["look", toy]]);
  for (let i = 1; i < 28; i++) update(4);
  update(0, 4);
  assert.deepEqual(view.calls.splice(0), [["say", word]]);
  view.tick(11);
  update(16); // At 3 seconds a 5 percent look at the player replaces the glance at the toy.
  assert.deepEqual(view.calls.splice(0), [["lookAtUserEarCock"]]);
  goals.setPlanStepStatus(3);
  assert.deepEqual(view.calls.splice(0), watch);
  // At 5 seconds the first 75 percent of the draws still repeat the action, with the original word.
  view.tick(28);
  view.words.push(296);
  goals.setPlanStepStatus(3);
  view.words.push(300, 396); // End the talk and reward its target before the next goal.
  goals.setPlanStepStatus(3);
  assert.deepEqual(view.calls, [...watch, ["generate"]]);
  assert.deepEqual(view.words, []);
  assert.deepEqual(goalsOf(goals), []);
});

test("event 19 draws a chase for the bunny by toy type, with no ordinary play share", () => {
  const sprite = {type: 12, kind: 6, grabable: false, concept: 102, comforting: 100};
  const chase = {name: "chaseSprite", weight: 500, priority: 98, sprite};
  const search = (energy, crying = false) => {
    const asked = [];
    const ok = () => { asked.push("ok"); return true; };
    const percent = () => { asked.push("percent"); return 99; };
    const goals = searchEventGoals(19, sprite, [200, 200, 300, 300], [0, 0, 1024, 768], crying, false, null, ok,
                                   {energy, percent});
    // Comforting 100 lets goal 23 reach AmIOKToDoStuff before the strong container test refuses the bunny.
    assert.deepEqual(asked, crying ? ["ok", "percent", "ok", "ok", "percent", "percent", "ok", "ok", "percent"]
                                  : ["ok", "ok", "ok", "ok", "ok", "percent"]);
    return goals;
  };
  assert.deepEqual(search(25), [chase]);
  assert.deepEqual(search(25, true), [chase]);
  assert.deepEqual(search(24), []);
});

test("event 19 can draw the chase and the play for a butterfly, even for a crying baby", () => {
  const shell = [0, 0, 1024, 768], inside = [200, 200, 300, 300];
  const sprite = {type: 5, kind: 6, flies: 10, grabable: false, nonGrabbableFlyingSprite: true};
  const chase = {name: "chaseSprite", weight: 500, priority: 98, sprite};
  const play = {name: "playWithSprite", weight: 52, priority: 25, sprite};
  function choices(crying, energy) {
    let draws = 0;
    const goals = searchEventGoals(19, sprite, inside, shell, crying, false, null, () => true,
                                   {energy, percent: () => { draws++; return 99; }});
    // Four comfort checks for a crying baby, only goal 35's draw for a quiet one.
    assert.equal(draws, crying ? 4 : 1);
    return goals;
  }
  assert.deepEqual(choices(false, 25), [chase, play]);
  assert.deepEqual(choices(true, 25), [chase, play]);
  assert.deepEqual(choices(false, 24), [play]);
});

test("a crying baby can play with a plush that comforts it on goal 23's own draw", () => {
  const shell = [0, 0, 1024, 768], inside = [200, 200, 300, 300], toy = {};
  const play = [{name: "playWithSprite", weight: 52, priority: 25, sprite: toy}];
  function search(type, fullness, draws, ok = () => true) {
    const sprite = {kind: 6, type, toy};
    const result = searchEventGoals(13, sprite, inside, shell, true, false, null, ok,
                                    {fullness, percent: () => { assert.ok(draws.length); return draws.shift(); }});
    assert.deepEqual(draws, []);
    return result;
  }
  for (const type of [23, 13]) {
    // In registry order, goals 7, 21, 23 and 34 draw independently. Only goal 23 can act on a plush.
    assert.deepEqual(search(type, 30, [50, 50, 49, 50]), play);
    assert.deepEqual(search(type, 30, [49, 49, 50, 49]), []);
    // Below 30 each gets a second chance, including a goal that passed the first one.
    assert.deepEqual(search(type, 29, [0, 0, 0, 0, 50, 9, 0, 0]), play);
    assert.deepEqual(search(type, 29, [0, 0, 0, 0, 50, 10, 0, 0]), []);
    // Failed tests stop goal 21 before its comfort draw and goal 23 after it.
    assert.deepEqual(search(type, 30, [0, 0, 0], () => false), []);
  }
  // Events wrap the actual toy. Its Comforting value can differ from its type's default of 50.
  for (const [comfort, draw, expected] of [[0, 0, []], [65, 64, play], [65, 65, []], [100, 99, play]]) {
    const values = Array(39).fill(-1);
    values[29] = comfort;
    toy.dataset = {toyKind: "dogz-plush", toyAdjectives: values.join()};
    assert.deepEqual(search(23, 30, [0, 0, draw, 0]), expected);
  }
});

// The page of the suckle (babyz/illness.md#the-medicine-on-the-pages): the Medicine Dropper in the hand as the goal's
// sprite, whose medicine adjective is 100, the baby's brain values 3 and 4, whether the hand still holds the dropper,
// whether the baby reaches it, the distance of its tip from the suckle ball, the script state, and a walk to the
// dropper that the page can or cannot start.
function sucklePage({sick = 40, medicine = 0, walks = true, words = []} = {}) {
  const view = page({words});
  const record = name => (...args) => { view.calls.push([name, ...args]); };
  const dropper = {dataset: {suckle: "", medicine: "100"}};
  return Object.assign(view, {
    dropper, held: true, near: true, mouth: 30, state: 0,
    brain: number => ({3: sick, 4: medicine})[number],
    letGo: record("letGo"), watch: record("watch"), requestSound: record("requestSound"),
    inHand: sprite => sprite === dropper && view.held,
    reached: () => view.near,
    mouthDistance: () => view.mouth,
    scriptState: () => view.state,
    locomoteToSprite(sprite, move) {
      view.calls.push(["locomoteToSprite", sprite, move]);
      return walks;
    },
    suckleSprite(sprite) {
      view.calls.push(["suckleSprite", sprite]);
      return true;
    },
  });
}
// Goal 34 about the page's dropper, added at priority 99 as its filter answers, and its first update.
function suckle(view) {
  const goals = createGoalManager(view);
  goals.addGoal({id: 34, priority: 99, sprite: view.dropper});
  goals.update();
  return goals;
}
// Step 0's walk: a reach of 100, an angle tolerance of 64, screen area 1 and the turns from -64 to 64.
const SUCKLE_WALK = {reach: 100, tolerance: 64, area: 1, sit: false, low: -64, high: 64};

test("a finicky baby checks the same toy independently for blocks, play, sleep and speech", () => {
  const inside = [100, 100, 300, 300], shell = [0, 0, 1024, 768];
  function search(event, sprite, draws, options = {}) {
    const answers = searchEventGoals(event, sprite, inside, shell, false, false, null, () => true,
      {energy: 15, speechStage: 1, hasWord: () => true, traitFive: () => 51,
       percent: () => { assert.ok(draws.length); return draws.shift(); }, ...options});
    assert.deepEqual(draws, []);
    return answers.map(goal => goal.name);
  }
  const pillow = {dataset: {toyKind: "white-pillow"}}, block = {dataset: {toyKind: "block"}};
  const look = {afterLook: true};
  assert.deepEqual(search(21, pillow, [49, 50], look), ["sleep"]);
  assert.deepEqual(search(21, pillow, [50, 49], look), ["playWithSprite"]);
  assert.deepEqual(search(21, pillow, [], {...look, traitFive: () => 50}), ["playWithSprite", "sleep"]);
  assert.deepEqual(search(21, block, [50, 49, 50], look), ["playBlocks"]);
  assert.deepEqual(search(21, block, [49, 50, 49], look), ["playWithSprite"]);
  assert.deepEqual(search(21, block, [50], {...look, building: true, playingWithBlock: true}), []);

  // Sleep draws before it tests softness, energy or another sprite. Speech first rolls for event 19.
  const car = {type: 1, concept: 105};
  assert.deepEqual(search(19, car, [49, 50, 90, 50], {energy: 80}), ["talkAboutSprite"]);
  assert.deepEqual(search(19, car, [50, 49, 89]), ["playWithSprite"]);
  assert.deepEqual(search(20, car, [50, 49, 49], {hasWord: () => assert.fail("speech refused the toy")}), ["playWithSprite"]);
  assert.deepEqual(search(20, car, [49, 49], {talking: true}), []);
  // No toy check for a bubble or a Blue Brush. A butterfly passes GetIsToyz and draws for all three.
  const brush = {dataset: {toyKind: "blue-brush"}};
  for (const sprite of [brush, {toy: brush}, {type: 9}]) {
    assert.deepEqual(search(20, sprite, [], {speechStage: 0}), ["playWithSprite"]);
  }
  assert.deepEqual(search(19, {type: 10, grabable: false, flies: 10}, [90]), []);
  const fly = {type: 5, grabable: false, nonGrabbableFlyingSprite: true, flies: 10, concept: 101};
  assert.deepEqual(search(19, fly, [49, 50, 90, 50]), ["talkAboutSprite"]);
});

test("a finicky baby can pass up food, milk or medicine in the player's hand", () => {
  const inside = [100, 100, 300, 300], shell = [0, 0, 1024, 768];
  function offer(dataset, fullness, draws, {trait = 51, event = 20, grabable = true, ...options} = {}) {
    const answers = searchEventGoals(event, {dataset, grabable}, inside, shell, false, false, null, () => true,
      {fullness, traitFive: () => trait, percent: () => { assert.ok(draws.length); return draws.shift(); }, ...options});
    assert.deepEqual(draws, []);
    return answers.map(goal => goal.name);
  }
  const cracker = {toyKind: "cracker", edible: "100"};
  for (const dataset of [cracker, {mouthBall: "0,-4", food: "carrot-food-jar"},
                         {suckle: "", nippleBall: "0,-24"}, {suckle: "", medicine: "100"}]) {
    const accepts = "suckle" in dataset ? ["playWithSprite", "suckleSprite"] : ["eat", "playWithSprite"];
    assert.deepEqual(offer(dataset, 91, [], {grabable: false}), []);
    assert.deepEqual(offer(dataset, 91, [], {trait: 50}), accepts);
    // Play and Sleep each check the toy after Eat but before SuckleSprite checks the hand.
    const rolls = (...hand) => "suckle" in dataset ? [50, 49, ...hand] : [...hand, 50, 49];
    assert.deepEqual(offer(dataset, 90, rolls(10)), accepts);
    assert.deepEqual(offer(dataset, 90, rolls(9, 25)), accepts);
    assert.deepEqual(offer(dataset, 90, rolls(9, 24)), ["playWithSprite"]);
    assert.deepEqual(offer(dataset, 91, rolls(25)), accepts);
    assert.deepEqual(offer(dataset, 91, rolls(24)), ["playWithSprite"]);
  }
  // A glance at a loose snack still names the cursor. A baby's own look around names no interactor.
  // The last draw for event 19 belongs to TalkAboutSprite.
  assert.deepEqual(offer(cracker, 9, [9, 24, 50, 49, 0], {event: 19}), ["playWithSprite"]);
  assert.deepEqual(offer(cracker, 9, [10, 50, 49], {event: 21}), ["eat", "playWithSprite"]);
  assert.deepEqual(offer(cracker, 9, [50, 49], {event: 21, afterLook: true}), ["playWithSprite"]);
  assert.deepEqual(offer({mouthBall: "0,-4", food: ""}, 91, [50, 49]), ["playWithSprite"]);
});

test("the eat goal weighs both the offered food and the hand before multiplying for hunger", () => {
  const spoon = {dataset: {mouthBall: "0,-12", food: "banana-food-jar", toyClass: "10071"}};
  const treat = {dataset: {toyKind: "cookie", edible: "100", toyClass: "10012"}};
  const eat = (event, toy, fullness) =>
    searchEventGoals(event, toy, [200, 200, 300, 300], [0, 0, 1024, 768], false, false, null, () => true,
                     {fullness, spriteAssociations: new Map([[10071, 50], [10012, -1], [100, -1]])})
      .find(goal => goal.name === "eat");
  // Matches of 100 and 50 add 33 and 16. Two matches of 50 add 32 after separate divisions.
  assert.deepEqual(eat(20, spoon, 100), {name: "eat", weight: 2049, priority: 98, sprite: spoon});
  assert.deepEqual(eat(21, treat, 10), {name: "eat", weight: 82, priority: 75, sprite: treat});
  assert.deepEqual(eat(21, treat, 9), {name: "eat", weight: 820, priority: 99, sprite: treat});
});

test("an attitude towards kind 4 affects suckling without changing the play weight", () => {
  const dropper = {dataset: {suckle: "", toyAdjectives: "6", toyClass: "10035"}};
  const spriteTraits = [{mask: true, value: 1 << 4, weight: 100, mode: 1}];
  function weights(cursor) {
    const spriteAssociations = new Map([[100, cursor], [10035, -50]]);
    return searchEventGoals(20, dropper, [200, 200, 300, 300], [0, 0, 1024, 768], false, false, null,
                            () => true, {spriteTraits, spriteAssociations}).map(({name, weight}) => [name, weight]);
  }
  // The hand matches kind 4 exactly. A negative association can offset that preference.
  assert.deepEqual(weights(0), [["playWithSprite", 17], ["suckleSprite", 533]]);
  assert.deepEqual(weights(-100), [["playWithSprite", 17], ["suckleSprite", 500]]);
});

test("a loose treat competes with play at the hunger and energy boundaries", () => {
  const sprite = {dataset: {toyKind: "cookie", edible: "100"}};
  const goals = (event, options) => searchEventGoals(event, sprite, [0, 0, 50, 50], [0, 0, 1024, 768],
                                                     false, false, null, () => true, options)
    .map(({name, priority, weight}) => [name, priority, weight]);
  assert.deepEqual(goals(19, {fullness: 9, energy: 11}), [["eat", 99, 840], ["playWithSprite", 25, 26]]);
  assert.deepEqual(goals(21, {fullness: 9, energy: 10}), [["eat", 75, 84], ["playWithSprite", 98, 26]]);
  assert.deepEqual(goals(19, {fullness: 10, eating: true}), [["eat", 75, 84]]);
  assert.deepEqual(goals(19, {fullness: 100, activeTarget: sprite, eating: true}), [["eat", 99, 840]]);
  assert.deepEqual(goals(21, {fullness: 94, inHand: true, eating: true}), [["eat", 98, 840]]);
  sprite.grabable = false;
  assert.deepEqual(goals(21, {fullness: 9}), []);
});

test("a full baby can notice a filled Spoon in the hand, but an empty Spoon offers no food", () => {
  const sprite = {dataset: {mouthBall: "0,-4", food: "carrot-food-jar"}};
  const eat = event => searchEventGoals(event, sprite, [0, 0, 50, 50], [0, 0, 1024, 768],
                                       false, false, null, () => false, {energy: 0, fullness: 100})
    .filter(goal => goal.name === "eat");
  assert.deepEqual(eat(20), [{name: "eat", priority: 98, weight: 2034, sprite}]);
  assert.deepEqual(eat(17), []);
  sprite.dataset.food = "";
  assert.deepEqual(eat(20), []);
});

test("a food fight rewards its target on completion but not after the dish moves away", () => {
  for (const status of [3, 4]) {
    const view = page({words: [396, 12]}), dish = {};
    view.foodFight = food => food === dish;
    const goals = createGoalManager(view);
    goals.addGoal({id: 11, priority: 98, sprite: dish});
    goals.update();
    assert.equal(goals.active().plan.id, 13);
    goals.setPlanStepStatus(status);
    assert.equal(goals.active().id, -1);
    assert.deepEqual(view.words, status === 3 ? [12] : [396, 12]);
  }
});

test("a food offer below 500 goes straight to hand feeding and a more distant one waits for the walk", () => {
  for (const distance of [499, 500]) {
    const view = sucklePage();
    const sprite = {dataset: {toyKind: "cracker", edible: "100"}};
    const goals = createGoalManager(view);
    view.inHand = toy => toy === sprite;
    view.toyDistance = () => distance;
    view.feedOnFloor = toy => Boolean(view.calls.push(["feedOnFloor", toy]));
    goals.addGoal({id: 7, priority: 98, sprite});
    goals.update();
    if (distance === 500) {
      assert.deepEqual(view.calls, [["started", "eat"], ["letGo"], ["locomoteToSprite", sprite, SUCKLE_WALK]]);
      goals.setPlanStepStatus(3);
    }
    assert.deepEqual(view.calls.at(-1), ["feedOnFloor", sprite]);
    assert.equal(goals.active().plan.step, 5);
  }
});

test("a long refusal moves the baby away before the feeding goal ends", () => {
  for (const end of ["arrival", "timeout", "normal"]) {
    const view = sucklePage({words: [396]});
    const food = {dataset: {toyKind: "cracker", edible: "100"}};
    const goals = createGoalManager(view);
    Object.assign(view, {
      inHand: toy => toy === food, toyDistance: () => 20, feedOnFloor: () => true,
      feedingResult: () => end === "normal" ? 0 : 1,
      feel(...args) { view.calls.push(["feel", ...args]); },
      moveFromFood() { view.calls.push(["moveFromFood"]); return true; },
    });
    goals.addGoal({id: 7, priority: 98, sprite: food});
    goals.update();
    view.calls.length = 0;
    goals.setPlanStepStatus(3);
    if (end !== "normal") {
      assert.deepEqual(view.calls, [["feel", 2, 25, {seconds: 3}], ["moveFromFood"]]);
      assert.equal(goals.active().plan.step, 9);
      assert.equal(goals.active().plan.resume, 12);
      view.tick(83);
      goals.update();
      assert.equal(goals.active().id, 7);
      if (end === "timeout") {
        view.tick();
        goals.update();
      } else goals.setPlanStepStatus(3);
    }
    assert.equal(goals.active().id, -1);
    assert.equal(view.words.length, 0);
    assert.equal(view.calls.filter(([call]) => call === "moveFromFood").length, Number(end !== "normal"));
  }
});

test("a baby can aim the food taken from its mouth at another baby", () => {
  // Plan 14 draws for reinforcement before goal 7 draws the target of the throw.
  const view = sucklePage({words: [396, 0]});
  const spoon = {dataset: {food: "banana", mouthBall: "1"}}, portion = {dataset: {toyKind: "food-blob"}};
  const goals = createGoalManager(view), peer = {};
  Object.assign(view, {
    inHand: toy => toy === spoon, toyDistance: () => 20, feedOnFloor: () => true,
    feedingResult: () => 2, takeFoodOnFloor() {},
    heldSprite: () => goals.active().phase === 4 ? portion : null,
    findThrowTarget: () => peer, throwLeft: () => true, turn: () => 20,
    throwHeld(target) { view.calls.push(["throwHeld", target]); return true; },
  });
  goals.addGoal({id: 7, priority: 98, sprite: spoon});
  goals.update();
  goals.setPlanStepStatus(3);
  goals.setPlanStepStatus(3);
  assert.deepEqual(view.calls.at(-1), ["throwHeld", peer]);
  assert.equal(goals.active().phase, 4);
});

test("the baby throws food taken from its mouth before returning to an offered Spoon", () => {
  const view = sucklePage({words: [396, 396, 0, 176]});
  const spoon = {dataset: {food: "banana", mouthBall: "1"}}, portion = {dataset: {toyKind: "food-blob"}};
  const goals = createGoalManager(view);
  Object.assign(view, {
    inHand: toy => toy === spoon, toyDistance: () => 20, feedOnFloor: () => true,
    feedingResult: () => 2, takeFoodOnFloor() { view.calls.push(["takeFoodOnFloor"]); },
    heldSprite: () => goals.active().phase === 4 ? portion : null,
    throwHeld(target) { view.calls.push(["throwHeld", target]); return true; },
  });
  goals.addGoal({id: 7, priority: 98, sprite: spoon});
  goals.update();
  goals.setPlanStepStatus(3);
  assert.deepEqual(view.calls.at(-1), ["takeFoodOnFloor"]);
  goals.setPlanStepStatus(3);
  assert.deepEqual(view.calls.at(-1), ["throwHeld", null]);
  assert.equal(goals.active().phase, 4);
  goals.setPlanStepStatus(3);
  assert.equal(goals.active().phase, 3);
  assert.equal(goals.active().plan.step, 5);
  assert.equal(view.words.length, 0);
});

test("an ill baby walks to the dropper in the hand, watches it and suckles it once its tip is at the mouth", () => {
  const view = sucklePage();
  const goals = suckle(view);
  // Goal 34 leaves byte 0x15c clear. Plan 37's step 0 lets go of what the baby holds and walks to the dropper.
  assert.deepEqual(view.calls, [["started", "suckleSprite"], ["letGo"],
                                ["locomoteToSprite", view.dropper, SUCKLE_WALK]]);
  assert.deepEqual([goals.active().ends, goals.active().plan.id, goals.active().plan.step], [false, 37, 1]);
  // The walk's end starts step 4, which turns the automatic look off and watches the dropper with action 2.
  view.calls.length = 0;
  goals.setPlanStepStatus(3);
  assert.deepEqual(view.calls, [["watch", view.dropper, 2]]);
  assert.deepEqual([goals.free.look, goals.active().plan.step], [0, 5]);
  // A tip 19 from the suckle ball out of script state 24 starts nothing, and nor does one 20 from it in that state.
  view.calls.length = 0;
  for (const [mouth, state] of [[19, 0], [20, 24]]) {
    Object.assign(view, {mouth, state});
    goals.update();
  }
  assert.deepEqual(view.calls, []);
  // At 19 in state 24 step 8 sets the step a resumed plan starts from to step 0 and starts the suckle.
  Object.assign(view, {mouth: 19, state: 24});
  goals.update();
  assert.deepEqual(view.calls, [["suckleSprite", view.dropper]]);
  assert.deepEqual([goals.active().plan.step, goals.active().plan.resume], [9, 0]);
  // Status 3 goes on to step 12. A 95 percent roll of 95 reaches the empty learning routine.
  view.calls.length = 0;
  view.words.push(380);
  goals.setPlanStepStatus(3);
  assert.deepEqual(view.calls, [["generate"]]);
  assert.deepEqual(view.words, []);
  assert.equal(goals.active().id, -1);
});

test("a well baby or one with more than 50 of medicine turns the dropper down with a sound and action 347", () => {
  // The first Execute sends a sprite with medicine to step 36 for value 3 at 0 or value 4 above 50. Word 4, a 1, asks
  // for sound 112 of PickFrom4(6, 21, 1, 8), and when action 347 ends step 38 goes on to step 12, which succeeds.
  for (const options of [{sick: 0}, {medicine: 51}]) {
    const view = sucklePage({...options, words: [4]});
    const goals = suckle(view);
    assert.deepEqual(view.calls, [["started", "suckleSprite"], ["requestSound", 112], ["playScript", 347]]);
    assert.equal(goals.active().plan.step, 37);
    view.calls.length = 0;
    // The refusal also reaches step 12. This roll of 94 skips learning.
    view.words.push(376);
    goals.setPlanStepStatus(3);
    assert.deepEqual(view.calls, [["generate"]]);
    assert.deepEqual(view.words, []);
  }
  // Value 4 at 50 lets the ill baby walk to the dropper, and a sprite without medicine lets a well baby walk to it.
  for (const [options, medicine] of [[{medicine: 50}, "100"], [{sick: 0}, "0"]]) {
    const view = sucklePage(options);
    view.dropper.dataset.medicine = medicine;
    suckle(view);
    assert.deepEqual(view.calls.slice(1), [["letGo"], ["locomoteToSprite", view.dropper, SUCKLE_WALK]]);
  }
});

test("a returned dropper stops both an approach and a refusal without a reward", () => {
  for (const sick of [40, 0]) {
    const view = sucklePage({sick, words: [4, 196]});
    const goals = suckle(view);
    assert.equal(goals.active().plan.step, sick ? 1 : 37);
    view.held = false;
    goals.update();
    assert.equal(goals.active().id, 34, "a loose dropper is still visible");
    view.dropper.closest = selector => selector === '[display="none"]' ? {} : null;
    const words = [...view.words];
    goals.update();
    assert.equal(goals.active().id, -1);
    assert.deepEqual(view.words, words);
    assert.deepEqual(view.calls.at(-1), ["generate"]);
  }
});

test("the suckle plan walks again to a dropper out of reach after 5 seconds and fails once the hand lets it go", () => {
  // A walk that cannot start fails the plan, and the next goal is drawn.
  const blocked = sucklePage({walks: false});
  suckle(blocked);
  assert.deepEqual(blocked.calls.slice(2), [["locomoteToSprite", blocked.dropper, SUCKLE_WALK], ["generate"]]);
  // Out of reach the watch goes on until its step has run 5 seconds of 14 updates, and then step 0 walks again.
  const view = sucklePage();
  const goals = suckle(view);
  goals.setPlanStepStatus(3);
  view.near = false;
  view.calls.length = 0;
  view.tick(69);
  goals.update();
  assert.deepEqual(view.calls, []);
  view.tick();
  goals.update();
  assert.deepEqual(view.calls, [["letGo"], ["locomoteToSprite", view.dropper, SUCKLE_WALK]]);
  // A dropper that the hand no longer holds fails the plan, and the next goal is drawn.
  goals.setPlanStepStatus(3);
  view.held = false;
  view.calls.length = 0;
  goals.update();
  assert.deepEqual(view.calls, [["generate"]]);
  assert.equal(goals.active().id, -1);
});
