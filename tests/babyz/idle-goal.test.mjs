// Goals that go on past their first action (web/babyz/entry-playback.mjs): the metascripts of the idle goal as
// runMetascript runs them, and the idle goal and LookAroundAtToys on a document model of a page whose pose view holds
// the reach and the idle goal's groups (babyz/autonomous-play.md#metascripts).
import assert from "node:assert/strict";
import test from "node:test";
import {aimFudger, bindBabyPicking, chickenPoxSpots, composeJam, createBabyState, normalizeTurn, resolveRand, runMetascript, scriptChoices,
  searchGoals, setJustOccurred, urgencyOfOccurring} from "../../web/babyz/entry-playback.mjs";
import {speechMemory} from "../../web/babyz/speech.mjs";
import {BABY_NAMES} from "./kept-baby-fixture.mjs";
import {lookList, unmindful} from "./looks-fixture.mjs";

const draws = words => () => {
  assert.ok(words.length, "unexpected random draw");
  return words.shift();
};

// The idle goal's metascripts as tools/babyz/entry_animation.py metascripts reads them from the game's scripts.
const SCRIPTS = {
  48: [2, 1, 3].map(sit => [
    ["lookAtUser0"], ["cueCode1", 23], ["playAction2", sit, 1],
    ["startBlockChance1", 25], ["playAction2", 11, 1], ["playAction2", sit, 1], ["endBlock0"],
    ["startBlockChance1", 30], ["startBlockChance1", 50], ["cueCode1", 25], ["endBlock0"],
    ["playAction2", 12, 1], ["playAction2", sit, 1], ["cueCode1", 23], ["playAction2", sit, 1], ["endBlock0"]]),
  10: [[["cueCode1", 23], ["playAction2", 11, 1], ["playActionStore2", 9, 1],
        ["playActionRecall2", 9, ["rand2", 1, 2]]]],
  9: [[["startBlockLoop1", ["rand2", 1, 3]], ["playAction2", 11, 1], ["playAction2", 15, ["rand2", 1, 3]],
       ["startBlockChance1", 30], ["playAction2", 12, 1], ["playAction2", 3, 1], ["cueCode1", 23],
       ["playAction2", 3, 1], ["endBlock0"], ["endBlock0"]],
      ...[2, 1, 3].map(action => [
        ["startBlockLoop1", ["rand2", 1, 3]], ["playAction2", 11, 1], ["playAction2", action, 1], ["endBlock0"],
        ["startBlockChance1", 30], ["playAction2", 12, 1], ["playAction2", action, 1], ["cueCode1", 23],
        ["playAction2", action, 1], ["endBlock0"]])],
  11: [[["lookAtUser0"], ["setFudgerTarget2", 5, 0]],
       [["lookAtUser0"], ["setFudgerTarget2", 5, ["rand2", -25, 25]]],
       [["lookAtRandomPtEyes0"], ["setFudgerTarget2", 3, ["rand2", -35, 35]],
        ["setFudgerTarget2", 4, ["rand2", -25, 25]]]],
  12: [[["setFudgerTarget2", 16, 100], ["setFudgerTarget2", 15, 100]]],
};
// Action 66 and the first script of follow-up 73 as the preparer writes them where the pose view holds the baby's voice
// (babyz/autonomous-play.md#the-babys-voice), and the babble's action for each phoneme.
const VOICE_SCRIPTS = {
  66: [[["playLayeredVocalAction3", 23, 1, 0]], [["playLayeredVocalAction3", 24, 1, 0]]],
  73: [[["lookAtUser0"], ["playAction2", 2, ["rand2", 0, 2]], ["playVocalAction2", 66, 1], ["playAction2", 2, 1]]],
};
// Follow-up 73 with all three of its scripts, the groups of each script of the actions 46 and 390 that its second and
// third scripts play, and the transitions between states 3 and 13 (tools/babyz/entry_animation.py FOLLOW_UP_GROUPS).
const FOLLOW_UP_73 = [VOICE_SCRIPTS[73][0], ...[46, 390].map(action => [
  ["lookAtUser0"], ["playLayeredVocalAction3", 25, ["rand2", 0, 1], 0], ["playAction2", 2, ["rand2", 0, 2]],
  ["playVocalAction2", 66, 1], ["playAction2", action, 1], ["playAction2", 2, 1]])];
const FOLLOW_UP_GROUPS = {"follow-46-0-": [1, "13,13"], "follow-46-1-": [2, "13,13"], "follow-390-0-": [1, "3,3"],
                          "follow-390-1-": [2, "3,3"], "follow-3-13-": [1, "3,13"], "follow-13-3-": [1, "13,3"]};
const VARIANTS = {46: ["follow-46-0-", "follow-46-1-"], 390: ["follow-390-0-", "follow-390-1-"]};
const BABBLE = [27, 120, 28, 29, 126, 132, 30, 138, 33, 144, 150, 156, 31, 162, 168, 174, 180, 186, 192, 198, 204, 210];
// The poop's metascripts 360, 362 and 13 as the preparer reads them from the game's scripts, the groups of its actions,
// whose action 645 says the vocal action 109 before its second frame here, and the transition from state 24 to 3 for
// action 287 (tools/babyz/entry_animation.py POOP_GROUPS, babyz/autonomous-play.md#poop-on-the-pages).
const POOP_SCRIPTS = {
  // Action 695 before a move, including its optional repeats. The first three scripts of 644 share their frames.
  695: [[["lookAtUser0"], ["playAction2", 630, 1], ["playAction2", 644, 1], ["lookAtUser0"], ["playAction2", 2, 1],
         ["startBlockLoop1", ["rand2", 0, 2]], ["lookAtUser0"], ["playAction2", 104, 1], ["playAction2", 644, 1],
         ["lookAtUser0"], ["playAction2", 2, 1], ["endBlock0"]]],
  630: [[["playLayeredVocalAction3", 112, 1, 0]], [["playLayeredVocalAction3", 113, 1, 0]]],
  104: [[["playLayeredVocalAction3", 112, 1, 0]]],
  360: [[["startBlockChance1", 70], ["lookAtUser0"], ["endBlock0"], ["startBlockElse0"], ["lookForward0"], ["endBlock0"],
         ["playAction2", 13, 1], ["playAction2", 2, ["rand2", 1, 2]], ["playAction2", 12, 1], ["startBlockChance1", 50],
         ["startBlockChance1", 50], ["setFudgerTarget2", 4, ["rand2", -20, 20]], ["setFudgerTarget2", 5, ["rand2", -3, 3]],
         ["endBlock0"], ["startBlockElse0"], ["lookForward0"], ["endBlock0"], ["endBlock0"], ["startBlockChance1", 90],
         ["playLayeredAction3", 361, 1, 0], ["startBlockChance1", 30], ["playAction2", 287, 1], ["endBlock0"],
         ["playAction2", 2, ["rand2", 1, 2]], ["endBlock0"], ["startBlockElse0"], ["playAction2", 645, 1],
         ["playAction2", 13, 1], ["playAction2", 2, ["rand2", 1, 2]], ["endBlock0"], ["playAction2", 13, 1]]],
  362: [[["lookAtUser0"], ["playAction2", 2, 1], ["playLayeredVocalAction3", 21, 1, 0], ["playAction2", 2, 3],
         ["playVocalAction2", 66, 1], ["startBlockChance1", 50], ["playAction2", 46, 1], ["endBlock0"],
         ["startBlockElse0"], ["playAction2", 64, 1], ["endBlock0"], ["playAction2", 2, 1]]],
  13: [[["setFudgerTarget2", 16, 32], ["setFudgerTarget2", 15, 32], ["setFudgerTarget2", 18, 15],
        ["setFudgerTarget2", 17, 15]]],
};
const POOP_FRAMES = {645: "poop-sit-", 64: "poop-64-", 287: "reach-24-3-"};
const POOP_VARIANTS = {662: ["poop-sit-", "poop-sit-"], 642: ["poop-642-", "poop-642-"],
                       644: ["fuss-644-0-", "fuss-644-0-", "fuss-644-0-", "fuss-644-3-"]};
const POOP_GROUPS = {"poop-sit-": [2, "3,3"], "poop-642-": [2, "2,2"], "poop-64-": [1, "13,13"],
                     "fuss-644-0-": [22, "3,3"], "fuss-644-3-": [15, "3,3"]};
// The cry's metascripts 358, 347, 50 and 348 as the preparer reads them from the game's scripts, the groups of its
// actions, one frame each here, and the transition from state 71 back to 3 (tools/babyz/entry_animation.py CRY_GROUPS,
// babyz/autonomous-play.md#crying-on-the-pages).
const CRY_SCRIPTS = {
  358: [[["lookForward0"], ["playAction2", 2, ["rand2", 2, 5]]], [["lookAtUser0"], ["playAction2", 2, ["rand2", 2, 5]]],
        [["lookForward0"], ["playAction2", 2, ["rand2", 0, 1]], ["playAction2", 12, 1], ["playAction2", 691, 1],
         ["playAction2", 12, 1], ["playAction2", 692, ["rand2", 1, 2]], ["playAction2", 50, 1],
         ["playAction2", 2, ["rand2", 0, 1]]]],
  347: [[["playAction2", 280, 1]], [["playAction2", 12, 1], ["playAction2", 280, 1], ["playAction2", 348, 1]],
        [["playAction2", 12, 1], ["lookForward0"], ["playAction2", 285, ["rand2", 1, 2]], ["playAction2", 348, 1],
         ["lookAtUser0"], ["playAction2", 285, 1]]],
  50: [[["setFudgerTarget2", 16, 44], ["setFudgerTarget2", 15, 44], ["setFudgerTarget2", 18, 46],
        ["setFudgerTarget2", 17, 46]]],
  348: [[["setFudgerTarget2", 16, 33], ["setFudgerTarget2", 15, 33], ["setFudgerTarget2", 18, -28],
         ["setFudgerTarget2", 17, -28]]],
};
const CRY_FRAMES = {691: "cry-691-", 692: "cry-692-", 391: "cry-391-", 285: "cry-285-"};
const CRY_VARIANTS = {280: ["cry-280-0-", "cry-280-0-", "cry-280-2-", "cry-280-2-", "cry-280-4-"],
                      390: ["cry-390-0-", "cry-390-1-"]};
const CRY_GROUPS = {"cry-691-": [1, "3,71"], "cry-692-": [1, "71,71"], "cry-71-3-": [1, "71,3"], "cry-391-": [1, "3,3"],
                    "cry-280-0-": [1, "3,3"], "cry-280-2-": [1, "3,3"], "cry-280-4-": [1, "3,3"],
                    "cry-285-": [1, "3,3"], "cry-390-0-": [1, "3,3"], "cry-390-1-": [1, "3,3"]};
// The reaction to clothes (tools/babyz/entry_animation.py CLOTHES_GROUPS, babyz/clothing.md#the-reaction-on-the-pages):
// its transitions and the actions 525 and 417, one frame each here, and metascripts 479 and 480, shorter than the
// original's. The mirror's draw point is (450, 250).
const CLOTHES_SCRIPTS = {
  479: [[["lookAtLocationEyes2", 400, 10000], ["setFudgerTarget2", 3, ["rand2", -15, -10]], ["playAction2", 525, 1],
         ["lookAtUser0"], ["playAction2", 2, 1]]],
  480: [[["cueCode1", 4], ["playAction2", 1, 1], ["cueCode1", 4], ["playAction2", 417, ["rand2", 1, 2]],
         ["lookAtUser0"], ["playAction2", 1, 1]]],
};
const CLOTHES_GROUPS = {"clothes-3-52-": [1, "3,52"], "clothes-525-": [1, "52,52"], "clothes-52-3-": [1, "52,3"],
                        "clothes-2-39-": [1, "2,39"], "clothes-417-": [1, "39,39"], "clothes-39-2-": [1, "39,2"]};
const MIRROR = "400,150,500,350";
const program = ops => ({ops, pos: 0, loops: []});

test("a script's rand2 always draws, and a low above the high draws from the high", () => {
  // Word 8 draws 2: rand2(1, 3) gives 3, rand2(5, 5) draws and gives 5, and rand2(3, 1) gives 1 plus 2 modulo 1.
  assert.equal(resolveRand(1, 3, draws([8])), 3);
  assert.equal(resolveRand(5, 5, draws([8])), 5);
  assert.equal(resolveRand(4, 1, draws([8])), 1 + 2 % 2);
});

test("a picture book can request the transition to an action without playing the action", () => {
  const run = program([["playTransitionToAction1", 391], ["playTransitionToAction1", 64]]);
  assert.deepEqual(runMetascript(run, {}, {}, draws([])), [[391, null]]);
  assert.deepEqual(runMetascript(run, {}, {}, draws([])), [[64, null]]);
  assert.equal(runMetascript(run, {}, {}, draws([])), null);
});

test("metascript 10 plays action 11, stores the script action 9 plays and plays it again", () => {
  const stored = {};
  const run = program(SCRIPTS[10][0]);
  // Action 11 has three scripts: word 4 takes the second.
  assert.deepEqual(runMetascript(run, SCRIPTS, stored, draws([4])), [[11, 1]]);
  // Action 9 has four: word 8 takes the third, which the recall plays rand2(1, 2) times, twice for word 4, without
  // another draw for the script.
  assert.deepEqual(runMetascript(run, SCRIPTS, stored, draws([8])), [[9, 2]]);
  assert.deepEqual(stored, {9: 2});
  assert.deepEqual(runMetascript(run, SCRIPTS, stored, draws([4])), [[9, 2], [9, 2]]);
  assert.equal(runMetascript(run, SCRIPTS, stored, draws([])), null);
});

test("a loop runs its block as often as its count, and a chance block runs at its percent or is skipped", () => {
  const run = program(SCRIPTS[9][1]);
  // rand2(1, 3) is 2 for word 4: action 11, whose first script word 0 takes, and action 2, twice.
  const words = [4, 0];
  assert.deepEqual(runMetascript(run, SCRIPTS, {}, draws(words)), [[11, 0]]);
  assert.deepEqual(runMetascript(run, SCRIPTS, {}, draws(words)), [[2, 0]]);
  words.push(0);
  assert.deepEqual(runMetascript(run, SCRIPTS, {}, draws(words)), [[11, 0]]);
  assert.deepEqual(runMetascript(run, SCRIPTS, {}, draws(words)), [[2, 0]]);
  // Word 116, a 29, passes the 30 percent chance: action 12, then action 2, the cue and action 2 again.
  words.push(116);
  assert.deepEqual(runMetascript(run, SCRIPTS, {}, draws(words)), [[12, 0]]);
  assert.deepEqual(runMetascript(run, SCRIPTS, {}, draws(words)), [[2, 0]]);
  assert.deepEqual(runMetascript(run, SCRIPTS, {}, draws(words)), [[2, 0]]);
  assert.equal(runMetascript(run, SCRIPTS, {}, draws(words)), null);
  // Word 120, a 30, fails it, and the script ends without another draw.
  const skipped = program(SCRIPTS[9][1]);
  const once = [0, 0, 120];
  runMetascript(skipped, SCRIPTS, {}, draws(once));
  runMetascript(skipped, SCRIPTS, {}, draws(once));
  assert.equal(runMetascript(skipped, SCRIPTS, {}, draws(once)), null);
  assert.deepEqual(once, []);
});

test("a skipped block draws none of its arguments and skips the blocks inside it", () => {
  const run = program([["startBlockChance1", 0], ["playAction2", 2, ["rand2", 1, 3]], ["startBlockLoop1", 2],
                       ["playAction2", 1, 1], ["endBlock0"], ["endBlock0"], ["playAction2", 3, ["rand2", 1, 1]]]);
  // The chance's draw, then the count of action 3's play.
  assert.deepEqual(runMetascript(run, SCRIPTS, {}, draws([0, 0])), [[3, 0]]);
  // A count of 0 plays nothing.
  assert.equal(runMetascript(program([["playAction2", 2, 0]]), SCRIPTS, {}, draws([])), null);
});

test("a vocal action plays while the baby can talk, and a layered one goes to its layer without ending the script", () => {
  const pushed = [];
  const voice = talk => ({canTalk: () => talk, layered: (action, count) => pushed.push([action, count])});
  const scripts = {66: VOICE_SCRIPTS[66]};
  // playVocalAction2 plays its action as playAction2 does: action 66's second script for word 4.
  assert.deepEqual(runMetascript(program([["playVocalAction2", 66, 1]]), scripts, {}, draws([4]), voice(true)),
                   [[66, 1]]);
  // While the baby cannot, or on a page without the voice, it plays nothing and the script goes on.
  const after = () => program([["playVocalAction2", 66, 1], ["playAction2", 2, 1]]);
  assert.deepEqual(runMetascript(after(), scripts, {}, draws([]), voice(false)), [[2, 0]]);
  assert.deepEqual(runMetascript(after(), scripts, {}, draws([])), [[2, 0]]);
  // playLayeredVocalAction3 resolves its arguments, rand2(0, 1) giving 1 for word 4, pushes the action on the layer
  // when the baby can talk, and the script goes on.
  const layered = () => program([["playLayeredVocalAction3", 25, ["rand2", 0, 1], 0], ["playAction2", 2, 1]]);
  assert.deepEqual(runMetascript(layered(), scripts, {}, draws([4]), voice(true)), [[2, 0]]);
  assert.deepEqual(pushed, [[25, 1]]);
  assert.deepEqual(runMetascript(layered(), scripts, {}, draws([4]), voice(false)), [[2, 0]]);
  assert.deepEqual(pushed, [[25, 1]]);
});

test("an else block runs where the block before it at its depth did not, and action 361 goes on the layer unasked", () => {
  const pushed = [];
  const voice = {canTalk: () => false, layered: (action, count) => pushed.push([action, count])};
  const run = program(POOP_SCRIPTS[360][0]);
  // Word 0 passes the 70 percent look at the user, so the else block after it is skipped without a draw: action 13,
  // then action 2 rand2(1, 2) times, twice for word 4, and action 12.
  assert.deepEqual(runMetascript(run, POOP_SCRIPTS, {}, draws([0]), voice), [[13, 0]]);
  assert.deepEqual(runMetascript(run, POOP_SCRIPTS, {}, draws([4]), voice), [[2, 0], [2, 0]]);
  assert.deepEqual(runMetascript(run, POOP_SCRIPTS, {}, draws([]), voice), [[12, 0]]);
  // The outer 50 percent passes for word 0 and the inner one fails for word 200, a 50, without drawing the fudgers, so
  // the else block at the inner depth runs and looks forward. The 90 percent passes for word 0, and action 361 goes on
  // the layer although the baby may not talk. The 30 percent passes for word 0: transition 287.
  assert.deepEqual(runMetascript(run, POOP_SCRIPTS, {}, draws([0, 200, 0, 0]), voice), [[287, 0]]);
  assert.deepEqual(pushed, [[361, 1]]);
  // Action 2 once for word 0. The else block after the 90 percent block, which ran, is skipped, and action 13 ends the
  // script.
  assert.deepEqual(runMetascript(run, POOP_SCRIPTS, {}, draws([0]), voice), [[2, 0]]);
  assert.deepEqual(runMetascript(run, POOP_SCRIPTS, {}, draws([]), voice), [[13, 0]]);
  assert.equal(runMetascript(run, POOP_SCRIPTS, {}, draws([]), voice), null);
  // Word 280, a 70, fails the look at the user, and the else block runs. On a page without the voice nothing goes on
  // the layer: the 90 percent passes and the 30 percent fails (words 0 and 200).
  const other = program(POOP_SCRIPTS[360][0]);
  assert.deepEqual(runMetascript(other, POOP_SCRIPTS, {}, draws([280])), [[13, 0]]);
  runMetascript(other, POOP_SCRIPTS, {}, draws([0]));
  runMetascript(other, POOP_SCRIPTS, {}, draws([]));
  assert.deepEqual(runMetascript(other, POOP_SCRIPTS, {}, draws([200, 0, 200, 0])), [[2, 0]]);
  assert.deepEqual(pushed, [[361, 1]]);
});

test("the poop is drawn at 500 where it is due and the baby is inside the room and does not cry", () => {
  const shell = [0, 0, 1024, 768];
  assert.deepEqual(searchGoals([200, 200, 300, 300], shell, false, true).map(({name, weight}) => [name, weight]),
                   [["babble", 200], ["idle", 50], ["lookAroundAtToys", 200], ["poop", 500]]);
  assert.deepEqual(searchGoals([200, 200, 300, 300], shell, true, true), [{name: "idle", weight: 50}]);
  assert.deepEqual(searchGoals([50, 200, 150, 300], shell, false, true), [{name: "idle", weight: 50}]);
  assert.equal(searchGoals([200, 200, 300, 300], shell, false, false).length, 3);
});

test("the looks draw their arguments and the random point also on a page that does not aim the baby's head", () => {
  // Action 11's third script: two draws for the point, one for each fudger's rand2.
  const words = [0, 0, 0, 0];
  assert.equal(runMetascript(program(SCRIPTS[11][2]), SCRIPTS, {}, draws(words)), null);
  assert.deepEqual(words, []);
  assert.equal(runMetascript(program(SCRIPTS[12][0]), SCRIPTS, {}, draws([])), null);
});

// A script's looks and aims as the page hears them, in a room of 1024 by 768.
function looking(ops, words = []) {
  const asked = [];
  const eyes = {ask: expression => asked.push(expression), aim: (...aim) => asked.push(aim),
                look: (...look) => asked.push(look), room: () => [0, 0, 1024, 768]};
  assert.equal(runMetascript(program(ops), CRY_SCRIPTS, {}, draws(words), undefined, eyes), null);
  assert.deepEqual(words, []);
  return asked;
}

test("a script turns the baby's head to the player, forward and to a point, and aims it with fudgers 3 to 5", () => {
  assert.deepEqual(looking([["lookAtUser0"], ["lookForward0"]]), [["scriptUser"], ["scriptForward"]]);
  // The point: x from word 400 (100) and y from word 120 (30) into the room.
  assert.deepEqual(looking([["lookAtRandomPt0"], ["lookAtRandomPtEyes0"]], [400, 120, 400, 120]),
                   [["scriptPoint", {at: [100, 30]}], ["scriptEyes", {at: [100, 30]}]]);
  // The head's turn, nod and tilt, each range drawn once.
  assert.deepEqual(looking([["setFudgerTarget2", 3, ["rand2", -35, 35]], ["setFudgerTarget2", 4, -15],
                            ["setFudgerTarget2", 5, ["rand2", -25, 25]]], [0, 200]),
                   [["aim", {fudger: 3, target: -35}], ["aim", {fudger: 4, target: -15}],
                    ["aim", {fudger: 5, target: 25}]]);
  // With an ear cocked the head turns 10 to 20 and tilts 5 to 10, each to one side, and nods by 0 to 15.
  assert.deepEqual(looking([["lookAtUserEarCock0"]], [0, 4, 8, 0, 4]),
                   [["earCock", {aims: [11, 2, 6]}], "wide"]);
});

test("a script asks for the baby's eyes with cue 23 and a cocked ear, and aims the lids with fudgers 15 to 18", () => {
  // Metascript 50 sets the closure and the slant of both lids.
  assert.deepEqual(looking(CRY_SCRIPTS[50][0]), [[16, 44], [15, 44], [18, 46], [17, 46]]);
  // A range draws its target, 40 for word 4, and the fudgers on either side of the lids' move none.
  assert.deepEqual(looking([["setFudgerTarget2", 15, ["rand2", 39, 44]], ["setFudgerTarget2", 14, ["rand2", 1, 5]],
                            ["setFudgerTarget2", 19, 10]], [4, 0]), [[15, 40]]);
  // Cue 23 asks for normal eyes, and no other cue does. The look with an ear cocked opens the eyes wide.
  assert.deepEqual(looking([["cueCode1", 24], ["cueCode1", 23]]), ["normal"]);
  assert.deepEqual(looking([["lookAtUserEarCock0"]], [0, 0, 0, 0, 0]).at(-1), "wide");
  // A page that draws no live baby gives the script no eyes.
  assert.equal(runMetascript(program([["cueCode1", 23], ...CRY_SCRIPTS[50][0]]), CRY_SCRIPTS, {}, draws([])), null);
});

// The pose view's landing, the frames of the goal drawn after it, the reach and the idle goal's groups
// (tools/babyz/entry_animation.py REACH_GROUPS and IDLE_GROUPS): frames, and the states the group plays between.
const GROUPS = {
  "landing-": [2, "6,3"], "planner-": [2, "3,24"], "reach-24-3-": [1, "24,3"], "reach-3-30-": [1, "3,30"],
  "reach-": [3, "30,30"], "reach-30-3-": [1, "30,3"], "idle-3-2-": [1, "3,2"], "idle-2-": [1, "2,2"],
  "idle-2-3-": [1, "2,3"], "idle-3-4-": [1, "3,4"], "idle-4-": [1, "4,4"], "idle-4-3-": [1, "4,3"],
  "idle-2-4-": [1, "2,4"], "idle-4-2-": [1, "4,2"],
};
// The crawl's groups (tools/babyz/entry_animation.py CRAWL_GROUPS), the groups of the three scripts of action 15, and the
// points of the glue ball the frames of the crawl's path carry, as the frames 1123 to 1129, 670 to 695 and 743 to 751
// carry the chest: the first and the last frame of each lap lie 8 pixels apart. Each of them carries the paws 40
// pixels above its model origin's point.
const CRAWL_GROUPS = {"idle-4-5-": [2, "4,5"], "idle-crawl-0-": [2, "5,5"], "idle-crawl-2-": [2, "5,5"],
                      "idle-5-4-": [2, "5,4"]};
const CRAWL_VARIANTS = {15: ["idle-crawl-0-", "idle-crawl-0-", "idle-crawl-2-"]};
const CRAWL_GLUE = {"idle-3-4-0": "7,-26", "idle-4-0": "7,-26", "idle-4-5-0": "7,-26", "idle-4-5-1": "5,-20",
                    "idle-crawl-0-0": "5,-20", "idle-crawl-0-1": "5,-12", "idle-crawl-2-0": "5,-20",
                    "idle-crawl-2-1": "5,-12", "idle-5-4-0": "5,-12", "idle-5-4-1": "7,-12"};
// The spins in place (tools/babyz/entry_animation.py SPIN_GROUPS), five frames each here: the script switches the
// rotation's aim on before the third frame and off before the fifth, and sets the pivot, ball 71 or 72, before the
// third. Each frame carries the glue ball where transition 16 leaves it and the two pivot balls' points, ball 71
// moved by (2, 3) in the frames shown while the aim is on.
const SPIN_GROUPS = {"spin-363-": [5, "4,4"], "spin-364-": [5, "4,4"]};
const SPINS = {363: {group: "spin-363-", aim: [2, 4], pivot: [2, 71]},
               364: {group: "spin-364-", aim: [2, 4], pivot: [2, 72]}};
// The walk toward a toy (tools/babyz/entry_animation.py WALK_GROUPS): the transitions to state 26 and back through
// state 23, one frame each here, and the two scripts of action 432, four frames each, which switch the rotation's aim
// on before the second frame and off before the fourth. The last frame of a script carries the glue ball 5 pixels to
// the right of where the others carry it, so each lap moves the baby 5 pixels right, and every frame carries the belly,
// the third of the balls whose points the frames give, at the model origin.
const WALK_GROUPS = {"walk-3-23-": [1, "3,23"], "walk-4-23-": [1, "4,23"], "walk-23-26-": [1, "23,26"],
                     "walk-26-23-": [1, "26,23"], "walk-23-4-": [1, "23,4"], "walk-432-0-": [4, "26,26"],
                     "walk-432-1-": [4, "26,26"], "walk-283-": [3, "23,23"], "crawl-71-0-": [4, "5,5"],
                     "crawl-71-1-": [4, "5,5"], "crawl-72-": [4, "5,5"]};
const WALK = {groups: [{group: "walk-432-0-", aim: [1, 3]}, {group: "walk-432-1-", aim: [1, 3]}], aimBall: 4};
// The pick-up and the swat (tools/babyz/entry_animation.py PICK_ACTIONS and SWAT_GROUPS). Action 247 has six frames
// here, from state 4 to 17: cue 2 comes before its third frame, cue 0 before its fourth and cue 3 before its sixth, and
// transition 249 takes the baby back to state 4. Every frame carries, after the walk's three balls, ball 119, where the
// baby holds a toy, 20 pixels above the model origin, and ball 120, which it measures the toy from, 10 below it. The
// fourth frame of the action carries ball 119 5 pixels below the origin and the fifth 38 below it. The swat's action
// 422 has four frames in state 40, cue 6 before its third, whose hand lies 30 pixels below the model origin, and a
// block before its second that plays layered action 109 at 30 percent. Action 421 has two frames.
const PLAY_GROUPS = {"pick-247-": [6, "4,17"], "pick-17-4-": [1, "17,4"], "swat-4-40-": [1, "4,40"],
                     "swat-40-4-": [1, "40,4"], "swat-422-": [4, "40,40"], "swat-421-": [2, "40,40"]};
const PICK = {groups: {247: "pick-247-"}, holdBall: 119, measureBall: 120};
const SWAT = {group: "swat-422-", again: "swat-421-", block: {frame: 1, chance: 30, action: 109, count: 1}};
const PLAY_PIVOTS = "0,0 0,0 0,0 0,-20 0,10";
// The play with a held toy, its drop and its throw (tools/babyz/entry_animation.py hold_groups): the transitions from
// the pick-up's end states to state 7 and between the states of the held toy's actions, one frame each here, the
// actions the metascripts play and the throw's action 392, two frames each, the second frame of actions 602 and 392
// with cue 3, and the five drops, three frames each, the second with cue 6 and the third with cue 3. The first frame of
// each action of several frames is marked as read for the alignment only. The metascripts are smaller than the
// original's: 53 plays 52, which plays action 36, 289 plays 288, which plays actions 58 and 602, and 65, which the
// throw at the hand plays, plays action 1.
const HOLD_GROUPS = {
  "grab-": [3, "30,35"], "grab-35-3-": [1, "35,3"], "grab-35-7-": [1, "35,7"],
  "grab-35-9-": [1, "35,9"], "grab-35-30-": [1, "35,30"],
  ...Object.fromEntries([[17, 7], [18, 7], [19, 7], [20, 7], [21, 7], [7, 9], [9, 7], [9, 12], [12, 9], [9, 14],
                         [14, 9], [7, 59], [7, 4], [9, 2]]
    .map(([start, end]) => [`hold-${start}-${end}-`, [1, `${start},${end}`]])),
  "hold-59-7-": [9, "59,7"], "hold-36-": [2, "9,9"], "hold-56-": [2, "12,12"], "hold-58-": [2, "14,14"], "hold-262-": [2, "7,7"],
  "hold-591-": [2, "59,59"], "hold-602-": [2, "14,2"], "hold-392-": [2, "9,2"], "drop-69-": [3, "9,2"],
  "drop-37-": [3, "9,2"], "drop-263-": [3, "9,2"], "drop-588-": [3, "7,4"], "drop-589-": [3, "7,4"]};
const HOLD = {drop: {actions: [69, 37, 263, 588, 589],
                     groups: {69: "drop-69-", 37: "drop-37-", 263: "drop-263-", 588: "drop-588-", 589: "drop-589-"}}};
const HOLD_SCRIPTS = {53: [[["playAction2", 52, 1]]], 52: [[["playAction2", 36, 1]]],
                      289: [[["playAction2", 288, 1]]], 288: [[["playAction2", 58, 1], ["playAction2", 602, 1]]],
                      65: [[["playAction2", 1, 1]]]};
const HOLD_FRAMES = {36: "hold-36-", 56: "hold-56-", 58: "hold-58-", 262: "hold-262-", 591: "hold-591-",
                     602: "hold-602-", 392: "hold-392-"};

// A room 1024 by 768 with its floor at y 600, as in toy-offer.test.mjs. `sit` is the frame count of action 2 in state
// 24, `toys` the movable toys shown in the room and `entry` the states the preparer gives the entry frames. With
// `voice` the pose view holds the baby's voice and the entry's follow-up 73: each vocal action has two scripts of two
// frames, the first with its sound "<action>a" after its first frame and the second with "<action>b" before it. With
// `followUps` it holds all three scripts of follow-up 73 and the groups of the actions they play. With `poop` it holds
// the poop, whose layered actions have one script of two frames with its sound "<action>a" after its first frame, and
// the movement sounds' diaper status `diaper`. With `cry` it holds the cry's metascripts and groups and the vocal
// actions its plan asks for. With `state` the room shares the baby's state with other rooms (createBabyState), as on
// the house page. `now` is the clock's Date.now(). With `crawl` it holds the crawl, and with
// `live` the page draws the crawl's frames live: the document takes the playback's babyz-baby-frame as
// web/babyz/live-models.mjs does, here without moving the baby at a new turn. With `align` the first frame of each of
// the crawl's groups and of the transition from state 3 to 4 carries the preparer's mark of a frame the queue reads for
// the alignment only, and the first frame of transition 14 cue 24. With `spins` the pose view holds the spins, drawn
// live, their first frames marked. With `walk` it also holds the walk toward a toy, drawn live, the first frame of each
// script of action 432 marked, every frame carries the glue ball, at the model origin where nothing else places it, and
// the walk's frames the paws, at the model origin too. With `play` it also holds the pick-up and the swat, drawn live,
// the first frame of each of their actions marked. With `hold` it also holds the play with a held toy, its drop and
// its throw, drawn live. `falling` holds the drawings of the falling tears and gives the turn of the head of each frame
// shown. `stored` gives the storage panel's care values. With `music` it holds metascript 382, the dance, here
// action 2, and with `instrument` metascript 536, the play at the Floor Piano, here action 3.
function idleBaby({words = [], scriptWords, sit = 1, sitChoices = false, toys = [], entry = null, voice = false, followUps = false, poop = false,
                   cry = false, diaper = "0", now = () => 0, state, crawl = false, live = false, align = false,
                   spins = false, walk = false, play = false, hold = false, falling = null, clothes = false, wornKinds,
                   stored = null, music = false, instrument = false, book = false, toyLanding = false, bowls = [],
                   suckle = false, blocks = false, offerPose = 0, foodPortion = null, reduced = false,
                   glance = false, seeking = false, sleep = false, pillow = false, dictionary = null, standing = false,
                   greetings = false, shared = null, prefix = "", carry = false, tickle = false, investigate = false} = {}) {
  const handlers = shared?.handlers ?? {};
  const scene = shared?.scene ?? {
    dataset: clothes ? {room: "Clothes Closet", mirror: MIRROR} : {},
    ...(blocks ? {dispatchEvent({type, detail}) {
      if (type === "babyz-block-top") detail.top = toys.find(toy => toy.dataset.blockStructure === "member") ?? detail.base;
    }} : {}),
    addEventListener(type, handler) {
      // One listener routes presses, but each baby tracks the moving hand and its own release.
      const previous = (type === "pointermove" || type === "pointerup") && handlers[type];
      handlers[type] = previous ? event => { previous(event); handler(event); } : handler;
    },
    querySelectorAll: selector => selector.startsWith(".movable-toy:not([display])") ? toys :
      selector === "[data-capacity]" ? bowls : [],
    querySelector: selector => selector === "#babyz-chest" ? nodes["babyz-chest"] ?? null : null,
    setPointerCapture() {},
  };
  const overlay = {
    getScreenCTM: () => ({inverse: () => ({left: 0, top: 0})}),
    viewBox: {baseVal: {x: 0, y: 0, width: 1024, height: 768}},
    createSVGPoint: () => ({matrixTransform({left, top}) { return {x: this.x - left, y: this.y - top}; }}),
  };
  const attributes = new Map([["href", "#entry-reference-0"], ["transform", "translate(500 300)"]]);
  const shown = [];
  // What the overlay draws from the back to the front: the baby's place and the tears beside it.
  const layer = [];
  const beside = (use, after) => {
    const others = layer.length ? layer.filter(item => item !== use) : [room];
    return others.toSpliced(others.indexOf(room) + after, 0, use);
  };
  const room = {
    dataset: {floorCell: "1024", roomFloors: "600"}, closest: () => scene, ownerSVGElement: overlay,
    getAttribute: name => attributes.get(name) ?? null,
    setAttribute(name, value) {
      if (name === "href") shown.push(String(value).slice(1));
      attributes.set(name, String(value));
    },
    removeAttribute: name => attributes.delete(name),
    before: use => layer.splice(0, layer.length, ...beside(use, 0)),
    after: (...uses) => uses.reverse().forEach(use => layer.splice(0, layer.length, ...beside(use, 1))),
    getScreenCTM: () => ({inverse: () => {
      const [, x, y] = /^translate\((\S+) (\S+)\)$/.exec(attributes.get("transform")).map(Number);
      return {left: x, top: y};
    }}),
  };
  const frame = extra => ({dataset: {hitBalls: "[[81,0,0,12]]", grabCenter: "0,0", holdCenter: "0,0",
                                     landingBall: "0,5", frameHeight: "24", pickupSequence: "held-reference-",
                                     ...extra}});
  const pickups = [552, 553, 554, 556, 557, 558], drops = [559, 560, 561, 563, 564, 565];
  const blockFrames = Object.fromEntries([268, 281, 551, 627, 643, ...pickups, ...drops].map(id => [id, `block-${id}-`]));
  const nodes = {"baby-touch": {}, "baby-scripts": {dataset: {scripts: JSON.stringify({
    actions: {...SCRIPTS, ...(voice ? VOICE_SCRIPTS : {}), ...(followUps ? {
                73: FOLLOW_UP_73,
                696: [[["playVocalAction2", 66, 1], ["playAction2", 1, 1]]],
                697: [[["playVocalAction2", 66, 1], ["playAction2", 3, 1]]],
              } : {}),
              ...(poop ? POOP_SCRIPTS : {}), ...(cry ? CRY_SCRIPTS : {}), ...(hold ? HOLD_SCRIPTS : {}),
              ...(hold === "raise" ? {52: [[["playAction2", 591, 1], ["playAction2", 262, 1]]]} : {}),
              ...(clothes ? CLOTHES_SCRIPTS : {}), ...(music ? {382: [[["playAction2", 2, 1]]]} : {}),
              ...(instrument ? {536: [[["playAction2", 3, 1]]], 545: [[["playAction2", 517, 1]]],
                                548: [[["playAction2", 516, 1]]], 537: [[["playAction2", 2, 1]]],
                                544: [[["playAction2", 530, 1]]]} : {}),
              ...(instrument && book ? {549: [[["cueCode1", 4], ["playAction2", 504, 2]]]} : {}),
              ...(blocks ? {618: [[["playAction2", 36, 1]]], 619: [[["playAction2", 1, 1]]],
                            620: [[["playAction2", 551, 3]]]} : {}),
              ...(book ? {401: [[["playTransitionToAction1", 391], ["playAction2", 391, 1]]],
                          478: [[["playAction2", 504, 1]]],
                          675: [[["playAction2", 676, 1], ["playAction2", 504, 1]]],
                          676: [[["playLayeredVocalAction3", 23, 1, 0]]]} : {}),
              ...(seeking ? {347: [[["playAction2", 2, 1]]]} : {}),
              ...(investigate ? {49: WATCH_TOY, 51: WATCH_TOY, 50: [[["setFudgerTarget2", 16, 44]]]} : {}),
              ...(suckle ? {346: [[["playAction2", 2, 1]]], 347: [[["playAction2", 2, 1]]],
                            352: [[["playAction2", 349, 1]]]} : {})},
    frames: {2: "idle-sit-", 1: "idle-2-", 3: "idle-4-", ...(poop ? POOP_FRAMES : {}), ...(cry || book ? CRY_FRAMES : {}),
             ...(instrument ? {505: "piano-505-", 516: "piano-516-", 517: "piano-517-",
                               518: "piano-518-", 528: "drum-528-", 529: "drum-529-", 530: "drum-530-"} : {}),
             ...(walk ? {283: "walk-283-"} : {}), ...(hold ? HOLD_FRAMES : {}), ...(blocks ? blockFrames : {}),
             ...(clothes || (instrument && book) ? {525: "clothes-525-"} : {}), ...(clothes ? {417: "clothes-417-"} : {})},
    ...(hold ? {hold: HOLD} : {}),
    ...(voice ? {followUp: 73} : {}),
    ...(spins ? {spins: SPINS, pivotBalls: play ? [71, 72, 4, 119, 120] : walk ? [71, 72, 4] : [71, 72]} : {}),
    ...(instrument ? {drum: {ball: 122, align: 1}, pivotBalls: [71, 72, 4, 122]} : {}),
    ...(toyLanding ? {toyLanding: {ball: 122, cue: 1}, pivotBalls: play ? [71, 72, 4, 119, 120, 122] : [71, 72, 4, 122]} : {}),
    ...(walk ? {walk: WALK} : {}), ...(play ? {pickUp: PICK, swat: SWAT} : {}),
    ...(followUps || poop || cry || crawl || (hold && suckle) ? {variants: {
                                                        ...(followUps ? VARIANTS : {}), ...(poop ? POOP_VARIANTS : {}),
                                                        ...(cry ? CRY_VARIANTS : {}),
                                                        ...(book ? {504: ["book-504-0-", "book-504-1-"]} : {}),
                                                        ...(seeking ? {294: [0, 1, 2, 3].map(i => `bath-294-${i}-`)} : {}),
                                                        ...(suckle ? {349: ["floor-349-"], 393: ["floor-393-"]} : {}),
                                                        ...(hold && suckle ? {376: ["eat-held-", "eat-held-"]} : {}),
                                                        ...(crawl ? CRAWL_VARIANTS : {}),
                                                        ...(walk ? {71: ["crawl-71-0-", "crawl-71-1-"],
                                                                     72: ["crawl-72-"]} : {})}} : {})})}}};
  if (voice) {
    nodes["baby-voice"] = {dataset: {babble: BABBLE.join(",")}};
    if (dictionary) {
      nodes["babyz-voice-words"] = {textContent: JSON.stringify(dictionary)};
      nodes["baby-voice"].dataset.phonemes = lessonTones;
    }
    for (const action of [22, 23, 24, 25, 26, 111, 112, ...BABBLE, 105, 106, 107, 350, 353, 481, 482,
                          ...(cry ? [108, 118, 109] : [])]) {
      nodes["layered-" + action] = {dataset: {frames: "2,2", voice: ""}, children: [
        {dataset: {layerFrame: "1", sound: action + "a", script: "0"}},
        {dataset: {layerFrame: "0", sound: action + "b", script: "1"}}]};
    }
  }
  if (cry) {
    nodes["events-691-0"] = {children: [{dataset: {at: "0", look: "scriptForward"}},
                                        {dataset: {at: "0", aim: "16,100"}}, {dataset: {at: "0", aim: "4,-12"}}]};
  }
  if (poop) {
    for (const action of [21, 109, 113, 361]) {
      nodes["layered-" + action] = {dataset: {frames: "2", voice: ""}, children: [
        {dataset: {layerFrame: "1", sound: action + "a", script: "0"}}]};
    }
    nodes["events-645-0"] = {children: [{dataset: {at: "1", layeredVocal: "109", count: "1"}}]};
    nodes["held-audio"] = {dataset: {diaperStatus: diaper}};
  }
  if (stored) nodes["babyz-storage"] = {dataset: stored};
  const docHandlers = {};
  for (const id of ["held-reference-0", "held-still-0", "held-moving-0"]) nodes[id] = frame({});
  nodes["entry-reference-0"] = frame(entry ? {states: entry} : {});
  const groups = {...GROUPS, "idle-sit-": [sit, "24,24"], ...(followUps ? FOLLOW_UP_GROUPS : {}),
                  ...(sleep ? {"crib-yawn-": [1, "3,3"], "crib-sit-": [1, "24,24"]} : {}),
                  ...(poop ? POOP_GROUPS : {}), ...(cry || book ? CRY_GROUPS : {}), ...(crawl ? CRAWL_GROUPS : {}),
                  ...(spins ? SPIN_GROUPS : {}), ...(walk ? WALK_GROUPS : {}), ...(play ? PLAY_GROUPS : {}),
                  ...(hold ? HOLD_GROUPS : {}), ...(clothes || book ? CLOTHES_GROUPS : {}),
                  ...(book ? {"book-504-0-": [1, "52,52"], "book-504-1-": [1, "52,52"]} : {})};
  for (const [prefix, [count, states]] of Object.entries(groups)) {
    for (let i = 0; i < count; i++) nodes[prefix + i] = frame(i ? {} : {states});
  }
  if (sitChoices) {
    const scripts = JSON.parse(nodes["baby-scripts"].dataset.scripts);
    scripts.variants ??= {};
    scripts.variants[2] = ["idle-sit-", "idle-sit-", "idle-sit-", "entry-alternate-"];
    nodes["baby-scripts"].dataset.scripts = JSON.stringify(scripts);
    nodes["entry-alternate-0"] = frame({states: "24,24"});
    nodes["crib-3-24-0"] = frame({states: "3,24"});
  }
  if (offerPose) {
    // Hold the chosen idle pose long enough for the offer to register. The two state 22 actions
    // already belong to the block fixture. These are the remaining reach, grasp and transitions.
    const scripts = JSON.parse(nodes["baby-scripts"].dataset.scripts);
    scripts.actions[10] = [[["playAction2", offerPose, 30]]];
    Object.assign(scripts.frames, {366: "reach-366-", 368: "reach-368-"});
    nodes["baby-scripts"].dataset.scripts = JSON.stringify(scripts);
    for (const [group, states] of [["4-28", "4,28"], ["366", "28,28"], ["368", "28,7"], ["28-4", "28,4"],
                                   ["7-35", "7,35"], ["9-35", "9,35"], ["9-22", "9,22"]]) {
      nodes[`reach-${group}-0`] = frame({states, liveFrame: "500"});
      if (group === "366" || group === "368") {
        nodes[`reach-${group}-1`] = frame({liveFrame: "501"});
        nodes[`reach-${group}-2`] = frame({liveFrame: "502"});
      }
    }
  }
  if (hold && music) {
    const scripts = JSON.parse(nodes["baby-scripts"].dataset.scripts);
    scripts.actions[679] = [43, 60].map(move => [["playAction2", 676, 1], ["playAction2", move, 1]]);
    scripts.actions[676] = [[["playLayeredVocalAction3", 23, 1, 0]]];
    scripts.variants[43] = ["follow-43-0-"];
    scripts.variants[60] = ["music-60-"];
    nodes["baby-scripts"].dataset.scripts = JSON.stringify(scripts);
    for (const [prefix, states] of [["follow-2-10-", "2,10"], ["follow-10-2-", "10,2"],
                                    ["follow-43-0-", "10,10"], ["music-60-", "10,10"]]) {
      nodes[prefix + "0"] = frame({states, liveFrame: "510"});
    }
    nodes["layered-23"] = {dataset: {frames: "1", voice: ""}, children: [
      {dataset: {layerFrame: "0", sound: "23", script: "0"}}]};
  }
  if (greetings) {
    // One branch of each greeting with its look and transitions. The chest lies above the draw point.
    const scripts = JSON.parse(nodes["baby-scripts"].dataset.scripts);
    for (const [action, gesture, state] of [[664, 403, 34], [665, 407, 36], [667, 46, 13], [668, 534, 3]]) {
      scripts.actions[action] = [[["cueCode1", 5], ["playAction2", gesture, 1], ["playAction2", 2, 1]]];
      scripts.variants[gesture] = [`greet-${gesture}-`];
      nodes[`greet-${gesture}-0`] = frame({states: `${state},${state}`});
      if (state === 3) continue;
      const prefix = state === 13 ? "follow" : "greet";
      nodes[`${prefix}-3-${state}-0`] = frame({states: `3,${state}`});
      nodes[`${prefix}-${state}-3-0`] = frame({states: `${state},3`});
    }
    // Stroking ball 81 uses the core pose, 46 or 64, without a region-specific script.
    if (tickle) scripts.tickle = {groups: {}};
    if (pillow) {
      scripts.pillow = true;
      for (let i = 2; i < 26; i++) nodes["landing-" + i] = frame({states: "6,3"});
    }
    if (scene.dataset.cribLedges || scene.dataset.couch || pillow) {
      scripts.actions[577] = [[["playAction2", 2, 6]]];
      nodes["couch-actions"] = {dataset: {actions: JSON.stringify({2: ["crib-sit-"]})}};
      nodes["crib-sit-0"] = frame({states: "24,24"});
    }
    if (scene.dataset.changingTable) {
      nodes["table-actions"] = {dataset: {actions: JSON.stringify({
        431: ["table-drop-"], 356: ["table-356-"], 582: ["table-582-"],
      })}};
      for (let i = 0; i < 16; i++) nodes["table-drop-" + i] = frame({states: "6,27"});
      nodes["table-356-0"] = frame({states: "27,27"});
      nodes["table-27-58-0"] = frame({states: "27,58"});
      nodes["table-582-0"] = frame({states: "58,58"});
    }
    nodes["baby-scripts"].dataset.scripts = JSON.stringify(scripts);
    if (!play) for (const node of Object.values(nodes)) if (node.dataset?.hitBalls) node.dataset.glueBall = "0,-55";
  }
  if (standing) {
    // State 51 with two frames per action. The fall's metascript goes through the transition to 470.
    const scripts = JSON.parse(nodes["baby-scripts"].dataset.scripts);
    scripts.standing = {transitions: [388, 395, 397, 399, 434, 468, 469, 471, 472, 474, 510, 513], before: {}};
    if (music) {
      scripts.actions[663] = [[["playAction2", 655, 2], ["lookAtUser0"]]];
      scripts.standing.transitions.push(653, 654);
    }
    scripts.actions[511] = [[["playTransitionToAction1", 470], ["playAction2", 470, 1]]];
    scripts.standing.before["stand-469-0-"] = {1: [["playAction2", 512, 1]]};
    scripts.actions[512] = [[["lookAtUser0"]]];
    scripts.variants ??= {};
    if (greetings) {
      // A playmate's throw. Shorten 673 to its first three frames, through the scuffle.
      scripts.actions[672] = [[["playAction2", 673, 1], ["playAction2", 470, ["rand2", 0, 1]],
                               ["cueCode1", 5], ["playAction2", 471, 1], ["playAction2", 3, ["rand2", 0, 2]]]];
      scripts.actions[674] = [[["playLayeredAction3", 111, 1, 0]]];
      scripts.standing.before["stand-673-0-"] = {0: [["playAction2", 674, 1]]};
      scripts.variants[673] = ["stand-673-0-"];
      nodes["stand-673-0-0"] = frame({states: "1,48", liveFrame: "455", align: "", cueMask: String(1 << 24)});
      nodes["stand-673-0-1"] = frame({liveFrame: "456"});
      nodes["stand-673-0-2"] = frame({liveFrame: "457", scuffle: "true"});
    }
    for (const [action, states] of Object.entries({
      388: "4,32", 389: "32,32", 395: "32,3", 396: "32,32", 397: "4,33", 398: "33,33", 399: "33,3",
      400: "33,33", 434: "32,4", 468: "33,47", 469: "33,48", 470: "48,48", 471: "48,23", 472: "32,47",
      473: "47,47", 474: "47,33", 494: "47,47", 495: "47,47", 503: "47,3", 509: "47,47",
      510: "47,3", 513: "33,4", 652: "47,48",
      ...music ? {653: "47,64", 654: "64,47", 655: "64,64"} : {},
    })) {
      const prefix = `stand-${action}-0-`;
      scripts.variants[action] = [prefix];
      nodes[prefix + "0"] = frame({states, liveFrame: "1"});
      if (greetings && ["470", "471"].includes(action)) nodes[prefix + "0"].dataset.align = "";
      nodes[prefix + "1"] = frame({liveFrame: "2"});
    }
    nodes["baby-scripts"].dataset.scripts = JSON.stringify(scripts);
  }
  if (poop) {
    for (const id of ["fuss-644-0-1", "fuss-644-0-9", "fuss-644-0-17", "fuss-644-3-1", "fuss-644-3-8"]) {
      nodes[id].dataset.cueMask = String(1 << 24);
    }
  }
  if (hold) {
    for (const [prefix, [count]] of Object.entries(HOLD_GROUPS)) {
      for (let i = 0; i < count; i++) nodes[prefix + i].dataset.liveFrame = String(400 + i);
      if (count > 1) nodes[prefix + "0"].dataset.align = "";
      if (count === 3) {
        nodes[prefix + "1"].dataset.cueMask = String(1 << 6);
        nodes[prefix + "2"].dataset.cueMask = String(1 << 3);
      }
    }
    nodes["grab-2"].dataset.cueMask = String(1 << 2);
    nodes["events-hold-59-7-"] = {children: [{dataset: {at: "4", aim: "3,25"}}, {dataset: {at: "4", aim: "4,-7"}}]};
    nodes["hold-602-1"].dataset.cueMask = String(1 << 3);
    nodes["hold-392-1"].dataset.cueMask = String(1 << 3);
    if (suckle) {
      nodes["eat-held-9-11-0"] = frame({states: "9,11", liveFrame: "3945"});
      nodes["eat-held-11-9-0"] = frame({states: "11,9", liveFrame: "4284"});
      for (let i = 0; i < 17; i++) {
        nodes["eat-held-" + i] = frame({liveFrame: String(4301 + i), ...(i ? {} : {states: "11,2", align: ""})});
      }
      nodes["eat-held-6"].dataset.cueMask = String(1 << 3);
    }
  }
  if (carry) {
    // The stride's last frame puts the chest 60 pixels to the right. Each new action aligns to it.
    const scripts = JSON.parse(nodes["baby-scripts"].dataset.scripts);
    scripts.frames[384] = "carry-384-";
    scripts.spins[584] = {group: "carry-584-", aim: [2, 4], pivot: [2, 71]};
    nodes["baby-scripts"].dataset.scripts = JSON.stringify(scripts);
    for (const [action, states, count] of [["7-31", "7,31", 2], ["31-7", "31,7", 2],
                                          ["384", "31,31", 4], ["584", "31,31", 5]]) {
      for (let i = 0; i < count; i++) {
        nodes[`carry-${action}-${i}`] = frame({liveFrame: String(700 + i), ...(i ? {} : {states, align: ""})});
      }
    }
    nodes["carry-384-3"].dataset.glueBall = "60,0";
  }
  if (walk) {
    for (const [prefix, [count]] of Object.entries(WALK_GROUPS)) {
      for (let i = 0; i < count; i++) {
        Object.assign(nodes[prefix + i].dataset, {glueBall: count > 1 && i === count - 1 ? "5,0" : "0,0",
                                                  liveFrame: String(200 + i), pivots: "0,0 0,0 0,0",
                                                  paws: "0,0 0,0 0,0 0,0"});
      }
      if (count > 1) nodes[prefix + "0"].dataset.align = "";
    }
    for (const prefix of ["crawl-71-0-", "crawl-71-1-", "crawl-72-"]) {
      nodes[prefix + "1"].dataset.cueMask = nodes[prefix + "3"].dataset.cueMask = String(1 << 24);
      if (prefix !== "crawl-72-") nodes[prefix + "2"].dataset.scuffle = "true";
    }
    for (const node of Object.values(nodes)) if (node.dataset?.hitBalls) node.dataset.glueBall ??= "0,0";
  }
  if (toyLanding) {
    const pivots = bowls.length || play ? "0,0 0,0 0,0 0,60 0,0 0,35" : "0,0 0,0 0,0 0,35";
    for (let i = 0; i < 26; i++) {
      nodes["landing-" + i] = frame({states: "6,3", pivots, liveFrame: String(2391 + i)});
    }
    if (bowls.length) {
      for (const bowl of bowls) nodes[bowl.id] = bowl;
      const scripts = JSON.parse(nodes["baby-scripts"].dataset.scripts);
      scripts.pivotBalls = [71, 72, 4, 119, 120, 122];
      for (const [id, states, cue] of [[671, "3,35", 4], [650, "35,35", 0], [608, "35,3", 8]]) {
        scripts.frames[id] = `food-${id}-`;
        for (let i = 0; i < 3; i++) {
          nodes[scripts.frames[id] + i] = frame({pivots, liveFrame: String(6024 + i), glueBall: "0,0",
                                               cueMask: String(i === 1 ? cue : 0), ...(i ? {} : {states})});
        }
      }
      nodes["baby-scripts"].dataset.scripts = JSON.stringify(scripts);
    }
  }
  if (seeking) {
    for (const [name, states] of [["3-25", "3,25"], ["25-3", "25,3"], ...[0, 1, 2, 3].map(i => ["294-" + i, "25,25"])]) {
      nodes["bath-" + name + "-0"] = frame({states, liveFrame: "790", glueBall: "0,0"});
      nodes["bath-" + name + "-1"] = frame({liveFrame: "791", glueBall: "0,0"});
    }
  }
  if (suckle || glance) nodes["baby-eyes"] = {};
  if (suckle) {
    // The house plays the chair's actions 62 and 651 through the dance's transitions.
    for (const [prefix, states] of [["music-3-16-", "3,16"], ["music-16-3-", "16,3"],
                                     ["suckle-a-", "16,16"], ["suckle-b-", "16,16"]]) {
      nodes[prefix + "0"] = frame({states, glueBall: "0,0", liveFrame: "500"});
      if (states === "16,16") nodes[prefix + "1"] = frame({glueBall: "0,0", liveFrame: "501", suckleBall: "4,-10"});
    }
    nodes["floor-bite-0"] = frame({states: "3,3", glueBall: "0,0", liveFrame: "503"});
    nodes["layered-hand-bite"] = {dataset: {frames: "2"}, children: []};
    nodes["layered-351"] = {dataset: {frames: "2"}, children: [{dataset: {layerFrame: "0", sound: "351"}}]};
    for (const [prefix, states, cues] of [["floor-349-", "3,3", [0, 1, 8, 0]], ["floor-393-", "2,11", [0, 0, 4, 0]]]) {
      cues.forEach((cue, i) => {
        nodes[prefix + i] = frame({liveFrame: String(504 + i), glueBall: "0,0", cueMask: String(cue),
                                   ...(i ? {} : {states, align: ""})});
      });
    }
    nodes["reach-24-3-0"].dataset.liveFrame = "502";
    for (const node of Object.values(nodes)) if (node.dataset?.hitBalls) {
      node.dataset.suckleBall ??= "0,-10";
      node.dataset.headBall ??= "0,-10";
    }
  }
  if (instrument) {
    const dock = {pivots: "0,0 0,0 0,0 0,35", glueBall: "0,0", liveFrame: "515"};
    for (const [prefix, states] of [["music-3-55-", "3,55"], ["music-55-3-", "55,3"],
                                   ["drum-dock-", "4,3"], ["drum-528-", "55,55"],
                                   ["drum-529-", "55,55"], ["drum-530-", "55,55"]]) {
      nodes[prefix + "0"] = frame({...dock, states});
      nodes[prefix + "1"] = frame({...dock, cueMask: String(states === "55,55" && prefix !== "drum-529-" ? 64 : 0)});
    }
    for (const [prefix, states] of [["piano-4-53-", "4,53"], ["piano-53-4-", "53,4"],
                                     ["piano-505-", "53,53"], ["piano-516-", "53,53"],
                                     ["piano-517-", "53,53"], ["piano-518-", "53,53"]]) {
      nodes[prefix + "0"] = frame({states, glueBall: "0,0", liveFrame: "510"});
      if (prefix === "piano-505-" || prefix === "piano-517-" || prefix === "piano-518-") {
        nodes[prefix + "1"] = frame({cueMask: String(1 << 6), glueBall: "0,0", liveFrame: "511"});
        nodes[prefix + "2"] = frame({glueBall: "0,0", liveFrame: "512"});
      }
    }
  }
  if (blocks) {
    // A right-facing baby in this fixture builds at (50,0) and (50,-23) from the model origin.
    // Frame 1 carries the block out, frame 2 releases it. The third paw moves within the action.
    for (const [id, prefix] of Object.entries(blockFrames)) {
      const row = drops.indexOf(Number(id));
      const states = id === "268" ? "22,22" : id === "281" ? "22,9" : row >= 0 ? "9,2" : id === "551" ? "2,2" : "2,9";
      for (let i = 0; i < 3; i++) {
        const data = {liveFrame: String(700 + i), glueBall: "0,0", paws: "0,0 0,0 0,0 0,0"};
        if (i === 0) Object.assign(data, {states, align: ""});
        if (i === 1 && row >= 0) {
          data.pivots = `0,0 0,0 0,0 45,${row ? -23 : 0} 0,10`;
          data.paws = "0,0 0,0 2,0 0,0";
        }
        if (i === 2 && id !== "268" && id !== "551") data.cueMask = String(1 << (row < 0 ? 2 : 3));
        if (i === 2 && ["552", "627", "643"].includes(id)) data.pivots = "0,0 0,0 0,0 27,23 0,10";
        nodes[prefix + i] = frame(data);
      }
    }
    nodes["music-2-22-0"] = frame({states: "2,22", liveFrame: "700", cueMask: String(1 << 7)});
    nodes["music-22-2-0"] = frame({states: "22,2", liveFrame: "700"});
    for (const node of Object.values(nodes)) if (node.dataset?.hitBalls) node.dataset.paws ??= "0,0 0,0 0,0 0,0";
  }
  if (play) {
    for (const [prefix, [count]] of Object.entries(PLAY_GROUPS)) {
      for (let i = 0; i < count; i++) nodes[prefix + i].dataset.liveFrame = String(300 + i);
      if (count > 1) nodes[prefix + "0"].dataset.align = "";
    }
    Object.assign(nodes["pick-247-2"].dataset, {cueMask: String(1 << 2)});
    Object.assign(nodes["pick-247-3"].dataset, {cueMask: String(1 << 0), pivots: "0,0 0,0 0,0 0,5 0,10"});
    Object.assign(nodes["pick-247-4"].dataset, {pivots: "0,0 0,0 0,0 0,38 0,10"});
    Object.assign(nodes["pick-247-5"].dataset, {cueMask: String(1 << 3)});
    for (let i = 0; i < 4; i++) nodes["swat-422-" + i].dataset.handBall = "0,30";
    nodes["swat-422-2"].dataset.cueMask = String(1 << 6);
    for (const node of Object.values(nodes)) if (node.dataset?.hitBalls) node.dataset.pivots ??= PLAY_PIVOTS;
  }
  if (crawl) {
    for (const [id, glueBall] of Object.entries(CRAWL_GLUE)) {
      Object.assign(nodes[id].dataset, {glueBall, paws: "0,-40 0,-40 0,-40 0,-40"});
    }
  }
  if (live) {
    for (const [prefix, [count]] of Object.entries(CRAWL_GROUPS)) {
      for (let i = 0; i < count; i++) nodes[prefix + i].dataset.liveFrame = String(i);
    }
  }
  if (align) {
    for (const prefix of ["idle-3-4-", ...Object.keys(CRAWL_GROUPS)]) nodes[prefix + "0"].dataset.align = "";
    nodes["idle-4-5-0"].dataset.cueMask = String(1 << 24);
  }
  if (spins) {
    for (const [prefix, [count]] of Object.entries(SPIN_GROUPS)) {
      for (let i = 0; i < count; i++) {
        Object.assign(nodes[prefix + i].dataset, {
          glueBall: "7,-12", paws: "0,-40 0,-40 0,-40 0,-40", liveFrame: String(100 + i),
          pivots: i === 2 || i === 3 ? "12,3 -10,0" : "10,0 -10,0"});
      }
      nodes[prefix + "0"].dataset.align = "";
    }
  }
  if (falling) {
    for (const [id, rect] of Object.entries(TEAR_RECTS)) nodes[id] = {dataset: {rect}};
    for (const node of Object.values(nodes)) {
      if (node.dataset?.hitBalls) node.dataset.hitBalls = "[[81,0,0,12],[35,9,-32,9],[36,-16,-34,9]]";
    }
  }
  if (clothes || book || blocks) {
    for (const node of Object.values(nodes)) if (node.dataset?.hitBalls) node.dataset.liveFrame ??= "500";
  }
  const timers = [];
  const clock = {
    matchMedia: () => ({matches: reduced}),
    setTimeout(callback, delay) {
      assert.equal(delay, 30);
      timers.push(callback);
      return callback;
    },
    clearTimeout(callback) { if (timers.includes(callback)) timers.splice(timers.indexOf(callback), 1); },
    Math: {random: () => draws(words)() / 32768},
    Date: {now},
  };
  const events = [], {hear: hearLook, looks} = lookList();
  if (prefix) for (const [id, node] of Object.entries(nodes)) node.id ??= prefix + id;
  const doc = {prefix, getElementById: id => nodes[id] ?? null,
               addEventListener: (type, handler) => { docHandlers[type] = handler; },
               ...(live ? {dispatchEvent(event) {
                 if (event.type === "babyz-baby-clothes" && wornKinds) {
                   return Object.assign(event.detail, {state: [], kinds: wornKinds, diapered: wornKinds.includes(1)});
                 }
                 // Every garment goes on.
                 if (event.type === "babyz-baby-clothes") return Object.assign(event.detail, {done: true, kind: 6});
                 if (event.type === "babyz-tickled") return events.push(["tickled"]);
                 if (event.type === "babyz-new-word") return events.push(["new-word"]);
                 assert.equal(event.detail.place, room);
                 if (event.type === "babyz-baby-frame" && event.detail.torsoTarget) {
                   events.push(["torso", event.detail.torsoTarget]);
                 }
                 hearLook(event);
               }} : {}),
               createElementNS(namespace, name) {
                 const given = new Map([["name", name]]);
                 return {getAttribute: key => given.get(key) ?? null,
                         setAttribute: (key, value) => given.set(key, String(value)),
                         removeAttribute: key => given.delete(key)};
               },
               ...(falling ? {dispatchEvent(event) {
                 if (event.type === "babyz-baby-frame") event.detail.head = [falling.head, 0, 0];
               }} : {})};
  if (standing || greetings || scriptWords) state ??= createBabyState(doc, draws(words), () => binding);
  if (scriptWords) {
    let script = 0;
    state.chooseScript = scriptChoices(() => scriptWords[script++] ?? 0);
  }
  const binding = bindBabyPicking(doc, room, () => {}, clock,
                                  () => events.push(["cue"]), group => events.push(["scuffle", group]),
                                  goal => events.push(["resume", goal]),
                                  (type, detail) => {
                                    events.push([type, detail]);
                                    if (type === "food-hand" && foodPortion) {
                                      detail.portion = foodPortion;
                                      nodes[foodPortion.id] = foodPortion;
                                      toys.push(foodPortion);
                                    }
                                    // The movable toy listener releases the hand on a successful offer.
                                    if (type === "treat-eaten" || (type === "toy-baby-hold" && detail.offered)) {
                                      delete scene.dataset.heldToy;
                                    }
                                  }, state);
  let voiced = 0;
  const event = (type, clientX, clientY) => ({type, clientX, clientY, pointerId: 1, isPrimary: true, button: 0,
                                              target: {closest: () => null}});
  const baby = {
    words, binding, looks, nodes, state, scene, room, handlers, doc,
    // Carried from (500, 300) and let go at (500, 590): the landing's last frame, then the update that draws the goal.
    // The drop draws the turn it lands at, 0 for word 40, and whether the baby follows a nearby toy (word 0).
    land() {
      words.unshift(40, 0);
      handlers.pointerdown(event("pointerdown", 500, 300));
      handlers.pointermove(event("pointermove", 500, 590));
      handlers.pointerup(event("pointerup", 500, 590));
      return baby.updates(2);
    },
    update() {
      assert.equal(timers.length, 1);
      shown.length = 0;
      timers.shift()();
      return [...shown];
    },
    updates: count => Array.from({length: count}, () => baby.update()),
    press: () => handlers.pointerdown(event("pointerdown", 500, 300)),
    // A garment let go over the baby.
    dress() {
      const [x, y] = /^translate\((\S+) (\S+)\)$/.exec(attributes.get("transform")).slice(1).map(Number);
      const asked = new CustomEvent("babyz-clothes-drop",
                                    {cancelable: true, detail: {garment: "Shirt", point: [x, y]}});
      handlers["babyz-clothes-drop"](asked);
      return asked.defaultPrevented;
    },
    // A pointer event at a point of the room, the frame the baby shows and its place.
    pointer: (type, x, y, extra) => handlers[type]({...event(type, x, y), ...extra}),
    href: () => attributes.get("href"),
    at: () => attributes.get("transform"),
    // The turn the page shows the baby at, which it gives the place once it changes.
    turn: () => attributes.get("data-turn") ?? "0",
    // The update after the entry action's last frame, which the pose view's playback runs (bindEntryPlayback).
    entered() {
      shown.length = 0;
      binding.entered();
      return [...shown];
    },
    timers,
    resumes: () => events.filter(([type]) => type === "resume").map(([, goal]) => goal),
    // What the page sent of one type, as the toy's events of the pick-up and the swat.
    sent: kind => events.filter(([type]) => type === kind).map(([, detail]) => detail),
    // How many times a frame's cue 24 played the movement sound.
    cues: () => events.filter(([type]) => type === "cue").length,
    // The crying stages the page announced (babyz-crying-stage).
    stages: () => events.filter(([type]) => type === "crying-stage").map(([, detail]) => detail.stage),
    // The diaper statuses the page sent for its storage (babyz-diaper), and the status the movement sounds read.
    diapers: () => events.filter(([type]) => type === "diaper").map(([, detail]) => detail.status),
    diaperStatus: () => nodes["held-audio"]?.dataset.diaperStatus,
    // The sounds the baby's voice sent since the last call, and a heard word's concept as voice.mjs sends it.
    voices() {
      const sent = events.slice(voiced).filter(([type]) => type === "baby-voice").map(([, slots]) => slots);
      voiced = events.length;
      return sent;
    },
    hear: (concept, word, teach) => docHandlers["babyz-voice-word"]({detail: {concept, word, teach}}),
    // The start or the end of a loud sound without a word, as voice.mjs sends it.
    noise: (loud = true) => docHandlers["babyz-voice-sound"]({detail: {loud}}),
    depart(done) {
      nodes["room-entry-pose"] = room;
      const event = new CustomEvent("babyz-grandma-depart", {cancelable: true, detail: {done}});
      docHandlers["babyz-grandma-depart"]?.(event);
      return event.defaultPrevented;
    },
    moveTo: (x, y) => room.setAttribute("transform", `translate(${x} ${y})`),
    // The hand takes a toy of the room, which web/babyz/intercom.mjs marks on the scene.
    handTakes: id => { scene.dataset.heldToy = id; },
    // Whether the baby's place names the tears among its layers, for the frame it shows.
    tears: () => (room.dataset.layers ?? "").split(" ").includes("tears"),
    // The falling tears that show, from the back to the front, with "baby" for the baby: each one's drawing and place.
    // A toy in the baby's hands and the part of the baby before it show in the same way.
    falling: () => layer.filter(item => item === room || item.getAttribute("display") === null).map(item =>
      item === room ? "baby" : `${item.getAttribute("href")} ${item.getAttribute("transform")}`),
    // The ball at which the baby's place parts its drawing, and what the baby answers the room's draw order.
    heldBall: () => room.dataset.heldBall,
    drawn() {
      const detail = {};
      handlers["babyz-draw-order"]({detail});
      return detail;
    },
  };
  return baby;
}

function firstMeeting(draw, known, now = () => 142_000, sessionStart) {
  function state() {
    const visit = sessionStart === undefined ? null : {dataset: {}, sessionStart};
    return unmindful(createBabyState({getElementById: id => id === "babyz-storage" ? visit : null}, () => 0, () => null));
  }
  const options = {entry: "24,24", sit: 3, crawl: true, live: true, spins: true, walk: true, glance: true,
                   greetings: true, now};
  const left = idleBaby({...options, words: Array(400).fill(draw * 4), state: state()});
  const right = idleBaby({...options, words: Array(400).fill(80), state: state(), shared: left});
  if (known !== undefined) right.state.relations.set(left.state, {value: known, lastInteraction: 12});
  left.moveTo(480, 650);
  right.moveTo(530, 650);
  left.entered();
  right.entered();
  return [left, right];
}

test("a baby walking over to a playmate resets the eyes only when both lids are shut", () => {
  for (const shut of [true, false]) {
    const [visitor, partner] = firstMeeting(74);
    partner.moveTo(680, 650);
    visitor.nodes["baby-eyes"].bothShut = () => shut;
    visitor.update();
    assert.equal(visitor.state.eyes?.startsWith("reset ") ?? false, shut);
  }
});

test("the first glance makes a shared impression and the partner answers on its own update", () => {
  for (const [draw, value, gesture] of [[74, 100, 403], [75, 0, 407]]) {
    const [left, right] = firstMeeting(draw);
    left.update();
    assert.equal(left.state.relations.get(right.state).value, value);
    assert.deepEqual(right.state.relations.get(left.state), {value, lastInteraction: 0});
    assert.equal(left.resumes().at(-1), "faceToFace");
    assert.ok(!right.resumes().includes("faceToFace"));
    // Even a partner whose own glance is still on cooldown receives event 24.
    right.state.attention.noticed.set(left.room, right.state.attention.clock);
    const shown = [[], []];
    for (let tick = 0; tick < 16; tick++) {
      shown[1].push(...right.update());
      shown[0].push(...left.update());
    }
    for (const [i, baby, partner] of [[0, left, right], [1, right, left]]) {
      assert.equal(baby.resumes().filter(name => name === "faceToFace").length, 1);
      assert.ok(shown[i].includes(`greet-${gesture}-0`), shown[i].join(", "));
      assert.deepEqual(baby.state.relations.get(partner.state), {value, lastInteraction: 142});
      assert.ok(baby.looks().some(([kind, point]) => kind === "follow" && point?.[0] === (i ? 480 : 530)));
    }
  }
});

test("the first meeting copies an existing impression and ends if the partner is lifted", () => {
  const [left, right] = firstMeeting(20, 0);
  left.update();
  assert.equal(left.state.relations.get(right.state).value, 0);
  assert.deepEqual(right.state.relations.get(left.state), {value: 0, lastInteraction: 12});
  for (let tick = 0; tick < 12; tick++) {
    right.update();
    left.update();
  }
  assert.equal(right.resumes().at(-1), "faceToFace");
  let grabbed = false;
  right.pointer("pointerdown", 530, 650, {stopImmediatePropagation() { grabbed = true; }});
  assert.equal(grabbed, true);
  left.update();
  assert.notEqual(left.resumes().at(-1), "faceToFace");
  assert.equal(left.state.relations.get(right.state).value, 0);
});

function familiarPair(draw, elapsed, lastInteraction = 142, sessionStart) {
  let seconds = 142;
  const [left, right] = firstMeeting(draw, undefined, () => seconds * 1000, sessionStart);
  left.state.relations.set(right.state, {value: 100, lastInteraction});
  right.state.relations.set(left.state, {value: 0, lastInteraction});
  // The reply should not need a second glance at the sender.
  right.state.attention.noticed.set(left.room, Infinity);
  seconds += elapsed;
  return [left, right];
}

test("a meeting before launch gets an introduction again with each baby's saved opinion", () => {
  const [left, right] = familiarPair(99, 0, 141);
  left.update();
  assert.ok(right.updates(12).flat().includes("greet-407-0"));
  assert.ok(left.updates(12).flat().includes("greet-403-0"));
  assert.deepEqual(left.state.relations.get(right.state), {value: 100, lastInteraction: 142});
  assert.deepEqual(right.state.relations.get(left.state), {value: 0, lastInteraction: 142});
});

test("a group change after a greeting keeps the wait and the familiar approach", () => {
  // The first page opened at 100, the babies met at 140 and the next page opened at 142.
  for (const [draw, elapsed] of [[3, 43], [4, 44]]) {
    const [left, right] = familiarPair(draw, elapsed, 140, 100);
    left.update();
    right.update();
    assert.ok(!left.resumes().includes("faceToFace"));
    assert.ok(!right.resumes().includes("faceToFace"));
  }
  const [left, right] = familiarPair(3, 44, 140, 100);
  left.update();
  assert.ok(right.updates(12).flat().includes("greet-534-0"));
  assert.ok(left.updates(12).flat().includes("greet-46-0"));
});

test("another meeting needs over 45 seconds and a draw below four before the familiar gestures", () => {
  for (const [draw, elapsed] of [[3, 45], [4, 46]]) {
    const [left, right] = familiarPair(draw, elapsed);
    left.update();
    right.update();
    assert.ok(!left.resumes().includes("faceToFace"));
    assert.ok(!right.resumes().includes("faceToFace"));
  }
  const [left, right] = familiarPair(3, 46);
  left.update();
  assert.equal(left.resumes().at(-1), "faceToFace");
  assert.ok(!right.resumes().includes("faceToFace"));
  assert.ok(right.updates(12).flat().includes("greet-534-0"));
  assert.ok(left.updates(12).flat().includes("greet-46-0"));
  assert.deepEqual(left.state.relations.get(right.state), {value: 100, lastInteraction: 188});
  assert.deepEqual(right.state.relations.get(left.state), {value: 0, lastInteraction: 188});
});

test("a partner who leaves before the familiar reply cannot start it", () => {
  const [left, right] = familiarPair(3, 46);
  left.update();
  left.room.setAttribute("display", "none");
  right.update();
  assert.ok(!right.resumes().includes("faceToFace"));
  assert.equal(right.state.relations.get(left.state).lastInteraction, 142);
});

function tickledGroup(draw, opinions, ledge) {
  const options = {entry: "24,24", sit: 3, crawl: true, live: true, spins: true, walk: true,
                   glance: true, greetings: true, voice: true, now: () => 142_000};
  const first = idleBaby({...options, words: Array(480).fill(0), tickle: true, poop: true});
  if (ledge === "crib") first.scene.dataset.cribLedges = "715,0,880,250,785,285,2";
  if (ledge === "couch") first.scene.dataset.couch = "100,120,290,300,195,275,-26";
  const group = [first, ...opinions.map(() => idleBaby({...options, words: Array(480).fill(0), cry: true, shared: first}))];
  for (const [i, baby] of group.entries()) {
    unmindful(baby.state);
    baby.state.emotions = null;
    for (const peer of group) if (peer !== baby) baby.state.attention.noticed.set(peer.room, Infinity);
    if (i && opinions[i - 1] !== undefined) {
      baby.state.relations.set(first.state, {value: opinions[i - 1], lastInteraction: 142});
      first.state.relations.set(baby.state, {value: 100, lastInteraction: 142});
    }
    baby.moveTo(480 + i * 50, 650);
    baby.entered();
    if (i) {
      // The entry's follow-up keeps automatic looks off. Let the listeners finish it.
      baby.updates(14);
      assert.equal(baby.resumes().at(-1), "babble");
      if (ledge) {
        const [x, y] = ledge === "crib" ? [800, 200] : [195, 250];
        baby.state.voice.wait = 100;
        baby.pointer("pointerdown", 530, 650, {stopImmediatePropagation() {}});
        baby.pointer("pointermove", x, y);
        baby.pointer("pointerup", x, y);
        baby.updates(3);
        assert.equal(baby.resumes().at(-1), ledge === "crib" ? "inCrib" : "sitOnCouch");
      }
      baby.looks();
      baby.voices();
    }
    baby.words.fill((i ? draw : 99) * 4);
  }
  first.scene.closest = () => null;
  first.pointer("pointerdown", 390, 650, {target: first.scene, buttons: 1});
  first.pointer("pointermove", 480, 650, {target: first.scene, buttons: 1});
  return group;
}

test("a tickle can make both playmates turn to the player and answer with their own voices", () => {
  const [first, second, third] = tickledGroup(19, [100, 0]);
  first.update();
  assert.equal(first.sent("tickled").length, 1);
  for (const [baby, sound] of [[second, 23], [third, 118]]) {
    baby.update();
    assert.ok(baby.looks().some(([kind]) => kind === "earCock"));
    assert.equal(baby.state.attention.to, "player");
    assert.deepEqual([baby.state.voice.token, baby.state.voice.drama], [sound, 1]);
    assert.ok(!baby.resumes().includes("faceToFace"));
    baby.words.fill(20 * 4);
    baby.update();
    assert.equal(baby.state.voice.token, -1);
    assert.deepEqual(baby.voices(), []);
    baby.update(); // The first variant plays its sound on layer frame 1.
    assert.deepEqual(baby.voices(), [sound + "a"]);
  }
});

test("a tickled playmate gets an answer from the crib or couch without making the listener get up", () => {
  // On the floor this draw would start a face-to-face gesture. Priority 100 skips the draw.
  for (const [ledge, opinion, sound] of [["crib", 100, 23], ["couch", 0, 118]]) {
    const [first, listener] = tickledGroup(20, [opinion], ledge);
    first.update();
    assert.equal(first.sent("tickled").length, 1);
    listener.update();
    assert.ok(listener.looks().some(([kind]) => kind === "earCock"));
    assert.equal(listener.state.voice.token, sound);
    listener.updates(2);
    assert.deepEqual(listener.voices(), [sound + "a"]);
    assert.equal(listener.resumes().at(-1), ledge === "crib" ? "inCrib" : "sitOnCouch");
  }
});

test("a glance from the couch makes an impression without making the observer stand up", () => {
  const [first, listener] = tickledGroup(74, [undefined], "couch");
  // Only the observer updates. No tickle has been sent.
  first.moveTo(200, 375);
  listener.state.attention.noticed.delete(first.room);
  listener.update();
  assert.equal(listener.state.attention.to, first.room);
  assert.deepEqual(listener.state.relations.get(first.state), {value: 100, lastInteraction: 0});
  assert.deepEqual(first.state.relations.get(listener.state), {value: 100, lastInteraction: 0});
  assert.equal(listener.resumes().at(-1), "sitOnCouch");
  assert.equal(first.sent("tickled").length, 0);
});

function pillowVisit(kind = "white-pillow", tickle = false) {
  const toys = [], options = {entry: "24,24", sit: 3, crawl: true, live: true, spins: true, walk: true,
                              glance: true, greetings: true, now: () => 142_000};
  const visitor = idleBaby({...options, toys, tickle, voice: tickle, poop: tickle, words: Array(700).fill(tickle ? 0 : 296)});
  const seated = idleBaby({...options, shared: visitor, pillow: true, voice: true, cry: true, instrument: true,
                           words: Array(1000).fill(0)});
  for (const [baby, other, x] of [[visitor, seated, 480], [seated, visitor, 530]]) {
    unmindful(baby.state);
    baby.state.emotions = null;
    baby.state.attention.noticed.set(other.room, Infinity);
    baby.moveTo(x, 650);
    baby.entered();
  }
  seated.updates(14);
  seated.state.voice.wait = 200;
  seated.words.fill(296);
  const {pillow, takeSeat} = placeOnPillow(seated, visitor, toys, kind, 530, 650);
  seated.voices();
  seated.looks();
  return {visitor, seated, pillow, takeSeat};
}

function placeOnPillow(seated, visitor, toys, kind, x, y) {
  const pillow = movableToy(x, y + 25, 100);
  Object.assign(pillow.dataset, {toyKind: kind, drawRect: "-50,-20,50,20"});
  pillow.id = kind;
  toys.push(pillow);
  for (const baby of [seated, visitor]) baby?.state.attention.noticed.set(pillow, Infinity);
  function takeSeat() {
    seated.moveTo(x, y);
    seated.pointer("pointerdown", x, y, {stopImmediatePropagation() {}});
    assert.equal(seated.href(), "#held-reference-0");
    seated.pointer("pointermove", x, y - 10);
    seated.pointer("pointerup", x, y - 10);
    assert.equal(seated.href(), "#landing-0");
    seated.updates(27);
    assert.equal(seated.resumes().at(-1), "onPillow");
  }
  takeSeat();
  return {pillow, takeSeat};
}

function pillowCare(kind, y = 650, {suckle, seeking, music, standing} = {}) {
  const toys = [];
  const baby = idleBaby({toys, entry: "24,24", crawl: true, live: true, spins: true, walk: true,
                         greetings: true, pillow: true, voice: true, cry: true, poop: true, sleep: true, suckle, seeking,
                         music, standing, stored: {energy: "50"}, words: Array(1200).fill(0)});
  unmindful(baby.state);
  baby.state.emotions = null;
  baby.state.voice.wait = 200;
  baby.state.diaper = {status: 0, time: 0, countdown: 5000, block: 140};
  baby.moveTo(500, y);
  baby.entered();
  baby.words.fill(296);
  const {pillow} = placeOnPillow(baby, null, toys, kind, 500, y);
  baby.state.diaper.block = 0;
  return {baby, pillow, toys};
}

function pillowRequest(kind, concept) {
  const seated = pillowCare(kind, 650, {seeking: true});
  if (concept !== undefined) seated.baby.state.want = {concept, strength: 50, start: seated.baby.state.ticks};
  // The ordinary search passes at 14 percent. Draw 451 passes the request's
  // 50 percent cutoff and then the other three goals' total weight of 450.
  seated.baby.words.fill(1804);
  seated.baby.words.unshift(14 * 4);
  seated.baby.update();
  assert.deepEqual(seated.baby.resumes().slice(-2), ["onPillow", "wantAndSeekSprite"]);
  return seated;
}

test("a baby can ask to be picked up on either pillow and a lift answers the request", () => {
  for (const kind of ["white-pillow", "blue-pillow"]) {
    const {baby} = pillowRequest(kind);
    assert.equal(baby.state.want.concept, 31);
    assert.equal(baby.state.dramaEight.length, 1);
    const shown = baby.updates(10).flat();
    assert.ok(shown.some(id => id.startsWith("bath-294-")), shown.join(", "));
    baby.pointer("pointerdown", 500, 650, {stopImmediatePropagation() {}});
    assert.equal(baby.href(), "#held-reference-0");
    assert.equal(baby.state.want, null);
    assert.equal(baby.state.dramaFive.length, 1);
  }
});

test("a baby asking for a ball on a pillow can spot it and go to play", () => {
  const {baby, toys} = pillowRequest("white-pillow", 88);
  assert.equal(baby.state.want.concept, 88);
  assert.deepEqual(baby.state.dramaEight, []);
  const toy = movableToy(700, 650);
  toy.dataset.toyKind = "star-ball";
  baby.state.attention.noticed.set(toy, Infinity);
  toys.push(toy);
  for (let i = 0; i < 40 && baby.resumes().at(-1) === "wantAndSeekSprite"; i++) baby.update();
  assert.equal(baby.state.dramaFive.length, 1);
  assert.equal(baby.resumes().at(-1), "playWithSprite");
});

test("a baby can return to the pillow after an unanswered request", () => {
  const {baby, pillow} = pillowRequest("blue-pillow");
  // Finish each repetition at the first chance, then keep the sit going.
  baby.words.fill(396);
  baby.updates(80);
  assert.equal(baby.state.dramaFive.length, 1);
  assert.equal(baby.href(), "#idle-sit-0");
  baby.looks();
  pillow.setAttribute("transform", "translate(511 675)");
  baby.update();
  assert.deepEqual(baby.looks().at(-1), ["user"]);
  assert.equal(baby.sent("toy-used").length, 1);
});

test("the ordinary search can miss a pillow request and cannot start one during a nap", () => {
  for (const sleepy of [false, true]) {
    const {baby} = pillowCare("white-pillow", 650, {seeking: true});
    if (sleepy) {
      baby.nodes["babyz-storage"].dataset.energy = "9";
      baby.update();
      baby.words.fill(0);
      for (let i = 0; i < 18 && baby.href() !== "#crib-yawn-0"; i++) baby.update();
      assert.equal(baby.href(), "#crib-yawn-0");
      baby.state.diaper.block = 0;
    }
    baby.words.fill(1804);
    baby.words.unshift((sleepy ? 14 : 15) * 4);
    baby.update();
    assert.equal(baby.resumes().at(-1), sleepy ? "sleep" : "onPillow");
    assert.equal(baby.state.want, null);
  }
});

test("a baby can start standing practice on a pillow and earn the next stage", () => {
  for (const [kind, stage, draw] of [["white-pillow", 3, 50], ["blue-pillow", 4, 49],
                                      ["white-pillow", 4, 50], ["blue-pillow", 4, 50]]) {
    const {baby} = pillowCare(kind, 650, {standing: true});
    baby.state.development[0] = stage;
    // Ordinary search, standing chance, urgency and a draw just past the 450
    // for the other goals. Repeated 40 percent draws choose the first fall.
    baby.words.fill(160);
    baby.words.unshift(14 * 4, draw * 4, 0, 451 * 4);
    baby.update();
    if (stage < 4 || draw < 50) {
      assert.equal(baby.resumes().at(-1), "onPillow");
      assert.deepEqual(baby.sent("development"), []);
      continue;
    }
    assert.deepEqual(baby.resumes().slice(-2), ["onPillow", "tryToStandAndWalk"]);
    untilPractice(baby, "stand-470-0-1");
    assert.deepEqual(baby.sent("development"), []);
    baby.words.unshift(14 * 4);
    baby.update();
    assert.equal(baby.sent("development")[0].stages[0], 5);
  }
});

test("a baby can dance from a pillow and only a record start cancels the sit", () => {
  for (const event of [13, 17]) {
    const {baby, pillow} = pillowCare(event === 13 ? "white-pillow" : "blue-pillow", 650, {music: true});
    baby.state.diaper.block = 140;
    let playing = true, heard = 0;
    const player = {type: 47, concept: 104, rect: [480, 670, 520, 710], playing: () => playing,
                    style: () => { heard++; return 1; }};
    // The reaction wins over playing with the body of the Record Player.
    baby.words.unshift(400);
    baby.binding.pushed({event, at: [500, 690], sprite: player});
    for (let i = 0; i < 14 && !heard; i++) baby.update();
    assert.equal(heard, 1);
    assert.deepEqual(baby.resumes().slice(-2), ["onPillow", "reactToMusic"]);
    // Start the dance, then end the recording at the 14-update music check.
    baby.state.ticks = 40;
    baby.update();
    playing = false;
    baby.updates(14);
    if (event === 17) {
      assert.ok(!["onPillow", "reactToMusic"].includes(baby.resumes().at(-1)));
      continue;
    }
    assert.equal(baby.href(), "#idle-sit-0");
    baby.looks();
    pillow.setAttribute("transform", "translate(511 675)");
    baby.update();
    assert.deepEqual(baby.looks().at(-1), ["user"]);
  }
});

test("a pillow nap interrupts the sit below ten energy and waits at ten", () => {
  for (const [kind, energy] of [["white-pillow", 9], ["blue-pillow", 10]]) {
    const {baby} = pillowCare(kind);
    baby.nodes["babyz-storage"].dataset.energy = String(energy);
    baby.update();
    assert.equal(baby.state.diaper.block, 140);
    assert.equal(baby.resumes().at(-1), energy < 10 ? "sleep" : "onPillow");
    // Finish a waiting sit, then yawn on the first pass through action 566.
    baby.words.fill(0);
    for (let i = 0; i < 18 && baby.href() !== "#crib-yawn-0"; i++) baby.update();
    assert.equal(baby.href(), "#crib-yawn-0");
    assert.deepEqual(baby.resumes().slice(-2), ["onPillow", "sleep"]);
    assert.equal(baby.sent("toy-used").length, 1);
  }
});

test("a baby sitting on a pillow can bump a ball on the fourth room update but leaves it still during a nap", () => {
  for (const nap of [false, true]) {
    const {baby, pillow, toys} = pillowCare("white-pillow");
    if (nap) {
      baby.nodes["crib-lie-tummy-0"] = baby.nodes["crib-sit-0"];
      baby.nodes["crib-sleep-tummy-0"] = baby.nodes["crib-sit-0"];
      baby.nodes["babyz-storage"].dataset.energy = "9";
      for (let i = 0; i < 25 && baby.href() !== "#crib-sleep-tummy-0"; i++) baby.update();
      assert.equal(baby.href(), "#crib-sleep-tummy-0");
    }
    // Give both poses the same reach and let the house clock reach frame 60.
    for (const id of ["idle-sit-0", "crib-sit-0"]) baby.nodes[id].dataset.paws = "-5,-20 5,-20 -5,0 5,0";
    baby.state.awayTicks = 60 - baby.state.developmentTicks;
    const ball = roomToy("near", "star-ball", 505, 645);
    baby.state.attention.noticed.set(ball, Infinity);
    toys.push(ball);
    baby.updates(3);
    assert.deepEqual(baby.sent("toy-nudge"), []);
    assert.deepEqual(baby.sent("toy-used"), [{toy: pillow.id, room: true}]);
    baby.update();
    assert.equal(baby.resumes().at(-1), nap ? "sleep" : "onPillow");
    assert.deepEqual(baby.sent("toy-nudge").map(event => event.toy), nap ? [] : [ball.id]);
    // The 74 percent draw uses the ball after the nudge. The pillow's first use came from the landing.
    assert.deepEqual(baby.sent("toy-used").slice(1), nap ? [] : [{toy: ball.id, room: true}]);
  }
});

test("putting the pillow in the chest can interrupt a sit without waiting for a movement check", () => {
  for (const same of [true, false]) {
    const {baby, pillow, toys} = pillowCare("blue-pillow");
    const stored = same ? toys.pop() : movableToy(700, 650);
    stored.dataset.chestSlot = "1";
    baby.state.diaper.block = 140;
    // Draw 52 cancels a matching goal but keeps an ordinary sit going at the 50 percent check.
    baby.words.fill(208);
    baby.binding.pushed({event: 1, toy: stored, fromHand: true});
    baby.update();
    assert.equal(baby.resumes().at(-1) === "onPillow", !same);
    assert.equal(toys.includes(pillow), !same);
  }
});

test("a due diaper interrupts a pillow sit and the baby can resume it after soiling", () => {
  const {baby, pillow} = pillowCare("blue-pillow");
  baby.state.diaper.countdown = 1;
  baby.update();
  assert.equal(baby.resumes().at(-1), "poop");
  // The 74 percent draws finish the effort after three seconds and keep the sit going.
  baby.updates(100);
  assert.deepEqual(baby.diapers(), [1]);
  // The pillow uses the ordinary sit. Moving it eleven pixels tests that
  // the baby has returned to state 32 and is watching its center again.
  assert.equal(baby.href(), "#idle-sit-0");
  baby.looks();
  pillow.setAttribute("transform", "translate(511 675)");
  baby.update();
  assert.deepEqual(baby.looks().at(-1), ["user"]);
  assert.equal(baby.sent("toy-used").length, 1);
});

test("an urgent cry can break a pillow sit at either care check", () => {
  for (const [periodic, offset] of [[false, 0], [true, 0], [true, 7]]) {
    const {baby} = pillowCare("white-pillow");
    // Time in another room advances the shell's 70-frame search, not the sit on the pillow.
    if (periodic) {
      baby.state.minuteOffset = offset;
      baby.state.awayTicks = 69 - offset - baby.state.developmentTicks;
      baby.state.diaper.block = 20;
    }
    baby.state.voice.cry = cryingState({start: baby.state.ticks}).voice.cry;
    baby.update();
    assert.equal(baby.state.diaper.block, periodic ? 19 : 140);
    assert.equal(baby.resumes().at(-1), "cry");
  }
});

test("a pillow at the front of the room keeps the sleep and diaper checks outside the inset", () => {
  const {baby} = pillowCare("white-pillow", 715);
  baby.state.diaper.countdown = 1;
  baby.nodes["babyz-storage"].dataset.energy = "9";
  baby.update();
  assert.equal(baby.state.diaper.countdown, 0);
  assert.equal(baby.state.diaper.block, 140);
  assert.equal(baby.resumes().at(-1), "onPillow");
});

test("a pillow visitor greets now and gets an answer after the sit", () => {
  for (const kind of ["white-pillow", "blue-pillow"]) {
    const {visitor, seated} = pillowVisit(kind);
    visitor.state.attention.noticed.delete(seated.room);
    assert.ok(visitor.updates(16).flat().includes("greet-403-0"));
    seated.updates(24);
    assert.equal(seated.resumes().at(-1), "onPillow");
    assert.deepEqual(seated.state.relations.get(visitor.state), {value: 100, lastInteraction: 0});
    seated.words.fill(0);
    const shown = seated.updates(38).flat();
    assert.ok(shown.includes("greet-403-0"), shown.join(", "));
    assert.equal(seated.state.relations.get(visitor.state).lastInteraction, 142);
    assert.equal(seated.resumes().filter(name => name === "faceToFace").length, 1);
  }
});

test("the last glance from a moved pillow can still invite a visitor", () => {
  const {visitor, seated, pillow} = pillowVisit();
  seated.state.attention.noticed.delete(visitor.room);
  pillow.setAttribute("transform", "translate(541 675)");
  seated.words.fill(0);
  seated.update();
  assert.ok(visitor.updates(16).flat().includes("greet-403-0"));
  assert.ok(seated.updates(16).flat().includes("greet-403-0"));
  assert.equal(seated.sent("toy-used").length, 1);
});

test("lifting a baby and putting it back on the pillow cancels the old invitation", () => {
  const {visitor, seated, takeSeat} = pillowVisit();
  seated.state.attention.noticed.delete(visitor.room);
  seated.update();
  assert.equal(visitor.state.relations.get(seated.state).value, 100);
  seated.state.attention.noticed.set(visitor.room, Infinity);
  takeSeat();
  assert.equal(seated.sent("toy-used").length, 2);
  visitor.update();
  assert.ok(!visitor.resumes().includes("faceToFace"));
  seated.words.fill(0);
  seated.updates(38);
  assert.ok(!seated.resumes().includes("faceToFace"));
});

test("a visitor who leaves before a pillow sit ends gets no gesture", () => {
  const {visitor, seated} = pillowVisit();
  visitor.state.attention.noticed.delete(seated.room);
  visitor.update();
  seated.update();
  visitor.room.setAttribute("display", "none");
  seated.words.fill(0);
  assert.ok(!seated.updates(44).flat().some(frame => frame.startsWith("greet-")));
  assert.equal(seated.state.relations.get(visitor.state).lastInteraction, 0);
});

test("a first note introduces the musician to the baby on the pillow before any music goal", () => {
  for (const event of [13, 17]) {
    const {visitor, seated} = pillowVisit("blue-pillow");
    const toy = roomToy("piano", "floor-piano", 500, 720);
    seated.binding.pushed({event, toy, sprite: {type: 37, kind: 6, noisy: 100, toy}, musician: visitor.room});
    visitor.update();
    assert.equal(visitor.resumes().at(-1), "faceToFace");
    seated.updates(6);
    assert.equal(seated.resumes().at(-1), "onPillow");
    seated.words.fill(0);
    assert.ok(seated.updates(38).flat().includes("greet-403-0"));
    assert.ok(!seated.resumes().includes("playMusic"));
  }
});

function tickleVisitor(visitor) {
  visitor.words.fill(396);
  visitor.scene.closest = () => null;
  visitor.pointer("pointerdown", 390, 650, {target: visitor.scene, buttons: 1});
  visitor.pointer("pointermove", 480, 650, {target: visitor.scene, buttons: 1});
  visitor.update();
  assert.equal(visitor.sent("tickled").length, 1);
}

test("a tickled stranger gets an introduction only after the pillow sit ends", () => {
  const {visitor, seated} = pillowVisit("blue-pillow", true);
  tickleVisitor(visitor);
  seated.updates(12);
  assert.equal(seated.state.relations.get(visitor.state).value, 100);
  assert.equal(seated.resumes().at(-1), "onPillow");
  seated.words.fill(0);
  assert.ok(seated.updates(38).flat().includes("greet-403-0"));
});

test("a tickled playmate can draw a sound from the pillow or interrupt the sit for a familiar gesture", () => {
  for (const draw of [19, 20]) {
    const {visitor, seated, pillow} = pillowVisit("white-pillow", true);
    seated.state.relations.set(visitor.state, {value: 100, lastInteraction: 142});
    visitor.state.relations.set(seated.state, {value: 100, lastInteraction: 142});
    tickleVisitor(visitor);
    seated.words.fill(draw * 4);
    seated.update();
    if (draw === 19) {
      assert.equal(seated.state.voice.token, 23);
      assert.ok(seated.looks().some(([kind]) => kind === "earCock"));
      assert.equal(seated.resumes().at(-1), "onPillow");
    } else {
      assert.equal(seated.resumes().at(-1), "faceToFace");
      assert.ok(seated.updates(16).flat().includes("greet-46-0"));
      // Re-enter the sit at the new center after the visitor leaves. Only a second move interrupts it.
      pillow.setAttribute("transform", "translate(541 675)");
      visitor.room.setAttribute("display", "none");
      seated.words.fill(296);
      seated.updates(24);
      assert.equal(seated.resumes().at(-1), "faceToFace");
      pillow.setAttribute("transform", "translate(552 675)");
      seated.words.fill(0);
      seated.updates(3);
      assert.equal(seated.resumes().at(-1), "babble");
      assert.equal(seated.sent("toy-used").length, 1);
    }
  }
});

const visitGoal = {crib: "inCrib", couch: "sitOnCouch", table: "changingTable"};

function addVisitLedge(visitor, ledge, x, y) {
  const field = {crib: "cribLedges", couch: "couch", table: "changingTable"}[ledge];
  visitor.scene.dataset[field] = `450,100,620,320,${x},${y + 5},2`;
}

function placeOnVisitLedge(baby, ledge, x, y) {
  if (baby.state.voice) baby.state.voice.wait = 100;
  baby.moveTo(x, y);
  baby.pointer("pointerdown", x, y, {stopImmediatePropagation() {}});
  assert.equal(baby.href(), "#held-reference-0");
  baby.pointer("pointermove", 530, 250);
  baby.pointer("pointerup", 530, 250);
  baby.updates(ledge === "table" ? 16 : 3);
  assert.equal(baby.resumes().at(-1), visitGoal[ledge]);
}

function ledgeVisit(ledge, y = 650, instrument = false) {
  let seconds = 142;
  const options = {entry: "24,24", sit: 3, crawl: true, live: true, spins: true, walk: true,
                   glance: true, greetings: true, instrument, now: () => seconds * 1000};
  const visitor = idleBaby({...options, words: Array(640).fill(296)});
  addVisitLedge(visitor, ledge, 530, y);
  const seated = idleBaby({...options, shared: visitor, voice: true, cry: true, words: Array(640).fill(0)});
  for (const [baby, other, x] of [[visitor, seated, 480], [seated, visitor, 530]]) {
    unmindful(baby.state);
    baby.state.attention.noticed.set(other.room, Infinity);
    baby.moveTo(x, 650);
    baby.entered();
  }
  seated.updates(14);
  placeOnVisitLedge(seated, ledge, 530, 650);
  return {visitor, seated, sleep() {
    // Age the crib list out of the room, then let the crib take up its asleep status.
    seated.nodes["crib-sleep-tummy-0"] = seated.nodes["crib-sit-0"];
    seated.nodes["crib-stir-tummy-0"] = seated.nodes["crib-sit-0"];
    assert.equal(seated.binding.staysBehind(), true);
    seconds += 660;
    seated.state.awayTicks = 21;
    seated.words.unshift(0, 0, 0, 200, 0, 0, 0, 0, 200);
    seated.update();
    seated.binding.resume();
    seated.update();
    assert.equal(seated.href(), "#crib-sleep-tummy-0");
  }};
}

test("a floor visitor can greet an awake playmate on a low ledge without an answer", () => {
  for (const ledge of ["crib", "couch", "table"]) {
    const {visitor, seated} = ledgeVisit(ledge);
    visitor.state.attention.noticed.delete(seated.room);
    const shown = visitor.updates(16).flat();
    assert.ok(shown.includes("greet-403-0"), shown.join(", "));
    assert.equal(visitor.resumes().at(-1), "faceToFace");
    assert.deepEqual(visitor.state.relations.get(seated.state), {value: 100, lastInteraction: 142});
    assert.deepEqual(seated.state.relations.get(visitor.state), {value: 100, lastInteraction: 0});
    seated.updates(3);
    assert.equal(seated.resumes().at(-1), visitGoal[ledge]);
    assert.ok(!seated.resumes().includes("faceToFace"));
  }
});

test("lifting a baby from the changing table withdraws its invitation before the playmate answers", () => {
  for (const lift of [false, true]) {
    const {visitor, seated} = ledgeVisit("table");
    seated.state.attention.noticed.delete(visitor.room);
    seated.update();
    assert.ok(visitor.state.relations.has(seated.state));
    assert.equal(seated.resumes().at(-1), "changingTable");
    if (lift) {
      seated.pointer("pointerdown", 530, 650, {stopImmediatePropagation() {}});
      assert.equal(seated.href(), "#held-reference-0");
    }
    visitor.update();
    assert.equal(visitor.resumes().includes("faceToFace"), !lift);
  }
});

test("a raised crib invites a floor visitor who leaves if that baby is lifted or hidden", () => {
  for (const lift of [false, true]) {
    const {visitor, seated} = ledgeVisit("crib", 440);
    seated.state.attention.noticed.delete(visitor.room);
    seated.update();
    visitor.update();
    assert.equal(visitor.resumes().at(-1), "faceToFace");
    assert.equal(seated.resumes().at(-1), "inCrib");
    if (lift) seated.pointer("pointerdown", 530, 440, {stopImmediatePropagation() {}});
    else seated.room.setAttribute("display", "none");
    visitor.update();
    assert.notEqual(visitor.resumes().at(-1), "faceToFace");
    assert.equal(visitor.state.relations.get(seated.state).lastInteraction, 0);
  }
});

test("a floor visitor waits below a raised crib and can leave without recording a gesture", () => {
  // The crib baby's rectangle ends at y 597, just above the horizon at y 600.
  const {visitor, seated} = ledgeVisit("crib", 580);
  visitor.moveTo(530, 625);
  visitor.state.attention.noticed.delete(seated.room);
  visitor.update();
  assert.equal(visitor.resumes().at(-1), "faceToFace");
  visitor.state.attention.noticed.set(seated.room, Infinity);
  visitor.words.fill(0);
  const shown = visitor.updates(32).flat();
  assert.ok(!shown.some(frame => frame.startsWith("greet-")), shown.join(", "));
  assert.notEqual(visitor.resumes().at(-1), "faceToFace");
  assert.equal(visitor.state.relations.get(seated.state).lastInteraction, 0);
});

test("a couch invitation keeps the sender's identity when a nearer playmate is in view", () => {
  const {visitor, seated} = ledgeVisit("couch");
  const nearer = idleBaby({shared: visitor, entry: "24,24", crawl: true, greetings: true, words: Array(400).fill(0)});
  nearer.moveTo(500, 650);
  nearer.entered();
  visitor.state.attention.noticed.set(nearer.room, Infinity);
  seated.state.attention.noticed.delete(visitor.room);
  seated.update();
  assert.ok(visitor.updates(16).flat().includes("greet-403-0"));
  assert.ok(visitor.looks().some(([kind, point]) => kind === "follow" && point?.[0] === 530));
  assert.equal(visitor.state.relations.get(seated.state).lastInteraction, 142);
  assert.ok(!visitor.state.relations.has(nearer.state));
});

test("a sleeping baby in the crib cannot start a visit or keep a pending invitation", () => {
  for (const invited of [true, false]) {
    const {visitor, seated, sleep} = ledgeVisit("crib");
    if (invited) {
      seated.state.attention.noticed.delete(visitor.room);
      seated.update();
      assert.ok(visitor.state.relations.has(seated.state));
    }
    sleep();
    visitor.state.attention.noticed.delete(seated.room);
    visitor.update();
    assert.ok(!visitor.resumes().includes("faceToFace"));
    assert.equal(visitor.state.relations.has(seated.state), invited);
  }
});

test("a first tickle makes a shared impression without taking a stranger out of the crib", () => {
  const [first, listener] = tickledGroup(75, [undefined], "crib");
  first.update();
  listener.update();
  assert.deepEqual(listener.state.relations.get(first.state), {value: 0, lastInteraction: 0});
  assert.deepEqual(first.state.relations.get(listener.state), {value: 0, lastInteraction: 0});
  assert.equal(listener.state.voice.token, -1);
  assert.equal(listener.resumes().at(-1), "inCrib");
});

test("at twenty a tickled playmate draws a familiar gesture without a second glance or a reply", () => {
  for (const [value, gesture] of [[100, 46], [0, 534]]) {
    const [first, second] = tickledGroup(20, [value]);
    first.update();
    assert.ok(second.updates(16).flat().includes(`greet-${gesture}-0`));
    assert.equal(second.resumes().filter(goal => goal === "faceToFace").length, 1);
    first.update();
    assert.ok(!first.resumes().includes("faceToFace"));
  }
});

test("a first tickle introduces strangers and a partner who leaves before the event gets no answer", () => {
  const [first, second] = tickledGroup(19, [undefined]);
  first.update();
  assert.ok(second.updates(16).flat().includes("greet-403-0"));
  assert.equal(first.state.relations.get(second.state).value, 100);
  const [leaving, other] = tickledGroup(19, [100]);
  leaving.update();
  leaving.room.setAttribute("display", "none");
  other.update();
  assert.equal(other.state.voice.token, -1);
  assert.ok(!other.looks().some(([kind]) => kind === "earCock"));
});

test("later tickle updates repeat the call only below one percent", () => {
  const [first, second] = tickledGroup(19, [100]);
  second.room.setAttribute("display", "none");
  first.update();
  second.room.removeAttribute("display");
  first.words.fill(4);
  first.update();
  second.update();
  assert.equal(second.state.voice.token, -1);
  first.words.fill(0);
  first.update();
  second.update();
  assert.equal(second.state.voice.token, 23);
});

function collectingBaby({toy = movableToy(500, 690, 99), stage = 7, energy = 25, draw = 225, held = false} = {}) {
  const baby = idleBaby({entry: "24,24", sit: 3, crawl: true, live: true, spins: true, walk: true,
                         play: true, hold: true, carry: true, greetings: true, toys: toy.dataset.toyKind ? [toy] : [],
                         stored: {development: `1,0,0,${stage}`, energy: String(energy)}, words: Array(640).fill(0)});
  unmindful(baby.state);
  baby.state.emotions = null;
  if (toy.dataset.toyKind) baby.nodes[toy.id] = toy;
  else showFeedingObjects(baby, toy);
  if (held) baby.handTakes(toy.id);
  baby.moveTo(500, 650);
  // GetHaulToPoint picks (780,650). The ordinary draw passes Babble at 201.
  baby.words.fill(draw * 4);
  baby.words.unshift(680 * 4, 25 * 4);
  baby.entered();
  return baby;
}

test("gathering toys enters the ordinary draw after Babble at grasp 7 and energy 25", () => {
  for (const [draw, goal] of [[200, "babble"], [201, "hoardSprites"], [250, "hoardSprites"], [251, "idle"]]) {
    assert.equal(collectingBaby({draw}).resumes()[0], goal);
  }
  const taken = movableToy(500, 690);
  taken.dataset.babyHolder = "playmate1-";
  for (const options of [{stage: 6}, {energy: 24}, {toy: movableToy(500, 690, 100)}, {held: true}, {toy: taken},
                         {toy: movableToy(680, 650)}, {toy: movableToy(680, 660)}]) {
    assert.notEqual(collectingBaby(options).resumes()[0], "hoardSprites");
  }
  assert.equal(collectingBaby({toy: movableToy(680, 661)}).resumes()[0], "hoardSprites");
});

test("a baby at grasp 7 can gather a small toy from the hand and carry it to the pile", () => {
  for (const [stage, size, x, y] of [[6, 99, 500, 690], [7, 100, 500, 690], [7, 99, 680, 650], [7, 99, 500, 690]]) {
    const toy = movableToy(x, y, size);
    toy.babyzGrip = {held: true};
    const baby = collectingBaby({toy, stage, held: true});
    if (stage < 7 || size === 100 || x === 680) {
      assert.notEqual(baby.resumes()[0], "hoardSprites");
      assert.equal(baby.scene.dataset.heldToy, toy.id);
      continue;
    }
    assert.equal(baby.resumes()[0], "hoardSprites");
    for (let i = 0; i < 64 && !baby.sent("toy-baby-drop").length; ++i) baby.update();
    assert.deepEqual(baby.sent("toy-baby-hold"), [{toy: toy.id, offered: true}]);
    assert.equal(baby.scene.dataset.heldToy, undefined);
    assert.deepEqual(baby.sent("toy-baby-drop"), [{toy: toy.id}]);
    const [, endX, endY] = /^translate\((\S+) (\S+)\)$/.exec(toy.getAttribute("transform")).map(Number);
    assert.ok(Math.round(Math.hypot(endX - 780, endY - 650)) <= 100);
  }
});

test("gathering a toy from the hand checks the reach and respects a new grip", () => {
  for (const change of ["move away", "drop", "grab again"]) {
    const toy = movableToy(500, 690);
    toy.babyzGrip = {held: true};
    const baby = collectingBaby({toy, held: true});
    assert.equal(baby.resumes()[0], "hoardSprites");
    if (change === "move away") {
      // Pull it beyond the baby's hand before cue 2 measures the distance.
      baby.updates(2);
      toy.setAttribute("transform", "translate(880 690)");
    } else {
      assert.ok(baby.updates(3).flat().includes("pick-247-2"));
      toy.babyzGrip.held = false;
      delete toy.babyzGrip;
      delete baby.scene.dataset.heldToy;
      if (change === "grab again") {
        baby.handTakes(toy.id);
        toy.babyzGrip = {held: true};
      }
    }
    baby.words.fill(0);
    baby.updates(5);
    if (change === "drop") {
      assert.deepEqual(baby.sent("toy-baby-hold"), [{toy: toy.id}]);
    } else {
      assert.deepEqual(baby.sent("toy-baby-hold"), [], change);
      assert.deepEqual(baby.sent("toy-used"), [], change);
      assert.equal(baby.scene.dataset.heldToy, toy.id);
    }
  }
});

test("the player or another baby taking a collection target during the reach keeps the toy", () => {
  for (const player of [true, false]) {
    const toy = movableToy(500, 690), baby = collectingBaby({toy});
    assert.equal(baby.resumes()[0], "hoardSprites");
    assert.ok(baby.updates(3).flat().includes("pick-247-2")); // Cue 2 has found a reachable toy.
    if (player) baby.handTakes(toy.id);
    else toy.dataset.babyHolder = "playmate1-";
    baby.words.fill(0);
    baby.updates(10);
    assert.deepEqual(baby.sent("toy-baby-hold"), []);
    assert.deepEqual(baby.sent("toy-baby-drop"), []);
    assert.equal(baby.resumes().at(-1), "babble");
    assert.equal(toy.getAttribute("transform"), "translate(500 690)");
  }
});

function movableDoll(x, y, doll = "Panda Bear", toyKind = "panda-bear") {
  const toy = movableToy(x, y, 75), poses = [];
  Object.assign(toy.dataset, {doll, toyKind});
  toy.dispatchEvent = ({type, detail}) => {
    if (type === "babyz-doll-align") poses.push(detail);
  };
  return {toy, poses};
}

test("a doll receives the baby's moving hand and turn through a crawl", () => {
  const {toy, poses} = movableDoll(500, 690);
  const baby = collectingBaby({toy});
  for (let i = 0; i < 64 && !baby.sent("toy-baby-drop").length; ++i) {
    baby.update();
    if (baby.href().startsWith("#carry-384-")) {
      assert.ok(poses.length);
      const {point, turn, roll} = poses.at(-1);
      assert.equal(`translate(${point.join(" ")})`, heldPlace(baby));
      assert.equal(turn, Number(baby.turn()));
      assert.equal(roll, 0);
    }
  }
  assert.ok(poses.some(({turn}) => turn !== 0));
  assert.deepEqual(baby.sent("toy-baby-drop"), [{toy: toy.id}]);
});

test("a baby gathers a loose toy, crawls with it and puts it down by the chosen point", () => {
  const toy = movableToy(500, 690), baby = collectingBaby({toy}), shown = [];
  for (let i = 0; i < 64 && !baby.sent("toy-baby-drop").length; ++i) {
    shown.push(...baby.update());
    if (baby.href().startsWith("#carry-384-")) {
      assert.equal(baby.heldBall(), "119");
      assert.equal(toy.getAttribute("transform"), heldPlace(baby));
    }
  }
  // Frame 0 aligns the next stride. Four complete strides close the gap.
  assert.equal(shown.filter(id => id === "carry-384-3").length, 4, shown.join(", "));
  assert.deepEqual(baby.sent("toy-baby-hold"), [{toy: toy.id}]);
  assert.deepEqual(baby.sent("toy-baby-drop"), [{toy: toy.id}]);
  assert.equal(baby.heldBall(), undefined);
  const [, x, y] = /^translate\((\S+) (\S+)\)$/.exec(toy.getAttribute("transform")).map(Number);
  assert.ok(Math.round(Math.hypot(x - 780, y - 650)) <= 100, toy.getAttribute("transform"));
});

function directedThrow({value = 0, grasp = 4, size = 40, lastThrow, reply, away = false, poop = false,
                        drinking = false, reaction = false, tool = null, pillow = null, ledge = null, chairSlot} = {}) {
  const toy = tool ?? movableToy(500, 690, size), options = {entry: "24,24", sit: 3, crawl: true, live: true, spins: true,
    walk: true, play: true, hold: true, carry: true, greetings: true, standing: reaction, toys: tool ? [] : [toy],
    now: () => 4_000_000};
  if (chairSlot !== undefined) toy.dataset.chairSlot = chairSlot;
  const left = idleBaby({...options, poop, stored: {development: `1,0,0,${grasp}`}, words: Array(800).fill(0)});
  const drawLeft = left.handlers["babyz-draw-order"];
  const feeding = drinking && floorBottle(50, left);
  if (ledge) addVisitLedge(left, ledge, 690, 650);
  const right = feeding ? feeding.baby : idleBaby({...options, words: Array(800).fill(0), shared: left, pillow,
    poop: pillow && poop, voice: reaction, scriptWords: reaction ? [] : undefined});
  for (const baby of [left, right]) {
    unmindful(baby.state);
    baby.state.emotions = null;
    if (tool) showFeedingObjects(baby, tool);
    else baby.nodes[toy.id] = toy;
  }
  if (feeding) left.nodes[feeding.bottle.id] = feeding.bottle;
  else {
    right.moveTo(690, 650);
    right.entered();
    if (ledge) {
      right.updates(14);
      placeOnVisitLedge(right, ledge, 690, 650);
    }
    if (pillow) {
      right.updates(14);
      right.words.fill(296);
      placeOnPillow(right, left, options.toys, pillow, 690, 650);
    }
  }
  if (away) right.room.setAttribute("display", "none");
  left.state.relations.set(right.state, {value, lastInteraction: 3995, lastThrow});
  right.state.relations.set(left.state, {value: 100, lastInteraction: 3994, lastThrow: reply});
  left.moveTo(500, 650);
  // Action 392 continues for thirteen frames after cue 3 while the toy is in flight.
  for (let i = 2; i <= 14; i++) left.nodes["hold-392-" + i] = {dataset: {...left.nodes["hold-392-1"].dataset, cueMask: "0"}};
  left.entered();
  return {left, right, toys: options.toys, drawLeft};
}

test("a periodic goal draw skips a playmate already targeted by a throw even when a smaller toy appears", () => {
  const {left, right, toys} = directedThrow({size: 80, poop: true});
  assert.deepEqual(left.resumes(), ["throwSpriteAtSprite"]);
  // A fresh search would choose the size 40 toy first. Word 0 triggers the periodic draw.
  const small = movableToy(500, 690, 40);
  small.id = "small-ball";
  left.nodes[small.id] = right.nodes[small.id] = small;
  toys.push(small);
  left.state.diaper = {status: 0, time: 0, countdown: 5000, block: 0};
  left.update();
  assert.equal(left.state.diaper.block, 140);
  assert.deepEqual(left.resumes(), ["throwSpriteAtSprite"]);
  for (let i = 0; i < 45 && !left.sent("toy-baby-hold").length; i++) left.update();
  assert.deepEqual(left.sent("toy-baby-hold"), [{toy: toys[0].id}]);
});

test("a baby with a poor impression can pick up a toy to throw at that playmate", () => {
  for (const miss of [false, true]) {
    const {left, right} = directedThrow();
    assert.equal(left.resumes()[0], "throwSpriteAtSprite");
    for (let i = 0; i < 45 && left.href() !== "#hold-392-1"; i++) left.update();
    assert.equal(left.href(), "#hold-392-1", left.resumes().join(", "));
    assert.ok(Number(left.turn()) < 0);
    assert.deepEqual(left.sent("toy-baby-hold"), [{toy: "ball"}]);
    if (miss) right.moveTo(850, 650);
    left.updates(10);
    assert.deepEqual(left.sent("toy-baby-drop"), [{toy: "ball"}]);
    assert.equal(left.state.throwHit, !miss);
    const record = left.state.relations.get(right.state);
    assert.equal(record.lastThrow, miss ? undefined : 0);
    assert.equal(record.lastInteraction, miss ? 3995 : 4000);
    assert.equal(right.state.relations.get(left.state).lastInteraction, 3994);
  }
});

test("a directed throw can hit a playmate in the crib or on the couch without ending the sit", () => {
  for (const ledge of ["crib", "couch"]) {
    const {left, right} = directedThrow({ledge, reaction: true});
    assert.equal(left.resumes()[0], "throwSpriteAtSprite");
    for (let i = 0; i < 45 && !left.state.throwHit; i++) left.update();
    assert.equal(left.state.throwHit, true, left.resumes().join(", "));
    right.updates(3);
    assert.equal(right.resumes().at(-1), ledge === "crib" ? "inCrib" : "sitOnCouch");
    assert.ok(!right.resumes().includes("throwSpriteAtSprite"));
  }
});

test("a throw chosen on a pillow waits behind the sit and keeps the chosen toy", () => {
  const {left, right, toys} = directedThrow({pillow: "blue-pillow", value: 100, size: 80, poop: true});
  right.state.development[3] = 4;
  right.state.relations.get(left.state).value = 0;
  toys[0].setAttribute("transform", "translate(690 690)");
  // The periodic care check can draw a priority 98 throw behind the sit at 99.
  right.state.diaper = {status: 0, time: 0, countdown: 5000, block: 0};
  right.words.fill(0);
  right.update();
  assert.equal(right.state.diaper.block, 140);
  assert.equal(right.resumes().at(-1), "onPillow");
  assert.deepEqual(right.sent("toy-baby-hold"), []);
  // A new search after the sit would pick the smaller toy instead.
  const small = movableToy(690, 690, 40);
  small.id = "small-ball";
  right.nodes[small.id] = small;
  toys.push(small);
  for (let i = 0; i < 48 && !right.sent("toy-baby-hold").length; i++) right.update();
  assert.equal(right.resumes().at(-1), "throwSpriteAtSprite", right.resumes().join(", "));
  assert.deepEqual(right.sent("toy-baby-hold"), [{toy: "ball"}]);
});

test("a directed throw can interrupt a pillow sit and the baby gets up angry", () => {
  for (const pillow of ["white-pillow", "blue-pillow"]) {
    const {left, right} = directedThrow({pillow, reaction: true});
    assert.equal(left.resumes()[0], "throwSpriteAtSprite");
    for (let i = 0; i < 45 && !left.state.throwHit; i++) left.update();
    assert.equal(left.state.throwHit, true, left.resumes().join(", "));
    assert.equal(right.resumes().at(-1), "onPillow");
    right.words.fill(51 * 4);
    right.state.emotions = [];
    right.looks();
    assert.deepEqual(right.update(), ["stand-673-0-1"]);
    assert.equal(right.resumes().at(-1), "throwSpriteAtSprite");
    assert.deepEqual(right.state.emotions, [{emotion: 2, about: null, priority: 75, strength: 52, updates: 84}]);
    const seen = right.updates(24).flat();
    assert.ok(seen.includes("stand-471-0-1"), seen.join(", "));
    assert.ok(right.looks().some(([kind]) => kind === "follow"));
    assert.equal(right.resumes().filter(name => name === "onPillow").length, 1);
    assert.equal(right.sent("toy-used").filter(({toy}) => toy === pillow).length, 1);
  }
});

test("lifting a baby off the pillow before the throw cancels the target", () => {
  const {left, right} = directedThrow({pillow: "white-pillow", reaction: true});
  for (let i = 0; i < 45 && !left.sent("toy-baby-hold").length; i++) left.update();
  assert.deepEqual(left.sent("toy-baby-hold"), [{toy: "ball"}]);
  right.pointer("pointerdown", 690, 650, {stopImmediatePropagation() {}});
  assert.equal(right.href(), "#held-reference-0");
  const seen = left.updates(38).flat();
  assert.ok(!seen.includes("hold-392-1"));
  assert.equal(left.state.relations.get(right.state).lastThrow, undefined);
  assert.ok(!right.resumes().includes("throwSpriteAtSprite"));
});

test("a food splash on a pillow can end the sit without a fall", () => {
  const {left, right} = directedThrow({pillow: "blue-pillow", reaction: true, value: 100});
  right.words.fill(50 * 4);
  right.looks();
  splashFloorBaby(left, right);
  right.update();
  assert.equal(right.resumes().at(-1), "throwSpriteAtSprite");
  assert.notEqual(right.href(), "#stand-673-0-1");
  assert.ok(right.looks().some(([kind, point]) => kind === "follow" && point?.[0] === 500));
});

test("a floor hit by a toy interrupts play once, with the fall, brief anger and a look at the thrower", () => {
  const {left, right} = directedThrow({reaction: true});
  for (let i = 0; i < 45 && left.href() !== "#hold-392-1"; i++) left.update();
  left.updates(10);
  assert.equal(left.state.throwHit, true);
  assert.ok(!right.resumes().includes("throwSpriteAtSprite"));
  right.state.emotions = [];
  // 51 on the percent draw still falls for a toy. The same word chooses one wait on the ground.
  right.words.fill(51 * 4);
  right.looks();
  right.voices();
  const cues = right.cues();
  // Frame 455 sounds the movement cue while aligning. The first visible frame is 456.
  assert.deepEqual(right.update(), ["stand-673-0-1"]);
  assert.equal(right.cues(), cues + 1);
  assert.ok(right.looks().some(([kind]) => kind === "forward"));
  assert.deepEqual(right.state.emotions, [{emotion: 2, about: null, priority: 75, strength: 52, updates: 84}]);
  // Priority 100 keeps the same reaction running through a second hit.
  splashFloorBaby(left, right);
  assert.deepEqual(right.updates(2).flat(), ["stand-673-0-2", "stand-470-0-1"]);
  assert.ok(right.voices().includes("111a"));
  assert.deepEqual(right.sent("scuffle"), ["otherwise"]);
  assert.ok(!right.looks().some(([kind]) => kind === "follow"));
  // Cue 5 follows the thrower where it is now, after it moved to throw.
  left.moveTo(540, 650);
  assert.deepEqual(right.update(), ["stand-471-0-1"]);
  assert.ok(right.looks().some(([kind, point]) => kind === "follow" && point?.[0] === 540));
  right.updates(12);
  assert.equal(right.resumes().filter(name => name === "throwSpriteAtSprite").length, 1);
  assert.deepEqual(right.sent("toy-baby-hold"), []);
  assert.deepEqual(right.sent("toy-baby-drop"), []);
});

function splashFloorBaby(thrower, recipient, draw = recipient.handlers["babyz-draw-order"]) {
  const detail = {toyTargets: true, food: true};
  draw({detail});
  detail.foodHit(thrower.room.ownerSVGElement);
}

test("a floor hit knocks the toy from the baby's hands at speed 50 in the drawn direction", () => {
  const {left, right, drawLeft} = directedThrow({reaction: true});
  for (let i = 0; i < 45 && !left.sent("toy-baby-hold").length; i++) left.update();
  assert.deepEqual(left.sent("toy-baby-hold"), [{toy: "ball"}]);
  // The baby holding the ball is the one hit this time. Angle 64 - 128 sends the ball right.
  left.words.fill(64 * 4);
  splashFloorBaby(right, left, drawLeft);
  left.update();
  assert.deepEqual(left.sent("toy-baby-drop"), [{toy: "ball", dx: 50, dy: 0}]);
  assert.deepEqual(left.sent("toy-swat"), []);
});

test("a floor hit by food falls below 50 and looks straight at the thrower from 50", () => {
  for (const draw of [49, 50]) {
    const {left, right} = directedThrow({reaction: true});
    right.words.fill(draw * 4);
    right.looks();
    splashFloorBaby(left, right);
    right.update();
    assert.equal(right.resumes().at(-1), "throwSpriteAtSprite");
    assert.equal(right.href() === "#stand-673-0-1", draw < 50);
    assert.equal(right.looks().some(([kind, point]) => kind === "follow" && point?.[0] === 500), draw === 50);
  }
});

test("a floor hit on the first update after landing counts for the thrower and interrupts the baby", () => {
  const {left, right} = directedThrow({reaction: true});
  let grabbed = false;
  right.pointer("pointerdown", 690, 650, {stopImmediatePropagation() { grabbed = true; }});
  assert.ok(grabbed);
  right.pointer("pointermove", 690, 590);
  right.pointer("pointerup", 690, 590);
  right.updates(2);
  right.words.fill(49 * 4);
  splashFloorBaby(left, right);
  assert.equal(left.state.throwHit, true);
  right.update();
  assert.equal(right.resumes().at(-1), "throwSpriteAtSprite");
  assert.equal(right.href(), "#stand-673-0-1");
});

test("only a visible playmate, a zero impression, enough grasp and a small toy allow a directed throw", () => {
  for (const options of [{away: true}, {value: 1}, {grasp: 3}, {size: 81}]) {
    assert.equal(directedThrow(options).left.resumes()[0], "babble", JSON.stringify(options));
  }
  assert.equal(directedThrow({size: 80}).left.resumes()[0], "throwSpriteAtSprite");
});

test("a directed throw skips a baby drinking on the floor until the bottle is released", () => {
  const {left, right} = directedThrow({drinking: true, poop: true});
  assert.deepEqual(left.resumes(), ["babble"]);
  right.updates(2);
  assert.deepEqual(right.sent("meal"), [{flavor: 5}]);
  right.handTakes("");
  right.update();
  assert.equal(right.sent("suckle-end").length, 1);
  // The next periodic search sees the same toy and the same partner, now free to play.
  left.state.diaper = {status: 0, time: 0, countdown: 5000, block: 0};
  left.update();
  assert.equal(left.resumes().at(-1), "throwSpriteAtSprite");
});

test("after a hit the other baby must have thrown more recently and over ten whole minutes ago", () => {
  for (const reply of [undefined, 0, 2000, 4000 - 659]) {
    assert.equal(directedThrow({lastThrow: 2000, reply}).left.resumes()[0], "babble");
  }
  assert.equal(directedThrow({lastThrow: 2000, reply: 4000 - 660}).left.resumes()[0], "throwSpriteAtSprite");
});

function giftPair({sizes = [], speech = false, busy = false, strength = 75, carry = false, stage = 0,
                   foods = [], dictionary = lesson, choice = 0, prefix = "", pillow = null, ledge = null, chairSlot,
                   snack}) {
  let seconds = 142;
  const toys = [];
  const options = {entry: "24,24", sit: 3, crawl: true, live: true, spins: true, walk: true, glance: true,
                   greetings: true, play: true, hold: true, carry, toys, now: () => seconds * 1000,
                   voice: speech, dictionary: speech ? dictionary : null};
  const stored = value => ({development: `${stage},7,0,0`, wordStrengths: JSON.stringify([[0, [0, 1], value], [1, [1], 0]])});
  const left = idleBaby({...options, stored: stored(strength), words: Array(800).fill(0), pillow: pillow === "giver"});
  if (ledge) addVisitLedge(left, ledge, 500, 715);
  const right = idleBaby({...options, stored: stored(75), words: Array(800).fill(0), shared: left, prefix,
                          pillow: pillow === "recipient"});
  for (const [baby, partner, y] of [[left, right, 650], [right, left, 715]]) {
    unmindful(baby.state);
    baby.state.emotions = null;
    baby.state.attention.noticed.set(partner.room, Infinity);
    baby.state.relations.set(partner.state, {value: 100, lastInteraction: seconds});
    baby.moveTo(500, y);
    baby.entered();
    if (speech && !(busy && baby === right)) baby.updates(14);
    baby.words.fill(76 * 4);
  }
  if (ledge) placeOnVisitLedge(right, ledge, 500, 715);
  if (pillow === "recipient") placeOnPillow(right, left, toys, "white-pillow", 500, 715);
  if (pillow === "giver") placeOnPillow(left, right, toys, "blue-pillow", 500, 650);
  for (const size of sizes) {
    const toy = movableToy(500, 690, size);
    toy.id = "toy-" + size;
    toy.dataset.toyKind = "pink-rag-doll";
    if (snack && size <= 10) Object.assign(toy.dataset, {toyKind: snack, edible: "100", toyAdjectives: "6,-1,55"});
    if (chairSlot !== undefined) toy.dataset.chairSlot = chairSlot;
    for (const baby of [left, right]) {
      baby.nodes[toy.id] = toy;
      baby.state.attention.noticed.set(toy, Infinity);
    }
    toys.push(toy);
  }
  if (foods.length) {
    for (const baby of [left, right]) {
      showFeedingObjects(baby, ...foods);
      for (const food of foods) baby.state.attention.noticed.set(food, Infinity);
    }
  }
  seconds += 46;
  left.state.attention.noticed.delete(right.room);
  // Glance length and wait, 3 percent to approach, 80 to bring a toy, choice among matches.
  left.words.unshift(0, 0, 3 * 4, 80 * 4, choice * 4);
  left.update();
  return {left, right};
}

test("a familiar baby brings a small loose toy, drops it and gestures even without a word", () => {
  for (const [sizes, size] of [[[80, 40], 40], [[81, 80], 80]]) {
    const {left, right} = giftPair({sizes});
    assert.equal(left.resumes().at(-1), "bringSpriteToSprite", left.resumes().join(", "));
    const shown = left.updates(32).flat();
    assert.deepEqual(left.sent("toy-baby-hold"), [{toy: "toy-" + size}], shown.join(", "));
    assert.deepEqual(left.sent("toy-baby-drop"), [{toy: "toy-" + size}]);
    assert.ok(shown.includes("greet-46-0"), shown.join(", "));
    assert.equal(left.state.relations.get(right.state).lastInteraction, 188);
    assert.equal(right.state.relations.get(left.state).lastInteraction, 142);
    right.update();
    assert.ok(!right.resumes().includes("talkAboutSprite"));
  }
  const {left} = giftPair({sizes: [81]});
  assert.ok(!left.resumes().includes("bringSpriteToSprite"));
});

test("a loose cookie or cracker can be the small gift even though it cannot be the favorite", () => {
  for (const [snack, size] of [["cookie", 5], ["cracker", 10]]) {
    const {left} = giftPair({sizes: [75, size], snack});
    left.updates(32);
    assert.deepEqual(left.sent("toy-baby-hold"), [{toy: "toy-" + size}]);
    assert.deepEqual(left.sent("toy-baby-drop"), [{toy: "toy-" + size}]);
  }
});

test("a crawler keeps a gift in its hand while approaching a playmate who has moved away", () => {
  const {left, right} = giftPair({sizes: [40], carry: true, stage: 1});
  right.moveTo(780, 715);
  const toy = left.nodes["toy-40"], shown = [], places = new Set();
  for (let i = 0; i < 48 && !shown.includes("greet-46-0"); i++) {
    shown.push(...left.update());
    if (left.href().startsWith("#carry-384-")) {
      assert.equal(left.heldBall(), "119");
      assert.equal(toy.getAttribute("transform"), heldPlace(left));
      assert.deepEqual(left.sent("toy-baby-drop"), []);
      places.add(left.at());
    }
  }
  assert.ok(places.size >= 2, shown.join(", "));
  assert.ok(shown.includes("carry-7-31-1") && shown.includes("carry-31-7-1"), shown.join(", "));
  assert.equal(shown.at(-1), "greet-46-0", shown.join(", "));
  assert.deepEqual(left.sent("toy-baby-drop"), [{toy: "toy-40"}]);
  assert.equal(left.state.relations.get(right.state).lastInteraction, 188);
});

test("a baby leaves the gift if it cannot crawl with it or its partner leaves during the crawl", () => {
  for (const [stage, carry] of [[0, true], [1, false], [1, true]]) {
    const {left, right} = giftPair({sizes: [40], carry, stage});
    right.moveTo(780, 715);
    const shown = [];
    for (let i = 0; i < 40 && !left.sent("toy-baby-drop").length; i++) {
      shown.push(...left.update());
      if (left.href() === "#carry-384-1") right.room.setAttribute("display", "none");
    }
    assert.equal(shown.includes("carry-384-1"), stage === 1 && carry, shown.join(", "));
    assert.ok(!shown.some(name => /^(walk-432|crawl-)/.test(name)));
    assert.deepEqual(left.sent("toy-baby-drop"), [{toy: "toy-40"}], shown.join(", "));
    assert.equal(left.state.relations.get(right.state).lastInteraction, 142);
  }
});

test("a gift with a known word reaches the other baby's own goals unless it is busy entering", () => {
  for (const [strength, busy, hears] of [[75, false, true], [74, false, false], [75, true, false]]) {
    const {left, right} = giftPair({sizes: [40], speech: true, busy, strength});
    assert.equal(left.resumes().at(-1), "bringSpriteToSprite", left.resumes().join(", "));
    const shown = left.updates(36).flat();
    assert.deepEqual(left.sent("toy-baby-drop"), [{toy: "toy-40"}], shown.join(", "));
    assert.ok(!right.resumes().includes("talkAboutSprite"));
    right.update();
    assert.equal(right.resumes().includes("talkAboutSprite"), hears, right.resumes().join(", "));
    if (hears) {
      right.updates(95);
      assert.ok(right.resumes().includes("playWithSprite"), right.resumes().join(", "));
    }
  }
});

test("a visitor can leave a named gift by the crib or couch without interrupting the seated baby", () => {
  for (const ledge of ["crib", "couch"]) {
    const {left, right} = giftPair({sizes: [40], speech: true, ledge});
    assert.equal(left.resumes().at(-1), "bringSpriteToSprite");
    const shown = left.updates(36).flat();
    assert.deepEqual(left.sent("toy-baby-drop"), [{toy: "toy-40"}], shown.join(", "));
    assert.ok(shown.includes("greet-46-0"), shown.join(", "));
    right.updates(3);
    assert.equal(right.resumes().at(-1), ledge === "crib" ? "inCrib" : "sitOnCouch");
    assert.ok(!right.resumes().includes("talkAboutSprite"));
  }
});

test("lifting a playmate from the crib cancels the visitor's gift before pickup", () => {
  const {left, right} = giftPair({sizes: [40], speech: true, ledge: "crib"});
  assert.equal(left.resumes().at(-1), "bringSpriteToSprite");
  right.pointer("pointerdown", 500, 715, {stopImmediatePropagation() {}});
  assert.equal(right.href(), "#held-reference-0");
  left.updates(32);
  assert.deepEqual(left.sent("toy-baby-hold"), []);
  assert.equal(left.state.relations.get(right.state).lastInteraction, 142);
});

test("a baby can finish answering a gift and approach while the giver is still holding it", () => {
  const {left, right} = giftPair({sizes: [75], speech: true, carry: true, stage: 1, prefix: "playmate1-"});
  const toy = left.nodes["toy-75"];
  for (let i = 0; i < 32 && !left.heldBall(); i++) left.update();
  assert.equal(left.heldBall(), "119");
  toy.dataset.babyHolder = "main";
  for (let i = 0; i < 24 && !right.resumes().includes("talkAboutSprite"); i++) {
    left.update();
    right.update();
  }
  assert.equal(right.resumes().at(-1), "talkAboutSprite");
  // Let the recipient finish first. The giver is still on the watch before its drop.
  right.moveTo(500, 650);
  toy.setAttribute("transform", "translate(500 740)");
  for (let i = 0; i < 110 && !right.resumes().includes("playWithSprite"); i++) right.update();
  assert.equal(right.resumes().at(-1), "playWithSprite");
  assert.equal(left.heldBall(), "119");
  assert.deepEqual(right.sent("toy-baby-hold"), []);
  finishGiving(left, right, toy);
});

function firstGiftWord(right) {
  let missing = [[0, [0, 1], 0], [1, [1], 0]];
  right.state.voice.words = speechMemory(lesson, {wordStrengths: JSON.stringify([[2, [1], 75]])}, concept => {
    if (concept !== 93 || !missing) return;
    const added = missing;
    missing = null;
    return added;
  });
  const {alternatives} = right.state.voice.words.concepts.get(93);
  assert.deepEqual(alternatives, []);
  return alternatives;
}

test("a baby with a partial vocabulary can answer the first gift before playing with it", () => {
  for (const busy of [false, true]) {
    const {left, right} = giftPair({sizes: [40], speech: true, busy});
    const alternatives = firstGiftWord(right);
    left.updates(36);
    right.update();
    assert.deepEqual(alternatives.map(word => word.id), busy ? [] : [0, 1]);
    assert.equal(right.sent("new-word").length, busy ? 0 : 1);
    assert.equal(right.resumes().includes("talkAboutSprite"), !busy, right.resumes().join(", "));
    if (!busy) {
      right.updates(95);
      assert.ok(right.resumes().includes("playWithSprite"), right.resumes().join(", "));
    }
  }
});

test("a named gift replaces a pillow sit and its waiting greeting with a first word and play", () => {
  for (const strength of [74, 75]) {
    const {left, right} = giftPair({sizes: [40], speech: true, strength, pillow: "recipient"});
    assert.equal(left.resumes().at(-1), "bringSpriteToSprite");
    const visitor = idleBaby({shared: left, entry: "24,24", crawl: true, greetings: true, words: Array(400).fill(0)});
    // Leave the visitor directly in front. The seated baby's turn is within the greeting's 50-unit tolerance.
    visitor.moveTo(500, 745);
    visitor.entered();
    left.state.attention.noticed.set(visitor.room, Infinity);
    right.words.fill(296);
    right.update();
    assert.equal(right.state.relations.get(visitor.state).value, 100);
    assert.equal(right.resumes().at(-1), "onPillow");
    // Keep only this greeting in the queue. A second glance could request a fresh one after the answer.
    right.state.attention.noticed.set(visitor.room, Infinity);
    const alternatives = firstGiftWord(right);
    left.updates(36);
    assert.deepEqual(left.sent("toy-baby-drop"), [{toy: "toy-40"}]);
    right.update();
    if (strength === 74) {
      assert.deepEqual(alternatives, []);
      assert.equal(right.resumes().at(-1), "onPillow");
      right.words.fill(0);
      const shown = right.updates(38).flat();
      assert.ok(shown.includes("greet-403-0"), shown.join(", "));
    } else {
      assert.equal(right.resumes().at(-1), "talkAboutSprite");
      assert.deepEqual(alternatives.map(word => word.id), [0, 1]);
      assert.equal(right.sent("new-word").length, 1);
      // Once five seconds have passed, let the answer finish on the 75 percent boundary.
      right.words.fill(75 * 4);
      right.updates(100);
      assert.ok(right.resumes().includes("playWithSprite"), right.resumes().join(", "));
      assert.ok(!right.resumes().includes("faceToFace"));
      assert.equal(right.state.relations.get(visitor.state).lastInteraction, 0);
    }
  }
});

test("a giver on a pillow waits for the sit to end before picking up a gift", () => {
  const {left, right} = giftPair({sizes: [40], speech: true, pillow: "giver"});
  left.updates(12);
  assert.equal(left.resumes().at(-1), "onPillow");
  assert.deepEqual(left.sent("toy-baby-hold"), []);
  left.words.fill(0);
  for (let i = 0; i < 32 && !left.resumes().includes("bringSpriteToSprite"); i++) left.update();
  assert.equal(left.resumes().at(-1), "bringSpriteToSprite");
  left.words.fill(76 * 4);
  left.updates(36);
  assert.deepEqual(left.sent("toy-baby-drop"), [{toy: "toy-40"}]);
  right.update();
  assert.equal(right.resumes().at(-1), "talkAboutSprite");
});

test("lifting the recipient from the pillow stops a gift before the pickup", () => {
  const {left, right} = giftPair({sizes: [40], speech: true, pillow: "recipient"});
  assert.equal(left.resumes().at(-1), "bringSpriteToSprite");
  right.pointer("pointerdown", 500, 715, {stopImmediatePropagation() {}});
  left.updates(32);
  assert.deepEqual(left.sent("toy-baby-hold"), []);
  assert.ok(!right.resumes().includes("talkAboutSprite"));
});

// A loose Kitchen tool has a grip and a word, but no ordinary movable-toy drawing or size yet.
function kitchenGift(kind, extra = {}) {
  const data = kind === "bottle" ? {nippleBall: "0,-24", suckle: "", medicine: "-1"} :
    {mouthBall: "0,-12", food: "banana-food-jar", edible: "99"};
  return feedingObject(kind, {...data, holdBall: "0,0", ...extra});
}

test("a Kitchen gift joins the size 80 draw only when no size 40 toy is free", () => {
  for (const size of [40, 41]) {
    const bottle = kitchenGift("bottle");
    const {left} = giftPair({sizes: [size], foods: [bottle], choice: 1});
    const expected = size === 40 ? "toy-40" : bottle.id;
    assert.equal(left.resumes().at(-1), "bringSpriteToSprite");
    const shown = left.updates(32).flat();
    assert.deepEqual(left.sent("toy-baby-hold"), [{toy: expected}], shown.join(", "));
    assert.deepEqual(left.sent("toy-baby-drop"), [{toy: expected}]);
    assert.ok(shown.includes("greet-46-0"));
    if (size === 40) assert.equal(bottle.dataset.toySize, undefined);
    else assert.ok(Number(bottle.dataset.toySize) >= 55 && Number(bottle.dataset.toySize) <= 65);
  }
});

test("a named Kitchen gift teaches milk or the Spoon's food word without taking a bite", () => {
  for (const [kind, concept, word] of [["bottle", 108, "milk"], ["spoon", 111, "banana"]]) {
    const tool = kitchenGift(kind);
    const dictionary = {concepts: [{concept, entries: [{words: [[0, word]], talk: [[0, [0, 1]]]}]}]};
    const {left, right} = giftPair({foods: [tool], speech: true, dictionary});
    const stored = {wordStrengths: JSON.stringify([[2, [1], 75]])};
    right.state.voice.words = speechMemory(dictionary, stored, heard => heard === concept ? [[0, [0, 1], 0]] : []);
    const {alternatives} = right.state.voice.words.concepts.get(concept);
    assert.deepEqual(alternatives, []);
    left.updates(36);
    assert.deepEqual(left.sent("toy-baby-drop"), [{toy: tool.id}]);
    right.update();
    assert.equal(right.resumes().at(-1), "talkAboutSprite", right.resumes().join(", "));
    assert.deepEqual(alternatives.map(entry => entry.id), [0]);
    right.updates(95);
    assert.ok(right.resumes().includes("playWithSprite"), right.resumes().join(", "));
    if (kind === "spoon") assert.equal(tool.dataset.food, "banana-food-jar");
    for (const baby of [left, right]) {
      assert.deepEqual(baby.sent("meal"), []);
      assert.deepEqual(baby.sent("spoon-bite"), []);
      assert.deepEqual(baby.sent("suckle-start"), []);
    }
  }
});

test("a Kitchen gift or rivalry throw skips containers, tray and stored copies and other hands", () => {
  const foods = [feedingObject("jar", {foodKind: "peas-food-jar"}), kitchenGift("spoon", {chairSlot: "1"}),
    kitchenGift("bottle", {chestSlot: "2"}), kitchenGift("spoon", {held: "true"}),
    kitchenGift("bottle", {babyHolder: "playmate1-"}), kitchenGift("spoon", {cribX: "225"})];
  for (const [index, item] of foods.entries()) item.id += "-" + index;
  const {left} = giftPair({foods});
  assert.ok(!left.resumes().includes("bringSpriteToSprite"));
  for (const tool of foods) {
    assert.ok(!directedThrow({tool}).left.resumes().includes("throwSpriteAtSprite"), tool.id);
  }
});

test("gifts, rivalry throws and gathering skip ordinary toys on either high chair tray", () => {
  for (const chairSlot of ["0", "4"]) {
    const toy = movableToy(500, 690, 40);
    toy.dataset.chairSlot = chairSlot;
    assert.notEqual(collectingBaby({toy}).resumes()[0], "hoardSprites");
    assert.ok(!directedThrow({chairSlot}).left.resumes().includes("throwSpriteAtSprite"));
    assert.ok(!giftPair({sizes: [40], chairSlot}).left.resumes().includes("bringSpriteToSprite"));
    // A small toy on the tray must still allow the second search for a larger loose gift.
    const spoon = kitchenGift("spoon");
    const {left} = giftPair({sizes: [40], chairSlot, foods: [spoon]});
    left.updates(32);
    assert.deepEqual(left.sent("toy-baby-hold"), [{toy: spoon.id}]);
  }
});

test("a toy set on a high chair tray during a gift, rivalry or gathering reach stays there", () => {
  for (const chairSlot of ["0", "4"]) {
    const gift = giftPair({sizes: [40]}).left, rival = directedThrow().left;
    const toy = movableToy(500, 690);
    for (const [baby, item, goal] of [[gift, gift.nodes["toy-40"], "bringSpriteToSprite"],
                                     [rival, rival.nodes.ball, "throwSpriteAtSprite"],
                                     [collectingBaby({toy}), toy, "hoardSprites"]]) {
      assert.equal(baby.resumes().at(-1), goal);
      // Cue 2 has already found a reachable toy. Only the host changes before the hands close.
      for (let i = 0; i < 12 && baby.href() !== "#pick-247-2"; i++) baby.update();
      assert.equal(baby.href(), "#pick-247-2", goal);
      item.dataset.chairSlot = chairSlot;
      baby.updates(4);
      assert.deepEqual(baby.sent("toy-baby-hold"), [], goal);
      assert.deepEqual(baby.sent("toy-used"), [], goal);
      assert.deepEqual(baby.sent("toy-baby-drop"), [], goal);
      assert.equal(item.dataset.chairSlot, chairSlot);
      assert.equal(item.getAttribute("transform"), "translate(500 690)");
    }
  }
});

test("a Kitchen gift taken by a playmate during the reach stays with that playmate", () => {
  const spoon = kitchenGift("spoon");
  const {left, right} = giftPair({foods: [spoon]});
  assert.equal(left.resumes().at(-1), "bringSpriteToSprite");
  spoon.dataset.babyHolder = "playmate1-";
  left.updates(24);
  assert.deepEqual(left.sent("toy-baby-hold"), []);
  assert.deepEqual(left.sent("toy-baby-drop"), []);
  assert.equal(left.state.relations.get(right.state).lastInteraction, 142);
  assert.equal(spoon.dataset.food, "banana-food-jar");
});

test("a Kitchen rivalry throw can send a loose Spoon or Milk Bottle at the intended playmate", () => {
  for (const kind of ["spoon", "bottle"]) {
    const tool = kitchenGift(kind);
    const {left, right} = directedThrow({tool});
    assert.equal(left.resumes()[0], "throwSpriteAtSprite");
    for (let i = 0; i < 45 && left.href() !== "#hold-392-1"; i++) left.update();
    assert.equal(left.href(), "#hold-392-1", left.resumes().join(", "));
    assert.deepEqual(left.sent("toy-baby-hold"), [{toy: tool.id}]);
    left.updates(10);
    assert.deepEqual(left.sent("toy-baby-drop"), [{toy: tool.id}]);
    assert.equal(left.state.throwHit, true);
    assert.equal(left.state.relations.get(right.state).lastThrow, 0);
    assert.equal(right.state.relations.get(left.state).lastThrow, undefined);
    assert.deepEqual(left.sent("meal"), []);
  }
});

test("a baby gathers a Spoon or Milk Bottle from the same free grip through the reach", () => {
  for (const kind of ["spoon", "bottle"]) {
    for (const change of ["none", "feeding", "bite during reach", "grab again"]) {
      const tool = kitchenGift(kind, {held: "true", hand: "500,690"});
      tool.babyzGrip = {held: change !== "feeding"};
      const baby = collectingBaby({toy: tool, held: true});
      if (change === "feeding") {
        assert.notEqual(baby.resumes()[0], "hoardSprites");
        continue;
      }
      assert.equal(baby.resumes()[0], "hoardSprites", kind);
      assert.ok(baby.updates(3).flat().includes("pick-247-2"));
      if (change === "none") {
        for (let i = 0; i < 64 && !baby.sent("toy-baby-drop").length; i++) baby.update();
        assert.deepEqual(baby.sent("toy-baby-hold"), [{toy: tool.id, offered: true}]);
        assert.equal(baby.scene.dataset.heldToy, undefined);
        assert.deepEqual(baby.sent("toy-baby-drop"), [{toy: tool.id}]);
      } else {
        tool.babyzGrip.held = false;
        if (change === "grab again") tool.babyzGrip = {held: true};
        baby.words.fill(0);
        baby.updates(5);
        assert.deepEqual(baby.sent("toy-baby-hold"), [], change);
        assert.deepEqual(baby.sent("toy-used"), [], change);
        assert.equal(baby.scene.dataset.heldToy, tool.id);
      }
    }
  }
});

test("a Kitchen collection uses the tool's draw point for the 100 pixel limit", () => {
  for (const offset of [0, 1]) {
    const tool = kitchenGift("spoon", {drawRect: `-20,-10,${-2 * offset},10`});
    // The chosen gathering point is (780,650). Both grips are at (690,650).
    tool.setAttribute("transform", "translate(690 650)");
    assert.equal(collectingBaby({toy: tool}).resumes()[0] === "hoardSprites", offset === 1);
  }
  const bottle = kitchenGift("bottle");
  const baby = collectingBaby({toy: bottle});
  for (let i = 0; i < 64 && !baby.sent("toy-baby-drop").length; ++i) baby.update();
  assert.deepEqual(baby.sent("toy-baby-hold"), [{toy: bottle.id}]);
  assert.deepEqual(baby.sent("toy-baby-drop"), [{toy: bottle.id}]);
});

test("the entry plan requests sad eyes once for the first baby and each playmate", () => {
  for (const index of [0, 1, 2]) {
    const state = createBabyState({getElementById: () => null}, () => 0, () => null);
    const baby = idleBaby({words: Array(80).fill(0), entry: "24,24", voice: true, followUps: true,
                           live: true, crawl: true, glance: true, state});
    if (index === 0) {
      baby.binding.enter();
      baby.binding.update(true);
    } else {
      const prefix = index === 1 ? "idle-2-" : "idle-4-";
      const frame = baby.nodes[prefix + "0"].dataset;
      baby.nodes[prefix + "1"] = {dataset: {...frame, liveFrame: "1"}};
      baby.binding.startCompanion(index);
    }
    assert.match(state.eyes, /^sad /);
    state.eyes = "wide 0";
    if (index === 0) baby.binding.update();
    else baby.update();
    assert.equal(state.eyes, "wide 0");
  }
});

test("each playmate finishes its own entry before its follow-up and a pickup cancels only that entry", () => {
  function guest(index, reduced = false) {
    const baby = idleBaby({words: Array(80).fill(0), entry: "24,24", voice: true, followUps: true, reduced});
    const prefix = index === 1 ? "idle-2-" : "idle-4-";
    baby.nodes["entry-reference-0"].dataset.liveFrame = "0";
    const frame = baby.nodes[prefix + "0"].dataset;
    frame.liveFrame = "0";
    baby.nodes[prefix + "1"] = {dataset: {...frame, liveFrame: "1"}};
    baby.binding.startCompanion(index);
    assert.equal(baby.href(), "#" + prefix + "0");
    return baby;
  }
  const left = guest(1), right = guest(2);
  assert.deepEqual(left.update(), ["idle-2-1"]);
  assert.deepEqual(right.update(), ["idle-4-1"]);
  left.press();
  assert.equal(left.href(), "#held-reference-0");
  assert.deepEqual(right.update(), ["idle-4-0"]);
  assert.deepEqual(left.resumes(), []);
  assert.equal(left.timers.length, 1);
  const other = guest(1);
  assert.deepEqual(other.updates(2), [["idle-2-1"], ["idle-2-0"]]);
  const still = guest(2, true);
  // The follow-up starts the voice layer right away. Its pose jumps to the last frame.
  assert.deepEqual(still.update(), ["idle-4-1"]);
  still.update();
  assert.deepEqual(still.voices(), ["23a"]);
  const leaving = guest(2);
  leaving.binding.stop();
  assert.equal(leaving.timers.length, 0);
});

test("the update after the entry ends the entry's goal and draws the next, which goes on from the entry's state", () => {
  // Word 0 draws Babble and word 0 its phoneme. Its action 2 starts in state 24, where entry action 2 ends.
  const baby = idleBaby({words: [0, 0], entry: "24,24"});
  assert.deepEqual(baby.entered(), ["idle-sit-0"]);
  assert.deepEqual(baby.resumes(), ["babble"]);
  assert.deepEqual(baby.words, []);
  // The baby stays on the floor: the next update draws Babble's vocalization (word 0) and plays action 2 again.
  baby.words.push(0);
  assert.deepEqual(baby.update(), ["idle-sit-0"]);
  // The entry's goal is gone, so a second call changes nothing.
  assert.deepEqual(baby.entered(), []);
  assert.equal(baby.timers.length, 1);
});

test("the visiting babies babble in their own entry poses while the same phoneme plays", () => {
  for (const [index, frame] of [[1, "idle-2-0"], [2, "idle-4-0"]]) {
    // Follow-ups 696 and 697 finish in states 2 and 4. Zero draws Babble, phoneme 0 and the first vocal script.
    const baby = idleBaby({entry: "24,24", voice: true, followUps: true, words: Array(60).fill(0)});
    baby.nodes["entry-reference-0"].dataset.liveFrame = "0";
    baby.nodes[frame].dataset.liveFrame = "1";
    baby.binding.startCompanion(index);
    assert.deepEqual(baby.update(), [frame]);
    assert.deepEqual(baby.updates(3), [[frame], [frame], [frame]]);
    assert.deepEqual(baby.resumes(), ["babble"]);
    // Babble requests its phoneme after the voice turn. Its cue is on the second layered frame.
    assert.deepEqual(baby.voices(), ["23a"]);
    assert.deepEqual(baby.update(), [frame]);
    assert.deepEqual(baby.voices(), ["27a"]);
  }
});

test("Babble keeps the walking, book and instrument poses when the room has their actions", () => {
  // Walking action 283 reads its first frame for alignment, so the second is the first shown.
  for (const [state, options, frame] of [[23, {walk: true}, "walk-283-1"], [52, {clothes: true}, "clothes-525-0"],
                                         [53, {instrument: true}, "piano-516-0"], [55, {instrument: true}, "drum-529-0"],
                                         [52, {book: true}, "clothes-52-3-0"]]) {
    // The last view has the return transition from state 52 but no resting action 525.
    const baby = idleBaby({...options, entry: [state, state].join(","), words: Array(40).fill(0)});
    assert.deepEqual(baby.entered(), [frame]);
    assert.deepEqual(baby.resumes(), ["babble"]);
  }
});

test("floor sitting draws all four scripts in state 24 and keeps the first three on the same frames", () => {
  for (const draw of [0, 4, 8, 12]) {
    // Babble draws its phoneme, then pushes action 2. Only the script table chooses the pose.
    const baby = idleBaby({words: [0, 0], scriptWords: [draw], entry: "24,24", sitChoices: true});
    assert.deepEqual(baby.entered(), [draw === 12 ? "entry-alternate-0" : "idle-sit-0"]);
    assert.deepEqual(baby.words, []);
  }
});

test("floor sitting after landing takes transition 286 before the alternate script", () => {
  const toy = roomToy("ball", "ball", 200, 630);
  const baby = idleBaby({words: [1004, 12], sitChoices: true, toys: [toy]});
  assert.deepEqual(baby.land(), [["landing-1"], ["crib-3-24-0"]]);
  assert.deepEqual(baby.update(), ["entry-alternate-0"]);
  assert.deepEqual(baby.words, []);
});

test("floor sitting in a follow-up draws the fourth script before returning from state 13", () => {
  // Follow-up 73 plays action 46 and then action 2. Only the last word chooses the sitting script.
  const baby = idleBaby({voice: true, followUps: true, entry: "24,24", sitChoices: true,
                         words: [0, 0, 0, 4, 4, 0, 0, 0, 0, 4, 12]});
  assert.deepEqual(baby.entered(), ["reach-24-3-0"]);
  assert.deepEqual(baby.updates(3), [["follow-3-13-0"], ["follow-46-1-0"], ["follow-46-1-1"]]);
  assert.deepEqual(baby.updates(3), [["follow-13-3-0"], ["crib-3-24-0"], ["entry-alternate-0"]]);
  assert.deepEqual(baby.words, []);
});

test("without a sitting group action 2 plays the entry frames, and a baby held during the entry draws no goal", () => {
  const baby = idleBaby({words: [0, 0], sit: 0, entry: "24,24"});
  assert.deepEqual(baby.entered(), ["entry-reference-0"]);
  const held = idleBaby({entry: "24,24"});
  held.press();
  assert.deepEqual(held.entered(), []);
  assert.deepEqual(held.resumes(), []);
});

test("the idle goal plays its metascripts one frame an update, and its plan ends with them", () => {
  // Word 804 draws idle. The script table selects actions 10, 11 and the third script of 9. It loops once
  // over 11 and 1 in state 2, behind the transition from the landing's state 3.
  const baby = idleBaby({scriptWords: [0, 0, 8], words: [804, 0, 120, 0, 0, 116, 1004, 0, 0]});
  assert.deepEqual(baby.land(), [["landing-1"], ["idle-3-2-0"]]);
  assert.deepEqual(baby.update(), ["idle-2-0"]);
  // Its chance fails for word 120, and the recall plays action 9's third script once (word 0): a loop (word 0) over
  // action 11 and action 1, which follows from state 2 at once.
  assert.deepEqual(baby.update(), ["idle-2-0"]);
  assert.deepEqual(baby.words, [116, 1004, 0, 0]);
  // Word 116 passes the chance: action 12, which only aims fudgers, then action 1, the cue and action 1 again.
  assert.deepEqual(baby.updates(2), [["idle-2-0"], ["idle-2-0"]]);
  // The update that finds the script at its end ends the plan, and the next goal is drawn at once: LookAroundAtToys
  // (word 1004) in a room without toys looks at a random point (words 0 and 0) and plays action 2 behind the
  // transition from state 2 to 3.
  assert.deepEqual(baby.update(), ["idle-2-3-0"]);
  assert.deepEqual(baby.resumes(), ["idle", "lookAroundAtToys"]);
  assert.deepEqual(baby.words, []);
});

test("the crawl moves the baby by its glue ball from lap to lap, the shell keeps it, and a press lifts it", () => {
  // Action 10 stores action 9's first script. It loops once over action 11 and two plays of the crawl,
  // the first and third scripts, behind the transitions from the landing's state 3 to state 5.
  const baby = idleBaby({crawl: true, scriptWords: [0, 0, 0, 0, 0, 8], words: [804, 0, 4, 120, 0, 0, 0]});
  assert.deepEqual(baby.land(), [["landing-1"], ["idle-3-4-0"]]);
  assert.equal(baby.at(), "translate(500 590)");
  // The landing's last update still skips the floor check. On the next update the paws
  // move from y 550 to the horizon at y 600. The glue ball then keeps the baby in place.
  assert.deepEqual(baby.update(), ["idle-4-5-0"]);
  assert.equal(baby.at(), "translate(500 640)");
  assert.deepEqual(baby.updates(3), [["idle-4-5-1"], ["idle-crawl-0-0"], ["idle-crawl-0-1"]]);
  assert.equal(baby.at(), "translate(500 640)");
  // The next lap puts its glue ball where the last lap's last frame had it, 8 pixels lower.
  assert.deepEqual(baby.update(), ["idle-crawl-2-0"]);
  assert.equal(baby.at(), "translate(500 648)");
  assert.deepEqual(baby.update(), ["idle-crawl-2-1"]);
  // The chance fails for word 120, the recall plays action 9's first script once more (word 0): a loop (word 0) over
  // action 11 (word 0) and one crawl (word 0) of the first script (word 0), from state 5 at once.
  assert.deepEqual(baby.update(), ["idle-crawl-0-0"]);
  assert.equal(baby.at(), "translate(500 656)");
  assert.deepEqual(baby.words, []);
  // A rectangle wholly past the shell's right edge, at x 1024, moves back to touch it.
  baby.moveTo(1100, 656);
  assert.deepEqual(baby.update(), ["idle-crawl-0-1"]);
  assert.equal(baby.at(), "translate(1041 656)");
  // A press on the crawling baby lifts it with its frame's pickup, and letting it go lands it.
  baby.pointer("pointerdown", 1041, 656);
  assert.equal(baby.href(), "#held-reference-0");
  baby.words.push(40, 0);
  baby.pointer("pointerup", 1041, 656);
  assert.equal(baby.href(), "#landing-0");
});

test("a baby crawling out of the room turns back into it once, and a press lifts it facing the player", () => {
  // The idle goal crawls as above (words 804 to 8), with the crawl drawn live.
  const baby = idleBaby({crawl: true, live: true, words: [804, 0, 0, 0, 0, 4, 0, 8, 8]});
  assert.deepEqual(baby.land(), [["landing-1"], ["idle-3-4-0"]]);
  assert.deepEqual(baby.update(), ["idle-4-5-0"]);
  assert.equal(baby.turn(), "0");
  // The room is 768 pixels high and the rectangle 34. At y 741 the rectangle less 10 pixels a side reaches the room
  // less the rectangle's height, with the rectangle's bottom 10 pixels from the room's: the rule turns the baby from its
  // draw point toward that line, turn 128, empties the queue, the rest of the shown transition included, and pushes
  // the crawl without its transition, its third script (word 8). The crawl's first frame is shown, glued by the glue
  // ball to the frame before: 2 pixels right and 6 up.
  baby.moveTo(500, 741);
  assert.deepEqual(baby.update(), ["idle-crawl-2-0"]);
  assert.deepEqual([baby.turn(), baby.at()], ["128", "translate(502 735)"]);
  assert.deepEqual(baby.words, []);
  // The rule turns the baby once until state 31 starts again.
  baby.moveTo(500, 750);
  assert.deepEqual(baby.update(), ["idle-crawl-2-1"]);
  assert.equal(baby.turn(), "128");
  // A press lifts the baby facing the player, as its held frames are prepared.
  baby.pointer("pointerdown", 500, 750);
  assert.deepEqual([baby.href(), baby.turn()], ["#held-reference-0", "0"]);
});

test("the first frame of an action is read for the alignment only, and the update shows the frame after it", () => {
  // The idle goal crawls as above. The pop that starts it reads the only frame of the transition from state 3 to 4
  // and the first frame of transition 14 for their alignment, runs the cue of the second and shows the frame after.
  const baby = idleBaby({crawl: true, align: true, words: [804, 0, 0, 0, 0, 4, 0, 8, 120, 0, 0, 0, 0, 0]});
  assert.deepEqual(baby.land(), [["landing-1"], ["idle-4-5-1"]]);
  assert.equal(baby.cues(), 1);
  assert.equal(baby.at(), "translate(500 590)");
  // The first lap's visible frame puts the paws on the horizon. Each later alignment
  // puts the chest 8 pixels lower than on the previous lap.
  assert.deepEqual(baby.update(), ["idle-crawl-0-1"]);
  assert.equal(baby.at(), "translate(500 640)");
  assert.deepEqual(baby.update(), ["idle-crawl-2-1"]);
  assert.equal(baby.at(), "translate(500 648)");
  assert.deepEqual(baby.update(), ["idle-crawl-0-1"]);
  assert.equal(baby.at(), "translate(500 656)");
  assert.deepEqual(baby.words, []);
});

test("a script that looks at the player aims the head again when its next action turns the baby", () => {
  // The crawl as above, whose first script of action 11 looks at the player. The transition to state 4 that follows in
  // the same pop has a heading 20 units from the landing's, so the baby turns by them, and the head turns back. A
  // heading at most 6 units away turns neither.
  const words = () => [804, 0, 0, 0, 0, 4, 0, 8];
  const straight = ["aim", 5, 0];
  for (const [heading, aims] of [["20", [straight, ["aim", 3, -20]]], ["6", [straight]]]) {
    const baby = idleBaby({crawl: true, live: true, align: true, words: words()});
    baby.nodes["landing-1"].dataset.heading = "0";
    Object.assign(baby.nodes["idle-3-4-0"].dataset, {heading, liveFrame: "900"});
    baby.land();
    assert.equal(baby.turn(), aims.length > 1 ? heading : "0");
    const looks = baby.looks();
    assert.deepEqual(looks.slice(looks.findLastIndex(([kind]) => kind === "scriptUser") + 1), aims, heading);
  }
});

function landingBy(toys, turn, watch, prepare) {
  const baby = idleBaby({live: true, crawl: true, clothes: true, toys, words: [turn, watch * 4]});
  prepare?.(baby);
  // Give the turn time to settle after the initial rotation in the hand.
  for (let i = 2; i <= 24; i++) baby.nodes["landing-" + i] = baby.nodes["landing-1"];
  baby.press();
  baby.pointer("pointermove", 500, 590);
  baby.looks();
  baby.pointer("pointerup", 500, 590);
  return baby;
}

test("a near landing turns to the first closest toy and draws separately whether to follow it", () => {
  for (const [chance, watches] of [[49, true], [50, false]]) {
    const first = movableToy(460, 630), tied = movableToy(540, 630);
    const stored = movableToy(501, 592), tray = movableToy(501, 593);
    stored.dataset.chestSlot = "0";
    tray.dataset.chairSlot = "2";
    const toys = [stored, tray, movableToy(504, 590), movableToy(499, 589), movableToy(515, 670), first, tied];
    const baby = landingBy(toys, 40, chance);
    assert.equal(baby.href(), "#landing-0");
    assert.deepEqual(baby.looks().at(-1), watches ? ["follow", [460, 630]] : ["user"]);
    first.setAttribute("transform", "translate(560 620)");
    baby.updates(24);
    assert.equal(baby.turn(), "32");
    assert.deepEqual(baby.looks().at(-1), watches ? ["follow", [560, 620]] : ["user"]);
    assert.deepEqual(baby.words, []);
  }
});

test("a landing can follow loose feeding tools, jars and discs ahead of farther room toys", () => {
  for (const [item, details] of [["bottle", {nippleBall: "0,-12"}], ["spoon", {mouthBall: "0,-12"}],
                                 ["jar", {foodKind: "banana-food-jar"}], ["record", null]]) {
    const closer = details ? feedingObject(item, details, 460, 630) : looseRecord(item, 460, 630);
    const baby = landingBy([movableToy(580, 670)], 40, 0, page => {
      if (details) {
        showFeedingObjects(page, feedingObject("stored", {...details, chestSlot: "0"}, 501, 591),
          feedingObject("on-tray", {...details, chairSlot: "0"}, 501, 592), closer);
      } else {
        const query = page.scene.querySelectorAll;
        page.scene.querySelectorAll = selector => selector.includes("[data-record-layer]") ?
          [...query(selector), closer] : query(selector);
      }
    });
    assert.deepEqual(baby.looks().at(-1), ["follow", [460, 630]], item);
    closer.setAttribute("transform", "translate(515 625)");
    baby.updates(24);
    assert.deepEqual(baby.looks().at(-1), ["follow", [515, 625]], item);
    assert.equal(baby.turn(), "32", item);
  }
});

test("a landing skips non-toys and type 31 and stops following a toy put away", () => {
  const excluded = movableToy(505, 605), fixture = movableToy(495, 600);
  excluded.dataset.toyAdjectives = "6,0,31";
  fixture.dataset.toyAdjectives = "5,0,47";
  const toys = [excluded, fixture, movableToy(540, 610)];
  const baby = landingBy(toys, 40, 0);
  assert.deepEqual(baby.looks().at(-1), ["follow", [540, 610]]);
  toys.pop();
  baby.update();
  assert.deepEqual(baby.looks().at(-1), ["user"]);
});

test("the toy search on landing uses a strict rounded distance and accepts coincident draw points", () => {
  for (const [x, y, expected] of [[490, 739, "3"], [490, 740, "-10"], [500, 590, "0"], [490, 590, "-10"]]) {
    const baby = landingBy([movableToy(x, y)], 0, 0);
    baby.updates(24);
    assert.equal(baby.turn(), expected, [x, y].join(","));
  }
});

test("the rotation fudger speeds up toward its aim the shorter way round, slows down and lands on it", () => {
  assert.deepEqual([129, 128, -128, -129].map(normalizeTurn), [-127, 128, -128, 127]);
  // At a rate of 1000 the fudger gains 10/3 of a unit an update up to 10 and keeps nine tenths of its speed. From
  // turn 128 the shorter way to 0 counts as the way up, through the fold at 128.
  const fudger = {target: 0, velocity: 0, top: 10, step: 10 / 3};
  let turn = 128;
  const turns = Array.from({length: 4}, () => turn = aimFudger(fudger, turn));
  assert.deepEqual(turns, [-125, -119, -110, -100]);
  assert.equal(fudger.velocity, 9);
  // Within one step of the aim at rest it lands on it, and from 4 units away it takes one step first.
  const near = {target: 0, velocity: 0, top: 10, step: 10 / 3};
  assert.equal(aimFudger(near, 2), 0);
  assert.equal(aimFudger(near, -4), -1);
  assert.equal(aimFudger(near, -1), 0);
  assert.equal(near.velocity, 0);
});

test("a fudger with a lead slows down later and passes its aim before it comes back", () => {
  // The baby's roll fudger at the changing table's rate of 400: a top speed of 4, a step of 2 and a lead of 4, which
  // divides the distance the fudger would take to stop by 5. Without the lead it slows down in time.
  const aim = lead => {
    const fudger = {target: -8, velocity: 0, top: 4, step: 2, lead};
    let roll = 0;
    return Array.from({length: 7}, () => roll = aimFudger(fudger, roll));
  };
  assert.deepEqual(aim(4), [-2, -6, -10, -12, -11, -8, -8]);
  assert.deepEqual(aim(0), [-2, -6, -7, -8, -8, -8, -8]);
});

test("a crawler chooses a stride before turning in place toward the player", () => {
  for (const [x, y, energy, strideDraws] of [
    [300, 665, 60, 1],  // A short distance takes the 99 percent draw.
    [420, 715, 60, 0],  // Far enough for a fast stride but below the sharp turn threshold.
    [490, 751, 60, 1],  // A long turn away from the cursor takes the zero percent draw.
    [490, 751, 10, 2],  // Tired as well, so also draw for a slower stride.
    [300, 100, 60, 1],  // The waypoint below the horizon reverses the direct aim.
    [990, 640, 60, 0],  // Far to the side, the turn is smaller than 80.
  ]) {
    const words = [804, 0, 0, 0, 0, 4, 0, 8, 8];
    const state = createBabyState({getElementById: () => null}, draws(words), () => baby.binding);
    const baby = idleBaby({state, crawl: true, live: true, spins: true, words,
                           stored: { energy: "50", fullness: "50"}});
    baby.land();
    baby.update();
    baby.moveTo(300, 741);
    baby.update();
    // Keep the paws at y 610, between the horizon and the waypoint at y 630.
    baby.nodes["idle-crawl-2-1"].dataset.paws = "0,0 0,0 0,0 0,0";
    baby.moveTo(300, 610);
    baby.update();
    assert.equal(baby.turn(), "128");
    state.development[0] = 1;
    baby.nodes["babyz-storage"].dataset.energy = String(energy);
    baby.pointer("pointermove", x, y);
    // Draw the babble, phoneme, initial gaze and tired check in every case.
    baby.words.push(0, 0, 0, 0, 0, 0);
    assert.deepEqual(baby.update(), ["idle-5-4-0"]);
    assert.equal(baby.words.length, 2 - strideDraws, [x, y, energy].join(","));
  }
});

test("a baby turned away spins in place toward the player before its plan goes on", () => {
  // The baby crawls out at the room's bottom edge and is turned back to turn 128 as above, and is then moved into
  // the room, where the babble can be drawn.
  const baby = idleBaby({crawl: true, live: true, spins: true, words: [804, 0, 0, 0, 0, 4, 0, 8, 8]});
  baby.land();
  baby.update();
  baby.moveTo(500, 741);
  assert.deepEqual(baby.update(), ["idle-crawl-2-0"]);
  baby.moveTo(500, 650);
  assert.deepEqual(baby.update(), ["idle-crawl-2-1"]);
  // The update that finds the crawl at its end ends the idle goal and draws the babble (word 0) with its phoneme
  // (word 0). Its step 0 finds the baby turned 128 away and locomotes to the cursor in mode 11: state 27 draws for
  // its look (word 0) and finds the queue at its end, state 33 finds the turn outside -30 to 30, makes the tired draw
  // (word 0) and enters state 45, which pushes action 363 for a turn above the aim behind transition 16 to state 4.
  baby.words.push(0, 0, 0, 0);
  assert.deepEqual(baby.updates(2), [["idle-5-4-0"], ["idle-5-4-1"]]);
  assert.deepEqual(baby.resumes().slice(-1), ["babble"]);
  assert.deepEqual(baby.words, []);
  // The spin's first frame is read for the alignment only. The baby keeps its turn until the script switches the
  // rotation's aim on.
  assert.deepEqual(baby.update(), ["spin-363-1"]);
  assert.deepEqual([baby.turn(), baby.at()], ["128", "translate(500 650)"]);
  // With the aim on the turn moves toward 0, the way up through the fold, and the pivot, ball 71, stays where the
  // frame before had it: 2 pixels right and 3 down of where this frame carries it.
  assert.deepEqual(baby.update(), ["spin-363-2"]);
  assert.deepEqual([baby.turn(), baby.at()], ["-125", "translate(498 647)"]);
  assert.deepEqual(baby.update(), ["spin-363-3"]);
  assert.deepEqual([baby.turn(), baby.at()], ["-119", "translate(498 647)"]);
  // The script switches the aim off before the last frame, and the pivot holds to the action's end.
  assert.deepEqual(baby.update(), ["spin-363-4"]);
  assert.deepEqual([baby.turn(), baby.at()], ["-119", "translate(500 650)"]);
  // State 45 returns to state 33, which finds the turn still outside the range, draws (word 0) and spins again:
  // action 364 for a turn below the aim, about ball 72, which these frames carry at one point. The fudger keeps the
  // speed the last spin left.
  baby.words.push(0);
  assert.deepEqual(baby.updates(3), [["spin-364-1"], ["spin-364-2"], ["spin-364-3"]]);
  assert.deepEqual([baby.turn(), baby.at()], ["-100", "translate(500 650)"]);
  assert.deepEqual(baby.words, []);
  // The spins go on until state 33 finds the turn within range. Babble plays the action 3 it saved in state 5.
  // Its prepared frame is shown at turn 0.
  baby.words.push(...Array(40).fill(0));
  let turn = Number(baby.turn()), shown = baby.update();
  for (let count = 0; count < 80 && shown[0].startsWith("spin-"); count++) {
    turn = Number(baby.turn());
    shown = baby.update();
  }
  assert.ok(Math.abs(turn) <= 30, `the spins ended at turn ${turn}`);
  assert.deepEqual(shown, ["idle-4-0"]);
  assert.equal(baby.turn(), "0");
});

test("turning to the player waits for the dirty diaper fuss and its repeat", () => {
  // The idle crawl turns the baby away at the room's edge. Once back inside the room, Babble needs a turn.
  const state = createBabyState({getElementById: () => null}, () => 0, () => null);
  state.diaper = {status: 1, time: 0, countdown: 100_000, block: 140};
  const baby = idleBaby({state, poop: true, crawl: true, live: true, spins: true, words: [804, 0, 0, 0, 0, 4, 0, 8, 8]});
  // A prepared frame without live drawing faces forward. Keep the turn through the fuss and sitting transitions.
  for (const node of Object.values(baby.nodes)) if (node.dataset?.hitBalls) node.dataset.liveFrame ??= "500";
  baby.land();
  baby.update();
  baby.moveTo(500, 741);
  baby.update();
  baby.moveTo(500, 400);
  assert.deepEqual(baby.update(), ["idle-crawl-2-1"]);
  // The first fuss uses the long script. Feed the repeat draw once action 2 has sat the baby again.
  baby.words.push(...Array(30).fill(0));
  const frames = [];
  for (let i = 0; i < 32 && baby.href() !== "#planner-1"; i++) frames.push(...baby.update());
  assert.ok(frames.includes("fuss-644-0-21"), frames.join(" "));
  assert.deepEqual([baby.href(), baby.turn()], ["#planner-1", "128"]);
  // Word 4 repeats the fuss once with 104 and the shorter script of 644 (word 12).
  baby.words.unshift(4, 12);
  const repeat = baby.updates(24).flat();
  const last = repeat.indexOf("fuss-644-3-14");
  assert.ok(last >= 0 && repeat.indexOf("spin-363-1") > last, repeat.join(" "));
  assert.deepEqual(baby.resumes().slice(-1), ["babble"]);
});

test("a page without the spins turns a baby turned away to the player at once", () => {
  // Without the spins Babble turns the baby to 0 at once. Action 3 follows the transition from state 5 to 4.
  const baby = idleBaby({crawl: true, live: true, words: [804, 0, 0, 0, 0, 4, 0, 8, 8]});
  baby.land();
  baby.update();
  baby.moveTo(500, 741);
  baby.update();
  baby.moveTo(500, 400);
  baby.update();
  baby.words.push(0, 0);
  assert.deepEqual(baby.update(), ["idle-5-4-0"]);
  assert.equal(baby.turn(), "0");
  assert.deepEqual(baby.words, []);
  baby.words.push(20, 20);
  assert.deepEqual(baby.updates(2), [["idle-5-4-1"], ["idle-4-0"]]);
});

// A movable toy shown in the room, 20 pixels square about its place.
const floorToy = (x, y) => ({id: "ball", dataset: {toyKind: "ball", drawRect: "-10,-10,10,10"},
                             getAttribute: name => name === "transform" ? `translate(${x} ${y})` : null});
// The draws that give the baby the goal that plays with a toy and its pick-up plan. The filter draws for its match, for
// the shelf's toys and for the toy (words 0), and not for brain value 3, which a new baby has at 0. Word 1804, a 451
// of the 503, passes the babble, the idle goal and LookAroundAtToys and draws the goal. Word 80, a 20, selects the
// pick-up, word 200, a 50, asks for no sound, word 40, a 10, leaves byte 0x461c clear, and state 27 draws for its look
// (word 0).
const PLAY_WORDS = [0, 0, 0, 1804, 80, 200, 40, 0];

test("a baby in a dirty diaper fusses before picking up the same toy", () => {
  const toy = movableToy(500, 690);
  const state = poopState({status: 1, time: 0, countdown: 100_000, block: 140});
  state.emotions = [];
  // The ordinary pick-up leaves the sit flag clear. A draw of 49 starts 695 for six seconds of emotion 2
  // (draw 74). After the look, 630 picks voice 113 and 644 takes its fourth script.
  const baby = idleBaby({state, poop: true, crawl: true, live: true, spins: true, walk: true, play: true,
                         entry: "24,24", toys: [toy], words: [...PLAY_WORDS.slice(0, -1), 196, 12, 296, 0, 4, 12]});
  baby.moveTo(500, 650);
  assert.deepEqual(baby.entered(), ["reach-24-3-0"]);
  assert.deepEqual(baby.words, []);
  assert.deepEqual(state.emotions, [{emotion: 2, about: null, priority: 75, strength: 25, updates: 84}]);
  baby.words.push(...Array(100).fill(0));
  assert.deepEqual(baby.updates(15).flat(), Array.from({length: 15}, (_, i) => "fuss-644-3-" + i));
  assert.equal(baby.cues(), 2);
  assert.deepEqual(baby.voices(), ["113a"]);
  assert.deepEqual(baby.sent("toy-baby-hold"), []);
  // No repeat. The baby sits, then reaches for the toy without drawing a new goal.
  for (let i = 0; i < 15 && !baby.sent("toy-baby-hold").length; i++) baby.update();
  assert.deepEqual(baby.sent("toy-baby-hold"), [{toy: toy.id}]);
  assert.deepEqual(baby.resumes(), ["playWithSprite"]);
  assert.equal(state.diaper.status, 1);
});

test("a draw of 50 skips a diaper fuss and a pick-up's sit flag bypasses the draw", () => {
  for (const sit of [false, true]) {
    const state = createBabyState({getElementById: () => null}, () => 0, () => null);
    state.diaper = {status: 1, time: 0, countdown: 100_000, block: 140};
    state.emotions = [];
    // A sit (draw 9) goes straight to the duration (three seconds) and emotion (draw 75).
    const words = [...PLAY_WORDS.slice(0, -2), ...(sit ? [36, 0, 300, 0, 0, 8] : [40, 200, 0])];
    const baby = idleBaby({state, poop: true, crawl: true, live: true, spins: true, walk: true, play: true,
                           entry: "24,24", toys: [movableToy(500, 690)], words});
    baby.moveTo(500, 650);
    assert.deepEqual(baby.entered(), ["reach-24-3-0"]);
    assert.deepEqual(state.emotions, sit ? [{emotion: 1, about: null, priority: 75, strength: 25, updates: 42}] : []);
    baby.words.push(...Array(20).fill(0));
    assert.deepEqual(baby.update(), [sit ? "fuss-644-0-0" : "idle-3-4-0"]);
  }
});

test("the goal that plays with a toy joins the draw with the toy its filter finds, before the poop", () => {
  const shell = [0, 0, 1024, 768];
  const toy = floorToy(500, 690);
  assert.deepEqual(searchGoals([200, 200, 300, 300], shell, false, true, null, () => toy).slice(-2),
                   [{name: "playWithSprite", weight: 52, sprite: toy}, {name: "poop", weight: 500}]);
  assert.equal(searchGoals([200, 200, 300, 300], shell, false, false, null, () => null).length, 3);
});

function discoveryToy(id, toyKind = "star-ball", toyClass = 10003) {
  const toy = movableToy(500, 690);
  toy.id = id;
  Object.assign(toy.dataset, {toyKind, toyClass: String(toyClass)});
  return toy;
}

// Kitchen models use their own selectors and grip points outside the ordinary toy list.
function feedingObject(id, data, x = 500, y = 690) {
  const toy = movableToy(x, y);
  toy.id = id;
  delete toy.dataset.toyKind;
  delete toy.dataset.toySize;
  Object.assign(toy.dataset, data);
  return toy;
}

function showFeedingObjects(baby, ...toys) {
  for (const toy of toys) baby.nodes[toy.id] = toy;
  const query = baby.scene.querySelectorAll;
  baby.scene.querySelectorAll = selector =>
    selector === "[data-nipple-ball], [data-mouth-ball], [data-food-kind]" ? toys : query(selector);
}

function finishGiving(giver, baby, toy) {
  for (let i = 0; i < 40 && !giver.sent("toy-baby-drop").length; i++) giver.update();
  assert.deepEqual(giver.sent("toy-baby-drop"), [{toy: toy.id}]);
  delete toy.dataset.babyHolder;
  toy.setAttribute("transform", "translate(500 690)");
  for (const {group} of WALK.groups) baby.nodes[group + (WALK_GROUPS[group][0] - 1)].dataset.pivots = PLAY_PIVOTS;
  for (let i = 0; i < 40 && !baby.sent("toy-baby-hold").length; i++) baby.update();
  assert.deepEqual(baby.sent("toy-baby-hold"), [{toy: toy.id}], baby.resumes().join(", "));
}

// A third baby makes its own ordinary choice while the first takes a toy to the second.
function playNearGift({spoon = false, known = true, favorite = false, extra = false, personality = false,
                       draws = PLAY_WORDS, hidden = false} = {}) {
  const tool = spoon && kitchenGift("spoon", {food: "", edible: "0", toyClass: "10071"});
  const {left} = giftPair({sizes: spoon ? [] : extra ? [40, 75] : [40], foods: spoon ? [tool] : [],
                           carry: true, stage: 1, prefix: "playmate1-"});
  for (let i = 0; i < 32 && !left.heldBall(); i++) left.update();
  assert.equal(left.heldBall(), "119");
  const held = tool || left.nodes["toy-40"];
  const loose = tool && extra ? kitchenGift("spoon", {food: "", edible: "0", toyClass: "10071"}) : left.nodes["toy-75"];
  if (tool && loose) loose.id = "loose-spoon";
  if (!tool) {
    if (personality) Object.assign(held.dataset, personalityToy(held.id, "star-ball", 10003, 2, 40).dataset);
    else held.dataset.toyClass = "10003";
    if (loose) Object.assign(loose.dataset, {toyKind: personality ? "duo-ball" : held.dataset.toyKind, toyClass: "10004"});
  }
  held.dataset.babyHolder = "main";
  held.setAttribute("transform", "translate(500 740)");
  if (hidden) left.room.setAttribute("display", "none");
  const state = createBabyState({getElementById: () => null}, () => 0, () => null);
  if (known) state.spriteAssociations.set(Number(held.dataset.toyClass), 0);
  const baby = idleBaby({state, shared: left, prefix: "playmate2-", investigate: true, entry: "24,24",
                         stored: favorite ? {favoriteToys: "93"} : null, crawl: true, live: true, spins: true,
                         walk: true, play: true, hold: true, words: [...draws, ...Array(250).fill(300)]});
  if (tool) showFeedingObjects(baby, tool, ...(loose ? [loose] : []));
  left.state.attention.noticed.set(baby.room, Infinity);
  baby.moveTo(500, 650);
  baby.entered();
  return {baby, giver: left, held, loose};
}

test("ordinary play follows a familiar empty Spoon until the playmate drops it", () => {
  const {giver, baby, held} = playNearGift({spoon: true});
  assert.deepEqual(baby.resumes(), ["playWithSprite"]);
  assert.deepEqual(baby.sent("toy-baby-hold"), []);
  finishGiving(giver, baby, held);
  assert.deepEqual(baby.sent("spoon-bite"), []);
});

test("ordinary play counts a loose Spoon and a playmate's Spoon once each", () => {
  for (const index of [1, 2]) {
    // List the held Spoon first in the Kitchen layer. GetAllToys puts it last, after the room.
    const {giver, baby, held, loose} = playNearGift({spoon: true, extra: true,
      draws: [0, 0, index * 4, ...PLAY_WORDS.slice(3)]});
    if (index === 1) finishGiving(giver, baby, held);
    else {
      baby.updates(5);
      assert.deepEqual(baby.sent("toy-baby-hold"), [{toy: loose.id}]);
      assert.equal(giver.heldBall(), "119");
    }
  }
});

test("ordinary play stops following the toy when a playmate leaves or the player takes it", () => {
  for (const taken of [true, false]) {
    const {giver, baby, held} = playNearGift();
    assert.deepEqual(baby.resumes(), ["playWithSprite"]);
    if (taken) {
      delete held.dataset.babyHolder;
      baby.handTakes(held.id);
    } else giver.room.setAttribute("display", "none");
    held.setAttribute("transform", "translate(500 690)");
    baby.updates(20);
    assert.notEqual(baby.resumes().at(-1), "playWithSprite");
    for (const event of ["toy-baby-hold", "toy-swat", "toy-used"]) assert.deepEqual(baby.sent(event), []);
  }
});

test("ordinary play skips an unfamiliar toy or an absent playmate and respects a toy still in hand", () => {
  for (const options of [{known: false}, {hidden: true}]) {
    const {baby} = playNearGift({...options, draws: Array(6).fill(1804)});
    assert.ok(!baby.resumes().includes("playWithSprite"));
  }
  for (const swat of [true, false]) {
    const draws = [...PLAY_WORDS];
    if (swat) draws[4] = 0;
    const {giver, baby, held} = playNearGift({draws});
    assert.equal(baby.resumes()[0], "playWithSprite");
    held.setAttribute("transform", "translate(500 690)");
    baby.updates(20);
    assert.equal(giver.heldBall(), "119");
    for (const event of ["toy-baby-hold", "toy-swat", "toy-used"]) assert.deepEqual(baby.sent(event), []);
  }
});

test("a favorite draw can select the playmate's copy after a loose copy with the same word", () => {
  // First draw the common word, then copy 1. A draw of 25 keeps the favorite despite its unknown class.
  const {giver, baby, held} = playNearGift({extra: true, favorite: true, known: false,
    draws: [0, 0, 4, 100, ...PLAY_WORDS.slice(3)]});
  assert.deepEqual(baby.resumes(), ["playWithSprite"]);
  finishGiving(giver, baby, held);
});

test("a personality favorite in a playmate's hand can lead to a loose copy of that concept", () => {
  const {giver, baby, loose} = playNearGift({extra: true, personality: true,
    draws: [0, 0, 0, 100, ...PLAY_WORDS.slice(3)]});
  baby.updates(5);
  assert.deepEqual(baby.sent("toy-baby-hold"), [{toy: loose.id}]);
  assert.equal(giver.heldBall(), "119");
});

test("ordinary idle play draws among copies of familiar classes, even at zero or negative strength", () => {
  function pick(strength, index, favorite = false, investigate = true) {
    const toys = [discoveryToy("rattle", "rattle", 10061), discoveryToy("first"), discoveryToy("second")];
    const state = createBabyState({getElementById: () => null}, () => 0, () => null);
    state.spriteAssociations.set(10003, strength);
    // A single favorite draws only the 25 percent test. At 24 the shelf and ordinary toy draws still follow.
    const draws = favorite ? [index * 4, 0, 0] : [0, index * 4];
    const baby = idleBaby({state, toys, investigate, crawl: true, live: true, spins: true, walk: true, play: true,
                           entry: "24,24", stored: favorite ? {favoriteToys: "90"} : null,
                           words: [0, ...draws, ...PLAY_WORDS.slice(3), ...Array(20).fill(0)]});
    baby.moveTo(500, 650);
    baby.entered();
    baby.updates(5);
    return baby.sent("toy-baby-hold");
  }
  assert.deepEqual(pick(0, 0), [{toy: "first"}]);
  assert.deepEqual(pick(-10, 1), [{toy: "second"}]);
  assert.deepEqual(pick(0, 24, true), [{toy: "first"}]);
  // A preview without the investigation actions keeps ordinary play available.
  assert.deepEqual(pick(0, 0, false, false), [{toy: "rattle"}]);
});

test("ordinary play and favorite searches pick a loose copy ahead of one on a high chair tray", () => {
  for (const favorite of [false, true]) {
    const tray = discoveryToy("tray"), loose = discoveryToy("loose");
    tray.dataset.chairSlot = "3";
    // A single favorite passes the 25 percent check. An ordinary draw selects the first match.
    const draws = favorite ? [100] : [0, 0];
    const baby = idleBaby({toys: [tray, loose], entry: "24,24", crawl: true, live: true, spins: true,
                           walk: true, play: true, stored: favorite ? {favoriteToys: "88"} : null,
                           words: [0, ...draws, ...PLAY_WORDS.slice(3), ...Array(20).fill(0)]});
    baby.moveTo(500, 650);
    baby.entered();
    baby.updates(5);
    assert.deepEqual(baby.sent("toy-baby-hold"), [{toy: loose.id}]);
  }
});

test("ordinary play can pick up a familiar Spoon while an unfamiliar Bottle waits for investigation", () => {
  const state = createBabyState({getElementById: () => null}, () => 0, () => null);
  state.spriteAssociations.set(10071, 0);
  const baby = idleBaby({state, investigate: true, crawl: true, live: true, spins: true, walk: true, play: true,
                         entry: "24,24", words: [...PLAY_WORDS, ...Array(20).fill(0)]});
  const spoon = feedingObject("spoon", {mouthBall: "0,-12", toyClass: "10071", toySize: "60", holdBall: "0,0"});
  const bottle = feedingObject("bottle", {nippleBall: "0,-12", toyClass: "10072", toySize: "60", holdBall: "0,0"});
  showFeedingObjects(baby, bottle, spoon);
  baby.moveTo(500, 650);
  baby.entered();
  baby.updates(5);
  assert.deepEqual(baby.sent("toy-baby-hold"), [{toy: spoon.id}]);
  assert.deepEqual(baby.sent("spoon-bite"), []);
});

test("ordinary play checks all four toy values at 50 percent and a favorite bypasses that match", () => {
  function pick(draw, changes, favorite = false) {
    const first = personalityToy("first", "star-ball", 10003, 2);
    const second = personalityToy("second", "rattle", 10061, 45);
    const values = first.dataset.toyAdjectives.split(",");
    first.dataset.toyAdjectives = Object.assign(values, changes).join(",");
    // A single favorite stays on a draw of 25. Otherwise draw the shelf chance and index zero.
    const draws = favorite ? [100] : [0, 0];
    const baby = idleBaby({toys: [first, second], entry: "24,24", crawl: true, live: true, spins: true,
                           walk: true, play: true, stored: favorite ? {favoriteToys: "88"} : null,
                           words: [draw * 4, ...draws, ...PLAY_WORDS.slice(3), ...Array(20).fill(0)]});
    baby.moveTo(500, 650);
    baby.entered();
    baby.updates(5);
    return baby.sent("toy-baby-hold");
  }
  for (const index of [15, 16, 18, 31]) {
    assert.deepEqual(pick(49, {[index]: 1}), [{toy: "first"}]);
    assert.deepEqual(pick(50, {[index]: 1}), [{toy: "second"}]);
  }
  assert.deepEqual(pick(50, {15: 0, 16: -1, 18: 0, 31: 0}), [{toy: "first"}]);
  assert.deepEqual(pick(50, {15: 1}, true), [{toy: "first"}]);
  assert.deepEqual(pick(49, {0: 5}), [{toy: "second"}]);
  assert.deepEqual(pick(50, {2: 31}), [{toy: "second"}]);
});

test("a toy search with no adjective matches leaves the next draw for the goal", () => {
  const toy = personalityToy("first", "star-ball", 10003, 2);
  const values = toy.dataset.toyAdjectives.split(",");
  values[31] = "1";
  toy.dataset.toyAdjectives = values.join(",");
  const baby = idleBaby({toys: [toy], entry: "24,24", crawl: true, live: true, spins: true,
                         walk: true, play: true, words: [200, 0, 1004, ...Array(61).fill(0)]});
  baby.moveTo(500, 650);
  baby.entered();
  assert.deepEqual(baby.resumes(), ["lookAroundAtToys"]);
  assert.equal(baby.words.length, 61);
});

test("idle play can still pick an unfamiliar favorite before checking classes", () => {
  const toy = discoveryToy("rattle", "rattle", 10061);
  const baby = idleBaby({toys: [toy], investigate: true, crawl: true, live: true, spins: true, walk: true, play: true,
                         entry: "24,24", stored: {favoriteToys: "90"},
                         words: [0, 100, ...PLAY_WORDS.slice(3), ...Array(20).fill(0)]});
  baby.moveTo(500, 650);
  baby.entered();
  baby.updates(5);
  assert.deepEqual(baby.sent("toy-baby-hold"), [{toy: toy.id}]);
});

test("a newborn with no familiar classes can look around and learn without an ordinary toy draw", () => {
  const toy = discoveryToy("first"), state = createBabyState({getElementById: () => null}, () => 0, () => null);
  // Match, shelf, then 251 chooses LookAroundAtToys. The first zero ends the look and the next selects the toy.
  const baby = idleBaby({state, toys: [toy], investigate: true, entry: "24,24", crawl: true, live: true, spins: true,
                         walk: true, play: true, words: [0, 0, 1004, ...Array(61).fill(0)]});
  baby.moveTo(500, 650);
  baby.entered();
  assert.deepEqual(baby.resumes(), ["lookAroundAtToys"]);
  assert.equal(baby.words.length, 61);
  baby.updates(4);
  assert.ok(baby.resumes().includes("investigateSprite"));
  assert.equal(state.spriteAssociations.get(Number(toy.dataset.toyClass)), 0);
});

test("a quiet Red Toy Car draws the baby's gaze out to the cursor's distance", () => {
  // The baby's right edge is 500 + the 12-pixel ball radius + the 5-pixel frame margin.
  // The car sends no turn or beep event. Only the ordinary attention check can notice it.
  for (const [kind, rating, gap, scan, seen] of [
    ["toy-car", 60, 299, "floor", true], ["toy-car", 60, 300, "floor", false],
    ["toy-car", 50, 150, "floor", false], ["toy-car", 51, 150, "floor", true],
    ["star-ball", -1, 149, "floor", true], ["star-ball", -1, 150, "floor", false],
    ["toy-car", 60, 200, "drop", true], ["toy-car", undefined, 200, "hand", true],
  ]) {
    const state = unmindful(createBabyState({getElementById: () => null}, () => 0, () => null));
    const x = 517 + gap, toy = movableToy(x, 650, 40);
    toy.id = toy.dataset.toyKind = kind;
    if (rating !== undefined) toy.dataset.toyAdjectives = [6, -1, kind === "toy-car" ? 1 : 2,
      ...Array(34).fill(-1), rating, 0].join(",");
    const baby = idleBaby({state, toys: [toy], glance: true, entry: "24,24", sit: 3, crawl: true,
                           live: true, spins: true, walk: true, play: true, suckle: true, words: Array(100).fill(80)});
    baby.nodes[toy.id] = toy;
    baby.moveTo(500, 650);
    baby.entered();
    baby.looks();
    if (scan === "hand") baby.handTakes(toy.id);
    state.attention.dropped = scan === "drop";
    state.ticks = scan === "floor" ? 41 : scan === "hand" ? 4 : 1;
    baby.update();
    const label = [kind, rating, gap, scan].join(" ");
    assert.equal(state.attention.noticed.has(toy), seen, label);
    assert.deepEqual(baby.looks().filter(([kind]) => kind === "follow"), seen ? [["follow", [x, 650]]] : [], label);
  }
});

for (const placed of [false, true]) {
  test("a newborn notices an unnamed floor toy " + (placed ? "when put down" : "on the 42nd update"), () => {
    const state = unmindful(createBabyState({getElementById: () => null}, () => 0, () => null));
    const toy = discoveryToy("first");
    const baby = idleBaby({state, toys: [toy], investigate: true, glance: true, entry: "24,24", sit: 3, crawl: true,
                           live: true, spins: true, walk: true, play: true, hold: true, words: Array(100).fill(80)});
    baby.moveTo(500, 650);
    baby.nodes[toy.id] = toy;
    baby.entered();
    assert.deepEqual(baby.resumes(), ["babble"]);
    state.ticks = 40;
    state.attention.dropped = placed;
    baby.update();
    if (placed) {
      // Event 21 with the cursor puts play at priority 98 ahead of investigation at 75.
      assert.deepEqual(baby.resumes(), ["babble", "playWithSprite"]);
    } else {
      // Event 19 leaves investigation waiting for the end of the current babble, ahead of priority-25 play.
      assert.equal(state.spriteAssociations.size, 0);
      baby.update();
      assert.ok(state.attention.noticed.has(toy));
      // Babble runs for at least five seconds. Draw 90 to finish it on the next completed action.
      state.ticks = state.developmentTicks = 70;
      baby.words.fill(360);
      for (let i = 0; i < 6 && baby.resumes().length === 1; i++) baby.update();
      assert.equal(baby.resumes()[1], "investigateSprite", baby.resumes().join(", "));
      baby.words.fill(0);
      for (let i = 0; i < 20 && !state.spriteAssociations.size; i++) baby.update();
      assert.equal(state.spriteAssociations.get(Number(toy.dataset.toyClass)), 0);
    }
  });
}

for (const placed of [false, true]) {
  test("a familiar unnamed toy gets a play event " + (placed ? "after landing" : "on the 42nd update"), () => {
    const state = unmindful(createBabyState({getElementById: () => null}, () => 0, () => null));
    const toy = discoveryToy("familiar");
    state.spriteAssociations.set(Number(toy.dataset.toyClass), 0);
    const baby = idleBaby({state, toys: [toy], investigate: true, glance: true, entry: "24,24", sit: 3, crawl: true,
                           live: true, spins: true, walk: true, play: true, hold: true, words: Array(100).fill(80)});
    baby.moveTo(500, 650);
    baby.nodes[toy.id] = toy;
    baby.entered();
    assert.deepEqual(baby.resumes(), ["babble"]);
    // A wanted ball raises event 19's priority to 98. Event 21 from the cursor already has that priority.
    if (!placed) state.want = {concept: 88, strength: 50, start: 0};
    state.ticks = 40;
    state.attention.dropped = placed;
    baby.update();
    if (!placed) {
      assert.deepEqual(baby.resumes(), ["babble"]);
      baby.update();
    }
    assert.deepEqual(baby.resumes(), ["babble", "playWithSprite"]);
    assert.equal(state.development[1], 0);
  });
}

test("a search during a cry gives the matching toy priority 98 and keeps its attitude bonus", () => {
  const toy = discoveryToy("first");
  const traits = {spriteAssociations: new Map([[10003, 50]])};
  const choices = searchGoals([200, 200, 300, 300], [0, 0, 1024, 768], true, false, () => false,
                              () => toy, null, null, traits);
  assert.deepEqual(choices, [{name: "idle", weight: 50},
                             {name: "playWithSprite", sprite: toy, weight: 233, priority: 98}]);
});

test("a search during a cry finds the nearest matching toy without a new event or a favorite", () => {
  const first = discoveryToy("farther"), near = discoveryToy("nearest", "duo-ball", 10004);
  first.setAttribute("transform", "translate(750 690)");
  const state = cryingState({concept: 88});
  const baby = idleBaby({state, toys: [first, near], investigate: true, voice: true, cry: true, crawl: true,
                         live: true, spins: true, walk: true, play: true, entry: "24,24", words: [0, 0, 0]});
  baby.moveTo(500, 650);
  baby.entered();
  // HandleCrying sees one entry sound frame left before PopScript (0x52f0cf), so it draws nothing.
  // Skip the cry goal, miss Comforting, pass Idle with a draw of 51 and grab the toy at 20 percent.
  baby.words.push(0, 300, 204, 80, ...Array(60).fill(300));
  for (let i = 0; i < 10 && !baby.sent("toy-baby-hold").length; i++) baby.update();
  assert.deepEqual(baby.sent("toy-baby-hold"), [{toy: near.id}]);
  assert.equal(state.voice.cry.sub, 4);
});

test("a baby crying for a ball finds the nearer copy in the hand and respects a later grab", () => {
  for (const regrab of [false, true]) {
    const far = discoveryToy("far"), near = discoveryToy("near", "duo-ball", 10004);
    far.setAttribute("transform", "translate(750 690)");
    const state = cryingState({concept: 88});
    const baby = idleBaby({state, toys: [far, near], investigate: true, voice: true, cry: true, crawl: true,
                           live: true, spins: true, walk: true, play: true, entry: "24,24", words: [0, 0, 0]});
    baby.moveTo(500, 650);
    baby.entered();
    baby.nodes[near.id] = near;
    baby.handTakes(near.id);
    near.babyzGrip = {held: true};
    // The empty search finds the ball before the hand waves or offers it.
    baby.words.push(0, 300, 204, 80, ...Array(60).fill(300));
    baby.update();
    assert.deepEqual(baby.resumes(), ["playWithSprite"]);
    if (regrab) {
      near.babyzGrip.held = false;
      near.babyzGrip = {held: true};
    }
    for (let i = 0; i < 9 && !baby.sent("toy-baby-hold").length; i++) baby.update();
    if (regrab) {
      assert.deepEqual(baby.sent("toy-baby-hold"), []);
      assert.deepEqual(baby.sent("toy-used"), []);
      assert.equal(baby.scene.dataset.heldToy, near.id);
    } else {
      assert.deepEqual(baby.sent("toy-baby-hold"), [{toy: near.id, offered: true}]);
      assert.equal(state.voice.cry.sub, 4);
    }
  }
});

test("a baby crying for milk can take a held bottle unless a baby is drinking from it", () => {
  for (const drinking of [false, true]) {
    const state = cryingState({concept: 108});
    const baby = idleBaby({state, investigate: true, voice: true, cry: true, crawl: true, live: true, spins: true,
                           walk: true, play: true, entry: "24,24", words: [0, 0, 0]});
    const bottle = kitchenGift("bottle", {held: "true", hand: "500,690"});
    showFeedingObjects(baby, bottle);
    baby.moveTo(500, 650);
    baby.entered();
    baby.handTakes(bottle.id);
    bottle.babyzGrip = {held: !drinking};
    baby.words.push(0, 300, 204, 0, 80, ...Array(60).fill(300));
    baby.update();
    assert.deepEqual(baby.resumes(), [drinking ? "idle" : "playWithSprite"]);
    for (let i = 0; i < 9 && !baby.sent("toy-baby-hold").length; i++) baby.update();
    assert.deepEqual(baby.sent("toy-baby-hold"), drinking ? [] : [{toy: bottle.id, offered: true}]);
    assert.deepEqual(baby.sent("suckle-start"), []);
    if (drinking) assert.equal(baby.scene.dataset.heldToy, bottle.id);
    else assert.equal(state.voice.cry.sub, 4);
  }
});

test("a baby crying for milk or a spoonful picks up the nearest free copy without taking a bite", () => {
  for (const [concept, data] of [[108, {nippleBall: "0,-24", suckle: ""}],
                                [111, {mouthBall: "0,-12", food: "banana-food-jar"}]]) {
    const state = cryingState({concept});
    const baby = idleBaby({state, investigate: true, voice: true, cry: true, crawl: true, live: true, spins: true,
                           walk: true, play: true, entry: "24,24", words: [0, 0, 0]});
    const tool = (id, extra, x, y) => feedingObject(id, {...data, holdBall: "0,0", ...extra}, x, y);
    const near = tool("near");
    showFeedingObjects(baby, tool("far", {}, 750), tool("tray", {chairSlot: "0"}, 500, 650),
      tool("stored", {chestSlot: "1"}, 500, 650), tool("sibling", {babyHolder: "playmate1-"}, 500, 650),
      tool("hand", {held: "true"}, 500, 650), near);
    baby.moveTo(500, 650);
    baby.entered();
    // The entry sound is still playing. Miss the cry and comfort draws, pass Idle and draw size 55.
    baby.words.push(0, 300, 204, 0, 80, ...Array(60).fill(300));
    for (let i = 0; i < 10 && !baby.sent("toy-baby-hold").length; i++) baby.update();
    assert.deepEqual(baby.sent("toy-baby-hold"), [{toy: near.id}], String(concept));
    assert.equal(state.voice.cry.sub, 4);
    assert.deepEqual(baby.sent("meal"), []);
    assert.deepEqual(baby.sent("suckle-start"), []);
    assert.deepEqual(baby.sent("spoon-bite"), []);
  }
});

function cryingForHeldMilk() {
  const {holder, bottle} = playmateWithBottle();
  const state = cryingState({concept: 108});
  const baby = idleBaby({state, investigate: true, voice: true, cry: true, crawl: true, live: true, spins: true,
                         walk: true, play: true, hold: true, entry: "24,24", words: [0, 0, 0],
                         shared: holder, prefix: "playmate2-"});
  holder.state.attention.noticed.set(baby.room, Infinity);
  // The approach can end on a walking frame. Supply the hand and the point between the
  // hands (119 and 120) there so state 36 can measure the bottle before picking it up.
  for (const {group} of WALK.groups) baby.nodes[group + (WALK_GROUPS[group][0] - 1)].dataset.pivots = PLAY_PIVOTS;
  bottle.setAttribute("transform", "translate(500 740)");
  showFeedingObjects(baby, bottle);
  baby.moveTo(500, 650);
  baby.entered();
  // Miss the cry and comfort draws, pass Idle and try a pickup. The giver already drew the size.
  baby.words.push(0, 300, 204, 80, ...Array(400).fill(300));
  return {baby, state, holder, bottle};
}

test("a baby crying for milk can collect a nearer bottle a playmate puts down on the way", () => {
  const {baby, state, holder, bottle} = cryingForHeldMilk();
  const farther = kitchenGift("bottle");
  farther.id = "farther-bottle";
  farther.setAttribute("transform", "translate(750 690)");
  showFeedingObjects(baby, farther, bottle);
  baby.update();
  assert.equal(baby.resumes().at(-1), "playWithSprite");
  assert.deepEqual(baby.sent("toy-baby-hold"), []);
  for (let i = 0; i < 40 && !holder.sent("toy-baby-drop").length; i++) holder.update();
  assert.deepEqual(holder.sent("toy-baby-drop"), [{toy: bottle.id}]);
  delete bottle.dataset.babyHolder;
  bottle.setAttribute("transform", "translate(500 690)");
  const shown = [];
  for (let i = 0; i < 40 && !baby.sent("toy-baby-hold").length; i++) shown.push(...baby.update());
  assert.deepEqual(baby.sent("toy-baby-hold"), [{toy: bottle.id}], [baby.resumes(), baby.at(), shown].join(" "));
  assert.equal(state.voice.cry.sub, 4);
  assert.deepEqual(baby.sent("suckle-start"), []);
});

test("a baby crying for milk can approach a playmate's bottle without taking it or settling", () => {
  const {baby, state, holder, bottle} = cryingForHeldMilk();
  bottle.setAttribute("transform", "translate(500 690)");
  baby.updates(12);
  assert.equal(baby.resumes()[0], "playWithSprite");
  assert.equal(holder.heldBall(), "119");
  for (const event of ["toy-baby-hold", "toy-swat", "toy-used"]) assert.deepEqual(baby.sent(event), []);
  assert.equal(state.voice.cry.concept, 108);
  assert.notEqual(state.voice.cry.sub, 4);
});

test("a baby crying for milk ignores a hidden holder and favors a loose bottle on a tie", () => {
  for (const hidden of [true, false]) {
    const {baby, holder, bottle} = cryingForHeldMilk();
    const loose = kitchenGift("bottle", {toySize: "55"});
    loose.id = "loose-bottle";
    bottle.setAttribute("transform", hidden ? "translate(500 660)" : loose.getAttribute("transform"));
    if (hidden) holder.room.setAttribute("display", "none");
    showFeedingObjects(baby, loose, bottle);
    for (let i = 0; i < 15 && !baby.sent("toy-baby-hold").length; i++) baby.update();
    assert.deepEqual(baby.sent("toy-baby-hold"), [{toy: loose.id}]);
    assert.equal(holder.heldBall(), "119");
  }
});

test("a search during a cry ignores even a favorite when the cry has no matching toy", () => {
  for (const concept of [-1, 90]) {
    const toy = discoveryToy("ball");
    const state = cryingState({concept});
    const baby = idleBaby({state, toys: [toy], stored: {favoriteToys: "88"}, voice: true, cry: true, crawl: true,
                           live: true, spins: true, walk: true, play: true, entry: "24,24", words: [0, 0, 0]});
    baby.moveTo(500, 650);
    baby.entered();
    baby.words.push(0, ...Array(30).fill(300)); // Skip the cry goal while the entry sound finishes.
    baby.update();
    assert.deepEqual(baby.resumes(), ["idle"]);
  }
});

test("a matching cry lets the baby respond to a released toy after all comfort draws miss", () => {
  for (const [kind, concept, reacts] of [["duo-ball", 88, true], ["rattle", 90, true], ["rattle", 88, false],
                                         ["plain", -1, false]]) {
    const state = cryingState({concept});
    const toy = movableToy(500, 690);
    toy.dataset.toyKind = kind;
    if (concept === -1) toy.concept = -1;
    const baby = idleBaby({state, toys: [toy], voice: true, cry: true, crawl: true, live: true, spins: true,
                           walk: true, entry: "24,24", words: [0, 0, 0]});
    baby.moveTo(500, 640);
    baby.entered();
    baby.words.push(0, ...Array(50).fill(300));
    const count = baby.sent("played").length;
    baby.binding.pushed({event: 3, toy, fromHand: true});
    assert.equal(baby.sent("played").length, count + 1, kind);
    baby.update();
    assert.equal(baby.resumes().includes("playWithSprite"), reacts, kind);
    assert.equal(state.voice.cry.sub, 3);
  }
});

function personalityToy(id, kind, toyClass, type, size = 50) {
  const toy = discoveryToy(id, kind, toyClass);
  const values = Array(39).fill(-1);
  values[0] = 6;
  values[2] = type;
  values[6] = kind === "star-ball" ? 4 : 0;
  values[8] = size;
  Object.assign(toy.dataset, {toyAdjectives: values.join(","), toySize: String(size)});
  return toy;
}

function personalityRequest(toys, associations, {tools = [], hand, shared} = {}) {
  const stored = {fullness: "70", favoriteToys: "96", favoriteToy: "89", favoriteToyTime: "99999"};
  const state = poopState({status: 0, time: 100_000, countdown: 4000, block: 0}, stored);
  state.spriteAssociations = new Map(associations);
  state.spriteTraits[6] = {value: 1, mask: true, weight: 100, mode: 1};
  // Ask for a toy. Index 2 takes the association after the saved and current favorites, or wraps
  // to the saved block when there are only two choices. The last word keeps the choice.
  const baby = idleBaby({voice: true, poop: true, crawl: true, live: true, spins: true, walk: true, play: true,
                         shared, prefix: shared ? "playmate2-" : "",
                         toys, entry: "24,24", sit: 400, state, stored, words: [0, 240, 8, 80], now: () => 100_000_000});
  if (tools.length) showFeedingObjects(baby, ...tools);
  if (hand) baby.handTakes(hand.id);
  baby.binding.enter();
  assert.deepEqual(baby.words, []);
  assert.deepEqual(baby.sent("favorite-toy"), []);
  assert.deepEqual([state.favoriteToy, state.favoriteToyTime], [89, 99999]);
  return state.want.concept;
}

test("a personality favorite adds its word to a request using the first highest positive attitude", () => {
  const ball = personalityToy("first", "star-ball", 10003, 2);
  const rattle = personalityToy("second", "rattle", 10061, 45);
  // The rattle matches state 0. The ball has no weighted overlap and scores 50. Raw scores
  // 50 and 51 both give play bonus 17. A tie follows association order even in the opposite room order.
  assert.equal(personalityRequest([ball, rattle], [[10003, 0], [10061, -49]]), 90);
  assert.equal(personalityRequest([rattle, ball], [[10003, 0], [10061, -50]]), 88);
  assert.equal(personalityRequest([rattle, ball], [[10003, -50], [10061, -100]]), 96);
  assert.equal(personalityRequest([rattle, ball], [[10003, 0]]), 88);
});

test("a personality favorite scores the first copy per class before checking size and room eligibility", () => {
  const ball = personalityToy("ball", "star-ball", 10003, 2);
  const extra = (type, size) => personalityToy("first", "rattle", 10061, type, size);
  const known = [[10003, 0], [10061, 0]];
  for (const type of [5, 8]) assert.equal(personalityRequest([extra(type, 50), ball], known), 88);
  for (const type of [31, 55]) assert.equal(personalityRequest([extra(type, 50), ball], known), 96);
  const smaller = personalityToy("second", "rattle", 10061, 45, 99);
  assert.equal(personalityRequest([extra(45, 100), smaller, ball], known), 96);
  assert.equal(personalityRequest([smaller, extra(45, 100), ball], known), 90);
  // A limited preview supplies a class for familiarity without a sprite descriptor.
  assert.equal(personalityRequest([discoveryToy("limited", "rattle", 10061)], known), 96);
});

test("a familiar Milk Bottle or Spoon can add its word to a request even when the baby is full", () => {
  const known = [[10043, 0], [10071, 4]];
  const bottle = kitchenGift("bottle", {toyClass: "10043"});
  const spoon = kitchenGift("spoon", {toyClass: "10071"});
  assert.equal(personalityRequest([], known, {tools: [bottle]}), 108);
  assert.equal(personalityRequest([], known, {tools: [bottle, spoon]}), 111);
  // An empty Spoon keeps its last word. A new Spoon can win with no word,
  // in which case the Milk Bottle gets no second chance.
  Object.assign(spoon.dataset, {food: "", foodConcept: "banana-food-jar", edible: "0"});
  assert.equal(personalityRequest([], known, {tools: [bottle, spoon]}), 111);
  delete spoon.dataset.foodConcept;
  assert.equal(personalityRequest([], known, {tools: [bottle, spoon]}), 96);
  assert.equal(bottle.dataset.toySize, undefined);
});

test("a favorite bottle can be in either hand but must still be out in the room", () => {
  const known = [[10043, 0]];
  const tool = extra => kitchenGift("bottle", {toyClass: "10043", ...extra});
  const hand = tool({held: "true", hand: "500,690"});
  assert.equal(personalityRequest([], known, {tools: [hand], hand}), 108);
  const {holder, bottle} = playmateWithBottle();
  bottle.dataset.toyClass = "10043";
  assert.equal(personalityRequest([], known, {tools: [bottle], shared: holder}), 108);
  assert.equal(holder.heldBall(), "119");
  // A visible rattle keeps the request active when the bottle is inaccessible.
  const rattle = discoveryToy("rattle", "rattle", 10061);
  for (const extra of [{chestSlot: "0"}, {tubSlot: "1"}, {chairSlot: "0"}, {cribX: "520"},
                       {held: "true"}, {babyHolder: "absent"}, {toyClass: "10072"}]) {
    assert.equal(personalityRequest([rattle], known, {tools: [tool(extra)]}), 96);
  }
});

test("the favorite play draw can pick a second Milk Bottle or Spoon without starting a meal", () => {
  for (const [kind, id] of [["bottle", 10043], ["spoon", 10071]]) {
    const state = createBabyState({getElementById: () => null}, () => 0, () => null);
    state.spriteAssociations.set(id, 0);
    // Both copies match the same word. Index one picks the second, then 25 keeps it.
    const baby = idleBaby({state, investigate: true, crawl: true, live: true, spins: true, walk: true, play: true,
                           entry: "24,24", words: [0, 0, 4, 100, ...PLAY_WORDS.slice(3), ...Array(20).fill(0)]});
    const first = kitchenGift(kind, {toyClass: String(id), toySize: "60"});
    const second = kitchenGift(kind, {toyClass: String(id), toySize: "60"});
    second.id += "-second";
    showFeedingObjects(baby, first, second);
    baby.moveTo(500, 650);
    baby.entered();
    baby.updates(5);
    assert.deepEqual(baby.sent("toy-baby-hold"), [{toy: second.id}]);
    assert.deepEqual(baby.sent("suckle-start"), []);
    assert.deepEqual(baby.sent("spoon-bite"), []);
  }
});

test("a personality favorite can lead idle play to another ball sharing its word", () => {
  const toys = [personalityToy("rattle", "rattle", 10061, 45), personalityToy("first", "star-ball", 10003, 2),
                personalityToy("second", "duo-ball", 10004, 2)];
  const state = createBabyState({getElementById: () => null}, () => 0, () => null);
  state.spriteAssociations.set(10003, 0);
  // Both balls match concept 88. The second draw picks the unfamiliar copy and 25 keeps it.
  const baby = idleBaby({state, toys, investigate: true, crawl: true, live: true, spins: true, walk: true, play: true,
                         entry: "24,24", words: [0, 0, 4, 100, ...PLAY_WORDS.slice(3), ...Array(20).fill(0)]});
  baby.moveTo(500, 650);
  baby.entered();
  baby.updates(5);
  assert.deepEqual(baby.sent("toy-baby-hold"), [{toy: "second"}]);
});

test("only the exact personality favorite comforts a crying baby during a toy event", () => {
  for (const index of [0, 1]) {
    const toys = ["first", "second"].map(id => personalityToy(id, "star-ball", 10003, 2));
    const state = cryingState({});
    state.spriteAssociations.set(10003, 0);
    const baby = idleBaby({state, toys, voice: true, cry: true, crawl: true, live: true, spins: true,
                           walk: true, entry: "24,24", words: [0, 0, 0]});
    baby.moveTo(500, 640);
    baby.entered();
    baby.words.push(0, ...Array(50).fill(300));
    const toy = toys[index];
    baby.binding.pushed({event: 13, toy, sprite: {type: 2, kind: 6, toy}});
    baby.update();
    assert.equal(baby.resumes().includes("playWithSprite"), index === 0);
  }
});

test("the baby picks up its favorite toy unless the ordinary search wins", () => {
  function pick(favoriteToys, draws, kinds = ["rattle", "duo-ball", "star-ball"]) {
    const toys = kinds.map(kind => {
      const toy = movableToy(500, 690);
      toy.id = toy.dataset.toyKind = kind;
      return toy;
    });
    const baby = idleBaby({crawl: true, live: true, spins: true, walk: true, play: true, entry: "24,24", toys,
                           stored: {favoriteToys}, words: [0, ...draws, ...PLAY_WORDS.slice(3), ...Array(20).fill(0)]});
    baby.moveTo(500, 650);
    baby.entered();
    baby.updates(5);
    return baby.sent("toy-baby-hold");
  }
  // The favorite concept is drawn in room order, one entry per matching toy. Word 8 picks the last
  // ball, then word 0 the first copy of that concept. A 25 percent draw keeps the favorite.
  assert.deepEqual(pick("88,90", [8, 0, 100]), [{toy: "duo-ball"}]);
  assert.deepEqual(pick("88", [0, 4, 100]), [{toy: "star-ball"}]);
  // A draw of 24 falls through to the ordinary shelf and toy draws, as does a room with no favorite.
  assert.deepEqual(pick("88", [0, 4, 96, 0, 0]), [{toy: "rattle"}]);
  assert.deepEqual(pick("107", [0, 0]), [{toy: "rattle"}]);
  // Big Teddy Bear sets no concept. Each of the five smaller dolls sets its own.
  const dolls = ["big-teddy-bear", "teddy-bear", "panda-bear", "clown-doll", "pink-rag-doll", "brown-rag-doll"];
  for (const [index, concept] of [89, 91, 92, 93, 94].entries()) {
    // Each list holds only one matching toy. Neither rand2(0, 0) consumes a word.
    assert.deepEqual(pick(String(concept), [100], dolls), [{toy: dolls[index + 1]}]);
  }
});

test("a baby next to the toy it wants ends its walk at once, and the page ends the goal there", () => {
  // The baby's chest lies 40 pixels above the toy's draw point, within the reach of 100 halved at turn 0, the toy lies
  // straight below it, and the baby's draw point lies in screen area 1: state 33 ends the step without a frame. Step
  // 4, the pick-up, ends the page's plan and its goal, and the next goal, the babble (words 0 for the filter, the
  // draw and the phoneme), plays action 2 in the same update.
  const baby = idleBaby({crawl: true, live: true, spins: true, walk: true, entry: "24,24", toys: [floorToy(500, 690)],
                         words: [...PLAY_WORDS, 0, 0, 0, 0, 0]});
  baby.moveTo(500, 650);
  assert.deepEqual(baby.entered(), ["idle-sit-0"]);
  assert.deepEqual(baby.resumes(), ["playWithSprite", "babble"]);
  assert.deepEqual([baby.turn(), baby.at()], ["0", "translate(500 650)"]);
  assert.deepEqual(baby.words, []);
});

test("the Record Player's event 17 deletes the baby's goals and draws the reaction to music from context 0", () => {
  // A page that holds the walk and the dance, where the babble runs after the entry. The player sends itself as the
  // event's sprite (web/babyz/records.mjs), its drawn rectangle 40 pixels square about (500, 690). The babble's
  // priority 75 lies below 100 and the baby is awake, so its goals go. AmIOKToDoStuff draws nothing for a new baby's
  // energy and fullness of 50 and brain value 3 of 0, and the search makes one draw.
  const player = {type: 47, concept: 104, rect: [480, 670, 520, 710], playing: () => true, style: () => 1};
  const music = (word, concept) => {
    const state = createBabyState({getElementById: () => null}, () => 0, () => null);
    state.want = {concept, strength: 25, start: 0};
    const baby = idleBaby({state, crawl: true, live: true, spins: true, walk: true, music: true, entry: "24,24",
                           words: Array(10).fill(0)});
    baby.moveTo(500, 650);
    baby.entered();
    baby.words.length = 0;
    baby.words.push(word);
    baby.binding.pushed({event: 17, at: [500, 690], sprite: player});
    assert.deepEqual(baby.words, []);
    baby.words.push(...Array(200).fill(0));
    baby.update();
    return [baby.resumes(), state.want?.concept];
  };
  // Word 400, a 100 of the 553, takes goal 27, whose plan starts in the next update.
  assert.deepEqual(music(400, 104), [["babble", "reactToMusic"], undefined]);
  assert.deepEqual(music(400, 103), [["babble", "reactToMusic"], 103]);
  // Word 0 takes goal 23. With no player body in this scene the baby has no target, so it babbles again.
  assert.deepEqual(music(0, 104), [["babble", "babble"], 104]);
});

function unfamiliarPlayer() {
  // The body uses the filmstrip's own origin. Its draw rectangle is already in room coordinates.
  const toy = movableToy(-220, -130, 100);
  toy.id = "record-player";
  Object.assign(toy.dataset, {recordPlayer: "", toyClass: "10062", toyKind: "record-player", drawRect: "460,680,540,750"});
  const player = {type: 47, concept: 104, toy, rect: [460, 680, 540, 750], playing: () => true, style: () => 1};
  toy.dispatchEvent = event => { if (event.type === "babyz-toy-sprite") event.detail.sprite = player; };
  const baby = idleBaby({state: poopState(null), investigate: true, crawl: true, live: true, spins: true, walk: true,
                         music: true, play: true, entry: "24,24", words: Array(300).fill(0)});
  baby.moveTo(500, 690);
  baby.entered();
  const query = baby.scene.querySelectorAll;
  baby.scene.querySelectorAll = selector => selector.includes("[data-record-player]") ? [toy] : query(selector);
  const learned = [];
  baby.state.rememberToy = id => learned.push(id);
  const event = id => baby.binding.pushed({event: id, at: [500, 715], sprite: player});
  return {baby, toy, learned, event};
}

test("a new song clears a pending investigation before the baby can swat the Record Player", () => {
  const {baby, toy, learned, event} = unfamiliarPlayer();
  event(17);
  baby.updates(12);
  assert.deepEqual(learned, []);
  assert.ok(baby.resumes().includes("playWithSprite"));
  assert.deepEqual(baby.sent("toy-swat")[0], {toy: toy.id, dx: 0, dy: 50, use: true});
  assert.deepEqual(baby.sent("toy-baby-hold"), []);
});

test("a later beat can introduce the Record Player and the next song keeps that memory", () => {
  const {baby, learned, event} = unfamiliarPlayer();
  event(13);
  baby.updates(40);
  assert.deepEqual(learned, [10062]);
  event(17);
  baby.updates(8);
  assert.deepEqual(learned, [10062]);
});

test("a filename starting with disco or the original dancer name selects the standing dance", () => {
  for (const [file, name, dance] of [
    ["DiScO Practice.mid", BABY_NAMES.kept, true],
    ["Practice Disco.mid", BABY_NAMES.kept, false],
    ["Practice.mid", BABY_NAMES.dancer, true],
    ["Practice.mid", BABY_NAMES.dancer.toLowerCase(), false],
  ]) {
    const state = createBabyState({getElementById: () => null}, () => 0, () => null);
    const baby = idleBaby({state, crawl: true, live: true, spins: true, walk: true,
      music: true, standing: true, stored: {adoptionName: name}, entry: "4,4", words: Array(800).fill(0)});
    const player = {type: 47, concept: 104, rect: [480, 670, 520, 710], playing: () => true,
                    style: () => 0, song: () => file};
    baby.moveTo(500, 650);
    baby.entered();
    baby.words.unshift(400);
    baby.binding.pushed({event: 17, at: [500, 690], sprite: player});
    const poses = [];
    for (let i = 0; i < 32; i++) {
      baby.update();
      poses.push(baby.href());
    }
    assert.ok(baby.resumes().includes("reactToMusic"));
    assert.equal(poses.includes("#stand-655-0-0"), dance, poses.join(" "));
    if (dance) {
      assert.ok(poses.includes("#stand-653-0-0"), poses.join(" "));
      assert.ok(poses.includes("#stand-468-0-0") || poses.includes("#stand-472-0-0"));
    }
  }
});

function dancer(shared) {
  const state = createBabyState({getElementById: () => null}, () => 0, () => null);
  const baby = idleBaby({state, shared, crawl: true, live: true, spins: true, walk: true,
                         music: true, entry: "24,24", words: Array(400).fill(0)});
  baby.moveTo(500, 650);
  baby.entered();
  return baby;
}
function startDance(baby) {
  const player = {type: 47, concept: 104, rect: [480, 670, 520, 710], playing: () => true, style: () => 1};
  baby.words.unshift(400);
  baby.binding.pushed({event: 17, at: [500, 690], sprite: player});
  baby.update();
  assert.equal(baby.resumes().at(-1), "reactToMusic");
  baby.looks();
}

test("dancers can watch an available playmate and return to the record when the partner leaves", () => {
  const first = dancer(), other = dancer(first);
  other.moveTo(620, 650);
  startDance(first);
  let watched = false;
  for (let i = 0; i < 32 && !watched; i++) {
    first.update();
    watched = first.looks().some(([kind, point]) => kind === "follow" && point?.[0] === 620);
  }
  assert.ok(watched);
  assert.ok(first.state.action > 0);
  // While the first watches, the second cannot choose it back. Only the record gets a look.
  first.moveTo(620, 650);
  other.moveTo(500, 650);
  startDance(other);
  other.updates(32);
  assert.ok(!other.looks().some(([kind, point]) => kind === "follow" && point?.[0] === 620));
  assert.equal(other.state.action, -1);
  // The draw for another watch succeeds, but the previous partner is gone. Resume the solo dance.
  other.room.setAttribute("display", "none");
  first.updates(12);
  assert.equal(first.state.action, -1);
  assert.equal(first.resumes().at(-1), "reactToMusic");
  assert.ok(!first.looks().some(([kind, point]) => kind === "follow" && !point));
});

test("a dancer skips a playmate only while its throw plan records a hit", () => {
  for (const miss of [false, true]) {
    const {left, right} = directedThrow();
    for (let i = 0; i < 45 && left.href() !== "#hold-392-1"; i++) left.update();
    assert.equal(left.href(), "#hold-392-1");
    if (miss) right.moveTo(850, 650);
    left.updates(10);
    assert.equal(left.state.throwHit, !miss);
    right.room.setAttribute("display", "none");
    left.moveTo(620, 650);
    const baby = dancer(left);
    startDance(baby);
    const watched = () => {
      for (let i = 0; i < 32; i++) {
        baby.update();
        if (baby.looks().some(([kind, point]) => kind === "follow" && point?.[0] === 620)) return true;
      }
      return false;
    };
    assert.equal(watched(), miss);
    if (!miss) {
      for (let i = 0; i < 60 && left.resumes().at(-1) === "throwSpriteAtSprite"; i++) left.update();
      assert.notEqual(left.resumes().at(-1), "throwSpriteAtSprite");
      left.moveTo(620, 650);
      assert.ok(watched());
    }
  }
});

test("playing a requested record answers the cry before it clears a matching want", () => {
  const player = {type: 47, concept: 104, rect: [480, 670, 520, 710], playing: () => true, style: () => 1};
  const state = cryingState(null);
  const baby = idleBaby({state, voice: true, cry: true, crawl: true, live: true, spins: true, walk: true,
                         music: true, entry: "24,24", words: Array(200).fill(0)});
  baby.moveTo(500, 650);
  baby.entered();
  state.want = {concept: 104, strength: 25, start: state.ticks};
  baby.words.fill(400);
  baby.binding.pushed({event: 17, at: [500, 690], sprite: player});
  const cry = state.voice.cry = cryingState({concept: 104}).voice.cry;
  baby.update();
  assert.equal(baby.resumes().at(-1), "reactToMusic");
  assert.equal(cry.sub, 4);
  assert.equal(state.want?.concept, 104);
});

test("the Floor Piano's event 17 draws goal 22 from context 0, and event 13 puts the goal behind the babble", () => {
  // A page that holds the walk and metascript 536, where the babble runs after the entry. The piano sends itself as
  // the event's sprite (web/babyz/intercom.mjs): toy type 37, adjective 0 of 6 and adjective 34 of 100. Its drawn
  // rectangle, 120 by 60 pixels about (700, 720), lies far from the baby at (300, 650). AmIOKToDoStuff draws nothing
  // for a new baby's energy and fullness of 50 and brain value 3 of 0, and the search makes one draw.
  const piano = {id: "piano", dataset: {toyKind: "floor-piano", drawRect: "-60,-30,60,30", toySize: "100"},
                 getAttribute: name => name === "transform" ? "translate(700 720)" : null};
  const play = (event, instrument = true) => {
    const baby = idleBaby({crawl: true, live: true, spins: true, walk: true, instrument, entry: "24,24",
                           toys: [piano], words: Array(20).fill(0)});
    baby.moveTo(300, 650);
    baby.entered();
    baby.words.length = 0;
    baby.words.push(0);
    baby.binding.pushed({event, toy: piano, sprite: {type: 37, kind: 6, noisy: 100, toy: piano}});
    const drew = !baby.words.length;
    baby.words.push(...Array(200).fill(0));
    baby.update();
    return [drew, baby.resumes()];
  };
  // Event 17 answers at priority 98, so goal 22 replaces the babble, whose byte 0x15c is set, and its plan starts in
  // the next update with the walk beside the piano.
  assert.deepEqual(play(17), [true, ["babble", "playMusic"]]);
  // Event 13 answers at priority 25, below the babble's 75, so goal 22 waits behind it.
  assert.deepEqual(play(13), [true, ["babble"]]);
  // A page without metascript 536 does not search the piano's events.
  assert.deepEqual(play(17, false), [false, ["babble"]]);
});

test("a short first crawl watches the moving Floor Piano but heads for the original approach point", () => {
  for (const [energy, frame] of [[50, "#crawl-72-1"], [18, "#idle-crawl-2-0"]]) {
    const piano = movableToy(400, 720);
    piano.dataset.toyKind = "floor-piano";
    const baby = idleBaby({crawl: true, live: true, spins: true, walk: true, instrument: true, entry: "24,24",
                           toys: [piano], words: Array(300).fill(80),
                           stored: {development: "1,0,0,0", energy: String(energy), fullness: "50"}});
    // The approach point (400, 620) is exactly 200 scaled pixels away. A tired baby takes action 15.
    baby.moveTo(300, 620);
    baby.entered();
    baby.binding.pushed({event: 17, toy: piano, sprite: {type: 37, kind: 6, noisy: 100, toy: piano}});
    baby.update();
    assert.equal(baby.resumes().at(-1), "playMusic");
    piano.setAttribute("transform", "translate(100 740)");
    assert.deepEqual(baby.looks().at(-1), ["follow", [100, 740]]);
    baby.updates(4);
    assert.equal(baby.href(), frame);
    baby.updates(3);
    assert.deepEqual(baby.looks().at(-1), ["follow", [100, 740]]);
  }
});

function musicPair() {
  const toy = roomToy("piano", "floor-piano", 500, 720);
  const options = {entry: "24,24", sit: 3, crawl: true, live: true, spins: true, walk: true, instrument: true,
                   greetings: true, toys: [toy], now: () => 142_000};
  const listener = idleBaby({...options, words: Array(480).fill(80)});
  const player = idleBaby({...options, words: Array(480).fill(80), shared: listener});
  for (const [i, baby] of [listener, player].entries()) {
    unmindful(baby.state);
    baby.moveTo(480 + i * 50, 650);
    baby.entered();
  }
  const hit = {event: 17, toy, sprite: {type: 37, kind: 6, noisy: 100, toy}};
  return {listener, player, hit};
}

test("a first note can introduce an awake listener in the crib or on the couch without ending the sit", () => {
  for (const [ledge, asleep] of [["crib", false], ["couch", false], ["crib", true]]) {
    for (const event of [13, 17]) {
      const {visitor, seated, sleep} = ledgeVisit(ledge, 650, true);
      if (asleep) sleep();
      const toy = roomToy("piano", "floor-piano", 500, 720);
      seated.binding.pushed({event, toy, musician: visitor.room, sprite: {type: 37, kind: 6, noisy: 100, toy}});
      assert.equal(seated.state.relations.has(visitor.state), !asleep);
      assert.equal(visitor.state.relations.has(seated.state), !asleep);
      visitor.update();
      assert.equal(visitor.resumes().at(-1) === "faceToFace", !asleep);
      assert.equal(seated.resumes().at(-1), ledge === "crib" ? "inCrib" : "sitOnCouch");
    }
  }
});

test("the first hit introduces an unfamiliar musician before deciding whether to play along", () => {
  for (const event of [13, 17]) {
    const {listener, player, hit} = musicPair();
    listener.binding.pushed({...hit, event, musician: player.room});
    assert.equal(listener.state.relations.get(player.state).value, 100);
    assert.deepEqual(player.state.relations.get(listener.state), {value: 100, lastInteraction: 0});
    listener.update();
    assert.equal(listener.resumes().at(-1), "faceToFace");
    assert.ok(!player.resumes().includes("faceToFace"));
    player.update();
    assert.equal(player.resumes().at(-1), "faceToFace");
    assert.ok(!listener.resumes().includes("playMusic"));
  }
});

test("familiar music, a hand press, the baby's own hit or a hidden musician makes no introduction", () => {
  for (const source of ["known", "hand", "self", "hidden"]) {
    const {listener, player, hit} = musicPair();
    if (source === "hidden") player.room.setAttribute("display", "none");
    if (source === "known") listener.state.relations.set(player.state, {value: 0, lastInteraction: 0});
    listener.binding.pushed({...hit, ...(source === "hand" ? {playedByHand: true} :
      {musician: source === "self" ? listener.room : player.room})});
    listener.update();
    assert.equal(listener.resumes().at(-1), "playMusic", source);
    assert.equal(listener.sent("played").length, Number(source === "hand"), source);
    assert.equal(listener.state.relations.size, source === "known" ? 1 : 0);
    assert.equal(player.state.relations.size, 0);
  }
});

test("the baby aligns with the Drum, plays its saved skill and drops the instrument on a lift", () => {
  for (const [stage, hit] of [[0, null], [1, "#drum-528-1"], [2, "#drum-530-1"]]) {
    const beats = [];
    const drum = {id: "drum", dataset: {toyKind: "drum", drawRect: "-60,-30,60,30", toySize: "100"},
                  dispatchEvent(event) { if (event.type === "babyz-drum-hit") beats.push(baby.href()); },
                  transform: "translate(500 720)", getAttribute(name) { return this[name] ?? null; },
                  setAttribute(name, value) { this[name] = value; }};
    const baby = idleBaby({crawl: true, live: true, spins: true, walk: true, instrument: true, entry: "24,24",
                           toys: [drum], words: Array(500).fill(0), stored: {development: "1,0," + stage + ",0"}});
    for (const {group} of WALK.groups) baby.nodes[group + "3"].dataset.glueBall = "0,5";
    baby.moveTo(500, 620);
    baby.entered();
    baby.binding.pushed({event: 17, toy: drum, sprite: {type: 25, kind: 6, noisy: 100, toy: drum}});
    const frames = [];
    for (let i = 0; i < 120 && !beats.length; i++) {
      baby.update();
      frames.push(baby.href());
      if (baby.href() === "#drum-dock-1") assert.equal(baby.at(), "translate(500 685)");
    }
    assert.ok(frames.includes("#drum-dock-1"));
    assert.deepEqual(baby.sent("toy-baby-hold"), [{toy: drum.id}]);
    assert.deepEqual(beats, hit ? [hit] : []);
    const [x, y] = baby.at().match(/-?\d+/g).map(Number);
    baby.pointer("pointerdown", x, y);
    assert.deepEqual(baby.sent("toy-baby-drop"), [{toy: drum.id}]);
  }
});

function atPiano(stage, grasp, otherToys = []) {
  const keys = [];
  const piano = {id: "piano", dataset: {toyKind: "floor-piano", drawRect: "-60,-30,60,30", toySize: "100"},
                 dispatchEvent(event) { if (event.type === "babyz-piano-hit") keys.push(event.detail.key); },
                 getAttribute: name => name === "transform" ? "translate(500 720)" : null};
  const baby = idleBaby({crawl: true, live: true, spins: true, walk: true, instrument: true, entry: "24,24",
                         toys: [piano, ...otherToys], words: Array(500).fill(0), stored: {development: "1,0," + stage + "," + grasp}});
  // Walk toward the instrument at the front of the room.
  for (const {group} of WALK.groups) baby.nodes[group + "3"].dataset.glueBall = "0,5";
  baby.moveTo(500, 620);
  baby.entered();
  baby.binding.pushed({event: 17, toy: piano, sprite: {type: 37, kind: 6, noisy: 100, toy: piano}});
  return {baby, keys, piano};
}

test("a second baby claps at the Floor Piano without pressing keys or taking over when the musician leaves", () => {
  const {baby, piano, keys} = atPiano(1, 0);
  for (let i = 0; i < 120 && !keys.length; ++i) baby.update();
  assert.deepEqual(keys, [3]);
  // The same room has a clapping action for the book. Script 549 uses it twice here.
  const partner = idleBaby({shared: baby, crawl: true, live: true, spins: true, walk: true, instrument: true,
                            book: true, entry: "24,24", toys: [piano], words: Array(500).fill(0),
                            stored: {development: "1,0,1,0"}});
  partner.moveTo(440, 620);
  partner.entered();
  partner.binding.pushed({event: 17, toy: piano, sprite: {type: 37, kind: 6, noisy: 100, toy: piano}});
  const claps = [];
  for (let i = 0; i < 48 && claps.length < 2; ++i) {
    partner.update();
    if (partner.href() === "#book-504-0-0") claps.push(partner.at());
  }
  assert.deepEqual(claps, ["translate(440 620)", "translate(440 620)"]);
  assert.equal(partner.resumes().at(-1), "playMusic");
  assert.deepEqual(partner.sent("toy-baby-hold"), []);
  // The partner has no instrument. Piano taps cannot advance that baby's single-note skill.
  partner.binding.pushed({event: 13, toy: piano});
  partner.update();
  assert.deepEqual(partner.sent("development"), []);
  baby.room.setAttribute("display", "none");
  const goals = partner.resumes().length;
  assert.ok(!partner.updates(2).flat().includes("book-504-0-0"));
  assert.ok(partner.resumes().length > goals);
  assert.deepEqual(keys, [3]);
});

function roomDrum(beats) {
  const drum = {id: "drum", dataset: {toyKind: "drum", drawRect: "-60,-30,60,30", toySize: "100"},
                transform: "translate(220 720)", getAttribute(name) { return this[name] ?? null; },
                setAttribute(name, value) { this[name] = value; },
                dispatchEvent(event) {
                  if (event.type === "babyz-toy-sprite") event.detail.sprite = {type: 25, kind: 6, noisy: 100, toy: drum};
                  if (event.type === "babyz-drum-hit") beats.push(true);
                }};
  return drum;
}

test("a stage-seven musician can play the Drum while another baby continues at the piano", () => {
  // A draw of 90 keeps the piano. At 89 choose from both instruments, unless the Drum
  // is attached to a baby. Only one eligible instrument costs no selection draw.
  for (const [stage, draws, held, switches] of [
    [6, [], false, false], [7, [90], false, false], [7, [89, 0], false, false],
    [7, [89], true, false], [7, [89, 1], false, true],
  ]) {
    const beats = [];
    const drum = roomDrum(beats);
    if (held) drum.dataset.babyHolder = "playmate2-";
    const {baby, keys, piano} = atPiano(1, 0, [roomToy("other", "ball", 860, 620), drum]);
    for (let i = 0; i < 120 && !keys.length; ++i) baby.update();
    assert.deepEqual(keys, [3]);
    const partner = idleBaby({shared: baby, crawl: true, live: true, spins: true, walk: true, instrument: true,
                              book: true, entry: "24,24", words: Array(500).fill(0),
                              stored: {development: "1,0," + stage + ",0"}});
    for (const {group} of WALK.groups) partner.nodes[group + "3"].dataset.glueBall = "0,5";
    partner.moveTo(switches ? 220 : 440, 620);
    partner.entered();
    partner.words.length = 0;
    partner.words.push(...draws.map(draw => draw * 4), 0); // final draw picks the goal
    partner.binding.pushed({event: 17, toy: piano, sprite: {type: 37, kind: 6, noisy: 100, toy: piano}});
    assert.deepEqual(partner.words, []);
    partner.words.push(...Array(500).fill(0));
    for (let i = 0; i < 120 && !beats.length && partner.href() !== "#book-504-0-0"; ++i) partner.update();
    assert.equal(beats.length, switches ? 1 : 0);
    assert.deepEqual(partner.sent("toy-baby-hold"), switches ? [{toy: drum.id}] : []);
    if (!switches) assert.equal(partner.href(), "#book-504-0-0");
    assert.deepEqual(keys, [3]);
  }
});

test("jam scores alternate players, leave space for the hand or line up percussion with piano runs", () => {
  const compose = (parts, previous, ...values) =>
    composeJam(parts, previous, draws([...values, ...Array(120).fill(0)].map(value => value * 4)));
  const alternating = compose(["drum", "clap"], -1, 4);
  assert.equal(alternating.pattern, 0); // only two patterns without a piano
  assert.deepEqual(alternating.scores[0].slice(0, 3), [[30, 0], [50, 0], [70, 0]]);
  assert.deepEqual(alternating.scores[1].slice(0, 3), [[40, 0], [60, 0], [80, 0]]);
  const hand = compose(["piano", "hand"], -1, 1, 0, 0, 1, 0);
  assert.deepEqual(hand.scores[0].slice(0, 4), [[30, 1], [55, 1], [130, 1], [155, 1]]);
  assert.deepEqual(hand.scores[1], []);
  const turns = compose(["piano", "drum"], -1, 2);
  assert.deepEqual(turns.scores[0].slice(0, 6), [[30, 2], [40, 1], [50, 2], [70, 0], [80, 1], [90, 0]]);
  assert.deepEqual(turns.scores[1].slice(0, 2), [[60, 0], [100, 0]]);
  const phrases = compose(["drum", "piano"], -1, 3, 0, 1, 0, 0, 3, 4);
  assert.deepEqual(phrases.scores[1].slice(0, 2), [[50, 0], [60, 2]]);
  const together = compose(["piano", "drum", "clap"], -1, 4);
  assert.deepEqual(together.scores[0].slice(0, 4), [[30, 0], [38, 1], [46, 2], [54, 1]]);
  assert.deepEqual(together.scores[1].slice(0, 3), [[30, 0], [46, 0], [62, 0]]);
  assert.deepEqual(together.scores[2], together.scores[1]);
  // A repeat advances the pattern and the next score starts after just two updates.
  const next = compose(["piano", "drum"], 4, 4);
  assert.equal(next.pattern, 1);
  assert.deepEqual(next.scores[0][0], [2, 1]);
});

function pianoAndClapper(tickle = false) {
  const {baby, piano, keys} = atPiano(7, 0);
  for (let i = 0; i < 120 && !keys.length; ++i) baby.update();
  assert.deepEqual(keys, [1]);
  const partner = idleBaby({shared: baby, crawl: true, live: true, spins: true, walk: true, instrument: true,
                            book: true, entry: "24,24", words: Array(1200).fill(0), greetings: tickle, tickle, poop: tickle,
                            stored: {development: "1,0,7,0"}});
  partner.moveTo(440, 620);
  partner.entered();
  partner.binding.pushed({event: 17, toy: piano, sprite: {type: 37, kind: 6, noisy: 100, toy: piano}});
  for (let i = 0; i < 48 && partner.href() !== "#book-504-0-0"; ++i) partner.update();
  assert.equal(partner.href(), "#book-504-0-0");
  return {baby, keys, partner};
}

function strokeMusician(baby, offset) {
  // Start on bare floor, then cross ball 81. Its centre is the drawing's midpoint.
  const [x, y] = baby.at().match(/-?\d+/g).map(Number);
  baby.scene.closest = () => null;
  const press = {target: baby.scene, buttons: 1};
  baby.pointer("pointerdown", 40, y, press);
  baby.pointer("pointermove", x, y + offset, press);
  baby.update();
  baby.pointer("pointerup", x, y + offset);
}

test("an upper-body stroke leaves the Drum attached and lets both instruments continue practice", () => {
  for (const [kind, type, event] of [["drum", 25, "babyz-drum-hit"], ["floor-piano", 37, "babyz-piano-hit"]]) {
    const notes = [];
    const toy = {id: kind, dataset: {toyKind: kind, drawRect: "-60,-30,60,30", toySize: "100"},
                 transform: "translate(500 720)", getAttribute(name) { return this[name] ?? null; },
                 setAttribute(name, value) { this[name] = value; },
                 dispatchEvent(hit) { if (hit.type === event) notes.push(hit.detail.musician); }};
    const baby = idleBaby({crawl: true, live: true, spins: true, walk: true, instrument: true, entry: "24,24",
                           greetings: true, tickle: true, poop: true, toys: [toy], words: Array(600).fill(0),
                           stored: {development: "1,0,1,1"}});
    // The greeting scripts supply action 46 for tickling. Keep the chest at the
    // model origin, as in the other instrument fixtures, through the approach.
    for (const node of Object.values(baby.nodes)) {
      if (node.dataset?.glueBall === "0,-55") node.dataset.glueBall = "0,0";
    }
    for (const {group} of WALK.groups) baby.nodes[group + "3"].dataset.glueBall = "0,5";
    baby.moveTo(500, 620);
    baby.entered();
    baby.binding.pushed({event: 17, toy, sprite: {type, kind: 6, noisy: 100, toy}});
    for (let i = 0; i < 120 && !notes.length; ++i) baby.update();
    assert.equal(notes.length, 1, [kind, baby.at(), baby.href(), ...baby.resumes()].join(" "));
    assert.equal(notes[0], baby.room);
    assert.equal(baby.state.tickleLock, false);
    assert.deepEqual(baby.sent("toy-baby-hold"), type === 25 ? [{toy: toy.id}] : []);
    strokeMusician(baby, 0);
    assert.equal(baby.state.touchedAt, -Infinity);
    strokeMusician(baby, -1);
    assert.equal(baby.state.touchedAt, baby.state.ticks);
    baby.updates(12);
    assert.ok(notes.length > 1);
    assert.equal(baby.state.development[2], 4);
    assert.deepEqual(baby.sent("tickled"), []);
    assert.deepEqual(baby.sent("toy-baby-drop"), []);
  }
});

test("the same stroke can tickle a baby clapping beside the Floor Piano", () => {
  const {partner} = pianoAndClapper(true);
  partner.words.fill(99 * 4);
  strokeMusician(partner, -1);
  assert.equal(partner.sent("tickled").length, 1);
});

test("a jam keeps both musicians playing past the solo timeout", () => {
  const {baby, keys, partner} = pianoAndClapper();
  // Pattern 0, 37 rounds of 22 updates each. Once composed, draws of 0 would end
  // either solo on the first completed script after update 420.
  for (const player of [baby, partner]) {
    player.words.push(...Array(1600).fill(0));
    player.words.fill(25 * 4);
  }
  let notes = 0, claps = 0;
  for (let i = 0; i < 530; ++i) {
    if (i === 120) {
      baby.words.fill(0);
      partner.words.fill(0);
    }
    const before = keys.length;
    baby.update();
    const frames = partner.update();
    if (i < 430) continue;
    if (keys.length > before) ++notes;
    if (frames.includes("book-504-0-0")) ++claps;
  }
  assert.ok(notes >= 4, `Only ${notes} notes after the solo timeout`);
  assert.ok(claps >= 4, `Only ${claps} claps after the solo timeout`);
});

test("a jam plays a first-frame strike cue after an empty rest", () => {
  const {baby, keys, partner} = pianoAndClapper();
  baby.nodes["piano-505-0"].dataset.cueMask = String(1 << 6);
  delete baby.nodes["piano-505-1"].dataset.cueMask;
  const strikes = [];
  for (let i = 0; i < 100; ++i) {
    const before = keys.length;
    const frames = baby.update();
    partner.update();
    if (!frames.includes("piano-505-0")) continue;
    assert.deepEqual(keys.slice(before), [3]);
    strikes.push(i);
  }
  // A strike shows three frames. Empty and visible updates then alternate for the
  // single-frame rest. At +20 the rest showed, so the strike waits until +21.
  // At +40 the queue was empty, so the strike can pop immediately again.
  assert.deepEqual(strikes.map(at => at - strikes[0]), [0, 21, 40, 61]);
});

test("two stage-seven babies jam in alternating turns and stop when a partner leaves", () => {
  const {baby, keys, partner} = pianoAndClapper();
  const notes = [], claps = [], rests = [];
  for (let i = 0; i < 96; ++i) {
    const before = keys.length;
    baby.update();
    const frames = partner.update();
    if (i === 24) {
      assert.equal(baby.href(), "#piano-516-0");
      assert.equal(partner.href(), "#clothes-525-0");
    }
    if (i > 24 && keys.length > before) {
      assert.equal(keys.at(-1), 3);
      notes.push(i);
    }
    if (i > 24 && frames.includes("book-504-0-0")) claps.push(i);
    if (frames.includes("clothes-525-0")) rests.push(i);
  }
  // Each clap is due ten updates after the scheduled piano strike. Frame two
  // sounds the first key, putting the clap deadlines at +9, +29 and +49. The
  // clapper has just shown a rest at the first and third, delaying each by one.
  assert.deepEqual(notes.map(at => at - notes[0]), [0, 21, 40]);
  assert.deepEqual([9, 29, 49].map(at => rests.includes(notes[0] + at)), [true, false, true]);
  assert.deepEqual(claps.map(at => at - notes[0]), [10, 29, 50]);
  partner.room.setAttribute("display", "none");
  const before = keys.length;
  for (let i = 0; i < 24; ++i) baby.update();
  assert.equal(keys.length, before);
});

test("a late guest leading a jam does not delay the house baby's piano part", () => {
  const {baby, keys, partner} = pianoAndClapper();
  partner.doc.mainDocument = baby.doc;
  baby.nodes["babyz-storage"].musicOffset = 3 * 840;
  // Let the guest reach its first partner search while the house clock stands still.
  partner.updates(16);
  assert.equal(partner.href(), "#clothes-525-0");
  const notes = [];
  for (let i = 1; i <= 65; ++i) {
    const before = keys.length;
    baby.update();
    if (i < 25 || i >= 30) partner.update();
    if (keys.length > before) notes.push([i, keys.at(-1)]);
  }
  // The guest claps at +30. The piano plays at +40 and +60 with sound on frame
  // two. At +60 the rest already showed a frame, delaying the strike one update.
  assert.deepEqual(notes, [[41, 3], [62, 3]]);
});

test("a jam keeps Drum strikes on the piano's beat after the drummer misses a few updates", () => {
  const beats = [], drum = roomDrum(beats);
  const {baby, keys} = atPiano(7, 0, [drum]);
  for (let i = 0; i < 120 && keys.length < 2; ++i) baby.update();
  assert.deepEqual(keys, [1, 1]);
  const partner = idleBaby({shared: baby, crawl: true, live: true, spins: true, walk: true, instrument: true,
                            book: true, entry: "24,24", words: Array(800).fill(0), stored: {development: "1,0,7,0"}});
  for (const {group} of WALK.groups) partner.nodes[group + "3"].dataset.glueBall = "0,5";
  partner.moveTo(220, 620);
  partner.entered();
  partner.binding.pushed({event: 17, toy: drum, sprite: {type: 25, kind: 6, noisy: 100, toy: drum}});
  for (let i = 0; i < 120 && !beats.length; ++i) partner.update();
  assert.equal(beats.length, 1);
  // Pattern 4, nine updates between piano notes and a beat on every third note.
  baby.words.fill(4 * 4);
  partner.words.fill(4 * 4);
  const strikes = [], notes = [];
  for (let i = 0; i < 105; ++i) {
    const keyCount = keys.length, beatCount = beats.length;
    baby.update();
    if (i < 25 || i >= 30) partner.update();
    if (i === 24) assert.match(partner.href(), /^#drum-529-/);
    if (i <= 24) continue;
    if (keys.length > keyCount) notes.push([i, keys.at(-1)]);
    if (beats.length > beatCount) strikes.push(i);
  }
  assert.deepEqual(notes.slice(0, 4).map(([, key]) => key), [1, 4, 6, 4]);
  assert.ok(strikes.length >= 2);
  for (const [index, at] of strikes.entries()) {
    assert.ok(Math.abs(at - notes[3 * index][0]) <= 1);
  }
});

test("only two hand hits can start a jam with a lone stage-seven baby", () => {
  for (const [stage, handHits, joins] of [[6, 2, false], [7, 1, false], [7, 2, true]]) {
    const {baby, piano, keys} = atPiano(stage, 0);
    for (let i = 0; i < 120 && !keys.length; ++i) baby.update();
    assert.deepEqual(keys, [1]);
    // A hit from the musician itself still counts as a tap, but cannot take a turn.
    for (let i = 0; i < 2; ++i) baby.binding.pushed({event: 13, toy: piano, playedByHand: i < handHits,
                                                    sprite: {type: 37, kind: 6, noisy: 100, toy: piano}});
    baby.words.push(...Array(1200).fill(0));
    const notes = [];
    for (let i = 0; i < 90; ++i) {
      const before = keys.length;
      baby.update();
      if (i === 24) assert.equal(baby.href() === "#piano-516-0", joins);
      if (keys.length > before && keys.at(-1) === 3) notes.push(i);
    }
    // The hand's turn leaves the same 20-update deadlines. Only the second strike
    // waits an extra update behind a displayed rest.
    assert.deepEqual(notes.map(at => at - notes[0]), joins ? [0, 21, 40] : []);
  }
});

test("delayed taps do not reserve a turn in a baby's piano solo", () => {
  const {baby, piano, keys} = atPiano(7, 0);
  for (let i = 0; i < 120 && !keys.length; ++i) baby.update();
  assert.deepEqual(keys, [1]);
  baby.words.push(...Array(1400).fill(0));
  const hit = () => baby.binding.pushed({event: 13, toy: piano, playedByHand: true,
                                         sprite: {type: 37, kind: 6, noisy: 100, toy: piano}});
  hit();
  baby.updates(14);
  hit();
  baby.updates(90);
  assert.ok(keys.length > 1);
  assert.ok(!keys.includes(3), keys.join(", "));
  // A fresh run of taps still gets a part, even across a counter decrement.
  hit();
  hit();
  hit();
  baby.updates(90);
  assert.ok(keys.includes(3), keys.join(", "));
});

test("a tap during single notes can teach a solo, but a hit on a different instrument cannot", () => {
  for (const event of [13, 17]) {
    // Skill 1 can progress on a hit even with grasping at 0, which rules out learning between phrases.
    const {baby, piano, keys} = atPiano(1, 0);
    for (let i = 0; i < 120 && !keys.length; ++i) baby.update();
    assert.deepEqual(keys, [3]);
    baby.binding.pushed({event, toy: {...piano, id: "other"}});
    baby.update();
    assert.deepEqual(baby.sent("development"), []);
    baby.binding.pushed({event, toy: piano});
    baby.update();
    assert.deepEqual(baby.sent("development").map(change => change.stages), [[1, 0, 4, 0]]);
    for (let i = 0; i < 30 && !keys.includes(1); ++i) baby.update();
    assert.ok(keys.includes(1));
  }
});

test("tapping the piano postpones the listening timeout without resetting the total play time", () => {
  for (const join of [false, true]) {
    const {baby, piano} = atPiano(0, 0);
    baby.words.push(...Array(1600).fill(0));
    // State 39 counts its two frames of transition out of the crawl before the repeated
    // listening pose of action 536. A tap restarts only the 140-update timer.
    const listening = [];
    for (let i = 0; i < 560; ++i) {
      const frames = baby.update();
      if (baby.resumes().at(-1) !== "playMusic") {
        if (listening.length) break;
        continue;
      }
      const pose = frames.find(id => id.startsWith("idle-5-4-") || id === "idle-4-0");
      if (!pose) continue;
      listening.push(pose);
      if (join && listening.length % 90 === 0) baby.binding.pushed({event: 13, toy: piano});
    }
    assert.deepEqual(listening.slice(0, 3), ["idle-5-4-0", "idle-5-4-1", "idle-4-0"]);
    assert.equal(listening.length, join ? 420 : 140);
    assert.deepEqual(baby.sent("development"), []);
  }
});

test("practice at the Floor Piano changes the next phrase after the skill draw and saves each advance once", () => {
  for (const [grasp, stages] of [[0, []], [1, [1, 4]], [7, [1, 4, 7]]]) {
    const {baby, keys} = atPiano(0, grasp);
    const notes = [];
    for (let i = 0; i < 120 && keys.length < 5; ++i) {
      baby.update();
      if (keys.length > notes.length) notes.push(baby.href());
    }
    assert.deepEqual(baby.sent("development").map(event => event.stages), stages.map(level => [1, 0, level, grasp]));
    if (!grasp) assert.deepEqual(keys, []);
    else {
      assert.equal(notes[0], "#piano-505-1");
      assert.ok(notes.includes("#piano-517-1"));
    }
  }
});

test("a baby at the Floor Piano listens at stage zero, tries a middle key at one and plays a solo at two", () => {
  for (const [stage, key, draw = 0] of [[0, null], [1, 3], [1, 5, 8], [2, 1], [2, 7, 24]]) {
    const {baby, keys} = atPiano(stage, 0);
    const frames = [];
    for (let i = 0; i < 120 && !keys.length; i++) {
      baby.update();
      frames.push(baby.href());
      if (baby.href() === "#piano-4-53-0") baby.words.fill(draw);
    }
    assert.equal(baby.resumes().at(-1), "playMusic");
    assert.deepEqual(keys, key === null ? [] : [key]);
    assert.ok(frames.includes(key === null ? "#idle-4-0" : "#piano-4-53-0"));
  }
});

test("event 5 starts a chase that follows its bubble until the bubble goes", () => {
  const baby = idleBaby({crawl: true, live: true, spins: true, walk: true, entry: "24,24", words: Array(200).fill(80)});
  const sprite = {type: 10, flies: 10, mouselike: 20, grabable: false, rect: [695, 645, 705, 655]};
  baby.moveTo(300, 650);
  baby.entered();
  baby.looks();
  baby.binding.pushed({event: 5, sprite});
  baby.update();
  assert.equal(baby.resumes().at(-1), "chaseSprite");
  assert.ok(baby.looks().some(([kind, point]) => kind === "follow" && point[0] === 700));
  sprite.rect = [795, 600, 805, 610];
  baby.updates(10);
  assert.ok(baby.looks().some(([kind, point]) => kind === "follow" && point[0] === 800 && point[1] === 605));
  sprite.rect = null;
  baby.update();
  assert.notEqual(baby.resumes().at(-1), "chaseSprite");
});

test("a baby follows a beeping car through a turn and a pickup until it disappears", () => {
  const toy = movableToy(700, 650, 40);
  toy.dataset.toyKind = "toy-car";
  const sprite = {type: 1, kind: 6, mouselike: 60, concept: 105, toy, rect: [690, 640, 710, 660]};
  const baby = idleBaby({crawl: true, live: true, spins: true, walk: true, entry: "24,24",
                         toys: [toy], words: Array(300).fill(80)});
  baby.moveTo(300, 650);
  baby.entered();
  baby.looks();
  baby.binding.pushed({event: 9, toy, sprite});
  baby.update();
  assert.equal(baby.resumes().at(-1), "chaseSprite");
  sprite.rect = [790, 595, 810, 615];
  baby.binding.pushed({event: 19, toy, sprite});
  baby.update();
  assert.equal(baby.resumes().filter(goal => goal === "chaseSprite").length, 1);
  baby.handTakes(toy.id);
  sprite.rect = [620, 560, 640, 580];
  baby.update();
  assert.equal(baby.resumes().at(-1), "chaseSprite");
  // The look started at the turn keeps reading this car's current position through the pickup.
  assert.ok(baby.looks().some(([kind, point]) => kind === "follow" && point[0] === 630 && point[1] === 570));
  sprite.rect = null;
  baby.update();
  assert.notEqual(baby.resumes().at(-1), "chaseSprite");
});

test("a butterfly can start a chase and the next event from the same butterfly leaves it running", () => {
  const baby = idleBaby({crawl: true, live: true, spins: true, walk: true, entry: "24,24", words: Array(200).fill(80)});
  const fly = {type: 5, kind: 6, flies: 10, grabable: false, nonGrabbableFlyingSprite: true,
               rect: [380, 100, 420, 130]};
  baby.moveTo(280, 650);
  baby.entered();
  // Goal 35 draws first. A goal draw of 500 takes the chase, the next value falls on the play.
  const send = (sprite, draw) => {
    baby.words.unshift(0, draw * 4);
    baby.binding.pushed({event: 19, sprite});
    baby.update();
    return baby.resumes().filter(goal => goal === "chaseSprite").length;
  };
  assert.equal(send(fly, 501), 0);
  assert.equal(send(fly, 500), 1);
  assert.equal(send(fly, 0), 1);
  assert.equal(send({...fly}, 0), 2);
});

function butterflyPlay(word, x = 500, y = 715) {
  const baby = idleBaby({state: poopState(null), crawl: true, live: true, spins: true, walk: true, play: true,
                         entry: "24,24", words: Array(800).fill(364)});
  const fly = {type: 5, kind: 6, concept: 101, flies: 10, grabable: false, nonGrabbableFlyingSprite: true,
               rect: [x - 10, y - 10, x + 10, y + 10]};
  baby.moveTo(500, 650);
  baby.entered();
  // Goal 35 draws first. A draw one past the chase picks ordinary play.
  baby.words.unshift(0, 501 * 4);
  baby.binding.pushed({event: 19, sprite: fly});
  // Priority 25 waits for the babble's five-second minimum. The draw follows its talk, look and exit checks.
  baby.updates(69);
  baby.moveTo(500, 690);
  baby.words.unshift(364, 364, 364, word, ...Array(20).fill(200));
  return {baby, fly};
}

test("ordinary butterfly play reaches or swats without ever holding the visitor", () => {
  for (const [word, action] of [[80, "pick-247-"], [0, "swat-422-"]]) {
    const {baby, fly} = butterflyPlay(word);
    const frames = baby.updates(7).flat();
    assert.deepEqual(baby.resumes(), ["babble", "playWithSprite"]);
    assert.ok(frames.some(frame => frame.startsWith(action)), frames.join());
    assert.deepEqual(fly.rect, [490, 705, 510, 725]);
    fly.rect = null;
    baby.updates(24);
    assert.equal(baby.resumes().at(-1), "idle");
    assert.deepEqual(baby.sent("toy-baby-hold"), []);
    assert.deepEqual(baby.sent("toy-used"), []);
    assert.deepEqual(baby.sent("toy-swat"), []);
  }
});

test("a departing butterfly ends ordinary play on the way to it or during the pickup", () => {
  for (const x of [500, 840]) {
    const {baby, fly} = butterflyPlay(80, x);
    const frames = baby.updates(4).flat();
    assert.ok(frames.some(frame => frame.startsWith(x === 500 ? "pick-" : "walk-")), frames.join());
    fly.rect = null;
    baby.updates(40);
    assert.equal(baby.resumes().filter(name => name === "playWithSprite").length, 1);
    assert.deepEqual(baby.sent("toy-baby-hold"), []);
  }
});

test("a baby recognizes a butterfly separately from its bowl and skips a visitor that has left", () => {
  for (const gone of [false, true]) {
    const state = poopState(null), learned = [];
    state.rememberToy = id => learned.push(id);
    const baby = idleBaby({state, investigate: true, voice: true, crawl: true, live: true, spins: true, walk: true,
                           entry: "24,24", sit: 3, play: true, words: Array(400).fill(80)});
    const fly = {type: 5, kind: 6, flies: 10, concept: 101, grabable: false, nonGrabbableFlyingSprite: true,
                 toyClass: 10009, rect: [380, 100, 420, 130]};
    baby.moveTo(500, 650);
    baby.entered();
    // A draw above 500 leaves the chase out. An unfamiliar visitor can still be learned on sight.
    baby.words.unshift(0, 501 * 4);
    baby.binding.pushed({event: 19, sprite: fly});
    if (gone) fly.rect = null;
    // The entry action can finish before the investigation gets its turn.
    baby.updates(12);
    assert.deepEqual(learned, gone ? [] : [10009], "gone=" + gone + " " + baby.resumes());
    assert.ok(!state.spriteAssociations.has(10008));
    assert.deepEqual(baby.sent("toy-baby-hold"), []);
  }
});

test("a baby that knows the word can name a butterfly while chasing it", () => {
  const dictionary = {concepts: [{concept: 101, entries: [{words: [[0, "butterfly"]], talk: [[0, [0]]]}]}]};
  for (const [strength, draw, expected] of [[74, 0, []], [75, 4, []], [75, 0, ["28a"]]]) {
    const baby = idleBaby({crawl: true, live: true, spins: true, walk: true, entry: "24,24", voice: true, dictionary,
      words: Array(240).fill(80), stored: {development: "0,7,1,0", wordStrengths: JSON.stringify([[0, [0], strength]])}});
    const sprite = {type: 5, kind: 6, flies: 10, concept: 101, grabable: false, nonGrabbableFlyingSprite: true,
                    rect: [380, 100, 420, 130]};
    baby.moveTo(280, 650);
    baby.entered();
    baby.words.unshift(0, 0);
    baby.binding.pushed({event: 19, sprite});
    for (let i = 0; i < 12 && baby.resumes().at(-1) !== "chaseSprite"; i++) baby.update();
    assert.equal(baby.resumes().at(-1), "chaseSprite");
    baby.voices();
    baby.words.unshift(draw);
    baby.updates(3);
    assert.deepEqual(baby.voices(), expected);
    assert.deepEqual(baby.sent("word-strength"), []);
  }
});

test("a crawling baby can reach for a distant butterfly and close its hand without taking it", () => {
  for (const stage of [0, 7]) {
    const baby = idleBaby({crawl: true, live: true, spins: true, walk: true, play: true, hold: true, entry: "24,24",
                           stored: {development: "1,0,0," + stage}, words: Array(200).fill(80)});
    for (const node of Object.values(baby.nodes)) if (node.dataset?.hitBalls) node.dataset.handBall = "0,20";
    const fly = {type: 5, kind: 6, flies: 10, concept: 101, grabable: false, nonGrabbableFlyingSprite: true,
                 rect: [380, 100, 420, 130]};
    baby.moveTo(500, 650);
    baby.entered();
    baby.binding.pushed({event: 19, sprite: fly});
    for (let i = 0; i < 12 && baby.href() !== "#reach-3-30-0"; i++) baby.update();
    assert.equal(baby.href(), "#reach-3-30-0");
    assert.deepEqual(baby.updates(6).at(-1), ["reach-2"]);
    // It was over 400 pixels away, and the cursor never held it. Now it crosses the hand.
    fly.rect = [495, 665, 505, 675];
    const grab = baby.update();
    assert.equal(grab.includes("grab-1"), stage === 7);
    baby.updates(3);
    assert.deepEqual([baby.heldBall(), baby.sent("toy-baby-hold"), baby.sent("toy-fumble")], [undefined, [], []]);
    assert.deepEqual(fly.rect, [495, 665, 505, 675]);
    assert.notEqual(baby.resumes().at(-1), "chaseSprite");
  }
});

test("a reach can start a cry for a butterfly and touching it can soothe the baby", () => {
  const state = cryingState(null);
  state.development = [1, 0, 0, 7];
  const baby = idleBaby({state, voice: true, cry: true, crawl: true, live: true, spins: true, walk: true,
                         play: true, hold: true, entry: "24,24", words: Array(1000).fill(80)});
  for (const node of Object.values(baby.nodes)) if (node.dataset?.hitBalls) node.dataset.handBall = "0,20";
  const fly = {type: 5, kind: 6, flies: 10, concept: 101, grabable: false, nonGrabbableFlyingSprite: true,
               rect: [380, 100, 420, 130]};
  baby.moveTo(500, 650);
  baby.entered();
  baby.binding.pushed({event: 19, sprite: fly});
  // A voiced entry plays its follow-up before goal 4 starts. Plan 29 counts from its own first update.
  for (let i = 0; i < 12 && baby.resumes().at(-1) !== "chaseSprite"; i++) baby.update();
  assert.equal(baby.resumes().at(-1), "chaseSprite");
  baby.updates(8 * 14 - 1);
  assert.equal(state.voice.cry, null);
  baby.update();
  assert.equal(state.voice.cry?.concept, 101);
  // HandleCrying runs before the grab. The touch changes the sub-stage after this update's voice turn.
  baby.words.fill(160);
  fly.rect = [495, 665, 505, 675];
  assert.deepEqual(baby.update(), ["grab-1"]);
  assert.deepEqual([state.voice.cry?.sub, state.voice.cry?.chance], [4, 100]);
  // On the next voice turn a draw of 40 misses the 30 percent check to end sub-stage 4.
  baby.update();
  assert.deepEqual([state.voice.cry?.sub, state.voice.cry?.chance], [4, 15]);
  // The second frame of action 112 plays before the next sound check, even with a draw below 15.
  baby.words.fill(14 * 4);
  baby.update();
  assert.deepEqual([state.layer?.name, state.layer?.shown], ["112", 1]);
  assert.deepEqual([state.voice.cry?.sub, state.voice.cry?.chance], [4, 15]);
  // The next sound passes the 15 percent chance and the 30 percent draw ends the cry.
  baby.update();
  assert.equal(state.voice.cry, null);
  assert.equal(baby.heldBall(), undefined);
});

test("a crying baby below fullness 30 can walk toward a Floor Piano it hears", () => {
  const toy = movableToy(700, 720, 100);
  Object.assign(toy.dataset, {toyKind: "floor-piano", drawRect: "-60,-30,60,30"});
  const state = cryingState({});
  const baby = idleBaby({state, voice: true, cry: true, crawl: true, live: true, spins: true, walk: true,
                         instrument: true, entry: "24,24", toys: [toy], words: [0, 0, 0], stored: {fullness: "29"}});
  baby.moveTo(300, 640);
  baby.entered();
  // The cry goal misses and goal 22 alone passes its second draw at 9. The last draw picks that goal.
  baby.words.push(0, 0, 40, 0, 40, 0, 36, 0, 40, 0);
  baby.binding.pushed({event: 17, toy, sprite: {type: 37, kind: 6, noisy: 100, toy}});
  assert.deepEqual(baby.words, []);
  baby.words.push(...Array(30).fill(80));
  baby.update();
  assert.deepEqual(baby.resumes(), ["playMusic"]);
  assert.ok(state.voice.cry);
});

test("a plush's event 13 draws goal 23 from context 0 on the floor, and the DistantDog's draws nothing", () => {
  // A page that holds the walk, where the babble runs after the entry on the floor. The Dogz Plush sends itself as the
  // event's sprite (web/babyz/intercom.mjs): toy type 23 and adjective 0 of 6. Goal 23 answers it at priority 25, below
  // the babble's 75, so the goal waits behind the babble, and the search makes one draw. The Back Yard's DistantDog
  // (web/babyz/back-yard.mjs), adjective 0 of 5, gets no answer, so its search makes no draw. AmIOKToDoStuff draws
  // nothing for a new baby's energy and fullness of 50 and brain value 3 of 0.
  const plush = {id: "plush", dataset: {toyKind: "dogz-plush", drawRect: "-18,-18,18,18", toySize: "100"},
                 getAttribute: name => name === "transform" ? "translate(700 720)" : null};
  const push = detail => {
    const baby = idleBaby({crawl: true, live: true, spins: true, walk: true, entry: "24,24", toys: [plush],
                           words: Array(20).fill(0)});
    baby.moveTo(300, 650);
    baby.entered();
    baby.words.length = 0;
    baby.words.push(0);
    baby.binding.pushed(detail);
    const drew = !baby.words.length;
    baby.words.push(...Array(200).fill(0));
    baby.update();
    return [drew, baby.resumes()];
  };
  assert.deepEqual(push({event: 13, toy: plush, sprite: {type: 23, kind: 6, toy: plush}}), [true, ["babble"]]);
  assert.deepEqual(push({event: 13, at: [0, 0], sprite: {kind: 5}}), [false, ["babble"]]);
});

const WATCH_TOY = [[["startBlockLoop1", ["rand2", 2, 4]], ["playAction2", 50, 1],
                    ["setFudgerTarget2", 5, ["rand2", -20, 20]], ["playAction2", 3, 1],
                    ["setFudgerTarget2", 5, ["rand2", -20, 20]], ["playAction2", 3, 1], ["endBlock0"]]];

function unfamiliarToy({known, toyClass = "10023", edible = "-1", investigate = true, at = [500, 690]} = {}) {
  const toy = movableToy(...at, 40), other = movableToy(560, 690, 40);
  Object.assign(toy.dataset, {toyClass, edible});
  other.id = "other-ball";
  other.dataset.toyClass = "10024";
  const state = poopState(null), learned = [];
  if (known !== undefined) state.spriteAssociations.set(Number(toyClass), known);
  state.rememberToy = id => learned.push([id, state.spriteAssociations.get(id)]);
  const baby = idleBaby({investigate, voice: true, state, entry: "24,24", sit: 3, crawl: true, live: true, spins: true,
                         walk: true, play: true, toys: [toy, other], words: Array(400).fill(0)});
  baby.moveTo(500, 650);
  baby.entered();
  // A gentle release leaves the entry at priority 99 and ordinary play at 25.
  const release = item => baby.binding.pushed({event: 3, toy: item, fromHand: true});
  release(toy);
  return {baby, learned, release, toy, other};
}

test("putting away an unfamiliar toy can cancel both discovery and play at the baby's own chest threshold", () => {
  // Trait 2 maps 0 to 75, 100 to 50 and an absent attitude to 62. A saved adjustment counts too.
  for (const [value, drift, chance] of [[0, 0, 75], [100, 0, 50], [null, 0, 62], [50, 10, 60]]) {
    for (const cancel of [true, false]) {
      const {baby, learned, toy} = unfamiliarToy();
      if (value !== null) baby.state.goalTraits[2] = {value, drift, rate: 0, deadline: 0};
      const before = baby.sent("played").length;
      // A duplicate before the next update takes no second draw. On a miss, the
      // hand still counts as play. Only the waiting activities can remember this copy.
      for (let i = 0; i < 2; i++) baby.binding.pushed({event: 1, toy, fromHand: true});
      toy.dataset.chestSlot = "0";
      baby.words.fill(4 * (chance - Number(cancel)));
      baby.update();
      assert.equal(baby.sent("played").length - before, Number(!cancel), String(chance));
      delete toy.dataset.chestSlot;
      baby.words.fill(0);
      baby.updates(2);
      assert.equal(baby.resumes().includes("investigateSprite"), !cancel);
      assert.equal(baby.resumes().includes("playWithSprite"), !cancel);
      assert.deepEqual(learned, cancel ? [] : [[Number(toy.dataset.toyClass), 0]]);
    }
  }
});

test("an unfamiliar floor toy waits its turn and only one class is learned from a burst of releases", () => {
  const {baby, learned, release, toy, other} = unfamiliarToy();
  release(toy);
  release(other);
  baby.updates(2);
  assert.deepEqual(baby.resumes(), []);
  assert.deepEqual(learned, []);
  // Word zero takes the short path to step 20. Event 21 must already see the known class.
  baby.update();
  assert.deepEqual(learned, [[Number(toy.dataset.toyClass), 0]]);
  assert.deepEqual(baby.resumes().slice(0, 2), ["investigateSprite", "playWithSprite"]);
  assert.ok(!baby.state.spriteAssociations.has(Number(other.dataset.toyClass)));
  baby.update();
  assert.equal(baby.resumes().filter(name => name === "investigateSprite").length, 1);
});

test("a glance at a Milk Bottle or Spoon can start play from the same grip", () => {
  for (const kind of ["bottle", "spoon"]) {
    for (const change of ["none", "feeding", "grab again"]) {
      const tool = kitchenGift(kind, {held: "true", hand: "500,690", toyClass: kind === "bottle" ? "10043" : "10071",
                                      food: "", edible: "0"});
      tool.babyzGrip = {held: change !== "feeding"};
      const {baby} = heldDiscovery(tool);
      baby.state.ticks = 3;
      baby.updates(2);
      assert.equal(baby.resumes().includes("playWithSprite"), change !== "feeding", kind + " " + baby.resumes());
      if (change === "grab again") {
        tool.babyzGrip.held = false;
        tool.babyzGrip = {held: true};
      }
      baby.updates(10);
      assert.deepEqual(baby.sent("toy-baby-hold"), change === "none" ? [{toy: tool.id, offered: true}] : [], kind);
      assert.deepEqual(baby.sent("meal"), []);
    }
  }
});

test("a baby recognizes each new feeding tool in the hand without taking it", () => {
  for (const [kind, toyClass, attributes] of [
    ["milk-bottle", 10043, {suckle: "", nippleBall: "0,-24", medicine: "-1", hand: "500,690"}],
    ["medicine-dropper", 10029, {suckle: "", medicine: "100", toyKind: "medicine-dropper"}],
    ["spoon", 10071, {mouthBall: "0,-12", food: ""}],
  ]) {
    const toy = movableToy(500, 690);
    toy.id = kind;
    delete toy.dataset.toyKind;
    Object.assign(toy.dataset, attributes, {toyClass: String(toyClass)});
    // Draw 20 selects play with an object in the hand. Draw 40 would start suckling at priority 99.
    const {baby, learned} = heldDiscovery(toy);
    baby.state.ticks = 3;
    baby.updates(2);
    assert.deepEqual(learned, [toyClass], kind + " " + baby.resumes());
    assert.equal(baby.state.spriteAssociations.get(toyClass), 0);
    assert.equal(baby.scene.dataset.heldToy, kind);
    assert.deepEqual(baby.sent("toy-baby-hold"), []);
    baby.updates(5);
    assert.deepEqual(learned, [toyClass], kind);
  }
});

test("the 42nd update can introduce an unnamed jar and remember its class without eating from it", () => {
  const state = unmindful(createBabyState({getElementById: () => null}, () => 0, () => null));
  const jar = feedingObject("peas", {foodKind: "peas-food-jar", toyClass: "10040", capacity: "10", taken: "3"});
  const baby = idleBaby({state, investigate: true, glance: true, entry: "24,24", sit: 3, crawl: true, live: true,
                         spins: true, walk: true, play: true, hold: true, words: Array(150).fill(80)});
  showFeedingObjects(baby, jar);
  baby.moveTo(500, 650);
  baby.entered();
  state.ticks = 40;
  baby.updates(2);
  assert.ok(state.attention.noticed.has(jar));
  // Finish the current babble to let the investigation run.
  state.ticks = state.developmentTicks = 70;
  baby.words.fill(360);
  for (let i = 0; i < 6 && baby.resumes().length === 1; i++) baby.update();
  assert.equal(baby.resumes()[1], "investigateSprite");
  baby.words.fill(0);
  for (let i = 0; i < 20 && !state.spriteAssociations.size; i++) baby.update();
  assert.equal(state.spriteAssociations.get(10040), 0);
  assert.deepEqual(baby.sent("toy-baby-hold"), []);
  assert.equal(jar.dataset.taken, "3");
});

test("a baby can discover a live flower without plucking it or learning the seed box", () => {
  const toy = discoveryToy("tulip", "tulip-seed", 10069);
  const flower = {getAttribute: () => null, dataset: {toyFrame: "BloomAA"}};
  toy.querySelectorAll = selector => selector === "[data-toy-frame]" ? [flower] : [];
  const state = poopState(null), learned = [];
  state.rememberToy = id => learned.push(id);
  const baby = idleBaby({state, toys: [toy], investigate: true, voice: true, entry: "24,24", sit: 3, crawl: true,
                         live: true, spins: true, walk: true, play: true, words: Array(400).fill(0)});
  baby.moveTo(500, 650);
  baby.entered();
  baby.binding.pushed({event: 3, toy, fromHand: true});
  baby.updates(4);
  assert.deepEqual(learned, [10069]);
  assert.ok(!state.spriteAssociations.has(10068));
  assert.ok(!baby.resumes().includes("playWithSprite"));
  assert.deepEqual(baby.sent("toy-baby-hold"), []);
});

test("a baby can sit and watch the unfamiliar floor toy before learning its class", () => {
  const {baby, learned, toy, release} = unfamiliarToy();
  // Percent 30 takes the approach, passes over the short finish and selects action 49.
  baby.words.fill(120);
  const frames = [];
  for (let i = 0; i < 60 && !learned.length; i++) {
    frames.push(...baby.update());
    if (baby.state.action === 49) release(toy);
  }
  assert.ok(frames.includes("idle-4-0"), frames.join(", "));
  assert.deepEqual(learned, [[Number(toy.dataset.toyClass), 0]]);
  assert.equal(baby.resumes().filter(name => name === "investigateSprite").length, 1);
});

function heldDiscovery(toy = discoveryToy("first")) {
  const state = unmindful(createBabyState({getElementById: () => null}, () => 0, () => null));
  const learned = [];
  state.rememberToy = id => learned.push(id);
  // The ordinary offer check can run during the watch. Include the head point it uses.
  const baby = idleBaby({state, toys: toy.dataset.toyKind ? [toy] : [], investigate: true, suckle: true, entry: "24,24",
                         sit: 3, crawl: true, live: true, spins: true, walk: true, play: true, words: Array(200).fill(80)});
  baby.moveTo(500, 650);
  baby.nodes[toy.id] = toy;
  baby.entered();
  baby.handTakes(toy.id);
  return {baby, learned, toy};
}

test("a baby can glance at the Toy Chest in the hand without trying to take it", () => {
  // The outer SVG supplies the room rectangle. Only the design inside has a translation.
  const chest = {id: "babyz-chest", dataset: {drawRect: "413,560,586,740"}, getAttribute: () => null};
  const {baby, learned} = heldDiscovery(chest);
  baby.state.ticks = 4;
  baby.update();
  assert.equal(baby.state.attention.held, chest);
  baby.updates(10);
  assert.deepEqual(learned, []);
  assert.deepEqual(baby.sent("toy-baby-hold"), []);
  assert.equal(baby.scene.dataset.heldToy, chest.id);
});

test("a newborn can learn an unnamed toy in the hand at the fifth update", () => {
  const {baby, learned, toy} = heldDiscovery();
  baby.state.ticks = 3;
  baby.update();
  assert.deepEqual(baby.resumes(), ["babble"]);
  assert.deepEqual(learned, []);
  // The cursor's toy keeps priority 75 ahead of babble. A draw of 20 learns it on sight.
  baby.update();
  assert.equal(baby.state.development[1], 0);
  assert.equal(baby.resumes()[1], "investigateSprite");
  assert.deepEqual(learned, [Number(toy.dataset.toyClass)]);
  assert.equal(baby.state.spriteAssociations.get(learned[0]), 0);
  baby.updates(10);
  assert.equal(learned.length, 1);
  assert.deepEqual(baby.sent("toy-baby-hold"), []);
  assert.equal(baby.scene.dataset.heldToy, toy.id);
});

for (const withdrawn of [false, true]) {
  test("a toy in the hand gets watched after the approach " + (withdrawn ? "until it leaves reach" : "before learning"), () => {
    const {baby, learned, toy} = heldDiscovery();
    baby.binding.pushed({event: 2, toy, fromHand: true});
    // Draw 30 for the approach. A later draw below 25 would skip the watch for a loose toy.
    baby.words.fill(120);
    baby.update();
    baby.words.fill(0);
    for (let i = 0; i < 15 && baby.state.action !== 49; i++) baby.update();
    assert.equal(baby.state.action, 49);
    assert.deepEqual(learned, []);
    if (withdrawn) toy.setAttribute("transform", "translate(500 300)");
    baby.updates(15);
    assert.deepEqual(learned, withdrawn ? [] : [Number(toy.dataset.toyClass)]);
    assert.deepEqual(baby.sent("toy-baby-hold"), []);
    assert.equal(baby.scene.dataset.heldToy, toy.id);
  });
}

test("a baby can recognize a new toy above the floor on sight", () => {
  for (const at of [[500, 300], [500, 599]]) {
    const {baby, learned, toy} = unfamiliarToy({at});
    baby.updates(3);
    assert.deepEqual(learned, [[Number(toy.dataset.toyClass), 0]], String(at));
    assert.equal(baby.resumes()[0], "investigateSprite");
    assert.deepEqual(baby.sent("toy-baby-hold"), []);
  }
});

test("a baby can approach a raised toy across the floor and give up on a missed watch", () => {
  for (const height of [570, 450]) {
    const {baby, learned, toy} = heldDiscovery();
    // The live sitting pose keeps the turn reached at the end of the walk.
    baby.nodes["idle-4-0"].dataset.liveFrame = "710";
    toy.setAttribute("transform", "translate(800 " + height + ")");
    baby.binding.pushed({event: 2, toy, fromHand: true});
    baby.words.fill(120);
    baby.words.push(...Array(600).fill(120));
    const started = baby.at();
    assert.ok(baby.updates(40).flat().some(id => id.startsWith("walk-")));
    assert.notEqual(baby.at(), started);
    assert.deepEqual(learned, []);
    if (height === 570) {
      for (let i = 0; i < 100 && !learned.length; i++) baby.update();
      assert.deepEqual(learned, [Number(toy.dataset.toyClass)]);
    } else {
      baby.updates(170);
      assert.equal(baby.resumes().at(-1), "investigateSprite");
      baby.updates(30);
      assert.notEqual(baby.resumes().at(-1), "investigateSprite");
      assert.deepEqual(learned, []);
    }
    assert.equal(baby.scene.dataset.heldToy, toy.id);
  }
});

test("a toy held too high can be learned on sight but cannot keep the baby walking in place", () => {
  for (const approach of [false, true]) {
    const {baby, learned, toy} = heldDiscovery();
    toy.setAttribute("transform", "translate(500 300)");
    baby.binding.pushed({event: 2, toy, fromHand: true});
    baby.words.fill(approach ? 120 : 0);
    baby.updates(100);
    assert.deepEqual(learned, approach ? [] : [Number(toy.dataset.toyClass)]);
    assert.ok(baby.resumes().includes("investigateSprite"), baby.resumes().join(", "));
    assert.ok(baby.resumes().at(-1) !== "investigateSprite", baby.resumes().join(", "));
    assert.equal(baby.scene.dataset.heldToy, toy.id);
  }
});

test("raising a toy out of reach during an approach lets the baby resume its other activity", () => {
  const {baby, learned, toy} = heldDiscovery();
  toy.setAttribute("transform", "translate(680 690)");
  baby.binding.pushed({event: 2, toy, fromHand: true});
  baby.words.fill(120);
  baby.updates(2);
  assert.equal(baby.resumes().at(-1), "investigateSprite");
  toy.setAttribute("transform", "translate(680 300)");
  baby.updates(30);
  assert.deepEqual(learned, []);
  assert.notEqual(baby.resumes().at(-1), "investigateSprite");
  assert.ok(baby.updates(10).flat().every(id => !id.startsWith("walk-")));
});

test("a toy outside the room cannot start an investigation", () => {
  for (const at of [[-60, 650], [500, 810]]) {
    const {baby, learned} = unfamiliarToy({at});
    baby.updates(3);
    assert.ok(!baby.resumes().includes("investigateSprite"), String(at));
    assert.deepEqual(learned, []);
  }
});

test("an association of zero still identifies another copy and a missing toy class is never guessed", () => {
  for (const options of [{known: 0}, {known: -27}, {toyClass: ""}, {toyClass: "unlisted"},
                         {edible: "100"}, {investigate: false}]) {
    const {baby, learned, toy} = unfamiliarToy(options);
    baby.updates(3);
    assert.equal(baby.resumes()[0], "playWithSprite", JSON.stringify(options));
    assert.deepEqual(learned, []);
    assert.equal(baby.state.spriteAssociations.get(Number(toy.dataset.toyClass)), options.known);
  }
});

test("a hand throw can interrupt babbling while a gentle release waits", () => {
  function moved(event, shown = true) {
    const toy = movableToy(700, 720);
    const baby = idleBaby({crawl: true, live: true, spins: true, walk: true, play: true, entry: "24,24",
                           toys: shown ? [toy] : [], words: Array(20).fill(0)});
    baby.moveTo(300, 650);
    baby.entered();
    if (event === 2 || event === 4) baby.handTakes(toy.id);
    baby.words.length = 0;
    baby.words.push(0);
    baby.binding.pushed({event, toy, fromHand: true, wave: event === 4 ? {held: true} : undefined});
    const drew = !baby.words.length;
    baby.words.push(...Array(200).fill(0));
    baby.update();
    return [drew, baby.resumes()];
  }
  assert.deepEqual(moved(2), [true, ["babble"]]);
  assert.deepEqual(moved(3), [true, ["babble"]]);
  assert.deepEqual(moved(4), [true, ["babble", "playWithSprite"]]);
  assert.deepEqual(moved(4, false), [false, ["babble"]]);
  assert.deepEqual(moved(5), [true, ["babble", "playWithSprite"]]);
  assert.deepEqual(moved(5, false), [false, ["babble"]]);
});

function wavedBall(swat = false) {
  const toys = [], wave = {held: true}, toy = movableToy(500, swat ? 720 : 690);
  const baby = idleBaby({crawl: true, live: true, spins: true, walk: true, play: true, entry: "24,24",
                         toys, words: Array(400).fill(0)});
  baby.moveTo(500, swat ? 690 : 650);
  baby.entered();
  toys.push(toy);
  baby.nodes[toy.id] = toy;
  baby.handTakes(toy.id);
  // A draw of 50 chooses pickup, a draw of zero the swat even though the ball is small.
  baby.words.fill(swat ? 0 : 200);
  baby.binding.pushed({event: 4, toy, fromHand: true, wave});
  baby.update();
  assert.equal(baby.resumes().at(-1), "playWithSprite");
  return {baby, toy, toys, wave};
}

test("a baby can take a waved ball from the same grip or pick it up after release", () => {
  for (const held of [true, false]) {
    const {baby, toy, wave} = wavedBall();
    wave.held = held;
    if (!held) delete baby.scene.dataset.heldToy;
    for (let i = 0; i < 15 && !baby.sent("toy-baby-hold").length; i++) baby.update();
    assert.deepEqual(baby.sent("toy-baby-hold"), [{toy: toy.id, ...(held && {offered: true})}]);
    assert.deepEqual(baby.sent("toy-used"), [{toy: toy.id}]);
    assert.equal(baby.scene.dataset.heldToy, undefined);
  }
});

test("an earlier wave cannot take the ball from a new grip or from storage", () => {
  for (const stored of [true, false]) {
    const {baby, toys, wave} = wavedBall();
    wave.held = false;
    if (stored) {
      toys.length = 0;
      delete baby.scene.dataset.heldToy;
    }
    baby.updates(10);
    for (const name of ["toy-baby-hold", "toy-used", "toy-swat"]) assert.deepEqual(baby.sent(name), []);
  }
});

test("a wave permits the baby to swat the small ball only during that grip", () => {
  for (const held of [true, false]) {
    const {baby, toy, wave} = wavedBall(true);
    for (let i = 0; i < 15 && baby.href() !== "#swat-422-1"; i++) baby.update();
    assert.equal(baby.href(), "#swat-422-1");
    wave.held = held;
    const [, x, y] = /^translate\((\S+) (\S+)\)$/.exec(baby.at()).map(Number);
    toy.setAttribute("transform", `translate(${x} ${y + 30})`);
    baby.update();
    assert.deepEqual(baby.sent("toy-swat"), held ? [{toy: toy.id, dx: 0, dy: 75, use: true, offered: true}] : []);
  }
});

test("a crying baby hears a comforting plush during entry and walks to it after the last frame", () => {
  const toy = movableToy(700, 650);
  toy.dataset.toyKind = "dogz-plush";
  const baby = idleBaby({voice: true, cry: true, state: cryingState({}), crawl: true, live: true, spins: true,
                         walk: true, entry: "24,24", toys: [toy], words: [0, 0, 0], stored: {fullness: "29"}});
  baby.moveTo(500, 640);
  baby.entered();
  // The cry fails at 0. Only goal 23 passes its second chance (word 36 gives 9), then the goal draw picks it.
  baby.words.push(0, 200, 40, 200, 40, 200, 36, 200, 40, 0);
  baby.binding.pushed({event: 13, toy, sprite: {type: 23, kind: 6, toy}});
  assert.deepEqual([baby.words, baby.resumes()], [[], []]);
  baby.words.push(...Array(30).fill(80));
  baby.update();
  assert.deepEqual(baby.resumes(), ["playWithSprite"]);
});

// A movable toy the page can move, of a size from 0 to 100.
function movableToy(x, y, size = 50) {
  let transform = `translate(${x} ${y})`;
  return {id: "ball", dataset: {toyKind: "ball", drawRect: "-10,-10,10,10", toySize: String(size)},
          getAttribute: name => name === "transform" ? transform : null,
          setAttribute(name, value) { if (name === "transform") transform = value; }};
}

// The house Kitchen's bottle is separate from the toys the baby can pick up. The hand holds ball 0.
function milkBottle(baby) {
  const bottle = {id: "milk-bottle-fridge-1", dataset: {suckle: "", medicine: "-1", flavor: "5", holdBall: "0,0",
                                                       nippleBall: "0,-24", drawRect: "-10,-25,10,25", hand: "500,674"},
                  getAttribute: name => name === "transform" ? `translate(${bottle.dataset.hand.replace(",", " ")})` : null};
  baby.nodes[bottle.id] = bottle;
  baby.nodes["bottle-live"] = {};
  return bottle;
}

test("a baby crying for milk follows the bottle before the hand brings it close enough to offer", () => {
  for (const away of [0, 54, 55]) {
    // After the sound check the cry passes at 25 percent, wins the draw and plays the first script of 358.
    const state = cryingState({concept: 108});
    const baby = idleBaby({voice: true, cry: true, state, live: true, crawl: true, entry: "24,24",
                           words: [0, 0, 0, 396, 100, ...Array(32).fill(0)]});
    const bottle = milkBottle(baby);
    baby.moveTo(500, 640);
    baby.entered();
    baby.update();
    assert.deepEqual(baby.resumes(), ["cry"]);
    baby.looks();
    bottle.dataset.hand = "850,320";
    state.awayTicks = away;
    baby.handTakes(bottle.id);
    baby.update();
    const follows = baby.looks().some(([kind, point]) => kind === "follow" && point[0] === 850 && point[1] === 320);
    assert.equal(follows, away + 1 < 56, "look for milk through second three of the cry");
    assert.equal(state.voice.cry.concept, 108);
  }
});

test("a baby crying for milk notices the offered bottle and stops crying when it reaches the mouth", () => {
  // Word 2460 gives 15 percent, so the cry goal fails. Its draw of 615 modulo 561 gives 54, selecting goal 34.
  const state = unmindful(cryingState({concept: 108}));
  const baby = idleBaby({state, voice: true, cry: true, crawl: true, live: true, spins: true, walk: true,
                         suckle: true, entry: "24,24", sit: 3, words: Array(400).fill(2460)});
  const bottle = milkBottle(baby);
  baby.moveTo(500, 640);
  baby.entered();
  baby.handTakes(bottle.id);
  bottle.dataset.hand = "500,654";
  for (let i = 0; i < 40 && !baby.sent("suckle-start").length; i++) baby.update();
  assert.ok(baby.resumes().includes("suckleSprite"));
  assert.equal(baby.sent("suckle-start").length, 1);
  assert.equal(state.voice.cry, null);
});

test("an empty Spoon turns toward a lone baby on the floor before feeding starts", () => {
  const state = unmindful(createBabyState({getElementById: () => null}, () => 0, () => null));
  const baby = idleBaby({state, crawl: true, live: true, spins: true, walk: true, suckle: true,
                         entry: "24,24", sit: 3, words: Array(64).fill(120)});
  baby.moveTo(500, 640);
  baby.entered();
  // The hand is 40 pixels below ball 123. The first pop sets the aim for the next update.
  baby.nodes["spoon-live"] = {};
  baby.nodes.spoon = feedingObject("spoon", {mouthBall: "0,-12", food: "", hand: "500,670"}, 500, 670);
  baby.handTakes(baby.nodes.spoon.id);
  baby.updates(2);
  assert.deepEqual(baby.sent("spoon-turn"), [{yaw: 0, rotationYZ: 0, distance: 40},
                                             {yaw: -3, rotationYZ: -3, distance: 40}]);
  baby.handTakes("");
  baby.update();
  assert.equal(baby.sent("spoon-turn").length, 2);
  assert.deepEqual(baby.sent("spoon-bite"), []);
  assert.deepEqual(baby.sent("meal"), []);
});

// The bottle starts 44 below the mouth, putting ball 3 exactly 20 away. Word 120 draws goal 34 over goal 23.
function floorSnack(kind, y, {reactions = false, foodPortion, stored} = {}) {
  const state = unmindful(createBabyState({getElementById: () => null}, () => 0, () => null));
  if (reactions) state.development[3] = 4;
  const baby = idleBaby({state, crawl: true, live: true, spins: true, walk: true, suckle: true, entry: "24,24",
                         play: reactions, hold: reactions, foodPortion, stored, sit: 3, words: Array(500).fill(120)});
  const snack = {id: kind, dataset: {toyKind: kind, edible: "100", flavor: "-1", drawRect: "-5,-5,5,5"},
                 getAttribute: name => name === "transform" ? `translate(500 ${y})` : null};
  if (kind === "food-blob") {
    Object.assign(snack.dataset, {flavor: "13", serving: "peas-food-jar", foodConcept: "peas-food-jar"});
  }
  baby.nodes[kind] = snack;
  baby.moveTo(500, 640);
  baby.entered();
  baby.handTakes(kind);
  for (let i = 0; i < 24 && !baby.resumes().includes("eat"); i++) baby.update();
  assert.ok(baby.resumes().includes("eat"));
  return {baby, state, move: at => { y = at; }};
}

test("a spoonful lifted by hand feeds a baby on the floor with its own food and flavor", () => {
  const {baby, state, move} = floorSnack("food-blob", 640);
  baby.updates(3);
  assert.deepEqual(baby.sent("treat-eaten"), []);
  move(639);
  baby.update();
  assert.equal(state.bite.food, "peas-food-jar");
  assert.deepEqual(baby.sent("treat-eaten"), [{toy: "food-blob"}]);
  baby.updates(16);
  assert.deepEqual(baby.sent("meal"), [{flavor: 13}]);
});

test("taking a treat from the hand blocks tickling until the first update with the button up", () => {
  const {baby, state, move} = floorSnack("cookie", 640);
  baby.pointer("pointerdown", 500, 640, {buttons: 1});
  baby.updates(3);
  move(639);
  baby.update();
  assert.deepEqual(baby.sent("treat-eaten"), [{toy: "cookie"}]);
  assert.equal(baby.scene.dataset.heldToy, undefined);
  baby.update();
  assert.equal(state.tickleLock, true);
  baby.pointer("pointerup", 500, 639, {buttons: 0});
  assert.equal(state.tickleLock, true);
  baby.update();
  assert.equal(state.tickleLock, false);
  assert.equal(state.bite.chews, 3);
});

test("a baby on the floor notices the offered snack and takes one bite within ten units", () => {
  for (const kind of ["cookie", "cracker"]) {
    const {baby, state, move} = floorSnack(kind, 640);
    baby.updates(3);
    assert.deepEqual(baby.sent("treat-eaten"), []);
    move(639);
    baby.update();
    assert.deepEqual(baby.sent("treat-eaten"), [{toy: kind}]);
    assert.deepEqual(baby.sent("meal"), []);
    // This authored bite occupies two frames. The first chew waits until both have been shown.
    assert.equal(state.bite.chews, 4);
    baby.update();
    assert.equal(state.bite.chews, 4);
    baby.update();
    assert.equal(state.bite.chews, 3);
    baby.updates(14);
    assert.deepEqual(baby.sent("meal"), [{flavor: -1}]);
    assert.equal(baby.sent("treat-eaten").length, 1);
    assert.equal(baby.at(), "translate(500 640)");
  }
});

for (const kind of ["cracker", "spoon"]) {
  test("a second floor snack uses the same feeding goal for a " + kind, () => {
    const {baby, state, move} = floorSnack("cookie", 640);
    baby.updates(3);
    move(639);
    baby.update();
    assert.deepEqual(baby.sent("treat-eaten"), [{toy: "cookie"}]);
    const started = baby.resumes();
    // The consumed cookie is gone. The next glance at the hand can find a different food.
    baby.nodes.cookie.closest = () => true;
    delete baby.nodes.cookie;
    const spoon = kind === "spoon";
    const data = {toyKind: kind, drawRect: "-5,-5,5,5", hand: "500,639", edible: spoon ? "99" : "100"};
    if (spoon) Object.assign(data, {mouthBall: "0,0", food: "banana-food-jar"});
    else data.flavor = "-1";
    baby.nodes[kind] = {id: kind, dataset: data,
                        getAttribute: name => name === "transform" ? "translate(500 639)" : null};
    baby.nodes["layered-bite"] = {dataset: {frames: "2"}, children: []};
    baby.handTakes(kind);
    const bites = () => baby.sent("treat-eaten").length + baby.sent("spoon-bite").length;
    for (let i = 0; i < 35 && bites() === 1; i++) baby.update();
    // The second bite must wait for the first swallow, even if already at the mouth.
    assert.equal(bites(), 2);
    assert.deepEqual(baby.sent("meal"), [{flavor: -1}]);
    assert.equal(state.bite.food, spoon ? data.food : kind);
    if (spoon) {
      assert.deepEqual(baby.sent("spoon-bite"), [{toy: kind}]);
      delete data.food;
    } else assert.deepEqual(baby.sent("treat-eaten"), [{toy: "cookie"}, {toy: kind}]);
    baby.updates(18);
    assert.deepEqual(baby.sent("meal"), [{flavor: -1}, {flavor: spoon ? 13 : -1}]);
    assert.equal(bites(), 2);
    assert.deepEqual(baby.resumes(), started);
  });
}

test("a baby on the floor waits with an open mouth when the hand moves the snack out of the offer area", () => {
  const {baby, move} = floorSnack("cracker", 640);
  baby.updates(3);
  const goals = baby.resumes();
  // Ball 123 is at y 630. The cracker is outside the offer rectangle but within 200 of the mouth.
  move(770);
  baby.updates(14);
  assert.deepEqual(baby.resumes(), goals);
  assert.deepEqual(baby.sent("treat-eaten"), []);
  move(639);
  baby.update();
  assert.deepEqual(baby.sent("treat-eaten"), [{toy: "cracker"}]);
});

test("a baby moves away from a prolonged offer of disliked food on a draw below 25 percent", () => {
  for (const draw of [24, 25]) {
    // Leave room to back up. The horizon clips the target to y 630, within reach from the usual y 640.
    const {baby} = floorSnack("cookie", 735, {stored: {dislikedFoods: "110"}});
    baby.moveTo(500, 710);
    baby.words.length = 0;
    baby.words.push(...Array(2000).fill(draw * 4));
    const start = baby.at();
    baby.updates(160);
    assert.equal(baby.at(), start);
    baby.updates(60);
    assert.equal(baby.at() !== start, draw < 25);
    assert.deepEqual(baby.sent("meal"), []);
  }
});

function chewingOnFloor(foodPortion) {
  const {baby, state, move} = floorSnack("cookie", 640, {reactions: true, foodPortion});
  // Take a bite one update before the 15-update reaction check.
  baby.updates((28 - state.ticks % 15) % 15);
  move(639);
  baby.update();
  assert.deepEqual(baby.sent("treat-eaten"), [{toy: "cookie"}]);
  assert.ok(state.bite.chews >= 2);
  return {baby, state};
}

test("a floor-fed baby spits once from the mouth after action 349 shows cue 3", () => {
  const {baby, state} = chewingOnFloor();
  baby.words[0] = 0;
  for (let i = 0; i < 10 && baby.href() !== "#floor-349-2"; i++) baby.update();
  assert.equal(baby.href(), "#floor-349-2");
  assert.equal(state.bite, null);
  assert.deepEqual(baby.sent("food-fling"), []);
  baby.update();
  assert.equal(baby.sent("food-fling").length, 1);
  const {food, flavor, point, dx, dy} = baby.sent("food-fling")[0];
  assert.deepEqual({food, flavor, point}, {food: "cookie", flavor: -1, point: [500, 630]});
  assert.ok(Math.hypot(dx, dy) >= 19 && Math.hypot(dx, dy) <= 41);
  baby.updates(12);
  assert.equal(baby.sent("script-sound").filter(sound => sound === "351").length, 1);
  assert.equal(baby.sent("food-fling").length, 1);
  assert.deepEqual(baby.sent("food-hand"), []);
  assert.deepEqual(baby.sent("meal"), []);
});

test("a floor-fed baby takes the bite in hand on cue 2 of action 393 only when a serving is available", () => {
  const portion = movableToy(0, 0, 8);
  portion.id = "food-blob-1";
  Object.assign(portion.dataset, {toyKind: "food-blob", edible: "100", flavor: "-1"});
  for (const serving of [null, portion]) {
    const {baby, state} = chewingOnFloor(serving);
    baby.words[0] = 20; // Miss the spit draw, then take the hand route.
    baby.words[1] = 0;
    for (let i = 0; i < 10 && baby.href() !== "#floor-393-1"; i++) baby.update();
    assert.equal(baby.href(), "#floor-393-1");
    assert.deepEqual(baby.sent("food-hand"), []);
    assert.ok(state.bite);
    baby.update();
    assert.equal(baby.href(), "#floor-393-2");
    assert.deepEqual(baby.sent("food-hand"), [{scene: baby.scene, food: "cookie", flavor: -1, ...(serving ? {portion} : {})}]);
    assert.deepEqual(baby.sent("food-fling"), []);
    assert.deepEqual(baby.sent("meal"), []);
    if (serving) {
      assert.equal(state.bite, null);
      assert.deepEqual(baby.sent("toy-baby-hold"), [{toy: portion.id}]);
      assert.equal(baby.heldBall(), "119");
      assert.equal(portion.getAttribute("transform"), heldPlace(baby));
      for (let i = 0; i < 16 && !baby.sent("toy-baby-drop").length; i++) baby.update();
      const [drop] = baby.sent("toy-baby-drop");
      assert.equal(drop?.toy, portion.id);
      assert.ok(drop.delay >= 4 && drop.delay <= 15);
      assert.ok(drop.dy < 0 && Math.abs(drop.dx) > 0);
      assert.equal(baby.heldBall(), undefined);
      assert.deepEqual(baby.sent("toy-swat"), []);
      assert.deepEqual(baby.sent("meal"), []);
    } else {
      assert.ok(state.bite);
      assert.deepEqual(baby.sent("toy-baby-hold"), []);
      assert.equal(baby.heldBall(), undefined);
    }
  }
});

test("food thrown toward a playmate gets its velocity once, at the end of the flight", () => {
  const portion = movableToy(0, 0, 8);
  portion.id = "food-blob-1";
  Object.assign(portion.dataset, {toyKind: "food-blob", edible: "100", flavor: "-1"});
  const {baby, state} = chewingOnFloor(portion);
  state.development[0] = 1;
  // Take the serving in hand. The following draws of 30 choose a playmate and its head.
  baby.words[0] = 20;
  baby.words[1] = 0;
  for (let i = 0; i < 10 && baby.href() !== "#floor-393-2"; i++) baby.update();
  assert.equal(baby.heldBall(), "119");
  throwPartner(baby, 350, 0, 0, 1);
  for (let i = 0; i < 24 && baby.href() !== "#hold-392-1"; i++) baby.update();
  assert.equal(baby.href(), "#hold-392-1");
  assert.equal(baby.heldBall(), undefined);
  assert.deepEqual(baby.sent("toy-baby-drop"), []);
  for (let i = 0; i < 8 && !baby.sent("toy-baby-drop").length; i++) baby.update();
  const drops = baby.sent("toy-baby-drop");
  assert.equal(drops.length, 1);
  assert.equal(drops[0].toy, portion.id);
  assert.equal(drops[0].aimed, true);
  assert.equal(drops[0].thrower, baby.room.ownerSVGElement);
  assert.ok(drops[0].dy < 0 && drops[0].dx < 0);
  assert.equal(portion.getAttribute("transform"), "translate(350 650)");
  assert.deepEqual(baby.sent("toy-swat"), []);
});

test("letting go before the floor bite ends the offer without eating the dropped snack", () => {
  const {baby, move} = floorSnack("cookie", 647);
  baby.updates(3);
  baby.handTakes("");
  move(630);
  baby.updates(12);
  assert.deepEqual(baby.sent("treat-eaten"), []);
  assert.deepEqual(baby.sent("meal"), []);
});

function offerBottle(fullness, shared) {
  const state = unmindful(createBabyState({getElementById: () => null}, () => 0, () => null));
  if (shared) state.attention.noticed.set(shared.room, Infinity);
  const baby = idleBaby({state, shared, crawl: true, live: true, spins: true, walk: true, suckle: true, entry: "24,24",
                         sit: 3, words: Array(300).fill(120), stored: {fullness: String(fullness)}});
  const bottle = milkBottle(baby);
  baby.moveTo(500, 640);
  baby.entered();
  baby.handTakes(bottle.id);
  baby.updates(4);
  assert.equal(baby.sent("bottle-turn").at(-1).distance, 44);
  assert.deepEqual(baby.resumes(), ["babble"]);
  return {baby, state, bottle};
}

test("a positive association with the hand or bottle can turn a glance into a drink", () => {
  for (const favorite of [null, 100, 10043]) {
    const {baby, state, bottle} = offerBottle(50);
    bottle.dataset.toyClass = "10043";
    if (favorite !== null) state.spriteAssociations.set(favorite, 50);
    // With neutral matches the inclusive draw wraps at 26 + 534 + 1 and
    // lands on play. Either positive association puts 561 in the suckle range.
    baby.words.fill(561 * 4);
    baby.updates(8);
    assert.equal(baby.resumes().includes("suckleSprite"), favorite !== null, String(favorite));
  }
});

test("a saved adjustment to trait 5 can change the first response to the Milk Bottle", () => {
  for (const [fullness, drift, accepts] of [[91, 0, true], [90, 1, true], [91, 1, false]]) {
    const {baby, state} = offerBottle(fullness);
    state.goalTraits = {5: {value: 50, drift, rate: 0, deadline: 0}};
    // Word 460 draws 15 percent, between the two thresholds, and chooses goal 34 when it answers.
    baby.words.fill(460);
    baby.updates(8);
    assert.equal(baby.resumes().includes("suckleSprite"), accepts);
  }
});

function medicineDropper() {
  const dropper = movableToy(500, 660, 55);
  const frame = {getAttribute: name => ({"data-hold": "0,-14", "data-tip": "0,14"})[name] ?? null};
  dropper.querySelectorAll = () => [frame];
  Object.assign(dropper.dataset, {toyKind: "medicine-dropper", suckle: "", medicine: "100", dose: "1"});
  return dropper;
}

function offerMedicine(sick) {
  const dropper = medicineDropper();
  const baby = idleBaby({voice: true, greetings: true, toys: [dropper], dictionary: lesson, crawl: true, live: true, spins: true,
                         walk: true, suckle: true, entry: "24,24", sit: 3, words: Array(400).fill(120),
                         stored: {brain3: sick ? "35" : "0", brain4: "0", development: "1,7,0,0"}});
  baby.nodes[dropper.id] = dropper;
  unmindful(baby.state);
  baby.moveTo(500, 640);
  baby.entered();
  baby.handTakes(dropper.id);
  for (let i = 0; i < 15 && baby.resumes().at(-1) !== "suckleSprite"; i++) baby.update();
  assert.equal(baby.resumes().at(-1), "suckleSprite", baby.resumes().join(", "));
  return {baby, dropper};
}

test("a baby can listen to a new word while refusing medicine", () => {
  const {baby} = offerMedicine(false);
  baby.hear(93, 0);
  baby.updates(3);
  assert.ok(baby.resumes().includes("reactToSound"), baby.resumes().join(", "));
  assert.deepEqual(baby.sent("suckle-sprite-dose"), []);
});

test("while drinking medicine the baby finishes the dose before listening again", () => {
  const {baby, dropper} = offerMedicine(true);
  dropper.setAttribute("transform", "translate(500 616)");
  for (let i = 0; i < 22 && baby.href() !== "#suckle-a-0"; i++) baby.update();
  assert.equal(baby.href(), "#suckle-a-0");
  baby.hear(93, 0);
  baby.updates(3);
  assert.ok(!baby.resumes().includes("reactToSound"), baby.resumes().join(", "));
  assert.deepEqual(baby.sent("suckle-sprite-dose"), [{toy: dropper.id}]);
});

function offerMedicineOnPillow(kind, brain3, brain4) {
  const {baby, pillow, toys} = pillowCare(kind, 650, {suckle: true});
  const dropper = medicineDropper(), care = baby.nodes["babyz-storage"].dataset;
  baby.state.diaper.block = 140;
  Object.assign(care, {brain3, brain4});
  toys.push(dropper);
  baby.nodes[dropper.id] = dropper;
  baby.handTakes(dropper.id);
  return {baby, pillow, dropper, care};
}

test("a sick baby can take medicine from a pillow and resume the sit after the hand withdraws", () => {
  const {baby, pillow, dropper, care} = offerMedicineOnPillow("white-pillow", "35", "25");
  // Hold it in front until the baby turns to watch (plan 37 step 4), then bring the tip to the mouth.
  baby.state.action = null;
  const shown = [];
  for (let i = 0; i < 25 && baby.state.action !== 2; i++) shown.push(...baby.update());
  assert.deepEqual(baby.resumes().slice(-2), ["onPillow", "suckleSprite"]);
  assert.equal(baby.state.action, 2, [baby.at(), ...shown].join(" "));
  const [, x, y] = /^translate\((\S+) (\S+)\)$/.exec(baby.at());
  dropper.setAttribute("transform", `translate(${x} ${y - 24})`);
  for (let i = 0; i < 20 && !baby.sent("suckle-sprite-dose").length; i++) shown.push(...baby.update());
  assert.deepEqual(baby.sent("suckle-sprite-dose"), [{toy: dropper.id}], [baby.at(), ...shown].join(" "));
  assert.equal(care.brain4, "50");
  assert.deepEqual(baby.sent("meal"), []);
  baby.handTakes("");
  baby.updates(12);
  assert.deepEqual(baby.sent("suckle-sprite-end"), [{toy: dropper.id}]);
  assert.equal(baby.href(), "#idle-sit-0");
  baby.looks();
  pillow.setAttribute("transform", "translate(511 675)");
  baby.update();
  assert.deepEqual(baby.looks().at(-1), ["user"]);
  assert.equal(baby.sent("toy-used").length, 1);
});

test("a healthy or already medicated baby refuses the dropper and stays on the pillow", () => {
  for (const [brain3, brain4] of [["0", "0"], ["35", "51"]]) {
    const {baby, dropper, care} = offerMedicineOnPillow("blue-pillow", brain3, brain4);
    baby.updates(30);
    // Returning to a waiting goal restarts its plan without announcing a new goal.
    assert.deepEqual(baby.resumes().slice(-2), ["onPillow", "suckleSprite"]);
    assert.equal(baby.href(), "#idle-sit-0");
    assert.deepEqual(baby.sent("suckle-sprite-dose"), []);
    assert.equal(care.brain4, brain4);
    assert.equal(dropper.dataset.dose, "1");
  }
});

test("a Milk Bottle aims at the nearer baby on the Blue Pillow before the first sip", () => {
  const {baby} = pillowCare("blue-pillow", 650, {suckle: true});
  const other = idleBaby({shared: baby, entry: "24,24", crawl: true, live: true, spins: true, walk: true,
                          greetings: true, suckle: true, words: Array(300).fill(120)});
  baby.state.attention.noticed.set(other.room, Infinity);
  unmindful(other.state).attention.noticed.set(baby.room, Infinity);
  other.moveTo(530, 650);
  other.entered();
  const bottle = milkBottle(baby);
  other.nodes[bottle.id] = bottle;
  other.nodes["bottle-live"] = {};
  bottle.dataset.hand = "500,664";
  baby.handTakes(bottle.id);
  // One frame before the fifth-update glance. The floor baby is farther from the tip.
  baby.state.ticks = 43;
  baby.update();
  other.update();
  assert.equal(baby.resumes().at(-1), "onPillow");
  assert.equal(baby.sent("bottle-turn").length, 1);
  assert.equal(other.sent("bottle-turn").length, 0);
  for (let i = 0; i < 35 && !baby.sent("meal").length; i++) baby.update();
  assert.deepEqual(baby.resumes().slice(-2), ["onPillow", "suckleSprite"]);
  assert.equal(baby.sent("suckle-start").length, 1);
  assert.deepEqual(baby.sent("meal"), [{flavor: 5}]);
});

test("a bottle cannot interrupt a pillow nap or start a drink too near the front edge", () => {
  for (const nap of [false, true]) {
    const y = nap ? 650 : 715;
    const {baby} = pillowCare("white-pillow", y, {suckle: true});
    if (nap) {
      // The 74 percent draw picks the tummy after the first sleepy sit.
      baby.nodes["crib-lie-tummy-0"] = baby.nodes["crib-sit-0"];
      baby.nodes["crib-sleep-tummy-0"] = baby.nodes["crib-sit-0"];
      baby.nodes["babyz-storage"].dataset.energy = "9";
    }
    baby.update();
    if (nap) {
      for (let i = 0; i < 24 && baby.href() !== "#crib-sleep-tummy-0"; i++) baby.update();
      assert.equal(baby.href(), "#crib-sleep-tummy-0");
    }
    const bottle = milkBottle(baby);
    bottle.dataset.hand = "500," + (y + 14);
    baby.handTakes(bottle.id);
    baby.updates(12);
    assert.equal(baby.resumes().at(-1), nap ? "sleep" : "onPillow");
    assert.ok(!baby.resumes().includes("suckleSprite"));
    assert.deepEqual(baby.sent("suckle-start"), []);
    assert.deepEqual(baby.sent("meal"), []);
  }
});

test("putting a bottle away ends the approach before the baby reaches its old position", () => {
  for (const slot of ["chestSlot", "chairSlot", "shelfSlot", "cribX"]) {
    const {baby, bottle} = offerBottle(50);
    bottle.dataset.hand = "585,674";
    for (let i = 0; i < 8 && baby.resumes().at(-1) !== "suckleSprite"; i++) baby.update();
    assert.equal(baby.resumes().at(-1), "suckleSprite");
    baby.handTakes("");
    bottle.dataset[slot] = "0";
    baby.update();
    assert.notEqual(baby.resumes().at(-1), "suckleSprite");
    assert.deepEqual(baby.sent("suckle-start"), []);
    assert.deepEqual(baby.sent("meal"), []);
  }
});

function floorBottle(fullness = 50, shared) {
  const {baby, bottle} = offerBottle(fullness, shared);
  baby.updates(8);
  assert.deepEqual(baby.resumes(), ["babble", "suckleSprite"]);
  assert.deepEqual(baby.sent("suckle-start"), []);
  bottle.dataset.hand = "500,654";
  for (let i = 0; i < 12 && baby.href() !== "#suckle-a-0"; i++) baby.update();
  assert.equal(baby.href(), "#suckle-a-0");
  assert.equal(baby.sent("suckle-start").length, 1);
  assert.deepEqual(baby.sent("suckle-mouth").at(-1), [500, 630]);
  return {baby, bottle};
}

test("a baby on the floor follows a held Milk Bottle, drinks every other action and lets go past 100", () => {
  const {baby, bottle} = floorBottle();
  assert.deepEqual(baby.sent("torso").at(-1), [500, 654]);
  baby.update();
  assert.deepEqual(baby.sent("suckle-mouth").at(-1), [504, 630]);
  assert.deepEqual(baby.sent("meal"), []);
  baby.update();
  assert.deepEqual(baby.sent("meal"), [{flavor: 5}]);
  baby.updates(2);
  assert.deepEqual(baby.sent("meal"), [{flavor: 5}]);
  baby.updates(2);
  assert.deepEqual(baby.sent("meal"), [{flavor: 5}, {flavor: 5}]);
  assert.deepEqual(baby.sent("suckle-sprite-dose"), []);
  bottle.dataset.hand = "500,730";
  baby.update();
  assert.deepEqual(baby.sent("torso").at(-1), [500, 730]);
  assert.deepEqual(baby.sent("suckle-end"), []);
  bottle.dataset.hand = "500,731";
  baby.update();
  assert.deepEqual(baby.sent("torso").at(-1), [500, 730]);
  assert.equal(baby.sent("suckle-end").length, 1);
  assert.deepEqual(baby.sent("suckle-sprite-end"), []);
  assert.equal(baby.sent("meal").length, 2);
});

// The first baby has started the eleven actions before fullness lets go of the bottle.
function waitingForMilk() {
  const {baby: first, bottle} = floorBottle(100);
  first.words.fill(0);
  const state = unmindful(createBabyState({getElementById: () => null}, () => 0, () => null));
  const next = idleBaby({state, shared: first, crawl: true, live: true, spins: true, walk: true, suckle: true,
                         entry: "24,24", sit: 3, words: Array(400).fill(120), stored: {fullness: "50"}});
  // The partners have already noticed one another. The next glance sees the shared bottle.
  state.attention.noticed.set(first.room, Infinity);
  first.state.attention.noticed.set(next.room, Infinity);
  next.nodes[bottle.id] = bottle;
  next.nodes["bottle-live"] = {};
  next.moveTo(512, 640);
  next.entered();
  bottle.dataset.hand = "512,654";
  for (let i = 0; i < 20; i++) {
    first.update();
    next.update();
  }
  assert.deepEqual(next.resumes(), ["babble", "suckleSprite"]);
  assert.equal(next.sent("bottle-turn").length, 0);
  assert.equal(next.sent("suckle-start").length, 0);
  assert.equal(next.sent("meal").length, 0);
  return {first, next, bottle};
}

test("a floor baby watches the Milk Bottle until a drinking playmate finishes and takes the same offer", () => {
  const {first, next} = waitingForMilk();
  first.updates(2);
  assert.equal(first.sent("suckle-end").length, 1);
  assert.equal(first.sent("meal").length, 6);
  // No fresh event 20 for 70 updates. The continuing watch can start the suckle at once.
  for (let i = 0; i < 12 && !next.sent("meal").length; i++) next.update();
  assert.equal(next.sent("suckle-start").length, 1);
  assert.deepEqual(next.sent("meal"), [{flavor: 5}]);
  assert.deepEqual(next.resumes(), ["babble", "suckleSprite"]);
});

test("releasing a Milk Bottle while a playmate drinks ends a floor baby's watch without a second meal", () => {
  const {first, next, bottle} = waitingForMilk();
  first.handTakes("");
  delete bottle.dataset.hand;
  first.update();
  next.updates(6);
  assert.equal(first.sent("suckle-end").length, 1);
  assert.notEqual(next.resumes().at(-1), "suckleSprite");
  assert.equal(next.sent("suckle-start").length, 0);
  assert.equal(next.sent("meal").length, 0);
});

test("a full baby on the floor still takes milk and can finish after eleven actions", () => {
  const {baby} = floorBottle(100);
  baby.words.fill(0);
  baby.updates(21);
  assert.equal(baby.sent("meal").length, 5);
  assert.equal(baby.sent("suckle-end").length, 0);
  baby.update();
  assert.equal(baby.sent("meal").length, 6);
  assert.equal(baby.sent("suckle-end").length, 1);
});

test("letting the Milk Bottle go before the first action ends gives no meal", () => {
  const {baby, bottle} = floorBottle();
  baby.handTakes("");
  delete bottle.dataset.hand;
  baby.updates(3);
  assert.equal(baby.sent("suckle-end").length, 1);
  assert.deepEqual(baby.sent("meal"), []);
});

test("a baby looks at the toy it walks to, and while that is far at times at the player", () => {
  const walking = x => {
    const baby = idleBaby({crawl: true, live: true, spins: true, walk: true, entry: "24,24", toys: [floorToy(700, 650)],
                           words: [...PLAY_WORDS, ...Array(1500).fill(0)]});
    baby.moveTo(x, 650);
    baby.entered();
    return baby;
  };
  const baby = walking(300), toy = ["follow", [700, 650]];
  // State 27 looks at the toy at a draw of 0. State 33 looks at it as it starts, with a distance of 0, and after its
  // first pop draws again at a distance of 400: 0 passes the chance of 90 and that of 10 for the player.
  assert.deepEqual(baby.looks(), [toy, toy, ["user"]]);
  // Behind each lap's three draws, words 0 and 40, a 0 and a 10, draw the toy, and word 360, a 90, keeps that.
  baby.updates(5);
  baby.words.unshift(0, 0, 0, 0, 40, 0, 0, 0, 360);
  baby.updates(6);
  assert.deepEqual(baby.looks(), [toy, toy]);
  // Closer than 100 pixels it looks at the toy without a draw.
  assert.deepEqual(walking(620).looks(), [toy, toy, toy]);
});

test("a baby beside its toy picks it up: the hands take it at the frame that comes nearest and carry it", () => {
  // The walk ends at once, as above, and step 4 starts the pick-up. Ball 120 lies 30 pixels above the toy, which lies
  // straight below it: action 247, behind the transitions from state 24 to 4. Every later draw is word 0.
  const toy = movableToy(500, 690);
  const state = createBabyState({getElementById: () => null}, () => 0, () => null);
  const baby = idleBaby({crawl: true, live: true, spins: true, walk: true, play: true, entry: "24,24", toys: [toy],
                         words: [...PLAY_WORDS, ...Array(200).fill(0)], state});
  baby.moveTo(500, 650);
  assert.deepEqual(baby.entered(), ["reach-24-3-0"]);
  // The first frame of the action is read for the alignment only. The third frame carries cue 2: of the two frames
  // that follow before cue 3, the first holds ball 119 35 pixels from the toy's draw point and the second within 20
  // pixels of its rectangle, so the baby takes the toy in the update that shows the second.
  assert.deepEqual(baby.updates(4), [["idle-3-4-0"], ["pick-247-1"], ["pick-247-2"], ["pick-247-3"]]);
  assert.deepEqual([baby.sent("toy-baby-hold"), toy.getAttribute("transform")], [[], "translate(500 690)"]);
  assert.deepEqual(baby.sent("toy-used"), []);
  // With the toy in its hands a baby that keeps its emotions gets emotion 0 about it for rand2(2, 4) seconds.
  state.emotions = [];
  assert.deepEqual(baby.update(), ["pick-247-4"]);
  assert.deepEqual(state.emotions, [{emotion: 0, about: toy, priority: 75, strength: 25, updates: 28}]);
  assert.deepEqual(baby.sent("toy-baby-hold"), [{toy: "ball"}]);
  assert.deepEqual(baby.sent("toy-used"), [{toy: "ball"}]);
  // The alignment at the action's start put the action's glue ball where the transition to state 4 left it, 7 pixels
  // right and 26 up. The middle of the toy's rectangle lies on ball 119 in each frame shown.
  assert.equal(baby.at(), "translate(507 624)");
  assert.equal(toy.getAttribute("transform"), "translate(507 662)");
  assert.deepEqual(baby.update(), ["pick-247-5"]);
  assert.equal(toy.getAttribute("transform"), "translate(507 604)");
  assert.deepEqual(baby.sent("toy-baby-drop"), []);
  // The action's end ends the step with status 3 and the plan succeeds. The goal draws its phase for the held toy,
  // whose plans the page does not play: it lets the toy go where it is and ends, and the next goal starts.
  baby.update();
  assert.deepEqual(baby.sent("toy-baby-drop"), [{toy: "ball"}]);
  assert.equal(toy.getAttribute("transform"), "translate(507 604)");
  assert.equal(baby.resumes()[0], "playWithSprite");
  assert.ok(baby.resumes().length > 1, "no goal followed the pick-up");
});

test("a toy that leaves the room before the hands close is not taken, and a lifted baby lets go of its toy", () => {
  // The toy is put away while the baby reaches: the baby takes nothing, the step fails, and no plan of the goal
  // that starts again finds the toy.
  const gone = movableToy(500, 690);
  const toys = [gone];
  const reaching = idleBaby({crawl: true, live: true, spins: true, walk: true, play: true, entry: "24,24", toys,
                             words: [...PLAY_WORDS, ...Array(200).fill(0)]});
  reaching.moveTo(500, 650);
  reaching.entered();
  reaching.updates(2);
  toys.length = 0;
  reaching.updates(6);
  assert.deepEqual([reaching.sent("toy-baby-hold"), gone.getAttribute("transform")], [[], "translate(500 690)"]);
  assert.ok(reaching.resumes().length > 1, "no goal followed the failed pick-up");
  // A baby that holds its toy and is lifted lets go of it.
  const toy = movableToy(500, 690);
  const baby = idleBaby({crawl: true, live: true, spins: true, walk: true, play: true, entry: "24,24", toys: [toy],
                         words: [...PLAY_WORDS, ...Array(200).fill(0)]});
  baby.moveTo(500, 650);
  baby.entered();
  baby.updates(5);
  assert.deepEqual([baby.sent("toy-baby-hold"), baby.sent("toy-baby-drop")], [[{toy: "ball"}], []]);
  // The alignment at the action's start moved the baby (the test above).
  assert.equal(baby.at(), "translate(507 624)");
  baby.pointer("pointerdown", 507, 624);
  assert.deepEqual(baby.sent("toy-baby-drop"), [{toy: "ball"}]);
});

test("a baby that leaves its room lets go of the toy it holds", () => {
  // The house page stops the baby of the room the player leaves (bindEntryPlayback), as ResetCharacter does with
  // DetachSprites(-1, 666) (VA 0x58e430-0x58e43f). The toy stays where the hands held it.
  const toy = movableToy(500, 690);
  const baby = idleBaby({crawl: true, live: true, spins: true, walk: true, play: true, entry: "24,24", toys: [toy],
                         words: [...PLAY_WORDS, ...Array(200).fill(0)]});
  baby.moveTo(500, 650);
  baby.entered();
  baby.updates(5);
  assert.deepEqual([baby.sent("toy-baby-hold"), baby.sent("toy-baby-drop")], [[{toy: "ball"}], []]);
  const held = toy.getAttribute("transform");
  baby.binding.stop();
  assert.deepEqual(baby.sent("toy-baby-drop"), [{toy: "ball"}]);
  assert.equal(toy.getAttribute("transform"), held);
});

test("a held toy drawn from a filmstrip lies with the point (128, 90) of its frames on the ball that holds it", () => {
  // The toy shows a frame 20 pixels square whose middle lies at (110, 80) of the filmstrip's coordinates. Placed at
  // (390, 610), its draw point is (500, 690), as in the pick-up above.
  let transform = "translate(390 610)";
  const image = {dataset: {toyFrame: "RestingA"},
                 getAttribute: name => ({x: "100", y: "70", width: "20", height: "20"})[name] ?? null};
  const toy = {id: "ball", dataset: {toyKind: "ball", toySize: "50"},
               querySelectorAll: selector => selector === "[data-toy-frame]" ? [image] : [],
               getAttribute: name => name === "transform" ? transform : null,
               setAttribute(name, value) { if (name === "transform") transform = value; }};
  const baby = idleBaby({crawl: true, live: true, spins: true, walk: true, play: true, entry: "24,24", toys: [toy],
                         words: [...PLAY_WORDS, ...Array(200).fill(0)]});
  baby.moveTo(500, 650);
  baby.entered();
  assert.deepEqual(baby.updates(5).at(-1), ["pick-247-4"]);
  assert.deepEqual(baby.sent("toy-baby-hold"), [{toy: "ball"}]);
  // Ball 119 lies at (507, 662), then at (507, 604): the toy's place is that point less (128, 90).
  assert.equal(transform, "translate(379 572)");
  assert.deepEqual(baby.update(), ["pick-247-5"]);
  assert.equal(transform, "translate(379 514)");
});

test("a baby carries the Rattle by ball 0 of the visible roll and throws it from there", () => {
  const toy = movableToy(500, 690);
  toy.id = "rattle";
  toy.dataset = {toyKind: "rattle", toySize: "50"};
  const turn = (hold, display) => ({
    dataset: {toyFrame: "Turn", hold},
    getAttribute: name => ({x: "-10", y: "-10", width: "20", height: "20", display})[name] ?? null,
  });
  toy.querySelectorAll = selector => selector === "[data-toy-frame]" ? [turn("7,2", "none"), turn("-7,-2")] : [];
  const baby = holdingBaby(toy);
  // Ball 119 is at (507,604). The Rattle's ball 0 lies seven pixels left and two above its centre.
  assert.equal(toy.getAttribute("transform"), "translate(514 606)");
  assert.deepEqual(baby.updates(3).at(-1), ["hold-36-1"]);
  const [, x, y] = /^translate\((\S+) (\S+)\)$/.exec(heldPlace(baby)).map(Number);
  const release = `translate(${x + 7} ${y + 2})`;
  assert.equal(toy.getAttribute("transform"), release);
  assert.deepEqual(baby.update(), ["hold-392-1"]);
  assert.deepEqual(baby.sent("toy-baby-drop"), [{toy: toy.id}]);
  assert.deepEqual(baby.sent("toy-swat"), [{toy: toy.id, dx: -24, dy: -64}]);
  assert.equal(toy.getAttribute("transform"), release);
});

test("a carried Rattle gets the hand's frame angles plus the baby's turn at the attachment point", () => {
  const toy = movableToy(500, 690), poses = [];
  Object.assign(toy.dataset, {toyKind: "rattle", toySize: "50", rattleModel: "{}"});
  toy.dispatchEvent = ({type, detail}) => {
    if (type === "babyz-rattle-align") poses.push(detail);
  };
  const baby = holdingBaby(toy);
  baby.nodes["hold-36-1"].dataset.handAngles = "105,-87,30";
  assert.deepEqual(baby.updates(3).at(-1), ["hold-36-1"]);
  const [, x, y] = /^translate\((\S+) (\S+)\)$/.exec(heldPlace(baby)).map(Number);
  const yaw = Number(baby.turn()) + 105;
  assert.deepEqual(poses.at(-1), {point: [x, y], yaw: yaw > 128 ? yaw - 256 : yaw, roll: 30, rotationYZ: -87});
});

test("the baby sends ball 119 to the doll for grip alignment through a change of pose", () => {
  const {toy, poses} = movableDoll(496, 688);
  delete toy.dataset.drawRect;
  toy.dataset.toyHold = "7,-2";
  const bounds = {x: "-6", y: "-8", width: "20", height: "20"};
  const pose = {dataset: {toyFrame: "Doll", hold: "7,-2"}, getAttribute: name => bounds[name] ?? null};
  toy.querySelectorAll = selector => selector === "[data-toy-frame]" ? [pose] : [];
  const baby = holdingBaby(toy);
  // The doll controller applies the projected grip. The baby sends the unshifted hand point.
  assert.deepEqual(poses.at(-1).point, [507, 604]);
  Object.assign(bounds, {x: "-10", y: "-10"});
  assert.deepEqual(baby.updates(4).at(-1), ["hold-58-1"]);
  assert.equal(`translate(${poses.at(-1).point.join(" ")})`, heldPlace(baby));
  assert.deepEqual(baby.update(), ["hold-602-1"]);
  assert.deepEqual(baby.sent("toy-baby-drop"), [{toy: toy.id}]);
});

test("the baby carries a Kitchen Magnet by the same filmstrip point as the hand", () => {
  // B1 rests at (299,342)–(326,357). Its draw point is (500,690), as in the pick-up above.
  const letter = movableToy(188, 341, 20);
  letter.id = "kitchen-magnet-b1";
  letter.dataset = {toyKind: "kitchen-magnet", toySize: "20", toyHold: "300,300"};
  const image = {dataset: {toyFrame: "RestingA"},
                 getAttribute: name => ({x: "299", y: "342", width: "27", height: "15"})[name] ?? null};
  letter.querySelectorAll = selector => selector === "[data-toy-frame]" ? [image] : [];
  const baby = holdingBaby(letter);
  assert.deepEqual(baby.sent("toy-baby-hold"), [{toy: letter.id}]);
  // Ball 119 at (507,604) less GetHoldMagic (300,300).
  assert.equal(letter.getAttribute("transform"), "translate(207 304)");
});

// The baby beside its toy, up to the last frame of the pick-up with the toy in its hands (the pick-up above). Every
// later draw is word 200, a 50: the goal draws phase 2 for the held toy, and plan 27 draws no point to go to.
function holdingBaby(toy, stored = null, carry = false, state, music = false) {
  const baby = idleBaby({crawl: true, live: true, spins: true, walk: true, play: true, hold: true, carry, entry: "24,24",
                         stored, state, music, poop: Boolean(state?.diaper), toys: [toy],
                         words: [...PLAY_WORDS, ...Array(200).fill(0)]});
  baby.moveTo(500, 650);
  baby.entered();
  assert.deepEqual(baby.updates(6).at(-1), ["pick-247-5"]);
  baby.words.length = 0;
  baby.words.push(...Array(400).fill(200));
  return baby;
}
// Where a toy held by the middle of its rectangle lies: on ball 119, 20 pixels above the baby's model origin.
const heldPlace = baby => {
  const [, x, y] = /^translate\((\S+) (\S+)\)$/.exec(baby.at()).map(Number);
  return `translate(${x} ${y - 20})`;
};

// The baby notices the snack on the floor at the regular 42-update glance and picks it up before eating.
function readyToBite(kind) {
  const state = unmindful(createBabyState({getElementById: () => null}, () => 0, () => null));
  const snack = movableToy(500, 690, 8);
  snack.id = "kitchen-" + kind + "-1";
  Object.assign(snack.dataset, {toyKind: kind, edible: "100", flavor: "-1"});
  const toys = [snack];
  const baby = idleBaby({state, toys, stored: {fullness: "9", energy: "50"}, entry: "24,24", sit: 3,
                         crawl: true, live: true, spins: true, walk: true, play: true, hold: true, suckle: true,
                         words: Array(800).fill(120)});
  baby.nodes[snack.id] = snack;
  baby.moveTo(500, 650);
  baby.entered();
  for (let i = 0; i < 100 && baby.href() !== "#eat-held-5"; i++) baby.update();
  assert.ok(baby.resumes().includes("eat"));
  assert.deepEqual(baby.sent("toy-baby-hold"), [{toy: snack.id}]);
  assert.equal(baby.heldBall(), "119");
  assert.equal(baby.href(), "#eat-held-5");
  assert.deepEqual(baby.sent("treat-eaten"), []);
  assert.deepEqual(baby.sent("meal"), []);
  return {baby, snack, remove() {
    toys.length = 0;
    delete baby.nodes[snack.id];
  }};
}

test("a hungry baby picks up a floor snack and bites it on cue 3 of action 376", () => {
  for (const kind of ["cracker", "cookie"]) {
    const {baby, snack, remove} = readyToBite(kind);
    baby.update();
    assert.equal(baby.href(), "#eat-held-6");
    assert.deepEqual(baby.sent("treat-eaten"), [{toy: snack.id}]);
    assert.deepEqual(baby.sent("meal"), []);
    remove();
    baby.updates(20);
    assert.deepEqual(baby.sent("meal"), [{flavor: -1}]);
    assert.equal(baby.sent("treat-eaten").length, 1);
    assert.deepEqual(baby.sent("toy-baby-drop"), []);
    assert.equal(baby.heldBall(), undefined);
  }
});

test("losing the floor snack before cue 3 cancels the baby's bite", () => {
  const {baby, remove} = readyToBite("cookie");
  remove();
  baby.updates(20);
  assert.equal(baby.heldBall(), undefined);
  assert.deepEqual(baby.sent("treat-eaten"), []);
  assert.deepEqual(baby.sent("meal"), []);
});

test("lifting the baby after biting a floor snack lets the baby finish one meal", () => {
  const {baby, snack, remove} = readyToBite("cracker");
  baby.update();
  assert.deepEqual(baby.sent("treat-eaten"), [{toy: snack.id}]);
  remove();
  const [, x, y] = /^translate\((\S+) (\S+)\)$/.exec(baby.at()).map(Number);
  baby.pointer("pointerdown", x, y);
  assert.equal(baby.href(), "#held-reference-0");
  for (let i = 0; i < 20 && !baby.sent("meal").length; i++) baby.update();
  assert.deepEqual(baby.sent("meal"), [{flavor: -1}]);
  baby.pointer("pointerup", x, y);
  baby.updates(12);
  assert.deepEqual(baby.sent("meal"), [{flavor: -1}]);
  assert.equal(baby.sent("treat-eaten").length, 1);
});

// A ball offered just below the baby's head. The reach loops until the sixth update that starts in state 30.
function offeredBall(stage, kind = "ball", blocks = false) {
  const toy = movableToy(500, 670), toys = [toy];
  toy.dataset.toyKind = kind;
  const baby = idleBaby({crawl: true, live: true, spins: true, walk: true, play: true, hold: true, entry: "24,24",
                         toys, blocks, stored: {development: (blocks ? "1" : "0") + ",0,0," + stage},
                         words: Array(blocks ? 1000 : 200).fill(0)});
  for (const node of Object.values(baby.nodes)) {
    if (node.dataset?.hitBalls) Object.assign(node.dataset, {headBall: "0,-10", handBall: "0,20"});
  }
  baby.nodes[toy.id] = toy;
  baby.moveTo(500, 650);
  baby.entered();
  baby.handTakes(toy.id);
  baby.words.fill(300);
  for (let i = 0; i < 30 && baby.href() !== "#reach-3-30-0"; i++) baby.update();
  assert.equal(baby.href(), "#reach-3-30-0");
  assert.deepEqual(baby.updates(6).at(-1), ["reach-2"]);
  baby.words.fill(200);
  return {baby, toy, toys};
}

function floorOffer(pose, draw, fumble = false, entry = "24,24") {
  const state = createBabyState({getElementById: () => null}, () => 0, () => null);
  state.development[3] = fumble ? 0 : 7;
  const toy = movableToy(500, 670);
  toy.dataset.toyKind = "star-ball";
  const baby = idleBaby({state, crawl: true, live: true, spins: true, walk: true, play: true, hold: true,
                         blocks: true, offerPose: pose, entry, toys: [toy], words: Array(500).fill(804)});
  for (const node of Object.values(baby.nodes)) {
    if (node.dataset?.hitBalls) Object.assign(node.dataset, {headBall: "0,-10", handBall: "0,20"});
  }
  baby.nodes[toy.id] = toy;
  baby.moveTo(500, 650);
  baby.entered();
  baby.handTakes(toy.id);
  baby.updates(6);
  assert.equal(baby.resumes().at(-1), "idle");
  // The wanted ball passes the offer test even on the words below 75 percent.
  state.want = {concept: 88, strength: 25, start: state.ticks};
  baby.words.fill(4 * draw);
  return {baby, toy};
}

test("a second offer uses the direct transition out of a crawling or low grab", () => {
  for (const [entry, pose, draw, expected] of [
    ["7,7", 262, 80, ["reach-7-35-0", "grab-35-30-0", "reach-0"]],
    ["9,9", 36, 80, ["reach-9-35-0", "grab-35-30-0", "reach-0"]],
    ["9,9", 36, 10, ["reach-9-22-0", "block-268-1"]],
  ]) {
    const {baby} = floorOffer(pose, draw, false, entry);
    const shown = [];
    for (let i = 0; i < 35 && !shown.includes(expected.at(-1)); i++) shown.push(...baby.update());
    assert.deepEqual(shown.slice(-expected.length), expected, `pose ${pose}, draw ${draw}: ${shown}`);
  }
});

test("a floor offer keeps the chosen reach through repeated actions and takes the same toy on a grab", () => {
  for (const [pose, draw, start, reach, grab, fumble] of [
    [2, 24, "music-2-22-", "block-268-", "block-281-"],
    [2, 25, "reach-3-30-", "reach-", "grab-"],
    [1, 75, "music-2-22-", "block-268-", "block-281-"],
    [3, 75, "reach-4-28-", "reach-366-", "reach-368-"],
    [3, 24, "music-2-22-", "block-268-", "block-281-"],
    [2, 24, "music-2-22-", "block-268-", "block-281-", "music-22-2-0"],
    [3, 25, "reach-4-28-", "reach-366-", "reach-368-", "reach-28-4-0"],
  ]) {
    const {baby, toy} = floorOffer(pose, draw, fumble);
    const shown = [];
    for (let i = 0; i < 35 && !baby.heldBall() && !baby.sent("toy-fumble").length; i++) shown.push(...baby.update());
    assert.ok(shown.includes(start + "0"), `pose ${pose}, draw ${draw}: ${shown}`);
    assert.ok(shown.filter(id => id === reach + "1").length >= 2);
    if (fumble) {
      assert.deepEqual(baby.sent("toy-fumble"), [{toy: toy.id}]);
      assert.equal(baby.heldBall(), undefined);
      // The next goal starts the return transition on the fumble update itself.
      assert.equal(shown.at(-1), fumble);
      continue;
    }
    assert.ok(shown.some(id => id.startsWith(grab)));
    assert.deepEqual(baby.sent("toy-baby-hold"), [{toy: toy.id, offered: true}]);
    assert.equal(baby.heldBall(), "119");
  }
});

test("a saved baby takes the offered toy on ball 119 and goes from action 374 to held play", () => {
  const {baby, toy} = offeredBall(7);
  // A stage of 7 skips the fumble draw. The emotion uses three draws, even without a face.
  const left = baby.words.length;
  assert.deepEqual(baby.update(), ["grab-1"]);
  assert.equal(left - baby.words.length, 3);
  assert.deepEqual(baby.sent("toy-baby-hold"), [{toy: toy.id, offered: true}]);
  assert.deepEqual(baby.sent("toy-fumble"), []);
  assert.equal(baby.heldBall(), "119");
  assert.equal(toy.getAttribute("transform"), heldPlace(baby));
  assert.deepEqual(baby.updates(3), [["grab-2"], ["grab-35-9-0"], ["hold-36-1"]]);
  assert.equal(baby.heldBall(), "119");
  assert.equal(toy.getAttribute("transform"), heldPlace(baby));
  assert.deepEqual(baby.sent("toy-baby-drop"), []);
});

function beforeToyOffer(state, kind = "star-ball") {
  const toy = movableToy(500, 670);
  toy.dataset.toyKind = kind;
  const baby = idleBaby({state, voice: true, cry: true, crawl: true, live: true, spins: true, walk: true,
                         play: true, hold: true, blocks: kind === "block", entry: "24,24", toys: [toy],
                         words: Array(1200).fill(0)});
  for (const node of Object.values(baby.nodes)) {
    if (node.dataset?.hitBalls) Object.assign(node.dataset, {headBall: "0,-10", handBall: "0,20"});
  }
  baby.nodes[toy.id] = toy;
  baby.moveTo(500, 650);
  baby.entered();
  baby.handTakes(toy.id);
  baby.updates(20);
  return {baby, toy};
}

test("a reaching baby can name a familiar ball or make a curious sound without learning the word", () => {
  for (const [strength, draw, token, drama] of [[75, 75, 150, -1], [74, 75, 109, 1], [74, 76, 22, 1],
                                               [75, 74, 126, -1], [75, 49, 111, 1]]) {
    const state = unmindful(poopState(null, {development: "0,7,0,7"}, bookWords));
    state.voice.words.concepts.get(88).alternatives[0].strength = strength;
    state.voice.wait = 100;
    const {baby} = beforeToyOffer(state);
    baby.voices();
    // A wanted ball gets through even below 75. At 49 the opening sound has the voice slot already.
    state.want = {concept: 88, strength: 50, start: state.ticks};
    baby.words.fill(draw * 4);
    baby.update();
    assert.deepEqual([state.voice.token, state.voice.drama], [token, drama], [strength, draw, baby.href()].join());
    assert.deepEqual(baby.voices(), []);
    baby.updates(3);
    assert.ok(baby.voices().some(sound => sound.startsWith(String(token))));
    assert.deepEqual(baby.sent("word-strength"), []);
  }
});

test("a repeated reach can name the ball again and either outcome asks for action 109", () => {
  for (const [draw, stage] of [[29, 7], [30, 0]]) {
    const state = unmindful(poopState(null, {development: "0,7,0," + stage}, bookWords));
    state.voice.words.concepts.get(88).alternatives[0].strength = 75;
    state.voice.wait = 100;
    const {baby} = beforeToyOffer(state);
    baby.words.fill(300);
    for (let tick = 0; tick < 12 && baby.href() !== "#reach-3-30-0"; tick++) baby.update();
    assert.equal(baby.href(), "#reach-3-30-0");
    baby.words.fill(draw * 4);
    baby.updates(6);
    assert.equal(baby.voices().some(sound => sound.startsWith("126")), draw === 29);
    baby.update();
    assert.equal(baby.sent(stage ? "toy-baby-hold" : "toy-fumble").length, 1);
    assert.deepEqual([state.voice.token, state.voice.drama], [109, 1]);
    if (stage) {
      // Cue 2 transfers the ball to the second grip and queues tone 4 for the following pop.
      baby.words.fill(300);
      assert.deepEqual(baby.update(), ["grab-2"]);
      baby.update();
      assert.deepEqual([state.voice.token, state.voice.drama], [150, -1]);
    }
  }
});

test("a baby asking for another block can say its name before the hand offers anything", () => {
  const blocks = {concepts: [{concept: 96, entries: [{words: [[0, "block"]], talk: [[0, [1]]]}]}]};
  const state = unmindful(poopState(null, {development: "1,7,0,7"}, blocks));
  state.voice.words.concepts.get(96).alternatives[0].strength = 75;
  state.voice.wait = 100;
  const {baby} = beforeToyOffer(state, "block");
  baby.words.fill(300);
  untilBlockFrame(baby, "grab-1");
  baby.words.fill(200);
  untilBlockFrame(baby, "block-559-2");
  baby.voices();
  untilBlockFrame(baby, "block-268-1");
  assert.equal(baby.scene.dataset.heldToy, undefined);
  assert.equal(state.want.concept, 96);
  baby.updates(3);
  assert.ok(baby.voices().some(sound => sound.startsWith("126")));
});

// Start an ordinary offer with enough frames of action 36 for a ten-update tug.
function tuggingBaby() {
  const state = unmindful(cryingState(null));
  state.development[3] = 7;
  const {baby, toy} = beforeToyOffer(state);
  for (let n = 2; n < 16; n++) baby.nodes["hold-36-" + n] = baby.nodes["hold-36-1"];
  baby.words.fill(300);
  for (let tick = 0; tick < 40 && !baby.heldBall(); tick++) baby.update();
  assert.equal(baby.heldBall(), "119");
  state.voice.wait = 100;
  baby.words.fill(200);
  Object.assign(toy.dataset, {held: "true", babyHolder: "main"});
  let steps = 0, cancelled = false;
  toy.dispatchEvent = ({type, detail}) => {
    if (type !== "babyz-toy-tug") return;
    assert.equal(detail.actor, "main");
    if (detail.cancel) cancelled = true;
    else if (++steps === 10) {
      delete toy.dataset.held;
      delete toy.dataset.babyHolder;
      baby.handTakes(toy.id);
      baby.handlers["babyz-toy-taken"]({detail: {toy, actor: "main"}});
      detail.taken = true;
    }
  };
  return {baby, toy, steps: () => steps, cancelled: () => cancelled};
}

test("taking a toy by tugging makes its baby cry for it below 75 percent and feel upset otherwise", () => {
  for (const draw of [74, 75]) {
    const {baby, toy, steps} = tuggingBaby();
    baby.updates(9);
    assert.equal(steps(), 9);
    assert.equal(baby.heldBall(), "119");
    assert.equal(baby.state.voice.cry, null);
    baby.state.emotions = [];
    baby.words.fill(draw * 4);
    baby.voices();
    baby.update();
    assert.equal(steps(), 10);
    assert.equal(baby.heldBall(), undefined);
    assert.equal(baby.scene.dataset.heldToy, toy.id);
    assert.deepEqual(baby.sent("toy-baby-drop"), []);
    // The tug asks after this update's voice step. A new cry takes precedence over playing the request.
    assert.equal(baby.state.voice.token, 109);
    assert.equal(baby.state.voice.drama, 1);
    if (draw === 74) assert.equal(baby.state.voice.cry?.concept, 88);
    else {
      assert.equal(baby.state.voice.cry, null);
      assert.ok(baby.state.emotions.some(item => item.emotion === 2 && item.strength === 25 &&
        item.priority === 75 && item.about === toy));
      baby.update();
      assert.ok(baby.voices().includes("109b")); // 75 modulo 2 picks the second script.
    }
  }
});

test("leaving the room during a tug releases the hand and drops the toy only once", () => {
  const {baby, toy, steps, cancelled} = tuggingBaby();
  baby.updates(3);
  assert.equal(steps(), 3);
  baby.binding.stop();
  assert.equal(cancelled(), true);
  assert.equal(baby.state.voice.cry, null);
  assert.equal(baby.heldBall(), undefined);
  assert.deepEqual(baby.sent("toy-baby-drop"), [{toy: toy.id}]);
});

test("the personality favorite still comforts the baby when the hand offers it and the baby takes it", () => {
  const state = unmindful(cryingState(null));
  state.development[3] = 7;
  state.spriteAssociations.set(10003, 0);
  const toy = personalityToy("offered", "star-ball", 10003, 2);
  toy.setAttribute("transform", "translate(500 670)");
  const baby = idleBaby({state, voice: true, cry: true, crawl: true, live: true, spins: true, walk: true, play: true,
                         hold: true, entry: "24,24", toys: [toy], words: Array(400).fill(0)});
  for (const node of Object.values(baby.nodes)) {
    if (node.dataset?.hitBalls) Object.assign(node.dataset, {headBall: "0,-10", handBall: "0,20"});
  }
  baby.nodes[toy.id] = toy;
  baby.moveTo(500, 650);
  baby.entered();
  baby.handTakes(toy.id);
  baby.updates(20);
  state.voice.cry = cryingState({}).voice.cry;
  baby.words.fill(300);
  baby.update();
  assert.equal(state.voice.cry.sub, 3);
  for (let tick = 0; tick < 20 && !baby.sent("toy-baby-hold").length; tick++) baby.update();
  assert.equal(baby.sent("toy-baby-hold").length, 1);
  assert.equal(state.voice.cry.sub, 4);
});

test("a crying baby reaches for a doll and settles only after a successful grab", () => {
  for (const stage of [0, 7]) {
    const state = unmindful(cryingState(null));
    state.development[3] = stage;
    const {toy} = movableDoll(500, 670, "Pink Rag Doll", "pink-rag-doll");
    const baby = idleBaby({state, voice: true, cry: true, crawl: true, live: true, spins: true, walk: true,
                           play: true, hold: true, entry: "24,24", toys: [toy], words: Array(400).fill(0)});
    for (const node of Object.values(baby.nodes)) {
      if (node.dataset?.hitBalls) Object.assign(node.dataset, {headBall: "0,-10", handBall: "0,20"});
    }
    baby.nodes[toy.id] = toy;
    baby.moveTo(500, 650);
    baby.entered();
    baby.handTakes(toy.id);
    // Let the entry goal finish. Its priority of 99 would block the offer, as would the cry's own goal.
    baby.updates(20);
    state.voice.cry = cryingState({}).voice.cry;
    baby.words.fill(300);
    // A draw of 75 passes the doll's Comforting 100 and the offer. The hand is still holding it.
    baby.update();
    assert.equal(state.voice.cry.sub, 3);
    const event = stage === 7 ? "toy-baby-hold" : "toy-fumble";
    for (let tick = 0; tick < 20 && !baby.sent(event).length; tick++) baby.update();
    assert.equal(baby.sent(event).length, 1, [stage, baby.href(), ...baby.resumes()].join(", "));
    assert.equal(state.voice.cry.sub, stage === 7 ? 4 : 3);
  }
});

test("stages 1 to 3 fumble below 50 percent and stages 4 to 6 below 20 percent", () => {
  for (const [stage, threshold] of [[1, 50], [3, 50], [4, 20], [6, 20]]) {
    for (const draw of [threshold - 1, threshold]) {
      const {baby} = offeredBall(stage);
      baby.words.unshift(draw * 4);
      baby.update();
      assert.equal(baby.sent("toy-fumble").length, Number(draw < threshold));
      assert.equal(baby.sent("toy-baby-hold").length, Number(draw === threshold));
    }
  }
});

test("a fresh baby fumbles an ordinary toy and a page without block scripts keeps the fumble", () => {
  for (const [stage, kind] of [[0, "ball"], [7, "block"]]) {
    const {baby, toy} = offeredBall(stage, kind);
    baby.update();
    assert.deepEqual(baby.sent("toy-fumble"), [{toy: toy.id}]);
    assert.deepEqual(baby.sent("toy-baby-hold"), []);
  }
});

function untilBlockFrame(baby, frame) {
  const shown = [];
  while (shown.length < 60 && baby.href() !== "#" + frame) shown.push(baby.update());
  assert.equal(baby.href(), "#" + frame, JSON.stringify(shown));
  return shown.flat();
}

test("a baby's three play traits change both block and ordinary toy selection in the room", () => {
  function draw(traits, word, glance = false, association = 0) {
    const state = unmindful(createBabyState({getElementById: () => null}, () => 0, () => null));
    state.goalTraits = traits.map(value => ({value, range: 0}));
    state.spriteAssociations = new Map([[10006, association]]);
    const block = movableToy(500, 690, 35);
    block.dataset.toyKind = "block";
    block.dataset.toyClass = "10006";
    const words = glance ? Array(500).fill(word) : [0, 0, 0, word, ...Array(100).fill(200)];
    const baby = idleBaby({state, toys: [block], entry: "24,24", sit: 3, crawl: true, live: true, spins: true,
                           walk: true, play: true, hold: true, blocks: true, glance, words});
    baby.nodes[block.id] = block;
    baby.moveTo(500, 650);
    baby.entered();
    if (glance) {
      state.attention.dropped = true;
      baby.update();
    }
    return baby.resumes().at(-1);
  }
  // After the first 450, the block and ordinary play get 52 each or 150 each.
  assert.equal(draw([], 503 * 4), "playWithSprite");
  assert.equal(draw([100, 100, 0], 503 * 4), "playBlocks");
  assert.equal(draw([100, 100, 0], 750 * 4), "playWithSprite");
  // The same glance draw of 30 passes a neutral block's 26 but lies within 75.
  assert.equal(draw([], 30 * 4, true), "playWithSprite");
  assert.equal(draw([100, 100, 0], 30 * 4, true), "playBlocks");
  // A class association alone raises both weights to 68 and their cursor weights to 34.
  assert.equal(draw([], 503 * 4, false, 50), "playBlocks");
  assert.equal(draw([], 30 * 4, true, 50), "playBlocks");
});

test("a finicky baby can decline a block for building, for play or for both", () => {
  function choose(build, play, favorite = false) {
    const state = unmindful(createBabyState({getElementById: () => null}, () => 0, () => null));
    state.goalTraits = {5: {value: 51, rate: 0, drift: 0, deadline: 0}};
    const block = movableToy(500, 690, 35);
    block.dataset.toyKind = "block";
    // FindBlockToy comes first. FindPlayToy picks the sole favorite on 25 or searches normally.
    // The final draw of 451 chooses the first willing play goal or wraps to Babble if both refused.
    const words = [build, 0, ...(favorite ? [25] : [0, 0]), play, 451].map(n => n * 4);
    const baby = idleBaby({state, toys: [block], entry: "24,24", sit: 3, crawl: true, live: true, spins: true,
                           walk: true, play: true, hold: true, blocks: true, stored: favorite ? {favoriteToys: "96"} : {},
                           words: [...words, ...Array(100).fill(200)]});
    baby.nodes[block.id] = block;
    baby.moveTo(500, 650);
    baby.entered();
    return baby.resumes().at(-1);
  }
  assert.equal(choose(50, 49), "playBlocks");
  assert.equal(choose(49, 50), "playWithSprite");
  assert.equal(choose(49, 49), "babble");
  assert.equal(choose(49, 50, true), "playWithSprite");
  assert.equal(choose(49, 49, true), "babble");
});

test("the block search picks the first nearest loose block and carries it into building", () => {
  const blocks = [[500, 654], [500, 656], [500, 658], [500, 710], [500, 690], [501, 690]].map(([x, y], i) => {
    const toy = movableToy(x, y, 35);
    toy.id = "block-" + i;
    toy.dataset.toyKind = "block";
    return toy;
  });
  blocks[0].dataset.blockStructure = "host";
  blocks[1].dataset.blockStructure = "member";
  const tray = movableToy(500, 652, 35);
  tray.id = "tray-block";
  Object.assign(tray.dataset, {toyKind: "block", chairSlot: "1"});
  // After the ordinary toy filter's three draws, 451 takes goal 21 just before goal 23.
  // The last two distances round to 40, so the earlier one wins.
  const baby = idleBaby({toys: [tray, ...blocks], entry: "24,24", stored: {development: "1,0,0,0"},
                         crawl: true, live: true, spins: true, walk: true, play: true, hold: true, blocks: true,
                         words: [0, 0, 0, 1804, ...Array(300).fill(200)]});
  baby.moveTo(500, 650);
  baby.handTakes(blocks[2].id);
  baby.entered();
  assert.deepEqual(baby.resumes(), ["playBlocks"]);
  const shown = untilBlockFrame(baby, "block-559-2");
  assert.ok(shown.includes("pick-247-4"));
  assert.equal(shown.includes("grab-1"), false);
  assert.deepEqual(baby.sent("toy-baby-hold"), [{toy: blocks[4].id}]);
  assert.deepEqual(baby.sent("toy-baby-drop"), [{toy: blocks[4].id}]);
});

test("the glance after the hand lets the baby go can start a reach for a loose block", () => {
  const state = unmindful(createBabyState({getElementById: () => null}, () => 0, () => null));
  const block = movableToy(500, 690, 35);
  block.dataset.toyKind = "block";
  const baby = idleBaby({state, toys: [block], entry: "24,24", sit: 3, crawl: true, live: true, spins: true,
                         walk: true, play: true, hold: true, blocks: true, glance: true, words: Array(500).fill(80)});
  baby.nodes[block.id] = block;
  baby.moveTo(500, 650);
  baby.entered();
  assert.deepEqual(baby.resumes(), ["babble"]);
  // Word 80 draws 20. Event 21 offers goal 21 then goal 23, each with weight 26 and priority 98.
  state.attention.dropped = true;
  baby.update();
  assert.equal(baby.resumes().at(-1), "playBlocks");
  untilBlockFrame(baby, "pick-247-4");
  assert.deepEqual(baby.sent("toy-baby-hold"), [{toy: block.id}]);
});

test("a baby follows the falling block but can only go to it while it is free in the room", () => {
  const toy = movableToy(500, 690, 35), toys = [toy];
  toy.dataset.toyKind = "block";
  const baby = idleBaby({toys, entry: "24,24", crawl: true, live: true, spins: true, walk: true,
                         play: true, hold: true, blocks: true, words: Array(200).fill(0)});
  baby.moveTo(500, 650);
  baby.entered();
  baby.looks();
  const send = () => {
    const before = baby.words.length;
    baby.binding.pushed({event: 17, toy, sprite: {type: 6, kind: 6, concept: 96, toy}});
    return before - baby.words.length;
  };
  baby.handTakes(toy.id);
  assert.equal(send(), 0);
  baby.handTakes("");
  toys.pop();  // The bucket has taken the block back.
  assert.equal(send(), 0);
  toys.push(toy);
  baby.looks();
  assert.equal(send(), 1);
  toy.setAttribute("transform", "translate(520 700)");
  assert.deepEqual(baby.looks(), [["follow", [520, 700]]]);
  baby.update();
  assert.deepEqual(baby.resumes(), ["babble"]);  // Priority 25 waits behind the babble.
});

test("the player can remove a loose block while the baby reaches to pick it up", () => {
  const block = movableToy(500, 690, 35), toys = [block];
  block.dataset.toyKind = "block";
  const baby = idleBaby({toys, entry: "24,24", crawl: true, live: true, spins: true, walk: true,
                         play: true, hold: true, blocks: true, words: [0, 0, 0, 1804, ...Array(300).fill(200)]});
  baby.moveTo(500, 650);
  baby.entered();
  untilBlockFrame(baby, "pick-247-2");
  toys.length = 0;
  baby.updates(6);
  assert.notEqual(baby.resumes().at(-1), "playBlocks");
  assert.deepEqual(baby.sent("toy-baby-hold"), []);
});

test("a baby turns with an offered block, sets it down and reaches specifically for a second block", () => {
  const {baby, toy, toys} = offeredBall(7, "block", true);
  const frames = untilBlockFrame(baby, "block-559-2");
  assert.equal(baby.resumes().at(-1), "playBlocks");
  assert.ok(frames.includes("grab-1"));
  assert.ok(frames.includes("spin-363-1"));
  assert.ok(Number(baby.turn()) >= -60 && Number(baby.turn()) <= -55);
  assert.deepEqual(baby.sent("toy-baby-drop"), [{toy: toy.id}]);
  const [x, y] = baby.at().slice(10, -1).split(" ").map(Number);
  // 45 minus two for the planted paw plus seven from rand2(5, 8).
  assert.equal(toy.getAttribute("transform"), `translate(${x + 50} ${y})`);
  untilBlockFrame(baby, "block-268-1");
  const next = movableToy(x, y + 20);
  next.id = "second";
  toys.push(next);
  baby.nodes[next.id] = next;
  baby.handTakes(next.id);
  baby.updates(8);
  assert.equal(baby.sent("toy-baby-hold").length, 1);
  next.dataset.toyKind = "block";
  assert.deepEqual(baby.update(), ["block-281-1"]);
  assert.equal(baby.heldBall(), "119");
  untilBlockFrame(baby, "block-560-2");
  assert.deepEqual(baby.sent("toy-baby-drop").at(-1), {toy: next.id, base: toy.id});
  assert.equal(next.getAttribute("transform"), `translate(${x + 50} ${y - 28})`);
  assert.equal(baby.heldBall(), undefined);
});

test("another tower falling interrupts building without drawing a competing goal", () => {
  for (const frame of ["block-559-2", "block-268-1"]) {
    const {baby, toys} = offeredBall(7, "block", true);
    untilBlockFrame(baby, frame);
    const toy = movableToy(740, 680, 35);
    toy.id = "other-block";
    toy.dataset.toyKind = "block";
    toys.push(toy);
    const before = baby.words.length;
    baby.binding.pushed({event: 17, toy, sprite: {type: 6, kind: 6, concept: 96, toy}});
    assert.equal(baby.words.length, before);
    baby.update();
    assert.notEqual(baby.resumes().at(-1), "playBlocks", frame);
  }
});

test("moving, taking or removing the base ends the request for another block", () => {
  for (const change of ["move", "take", "remove"]) {
    const {baby, toy, toys} = offeredBall(7, "block", true);
    untilBlockFrame(baby, "block-268-1");
    if (change === "move") toy.setAttribute("transform", "translate(100 650)");
    else if (change === "take") baby.handTakes(toy.id);
    else toys.splice(0, 1);
    baby.update();
    assert.notEqual(baby.resumes().at(-1), "playBlocks", change);
    assert.equal(baby.heldBall(), undefined);
    assert.equal(baby.sent("toy-baby-hold").length, 1);
  }
});

test("the hand can take the block back before the drop cue without a second release", () => {
  const {baby, toy} = offeredBall(7, "block", true);
  untilBlockFrame(baby, "block-559-1");
  baby.handTakes(toy.id);
  baby.update();
  assert.equal(baby.heldBall(), undefined);
  assert.deepEqual(baby.sent("toy-baby-drop"), []);
});

test("a baby can pick the base back up after waiting beside it", () => {
  const {baby, toy} = offeredBall(7, "block", true);
  untilBlockFrame(baby, "block-559-2");
  // A draw of 50 after the drop plays 619. The next draw of 19 leads to a pickup. The hand
  // lies within 20 pixels of the rectangle but more than 30 from its center.
  untilBlockFrame(baby, "idle-2-0");
  baby.words.fill(76);
  untilBlockFrame(baby, "block-552-2");
  assert.deepEqual(baby.sent("toy-baby-hold").at(-1), {toy: toy.id});
  assert.equal(baby.heldBall(), "119");
});

test("stage 1 stops at a two-block tower while stage 2 can add a third block", () => {
  for (const stage of [1, 2]) {
    const {baby, toys} = offeredBall(stage, "block", true);
    untilBlockFrame(baby, "block-268-1");
    const [x, y] = baby.at().slice(10, -1).split(" ").map(Number);
    const top = movableToy(x + 50, y - 23), next = movableToy(x, y + 20);
    top.id = "top";
    top.dataset.blockStructure = "member";
    next.id = "next";
    next.dataset.toyKind = top.dataset.toyKind = "block";
    toys.push(top, next);
    baby.nodes[next.id] = next;
    baby.handTakes(next.id);
    untilBlockFrame(baby, "block-281-2");
    const shown = untilBlockFrame(baby, "block-268-1");
    assert.equal(shown.includes("block-561-2"), stage === 2);
    assert.equal(baby.sent("toy-baby-drop").at(-1).base, stage === 2 ? "ball" : undefined);
  }
});

test("a draw of 90 throws the first offered block and the baby can ask again", () => {
  const {baby} = offeredBall(7, "block", true);
  untilBlockFrame(baby, "hold-36-1");
  baby.words.fill(360);
  untilBlockFrame(baby, "hold-392-1");
  assert.equal(baby.sent("toy-swat").length, 1);
  baby.words.fill(200);
  untilBlockFrame(baby, "block-268-1");
  assert.equal(baby.heldBall(), undefined);
});

test("the return from raising a toy turns and nods the head before its fifth frame", () => {
  const toy = movableToy(500, 690);
  const baby = idleBaby({crawl: true, live: true, spins: true, walk: true, play: true, hold: "raise", entry: "24,24",
                         toys: [toy], words: [...PLAY_WORDS, ...Array(400).fill(200)]});
  baby.moveTo(500, 650);
  baby.entered();
  baby.updates(6);
  assert.deepEqual(baby.updates(3), [["hold-17-7-0"], ["hold-7-59-0"], ["hold-591-1"]]);
  baby.looks();
  for (let i = 1; i < 9; i++) {
    assert.deepEqual(baby.update(), ["hold-59-7-" + i]);
    assert.equal(toy.getAttribute("transform"), heldPlace(baby));
    const aims = baby.looks().filter(([kind]) => kind === "aim");
    assert.deepEqual(aims, i === 4 ? [["aim", 3, 25], ["aim", 4, -7]] : []);
  }
  assert.deepEqual(baby.update(), ["hold-262-1"]);
});

test("a baby that picked its toy up keeps it, plays its metascript with it in its hands and then throws it", () => {
  const toy = movableToy(500, 690);
  const baby = holdingBaby(toy);
  // The pick-up's end starts plan 27, whose metascript 53 plays action 36 in state 9, behind the transitions from the
  // pick-up's end state 17 through state 7. The first frame of the action is read for the alignment only.
  for (const frame of ["hold-17-7-0", "hold-7-9-0", "hold-36-1"]) {
    assert.deepEqual(baby.update(), [frame]);
    assert.equal(toy.getAttribute("transform"), heldPlace(baby), frame);
  }
  assert.deepEqual([baby.sent("toy-baby-drop"), baby.sent("toy-used")], [[], [{toy: "ball"}]]);
  // The metascript's end ends the step. A percent of 50 does not play it again, and one below 75 moves the goal on to
  // phase 3, plan 41. Its percent of 50 throws at the cursor, but the pointer has not moved over the room: the plan
  // has no target and starts the throw at once, action 392 from state 9 and then action 1. The frame with cue 3 lets
  // the toy go where it is and gives it a velocity: rand2(96, 128) draws 113, positive at turn 0, and rand2(60, 100) a
  // length of 69, which give 24 pixels left and 64 up. A last draw goes to the toy's count.
  const place = heldPlace(baby);
  assert.deepEqual(baby.update(), ["hold-392-1"]);
  assert.deepEqual(baby.sent("toy-baby-drop"), [{toy: "ball"}]);
  assert.deepEqual(baby.sent("toy-swat"), [{toy: "ball", dx: -24, dy: -64}]);
  assert.equal(toy.getAttribute("transform"), place);
  // Action 1 follows, and its end ends the step. A percent of 50 does not end the plan, and step 8 watches the toy with
  // action 1, the sitting action of state 2, where action 392 ends.
  assert.deepEqual(baby.updates(2), [["idle-2-0"], ["idle-2-0"]]);
  // The watch's end ends the plan, which has no target, and the goal with it. The next goal starts.
  baby.update();
  assert.equal(baby.resumes()[0], "playWithSprite");
  assert.ok(baby.resumes().length > 1, "no goal followed the throw");
  assert.deepEqual([baby.sent("toy-baby-drop"), baby.sent("toy-used")], [[{toy: "ball"}], [{toy: "ball"}]]);
});

test("the throw layers action 109 on the frame before the toy leaves the hand", () => {
  const baby = holdingBaby(movableToy(500, 690));
  const cue = baby.nodes["hold-392-1"];
  baby.nodes["hold-392-1"] = {dataset: {...cue.dataset, cueMask: "0"}};
  baby.nodes["hold-392-2"] = cue;
  baby.nodes["events-392-0"] = {children: [{dataset: {at: "1", layeredAction: "109", count: "1"}}]};
  baby.nodes["layered-109"] = {dataset: {frames: "2", poses: "4:5,6", voice: ""},
                               children: [{dataset: {layerFrame: "0", sound: "188"}}]};
  baby.updates(3);
  assert.deepEqual(baby.update(), ["hold-392-1"]);
  assert.equal(baby.room.dataset.layers, "4:5");
  assert.deepEqual(baby.voices(), ["188"]);
  assert.deepEqual(baby.sent("toy-baby-drop"), []);
  assert.deepEqual(baby.update(), ["hold-392-2"]);
  assert.equal(baby.room.dataset.layers, "4:6");
  assert.deepEqual(baby.voices(), []);
  assert.deepEqual(baby.sent("toy-baby-drop"), [{toy: "ball"}]);
});

test("a baby that cannot crawl cannot turn with the toy, and goal 37 throws it before the next goal", () => {
  const toy = movableToy(500, 690);
  const baby = holdingBaby(toy);
  baby.updates(3);
  // The pointer lies left of the baby: phase 3 throws at the cursor at a percent of 50, and the page takes the hand's
  // point for the cursor's. A baby at turn 0 turns to the left first, from 10 to 30, which state 33 refuses after its
  // tired draw for a baby that holds a sprite and cannot crawl: the plan fails, rand2(2, 3) draws 2, not above phase 3,
  // and the goal ends. The hands still hold the toy. MaybeAddPauseGoal draws 50 and goal 37
  // throws the toy at nothing before an empty queue draws another activity.
  baby.pointer("pointermove", 400, 650);
  assert.deepEqual(baby.update(), ["hold-392-1"]);
  assert.deepEqual(baby.resumes(), ["playWithSprite", "throwSpriteAtSprite"]);
  assert.deepEqual(baby.sent("toy-swat"), [{toy: "ball", dx: -24, dy: -64}]);
  assert.deepEqual(baby.updates(2), [["idle-2-0"], ["idle-2-0"]]);
  // With no pause in the empty queue Babble starts where the throw ended, in state 2, and repeats action 1.
  assert.deepEqual(baby.updates(2), [["idle-2-0"], ["idle-2-0"]]);
  assert.deepEqual(baby.resumes().slice(-2), ["throwSpriteAtSprite", "babble"]);
  assert.deepEqual(baby.sent("toy-baby-drop"), [{toy: "ball"}]);
});

test("a saved baby that can crawl turns to the hand with its toy before throwing it", () => {
  const toy = movableToy(500, 690);
  const baby = holdingBaby(toy, {development: "1,0,0,0"});
  baby.updates(3);
  baby.pointer("pointermove", 400, 650);
  // Mode 11 takes the baby from state 9 through 2 to the spin in state 4, still holding the toy.
  assert.deepEqual(baby.updates(3), [["hold-9-2-0"], ["idle-2-4-0"], ["spin-364-1"]]);
  assert.deepEqual(baby.sent("toy-baby-drop"), []);
  // Cue 3 starts the flight while the baby faces the hand. The drop comes only on arrival.
  const frames = [];
  while (frames.length < 24 && baby.href() !== "#hold-392-1") frames.push([baby.update(), baby.turn()]);
  assert.equal(baby.href(), "#hold-392-1", JSON.stringify(frames));
  assert.ok(Number(baby.turn()) >= 10 && Number(baby.turn()) <= 30, JSON.stringify(frames));
  assert.deepEqual(baby.sent("toy-baby-drop"), []);
  assert.deepEqual(baby.resumes(), ["playWithSprite"]);
  baby.updates(2);
  assert.deepEqual(baby.sent("toy-baby-drop"), [{toy: "ball"}]);
  assert.equal(toy.getAttribute("transform"), "translate(400 650)");
});

test("a baby uses the same holding turn to throw to either side of the room", () => {
  for (const x of [400, 600]) {
    const toy = movableToy(500, 690);
    const baby = holdingBaby(toy, {development: "1,0,0,0"}, true);
    baby.updates(3);
    baby.pointer("pointermove", x, 650);
    assert.deepEqual(baby.updates(3), [["hold-9-7-0"], ["carry-7-31-1"], ["carry-584-1"]]);
    const frames = [];
    for (let i = 0; i < 32 && baby.href() !== "#hold-392-1"; i++) {
      assert.equal(baby.heldBall(), "119");
      assert.equal(toy.getAttribute("transform"), heldPlace(baby));
      frames.push(...baby.update());
    }
    assert.ok(frames.includes("carry-31-7-1"), frames.join(", "));
    assert.equal(baby.href(), "#hold-392-1", frames.join(", "));
    assert.equal(Math.sign(Number(baby.turn())), x < 500 ? 1 : -1);
  }
});

function throwPartner(baby, x, head, belly, depth) {
  const other = idleBaby({shared: baby});
  other.room.ownerSVGElement.style = {zIndex: String(depth)};
  other.nodes["entry-reference-0"].dataset.hitBalls = JSON.stringify([[63, head, -10, 8], [4, belly, 10, 8]]);
  other.moveTo(x, 650);
  return other;
}

function throwAtPlaymate(reaction = false) {
  const toy = movableToy(500, 690);
  const state = reaction ? poopState(null, {development: "1,7,0,0"}, {
    concepts: [{concept: 37, entries: [{words: [], talk: [[0, [0, 1]]]}]}],
  }) : createBabyState({getElementById: () => null}, () => 0, () => null);
  state.development[0] = 1;
  if (reaction) state.voice.wait = 1000;
  const baby = holdingBaby(toy, null, false, state, reaction);
  // The original action 392 has another thirteen frames after the release cue.
  if (reaction) for (let i = 2; i <= 14; i++) {
    baby.nodes["hold-392-" + i] = {dataset: {...baby.nodes["hold-392-1"].dataset, cueMask: "0"}};
  }
  baby.updates(3);
  const [, x] = /^translate\((\S+)/.exec(baby.at()).map(Number);
  // The right baby's head qualifies. The left baby comes last and only its belly qualifies.
  const left = throwPartner(baby, x - 100, 0, -12, 2);
  const right = throwPartner(baby, x + 100, 12, 0, 1);
  baby.words.unshift(200, 0, 0, 0, 200);
  assert.deepEqual(baby.update(), ["hold-9-2-0"]);
  // This pose's centre lies six pixels to the left of its origin. The target can move
  // during the turn, but the toy keeps the point it read at cue 3 through the flight.
  left.moveTo(386, 640);
  for (let i = 0; i < 24 && baby.href() !== "#hold-392-1"; i++) baby.update();
  assert.equal(baby.href(), "#hold-392-1");
  assert.ok(Number(baby.turn()) >= 10 && Number(baby.turn()) <= 30);
  assert.deepEqual(baby.sent("toy-baby-drop"), []);
  return {baby, left, right, toy, arrive() {
    for (let i = 0; i < 8 && !baby.sent("toy-baby-drop").length; i++) baby.update();
    assert.deepEqual(baby.sent("toy-baby-drop"), [{toy: "ball"}]);
    assert.equal(toy.getAttribute("transform"), "translate(380 640)");
  }};
}

test("the last eligible playmate in room order wins and the throw aims at its draw point at release", () => {
  const {left, baby, arrive} = throwAtPlaymate();
  left.moveTo(310, 630);
  arrive();
  assert.equal(baby.state.throwHit, false);
  assert.deepEqual(baby.sent("toy-swat"), [{toy: "ball", dx: -24, dy: -64}]);
});

test("a thrown toy rebounds on a playmate at its landing point with one angle and sign draw", () => {
  for (const [word, dx, dy] of [[0, -21, -33], [288, 21, -33], [92, 0, -40]]) {
    const {baby, left, right, arrive} = throwAtPlaymate();
    // The intended target moved away. The other baby moved its left edge to x 380.
    left.moveTo(310, 630);
    right.moveTo(393, 640);
    baby.words.fill(word);
    arrive();
    assert.equal(baby.state.throwHit, true);
    assert.deepEqual(baby.sent("toy-swat"), [{toy: "ball", dx, dy}]);
  }
});

test("a hit before the throw ends plays 679 once and at 75 percent asks for accident", () => {
  for (const [word, pose] of [[296, "follow-43-0-0"], [300, "music-60-0"]]) {
    const {baby, arrive} = throwAtPlaymate(true);
    arrive();
    assert.equal(baby.state.throwHit, true);
    baby.words.fill(word);
    baby.looks();
    for (let i = 0; i < 20 && baby.href() !== "#follow-2-10-0"; i++) baby.update();
    assert.equal(baby.href(), "#follow-2-10-0");
    assert.equal(baby.looks().some(([kind]) => kind === "user"), word === 296);
    assert.equal(baby.state.voice.token, word === 296 ? 27 : -1);
    if (word === 296) assert.deepEqual(baby.state.voice.remaining, [126]);
    assert.deepEqual(baby.update(), [pose]);
    baby.updates(6);
    assert.deepEqual(baby.voices().filter(sound => sound === "23"), ["23"]);
    assert.equal(baby.state.throwHit, true);
  }
});

test("a miss leaves the end of the throw without the reaction", () => {
  const {baby, left, arrive} = throwAtPlaymate(true);
  left.moveTo(310, 630);
  arrive();
  assert.equal(baby.state.throwHit, false);
  assert.ok(!baby.updates(18).flat().includes("follow-2-10-0"));
  assert.deepEqual(baby.voices(), []);
});

test("an aimed toy misses a playmate on the right edge and a hidden playmate centred on the hit", () => {
  const {baby, left, right, arrive} = throwAtPlaymate();
  left.moveTo(367, 640);
  right.moveTo(374, 640);
  right.room.setAttribute("display", "none");
  arrive();
  assert.equal(baby.state.throwHit, false);
  assert.deepEqual(baby.sent("toy-swat"), [{toy: "ball", dx: -24, dy: -64}]);
});

test("a playmate at exactly 100 pixels and a hidden playmate leave a throw without a target", () => {
  const baby = holdingBaby(movableToy(500, 690), {development: "1,0,0,0"});
  baby.updates(3);
  const [, x] = /^translate\((\S+)/.exec(baby.at()).map(Number);
  throwPartner(baby, x + 100, 0, 12, 1);
  throwPartner(baby, x - 180, 0, 0, 2).room.setAttribute("display", "none");
  baby.words.unshift(200, 176, 0, 0, 0);
  assert.deepEqual(baby.update(), ["hold-392-1"]);
  assert.deepEqual(baby.sent("toy-baby-drop"), [{toy: "ball"}]);
});

test("a high grasping stage alone does not let a baby turn with a toy", () => {
  const baby = holdingBaby(movableToy(500, 690), {development: "0,0,0,7"});
  baby.updates(3);
  baby.pointer("pointermove", 400, 650);
  assert.deepEqual(baby.update(), ["hold-392-1"]);
  assert.deepEqual(baby.resumes(), ["playWithSprite", "throwSpriteAtSprite"]);
});

test("a baby brings its toy to the hand within its reach and puts it down there, and the hand does not take it", () => {
  const toy = movableToy(500, 690);
  const baby = holdingBaby(toy);
  // The pointer lies 76 pixels straight below the baby's chest. After the pickup reward the goal draws word 300, a 75,
  // not below 75, and word 360, a 90, not below 90: phase 4, plan 2, which goes to the cursor, whose point the page
  // takes from the hand. State 27 looks at it at a draw of 0, and state 33 finds it within the reach of 200 and the
  // angle tolerance of 50 at once. Step 8 starts the drop with byte 0x760c clear, whose state draws from actions 37 and
  // 588: word 0 gives action 37, from state 9, behind the transitions from the pick-up's end state 17 through state 7.
  baby.pointer("pointermove", 507, 700);
  baby.words.length = 0;
  baby.words.push(176, 300, 360, ...Array(200).fill(0));
  assert.deepEqual(baby.updates(3), [["hold-17-7-0"], ["hold-7-9-0"], ["drop-37-1"]]);
  // A use at pickup and another at cue 6 of the drop.
  assert.deepEqual([baby.sent("toy-used"), baby.sent("toy-baby-drop")], [[{toy: "ball"}, {toy: "ball"}], []]);
  const place = heldPlace(baby);
  assert.deepEqual(baby.update(), ["drop-37-2"]);
  assert.deepEqual(baby.sent("toy-baby-drop"), [{toy: "ball"}]);
  assert.equal(toy.getAttribute("transform"), place);
  assert.deepEqual(baby.sent("toy-swat"), []);
  // The drop's end ends the step, and step 36 watches the toy with action 1, the sitting action of state 2. The
  // watch's end ends the plan and the goal.
  assert.deepEqual(baby.update(), ["idle-2-0"]);
  baby.update();
  assert.equal(baby.resumes()[0], "playWithSprite");
  assert.ok(baby.resumes().length > 1, "no goal followed the bring");
});

test("a baby bringing a known toy says its name and looks at the player or tracks the moving hand", () => {
  for (const [strength, tone, gaze] of [[74, 49, 89], [75, 49, 89], [75, 50, 90]]) {
    const toy = movableToy(500, 690);
    toy.dataset.toyKind = "pink-rag-doll";
    const state = unmindful(poopState(null, {development: "1,7,0,0"}, lesson));
    state.voice.words.concepts.get(93).alternatives[0].strength = strength;
    state.voice.wait = 1000;
    const baby = holdingBaby(toy, null, true, state);
    baby.pointer("pointermove", 507, 700);
    baby.looks();
    // Phase 4, the tone and tiredness, the approach look, 79 to offer, tiredness again and the watch.
    baby.words.fill(76 * 4);
    baby.words.unshift(176, 300, 360, tone * 4, 300, 300, 79 * 4, 300, gaze * 4);
    baby.update();
    if (strength === 75) {
      assert.equal(state.voice.token, 27);
      assert.deepEqual(state.voice.remaining, [tone < 50 ? 126 : 150]);
      assert.equal(baby.heldBall(), "119");
      assert.deepEqual(baby.sent("toy-baby-drop"), []);
      baby.pointer("pointermove", 580, 720);
      assert.deepEqual(baby.looks().at(-1), gaze < 90 ? ["user"] : ["follow", [580, 720]]);
    } else assert.equal(state.voice.token, -1);
    for (let i = 0; i < 20 && !baby.sent("toy-baby-drop").length; i++) baby.update();
    assert.deepEqual(baby.sent("toy-baby-drop"), [{toy: toy.id}]);
    assert.equal(baby.heldBall(), undefined);
  }
});

test("a crawler carrying a toy turns toward the hand with the toy still attached", () => {
  const baby = holdingBaby(movableToy(500, 690), {development: "1,0,0,0"}, true);
  baby.pointer("pointermove", 700, 715);
  baby.words.length = 0;
  baby.words.push(176, 300, 360, ...Array(200).fill(0));
  assert.deepEqual(baby.updates(3), [["hold-17-7-0"], ["carry-7-31-1"], ["carry-584-1"]]);
  assert.equal(baby.heldBall(), "119");
});

test("a crawler brings a toy toward a distant hand and stops at its new position", () => {
  const toy = movableToy(500, 690);
  const baby = holdingBaby(toy, {development: "1,0,0,0"}, true);
  baby.pointer("pointermove", 840, 715);
  baby.words.length = 0;
  baby.words.push(176, 300, 360, ...Array(200).fill(0));
  assert.deepEqual(baby.updates(3), [["hold-17-7-0"], ["carry-7-31-1"], ["carry-384-1"]]);
  assert.equal(baby.heldBall(), "119");
  baby.pointer("pointermove", 600, 715);
  assert.deepEqual(baby.updates(5), [["carry-384-2"], ["carry-384-3"], ["carry-31-7-1"],
                                    ["hold-7-9-0"], ["drop-37-1"]]);
  assert.equal(toy.getAttribute("transform"), heldPlace(baby));
  assert.deepEqual(baby.sent("toy-baby-drop"), []);
  assert.deepEqual(baby.update(), ["drop-37-2"]);
  assert.deepEqual(baby.sent("toy-baby-drop"), [{toy: "ball"}]);
});

test("a toy in the baby's hands is drawn between the parts of the baby and its own drawing only takes the hand", () => {
  const toy = movableToy(500, 690), own = new Map();
  toy.ownerSVGElement = {setAttribute: (name, value) => own.set(name, value),
                         removeAttribute: name => own.delete(name)};
  const baby = holdingBaby(toy);
  // The place names ball 119, at which the live drawing parts the frame (web/babyz/live-models.mjs).
  const parts = frame => ["baby", "#ball null", `#${frame}-over-toy ${baby.at()}`];
  assert.deepEqual([baby.heldBall(), baby.falling(), own.get("opacity")], ["119", parts("pick-247-5"), "0"]);
  // The room draws the toy with the baby (web/babyz/draw-order.mjs).
  assert.deepEqual([baby.drawn().offset, baby.drawn().holds], [50, toy]);
  baby.updates(3);
  assert.deepEqual(baby.falling(), parts("hold-36-1"));
  // The frame whose cue lets the toy go draws the baby whole, and the toy draws itself again.
  baby.updates(2);
  assert.deepEqual(baby.sent("toy-baby-drop"), [{toy: "ball"}]);
  assert.deepEqual([baby.heldBall(), baby.falling(), own.has("opacity")], [undefined, ["baby"], false]);
  assert.equal(baby.drawn().holds, null);
  // So does a baby that the hand lifts with its toy.
  const other = movableToy(500, 690), lifted = holdingBaby(other);
  lifted.pointer("pointerdown", 507, 624);
  assert.deepEqual([lifted.heldBall(), lifted.falling()], [undefined, ["baby"]]);
  assert.deepEqual([lifted.drawn().offset, lifted.drawn().holds], [20000, null]);
});

test("cue 3 of a metascript's action throws the held toy up and to a side, and the plan fails without it", () => {
  // A toy of size 75 or more gets metascript 289, which here plays action 58 in state 14 and then action 602.
  const toy = movableToy(500, 690, 80);
  const baby = holdingBaby(toy);
  assert.deepEqual(baby.updates(4), [["hold-17-7-0"], ["hold-7-9-0"], ["hold-9-14-0"], ["hold-58-1"]]);
  assert.deepEqual(baby.sent("toy-baby-drop"), []);
  // The frame with cue 3 lets the toy go and gives it a velocity: rand2(96, 128) draws 113, taken negative at turn 0,
  // and a length of 100 gives 35 pixels right and 93 up.
  const place = heldPlace(baby);
  assert.deepEqual(baby.update(), ["hold-602-1"]);
  assert.deepEqual(baby.sent("toy-baby-drop"), [{toy: "ball"}]);
  assert.deepEqual(baby.sent("toy-swat"), [{toy: "ball", dx: 35, dy: -93}]);
  assert.equal(toy.getAttribute("transform"), place);
  // The next update fails plan 27 for a baby that no longer holds the toy.
  baby.update();
  assert.deepEqual(baby.sent("toy-baby-drop"), [{toy: "ball"}]);
});

test("a goal that takes slot 0 while the baby holds a toy makes the baby put the toy down first", () => {
  const toy = movableToy(500, 690);
  const baby = holdingBaby(toy);
  baby.updates(3);
  // Word 200 does not play the metascript again, and word 300, a 75, ends the goal with the toy in the baby's hands.
  // The next goal is drawn in the same update, the babble (words 0). AddGoal draws a percent, word 0, and adds goal 6
  // before it, whose plan starts the drop: action 69 at a draw of 0.
  baby.words.length = 0;
  baby.words.push(200, 176, 300, ...Array(400).fill(0));
  assert.deepEqual(baby.update(), ["drop-69-1"]);
  assert.deepEqual(baby.resumes().slice(-1), ["dropSprite"]);
  assert.deepEqual(baby.sent("toy-baby-drop"), []);
  assert.deepEqual(baby.update(), ["drop-69-2"]);
  assert.deepEqual(baby.sent("toy-baby-drop"), [{toy: "ball"}]);
  // The drop's end ends goal 6, and the goal that waited behind it starts.
  baby.update();
  assert.deepEqual(baby.resumes().slice(-2), ["dropSprite", "babble"]);
  assert.deepEqual(baby.sent("toy-baby-drop"), [{toy: "ball"}]);
});

test("a due diaper waits for the drop cue and can take the next ordinary search", () => {
  const state = createBabyState({getElementById: () => null}, () => 0, () => null);
  state.diaper = {status: 0, time: 0, countdown: 5000, block: 140};
  const baby = holdingBaby(movableToy(500, 690), null, false, state);
  baby.updates(3);
  baby.words.unshift(200, 176, 300, ...Array(12).fill(0));
  assert.deepEqual(baby.update(), ["drop-69-1"]);
  Object.assign(state.diaper, {countdown: 1, block: 0});
  baby.words.fill(180);
  assert.deepEqual(baby.update(), ["drop-69-2"]);
  assert.equal(state.diaper.countdown, 0);
  assert.deepEqual(baby.sent("toy-baby-drop"), [{toy: "ball"}]);
  baby.update();
  assert.deepEqual(baby.resumes().slice(-2), ["dropSprite", "babble"]);
  baby.binding.pushed({event: 13, at: [0, 0], sprite: {kind: 5}});
  baby.update();
  assert.equal(baby.resumes().at(-1), "poop");
});

test("a baby swats a toy of size 100: the hand that comes down on it pushes it the way the baby faces", () => {
  // The baby lies less than 100 pixels inside the shell's bottom edge, where neither the babble nor LookAroundAtToys
  // answers the search: word 240, a 60 of the 103, passes the idle goal and draws the goal. The filter's draws before
  // it (words 0), no sound (word 200), 30 seconds for the swat's plan and the
  // look of state 27 (words 0). The toy lies 30 pixels below the baby's chest, within the swat's reach of 86 halved at
  // turn 0 and more than 100 pixels below the horizon: the walk ends at once and step 4 starts the swat, action 422
  // behind the transitions from state 24 to 40.
  const toy = movableToy(500, 720, 100);
  const baby = idleBaby({crawl: true, live: true, spins: true, walk: true, play: true, entry: "24,24", toys: [toy],
                         words: [0, 0, 0, 240, 200, 0, 0, ...Array(200).fill(0)]});
  baby.moveTo(500, 690);
  assert.deepEqual(baby.entered(), ["reach-24-3-0"]);
  assert.deepEqual(baby.updates(3), [["idle-3-4-0"], ["swat-4-40-0"], ["swat-422-1"]]);
  assert.deepEqual(baby.sent("toy-swat"), []);
  // The third frame carries cue 6, and its hand lies in the toy's rectangle. At turn 0 and a draw of 0 the toy is
  // pushed straight down the screen by 100 less half its size.
  assert.deepEqual(baby.update(), ["swat-422-2"]);
  assert.deepEqual(baby.sent("toy-swat"), [{toy: "ball", dx: 0, dy: 50, use: true}]);
  assert.deepEqual(baby.update(), ["swat-422-3"]);
  // The action's end pushes action 421 at a draw below 50 and shows its frame in the same update.
  assert.deepEqual(baby.update(), ["swat-421-1"]);
  assert.deepEqual(baby.resumes(), ["playWithSprite"]);
  assert.equal(baby.sent("toy-swat").length, 1);
});

test("a large toy held low in front of the baby can be swatted straight from an offer", () => {
  for (const release of [false, true]) {
    const toys = [], toy = movableToy(500, 720, 100);
    toy.dataset.toyKind = "train";
    const baby = idleBaby({crawl: true, live: true, spins: true, walk: true, play: true, entry: "24,24",
                           toys, words: Array(400).fill(0)});
    for (const node of Object.values(baby.nodes)) if (node.dataset?.hitBalls) node.dataset.headBall = "0,-10";
    baby.moveTo(500, 690);
    baby.entered();
    baby.nodes[toy.id] = toy;
    baby.handTakes(toy.id);
    toys.push(toy);
    // The hand keeps it out of the ordinary search. Update 7 starts the offer, and word 300
    // passes the offer's test at 75 on update 21. A large toy skips the reach and pickup.
    baby.words.fill(300);
    baby.updates(20);
    assert.ok(!baby.resumes().includes("playWithSprite"));
    for (let i = 0; i < 15 && baby.href() !== "#swat-422-1"; i++) baby.update();
    assert.equal(baby.href(), "#swat-422-1");
    assert.equal(baby.resumes().at(-1), "playWithSprite");
    assert.deepEqual(baby.sent("toy-swat"), []);
    // Follow the baby's movement up to the cue. Its hand comes down 30 pixels below its origin.
    const [, x, y] = /^translate\((\S+) (\S+)\)$/.exec(baby.at()).map(Number);
    toy.setAttribute("transform", `translate(${x} ${y + 30})`);
    if (release) delete baby.scene.dataset.heldToy;
    baby.words.fill(0);
    assert.deepEqual(baby.update(), ["swat-422-2"]);
    assert.deepEqual(baby.sent("toy-swat"), [{toy: toy.id, dx: 0, dy: 50, use: true, ...(!release && {offered: true})}],
                     [baby.at(), toy.getAttribute("transform"), baby.turn(), baby.resumes()].join(" "));
    assert.deepEqual(baby.sent("toy-baby-hold"), []);
  }
});

test("a wanted bowl in the hand still needs the second offer draw to reach 75 before a swat", () => {
  for (const foodDraw of [74, 75]) {
    const state = createBabyState({getElementById: () => null}, () => 0, () => null);
    const toy = feedingObject("bowl", {foodKind: "oatmeal-food-bowl", held: "true"}, 500, 720);
    const baby = idleBaby({state, crawl: true, live: true, spins: true, walk: true, play: true, entry: "24,24",
                           words: Array(400).fill(0)});
    for (const node of Object.values(baby.nodes)) if (node.dataset?.hitBalls) node.dataset.headBall = "0,-10";
    baby.moveTo(500, 690);
    baby.entered();
    showFeedingObjects(baby, toy);
    baby.handTakes(toy.id);
    baby.words.fill(300);
    baby.updates(20);
    // At update 21 the requested word passes the first draw (74). Only the food draw changes.
    state.want = {concept: 114, strength: 25, start: state.ticks};
    baby.words.unshift(296, foodDraw * 4);
    baby.update();
    assert.equal(baby.resumes().includes("playWithSprite"), foodDraw === 75,
                 [foodDraw, baby.at(), baby.turn(), baby.href(), baby.resumes()].join(" "));
    if (foodDraw === 74) continue;
    for (let i = 0; i < 14 && baby.href() !== "#swat-422-1"; i++) baby.update();
    assert.equal(baby.href(), "#swat-422-1");
    const [, x, y] = /^translate\((\S+) (\S+)\)$/.exec(baby.at()).map(Number);
    toy.setAttribute("transform", `translate(${x} ${y + 30})`);
    baby.words.fill(0);
    baby.update();
    assert.deepEqual(baby.sent("toy-swat"), [{toy: toy.id, dx: 0, dy: 50, use: true, offered: true}]);
    assert.deepEqual(baby.sent("toy-baby-hold"), []);
    assert.deepEqual(baby.sent("meal"), []);
  }
});

test("a swat at a newly rooted seed can use it but cannot move it", () => {
  for (const chance of [89, 90]) {
    const toy = movableToy(500, 720, 100);
    toy.dataset.toyKind = "tulip-seed";
    const baby = idleBaby({crawl: true, live: true, spins: true, walk: true, play: true, entry: "24,24", toys: [toy],
                           words: [0, 0, 0, 240, 200, ...Array(200).fill(0)]});
    baby.moveTo(500, 690);
    baby.entered();
    baby.updates(3);
    // The seed began to grow after the goal chose it.
    toy.querySelectorAll = () => [{dataset: {toyFrame: "UsedAA"}, getAttribute: () => null}];
    baby.words.fill(chance * 4);
    assert.deepEqual(baby.update(), ["swat-422-2"]);
    assert.deepEqual(baby.sent("toy-swat"), []);
    assert.deepEqual(baby.sent("toy-used"), chance === 89 ? [{toy: toy.id, room: true}] : []);
  }
});

// State 33 draws for tiredness and action 432 (words 0), then for the costs of the walk, and last for a
// new look (word 360). It draws for fatness only if the fullness draw succeeds.
function walkCosts(stored, costs) {
  const baby = idleBaby({crawl: true, live: true, spins: true, walk: true, entry: "24,24", stored,
                         toys: [floorToy(700, 650)], words: [...PLAY_WORDS, 0, 0, ...costs, 360]});
  baby.moveTo(300, 650);
  assert.deepEqual(baby.entered(), ["reach-24-3-0"]);
  assert.deepEqual(baby.words, []);
  return baby.sent("care-fields");
}

test("each walk toward a toy can lower energy and fullness independently", () => {
  for (const [costs, changes] of [
    [[196], {}], [[200, 40, 40], {}], [[200, 36, 40], {energy: 24}],
    [[200, 40, 36, 200], {fullness: 29}], [[200, 36, 36, 200], {energy: 24, fullness: 29}],
  ]) {
    const stored = {energy: "25", fullness: "30"};
    assert.deepEqual(walkCosts(stored, costs), Object.keys(changes).length ? [changes] : []);
    assert.deepEqual(stored, {energy: String(changes.energy ?? 25), fullness: String(changes.fullness ?? 30)});
  }
});

test("walking can lower fatness only above the starting value and on a successful fullness draw", () => {
  // 49 percent passes and 50 percent fails. A missing starting value leaves fatness where it was.
  for (const [start, draw, lowers] of [["24", 196, true], ["24", 200, false], ["25", 196, false],
                                       ["26", 196, false], [undefined, 196, false]]) {
    const stored = {fatness: "25", fullness: "30", initialFatness: start};
    assert.deepEqual(walkCosts(stored, [200, 40, 36, draw]), [lowers ? {fullness: 29, fatness: 24} : {fullness: 29}]);
    assert.equal(stored.fatness, lowers ? "24" : "25");
    assert.equal(stored.initialFatness, start);
  }
  assert.deepEqual(walkCosts({fatness: "25", initialFatness: "24"}, [200, 40, 40]), []);
});

// The target lies to the right, so the distance at turn 0 counts twice.
function standingBaby(stage, {energy = 50, offer = 50, effort = 30, side = 0, initialFall = 0, care = false,
                             shared = null} = {}) {
  // Goal 38 passes the chance and urgency draws. Weight 451 falls just after Babble, Idle and LookAround.
  // Execute draws its interruption flag. State 51 draws a side, then stage 5's possible easier attempt.
  const words = [offer * 4, 0, 451 * 4, 0, side * 4];
  if (stage === 5) words.push(effort * 4);
  if (stage === 4 || effort < 30) words.push(initialFall * 4);
  const baby = idleBaby({words: [...words, ...Array(120).fill(204)], entry: "24,24", standing: true, crawl: true, live: true, shared,
                         poop: care, sleep: care, stored: {development: stage + ",1,4,7", energy: String(energy), fullness: "50"}});
  if (care) baby.state.diaper = {status: 0, countdown: 5000, block: 140, time: 0};
  baby.entered();
  return baby;
}

function touchStandingBaby(baby, type, buttons, extra) {
  // The transition through state 4 clips the paws to the room floor before the press.
  const [x, y] = /^translate\((\S+) (\S+)\)$/.exec(baby.at()).slice(1).map(Number);
  baby.pointer(type, x, y, {buttons, button: buttons === 2 ? 2 : 0, ...extra});
}

function untilPractice(baby, frame) {
  for (let i = 0; i < 18 && baby.href() !== "#" + frame; i++) baby.update();
  assert.equal(baby.href(), "#" + frame);
}

test("standing practice needs movement stage 4, enough energy and a draw of at least 50", () => {
  for (const [stage, options] of [[3, {}], [4, {energy: 24}], [4, {offer: 49}]]) {
    assert.ok(!standingBaby(stage, options).resumes().includes("tryToStandAndWalk"));
  }
  const baby = standingBaby(4, {energy: 25});
  assert.deepEqual(baby.resumes(), ["tryToStandAndWalk"]);
  untilPractice(baby, "stand-469-0-0");
  baby.looks();
  assert.deepEqual(baby.update(), ["stand-469-0-1"]);
  assert.deepEqual(baby.looks(), [["scriptUser"]]);
  untilPractice(baby, "stand-470-0-1");
  assert.deepEqual(baby.sent("development"), []);
  baby.words.unshift(14 * 4);
  baby.update();
  assert.deepEqual(baby.sent("development").map(change => change.stages), [[5, 1, 4, 7]]);
  // The first attempt took less than 15 seconds. Its plan retries without drawing another goal.
  assert.deepEqual(baby.resumes(), ["tryToStandAndWalk"]);
});

test("standing practice counts time in the hand and away for its two-minute wait and the next attempt", () => {
  for (const elapsed of [1679, 1680]) {
    // The chance passes at 50. A draw of 451 selects standing if it is eligible.
    const baby = idleBaby({entry: "24,24", standing: true, crawl: true, live: true,
                           stored: {development: "5,1,4,7", energy: "50", fullness: "50"},
                           words: [200, 0, 451 * 4, 0, 0, 30 * 4, ...Array(50).fill(204)]});
    const {state} = baby;
    state.dramaSeven.push(0);
    state.carriedTicks = state.developmentTicks = 280;
    state.awayTicks = elapsed - 280;
    baby.entered();
    assert.equal(baby.resumes().includes("tryToStandAndWalk"), elapsed === 1680);
    if (elapsed === 1680) {
      untilPractice(baby, "stand-398-0-1");
      assert.deepEqual(state.dramaSeven, [0]);
      baby.update();
      assert.deepEqual(state.dramaSeven, [state.developmentTicks + state.awayTicks, 0]);
    }
  }
});

test("a continuing baby finishes the wait for standing practice across a group change", () => {
  for (const away of [0, 1]) {
    const visit = {dataset: {development: "5,1,4,7", energy: "50", fullness: "50"},
                   minuteOffset: 17, resumeRhythms: {standing: 1679}};
    const state = createBabyState({getElementById: id => id === "babyz-storage" ? visit : null}, () => 0, () => null);
    state.awayTicks = away;
    const baby = idleBaby({state, entry: "24,24", standing: true, crawl: true, live: true, stored: visit.dataset,
                           words: [200, 0, 451 * 4, 0, 0, 30 * 4, ...Array(50).fill(204)]});
    baby.entered();
    assert.equal(baby.resumes().includes("tryToStandAndWalk"), away === 1);
  }
});

test("a stage 5 baby gains the next stage after its own standing attempt, never after an easier one", () => {
  const baby = standingBaby(5, {side: 75});
  untilPractice(baby, "stand-389-0-1");
  baby.words.unshift(29 * 4);
  untilPractice(baby, "stand-395-0-1");
  // At the 15 second threshold this attempt can be the last one in the plan.
  baby.state.ticks += 15 * 14;
  baby.state.developmentTicks += 15 * 14;
  baby.words.unshift(14 * 4, 50 * 4, 0);
  baby.update();
  assert.deepEqual(baby.sent("development").map(change => change.stages), [[6, 1, 4, 7]]);
  touchStandingBaby(baby, "pointerdown", 1);
  assert.equal(baby.href(), "#held-reference-0");
  const easier = standingBaby(5, {effort: 29});
  untilPractice(easier, "stand-470-0-1");
  easier.words.unshift(0);
  easier.update();
  assert.deepEqual(easier.sent("development"), []);
});

test("a hand helps a baby rise from its knees but standing alone gives no movement gain", () => {
  const baby = standingBaby(4, {initialFall: 50});
  untilPractice(baby, "stand-398-0-1");
  touchStandingBaby(baby, "pointerdown", 1);
  // Without help the same draw of 49 makes the baby fall. With help, a 25 tries the full rise.
  baby.words.unshift(49 * 4, 25 * 4);
  untilPractice(baby, "stand-468-0-1");
  assert.deepEqual(baby.sent("development"), []);
  baby.words.unshift(4, 0, 0);
  untilPractice(baby, "stand-510-0-1");
  touchStandingBaby(baby, "pointerup", 0);
  // Help at the start of the update draws the look period even when the player has just let go.
  baby.words.unshift(4, 14 * 4);
  baby.update();
  assert.deepEqual(baby.sent("development").map(change => change.stages), [[5, 1, 4, 7]]);
});

test("the empty hand can support a standing baby until release and a right press can still lift it", () => {
  for (const [draw, release, advanced] of [[9, false, true], [10, false, false], [10, true, true], [15, true, false]]) {
    const baby = standingBaby(4);
    untilPractice(baby, "stand-470-0-0");
    touchStandingBaby(baby, "pointerdown", 1);
    assert.equal(baby.href(), "#stand-470-0-0");
    assert.equal(baby.state.tickleLock, false);
    baby.update();
    assert.equal(baby.state.tickleLock, true);
    if (release) touchStandingBaby(baby, "pointerup", 0);
    baby.words.unshift(4, draw * 4);
    baby.update();
    assert.equal(baby.sent("development").length, Number(advanced));
    assert.equal(baby.state.tickleLock, !release);
  }
  for (const touch of [false, true]) {
    const baby = standingBaby(4);
    untilPractice(baby, "stand-470-0-0");
    touchStandingBaby(baby, "pointerdown", touch ? 1 : 2, touch ? {babyzRightTap: true, pointerType: "touch"} : {});
    assert.equal(baby.href(), "#held-reference-0");
    assert.deepEqual(baby.sent("development"), []);
    assert.equal(baby.state.tickleLock, false);
  }
});

function uprightBaby(stage, effort = 30, care = false) {
  const baby = standingBaby(stage, {care});
  // A stage 6 baby can start on its knees. A draw of 50, then 25, leads to state 47.
  if (stage === 6) {
    untilPractice(baby, "stand-398-0-1");
    baby.words.unshift(50 * 4, 25 * 4);
  }
  untilPractice(baby, "stand-468-0-1");
  if (stage === 8) baby.words.unshift(effort * 4);
  untilPractice(baby, "stand-473-0-1");
  return baby;
}

function captureSupport(baby) {
  const captured = new Set();
  Object.assign(baby.scene, {
    style: {cursor: "grab"},
    setPointerCapture: id => captured.add(id),
    hasPointerCapture: id => captured.has(id),
    releasePointerCapture: id => assert.ok(captured.delete(id)),
  });
  touchStandingBaby(baby, "pointerdown", 1);
  assert.ok(baby.scene.hasPointerCapture(1));
}

test("standing help closes the hand and restores the cursor and capture on release, cancel or room change", () => {
  const frames = [0, 1, 2, 3].map(i => ({src: `hands/${i}.png`, x: i < 2 ? 14 : 12, y: i < 2 ? 20 : 18}));
  for (const end of ["pointerup", "pointercancel", "lostpointercapture", "leave", "leaveBeforeUpdate"]) {
    const baby = uprightBaby(7);
    baby.nodes["babyz-support-hand"] = {textContent: JSON.stringify(frames)};
    captureSupport(baby);
    if (end !== "leaveBeforeUpdate") {
      for (const {src, x, y} of [...frames, frames[3]]) {
        baby.update();
        assert.equal(baby.scene.style.cursor, `url("${src}") ${x} ${y}, grabbing`);
      }
    }
    if (end.startsWith("leave")) baby.binding.stop();
    else touchStandingBaby(baby, end, 0);
    assert.equal(baby.scene.style.cursor, "grab");
    assert.equal(baby.scene.hasPointerCapture(1), false);
    if (!end.startsWith("leave")) {
      assert.equal(baby.state.tickleLock, true);
      baby.update();
      assert.equal(baby.state.tickleLock, false);
    }
  }
});

test("standing help over two overlapping drawings goes only to the baby in front", () => {
  const back = standingBaby(7), front = standingBaby(7, {shared: back});
  for (const baby of [back, front]) {
    untilPractice(baby, "stand-473-0-1");
    baby.moveTo(500, 620);
  }
  front.room.ownerSVGElement.style = {zIndex: "20"};
  front.scene.style = {cursor: "grab"};
  // The hand is inside both drawing rectangles but just outside both bodies.
  front.pointer("pointerdown", 516, 620, {buttons: 1, stopImmediatePropagation() {}});
  back.update();
  front.update();
  assert.equal(back.state.tickleLock, false);
  assert.equal(front.state.tickleLock, true);
  assert.equal(front.scene.style.cursor, "grabbing");
  touchStandingBaby(front, "pointerup", 0);
  assert.equal(front.scene.style.cursor, "grab");
});

test("standing help tracks the hand plus ten pixels and lets go on a drag out of reach", () => {
  const baby = uprightBaby(7);
  for (const i of [0, 1]) baby.nodes["stand-473-0-" + i].dataset.paws = "-8,0 8,0 0,0 0,0";
  captureSupport(baby);
  baby.updates(2);
  assert.equal(baby.scene.style.cursor, "grabbing");
  const [x, y] = /^translate\((\S+) (\S+)\)$/.exec(baby.at()).slice(1).map(Number);
  // The real pointer is outside the drawing. From the hand at (-8, 10) the move ends inside at (12, 16).
  baby.pointer("pointermove", x + 20, y + 6, {buttons: 1});
  baby.update();
  assert.equal(baby.scene.style.cursor, "grabbing");
  // Each update puts the support back at that hand. Seven more pixels hit the excluded lower edge.
  baby.pointer("pointermove", x + 20, y + 13, {buttons: 1});
  baby.update();
  assert.equal(baby.scene.style.cursor, "grab");
  assert.ok(baby.scene.hasPointerCapture(1));
  touchStandingBaby(baby, "pointerup", 0);
  assert.equal(baby.scene.hasPointerCapture(1), false);
});

test("standing help uses the shell frame for its one or two second look at the player", () => {
  for (const [tick, period, glance, expected] of [[42, 2, 0, []], [42, 1, 89, [["user"]]], [84, 2, 90, [["forward"]]]]) {
    const baby = uprightBaby(7);
    touchStandingBaby(baby, "pointerdown", 1);
    baby.update();
    baby.looks();
    baby.state.awayTicks = tick - 1 - baby.state.developmentTicks;
    baby.words.unshift((period - 1) * 4, glance * 4);
    baby.update();
    assert.deepEqual(baby.looks(), expected);
  }
});

test("stage 6 balances without gaining a stage and can still be picked up", () => {
  const baby = uprightBaby(6);
  baby.words.unshift(75 * 4);
  untilPractice(baby, "stand-509-0-1");
  baby.words.unshift(74 * 4);
  untilPractice(baby, "stand-473-0-1");
  assert.deepEqual(baby.sent("development"), []);
  touchStandingBaby(baby, "pointerdown", 1);
  assert.equal(baby.href(), "#held-reference-0");
});

test("stage 6 yields to the baby's own wish to sleep at the end of a balance", () => {
  const baby = uprightBaby(6, 30, true);
  // The next biorhythm search adds sleep at priority 75, below the standing goal's 99.
  baby.nodes["babyz-storage"].dataset.energy = "20";
  baby.state.diaper.block = 0;
  baby.update();
  assert.deepEqual(baby.resumes(), ["tryToStandAndWalk", "pause"]);
  // At energy 20 the baby can take a second pause before falling asleep.
  baby.updates(5);
  assert.deepEqual(baby.resumes(), ["tryToStandAndWalk", "pause", "pause", "sleep"]);
  assert.deepEqual(baby.sent("development"), []);
});

test("stage 6 releases the goal in a quiet room after the 30 second retry threshold", () => {
  const baby = uprightBaby(6);
  // No toys, events or biorhythm search. Finish one more balancing action at the time limit.
  baby.state.ticks = baby.state.developmentTicks = 30 * 14 - 2;
  baby.words.unshift(0);
  baby.updates(2);
  assert.equal(baby.href(), "#stand-473-0-1");
  assert.deepEqual(baby.resumes(), ["tryToStandAndWalk"]);
  baby.words.unshift(30 * 4, 0, 0, 0); // Miss the one chance to fall.
  baby.update();
  assert.equal(baby.resumes().at(-1), "babble");
  assert.deepEqual(baby.sent("development"), []);
});

test("stage 6 can learn from a completed fall after 30 uninterrupted seconds of practice", () => {
  // The third fall is metascript 511. Its body plays action 470.
  for (const [choice, action, gain, next] of [[0, 510, 39, 7], [1, 503, 40, 6], [2, 470, 0, 7]]) {
    const baby = uprightBaby(6);
    baby.state.ticks += 30 * 14;
    baby.state.developmentTicks += 30 * 14;
    baby.words.unshift(29 * 4, choice * 4);
    untilPractice(baby, `stand-${action}-0-1`);
    assert.deepEqual(baby.resumes(), ["tryToStandAndWalk"]);
    assert.deepEqual(baby.sent("development"), []);
    assert.equal(baby.state.development[0], 6);
    baby.words.unshift(gain * 4, 0, 0, 0);
    baby.update();
    assert.deepEqual(baby.sent("development").map(change => change.stages), next === 7 ? [[7, 1, 4, 7]] : []);
    assert.equal(baby.state.development[0], next);
    assert.equal(baby.resumes().at(-1), "babble");
  }
});

test("interrupting the stage 6 fall with pickup or sleep leaves the stage alone", () => {
  for (const sleep of [false, true]) {
    const baby = uprightBaby(6, 30, sleep);
    baby.state.ticks += 30 * 14;
    baby.state.developmentTicks += 30 * 14;
    baby.words.unshift(0, 0);
    untilPractice(baby, "stand-510-0-1");
    assert.deepEqual(baby.resumes(), ["tryToStandAndWalk"]);
    if (sleep) {
      baby.nodes["babyz-storage"].dataset.energy = "20";
      baby.state.diaper.block = 0;
      // Select sleep and decline the extra 15% activity draw on this same update.
      baby.words.unshift(0, 60);
      baby.update();
      assert.equal(baby.resumes().at(-1), "pause");
      baby.updates(3);
      assert.deepEqual(baby.resumes().slice(-3), ["pause", "pause", "sleep"]);
    } else {
      touchStandingBaby(baby, "pointerdown", 1);
      assert.equal(baby.href(), "#held-reference-0");
    }
    assert.deepEqual(baby.sent("development"), []);
    assert.equal(baby.state.development[0], 6);
  }
});

test("a walking attempt uses the later stages for short steps and stops when the baby falls", () => {
  for (const [stage, draws, frame] of [[8, [30, 24, 0], 494], [9, [30, 1], 495]]) {
    const baby = uprightBaby(stage);
    // Below 30 the baby falls. Otherwise stage 8 takes a step at 25%, stage 9 on two of four picks.
    baby.words.unshift(...draws.map(n => n * 4));
    untilPractice(baby, `stand-${frame}-0-1`);
    assert.deepEqual(baby.sent("development"), []);
    baby.words.unshift(29 * 4, 3 * 4);
    untilPractice(baby, "stand-652-0-1");
    baby.words.unshift(39 * 4);
    baby.update();
    assert.deepEqual(baby.sent("development").map(change => change.stages), stage === 8 ? [[9, 1, 4, 7]] : []);
  }
});

test("a standing retry opens the hand but still accepts help from the captured pointer", () => {
  const baby = standingBaby(4);
  untilPractice(baby, "stand-470-0-0");
  captureSupport(baby);
  baby.update();
  assert.equal(baby.scene.style.cursor, "grabbing");
  baby.update();
  assert.equal(baby.scene.style.cursor, "grab");
  assert.ok(baby.scene.hasPointerCapture(1));
  baby.update();
  assert.equal(baby.scene.style.cursor, "grabbing");
  touchStandingBaby(baby, "pointerup", 0);
  assert.equal(baby.scene.hasPointerCapture(1), false);
});

test("help reduces the fall chance and the gain after a walking attempt", () => {
  for (const [draw, gains] of [[29, 1], [30, 0]]) {
    const baby = uprightBaby(7);
    captureSupport(baby);
    // Help saves a would-be fall unless the second draw is below 10.
    baby.words.unshift(0, 10 * 4, 0);
    baby.updates(2);
    assert.equal(baby.href(), "#stand-473-0-1");
    baby.words.unshift(4, 0, 9 * 4, 4);
    untilPractice(baby, "stand-503-0-1");
    // Let the plan end at the 30-second limit instead of going straight into another attempt.
    baby.state.ticks += 30 * 14;
    baby.state.developmentTicks += 30 * 14;
    baby.words.unshift(4, draw * 4, 50 * 4, 0, 0, 0);
    baby.update();
    assert.equal(baby.sent("development").length, gains);
    assert.equal(baby.scene.style.cursor, "grab");
    assert.equal(baby.scene.hasPointerCapture(1), false);
  }
  // A stage 8 baby trying the stage 7 routine cannot learn from that easier attempt.
  const baby = uprightBaby(8, 29);
  baby.words.unshift(0, 0);
  untilPractice(baby, "stand-510-0-1");
  baby.words.unshift(0);
  baby.update();
  assert.deepEqual(baby.sent("development"), []);
});

function approachToy(distance, stage, energy, ...draws) {
  const stored = {development: stage + ",0,0,0", energy: String(energy), fullness: "50"};
  const baby = idleBaby({crawl: true, live: true, spins: true, walk: true, entry: "24,24", stored,
                         toys: [floorToy(300 + distance, 650)], words: [...PLAY_WORDS, ...draws, ...Array(100).fill(0)]});
  baby.moveTo(300, 650);
  baby.entered();
  assert.deepEqual(baby.resumes(), ["playWithSprite"]);
  for (let i = 0; i < 10 && !/^#(walk-432|crawl-7|idle-crawl|spin-36)/.test(baby.href()); i++) baby.update();
  return baby;
}

test("a crawler turns in place strictly between one and two reaches, then takes a stride", () => {
  for (const distance of [130, 260]) assert.equal(approachToy(distance, 1, 50).href(), "#crawl-72-1");
  assert.equal(approachToy(180, 0, 50).href(), "#walk-432-0-1");
  for (const [distance, action] of [[131, 363], [259, 363], [-180, 364]]) {
    const baby = approachToy(distance, 1, 50);
    assert.equal(baby.href(), "#spin-" + action + "-1");
    // This short spin leaves the toy outside 30 units of turn. The next move must still be a stride.
    const frames = baby.updates(10).flat().filter(frame => /^(spin-|crawl-|idle-crawl)/.test(frame));
    assert.equal(frames[3], "crawl-72-1");
  }
});

test("a baby that can crawl takes a longer stride beyond 200 unless tired", () => {
  // Energy 24 means a 4 percent chance of tiring. Draw 4 leaves action 72 available.
  const far = approachToy(101, 1, 24, 16, 0, 360);
  assert.equal(far.href(), "#crawl-72-1");
  assert.deepEqual(far.updates(2), [["crawl-72-2"], ["crawl-72-3"]]);
  assert.equal(far.cues(), 2);
  assert.deepEqual(far.sent("scuffle"), []);
  // At exactly 200, or at a tiredness draw of 3, a 98 takes action 15.
  assert.equal(approachToy(100, 1, 24, 16, 392, 8, 0, 360).href(), "#idle-crawl-2-0");
  assert.equal(approachToy(101, 4, 24, 12, 392, 4, 0, 360).href(), "#idle-crawl-0-0");
  assert.equal(approachToy(101, 0, 24, 16, 4, 0, 360).href(), "#walk-432-1-1");
});

test("a baby that can crawl draws the alternate short approach at 99 and scuffles at its own frame", () => {
  for (const [script, chance, sound] of [[0, 196, "first"], [1, 200, "otherwise"]]) {
    const baby = approachToy(100, 1, 50, 0, 396, 4 * script, 0, 360, chance);
    assert.equal(baby.href(), "#crawl-71-" + script + "-1");
    assert.deepEqual(baby.sent("scuffle"), []);
    assert.deepEqual(baby.update(), ["crawl-71-" + script + "-2"]);
    assert.deepEqual(baby.sent("scuffle"), [sound]);
    baby.update();
    assert.equal(baby.cues(), 2);
  }
});

test("a baby walks to a toy with action 432, turning toward it as it goes, until it is within reach", () => {
  // The toy lies 400 pixels to the baby's right. State 33 makes the tired draw, draws the script of action 432 and
  // the draw of PetGetsTiredAndHungry (words 0) and pushes the action behind the transitions from state 24 to 26.
  const baby = idleBaby({crawl: true, live: true, spins: true, walk: true, entry: "24,24", toys: [floorToy(700, 650)],
                         words: [...PLAY_WORDS, ...Array(1500).fill(0)]});
  baby.moveTo(300, 650);
  assert.deepEqual(baby.entered(), ["reach-24-3-0"]);
  assert.deepEqual(baby.resumes(), ["playWithSprite"]);
  assert.deepEqual(baby.updates(2), [["walk-3-23-0"], ["walk-23-26-0"]]);
  // The first frame of the action is read for the alignment only. The rotation aims at the toy after each frame of
  // the action: a toy to the right lies at -64. The script's aim is on for two frames a lap, so the turn has not
  // moved after the first lap, in which the aim had no target before its second frame.
  assert.deepEqual(baby.updates(3), [["walk-432-0-1"], ["walk-432-0-2"], ["walk-432-0-3"]]);
  assert.equal(baby.at(), "translate(300 650)");
  assert.ok(Number(baby.turn()) <= 0 && Number(baby.turn()) >= -1, `the first lap left turn ${baby.turn()}`);
  // The next lap is glued to the last frame by the glue ball, 5 pixels on.
  assert.deepEqual(baby.update(), ["walk-432-0-1"]);
  assert.equal(baby.at(), "translate(305 650)");
  // The baby walks on, turning at most one unit a frame, until its chest lies within the reach and its turn within 32
  // of the angle to the toy. The babble that follows finds the baby turned away and spins it back to the player, behind
  // the transitions from state 26.
  let shown = baby.update(), turn = Number(baby.turn()), last = turn, place = baby.at();
  for (let count = 0; count < 400 && shown[0].startsWith("walk-432-"); count++) {
    last = turn;
    place = baby.at();
    shown = baby.update();
    turn = Number(baby.turn());
    assert.ok(Math.abs(turn - last) <= 1, `the turn moved from ${last} to ${turn}`);
  }
  assert.deepEqual(shown, ["walk-26-23-0"]);
  assert.deepEqual(baby.resumes(), ["playWithSprite", "babble"]);
  assert.ok(Math.abs(last + 64) <= 32, `the walk ended at turn ${last}`);
  const x = Number(/^translate\((\S+) 650\)$/.exec(place)[1]);
  assert.ok(x >= 595 && x <= 605, `the walk ended at x ${x}`);
});

function waitForRaisedToy() {
  const toy = movableToy(650, 580), toys = [toy];
  const baby = idleBaby({crawl: true, live: true, spins: true, walk: true, entry: "24,24", toys,
                         words: [...PLAY_WORDS, ...Array(1300).fill(0)]});
  baby.moveTo(300, 630);
  baby.entered();
  for (let i = 0; i < 260 && baby.href() !== "#walk-283-1"; ++i) baby.update();
  assert.equal(baby.href(), "#walk-283-1");
  assert.deepEqual(baby.resumes(), ["playWithSprite"]);
  return {baby, toy, toys};
}

test("a baby stops waiting when a raised toy disappears or a playmate takes it", () => {
  for (const remove of [true, false]) {
    const {baby, toy, toys} = waitForRaisedToy();
    if (remove) toys.pop();
    else toy.dataset.babyHolder = "playmate1-";
    const next = baby.updates(4).flat();
    assert.ok(!next.includes("walk-283-1"));
    assert.ok(baby.resumes().length > 1);
    assert.equal(baby.heldBall(), undefined);
  }
});

test("a baby watches a raised toy until its center crosses below the horizon and resumes the same approach", () => {
  const {baby, toy} = waitForRaisedToy();
  // The rectangle overlaps the floor, but the center at the horizon does not end the wait.
  toy.setAttribute("transform", "translate(900 600)");
  assert.deepEqual(baby.updates(2), [["walk-283-2"], ["walk-283-1"]]);
  toy.setAttribute("transform", "translate(900 601)");
  assert.deepEqual(baby.updates(3), [["walk-283-2"], ["walk-23-26-0"], ["walk-432-0-1"]]);
  assert.deepEqual(baby.resumes(), ["playWithSprite"]);
});

test("a baby gives up on a raised toy only after four complete waiting actions", () => {
  const {baby} = waitForRaisedToy();
  assert.deepEqual(baby.updates(7).flat(), ["walk-283-2", "walk-283-1", "walk-283-2", "walk-283-1",
                                           "walk-283-2", "walk-283-1", "walk-283-2"]);
  assert.notDeepEqual(baby.update(), ["walk-283-1"]);
  assert.ok(baby.resumes().length > 1);
});

test("a baby goes to the point below the horizon under a toy that rests above it, not to the toy", () => {
  // The toy rests on furniture with its rectangle's bottom at y 410, above the floor's horizon at y 600, so state 33
  // goes to the point 30 pixels below the horizon under it, (200, 630). The baby stands 20 pixels to the right of that
  // point at the same height: the rotation aims to the left, turn 64, where the toy itself lies at 124 at first
  // and never nearer to 64 than 76. The model's laps carry the baby to the right, away from the point, so the walk
  // goes on, and the turn settles at 64 with the baby on the floor.
  const baby = idleBaby({crawl: true, live: true, spins: true, walk: true, entry: "24,24", toys: [floorToy(200, 400)],
                         words: [...PLAY_WORDS, ...Array(1500).fill(0)]});
  baby.moveTo(220, 630);
  baby.entered();
  assert.deepEqual(baby.resumes(), ["playWithSprite"]);
  baby.updates(450);
  assert.ok(Math.abs(Number(baby.turn()) - 64) <= 1, `the turn settled at ${baby.turn()}`);
  assert.match(baby.at(), /^translate\(\S+ 630\)$/);
  assert.deepEqual(baby.resumes(), ["playWithSprite"]);
});

test("a walking baby wholly outside the room is moved back to its edge and turns to the toy at once", () => {
  // The baby stands below the room, its rectangle's top at y 883. Outside the inset only the idle goal and the goal
  // that plays with a toy take part: word 240, a 60 of the 103, draws the latter. The first frame of the walk that
  // carries the paws moves the rectangle back to touch the room's lower edge, y 768 (DoLocationClipping), where it
  // still does not overlap the room, so state 33 turns the baby toward the toy at once at the end of the lap, where
  // the rotation's aim would have turned it one unit a frame.
  const baby = idleBaby({crawl: true, live: true, spins: true, walk: true, entry: "24,24", toys: [floorToy(700, 650)],
                         words: [0, 0, 0, 240, 80, 200, 40, ...Array(200).fill(0)]});
  baby.moveTo(500, 900);
  baby.entered();
  assert.deepEqual(baby.resumes(), ["playWithSprite"]);
  baby.updates(6);
  assert.match(baby.at(), /^translate\(\S+ 785\)$/);
  const turn = Number(baby.turn());
  assert.ok(turn <= -75 && turn >= -100, `the baby turned to ${turn}`);
});

test("an interrupted pose places the baby at the new door without replaying the interrupted action", () => {
  const baby = idleBaby({crawl: true, live: true, spins: true, walk: true, entry: "24,24",
                         words: [8, 4, 44, 400, ...Array(400).fill(0)]});
  const id = "walk-432-1-2";
  baby.room.setAttribute("href", "#" + id);
  // Off-center pose, 25 pixels wide on each side of (7, 13).
  baby.nodes[id].dataset.hitBalls = "[[81,7,13,20]]";
  baby.binding.stop();
  baby.room.setAttribute("href", "#entry-reference-0");
  baby.binding.arrive("Kitchen");
  assert.equal(baby.href(), "#" + id);
  assert.equal(baby.at(), "translate(-182 638)");
  assert.deepEqual(baby.updates(3), [[], [], []]);
  assert.deepEqual(baby.update(), ["walk-432-0-0"]);
});

test("a baby that arrives with the player walks in from the left of the room, turned into it", () => {
  // BabyPlanEnterPlayscene (babyz/travel.md#arriving). Word 8 hides the baby for five updates. Word 4 draws the
  // height 651, a pixel below the lowest, 50 below the floor's horizon at y 600. Word 44 draws -59, the turn the plan
  // keeps the baby at while its rectangle's left edge lies left of the room, and word 400 the inset 27. The plan puts
  // the baby's rectangle, 17 pixels to each side of its place, 200 pixels left of the room.
  const baby = idleBaby({crawl: true, live: true, spins: true, walk: true, entry: "24,24",
                         words: [8, 4, 44, 400, ...Array(400).fill(0)]});
  baby.binding.arrive("Kitchen");
  assert.equal(baby.at(), "translate(-183 651)");
  assert.deepEqual(baby.updates(3), [[], [], []]);
  // ResetCharacter suppresses the first automatic transition. The first visible
  // frame is the beginning of action 432, with no sit-to-crawl sequence.
  assert.deepEqual(baby.update(), ["walk-432-0-0"]);
  // The first frame that carries the paws moves the rectangle back to touch the room's left edge
  // (DoLocationClipping).
  assert.equal(baby.at(), "translate(-17 651)");
  const place = () => Number(/^translate\((\S+) 651\)$/.exec(baby.at())[1]);
  // Each lap of the walk carries the baby 5 pixels on. Left of the room the plan sets the turn before each frame,
  // and the rotation's aim at the point, which lies at -64, moves it at most one unit in that frame. At the end of a
  // lap that leaves the rectangle short of the room, state 33 turns the baby to the point at once instead.
  let outside = 0;
  const turns = new Set();
  while (!baby.resumes().length) {
    const left = place() - 17;
    baby.update();
    // The plan's test of the update comes before its frame: the way in goes on from an edge at most the inset inside.
    assert.equal(baby.resumes().length, left > 27 ? 1 : 0, `the plan found the left edge at ${left}`);
    if (left >= 0) continue;
    outside++;
    const turned = Number(baby.turn());
    turns.add(turned);
    assert.ok([-59, -60].includes(turned) || (turned === -64 && left + 34 <= 0),
              `with its left edge at ${left} the baby is turned ${turned}`);
  }
  assert.ok(outside > 15, `the baby took ${outside} updates to come into the room`);
  assert.deepEqual([...turns].sort(), [-59, -60, -64]);
  // The way in ends in the update that finds the left edge more than the inset inside the room, and the plan's end
  // draws the next goal: the idle goal alone for a baby so near the room's left edge. The baby stays turned into the
  // room.
  assert.deepEqual(baby.resumes(), ["idle"]);
  assert.ok(place() - 17 > 27 && place() - 17 <= 32, `the way in ended with the baby at ${baby.at()}`);
  assert.ok(Number(baby.turn()) <= -59 && Number(baby.turn()) >= -64, `the baby came in turned ${baby.turn()}`);
});

test("a live plant is rooted and is not a toy the baby chooses, and a picked plant is one", () => {
  // A seed's toy as web/babyz/intercom.mjs shows it: a live plant shows a frame of its Used or Bloom group, a picked
  // one RestingB. With the live plant alone the filter draws for brain value 3 and for its match and finds no toy, and
  // the babble is drawn (words 0).
  const seed = group => ({...floorToy(500, 690), dataset: {toyKind: "tulip-seed", drawRect: "-10,-10,10,10"},
                          querySelectorAll: () => [{dataset: {toyFrame: group}, getAttribute: () => null}]});
  for (const group of ["UsedAC", "BloomBA"]) {
    const baby = idleBaby({crawl: true, live: true, spins: true, walk: true, entry: "24,24", toys: [seed(group)],
                           words: Array(12).fill(0)});
    baby.moveTo(500, 650);
    baby.entered();
    assert.deepEqual(baby.resumes(), ["babble"], group);
  }
  const baby = idleBaby({crawl: true, live: true, spins: true, walk: true, entry: "24,24", toys: [seed("RestingB")],
                         words: [...PLAY_WORDS, 0, 0, 0, 0, 0, 0]});
  baby.moveTo(500, 650);
  baby.entered();
  assert.deepEqual(baby.resumes(), ["playWithSprite", "babble"]);
});

test("after entry the baby moves down until its paws on the ground reach the horizon", () => {
  // After the entry the idle goal (word 804) plays the crawl as above, behind the transitions from state 24 to 5.
  const baby = idleBaby({crawl: true, entry: "24,24", words: [804, 0, 0, 0, 0, 4, 0, 8]});
  assert.deepEqual(baby.entered(), ["reach-24-3-0"]);
  assert.equal(baby.at(), "translate(500 300)");
  // The rectangle's top, at y 283, lies above the floor at y 600, and so do the paws, at y 260: the baby moves down
  // 340 pixels. The next frame's rectangle lies below the horizon, and the baby stays.
  assert.deepEqual(baby.update(), ["idle-3-4-0"]);
  assert.equal(baby.at(), "translate(500 640)");
  assert.deepEqual(baby.update(), ["idle-4-5-0"]);
  assert.equal(baby.at(), "translate(500 640)");
  assert.deepEqual(baby.words, []);
});

// The crawl's collisions (babyz/autonomous-play.md#toys-in-the-way). After the entry the idle goal crawls as above
// (words 804 to 8), the baby at (500, 640) until the sixth update. Its frames carry the paws 40 pixels above the
// baby's place and the pickup center on it, so the box they make reaches from y 600 to 640 at x 500. The toys come
// after the entry, whose search does not see them, and the page here does not move them. A toy of the room, of
// `toyKind`, is 20 pixels square about its place.
function crawlingBaby(toys, words, held = null) {
  const toyList = [];
  const baby = idleBaby({crawl: true, entry: "24,24", toys: toyList, words: [804, 0, 0, 0, 0, 4, 0, 8, ...words]});
  baby.entered();
  if (held) baby.handTakes(held);
  toyList.push(...toys);
  return baby;
}
const roomToy = (id, toyKind, x, y) => ({...floorToy(x, y), id, dataset: {toyKind, drawRect: "-10,-10,10,10"}});

test("after a lift the crawling baby can nudge and use a ball in the same room", () => {
  const toys = [];
  const baby = idleBaby({crawl: true, toys, words: [804, 0, 0, 0, 0, 4, 0, 8, 0, 0, 0]});
  baby.land();
  toys.push(roomToy("right", "ball", 505, 620));
  // The two updates of the landing count toward the first fourth-frame check.
  baby.update();
  assert.deepEqual(baby.sent("toy-nudge"), []);
  baby.update();
  assert.deepEqual(baby.sent("toy-nudge"), [{toy: "right", dx: 5, dy: 0}]);
  assert.deepEqual(baby.sent("toy-used"), [{toy: "right", room: true}]);
});

test("furniture can stop the first step after landing at the new drop position", () => {
  for (const hidden of [false, true]) {
    const baby = idleBaby({crawl: true, words: [40, 0, 804, 0, 0, 0, 0, 4, 0, 8, 12]});
    baby.pointer("pointerdown", 500, 300);
    baby.pointer("pointermove", 500, 650);
    baby.pointer("pointerup", 500, 650);
    assert.deepEqual(baby.updates(2), [["landing-1"], ["idle-3-4-0"]]);
    assert.equal(baby.at(), "translate(500 650)");
    // The new glue point shifts the baby 10 pixels to the right. Only the new hand
    // at (510, 610) meets the chest's depth line. A stop undoes the shift.
    baby.nodes["idle-4-5-0"].dataset.glueBall = "-3,-26";
    bringChest(baby, [505, 460, 589, 660], hidden ? "none" : null);
    baby.update();
    assert.equal(baby.at(), hidden ? "translate(510 650)" : "translate(500 650)");
    assert.equal(baby.drawn().chestFront, hidden ? undefined : true);
  }
});

test("in every fourth update the crawl nudges each toy its paws meet to the side it lies on, and may use it", () => {
  const baby = crawlingBaby([roomToy("right", "ball", 505, 620), roomToy("left", "ball", 495, 620)],
                            [0, 0, 0, 96, 40, 320]);
  const sent = () => [baby.sent("toy-nudge"), baby.sent("toy-used")];
  assert.deepEqual(baby.updates(3), [["idle-3-4-0"], ["idle-4-5-0"], ["idle-4-5-1"]]);
  assert.deepEqual([baby.at(), baby.turn(), sent(), baby.words],
                   ["translate(500 640)", "0", [[], []], [0, 0, 0, 96, 40, 320]]);
  // The fourth update meets both balls, the lower half of each rectangle in the box. The angle from the right one's
  // draw point, (505, 620), to the baby's, (500, 640), is 10, and the turn less it is below 1: rand2(-64, -40) gives
  // -64 (word 0), a heading to the right of the screen, and rand2(5, 15) the length 5 (word 0). PercentChance(80)
  // uses the ball (word 0). From the left ball the angle is -10: rand2(40, 64) gives 64 (word 96), a heading to the
  // left, and the length is 15 (word 40). Word 320, an 80, does not use it.
  assert.deepEqual(baby.update(), ["idle-crawl-0-0"]);
  assert.deepEqual(sent(), [[{toy: "right", dx: 5, dy: 0}, {toy: "left", dx: -15, dy: 0}],
                            [{toy: "right", room: true}]]);
  assert.deepEqual(baby.words, []);
  // The next three updates meet nothing.
  assert.deepEqual(baby.updates(3), [["idle-crawl-0-1"], ["idle-crawl-2-0"], ["idle-crawl-2-1"]]);
  assert.deepEqual(sent().map(list => list.length), [2, 1]);
});

test("the crawl nudges only the host of a block structure and can use a loose block", () => {
  const base = roomToy("base", "block", 505, 620), top = roomToy("top", "block", 505, 605);
  base.dataset.blockStructure = "host";
  top.dataset.blockStructure = "member";
  const loose = roomToy("loose", "block", 495, 620);
  // A successful use on the base is independent of the nudge. The member is outside the room's toy list.
  for (const [chance, used] of [[79, ["base", "loose"]], [80, ["loose"]]]) {
    const baby = crawlingBaby([base, top, loose], [0, 0, chance * 4, 0]);
    baby.updates(4);
    assert.deepEqual(baby.sent("toy-nudge"), [{toy: "base", dx: 5, dy: 0}]);
    assert.deepEqual(baby.sent("toy-used"), used.map(toy => ({toy, room: true})));
    assert.deepEqual(baby.words, []);
  }
});

test("the crawl passes over a held toy, toys whose lower half misses the box and a pillow, which cuts the box", () => {
  // The hand holds the first ball. The second lies with the middle of its rectangle on the box's bottom, and the third
  // with its left edge on the box's right. The White Pillow, toy type 40, cuts the box to its lowest 25 rows, from
  // y 615, and counts only in state 33, the locomotion, which the idle goal's crawl does not enter. The cut leaves out
  // the next ball, whose rectangle ends at y 610. The Floor Piano, toy type 37, meets the box but is not bumpable: the
  // crawl only uses it (word 0).
  const toys = [roomToy("held", "ball", 500, 620), roomToy("low", "ball", 500, 640), roomToy("edge", "ball", 510, 620),
                roomToy("pillow", "white-pillow", 500, 620), roomToy("high", "ball", 500, 600),
                roomToy("piano", "floor-piano", 500, 630)];
  const baby = crawlingBaby(toys, [0], "held");
  assert.deepEqual(baby.updates(4).at(-1), ["idle-crawl-0-0"]);
  assert.deepEqual([baby.sent("toy-nudge"), baby.sent("toy-used"), baby.words], [[], [{toy: "piano", room: true}], []]);
  // Alone, that ball is met. It lies straight above the baby, at angle 0, and goes to the right (words 0).
  const alone = crawlingBaby([roomToy("high", "ball", 500, 600)], [0, 0, 0]);
  alone.updates(4);
  assert.deepEqual([alone.sent("toy-nudge"), alone.sent("toy-used")],
                   [[{toy: "high", dx: 5, dy: 0}], [{toy: "high", room: true}]]);
});

test("a crawl meets loose utensils and food, leaving a tray, hand, playmate and another kind alone", () => {
  for (const data of [{nippleBall: "0,-12"}, {mouthBall: "0,-12"}, {foodKind: "peas-food-jar"}]) {
    const baby = crawlingBaby([], [0, 0, 316]);
    const copy = (id, flags) => feedingObject(id, {...data, ...flags}, 505, 620);
    showFeedingObjects(baby, copy("free"), copy("tray", {chairSlot: "0"}), copy("held", {held: "true"}),
                       copy("carried", {babyHolder: "peer"}), copy("other", {toyAdjectives: "6,0,31"}));
    baby.updates(4);
    assert.deepEqual(baby.sent("toy-nudge"), [{toy: "free", dx: 5, dy: 0}]);
    assert.deepEqual(baby.sent("toy-used"), [{toy: "free", room: true}]);
    assert.deepEqual(baby.words, []);
  }
});

test("a crawl draws for using a loose disc but leaves it where it lies", () => {
  const baby = crawlingBaby([], [316]);
  showRecordCopies(baby, [looseRecord("disc", 505, 620)]);
  baby.updates(4);
  assert.deepEqual(baby.sent("toy-nudge"), []);
  assert.deepEqual(baby.sent("toy-used"), [{toy: "disc", room: true}]);
  assert.deepEqual(baby.words, []);
});

test("the Floor Piano cuts the contact box for toys drawn after it, including food", () => {
  const piano = roomToy("piano", "floor-piano", 500, 630);
  const jar = name => feedingObject(name, {foodKind: "banana-food-jar"}, 500, 600);
  const first = jar("behind"), last = jar("front");
  first.ownerSVGElement = {style: {zIndex: "2"}};
  piano.ownerSVGElement = {style: {zIndex: "3"}};
  last.ownerSVGElement = {style: {zIndex: "4"}};
  const baby = crawlingBaby([piano], [0, 0, 320, 0]);
  showFeedingObjects(baby, last, first);
  baby.updates(4);
  assert.deepEqual(baby.sent("toy-nudge"), [{toy: "behind", dx: 5, dy: 0}]);
  assert.deepEqual(baby.sent("toy-used"), [{toy: "piano", room: true}]);
  assert.deepEqual(baby.words, []);
});

test("the first collision after time away uses the fourth house update", () => {
  const state = createBabyState({getElementById: () => null}, () => 0, () => null);
  const toys = [];
  const baby = idleBaby({state, crawl: true, entry: "24,24", toys, words: [804, 0, 0, 0, 0, 4, 0, 8, 0, 0, 0]});
  baby.entered();
  state.awayTicks = 1;
  toys.push(roomToy("ball", "ball", 505, 620));
  baby.updates(2);
  assert.deepEqual(baby.sent("toy-nudge"), []);
  baby.update();
  assert.deepEqual(baby.sent("toy-nudge"), [{toy: "ball", dx: 5, dy: 0}]);
  assert.deepEqual(baby.words, []);
});

test("the Block Bucket, Record Player and potted plants stop a crawling hand crossing their depth line", () => {
  // The crawl's next lap carries the baby 8 pixels down in the sixth update, and its leading hand, the paws' point,
  // from y 600 to 608. The bucket's rectangle, (490, 590)-(510, 610), has its depth line a quarter of its height
  // above its bottom, at y 605, which the hand crosses between the bucket's sides: the baby goes back to its draw
  // point of the update before. The crawl's collisions pass over the bucket, which is dodgeable, and draw nothing.
  const free = crawlingBaby([], []);
  assert.deepEqual(free.updates(6).at(-1), ["idle-crawl-2-0"]);
  assert.equal(free.at(), "translate(500 648)");
  for (const kind of ["block-bucket", "record-player", "tall-green-plant", "yellow-flowers-plant"]) {
    const stopped = crawlingBaby([roomToy("obstacle", kind, 500, 600)], []);
    assert.deepEqual(stopped.updates(6).at(-1), ["idle-crawl-2-0"]);
    assert.deepEqual([stopped.at(), stopped.sent("toy-nudge"), stopped.sent("toy-used")],
                     ["translate(500 640)", [], []]);
  }
});

test("a crawling hand stops at a playmate in the room but passes one in the hand or the high chair", () => {
  // The peer's radius 12 and five-pixel margin give a depth line at 605. The
  // next stride moves the hand from y 600 to 608 without ever touching a toy.
  for (const place of ["room", "edge", "away", "lifted", "chair"]) {
    const baby = crawlingBaby([], []);
    baby.scene.dataset.chairSit = "500,601";
    const peer = idleBaby({shared: baby, entry: "24,24", words: Array(40).fill(0)});
    peer.moveTo(place === "edge" ? 517 : 500, 596);
    baby.updates(5);
    if (place === "away") peer.room.setAttribute("display", "none");
    if (place === "lifted" || place === "chair") {
      peer.pointer("pointerdown", 500, 596, {stopImmediatePropagation() {}});
      assert.equal(peer.room.dataset.held, "true");
      if (place === "chair") {
        peer.nodes["chair-drop-0"] = peer.nodes["entry-reference-0"];
        peer.pointer("pointerup", 500, 596);
        assert.equal(peer.href(), "#chair-drop-0");
        assert.equal(peer.room.dataset.held, undefined);
      }
    }
    const before = peer.at();
    assert.deepEqual(baby.update(), ["idle-crawl-2-0"]);
    assert.equal(baby.at(), place === "room" ? "translate(500 640)" : "translate(500 648)", place);
    assert.equal(peer.at(), before);
    assert.deepEqual([baby.sent("toy-nudge"), baby.sent("toy-used")], [[], []]);
  }
});

test("the side of a stop against a playmate determines which baby draws in front until they separate", () => {
  for (const up of [true, false]) {
    const baby = crawlingBaby([], Array(10).fill(0));
    // Keep this actor's listener before the second baby registers its own.
    const draw = baby.handlers["babyz-draw-order"];
    const fix = () => {
      const detail = {};
      draw({detail});
      return detail.babies.get(baby.room.ownerSVGElement).peerFix;
    };
    if (up) baby.nodes["idle-crawl-0-1"].dataset.paws = "0,40 0,40 0,-40 0,-40";
    baby.updates(5);
    // The hand goes from 680 or 600 to 608 and crosses the bottom at 613 or the line at 605.
    const peer = idleBaby({shared: baby});
    peer.moveTo(500, 596);
    baby.update();
    assert.equal(baby.at(), "translate(500 640)");
    assert.deepEqual(fix(), {baby: peer.room.ownerSVGElement, front: up});
    // Just overlap. Without a previous stop the hand would put the crawler behind.
    peer.moveTo(525, 640);
    baby.update();
    assert.equal(fix().front, up);
    peer.moveTo(750, 640);
    baby.update();
    assert.equal(fix(), undefined);
  }
});

test("after a blocked stride the next playmate must overlap the restored position to take the drawing link", () => {
  for (const y of [677, 673]) {
    const baby = crawlingBaby([], []);
    const draw = baby.handlers["babyz-draw-order"];
    baby.updates(5);
    const first = idleBaby({shared: baby}), second = idleBaby({shared: baby});
    first.moveTo(500, 596);
    // The first playmate stops the hand at the depth line. The bottom returns from 665 to 657.
    // The other playmate's top at 660 now misses, while 656 still overlaps by one pixel.
    second.moveTo(525, y);
    baby.update();
    assert.equal(baby.at(), "translate(500 640)");
    const detail = {};
    draw({detail});
    const fix = detail.babies.get(baby.room.ownerSVGElement).peerFix;
    assert.equal(fix.baby, (y === 677 ? first : second).room.ownerSVGElement);
    assert.equal(fix.front, false);
  }
});

function bringChest(baby, rect, display = null) {
  const bumps = [];
  baby.nodes["babyz-chest"] = {
    id: "babyz-chest", dataset: {drawRect: rect.join(",")}, getAttribute: key => key === "display" ? display : null,
    dispatchEvent({type, detail}) { assert.equal(type, "babyz-chest-bump"); bumps.push(detail); },
  };
  return bumps;
}

// The first stride moves the hand from x 300 to 305. Pick up the chest after that
// stride so the next update sees exactly one stop, even if the baby stays close.
function blockedWalk(word, obstacle = [303, 452, 430, 677]) {
  const toys = [floorToy(700, 650)];
  const baby = idleBaby({crawl: true, live: true, spins: true, walk: true, entry: "24,24", toys,
                         words: [...PLAY_WORDS, ...Array(700).fill(0)]});
  baby.moveTo(300, 650);
  baby.entered();
  bringChest(baby, obstacle);
  baby.updates(6);
  baby.words[0] = word;
  baby.handTakes("babyz-chest");
  return {baby, toys};
}

test("a playmate blocking a stride diverts the walk without taking the floor toy out of the goal", () => {
  const baby = idleBaby({crawl: true, live: true, spins: true, walk: true, entry: "24,24",
                         toys: [floorToy(700, 650)], words: [...PLAY_WORDS, ...Array(700).fill(0)]});
  baby.moveTo(300, 650);
  baby.entered();
  // The two balls give the peer a rectangle from (303, 452) to (429, 677).
  // The hand crosses its left edge on the stride from x 300 to 305.
  const peer = idleBaby({shared: baby});
  peer.nodes["entry-reference-0"].dataset.hitBalls = "[[81,0,0,58],[35,0,-99,58]]";
  peer.moveTo(366, 614);
  baby.updates(6);
  assert.equal(baby.at(), "translate(300 650)");
  peer.room.setAttribute("display", "none");
  baby.words[0] = 199;
  baby.updates(35);
  assert.ok(Number(baby.turn()) > 0);
  assert.deepEqual(baby.resumes(), ["playWithSprite"]);
});

test("only a stopped stride diverts a walk to a floor toy, on the update after the hit", () => {
  for (const word of [199, 200]) {
    const {baby} = blockedWalk(word);
    assert.equal(baby.at(), "translate(300 650)");
    const before = baby.words.length;
    baby.update();
    assert.equal(baby.words.length, before - 1);
    baby.updates(34);
    assert.equal(Number(baby.turn()) > 0, word === 199);
    assert.deepEqual(baby.resumes(), ["playWithSprite"]);
  }
  // Overlap the chest but miss its depth band.
  const {baby} = blockedWalk(199, [296, 586, 469, 766]);
  assert.equal(baby.at(), "translate(305 650)");
  const before = baby.words.length;
  baby.update();
  assert.equal(baby.words.length, before);
});

test("the detour ends within 130 of its point and keeps the original toy as the goal", () => {
  // This chest is 225 high. The 200 cap puts the temporary point at (300, 850).
  for (const y of [719, 720]) {
    const {baby} = blockedWalk(199);
    baby.updates(35);
    assert.ok(Number(baby.turn()) > 0);
    baby.moveTo(300, y);
    baby.updates(30);
    assert.equal(Number(baby.turn()) < 0, y === 720);
    assert.deepEqual(baby.resumes(), ["playWithSprite"]);
  }
  const {baby, toys} = blockedWalk(199);
  baby.updates(10);
  toys.pop();
  baby.updates(4);
  assert.equal(baby.resumes().at(-1), "babble");
});

test("a stop during the last approach to the Floor Piano ends the music plan before the next stride", () => {
  const {baby, keys} = atPiano(1, 0);
  // The crawler's paws are 40 pixels above its origin. The stride would take
  // the leading hand from 580 to 588 across this chest's depth line at 585.
  bringChest(baby, [450, 510, 550, 610]);
  baby.updates(7);
  assert.deepEqual([baby.at(), baby.resumes()], ["translate(500 620)", ["babble", "playMusic"]]);
  baby.update();
  assert.deepEqual(baby.resumes(), ["babble", "playMusic", "babble"]);
  assert.deepEqual(keys, []);
});

test("the open chest stops the baby and takes a one-pixel push on a 3% draw only past 75 below the horizon", () => {
  // The leading hand moves from (500,600) to (504,620), crossing the depth line at 617 or 618.
  // A failed height test still spends its draw. A turn of zero allows a push to the right.
  for (const [bottom, word, pushes] of [[675, 0, []], [676, 12, []], [676, 11, [{dx: 1, dy: 1}]]]) {
    const baby = crawlingBaby([], [word]);
    baby.nodes["idle-crawl-2-0"].dataset.paws = "4,-28 4,-28 0,-40 0,-40";
    const bumps = bringChest(baby, [416, bottom - 232, 589, bottom]);
    baby.updates(5);
    assert.equal(baby.drawn().chestFront, true);
    baby.update();
    assert.equal(baby.at(), "translate(500 640)");
    assert.equal(baby.drawn().chestFront, true);
    assert.deepEqual([bumps, baby.words, baby.sent("toy-nudge"), baby.sent("toy-used")], [pushes, [], [], []]);
  }
});

test("a raised hand passes over the chest while the corresponding foot can stop the crawl", () => {
  for (const [side, bit] of [[0, 8], [1, 16]]) {
    for (const [air, which, stops] of [[0, side, true], [bit, side, false], [bit, side + 2, true],
                                      [bit, 3 - side, false]]) {
      const baby = crawlingBaby([], [12]);
      const frame = baby.nodes["idle-crawl-2-0"].dataset;
      // Only the chosen point reaches y 620 across the chest's depth line at 618.
      const paws = Array(4).fill("0,-40");
      paws[which] = "4,-28";
      frame.paws = paws.join(" ");
      frame.air = String(air);
      bringChest(baby, [416, 444, 589, 676]);
      baby.updates(6);
      assert.equal(baby.at(), stops ? "translate(500 640)" : "translate(500 648)", [side, air, which].join(","));
    }
  }
});

test("coming up across the chest bottom keeps the baby in front and the push follows the hand", () => {
  const baby = crawlingBaby([], [0]);
  baby.nodes["idle-crawl-0-1"].dataset.paws = "5,40 5,40 0,-40 0,-40";
  baby.updates(5);
  // Moving the chest into the path brings its bottom between the hand's old y of 680 and new y of 608.
  // The hand also moved left, against the turn, so only the upward step reaches the chest.
  const bumps = bringChest(baby, [416, 496, 589, 676]);
  baby.update();
  assert.equal(baby.at(), "translate(500 640)");
  assert.equal(baby.drawn().chestFront, false);
  assert.deepEqual(bumps, [{dx: 0, dy: -1}]);
  baby.nodes["babyz-chest"].dataset.drawRect = "40,496,213,676";
  baby.update();
  assert.equal(baby.drawn().chestFront, undefined);
});

test("the crawl ignores a held or hidden chest and a hand on its exact side passes it", () => {
  for (const mode of ["held", "hidden", "edge"]) {
    const baby = crawlingBaby([], [], mode === "held" ? "babyz-chest" : null);
    const left = mode === "edge" ? 500 : 416;
    const bumps = bringChest(baby, [left, 470, left + 173, 650], mode === "hidden" ? "none" : null);
    baby.updates(6);
    assert.equal(baby.at(), "translate(500 648)", mode);
    assert.equal(baby.drawn().chestFront, mode === "edge" ? true : undefined, mode);
    assert.deepEqual(bumps, []);
  }
});

function placeAtToy(toys, x, y, options = {}) {
  const baby = idleBaby({crawl: true, live: true, spins: true, walk: true, toyLanding: true,
                         toys, words: Array(600).fill(80), stored: {development: "1,0,1,0"}, ...options});
  baby.pointer("pointerdown", 500, 300, {stopImmediatePropagation() {}});
  baby.pointer("pointermove", x, y);
  baby.pointer("pointerup", x, y);
  return baby;
}

test("a drop above a tray Drum goes to the Floor Piano on the floor", () => {
  const drum = roomToy("drum", "drum", 500, 680);
  drum.dataset.chairSlot = "0";
  const baby = placeAtToy([drum, roomToy("keys", "floor-piano", 510, 680)], 500, 600, {instrument: true});
  baby.updates(26);
  assert.equal(baby.at(), "translate(510 595)");
  assert.deepEqual(baby.sent("toy-baby-hold"), []);
  assert.deepEqual(baby.resumes(), ["playMusic"]);
});

test("overlapping instruments and tied books follow the room order after a change of depth", () => {
  for (const book of [true, false]) {
    const toys = [480, 520].map(x => book ? pictureBook("book-" + x, x, 660) :
      roomToy("keys-" + x, "floor-piano", x, 660));
    for (const level of [7, 1]) {
      toys[0].ownerSVGElement = {style: {zIndex: level}};
      toys[1].ownerSVGElement = {style: {zIndex: 2}};
      const baby = placeAtToy(toys, 500, 610, {book, instrument: !book});
      baby.updates(26);
      assert.equal(baby.at(), `translate(${level === 7 ? 520 : 480} ${book ? 665 : 575})`);
    }
  }
});

test("a landing at two bowls uses their depth, even on a separate food layer", () => {
  const bowls = [7, 2].map(level => {
    const bowl = roomToy("bowl-" + level, "bowl", 500, 680);
    Object.assign(bowl.dataset, {capacity: "10", taken: "0", foodKind: "food-bowl"});
    bowl.ownerSVGElement = {style: {zIndex: level}};
    return bowl;
  });
  const baby = placeAtToy([], 540, 640, {bowls, play: true, hold: true});
  assert.equal(baby.drawn().toyInFront, bowls[1]);
});

test("the first of two overlapping pillows in room order takes the baby's weight", () => {
  const toys = [];
  const baby = idleBaby({toys, crawl: true, live: true, spins: true, walk: true,
                         greetings: true, pillow: true, words: Array(1200).fill(0)});
  const pillow = movableToy(490, 675, 100);
  pillow.id = pillow.dataset.toyKind = "white-pillow";
  pillow.dataset.drawRect = "-50,-20,50,20";
  pillow.ownerSVGElement = {style: {zIndex: 7}};
  toys.push(pillow);
  const placed = placeOnPillow(baby, null, toys, "blue-pillow", 510, 650);
  assert.deepEqual(baby.sent("toy-used"), [{toy: placed.pillow.id, room: true}]);
});

function fightAtBowl(options = {}) {
  const bowl = movableToy(500, 680);
  bowl.id = "food-bowl";
  bowl.dataset = {drawRect: "-10,-10,10,10", capacity: "10", taken: "9", foodKind: "food-bowl", ...options};
  const toys = [];
  bowl.dispatchEvent = event => {
    assert.equal(event.type, "babyz-food-scoop");
    assert.deepEqual(event.detail, {actor: "main", floor: true, portion: null});
    const portion = movableToy(0, 0, 8);
    portion.id = "food-blob-" + (toys.length + 1);
    Object.assign(portion.dataset, {toyKind: "food-blob", babyHolder: "main"});
    toys.push(portion);
    baby.nodes[portion.id] = event.detail.portion = portion;
    bowl.dataset.taken = String(Number(bowl.dataset.taken) + 1);
  };
  const baby = placeAtToy(toys, 540, 640, {bowls: [bowl], play: true, hold: true, book: true, words: Array(1200).fill(60 * 4)});
  return {baby, bowl};
}

test("a food fight starts at a floor bowl and throws its last portion on the release cue", () => {
  const {baby, bowl} = fightAtBowl();
  assert.equal(baby.href(), "#landing-0");
  assert.equal(baby.drawn().toyInFront, bowl);
  baby.updates(26);
  assert.deepEqual(baby.resumes(), ["foodFight"]);
  assert.equal(baby.at(), "translate(500 620)"); // ball 122 ends 25 pixels above the food
  for (let i = 0; i < 16 && baby.href() !== "#food-671-0"; i++) baby.update();
  assert.equal(baby.href(), "#food-671-0");
  assert.equal(bowl.dataset.taken, "9");
  baby.update();
  assert.equal(bowl.dataset.taken, "10");
  assert.equal(baby.heldBall(), "119");
  assert.equal(baby.drawn().toyInFront, bowl);
  assert.deepEqual(baby.sent("toy-baby-hold"), [{toy: "food-blob-1"}]);
  baby.words.fill(20 * 4);
  assert.ok(baby.updates(2).flat().includes("food-650-0"));
  baby.words.fill(60 * 4);
  for (let i = 0; i < 6 && baby.href() !== "#food-608-0"; i++) baby.update();
  assert.equal(baby.href(), "#food-608-0");
  assert.deepEqual(baby.sent("toy-baby-drop"), []);
  baby.update();
  const [drop] = baby.sent("toy-baby-drop");
  assert.equal(drop.toy, "food-blob-1");
  assert.ok(drop.dy < 0 && drop.dx < 0 && drop.delay >= 4 && drop.delay <= 15);
  assert.equal(baby.heldBall(), undefined);
  assert.deepEqual(baby.sent("meal"), []);
  assert.ok(!baby.updates(36).flat().includes("food-671-0"));
  assert.equal(bowl.dataset.taken, "10");
});

test("a food fight can end before the first scoop on five percent or at an empty jar", () => {
  for (const taken of ["0", "10"]) {
    const {baby, bowl} = fightAtBowl({taken});
    baby.updates(26);
    assert.deepEqual(baby.resumes(), ["foodFight"]);
    baby.words.fill((taken === "0" ? 4 : 60) * 4);
    assert.ok(!baby.updates(12).flat().includes("food-671-0"));
    assert.ok(baby.resumes().length > 1);
    assert.equal(bowl.dataset.taken, taken);
  }
});

test("a food fight skips held, tray or crib jars and stops if its bowl moves over 25 pixels", () => {
  for (const options of [{held: "true"}, {chairSlot: "0"}, {cribX: "230"}]) {
    const {baby} = fightAtBowl(options);
    // The ordinary drop starts with the same landing frames. The goal on completion distinguishes it.
    baby.updates(26);
    assert.equal(baby.resumes().length, 1);
    assert.ok(!baby.resumes().includes("foodFight"));
    assert.deepEqual(baby.sent("toy-baby-hold"), []);
  }
  const {baby, bowl} = fightAtBowl();
  baby.updates(26);
  for (let i = 0; i < 16 && !baby.heldBall(); i++) baby.update();
  assert.equal(baby.heldBall(), "119");
  bowl.setAttribute("transform", "translate(525 680)");
  baby.update();
  assert.equal(baby.heldBall(), "119");
  assert.equal(baby.drawn().toyInFront, bowl);
  bowl.setAttribute("transform", "translate(526 680)");
  baby.update();
  assert.equal(baby.heldBall(), undefined);
  assert.equal(baby.drawn().toyInFront, undefined);
  assert.deepEqual(baby.sent("toy-baby-drop"), [{toy: "food-blob-1"}]);
});

test("a food fight checks the hand at 50 pixels and waits 28 updates after throwing", () => {
  const {baby, bowl} = fightAtBowl({taken: "8"});
  const cue = baby.nodes["food-671-1"].dataset;
  cue.pivots = cue.pivots.replace("0,60", "51,60");
  baby.updates(26);
  for (let i = 0; i < 16 && baby.href() !== "#food-671-1"; i++) baby.update();
  assert.equal(baby.href(), "#food-671-1");
  assert.equal(bowl.dataset.taken, "8");
  cue.pivots = cue.pivots.replace("51,60", "50,60");
  for (let i = 0; i < 16 && !baby.sent("toy-baby-drop").length; i++) baby.update();
  assert.equal(baby.sent("toy-baby-drop").length, 1);
  assert.equal(bowl.dataset.taken, "9");
  assert.ok(!baby.updates(27).flat().includes("food-671-0"));
  assert.ok(baby.updates(10).flat().includes("food-671-0"));
  assert.equal(bowl.dataset.taken, "10");
});

test("a food fight can aim a scoop at another baby farther than 100 pixels", () => {
  for (const distance of [100, 200]) {
    const {baby} = fightAtBowl();
    const peer = idleBaby({shared: baby, words: Array(100).fill(80)});
    peer.moveTo(500 + distance, 620);
    baby.updates(26);
    for (let i = 0; i < 24 && baby.href() !== "#food-608-0"; i++) baby.update();
    assert.equal(baby.href(), "#food-608-0");
    baby.words.fill(20 * 4);
    baby.update();
    if (distance === 100) {
      assert.ok(baby.sent("toy-baby-drop")[0]?.delay >= 4);
    } else {
      assert.deepEqual(baby.sent("toy-baby-drop"), []);
      baby.updates(6);
      const [drop] = baby.sent("toy-baby-drop");
      assert.equal(drop.aimed, true);
      assert.equal(drop.thrower, baby.room.ownerSVGElement);
      // The Kitchen reports the hit through the same per-baby callback the thrower's action reads.
      const detail = {toyTargets: true, food: true};
      peer.handlers["babyz-draw-order"]({detail});
      detail.babies.get(peer.room.ownerSVGElement).foodHit(drop.thrower);
      const reactions = baby.updates(18).flat().filter(id => id.startsWith("book-504-"));
      assert.equal(reactions.length, 1);
    }
  }
});

test("a food fight looks at the baby who hit it before reaching again", () => {
  const {baby} = fightAtBowl();
  baby.updates(26);
  const draw = baby.handlers["babyz-draw-order"];
  const peer = idleBaby({shared: baby, words: Array(100).fill(80)});
  peer.moveTo(740, 620);
  const detail = {toyTargets: true, food: true};
  draw({detail});
  detail.babies.get(baby.room.ownerSVGElement).foodHit(peer.room.ownerSVGElement);
  baby.looks();
  baby.update();
  assert.ok(baby.looks().some(([kind, at]) => kind === "follow" && at?.[0] === 740));
  baby.update();
  assert.ok(!baby.looks().some(([kind, at]) => kind === "follow" && at?.[0] === 740));
});

function pictureBook(id, x, y) {
  const book = roomToy(id, "alphabet-book", x, y);
  book.dataset.pictureBook = "1";
  return book;
}

const bookWords = {concepts: [
  {concept: 21, entries: [{words: [[0, "a"]], talk: []}]},
  {concept: 9, entries: [{words: [[1, "apple"]], talk: [[0, [0]]]}]},
  {concept: 18, entries: [{words: [[2, "three"]], talk: []}]},
  {concept: 88, entries: [{words: [[3, "ball"]], talk: [[1, [1]]]}]},
]};

function readingBaby(pages, stage = 7, strengths = {}) {
  const book = pictureBook("book", 520, 660);
  book.dataset.bookLessons = JSON.stringify(pages);
  const baby = placeAtToy([book], 500, 610, {book: true, voice: true, dictionary: bookWords,
    stored: {development: [1, stage, 1, 0].join(","), ...strengths}});
  baby.updates(26);
  assert.deepEqual(baby.resumes(), ["pictureBook"]);
  baby.voices();
  baby.nodes["babyz-lesson"] = {};
  return {baby, book};
}

test("naming a picture practices the open spread once and lets the baby say the primary word", () => {
  const {baby, book} = readingBaby([{concepts: [21, 9], reaction: 9}, {concepts: [88], reaction: 88}]);
  baby.hear(88, 3, true);
  baby.updates(3);
  assert.match(baby.nodes["babyz-lesson"].textContent, /open page/);
  assert.deepEqual(baby.sent("word-strength"), []);
  baby.hear(9, 1, true);
  assert.match(baby.nodes["babyz-lesson"].textContent, /matches/);
  baby.updates(6);
  assert.deepEqual(baby.sent("word-strength"), [{changes: [{id: 0, phonemes: [0], strength: 20}]}]);
  assert.deepEqual(baby.voices(), ["29a"]);
  book.dataset.pictureBook = "2";
  baby.hear(88, 3);
  baby.updates(4);
  assert.deepEqual(baby.sent("word-strength").at(-1), {changes: [{id: 1, phonemes: [1], strength: 20}]});
  assert.ok(baby.voices().includes("132a"));
  assert.deepEqual(baby.resumes(), ["pictureBook"]);
});

test("letters can prompt the picture without training it and early speech does not skip a stage", () => {
  for (const [stage, concept, word, strength] of [[7, 21, 0, null], [0, 9, 1, null], [1, 9, 1, 50]]) {
    const {baby} = readingBaby([{concepts: [21, 9], reaction: 9}], stage, {wordStrengths: "[[0,[0],45]]"});
    baby.hear(concept, word);
    baby.updates(4);
    assert.deepEqual(baby.sent("word-strength"), strength ? [{changes: [{id: 0, phonemes: [0], strength}]}] : []);
    assert.deepEqual(baby.sent("development"), []);
    assert.equal(baby.voices().length, 1);
  }
});

test("picture naming needs 14 updates and strength 50 and never trains a word by itself", () => {
  for (const [age, strength, expected] of [[13, 50, "22a"], [14, 49, "22a"], [14, 50, "29a"]]) {
    const {baby} = readingBaby([{concepts: [21, 9], reaction: 9}], 7, {wordStrengths: JSON.stringify([[0, [0], strength]])});
    baby.updates(age - 2);
    baby.words.unshift(0);
    baby.update();
    assert.deepEqual(baby.voices(), []);
    baby.updates(3);
    assert.deepEqual(baby.voices(), [expected], String([age, strength]));
    assert.deepEqual(baby.sent("word-strength"), []);
  }
});

test("a picture book can answer a recent word for 14 updates without learning the wrong picture", () => {
  for (const [age, expected] of [[0, ["22a"]], [13, ["22a"]], [14, []]]) {
    const {baby} = readingBaby([{concepts: [21, 9], reaction: 9}]);
    baby.hear(88, 3);
    if (age) baby.updates(age);
    // Miss the two spontaneous chances and take the recent-word draw.
    baby.words.unshift(80, 80, 0, 80);
    baby.updates(3);
    assert.deepEqual(baby.voices(), expected, String(age));
    assert.deepEqual(baby.sent("word-strength"), []);
  }
});

test("a fresh word extends picture book time even when the word names a different picture", () => {
  for (const speaks of [false, true]) {
    const {baby} = readingBaby([{concepts: [21, 9], reaction: 9}]);
    baby.words.push(...Array(2400).fill(80));
    baby.updates(410);
    if (speaks) baby.hear(88, 3);
    baby.updates(25);
    baby.hear(9, 1);
    baby.updates(3);
    assert.equal(baby.sent("word-strength").length, Number(speaks));
  }
});

test("the Number Book answers with one count action per number even without a talk word", () => {
  const {baby} = readingBaby([{concepts: [18], count: 3}]);
  baby.hear(18, 2);
  const first = baby.update();
  baby.hear(18, 2); // The first count must finish before a second prompt can start it again.
  const actions = first.concat(baby.updates(13).flat()).filter(frame => frame.startsWith("book-504-"));
  assert.equal(actions.length, 3);
  assert.deepEqual(baby.sent("word-strength"), []);
});

test("a baby released at a book turns toward the nearest pictures and starts reading without a walk", () => {
  const book = pictureBook("near", 520, 660);
  const state = createBabyState({getElementById: () => null}, () => 0, () => null);
  const baby = placeAtToy([pictureBook("far", 640, 630), book], 500, 610, {book: true, state});
  state.want = {concept: 103, strength: 50, start: state.ticks};
  assert.equal(baby.href(), "#landing-0");
  assert.deepEqual(baby.update(), ["landing-1"]);
  assert.equal(baby.at(), "translate(500 610)");
  assert.equal(baby.updates(24).at(-1).at(-1), "landing-25");
  baby.update();
  // The book's bottom is 670. Ball 122, 35 pixels below the origin, comes to 700.
  assert.equal(baby.at(), "translate(520 665)");
  assert.ok(Number(baby.turn()) <= -90);
  assert.deepEqual(baby.resumes(), ["pictureBook"]);
  assert.equal(state.want.concept, 103); // A direct landing skips the approach that answers the request.
  book.dataset.pictureBook = "2";
  assert.ok(baby.updates(10).flat().includes("book-504-0-0"));
});

test("a shared book landing makes room for the other babies before the glide", () => {
  // The book's bottom is 640. With draw 80 each side is 110 across and 29 down from (520, 670).
  // Ball 122 is 35 pixels below the origin. A blocked pair of sides gives (−80, +70) instead.
  for (const [x, second, expected] of [
    [503, null, [520, 635]], // The right edge of a 34-pixel drawing is outside.
    [537, null, [410, 664]], // Its left edge is inside.
    [520, [410, 699], [630, 664]],
    [520, "both", [440, 705]],
    [520, "away", [520, 635]],
  ]) {
    const toys = [pictureBook("book", 520, 630)];
    const first = idleBaby({toys, words: Array(50).fill(80)});
    first.moveTo(x, 670);
    if (Array.isArray(second)) idleBaby({shared: first, words: Array(50).fill(80)}).moveTo(...second);
    if (second === "both") first.nodes["entry-reference-0"].dataset.hitBalls = "[[81,0,0,120]]";
    if (second === "away") first.room.setAttribute("display", "none");
    const reader = placeAtToy(toys, 500, 610, {book: true, shared: first});
    first.moveTo(800, 670); // State 9 keeps the chosen point through cue 0.
    reader.updates(26);
    assert.equal(reader.at(), `translate(${expected.join(" ")})`, String([x, second]));
    assert.deepEqual(reader.resumes(), ["pictureBook"]);
  }
});

test("the book uses strict distances from the bottom edges and the instrument includes its top and left", () => {
  // Book (500,500) has bottom 510. The baby's bottom lies 17 pixels below the hand.
  for (const [x, y, takes] of [[300, 500, false], [301, 500, true], [500, 393, false], [500, 394, true],
                                [500, 693, false], [500, 692, true]]) {
    const baby = placeAtToy([pictureBook("book", 500, 500)], x, y, {book: true});
    baby.updates(26);
    assert.equal(baby.resumes().includes("pictureBook"), takes, String([x, y]));
  }
  for (const [x, y, takes] of [[400, 480, true], [600, 480, false], [500, 690, false], [500, 479, false]]) {
    const baby = placeAtToy([roomToy("piano", "floor-piano", 500, 680)], x, y, {instrument: true});
    baby.updates(26);
    assert.equal(baby.resumes().includes("playMusic"), takes, String([x, y]));
  }
});

test("the Floor Piano takes a release before a book and the baby starts playing 50 pixels above the keys", () => {
  const piano = roomToy("piano", "floor-piano", 500, 680), keys = [];
  piano.dispatchEvent = event => { if (event.type === "babyz-piano-hit") keys.push(event.detail); };
  const baby = placeAtToy([pictureBook("book", 510, 620), piano], 510, 620, {instrument: true, book: true});
  baby.updates(26);
  assert.equal(baby.at(), "translate(500 595)");
  assert.equal(baby.turn(), "-10");
  assert.deepEqual(baby.resumes(), ["playMusic"]);
  assert.deepEqual(baby.sent("toy-baby-hold"), []);
  baby.updates(6);
  assert.ok(keys.length);
  assert.ok(keys.every(hit => hit.musician === baby.room));
});

function dropByBucket({right = false, stage = 7, x = 500, y = 600, book = false, others = []} = {}) {
  const bucket = movableToy(520, 680);
  bucket.id = "bucket";
  bucket.dataset.toyKind = "block-bucket";
  const toys = [...others, bucket];
  if (book) toys.push(pictureBook("book", 500, 680));
  const baby = idleBaby({crawl: true, live: true, spins: true, walk: true, toyLanding: true, play: true,
                         hold: true, blocks: true, book, toys, stored: {development: "1,0,0," + stage},
                         words: Array(600).fill(right ? 200 : 80)});
  bucket.dispatchEvent = event => {
    if (event.type !== "babyz-bucket-reach") return;
    const block = movableToy(520, 680, 35);
    block.dataset.toyKind = "block";
    block.id = "block-" + toys.length;
    baby.nodes[block.id] = block;
    toys.push(block);
    event.detail.block = block;
  };
  baby.binding.enter();
  baby.press();
  baby.pointer("pointermove", x, y);
  baby.pointer("pointerup", x, y);
  return {baby, bucket, toys};
}

test("a tray bucket and a higher bucket do not displace the first bucket in room order", () => {
  const tray = roomToy("tray", "block-bucket", 480, 680), higher = roomToy("higher", "block-bucket", 490, 680);
  tray.dataset.chairSlot = "0";
  higher.ownerSVGElement = {style: {zIndex: 9}};
  const {baby, bucket} = dropByBucket({others: [tray, higher]});
  assert.equal(baby.drawn().toyInFront, bucket);
});

test("a baby dropped above the Block Bucket reaches in on the turned side and takes one fresh block at cue 2", () => {
  for (const right of [false, true]) {
    const {baby, bucket, toys} = dropByBucket({right, book: true});
    assert.equal(baby.drawn().toyInFront, bucket);
    baby.updates(26);
    assert.deepEqual(baby.resumes(), ["playBlocks"]);
    assert.equal(baby.at(), "translate(520 610)");
    assert.equal(baby.turn(), right ? "60" : "-60");
    const reach = right ? "block-643-" : "block-627-";
    untilBlockFrame(baby, reach + "1");
    assert.equal(baby.drawn().toyInFront, undefined);
    assert.equal(toys.length, 2);
    assert.deepEqual(baby.update(), [reach + "2"]);
    assert.equal(toys.length, 3);
    assert.deepEqual(baby.sent("toy-baby-hold"), [{toy: toys[2].id}]);
    untilBlockFrame(baby, "block-559-2");
    assert.deepEqual(baby.sent("toy-baby-drop"), [{toy: toys[2].id}]);
  }
});

test("a Block Bucket catches only the release above its rim, including the top and left edges", () => {
  for (const [x, y, takes] of [[420, 480, true], [619, 629, true], [419, 480, false], [620, 600, false],
                                [500, 479, false], [500, 630, false]]) {
    const {baby} = dropByBucket({x, y, book: true});
    baby.updates(26);
    assert.equal(baby.resumes().includes("playBlocks"), takes, String([x, y]));
  }
});

test("taking the Block Bucket away before its cue leaves no block attached", () => {
  const {baby, toys} = dropByBucket();
  untilBlockFrame(baby, "block-627-1");
  toys.length = 0;
  baby.updates(10);
  assert.deepEqual(baby.sent("toy-baby-hold"), []);
  assert.equal(baby.room.dataset.heldBall, undefined);
});

test("a Block Bucket is out of reach after it moves more than 20 pixels or the baby fumbles", () => {
  for (const [shift, stage, takes] of [[20, 7, true], [21, 7, false], [0, 0, false]]) {
    const {baby, bucket, toys} = dropByBucket({stage});
    baby.updates(26);
    bucket.setAttribute("transform", "translate(" + (520 + shift) + " 680)");
    baby.updates(12);
    assert.equal(toys.length > 1, takes, String([shift, stage]));
  }
});

function dropByTower({piano = false, book = false, right = false} = {}) {
  const base = movableToy(520, 680, 35);
  base.dataset.toyKind = "block";
  base.dataset.blockStructure = "host";
  const toys = [base];
  if (piano) toys.push(roomToy("piano", "floor-piano", 500, 680));
  if (book) toys.push(pictureBook("book", 500, 680));
  const baby = idleBaby({crawl: true, live: true, spins: true, walk: true, toyLanding: true, play: true,
                         hold: true, blocks: true, book, instrument: piano, toys, words: Array(600).fill(right ? 200 : 80)});
  baby.binding.enter();
  const checks = [], dispatch = baby.scene.dispatchEvent;
  baby.scene.dispatchEvent = event => {
    if (event.type !== "babyz-block-side") return dispatch(event);
    checks.push(event.detail);
    event.detail.base = base;
  };
  baby.press();
  baby.pointer("pointermove", 500, 610);
  baby.pointer("pointerup", 500, 610);
  return {baby, checks, toys};
}

test("a reachable tower takes the landing before a book and the baby starts empty-handed", () => {
  for (const right of [false, true]) {
    const {baby, checks, toys} = dropByTower({book: true, right});
    assert.equal(baby.drawn().toyBehind, undefined);
    assert.equal(baby.drawn().toyInFront, undefined);
    assert.equal(checks.length, 1);
    assert.deepEqual(checks[0].room, [0, 0, 1024, 768]);
    assert.equal(Math.sign(checks[0].turn), right ? 1 : -1);
    baby.updates(26);
    assert.equal(baby.at(), "translate(524 626)");
    assert.equal(baby.turn(), right ? "60" : "-60");
    assert.deepEqual(baby.resumes(), ["playBlocks"]);
    assert.deepEqual(baby.sent("toy-baby-hold"), []);
    for (let i = 0; i < 8 && !baby.drawn().toyBehind; i++) baby.update();
    assert.equal(baby.drawn().toyBehind, toys[0]);
    baby.handTakes(toys[0].id);
    assert.equal(baby.drawn().toyBehind, undefined);
  }
});

test("an instrument takes the landing before the tower", () => {
  const {baby, checks} = dropByTower({piano: true});
  baby.updates(26);
  assert.equal(checks.length, 0);
  assert.deepEqual(baby.resumes(), ["playMusic"]);
});

test("putting a tower away during landing leaves the baby free to play", () => {
  const {baby, toys} = dropByTower();
  baby.update();
  toys.length = 0;
  baby.updates(30);
  assert.ok(!baby.resumes().includes("playBlocks"));
  assert.deepEqual(baby.sent("toy-baby-hold"), []);
});

test("a Drum takes the landing before the piano, attaches at the cue and starts playing without docking", () => {
  const beats = [];
  const drum = {id: "drum", dataset: {toyKind: "drum", drawRect: "-60,-30,60,30"},
                dispatchEvent(event) { if (event.type === "babyz-drum-hit") beats.push(event.detail?.musician); },
                transform: "translate(500 680)", getAttribute(name) { return this[name] ?? null; },
                setAttribute(name, value) { this[name] = value; }};
  const toys = [roomToy("piano", "floor-piano", 500, 680), drum];
  const baby = placeAtToy(toys, 500, 600, {instrument: true});
  baby.update();
  assert.deepEqual(baby.sent("toy-baby-hold"), []);
  baby.update();
  assert.deepEqual(baby.sent("toy-baby-hold"), [{toy: drum.id}]);
  const frames = baby.updates(30).flat();
  assert.deepEqual(baby.resumes(), ["playMusic"]);
  assert.ok(!frames.includes("drum-dock-0"));
  assert.equal(baby.at(), "translate(500 645)");
  assert.deepEqual(baby.sent("toy-baby-drop"), [{toy: drum.id}]);
  assert.deepEqual(baby.sent("toy-baby-hold"), [{toy: drum.id}, {toy: drum.id}]);
  assert.ok(beats.length);
  assert.ok(beats.every(player => player === baby.room));
});

test("a walk to a requested picture book answers the cry before it clears a matching want", () => {
  for (const concept of [103, 108]) {
    const book = pictureBook("book", 500, 575), state = cryingState(null);
    const baby = idleBaby({state, voice: true, cry: true, crawl: true, live: true, spins: true, walk: true,
                           book: true, toys: [book], entry: "24,24", words: Array(200).fill(0)});
    baby.moveTo(500, 650);
    baby.entered();
    state.want = {concept: 103, strength: 50, start: state.ticks};
    baby.binding.pushed({event: 17, toy: book, sprite: {type: 39, kind: 6, concept: 103, toy: book}});
    const cry = state.voice.cry = cryingState({concept}).voice.cry;
    baby.update();
    assert.equal(baby.resumes().at(-1), "pictureBook");
    assert.equal(cry.sub, concept === 103 ? 4 : 3);
    assert.equal(state.want?.concept, concept === 103 ? 103 : undefined);
  }
});

test("a baby facing a book looks at a picture and reacts to a page turn without restarting the walk", () => {
  const toys = [], book = roomToy("book", "alphabet-book", 500, 575);
  book.dataset.pictureBook = "1";
  const baby = idleBaby({crawl: true, live: true, spins: true, walk: true, book: true, toys,
                         words: [804, 0, 0, 0, 0, 4, 0, 8, 8]});
  // Crawling to the room's bottom edge turns the baby toward the top of the room.
  baby.land();
  baby.update();
  baby.moveTo(500, 741);
  baby.update();
  assert.equal(baby.turn(), "128");
  baby.moveTo(500, 650);
  // Establish the new draw point before putting the book down. Otherwise this
  // test's jump from the edge of the room crosses the book in a single step.
  baby.update();
  toys.push(book);
  const send = event => baby.binding.pushed({event, toy: book, sprite: {type: 39, kind: 6, concept: 103, toy: book}});
  // Word 80 draws 20 percent, so the baby looks left and keeps sitting between turns.
  baby.words.push(...Array(3000).fill(80));
  send(17);
  baby.updates(15);
  assert.equal(baby.resumes().at(-1), "pictureBook");
  assert.ok(baby.looks().some(([kind, point]) => kind === "follow" && point[0] === 450 && point[1] === 575));
  // The even draw takes 675 with the first script of 504.
  book.dataset.pictureBook = "2";
  send(13);
  assert.ok(baby.updates(10).flat().includes("book-504-0-0"));
  baby.updates(275);
  // At 300 updates turn again. Word 84 takes 401. It asks for just the transition before playing 391 once.
  baby.words.fill(84);
  book.dataset.pictureBook = "3";
  send(13);
  const reaction = baby.updates(10).flat();
  assert.deepEqual(reaction.filter(id => ["reach-24-3-0", "cry-391-0"].includes(id)), ["reach-24-3-0", "cry-391-0"]);
  // Now over 420 updates in all, the reader stays until over 210 on the last spread. Word 84 draws 21 percent.
  baby.updates(180);
  assert.equal(baby.resumes().at(-1), "pictureBook");
  baby.updates(40);
  assert.notEqual(baby.resumes().at(-1), "pictureBook");
  assert.equal(baby.resumes().filter(goal => goal === "pictureBook").length, 1);
});

test("a picture book stops a crawling hand unless the player holds the book", () => {
  const book = roomToy("book", "alphabet-book", 500, 600);
  book.dataset.pictureBook = "";
  for (const held of [null, book.id]) {
    const baby = crawlingBaby([book], [], held);
    baby.updates(6);
    assert.equal(baby.at(), held ? "translate(500 648)" : "translate(500 640)");
    assert.deepEqual([baby.sent("toy-nudge"), baby.sent("toy-used")], [[], []]);
  }
});

test("LookAroundAtToys plays action 2 again by its chance, turns to the next toy, and draws a toy at its end", () => {
  // Word 1004 draws LookAroundAtToys, which plays action 2 from the landing's state 3.
  const toys = [roomToy("ball", "ball", 200, 630), roomToy("rattle", "rattle", 800, 630)];
  const baby = idleBaby({words: [1004, 20, 0, 28, 4, 0, 0], sit: 10, toys});
  assert.deepEqual(baby.land(), [["landing-1"], ["planner-0"]]);
  assert.deepEqual(baby.update(), ["planner-1"]);
  // At the completed action word 20, a 5, is not below the first toy's chance of 5: action 2 again, in state 24.
  assert.deepEqual(baby.update(), ["idle-sit-0"]);
  assert.deepEqual(baby.words, [0, 28, 4, 0, 0]);
  // The ninth counted pop draws the turn to the next toy, which word 0 takes, and the count starts again.
  assert.deepEqual(baby.updates(6), [["idle-sit-1"], ["idle-sit-2"], ["idle-sit-3"], ["idle-sit-4"], ["idle-sit-5"],
                                     ["idle-sit-6"]]);
  assert.deepEqual(baby.words, [28, 4, 0, 0]);
  assert.deepEqual(baby.updates(3), [["idle-sit-7"], ["idle-sit-8"], ["idle-sit-9"]]);
  // At the second toy the chance is 8 percent, which word 28, a 7, passes: the state draws a toy for event 21 (word
  // 4), ends its step, and the plan succeeds. The next goal, Babble (word 0, phoneme word 0), plays action 2.
  assert.deepEqual(baby.update(), ["idle-sit-0"]);
  assert.deepEqual(baby.resumes(), ["lookAroundAtToys", "babble"]);
  assert.deepEqual(baby.words, []);
});

function seekingBaby(words, {ticks = 0, held = 0, away = 0, visits = 1, concept, toys = [], fromGrandma = false,
                             shared = null, resumeRhythms} = {}) {
  const stored = {visits: String(visits), fromGrandma: String(fromGrandma)};
  const doc = {getElementById: id => id === "babyz-storage" ? {dataset: stored, resumeRhythms} : null};
  const state = createBabyState(doc, () => 0, () => null);
  Object.assign(state, {ticks, carriedTicks: held, developmentTicks: ticks + held, awayTicks: away});
  if (concept !== undefined) state.want = {concept, strength: 50, start: ticks + held + away};
  const baby = idleBaby({state, toys, words, seeking: true, entry: "24,24", sit: 3, shared, prefix: shared ? "playmate2-" : "",
                         crawl: true, live: true, spins: true, walk: true, play: true, hold: true});
  baby.moveTo(500, 650);
  baby.entered();
  return {state, baby};
}

test("a baby searching for milk asks for its strongest pronunciation in the drawn tone", () => {
  const dictionary = {concepts: [{concept: 108, entries: [
    {words: [[0, "milk"]], talk: [[0, [1]], [1, [0, 1]]]},
  ]}]};
  const state = poopState(null, {development: "0,7,0,0", wordStrengths: "[[0,[1],20],[1,[0,1],90]]"}, dictionary);
  state.want = {concept: 108, strength: 50, start: 0};
  // Draw 451 passes the other goals' total of 450, then picks tone 4 and the second recordings.
  const baby = idleBaby({state, voice: true, words: Array(500).fill(1804), seeking: true, entry: "24,24",
                         sit: 3, crawl: true, live: true, spins: true, walk: true, play: true, hold: true});
  baby.moveTo(500, 650);
  baby.entered();
  baby.updates(16);
  assert.ok(baby.resumes().includes("wantAndSeekSprite"));
  assert.match(baby.voices().join(","), /27b,150b/);
  assert.deepEqual(baby.sent("word-strength"), []);
});

test("a new baby can ask to be held and the pickup answers the request", () => {
  // The toy search finds nothing. The visit limit is 5. At 50 percent the search
  // includes goal 39, then word 1804 passes the other goals' total of 450.
  const {baby, state} = seekingBaby([0, 0, 200, 1804, ...Array(100).fill(0)]);
  assert.deepEqual(state.want, {concept: 31, strength: 50, start: 0});
  assert.deepEqual(state.dramaEight, [0]);
  assert.deepEqual(baby.resumes(), ["wantAndSeekSprite"]);
  assert.ok(baby.updates(5).flat().includes("bath-294-0-0"));
  baby.pointer("pointerdown", 500, 650);
  assert.equal(state.want, null);
});

function addPickupSound(baby) {
  baby.nodes["layered-34"] = {dataset: {frames: "2", voice: ""},
                              children: [{dataset: {layerFrame: "1", sound: "34a", script: "0"}}]};
}

function returningBaby(reduced = false) {
  const state = poopState(null, {visits: "1", fromGrandma: "true"});
  const baby = idleBaby({state, words: Array(700).fill(0), seeking: true, entry: "24,24", voice: true,
                         sit: 3, crawl: true, live: true, spins: true, walk: true, play: true, hold: true, reduced});
  baby.nodes["held-reference-0"].dataset.liveFrame = "100";
  baby.nodes["held-still-0"].dataset.liveFrame = "101";
  baby.nodes["held-still-0"].dataset.landingBall = "3,8";
  return baby;
}

test("leaving for Grandma sounds the pickup before the word and finishes when the drawing clears the left edge", () => {
  const baby = returningBaby();
  addPickupSound(baby);
  baby.state.development[1] = 7;
  Object.assign(baby.state.voice, {wait: 100, tones: JSON.parse(lessonTones),
    words: speechMemory({concepts: [{concept: 32, entries: [{words: [], talk: [[0, [0, 1]]]}]}]})});
  let done = 0;
  assert.ok(baby.depart(() => done++));
  assert.equal(baby.href(), "#held-reference-0");
  assert.equal(baby.at(), "translate(500 300)");
  assert.deepEqual(baby.looks().slice(-2), [["forward"], ["aim", 3, -32]]);
  assert.deepEqual([baby.state.voice.token, baby.state.voice.drama], [34, 1]);
  baby.update();
  assert.equal(baby.href(), "#held-still-0");
  assert.equal(baby.state.layer.name, "34");
  assert.deepEqual([baby.state.voice.token, baby.state.voice.drama], [27, 1]);
  // From ball 17 at (500, 305) toward (-1000, 100) in 100 updates.
  // The hold places the ball three pixels right and eight below the origin.
  baby.updates(19);
  assert.equal(baby.at(), "translate(351 277)");
  assert.equal(baby.turn(), "64");
  assert.deepEqual(baby.voices(), ["34a", "27a", "126a"]);
  assert.equal(baby.state.voice.dramaOne.length, 2);
  baby.updates(19);
  assert.equal(baby.at(), "translate(-8 228)");
  assert.equal(done, 0);
  baby.update();
  assert.equal(done, 1);
  assert.equal(baby.timers.length, 0);
  baby.binding.stop();
  assert.equal(done, 1);
});

test("leaving for Grandma replaces the old expression with a smile and keeps an earlier voice request", () => {
  const baby = returningBaby();
  addPickupSound(baby);
  baby.state.emotions = [{emotion: 2, about: null, strength: 100, priority: 100, updates: null}];
  Object.assign(baby.state.voice, {token: 27, drama: 0});
  assert.ok(baby.depart(() => {}));
  assert.deepEqual(baby.state.emotions, [{emotion: 0, about: "player", strength: 25, priority: 75, updates: 28}]);
  assert.deepEqual([baby.state.voice.token, baby.state.voice.drama], [27, 0]);
  baby.updates(28);
  assert.deepEqual(baby.state.emotions, []);
  assert.equal(baby.voices()[0], "27a");
  baby.binding.stop();
});

test("leaving for Grandma skips an absent baby or reduced motion and releases an interrupted departure", () => {
  const absent = returningBaby();
  absent.room.dataset.babyAbsent = "true";
  for (const baby of [absent, returningBaby(true)]) {
    assert.equal(baby.depart(() => assert.fail("no flight")), false);
    assert.equal(baby.timers.length, 0);
  }
  const baby = returningBaby();
  let done = 0;
  assert.ok(baby.depart(() => done++));
  baby.updates(3);
  baby.binding.stop();
  assert.equal(done, 1);
  assert.equal(baby.timers.length, 0);
});

test("a visible high chair at the arrival point moves a returning visitor down when needed", () => {
  for (const [chair, visible, bottom, y] of [
    ["250,600,330,740", true, 900, 700],
    ["170,400,251,601", true, 900, 700],
    ["170,400,250,601", true, 900, 600],
    ["170,400,251,600", true, 900, 600],
    ["250,600,330,740", false, 900, 600],
    ["250,600,330,740", true, 768, 600],
  ]) {
    const baby = returningBaby();
    baby.scene.dataset.secondChairRect = chair;
    baby.nodes["second-chair"] = {getAttribute: () => visible ? null : "none"};
    baby.room.ownerSVGElement.viewBox.baseVal.height = bottom;
    assert.ok(baby.binding.bringHome());
    assert.equal(baby.at(), "translate(-250 " + (y - 55) + ")", chair);
    baby.updates(30);
    assert.equal(baby.at(), "translate(300 " + (y + 45) + ")", chair);
  }
});

test("a playmate at the arrival point moves the visitor down only while in the room", () => {
  for (const visible of [true, false]) {
    const baby = returningBaby();
    const other = idleBaby({shared: baby, entry: "24,24", crawl: true, live: true, words: Array(80).fill(0)});
    other.moveTo(250, 600);
    if (!visible) other.room.setAttribute("display", "none");
    baby.room.ownerSVGElement.viewBox.baseVal.height = 900;
    assert.ok(baby.binding.bringHome());
    assert.equal(baby.at(), visible ? "translate(-250 645)" : "translate(-250 545)");
  }
});

test("a returning baby greets the player with a temporary happy expression", () => {
  for (const [draws, strength, seconds] of [[[0, 0, 0], 25, 2], [[200, 28, 200], 75, 10]]) {
    const baby = returningBaby();
    baby.words.unshift(...draws);
    baby.state.emotions = [];
    assert.ok(baby.binding.bringHome());
    assert.deepEqual(baby.state.emotions, [{emotion: 0, about: "player", strength, priority: 75, updates: 14 * seconds}]);
    baby.updates(28);
    assert.equal(baby.state.emotions.length, seconds === 2 ? 0 : 1);
  }
});

test("a visitor glides in from the left for 30 updates and greets the player on landing", () => {
  const baby = returningBaby();
  assert.ok(baby.binding.bringHome());
  assert.equal(baby.href(), "#held-reference-0");
  assert.equal(baby.at(), "translate(-250 545)");
  assert.equal(baby.turn(), "-64");
  baby.updates(15);
  assert.equal(baby.href(), "#held-still-0");
  assert.equal(baby.turn(), "-64");
  const [, x, y] = /^translate\((\S+) (\S+)\)$/.exec(baby.at()).map(Number);
  assert.ok(x > 0 && x < 100 && y > 590 && y < 610);
  baby.updates(14);
  assert.deepEqual(baby.state.dramaEight, []);
  assert.equal(baby.state.voice.drama, -1);
  baby.update();
  assert.equal(baby.href(), "#landing-0");
  assert.equal(baby.state.voice.drama, 0);
  assert.equal(baby.state.fromGrandma, false);
  assert.equal(baby.at(), "translate(300 645)");
  baby.updates(2);
  assert.deepEqual(baby.resumes(), ["wantAndSeekSprite"]);
  assert.equal(baby.binding.bringHome(), false);
});

test("a visit can end without motion or be interrupted without a second greeting", () => {
  const reduced = returningBaby(true);
  assert.ok(reduced.binding.bringHome());
  assert.equal(reduced.href(), "#landing-1");
  assert.equal(reduced.at(), "translate(300 645)");
  reduced.update();
  assert.deepEqual(reduced.resumes(), ["wantAndSeekSprite"]);
  for (const action of ["lift", "stop"]) {
    const baby = returningBaby();
    baby.binding.bringHome();
    baby.updates(22);
    if (action === "lift") {
      const [, x, y] = /^translate\((\S+) (\S+)\)$/.exec(baby.at()).map(Number);
      baby.pointer("pointerdown", x, y);
      assert.equal(baby.room.dataset.held, "true");
    } else {
      baby.binding.stop();
      assert.equal(baby.timers.length, 0);
    }
    assert.equal(baby.binding.bringHome(), false);
    assert.equal(baby.state.voice.drama, -1);
  }
});

test("coming home from Grandma can start a direct request to be held before the ordinary goal draw", () => {
  for (const [visits, draw, asks] of [[1, 99, true], [2, 49, true], [4, 49, true], [4, 50, false], [5, 0, false]]) {
    // Start with another want. A direct request replaces it. The ordinary draw would pick Babble.
    const {baby, state} = seekingBaby([draw * 4, ...Array(80).fill(0)], {visits, concept: 108, fromGrandma: true});
    assert.deepEqual(baby.resumes(), [asks ? "wantAndSeekSprite" : "babble"], String([visits, draw]));
    assert.deepEqual(state.want, {concept: asks ? 31 : 108, strength: 50, start: 0});
    if (!asks) continue;
    assert.deepEqual(state.dramaEight, [0]);
    assert.ok(baby.updates(5).flat().includes("bath-294-0-0"));
    baby.pointer("pointerdown", 500, 650);
    assert.equal(state.want, null);
  }
});

test("an older baby coming home from Grandma still asks for the player once in the current voice", () => {
  const state = poopState(null, {visits: "5", fromGrandma: "true"});
  const baby = idleBaby({state, voice: true, words: Array(150).fill(0), seeking: true, entry: "24,24",
                         sit: 3, crawl: true, live: true, spins: true, walk: true, play: true, hold: true});
  baby.moveTo(500, 650);
  baby.entered();
  assert.notEqual(state.voice.token, -1);
  assert.equal(state.voice.drama, 0);
  assert.deepEqual(state.dramaEight, []);
  state.voice.token = -1;
  state.voice.drama = -1;
  baby.binding.restart();
  baby.entered();
  assert.equal(state.voice.drama, -1);
});

test("a lift, departure or replay can interrupt a return from Grandma before the request", () => {
  for (const action of ["lift", "leave", "replay"]) {
    const state = poopState(null, {visits: "1", fromGrandma: "true"});
    const baby = idleBaby({state, voice: true, words: Array(150).fill(0), seeking: true, entry: "24,24",
                           sit: 3, crawl: true, live: true, spins: true, walk: true, play: true, hold: true});
    if (action === "lift") baby.press();
    else if (action === "leave") baby.binding.stop();
    else baby.binding.restart();
    assert.equal(state.fromGrandma, false, action);
    assert.deepEqual(state.dramaEight, []);
  }
});

test("the early player request stops at either the draw's visit limit or 2520 updates", () => {
  for (const options of [{visits: 5}, {ticks: 2520}]) {
    // Word 40 misses the extra 10 percent chance. Word 36 still wants the player,
    // though the 49 percent draw keeps that goal out of this search.
    const missed = seekingBaby([0, 0, 40, 0, 0], options);
    assert.equal(missed.state.want, null);
    assert.deepEqual(missed.baby.words, []);
    const {baby, state} = seekingBaby([0, 0, 36, 196, 0, 0], options);
    assert.equal(state.want.concept, 31);
    assert.deepEqual(baby.resumes(), ["babble"]);
    assert.deepEqual(baby.words, []);
  }
});

test("request timing starts the search wait on a requested pickup alone", () => {
  for (const concept of [31, 108]) {
    const {baby, state} = seekingBaby([0, 196, 0, 0, ...Array(40).fill(0)], {concept, held: 200, away: 40});
    baby.pointer("pointerdown", 500, 650);
    assert.deepEqual(state.dramaFive, concept === 31 ? [240] : []);
    assert.equal(state.want?.concept ?? null, concept === 31 ? null : concept);
  }
});

test("request timing checks for a wanted toy on the tenth shell update after time away", () => {
  const toy = movableToy(500, 690);
  toy.id = "near-ball";
  toy.dataset.toyKind = "star-ball";
  const {baby, state} = seekingBaby([0, 0, 0, 200, 2012, ...Array(300).fill(200)],
                                    {concept: 88, toys: [toy], away: 9});
  baby.updates(10);
  assert.deepEqual(baby.resumes(), ["wantAndSeekSprite"]);
  baby.update();
  assert.deepEqual(state.dramaFive, [20]);
  assert.deepEqual(baby.resumes(), ["wantAndSeekSprite", "playWithSprite"]);
});

test("request timing counts time in the hand toward the early visit limit and skips the crib while away", () => {
  // One more update in the hand reaches the limit. One more in the crib while away does not.
  for (const [held, away, asks] of [[2519, 1, true], [2520, 0, false]]) {
    const {state} = seekingBaby([0, 0, 40, 0, 0], {held, away});
    assert.equal(state.want?.concept ?? null, asks ? 31 : null);
  }
});

test("request timing lets the baby ask for the player again after 420 shell updates", () => {
  const {baby, state} = seekingBaby([0, 196, 0, 0], {concept: 31});
  state.want = null;
  state.dramaEight.push(0);
  state.carriedTicks = state.developmentTicks = 419;
  const heard = () => baby.binding.pushed({event: 13, at: [430, 320], sprite: {kind: 5}});
  baby.words.push(0, 0, 0, 0, 0);
  heard();
  assert.equal(state.want, null);
  state.awayTicks++;
  heard();
  assert.deepEqual(state.want, {concept: 31, strength: 50, start: 420});
});

test("a group change keeps the player request wait and the baby's own early visit limit", () => {
  // One update away ends the wait. Only a RunUpdate counts toward the 2520-update limit.
  for (const [held, away, asks] of [[0, 0, false], [0, 1, true], [1, 0, false]]) {
    const {state} = seekingBaby([0, 0, 40, 0, 0], {held, away, resumeRhythms: {player: 419, run: 2519}});
    assert.equal(state.want?.concept ?? null, asks ? 31 : null);
  }
});

test("after Play Together a baby can search again only after the full wait, including time away", () => {
  const {baby, state} = seekingBaby([0, 0, 0, 0], {concept: 31, resumeRhythms: {search: 1679}});
  const heard = () => baby.binding.pushed({event: 13, at: [430, 320], sprite: {kind: 5}});
  // With 1,679 updates behind it, even the higher urgency draw leaves the search below 100.
  baby.words.push(4);
  heard();
  assert.deepEqual(baby.words, []);
  assert.deepEqual(state.dramaFive, [-1679]);
  state.awayTicks++;
  baby.words.push(0, 360, 0, ...Array(30).fill(0));
  heard();
  baby.update();
  assert.deepEqual(baby.resumes(), ["babble", "wantAndSeekSprite"]);
});

test("request timing counts a previous search even when the baby spent the wait off the floor", () => {
  const {baby, state} = seekingBaby([0, 196, 0, 0], {concept: 31});
  state.dramaFive.push(0);
  state.carriedTicks = state.developmentTicks = 1400;
  state.awayTicks = 280;
  baby.words.push(0, 360, 0, ...Array(30).fill(0));
  baby.binding.pushed({event: 13, at: [430, 320], sprite: {kind: 5}});
  baby.update();
  assert.deepEqual(baby.resumes(), ["babble", "wantAndSeekSprite"]);
  assert.deepEqual(state.dramaEight, [1681]);
});

test("the search for a want has a ten percent chance on an event and waits after a recent search", () => {
  const {baby, state} = seekingBaby([0, 196, 0, 0], {concept: 31});
  const heard = () => baby.binding.pushed({event: 13, at: [430, 320], sprite: {kind: 5}});
  state.dramaFive.push(0);
  baby.words.push(0); // The urgency draw sees the recent search.
  heard();
  assert.deepEqual(baby.words, []);
  state.ticks = state.developmentTicks = 120 * 14;
  baby.words.push(0, 356); // At the boundary the urgency is 100 but 89 percent still fails.
  heard();
  assert.deepEqual(baby.words, []);
  baby.words.push(0, 360, 0, ...Array(30).fill(0));
  heard();
  baby.update();
  assert.deepEqual(baby.resumes(), ["babble", "wantAndSeekSprite"]);
});

test("a search on the tenth update finds the nearer ball and switches to play", () => {
  const toys = [movableToy(750, 650), movableToy(500, 690)];
  for (const [i, toy] of toys.entries()) Object.assign(toy, {id: "ball-" + i, dataset: {...toy.dataset, toyKind: "star-ball"}});
  // The ordinary toy search picks the distant ball. Draw 503 chooses to seek a want instead.
  const {baby, state} = seekingBaby([0, 0, 0, 200, 2012, ...Array(300).fill(200)], {concept: 88, toys});
  baby.updates(9);
  assert.deepEqual(baby.resumes(), ["wantAndSeekSprite"]);
  baby.update();
  assert.deepEqual(state.dramaFive, [10]);
  assert.deepEqual(baby.resumes(), ["wantAndSeekSprite", "playWithSprite"]);
  baby.updates(10);
  assert.deepEqual(baby.sent("toy-baby-hold"), [{toy: toys[1].id}]);
  assert.equal(state.want, null);
});

test("the tenth update finds a requested ball in the hand and keeps only that grip", () => {
  for (const next of ["hold", "drop", "grab again", "put away"]) {
    const ball = movableToy(500, 690), toys = [movableToy(750, 650), ball];
    for (const [i, toy] of toys.entries()) {
      toy.id = "ball-" + i;
      toy.dataset.toyKind = "star-ball";
    }
    const {baby, state} = seekingBaby([0, 0, 0, 200, 2012, ...Array(300).fill(200)], {concept: 88, toys});
    baby.updates(9);
    assert.deepEqual(baby.resumes(), ["wantAndSeekSprite"]);
    // The baby searches before the next offer check. The nearer copy is still in the hand.
    baby.nodes[ball.id] = ball;
    baby.handTakes(ball.id);
    ball.babyzGrip = {held: true};
    baby.update();
    assert.deepEqual(state.dramaFive, [10]);
    assert.deepEqual(baby.resumes(), ["wantAndSeekSprite", "playWithSprite"]);
    if (next !== "hold") {
      ball.babyzGrip.held = false;
      delete ball.babyzGrip;
      delete baby.scene.dataset.heldToy;
      if (next === "grab again") {
        baby.handTakes(ball.id);
        ball.babyzGrip = {held: true};
      } else if (next === "put away") toys.pop();
    }
    baby.updates(10);
    if (next === "hold" || next === "drop") {
      assert.deepEqual(baby.sent("toy-baby-hold"), [{toy: ball.id, ...(next === "hold" && {offered: true})}], next);
      assert.equal(state.want, null);
    } else {
      for (const name of ["toy-baby-hold", "toy-used", "toy-swat"]) assert.deepEqual(baby.sent(name), [], next);
      assert.equal(state.want.concept, 88);
    }
  }
});

test("a baby asking for milk or a spoonful can take the same free grip from the hand", () => {
  for (const [kind, concept] of [["bottle", 108], ["spoon", 111]]) {
    for (const change of ["hold", "feeding", "grab again"]) {
      const {baby, state} = seekingBaby(Array(300).fill(1804), {concept});
      baby.updates(9);
      assert.deepEqual(baby.resumes(), ["wantAndSeekSprite"]);
      // The tenth update checks the room before the ordinary offer test.
      const tool = kitchenGift(kind, {held: "true", hand: "500,690"});
      tool.babyzGrip = {held: change !== "feeding"};
      showFeedingObjects(baby, tool);
      baby.handTakes(tool.id);
      baby.words.fill(200);
      baby.update();
      if (change === "feeding") {
        assert.deepEqual(state.dramaFive, []);
        assert.deepEqual(baby.resumes(), ["wantAndSeekSprite"]);
        assert.equal(state.want.concept, concept);
        continue;
      }
      assert.deepEqual(state.dramaFive, [10]);
      assert.deepEqual(baby.resumes(), ["wantAndSeekSprite", "playWithSprite"]);
      if (change === "grab again") {
        tool.babyzGrip.held = false;
        tool.babyzGrip = {held: true};
      }
      baby.updates(10);
      if (change === "hold") {
        assert.deepEqual(baby.sent("toy-baby-hold"), [{toy: tool.id, offered: true}]);
        assert.equal(state.want, null);
      } else {
        assert.deepEqual(baby.sent("toy-baby-hold"), []);
        assert.deepEqual(baby.sent("toy-used"), []);
        assert.equal(baby.scene.dataset.heldToy, tool.id);
        assert.equal(state.want.concept, concept);
      }
    }
  }
});

function playmateWithBottle() {
  const bottle = kitchenGift("bottle");
  const {left} = giftPair({foods: [bottle], carry: true, stage: 1, prefix: "playmate1-"});
  for (let i = 0; i < 32 && !left.heldBall(); ++i) left.update();
  assert.equal(left.heldBall(), "119");
  // The bottle listener records the holder while the gift is being carried.
  bottle.dataset.babyHolder = "main";
  return {holder: left, bottle};
}

function lookingForMilk() {
  const {holder: left, bottle} = playmateWithBottle();
  const {baby, state} = seekingBaby(Array(300).fill(1804), {concept: 108, shared: left});
  // Otherwise the giver can spot the newcomer and interrupt the walk with an introduction.
  left.state.attention.noticed.set(baby.room, Infinity);
  showFeedingObjects(baby, bottle);
  baby.updates(9);
  assert.deepEqual(baby.resumes(), ["wantAndSeekSprite"]);
  return {holder: left, bottle, baby, state};
}

test("a baby asking for milk approaches a playmate's bottle once and leaves it in their hand", () => {
  for (const draw of [0, 200]) {
    const {holder, baby, state} = lookingForMilk();
    // Select a swat or a pickup after the match.
    baby.words.fill(draw);
    baby.update();
    assert.deepEqual(state.dramaFive, [10]);
    // At arm's length the attempt can finish and start Babble in the same update.
    assert.deepEqual(baby.resumes().slice(0, 2), ["wantAndSeekSprite", "playWithSprite"]);
    baby.updates(60);
    assert.equal(baby.resumes().filter(goal => goal === "playWithSprite").length, 1);
    for (const event of ["toy-baby-hold", "toy-swat", "toy-used"]) assert.deepEqual(baby.sent(event), []);
    assert.equal(holder.heldBall(), "119");
    assert.equal(state.want?.concept, 108);
  }
});

test("a baby can pick up the bottle a playmate puts down during the approach", () => {
  const {holder, bottle, baby, state} = lookingForMilk();
  // Keep the bottle straight in front of the baby, initially outside its 50-pixel reach.
  bottle.setAttribute("transform", "translate(500 740)");
  baby.update();
  assert.equal(baby.resumes().at(-1), "playWithSprite");
  for (let i = 0; i < 40 && !holder.sent("toy-baby-drop").length; ++i) holder.update();
  assert.deepEqual(holder.sent("toy-baby-drop"), [{toy: bottle.id}]);
  delete bottle.dataset.babyHolder;
  bottle.setAttribute("transform", "translate(500 690)");
  const shown = [];
  for (let i = 0; i < 40 && !baby.heldBall(); ++i) shown.push(...baby.update());
  assert.deepEqual(baby.sent("toy-baby-hold"), [{toy: bottle.id}], [baby.resumes(), baby.at(), shown].join(" "));
  assert.equal(state.want, null);
});

test("a loose bottle wins a tie with one a playmate holds", () => {
  const {bottle, baby} = lookingForMilk();
  const loose = kitchenGift("bottle");
  loose.id = "loose-bottle";
  bottle.setAttribute("transform", loose.getAttribute("transform"));
  showFeedingObjects(baby, bottle, loose);
  baby.updates(11);
  assert.deepEqual(baby.sent("toy-baby-hold"), [{toy: loose.id}]);
});

test("a bottle that leaves with a playmate is no longer a match for milk", () => {
  const {holder, baby, state} = lookingForMilk();
  holder.room.setAttribute("display", "none");
  baby.update();
  assert.deepEqual(state.dramaFive, []);
  assert.deepEqual(baby.resumes(), ["wantAndSeekSprite"]);
});

function lookingAround({foods, visitors, shared, toys} = {}) {
  // The playmate's doll also draws for the shelf and the ordinary toy. Draw 251 starts Look Around.
  const baby = idleBaby({entry: "24,24", crawl: true, live: true, spins: true, walk: true, play: true, hold: true,
                         toys, shared, prefix: shared ? "playmate2-" : "",
                         words: [0, ...(shared ? [0, 0] : []), 1004, ...Array(300).fill(0)]});
  if (foods) showFeedingObjects(baby, ...foods);
  if (visitors) showVisitors(baby, visitors);
  baby.moveTo(500, 650);
  baby.entered();
  assert.deepEqual(baby.resumes(), ["lookAroundAtToys"]);
  return baby;
}

test("Look Around skips Milk Bottles in the chest, tray and tub and leads to a loose bottle", () => {
  const bottle = kitchenGift("bottle"), stored = kitchenGift("bottle", {chestSlot: "0"});
  const tray = kitchenGift("bottle", {chairSlot: "0"}), floating = kitchenGift("bottle", {tubSlot: "1"});
  stored.id = "stored";
  tray.id = "tray";
  floating.id = "floating";
  stored.setAttribute("transform", "translate(250 690)");
  tray.setAttribute("transform", "translate(850 690)");
  floating.setAttribute("transform", "translate(400 690)");
  const ball = movableToy(600, 690);
  ball.dataset.chairSlot = "4";
  const baby = lookingAround({foods: [stored, tray, floating, bottle], toys: [ball]});
  assert.deepEqual(baby.looks().at(-1), ["follow", [500, 690]]);
  baby.update();
  baby.words.fill(396);
  baby.updates(12);
  assert.deepEqual(baby.sent("toy-baby-hold"), [{toy: bottle.id}]);
});

function glanceAtHeldDoll({speech = false, secondToy = false} = {}) {
  // The first baby has picked up the doll for the second. A third baby notices it.
  const {left, right} = giftPair({sizes: secondToy ? [40, 75] : [40], carry: true, stage: 1, prefix: "playmate1-"});
  for (let i = 0; i < 32 && !left.heldBall(); i++) left.update();
  assert.equal(left.heldBall(), "119");
  const doll = left.nodes["toy-40"], ball = left.nodes["toy-75"];
  Object.assign(doll.dataset, {babyHolder: "main", toyClass: "10023"});
  doll.setAttribute("transform", ball ? "translate(500 740)" : "translate(500 690)");
  if (ball) {
    Object.assign(ball.dataset, {toyKind: "star-ball", toyClass: "10003"});
    ball.setAttribute("transform", "translate(500 690)");
  }
  const state = unmindful(speech ? poopState(null, {development: "0,7,0,0"}, lesson)
                                : createBabyState({getElementById: () => null}, () => 0, () => null));
  const baby = idleBaby({state, shared: left, prefix: "playmate2-", voice: speech, investigate: true, glance: true,
                         entry: "24,24", sit: 3, crawl: true, live: true, spins: true, walk: true,
                         play: true, hold: true, words: Array(600).fill(80)});
  for (const partner of [left, right]) state.attention.noticed.set(partner.room, Infinity);
  baby.nodes[doll.id] = doll;
  baby.moveTo(500, 650);
  baby.entered();
  // A page with speech also runs the entry follow-up before the first babble.
  if (speech) for (let i = 0; i < 15 && !baby.resumes().length; i++) baby.update();
  assert.deepEqual(baby.resumes(), ["babble"]);
  if (speech) {
    state.voice.wait = 100;
    state.voice.words.concepts.get(93).alternatives[0].strength = 75;
    state.spriteAssociations.set(10023, 0);
  }
  state.ticks = 40;
  return {baby, giver: left, doll, ball};
}

test("a 42-update glance can name a doll a playmate is holding", () => {
  const {baby, giver, doll} = glanceAtHeldDoll({speech: true});
  baby.words.fill(29 * 4);
  baby.update();
  assert.equal(baby.state.attention.noticed.has(doll), false);
  baby.update();
  assert.equal(baby.state.attention.to, doll);
  assert.equal(baby.state.voice.token, 27);
  assert.deepEqual(baby.state.voice.remaining, [126]);
  assert.deepEqual(baby.sent("word-strength"), []);
  assert.equal(giver.heldBall(), "119");
});

test("a 42-update glance can start a conversation about a playmate's doll", () => {
  const {baby, giver} = glanceAtHeldDoll({speech: true});
  // Ninety passes the event 19 talk check and draws the topic after ordinary play.
  baby.words.fill(360);
  baby.updates(2);
  assert.equal(baby.resumes().at(-1), "talkAboutSprite");
  assert.deepEqual(baby.sent("toy-baby-hold"), []);
  assert.equal(giver.heldBall(), "119");
});

test("a newborn can watch a playmate's doll and learn its class while the playmate stays", () => {
  for (const leaves of [false, true]) {
    const {baby, giver, doll} = glanceAtHeldDoll();
    baby.updates(2);
    assert.equal(baby.state.attention.to, doll);
    // Let the first babble end. At 90 the investigation starts with an approach.
    baby.state.ticks = baby.state.developmentTicks = 70;
    baby.words.fill(360);
    for (let i = 0; i < 6 && baby.resumes().length === 1; i++) baby.update();
    assert.equal(baby.resumes()[1], "investigateSprite");
    // Zero would skip the watch for a small loose toy. The other baby still has it.
    baby.words.fill(0);
    for (let i = 0; i < 20 && baby.state.action !== 49; i++) baby.update();
    assert.equal(baby.state.action, 49);
    assert.equal(baby.state.spriteAssociations.size, 0);
    if (leaves) giver.room.setAttribute("display", "none");
    baby.updates(15);
    assert.equal(baby.state.spriteAssociations.get(10023), leaves ? undefined : 0);
    assert.deepEqual(baby.sent("toy-baby-hold"), []);
    assert.equal(giver.heldBall(), "119");
  }
});

test("a glance after landing prefers a wanted doll in a playmate's hand to a loose ball", () => {
  for (const wants of [false, true]) {
    const {baby, giver, ball, doll} = glanceAtHeldDoll({secondToy: true});
    if (wants) baby.state.want = {concept: 93, strength: 50, start: 0};
    baby.state.attention.dropped = true;
    baby.update();
    assert.equal(baby.state.attention.to, wants ? doll : ball);
    assert.equal(baby.resumes().at(-1), "playWithSprite");
    assert.equal(giver.heldBall(), "119");
  }
});

test("a glance after landing can lead to a pickup when the playmate puts the doll down", () => {
  const {baby, giver, doll} = glanceAtHeldDoll();
  // An introduction from the giver would interrupt the approach with a greeting.
  giver.state.attention.noticed.set(baby.room, Infinity);
  doll.setAttribute("transform", "translate(500 740)");
  baby.state.attention.dropped = true;
  baby.update();
  assert.equal(baby.resumes().at(-1), "playWithSprite");
  assert.deepEqual(baby.sent("toy-baby-hold"), []);
  assert.equal(giver.heldBall(), "119");
  finishGiving(giver, baby, doll);
});

test("Look Around tracks a doll moving in a playmate's hand without taking it", () => {
  const {left} = giftPair({sizes: [40], carry: true, stage: 1, prefix: "playmate1-"});
  for (let i = 0; i < 32 && !left.heldBall(); ++i) left.update();
  const doll = left.nodes["toy-40"];
  doll.dataset.babyHolder = "main";
  const baby = lookingAround({shared: left});
  doll.setAttribute("transform", "translate(585 710)");
  assert.deepEqual(baby.looks().at(-1), ["follow", [585, 710]]);
  baby.updates(20);
  assert.deepEqual(baby.sent("toy-baby-hold"), []);
  assert.ok(baby.resumes().includes("playWithSprite"));
  assert.equal(left.heldBall(), "119");
});

test("Look Around follows a visiting butterfly or bunny and only starts a chase if it stays", () => {
  for (const concept of [101, 102]) {
    for (const leaves of [false, true]) {
      const visitor = roomVisitor(concept, [580, 650, 600, 670]);
      const baby = lookingAround({visitors: [visitor]});
      visitor.rect = [710, 680, 730, 700];
      assert.deepEqual(baby.looks().at(-1), ["follow", [720, 690]]);
      baby.update();
      if (leaves) visitor.rect = null;
      baby.words.fill(396);
      baby.update();
      assert.equal(baby.resumes().includes("chaseSprite"), !leaves, baby.resumes().join(", "));
    }
  }
});

// State 28 watches the first toy, then picks the second for event 21. Word 1004 starts
// the look after the ordinary toy search. Word 0 ends the look, 4 selects the toy,
// then the next search draws Babble and a phoneme before HandleEvents gets a turn.
function afterLookingAround(toy, sleep = false) {
  const toys = [movableToy(800, 650), toy];
  const baby = idleBaby({toys, entry: "24,24", crawl: true, live: true, spins: true, walk: true,
                         sleep, stored: sleep ? {energy: "50"} : null,
                         play: true, hold: true, words: [0, 0, 0, 1004, 0, 4, 0, 0, 0, 0, 0]});
  baby.moveTo(500, 650);
  baby.entered();
  assert.deepEqual(baby.resumes(), ["lookAroundAtToys"]);
  baby.update();
  assert.deepEqual(baby.resumes(), ["lookAroundAtToys", "babble"]);
  assert.deepEqual(baby.words, []);
  return {baby, toys};
}

test("a tired baby can start to settle on the floor after spotting a pillow", () => {
  const pillow = movableToy(550, 665, 100);
  pillow.id = pillow.dataset.toyKind = "white-pillow";
  const {baby} = afterLookingAround(pillow, true);
  // The next update processes the baby's event 21. Word 396 fails the low energy
  // test for play. The biorhythm block is absent from this page.
  baby.nodes["babyz-storage"].dataset.energy = "9";
  baby.words.push(...Array(20).fill(396));
  assert.deepEqual(baby.update(), ["crib-sit-0"]);
  assert.deepEqual(baby.resumes(), ["lookAroundAtToys", "babble", "sleep"]);
  assert.deepEqual(baby.sent("toy-baby-hold"), []);
});

test("the chest can interrupt settling after the baby noticed that particular soft toy", () => {
  const toy = movableToy(550, 665, 40);
  toy.id = toy.dataset.toyKind = "teddy-bear";
  const {baby, toys} = afterLookingAround(toy, true);
  baby.nodes["babyz-storage"].dataset.energy = "9";
  baby.words.push(...Array(100).fill(396));
  baby.update();
  assert.equal(baby.resumes().at(-1), "sleep");
  toys.pop();
  toy.dataset.chestSlot = "0";
  baby.words.fill(0);
  baby.binding.pushed({event: 1, toy, fromHand: true});
  baby.update();
  assert.notEqual(baby.resumes().at(-1), "sleep");
  assert.deepEqual(baby.sent("toy-baby-hold"), []);
});

test("a newly noticed toy interrupts Babble on the next update and the baby picks it up", () => {
  const toy = movableToy(500, 690);
  toy.id = "second";
  const {baby} = afterLookingAround(toy);
  assert.deepEqual(baby.resumes(), ["lookAroundAtToys", "babble"]);
  baby.words.push(...Array(300).fill(396));
  baby.update();
  assert.deepEqual(baby.resumes(), ["lookAroundAtToys", "babble", "playWithSprite"]);
  for (let i = 0; i < 16 && !baby.sent("toy-baby-hold").length; i++) baby.update();
  assert.deepEqual(baby.sent("toy-baby-hold"), [{toy: toy.id}]);
});

test("the next update can start a chase of the chosen car only if it is still on the floor", () => {
  for (const where of ["floor", "removed", "hand"]) {
    const toy = movableToy(700, 650, 40);
    toy.id = toy.dataset.toyKind = "toy-car";
    const sprite = {type: 1, kind: 6, mouselike: 60, concept: 105, toy, rect: [690, 640, 710, 660]};
    toy.dispatchEvent = event => {
      assert.equal(event.type, "babyz-toy-sprite");
      event.detail.sprite = sprite;
    };
    const {baby, toys} = afterLookingAround(toy);
    if (where === "removed") toys.pop();
    if (where === "hand") baby.handTakes(toy.id);
    baby.words.push(...Array(100).fill(80));
    baby.update();
    assert.equal(baby.resumes().at(-1), where === "floor" ? "chaseSprite" : "babble", where);
    if (where === "floor") {
      baby.binding.pushed({event: 19, toy, sprite});
      baby.update();
      assert.equal(baby.resumes().filter(goal => goal === "chaseSprite").length, 1);
    }
  }
});

// The baby's voice (babyz/autonomous-play.md#the-babys-voice). Binding draws the talk wait, rand2(10, 30), 10 for word
// 0, then the baby's own sound, action 25 for word 0, and the draw of DumbDownVocalization. The entry's follow-up plays
// action 2 rand2(0, 2) times, none for word 0, then action 66, whose first script (word 0) pushes action 23 on the
// layer with its first script (word 0), and action 2 once more.
function voicedBaby() {
  const baby = idleBaby({voice: true, entry: "24,24", words: [0, 0, 0]});
  assert.deepEqual(baby.words, []);
  baby.words.push(0, 0, 0);
  assert.deepEqual(baby.entered(), ["idle-sit-0"]);
  assert.deepEqual(baby.words, []);
  assert.deepEqual(baby.voices(), []);
  return baby;
}

test("a house baby uses its own voice's script, mouth frames and sound list for the same greeting", () => {
  for (const [loadType, expected] of [["1", "23a"], ["2", "SH:118"], ["3", "CR:122"],
                                      ["0", "23a"], ["2", "23a"]]) {
    const state = poopState(null, {loadType});
    const baby = idleBaby({state, voice: true, entry: "24,24", words: [0, 0, 0]});
    // The last case is a page without an SH child script. Keep the prepared voice on that page.
    if (loadType !== "2" || expected !== "23a") {
      baby.nodes["layered-SH-23"] = {dataset: {frames: "3,1", voice: "", poses: "10:10,11,12;9:9"},
        children: [{dataset: {layerFrame: "2", sound: "SH:118", script: "0"}}]};
    }
    baby.nodes["layered-CR-23"] = {dataset: {frames: "2,1", voice: "", poses: "20:21,22;9:9"},
      children: [{dataset: {layerFrame: "0", sound: "CR:122", script: "0"}}]};
    assert.deepEqual(baby.entered(), ["idle-sit-0"]);
    assert.deepEqual(baby.words, []);
    const at = expected === "SH:118" ? 2 : expected === "CR:122" ? 0 : 1;
    assert.deepEqual(state.layer.pairs, at === 2 ? [null, "10:11", "10:12"] : at === 0 ? ["20:21", "20:22"] : []);
    for (let frame = 0; frame < at; ++frame) {
      assert.deepEqual(baby.voices(), []);
      baby.words.push(1004, 0, 0);
      baby.update();
    }
    assert.deepEqual(baby.voices(), [expected]);
  }
});

test("the entry's follow-up says action 66's sound, and the baby says its own sound when its talk wait runs out", () => {
  const baby = voicedBaby();
  // The layer's second frame says the sound. The follow-up has played, so LookAroundAtToys (word 1004) starts in a room
  // without toys and looks at a random point (words 0 and 0) in each update. It leaves the baby free to talk, and the
  // talk wait counts down.
  for (let update = 1; update <= 11; update++) {
    // The first turn still belongs to the entry. After ten free turns word 12 misses percentChance(3).
    if (update === 11) baby.words.push(12);
    baby.words.push(1004, 0, 0);
    assert.deepEqual(baby.update(), ["idle-sit-0"]);
    assert.deepEqual(baby.words, []);
    assert.deepEqual(baby.voices(), update === 1 ? ["23a"] : []);
  }
  // The next update says it with action 25's second script (word 4), whose sound comes before its first frame, and the
  // wait starts again at rand2(20, 50) after a percentChance(80) that word 0 passes.
  baby.words.push(4, 0, 0, 1004, 0, 0);
  assert.deepEqual(baby.update(), ["idle-sit-0"]);
  assert.deepEqual(baby.words, []);
  assert.deepEqual(baby.voices(), ["25b"]);
});

test("the follow-up's other scripts play action 46 or 390 behind their transitions, and the first goal follows", () => {
  // Binding draws the talk wait and the baby's own sound (words 0, 0 and 0). Word 4 takes the follow-up's second
  // script. Its rand2(0, 1) gives 1 for word 4, so action 25 goes on the layer with its first script (word 0), action
  // 2 plays no time (word 0), action 66's first script (word 0) puts action 23 on the layer after action 25's frames
  // (word 0), and word 4 takes action 46's second script, which plays from the entry's state 24 behind transitions 24
  // to 3 and 3 to 13.
  const baby = idleBaby({voice: true, followUps: true, entry: "24,24", words: [0, 0, 0, 4, 4, 0, 0, 0, 0, 4]});
  assert.deepEqual(baby.entered(), ["reach-24-3-0"]);
  assert.deepEqual(baby.words, []);
  // The layer's second frame says action 25's sound, and its fourth, the second of action 23's, says action 23's.
  assert.deepEqual(baby.update(), ["follow-3-13-0"]);
  assert.deepEqual(baby.voices(), ["25a"]);
  assert.deepEqual(baby.updates(2), [["follow-46-1-0"], ["follow-46-1-1"]]);
  assert.deepEqual(baby.voices(), ["23a"]);
  // Action 2 follows from state 13 behind transition 13 to 3 and with transition 3 to 24 in the "planner-" frames.
  assert.deepEqual(baby.updates(3), [["follow-13-3-0"], ["planner-0"], ["planner-1"]]);
  assert.deepEqual(baby.resumes(), []);
  // The update whose pop finds the follow-up at its end ends plan 10, and LookAroundAtToys (word 1004) in a room
  // without toys looks at a random point (words 0 and 0) and plays action 2 in state 24.
  baby.words.push(1004, 0, 0);
  assert.deepEqual(baby.update(), ["idle-sit-0"]);
  assert.deepEqual(baby.resumes(), ["lookAroundAtToys"]);
  assert.deepEqual(baby.words, []);
  assert.deepEqual(baby.voices(), []);
  // Word 8 takes the third script. Its rand2(0, 1) gives 0 for word 0, which puts nothing on the layer, and word 0
  // takes action 390's first script, which plays in state 3 behind transition 24 to 3. Action 2 then follows with
  // transition 3 to 24.
  const other = idleBaby({voice: true, followUps: true, entry: "24,24", words: [0, 0, 0, 8, 0, 0, 0, 0, 0]});
  assert.deepEqual(other.entered(), ["reach-24-3-0"]);
  assert.deepEqual(other.words, []);
  assert.deepEqual(other.updates(3), [["follow-390-0-0"], ["planner-0"], ["planner-1"]]);
  other.words.push(1004, 0, 0);
  assert.deepEqual(other.update(), ["idle-sit-0"]);
  assert.deepEqual(other.resumes(), ["lookAroundAtToys"]);
});

test("Babble's vocalization says the babble's action of its phoneme on the layer", () => {
  const baby = voicedBaby();
  // Babble (word 0) draws phoneme 0, whose action is 27, and turns talking off.
  baby.words.push(0, 0);
  assert.deepEqual(baby.update(), ["idle-sit-0"]);
  assert.deepEqual(baby.voices(), ["23a"]);
  // Its wait has run out, and word 0 passes the 5 percent: the babble's vocalization waits to be said, with the draw of
  // DumbDownVocalization. The state has missed this update's voice turn.
  baby.words.push(0, 0);
  assert.deepEqual(baby.update(), ["idle-sit-0"]);
  assert.deepEqual([baby.words, baby.voices()], [[], []]);
  // The free layer now takes action 27's first script (word 0) and the talk wait starts again (words 0 and 0).
  baby.words.push(0, 0, 0);
  assert.deepEqual(baby.update(), ["idle-sit-0"]);
  assert.deepEqual(baby.words, []);
  assert.deepEqual(baby.voices(), []);
  assert.deepEqual(baby.update(), ["idle-sit-0"]);
  assert.deepEqual(baby.voices(), ["27a"]);
});

test("praise makes the baby giggle while it may look around, and a no says sound 112 where goal 28 may not start", () => {
  const baby = idleBaby({voice: true, entry: "24,24", words: [0, 0, 0]});
  // Before the baby is on the floor it does not react. During the entry's goal 8, whose step 4 turned the look off,
  // praise only soothes it, and a no only draws: up to the second no a percentChance(90), which word 0 passes, and
  // rand2(3, 5) for an emotion (word 0).
  baby.hear(3);
  baby.words.push(0, 0, 0);
  baby.entered();
  baby.hear(3);
  baby.words.push(0, 0);
  baby.hear(4);
  assert.deepEqual(baby.words, []);
  baby.words.push(0, 0);
  baby.update();
  assert.deepEqual(baby.voices(), ["23a"]);
  // During Babble praise draws a giggle, action 26 for word 12.
  baby.words.push(12);
  baby.hear(3);
  assert.deepEqual(baby.words, []);
  // Babble's 5 percent fails for word 20, and the free layer says the giggle with action 26's second script (word 4).
  baby.words.push(4, 0, 0, 20);
  baby.update();
  assert.deepEqual(baby.words, []);
  assert.deepEqual(baby.voices(), ["26b"]);
  // A baby more than 20 pixels past the room's right edge may start no goal, so a no asks for sound type 20, action
  // 112. Its first frame can play only after the giggle finishes. The second no
  // passes the percentChance(90) for word 0 and only draws rand2(3, 5) (word 0).
  baby.moveTo(1100, 300);
  baby.words.push(0, 0);
  baby.hear(4);
  baby.words.push(20); // Finish the giggle. Babble's five percent chance fails.
  baby.update();
  assert.deepEqual(baby.words, []);
  assert.deepEqual(baby.voices(), []);
  baby.words.push(0, 0, 0, 20);
  baby.update();
  assert.deepEqual(baby.voices(), []);
  baby.words.push(20);
  baby.update();
  assert.deepEqual(baby.voices(), ["112a"]);
  assert.deepEqual(baby.words, []);
  assert.deepEqual(baby.stages(), []);
});

const lessonTones = JSON.stringify([[27, 28, 29, 30, 31, 33], [120, 126, 132, 138, 144, 150]]);
const lesson = {concepts: [{concept: 93, entries: [
  {words: [[0, "ball"]], talk: [[0, [0, 1]]]}, {words: [[1, "bounce"]], talk: [[1, [1]]]},
]}]};

function glanceAtDoll(strength) {
  const state = unmindful(poopState(null, {development: "0,7,0,0"}, lesson));
  const toy = movableToy(545, 650);
  toy.dataset.toyKind = "pink-rag-doll";
  const baby = idleBaby({state, voice: true, toys: [toy], crawl: true, live: true, glance: true, words: [80, 80]});
  state.voice.words.concepts.get(93).alternatives[0].strength = strength;
  baby.press();
  baby.pointer("pointermove", 500, 590);
  baby.pointer("pointerup", 500, 590);
  state.voice.wait = 100;
  return {baby, state, toy};
}

test("a glance can name a familiar toy at 29 percent without a talk goal or a lesson", () => {
  for (const [strength, chance, speaks] of [[75, 29, true], [75, 30, false], [74, 29, false]]) {
    const {baby, state, toy} = glanceAtDoll(strength);
    // Draw the span, then the chance for a known word, and for a hit the token and tone, then the wait.
    baby.words.push(0);
    if (strength === 75) baby.words.push(chance * 4);
    if (speaks) baby.words.push(80, 80);
    baby.words.push(4);
    baby.update();
    assert.equal(state.attention.to, toy);
    assert.equal(state.voice.token, speaks ? 27 : -1);
    if (speaks) {
      assert.deepEqual(state.voice.remaining, [126]);
      assert.equal(state.voice.drama, -1);
    }
    assert.deepEqual([state.attention.wait, baby.words], [70, []]);
    assert.deepEqual(baby.sent("word-strength"), []);
    assert.ok(!baby.resumes().includes("talkAboutSprite"));
  }
});

test("a glance leaves a waiting syllable alone and skips the tone draw", () => {
  const {baby, state, toy} = glanceAtDoll(75);
  Object.assign(state.voice, {token: 22, drama: 1, remaining: [25]});
  // Script for 22, span, 29 percent, token, wait.
  baby.words.push(0, 0, 116, 80, 4);
  baby.update();
  assert.equal(state.attention.to, toy);
  assert.deepEqual([state.voice.token, state.voice.drama], [25, 1]);
  assert.deepEqual([state.attention.wait, baby.words], [70, []]);
});

function dollGlance(stage, held) {
  const toys = [];
  const baby = idleBaby({voice: true, entry: "24,24", sit: 3, words: Array(2000).fill(180), toys, dictionary: lesson,
                         stored: {development: "0," + stage + ",0,0", dislikedToys: "93"},
                         glance: true, crawl: true, live: true, spins: true, walk: true, play: true, hold: true});
  baby.moveTo(500, 640);
  baby.entered();
  baby.updates(14);
  const toy = movableToy(610, 640);
  toy.dataset.toyKind = "pink-rag-doll";
  baby.nodes[toy.id] = toy;
  toys.push(toy);
  if (held) baby.handTakes(toy.id);
  // The hand's event 20 takes a draw of 45. A floor glance at update 42 needs
  // the extra 90 percent draw first. Both values pass the play share of 26.
  else baby.words.fill(360);
  for (let i = 0; i < 70 && !baby.resumes().includes("talkAboutSprite"); i++) baby.update();
  return baby;
}

test("talking about a toy in the hand uses the remembered word in the disliked tone without training", () => {
  const baby = dollGlance(7, true);
  assert.equal(baby.resumes().at(-1), "talkAboutSprite", baby.resumes().join(", "));
  baby.voices();
  baby.words.fill(0);
  baby.updates(15);
  assert.match(baby.voices().join(","), /27a,138a/);
  assert.deepEqual(baby.sent("word-strength"), []);
  assert.ok(!dollGlance(0, true).resumes().includes("talkAboutSprite"));
});

test("talking about a toy on the floor can follow the regular 42-update glance", () => {
  const baby = dollGlance(7, false);
  assert.equal(baby.resumes().at(-1), "talkAboutSprite", baby.resumes().join(", "));
  assert.ok(!dollGlance(0, false).resumes().includes("talkAboutSprite"));
});

function listeningBaby(stage = 0) {
  const baby = idleBaby({voice: true, entry: "24,24", words: Array(1000).fill(0),
                         stored: {development: "0," + stage + ",0,0"}, dictionary: lesson});
  baby.entered();
  baby.updates(4);
  baby.voices();
  return baby;
}

test("a first word can advance speech and only the next phrase trains its pronunciation", () => {
  const baby = listeningBaby();
  baby.hear(93, 1);
  baby.updates(5);
  assert.equal(baby.resumes().at(-1), "reactToSound");
  assert.deepEqual(baby.sent("development").map(event => event.stages), [[0, 1, 0, 0]]);
  assert.deepEqual(baby.sent("word-strength"), []);
  assert.ok(baby.voices().includes("120a"));
  baby.hear(93, 1);
  baby.updates(5);
  assert.deepEqual(baby.sent("word-strength"), [{changes: [
    {id: 0, phonemes: [0, 1], strength: 45}, {id: 1, phonemes: [1], strength: 40},
  ]}]);
  assert.deepEqual(baby.voices(), []);
});

test("an older baby says two syllables on consecutive free voice layers", () => {
  const baby = listeningBaby(7);
  baby.words.fill(180);
  baby.hear(93, 0);
  baby.updates(12);
  // Each variant draw picks the second recording (180 >> 2 is odd).
  assert.deepEqual(baby.voices(), ["27b", "126b"]);
});

test("a microphone or Teach with toy starts a lesson only for a matching room toy", () => {
  for (const [mic, kind, expected, teach] of [
    ["on", "pink-rag-doll", "teach"], ["on", "teddy-bear", "reactToSound"],
    ["off", "pink-rag-doll", "reactToSound"], ["off", "pink-rag-doll", "teach", true],
    ["off", "teddy-bear", "reactToSound", true],
  ]) {
    const toys = [];
    const baby = idleBaby({voice: true, entry: "24,24", sit: 3, words: Array(2000).fill(180),
                           stored: {development: "1,7,0,1"}, dictionary: lesson, toys,
                           crawl: true, live: true, spins: true, walk: true, play: true, hold: true});
    baby.nodes["babyz-say"] = {dataset: {mic}};
    baby.moveTo(500, 650);
    baby.entered();
    baby.updates(5);
    const toy = movableToy(500, 666);
    toy.dataset.toyKind = kind;
    toys.push(toy);
    const status = baby.nodes["babyz-lesson"] = {};
    baby.hear(93, 0, teach);
    baby.updates(12);
    if (teach) assert.match(status.textContent, expected === "teach" ? /Yes/ : /matching toy/);
    assert.ok(baby.resumes().includes(expected), baby.resumes().join(", "));
  }
});

function dollLesson() {
  const toys = [];
  const baby = idleBaby({voice: true, entry: "24,24", sit: 3, words: Array(1600).fill(180), dictionary: lessonFeedback,
                         stored: {development: "1,7,0,7"}, toys, crawl: true, live: true, spins: true,
                         walk: true, play: true, hold: true});
  baby.moveTo(500, 650);
  baby.entered();
  baby.updates(5);
  function addDoll(x, y) {
    const doll = movableToy(x, y, 40);
    doll.id = "doll-" + toys.length;
    doll.dataset.toyKind = "pink-rag-doll";
    baby.nodes[doll.id] = doll;
    toys.push(doll);
    return doll;
  }
  return {baby, addDoll, toys};
}

test("a lesson can begin with a doll in the hand beyond the offer distance and continue after release", () => {
  for (const mic of ["on", "off"]) {
    const {baby, addDoll} = dollLesson();
    const doll = addDoll(500, 735);
    baby.nodes["babyz-say"] = {dataset: {mic}};
    baby.handTakes(doll.id);
    baby.updates(7);
    baby.hear(93, 0, mic === "off");
    baby.update();
    assert.equal(baby.resumes().at(-1), "teach");
    // The same doll remains in the room when the player sets it down.
    doll.setAttribute("transform", "translate(500 666)");
    baby.handTakes("");
    baby.updates(45);
    assert.equal(baby.sent("lesson-turn").at(-1).turn, "ready");
    baby.hear(3, 2);
    baby.updates(10);
    assert.equal(baby.sent("word-strength").length, 1);
  }
});

test("the baby can play with the doll still in the hand after a lesson", () => {
  const {baby, addDoll} = dollLesson();
  // The ordinary offer check resumes once the baby stops listening.
  for (const node of Object.values(baby.nodes)) if (node.dataset?.hitBalls) node.dataset.headBall = "0,-10";
  const doll = addDoll(500, 690);
  baby.handTakes(doll.id);
  doll.babyzGrip = {held: true};
  baby.hear(93, 0, true);
  baby.updates(45);
  assert.equal(baby.sent("lesson-turn").at(-1).turn, "ready");
  // Hearing another baby's name ends the conversation. The second search
  // can still see the doll, so ordinary word repetition waits.
  baby.hear(2, 1000);
  for (let i = 0; i < 10 && baby.resumes().at(-1) === "teach"; i++) baby.update();
  assert.equal(baby.resumes().at(-1), "playWithSprite");
  assert.equal(baby.binding.hear(93, 1), "playing");
  for (let i = 0; i < 15 && !baby.sent("toy-baby-hold").length; i++) baby.update();
  assert.deepEqual(baby.sent("toy-baby-hold"), [{toy: doll.id, offered: true}]);
  assert.equal(baby.scene.dataset.heldToy, undefined);
});

test("a matching offer wins the lesson over a nearer doll, but a distant hand does not", () => {
  for (const near of [false, true]) {
    const {baby, addDoll, toys} = dollLesson();
    const held = addDoll(500, near ? 690 : 735);
    baby.handTakes(held.id);
    baby.updates(7);
    addDoll(500, 660);
    baby.hear(93, 0, true);
    baby.update();
    assert.equal(baby.resumes().at(-1), "teach");
    // Put the held copy away. The lesson keeps its first target even when
    // the remaining doll could stand in for it.
    baby.handTakes("");
    toys.shift();
    baby.updates(45);
    assert.equal(baby.sent("lesson-turn").at(-1).turn, near ? "" : "ready");
    assert.deepEqual(baby.sent("word-strength"), []);
  }
});

test("a chest drop ends the current lesson only for its own doll", () => {
  for (const same of [true, false]) {
    const {baby, addDoll, toys} = dollLesson();
    const doll = addDoll(500, 690);
    baby.hear(93, 0, true);
    baby.updates(45);
    assert.equal(baby.sent("lesson-turn").at(-1).turn, "ready");
    const other = addDoll(500, 700);
    const toy = same ? doll : other;
    baby.handTakes(toy.id);
    baby.binding.pushed({event: 1, toy, fromHand: true});
    toy.dataset.chestSlot = "1";
    toys.splice(toys.indexOf(toy), 1);
    baby.handTakes("");
    baby.update();
    assert.equal(baby.sent("lesson-turn").at(-1).turn, same ? "" : "ready");
    assert.deepEqual(baby.sent("word-strength"), []);
  }
});

test("a lesson checks the learner's own doll before starting one about a second copy", () => {
  for (const closer of [false, true]) {
    const {baby, addDoll} = dollLesson();
    const doll = addDoll(500, 690);
    baby.binding.pushed({event: 5, toy: doll, fromHand: true});
    for (let i = 0; i < 30 && !baby.heldBall(); i++) baby.update();
    assert.equal(baby.heldBall(), "119");
    assert.equal(baby.resumes().at(-1), "playWithSprite");
    doll.dataset.babyHolder = "main";
    doll.setAttribute("transform", heldPlace(baby));
    // The pick-up shifts the baby's origin. The hand is now 20 pixels above it.
    const [, x, y] = /^translate\((\S+) (\S+)\)$/.exec(baby.at()).map(Number);
    addDoll(x, y + (closer ? 10 : 60));
    // The same goal 23 target falls back to repeating the word. A nearer copy
    // on the floor still starts teaching, even with the first doll in hand.
    assert.equal(baby.binding.hear(93, 0, true), closer ? "teach" : "repeat");
  }
});

test("a lesson compares the learner's Milk Bottle or Spoon with loose and playmate copies", () => {
  for (const other of ["floor", "playmate"]) {
    for (const closer of [false, true]) {
      const peer = other === "playmate" ? playmateWithBottle() : null;
      // A cleared Spoon keeps the word of its last serving.
      const tool = peer ? kitchenGift("bottle") : kitchenGift("spoon", {food: "", foodConcept: "banana-food-jar", edible: "0"});
      const copy = peer?.bottle ?? kitchenGift("spoon");
      tool.id += "-learner";
      tool.dataset.toySize = "60";
      const [concept, word] = peer ? [108, "milk"] : [111, "banana"];
      const dictionary = {concepts: [{concept, entries: [{words: [[0, word]], talk: [[0, [0, 1]]]}]}]};
      const baby = idleBaby({voice: true, entry: "24,24", sit: 3, words: Array(1600).fill(180), dictionary,
                             stored: {development: "1,7,0,7"}, crawl: true, live: true, spins: true,
                             walk: true, play: true, hold: true, shared: peer?.holder, prefix: peer ? "playmate2-" : ""});
      baby.moveTo(500, 650);
      baby.entered();
      baby.updates(5);
      showFeedingObjects(baby, tool, copy);
      baby.binding.pushed({event: 5, toy: tool, fromHand: true});
      for (let i = 0; i < 30 && !baby.heldBall(); i++) baby.update();
      assert.deepEqual(baby.sent("toy-baby-hold"), [{toy: tool.id}], baby.resumes().join(", "));
      assert.equal(baby.resumes().at(-1), "playWithSprite");
      tool.dataset.babyHolder = peer ? "playmate2-" : "main";
      tool.setAttribute("transform", heldPlace(baby));
      const [, x, y] = /^translate\((\S+) (\S+)\)$/.exec(baby.at()).map(Number);
      copy.setAttribute("transform", `translate(${x} ${y + (closer ? 10 : 60)})`);
      assert.equal(baby.binding.hear(concept, 0, true), closer ? "teach" : "repeat", other);
      if (peer) assert.equal(peer.holder.heldBall(), "119");
    }
  }
});

test("a matching offered Milk Bottle wins a lesson over a closer Kitchen copy", () => {
  const baby = milkLesson("500,685");
  const offered = baby.nodes[baby.scene.dataset.heldToy];
  const loose = kitchenGift("bottle");
  loose.setAttribute("transform", "translate(500 640)");
  showFeedingObjects(baby, offered, loose);
  assert.equal(baby.binding.hear(108, 0), "teach");
  baby.updates(45);
  assert.equal(baby.sent("lesson-turn").at(-1).turn, "ready");
  baby.handTakes("");
  baby.updates(5);
  assert.equal(baby.sent("lesson-turn").at(-1).turn, "");
  assert.deepEqual(baby.sent("suckle-start"), []);
});

function showRecordCopies(baby, discs) {
  const query = baby.scene.querySelectorAll;
  baby.scene.querySelectorAll = selector => selector.includes("[data-record-layer] > [data-record]")
    ? discs : selector.includes("[data-record-player]") ? discs.filter(toy => toy.dataset.recordPlayer !== undefined)
      : query(selector);
  for (const toy of discs) baby.nodes[toy.id] = toy;
}

function looseRecord(id, x = 500, y = 720) {
  const disc = movableToy(x, y, 100);
  disc.id = id;
  disc.concept = 104;
  delete disc.dataset.toyKind;
  disc.dataset.record = "0";
  return disc;
}

test("a baby learns the class of a loose record and recognizes another song", () => {
  const baby = idleBaby({state: poopState(null), investigate: true, voice: true, crawl: true, live: true, spins: true,
                         walk: true, play: true, entry: "24,24", sit: 3, words: Array(400).fill(0)});
  baby.moveTo(500, 690);
  baby.entered();
  const learned = [], discs = [looseRecord("first"), looseRecord("second")];
  baby.state.rememberToy = id => learned.push([id, baby.state.spriteAssociations.get(id)]);
  discs.forEach((disc, index) => Object.assign(disc.dataset, {record: String(index), toyClass: "10063"}));
  showRecordCopies(baby, discs);
  baby.binding.pushed({event: 3, toy: discs[0], fromHand: true});
  baby.updates(12);
  assert.deepEqual(learned, [[10063, 0]], baby.resumes().join(", "));
  assert.ok(baby.resumes().includes("investigateSprite"));
  assert.equal(baby.sent("toy-swat")[0]?.toy, discs[0].id);
  discs.shift();
  baby.binding.pushed({event: 3, toy: discs[0], fromHand: true});
  baby.updates(12);
  assert.equal(baby.resumes().filter(goal => goal === "investigateSprite").length, 1);
  assert.deepEqual(learned, [[10063, 0]]);
  assert.deepEqual(baby.sent("toy-baby-hold"), []);
});

test("moving a silent Record Player can introduce it to a baby without a dance", () => {
  const toy = movableToy(-220, -130, 100);
  toy.id = "record-player";
  Object.assign(toy.dataset, {recordPlayer: "", toyClass: "10062", toyKind: "record-player", drawRect: "460,680,540,750"});
  const player = {type: 47, concept: 104, toy, rect: [460, 680, 540, 750], playing: () => false, style: () => null};
  toy.dispatchEvent = event => { if (event.type === "babyz-toy-sprite") event.detail.sprite = player; };
  const {baby, learned} = heldDiscovery(toy);
  showRecordCopies(baby, [toy]);
  baby.binding.pushed({event: 2, toy, fromHand: true});
  baby.updates(3);
  assert.deepEqual(learned, [10062]);
  assert.ok(baby.resumes().includes("investigateSprite"));
  assert.ok(!baby.resumes().includes("reactToMusic"));
  assert.equal(baby.scene.dataset.heldToy, toy.id);
});

function recordLesson(discs) {
  const dictionary = {concepts: [
    {concept: 104, entries: [{words: [[0, "music"], [1, "record"]], talk: [[0, [0, 1]]]}]},
    {concept: 3, entries: [{words: [[2, "yes"]], talk: []}]},
  ]};
  const baby = idleBaby({voice: true, entry: "24,24", sit: 3, words: Array(2000).fill(180), dictionary,
                         stored: {development: "1,7,0,1"}, greetings: true, crawl: true, live: true,
                         spins: true, walk: true, play: true, hold: true});
  baby.moveTo(500, 690);
  baby.entered();
  baby.updates(5);
  showRecordCopies(baby, discs);
  return {baby, dictionary};
}

test("a loose record can teach music away from the player to a baby missing that word", () => {
  const {baby, dictionary} = recordLesson([looseRecord("disc")]);
  baby.state.voice.words = speechMemory(dictionary, {wordStrengths: "[]"}, concept =>
    concept === 104 ? [[0, [0, 1], 0]] : null);
  assert.equal(baby.binding.hear(104, 1, true), "teach");
  baby.updates(45);
  assert.equal(baby.sent("new-word").length, 1);
  assert.deepEqual(baby.sent("lesson-turn").at(-1), {turn: "ready", word: "music"});
  baby.hear(3, 2);
  baby.updates(10);
  assert.deepEqual(baby.sent("word-strength"), [{changes: [{id: 0, phonemes: [0, 1], strength: 20}]}]);
});

test("a loose record lesson ends when that disc goes on the player even with another copy nearby", () => {
  const farther = looseRecord("other", 575), disc = looseRecord("near");
  const discs = [farther, disc];
  const {baby} = recordLesson(discs);
  baby.hear(104, 0, true);
  baby.updates(45);
  assert.equal(baby.sent("lesson-turn").at(-1).turn, "ready");
  discs.pop();
  baby.updates(5);
  assert.equal(baby.sent("lesson-turn").at(-1).turn, "");
  assert.deepEqual(baby.sent("word-strength"), []);
});

test("an offered loose record wins a music lesson over a nearer Record Player", () => {
  for (const offered of [false, true]) {
    const player = movableToy(-220, -130, 100), disc = looseRecord("disc", offered ? 500 : 700);
    player.id = "record-player";
    Object.assign(player.dataset, {recordPlayer: "", toyKind: "record-player", drawRect: "460,670,540,730"});
    const discs = [player, disc];
    const {baby} = recordLesson(discs);
    baby.handTakes(disc.id);
    disc.babyzGrip = {held: true};
    baby.updates(7);
    baby.hear(104, 0, true);
    baby.update();
    assert.equal(baby.resumes().at(-1), "teach");
    // Put the disc away. Only a lesson about the player can continue.
    baby.handTakes("");
    discs.pop();
    baby.updates(45);
    assert.equal(baby.sent("lesson-turn").at(-1).turn, offered ? "" : "ready");
  }
});

test("after a loose record lesson the baby swats the nearest disc without picking it up", () => {
  const discs = [looseRecord("first", 530)];
  const {baby} = recordLesson(discs);
  baby.hear(104, 0, true);
  baby.updates(45);
  assert.equal(baby.sent("lesson-turn").at(-1).turn, "ready");
  // The second search can see the new copy. Hearing another baby's name closes the lesson.
  const near = looseRecord("near");
  discs.push(near);
  baby.nodes[near.id] = near;
  baby.hear(2, 1000);
  baby.updates(18);
  assert.equal(baby.sent("toy-swat")[0]?.toy, near.id);
  assert.deepEqual(baby.sent("toy-baby-hold"), []);
});

test("a request for music can find a loose record in the hand before the offer check", () => {
  // With no ordinary toys yet, draw 451 passes the other goals' total of 450.
  const {baby} = seekingBaby(Array(300).fill(1804), {concept: 104});
  baby.updates(9);
  assert.deepEqual(baby.resumes(), ["wantAndSeekSprite"]);
  const disc = looseRecord("disc");
  showRecordCopies(baby, [disc]);
  baby.handTakes(disc.id);
  disc.babyzGrip = {held: true};
  baby.update();
  assert.deepEqual(baby.resumes(), ["wantAndSeekSprite", "playWithSprite"]);
});

function bananaLesson(...foods) {
  const dictionary = {concepts: [
    {concept: 111, entries: [{words: [[0, "banana"]], talk: [[0, [0, 1]]]}]},
    {concept: 3, entries: [{words: [[1, "yes"]], talk: []}]},
  ]};
  const baby = idleBaby({voice: true, entry: "24,24", sit: 3, words: Array(2000).fill(180), dictionary,
                         stored: {development: "1,7,0,1"}, greetings: true, crawl: true, live: true,
                         spins: true, walk: true, play: true, hold: true});
  baby.nodes["babyz-say"] = {dataset: {mic: "on"}};
  baby.moveTo(500, 650);
  baby.entered();
  baby.updates(5);
  if (foods.length) {
    showFeedingObjects(baby, ...foods);
    const offered = foods.find(toy => toy.dataset.held);
    if (offered) baby.handTakes(offered.id);
  } else {
    const spoon = feedingObject("spoon", {mouthBall: "0,-12", food: "banana-food-jar", edible: "99", hand: "500,666"}, 500, 666);
    baby.nodes[spoon.id] = spoon;
    baby.handTakes(spoon.id);
  }
  baby.updates(7);
  baby.hear(111, 0);
  baby.updates(45);
  assert.ok(baby.resumes().includes("teach"), baby.resumes().join(", "));
  assert.deepEqual(baby.sent("lesson-turn").at(-1), {turn: "ready", word: "banana"});
  return baby;
}

test("a lesson can use a loose food jar or the word left on a Spoon after the food is gone", () => {
  for (const data of [{foodKind: "banana-food-jar"}, {mouthBall: "0,-12", food: "", foodConcept: "banana-food-jar"}]) {
    const toy = feedingObject("food", data, 500, 666);
    const baby = bananaLesson(toy);
    baby.hear(3, 1);
    baby.updates(10);
    assert.deepEqual(baby.sent("word-strength"), [{changes: [{id: 0, phonemes: [0, 1], strength: 20}]}]);
    assert.deepEqual(baby.sent("meal"), []);
  }
});

test("a lesson follows the jar held up to the baby even when a closer copy remains on the floor", () => {
  const near = feedingObject("floor", {foodKind: "banana-food-jar"}, 500, 650);
  const held = feedingObject("offered", {foodKind: "banana-food-jar", held: "true"}, 500, 676);
  const baby = bananaLesson(near, held);
  assert.deepEqual(baby.sent("toy-swat"), []);
  baby.handTakes("");
  delete held.dataset.held;
  baby.updates(5);
  assert.equal(baby.sent("lesson-turn").at(-1).turn, "");
  assert.deepEqual(baby.sent("word-strength"), []);
});

test("a lesson can use a distant jar or Spoon in the hand without feeding the baby", () => {
  for (const data of [{foodKind: "banana-food-jar"}, {mouthBall: "0,-12", hand: "500,735", edible: "99",
                                                       food: "banana-food-jar"}]) {
    const toy = feedingObject("held", {...data, held: "true"}, 500, 735);
    const baby = bananaLesson(toy);
    baby.hear(3, 1);
    baby.updates(10);
    assert.deepEqual(baby.sent("word-strength"), [{changes: [{id: 0, phonemes: [0, 1], strength: 20}]}]);
    assert.equal(baby.scene.dataset.heldToy, toy.id);
    assert.deepEqual(baby.sent("meal"), []);
    assert.deepEqual(baby.sent("spoon-bite"), []);
  }
});

test("a distant Spoon competes by distance with a nearer jar in a word lesson", () => {
  const jar = feedingObject("floor", {foodKind: "banana-food-jar"}, 500, 655);
  const spoon = feedingObject("spoon", {mouthBall: "0,-12", food: "banana-food-jar", held: "true",
                                        hand: "500,735"}, 500, 735);
  const baby = bananaLesson(jar, spoon);
  jar.dataset.chestSlot = "1";
  baby.updates(5);
  assert.equal(baby.sent("lesson-turn").at(-1).turn, "");
  assert.deepEqual(baby.sent("word-strength"), []);
});

test("a word lesson keeps the first matching jar when the one in hand and one on the floor tie", () => {
  for (const heldFirst of [true, false]) {
    const floor = feedingObject("floor", {foodKind: "banana-food-jar"}, 500, 735);
    const held = feedingObject("held", {foodKind: "banana-food-jar", held: "true"}, 500, 735);
    const baby = heldFirst ? bananaLesson(held, floor) : bananaLesson(floor, held);
    baby.handTakes("");
    baby.updates(5);
    assert.equal(baby.sent("lesson-turn").at(-1).turn, heldFirst ? "" : "ready");
  }
});

test("putting the nearer Spoon away ends its lesson even when a jar of the same food remains", () => {
  const jar = feedingObject("jar", {foodKind: "banana-food-jar"}, 700, 666);
  const spoon = feedingObject("spoon", {mouthBall: "0,-12", food: "banana-food-jar"}, 500, 666);
  const baby = bananaLesson(jar, spoon);
  spoon.dataset.chestSlot = "1";
  baby.updates(5);
  assert.equal(baby.sent("lesson-turn").at(-1).turn, "");
  assert.deepEqual(baby.sent("word-strength"), []);
});

test("a baby can learn the name of the food on an offered Spoon", () => {
  const baby = bananaLesson();
  baby.hear(3, 1);
  baby.updates(10);
  assert.deepEqual(baby.sent("word-strength"), [{changes: [{id: 0, phonemes: [0, 1], strength: 20}]}]);
  assert.equal(baby.scene.dataset.heldToy, "spoon");
  assert.deepEqual(baby.sent("spoon-bite"), []);
});

test("withdrawing the offered Spoon or changing the copy or its food ends the lesson", () => {
  for (const change of ["release", "replace", "refill"]) {
    const baby = bananaLesson();
    if (change === "release") baby.handTakes("");
    if (change === "replace") baby.nodes.spoon = {...baby.nodes.spoon};
    if (change === "refill") baby.nodes.spoon.dataset.food = "peas-food-jar";
    baby.updates(5);
    assert.equal(baby.sent("lesson-turn").at(-1).turn, "", change);
    assert.deepEqual(baby.sent("word-strength"), [], change);
  }
});

function roomVisitor(concept, rect) {
  return {concept, rect, kind: 6, grabable: false, ...(concept === 101 ?
    {type: 5, flies: 10, nonGrabbableFlyingSprite: true} : {type: 12, comforting: 100})};
}

function showVisitors(baby, visitors) {
  // Prepared frames carry ball 91 for a reach during the chase after a lesson or a look around.
  for (const node of Object.values(baby.nodes)) if (node.dataset?.hitBalls) node.dataset.handBall ??= "0,20";
  baby.scene.dispatchEvent = ({type, detail}) => {
    if (type === "babyz-lesson-visitors") detail.sprites.push(...visitors.filter(sprite => sprite.rect));
  };
}

function visitorLesson(concept, name, visitors, mic) {
  const dictionary = {concepts: [
    {concept, entries: [{words: [[0, name]], talk: [[0, [0, 1]]]}]},
    {concept: 3, entries: [{words: [[1, "yes"]], talk: []}]},
  ]};
  const baby = idleBaby({voice: true, entry: "24,24", sit: 3, words: Array(2000).fill(180), dictionary,
                         stored: {development: "1,7,0,1"}, greetings: true, crawl: true, live: true,
                         spins: true, walk: true, play: true, hold: true});
  baby.nodes["babyz-say"] = {dataset: {mic: mic ? "on" : "off"}};
  showVisitors(baby, visitors);
  baby.moveTo(500, 650);
  baby.entered();
  baby.updates(5);
  baby.hear(concept, 0, !mic);
  return baby;
}

for (const [concept, word] of [[101, "butterfly"], [102, "bunny"]]) {
  test("a " + word + " lesson checks again for the visitor before play", () => {
    const animal = roomVisitor(concept, [490, 656, 510, 676]);
    const baby = visitorLesson(concept, word, [animal], false);
    baby.updates(45);
    assert.equal(baby.sent("lesson-turn").at(-1).turn, "ready");
    // Hearing another baby's name ends the conversation. Both matches start the wait
    // before a repeat, but only a butterfly passes the test for ordinary play.
    baby.hear(2, 1000);
    baby.updates(6);
    assert.ok(baby.state.voice.repeatAfterLesson > baby.state.developmentTicks);
    assert.equal(baby.resumes().includes("playWithSprite"), concept === 101, baby.resumes().join(", "));
    animal.rect = null;
    baby.updates(30);
    assert.deepEqual(baby.sent("toy-baby-hold"), []);
    assert.deepEqual(baby.sent("toy-swat"), []);
  });

  test("the nearest visible " + word + " can teach its name without being picked up", () => {
    const distant = roomVisitor(concept, [800, 690, 820, 710]);
    const near = roomVisitor(concept, [490, 656, 510, 676]);
    const baby = visitorLesson(concept, word, [distant, near], concept === 102);
    baby.updates(45);
    assert.deepEqual(baby.sent("lesson-turn").at(-1), {turn: "ready", word});
    baby.hear(3, 1);
    baby.updates(10);
    assert.deepEqual(baby.sent("word-strength"), [{changes: [{id: 0, phonemes: [0, 1], strength: 20}]}]);
    baby.updates(150);
    assert.deepEqual(baby.sent("toy-baby-hold"), []);
  });

  test("the " + word + " lesson follows one visitor and stops when it leaves", () => {
    const near = roomVisitor(concept, [490, 656, 510, 676]);
    const other = roomVisitor(concept, [720, 670, 740, 690]);
    const baby = visitorLesson(concept, word, [near, other], true);
    baby.updates(10);
    assert.equal(baby.resumes().at(-1), "teach");
    near.rect = [820, 690, 840, 710];
    assert.ok(baby.updates(20).flat().some(id => id.startsWith("crawl-")));
    near.rect = null;
    baby.updates(8);
    assert.notEqual(baby.resumes().at(-1), "teach");
    assert.deepEqual(baby.sent("word-strength"), []);
    const alone = visitorLesson(concept, word, [roomVisitor(concept === 101 ? 102 : 101, other.rect)], true);
    alone.updates(10);
    assert.equal(alone.resumes().includes("teach"), false);
  });
}

function milkLesson(hand = "500,674") {
  const dictionary = {concepts: [
    {concept: 108, entries: [{words: [[0, "milk"]], talk: [[0, [0, 1]]]}]},
    {concept: 3, entries: [{words: [[1, "yes"]], talk: []}]},
  ]};
  const baby = idleBaby({voice: true, entry: "24,24", sit: 3, words: Array(2000).fill(180), dictionary,
                         stored: {development: "1,7,0,1"}, greetings: true, crawl: true, live: true,
                         spins: true, walk: true, play: true, hold: true, suckle: true});
  baby.nodes["babyz-say"] = {dataset: {mic: "on"}};
  baby.moveTo(500, 640);
  baby.entered();
  baby.updates(5);
  const bottle = milkBottle(baby);
  bottle.dataset.hand = hand;
  bottle.dataset.held = "true";
  showFeedingObjects(baby, bottle);
  baby.handTakes(bottle.id);
  // The glance has already noticed this bottle. Its next offer to drink waits 70 updates.
  Object.assign(baby.state.attention, {held: bottle, heldAt: baby.state.attention.clock});
  baby.updates(7);
  return baby;
}

test("a lesson about milk or banana can lead to play with a feeding tool still in the hand", () => {
  for (const kind of ["bottle", "spoon"]) {
    const baby = kind === "bottle" ? milkLesson() : bananaLesson(kitchenGift(kind, {held: "true", hand: "500,690"}));
    const tool = baby.nodes[baby.scene.dataset.heldToy];
    tool.babyzGrip = {held: true};
    if (kind === "bottle") {
      baby.hear(108, 0);
      baby.updates(45);
    }
    assert.equal(baby.sent("lesson-turn").at(-1).turn, "ready");
    // Hearing another baby's name ends the conversation. The new search
    // for the lesson's word should still find this copy in the player's hand.
    baby.hear(2, 1000);
    for (let i = 0; i < 10 && baby.resumes().at(-1) === "teach"; i++) baby.update();
    assert.equal(baby.resumes().at(-1), "playWithSprite", kind);
    for (const event of ["suckle-start", "meal", "spoon-bite"]) assert.deepEqual(baby.sent(event), []);
  }
});

test("an offered Milk Bottle teaches milk without making the baby drink", () => {
  const baby = milkLesson();
  baby.hear(108, 0);
  baby.updates(45);
  assert.deepEqual(baby.sent("lesson-turn").at(-1), {turn: "ready", word: "milk"});
  baby.hear(3, 1);
  baby.updates(10);
  assert.deepEqual(baby.sent("word-strength"), [{changes: [{id: 0, phonemes: [0, 1], strength: 20}]}]);
  assert.deepEqual(baby.sent("suckle-start"), []);
});

test("a distant Milk Bottle starts a lesson before the hand offers a drink", () => {
  for (const mic of ["on", "off"]) {
    const baby = milkLesson("830,360");
    baby.nodes["babyz-say"].dataset.mic = mic;
    assert.equal(baby.binding.hear(108, 0, mic === "off"), "teach");
    const bottle = baby.nodes[baby.scene.dataset.heldToy];
    bottle.dataset.hand = "500,674";
    baby.updates(45);
    assert.deepEqual(baby.sent("lesson-turn").at(-1), {turn: "ready", word: "milk"});
    assert.deepEqual(baby.sent("suckle-start"), []);
    baby.handTakes("");
    baby.updates(5);
    assert.equal(baby.sent("lesson-turn").at(-1).turn, "");
    assert.deepEqual(baby.sent("word-strength"), []);
  }
});

test("a withdrawn, hidden or contained Milk Bottle cannot start a lesson", () => {
  for (const reason of ["withdrawn", "hidden", "chestSlot", "cribX", "chairSlot"]) {
    const baby = milkLesson();
    const bottle = baby.nodes[baby.scene.dataset.heldToy];
    if (reason === "withdrawn") baby.handTakes("");
    else if (reason === "hidden") bottle.closest = () => ({});
    else bottle.dataset[reason] = "0";
    baby.hear(108, 0);
    baby.updates(12);
    assert.equal(baby.resumes().includes("teach"), false, reason);
    assert.deepEqual(baby.sent("lesson-turn"), [], reason);
  }
});

const lessonFeedback = {concepts: [...lesson.concepts,
  {concept: 3, entries: [{words: [[2, "yes"]], talk: []}]},
  {concept: 4, entries: [{words: [[3, "no"]], talk: []}]},
]};

function playmateLesson(kind) {
  const foods = kind === "bottle" ? [kitchenGift(kind)] : [];
  const dictionary = foods.length ? {concepts: [
    {...lessonFeedback.concepts[0], concept: 108}, ...lessonFeedback.concepts.slice(1),
  ]} : lessonFeedback;
  const {left, right} = giftPair({sizes: foods.length ? [] : [40], foods, speech: true, dictionary,
                                  carry: true, stage: 1, prefix: "playmate1-"});
  const toy = foods[0] ?? left.nodes["toy-40"];
  for (let i = 0; i < 32 && !left.heldBall(); ++i) left.update();
  assert.equal(left.heldBall(), "119");
  toy.dataset.babyHolder = "main";
  right.words.fill(180);
  right.hear(foods.length ? 108 : 93, 0, true);
  right.updates(45);
  assert.equal(right.resumes().at(-1), "teach", right.resumes().join(", "));
  assert.equal(right.sent("lesson-turn").at(-1).turn, "ready");
  return {left, right, toy};
}

test("a baby can learn a word from a doll or Milk Bottle still in a playmate's hand", () => {
  for (const kind of ["doll", "bottle"]) {
    const {left, right} = playmateLesson(kind);
    right.hear(3, 2);
    right.updates(10);
    assert.equal(right.sent("word-strength").length, 1);
    for (let i = 0; i < 40 && right.sent("lesson-turn").at(-1).turn !== "ready"; ++i) right.update();
    // As in a group lesson, hearing another baby's name ends the conversation.
    right.hear(2, 1000);
    right.updates(100);
    assert.equal(right.resumes().filter(goal => goal === "playWithSprite").length, 1, right.resumes().join(", "));
    assert.deepEqual(right.sent("toy-baby-hold"), []);
    assert.equal(left.heldBall(), "119");
  }
});

test("a lesson ends when the playmate and the only matching toy leave the room", () => {
  const {left, right} = playmateLesson("doll");
  left.room.setAttribute("display", "none");
  right.updates(12);
  assert.equal(right.sent("lesson-turn").at(-1).turn, "");
  assert.deepEqual(right.sent("word-strength"), []);
});

function groupLesson(wait = 45) {
  const audience = Object.assign(new EventTarget(), {dataset: {lead: "other"}, value: ""});
  const toys = [];
  function listener(adoptionId, shared) {
    const baby = idleBaby({voice: true, entry: "24,24", sit: 3, words: Array(2000).fill(180),
                           stored: {adoptionId, development: "1,7,0,1"}, dictionary: lessonFeedback, toys,
                           greetings: true, crawl: true, live: true, spins: true, walk: true, play: true, hold: true, shared});
    baby.nodes["babyz-say-to"] = audience;
    baby.moveTo(shared ? 500 : 800, 650);
    baby.entered();
    baby.updates(5);
    return baby;
  }
  const other = listener("other"), learner = listener("learner", other);
  const toy = movableToy(500, 666);
  toy.dataset.toyKind = "pink-rag-doll";
  toys.push(toy);
  learner.hear(93, 0, true);
  learner.updates(wait);
  assert.equal(learner.resumes().at(-1), "teach");
  return {audience, learner, other, toys};
}

function playAfterLesson() {
  const {audience, learner, other, toys} = groupLesson();
  // Hearing the other baby's name ends the lesson. Stop on the first update of the new play goal.
  learner.hear(2, 1000);
  for (let i = 0; i < 10 && learner.resumes().at(-1) === "teach"; i++) learner.update();
  assert.equal(learner.resumes().at(-1), "playWithSprite", learner.resumes().join(", "));
  audience.value = "learner";
  return {audience, learner, other, toys};
}

test("play after a toy lesson postpones ordinary repetition for 42 updates even if the toy goes away", () => {
  const {learner, toys} = playAfterLesson();
  const status = learner.nodes["babyz-lesson"] = {};
  learner.hear(93, 0, true);
  assert.match(status.textContent, /moment/);
  learner.hear(93, 1);
  toys.length = 0;
  learner.updates(41);
  assert.equal(learner.resumes().includes("reactToSound"), false);
  assert.deepEqual(learner.sent("word-strength"), []);
  learner.hear(93, 1, true);
  assert.match(status.textContent, /moment/);
  learner.update();
  learner.hear(93, 1, true);
  assert.match(status.textContent, /repeat/);
  learner.updates(6);
  assert.equal(learner.resumes().at(-1), "reactToSound");
  assert.equal(learner.sent("word-strength").length, 1);
});

test("a continuing listener keeps the end of the toy lesson wait while the room is empty", () => {
  const stored = {development: "1,7,0,1"};
  // The baby played for 36 of the 42 updates before the switch.
  const state = poopState(null, stored, lessonFeedback, {lesson: 6});
  const baby = idleBaby({state, stored, voice: true, entry: "24,24", sit: 3, words: Array(300).fill(180),
                         dictionary: lessonFeedback, crawl: true, live: true, spins: true, walk: true,
                         play: true, hold: true});
  baby.moveTo(500, 650);
  baby.entered();
  state.awayTicks = 60;
  baby.updates(5);
  assert.equal(baby.binding.hear(93, 1), "playing");
  baby.update();
  assert.equal(baby.binding.hear(93, 1), "repeat");
});

test("play after a toy lesson still allows praise, a second matching toy and another listener", () => {
  const {audience, learner, other, toys} = playAfterLesson();
  learner.hear(3, 2);
  assert.equal(learner.state.voice.soothed, 1);
  const second = movableToy(500, 666);
  second.dataset.toyKind = "pink-rag-doll";
  second.id = "second-doll";
  toys.splice(0, 1, second);
  learner.hear(93, 0, true);
  learner.updates(5);
  assert.equal(learner.resumes().at(-1), "teach");
  audience.value = "other";
  other.hear(93, 0);
  other.updates(5);
  assert.equal(other.resumes().at(-1), "reactToSound");
});

test("a toy lesson without follow-up play leaves ordinary repetition available", () => {
  const {learner, toys, audience} = groupLesson();
  // Remove the only matching toy before a new search can find it.
  toys.length = 0;
  learner.hear(2, 1000);
  learner.updates(5);
  assert.equal(learner.sent("lesson-turn").at(-1).turn, "");
  assert.equal(learner.state.voice.repeatAfterLesson, 0);
  audience.value = "learner";
  learner.hear(93, 0);
  learner.updates(5);
  assert.ok(learner.resumes().includes("reactToSound"), learner.resumes().join(", "));
});

test("recognizing a name during a lesson ends the turn for a different baby", () => {
  const {audience, learner} = groupLesson();
  assert.equal(learner.sent("lesson-turn").at(-1).turn, "ready");
  // The old listener hears concept 2 before the microphone switches the selector.
  learner.hear(2, 1000);
  audience.value = "other";
  learner.updates(10);
  assert.equal(learner.sent("lesson-turn").at(-1).turn, "");
  assert.equal(audience.value, "other");
  assert.deepEqual(learner.sent("word-strength"), []);
});

test("recognizing a name during the learner's own turn allows an answer without scoring it", () => {
  const {audience, learner} = groupLesson();
  assert.equal(learner.sent("lesson-turn").at(-1).turn, "ready");
  learner.hear(1, 1001);
  learner.updates(10);
  assert.equal(learner.sent("lesson-turn").at(-1).turn, "wait");
  assert.equal(audience.value, "learner");
  assert.equal(learner.resumes().at(-1), "teach");
  assert.deepEqual(learner.sent("word-strength"), []);
});

test("recognizing a name while repeating a word prompts a plain sound without more practice", () => {
  const baby = listeningBaby(7);
  baby.words.fill(180);
  baby.hear(93, 0);
  baby.updates(12);
  assert.deepEqual(baby.voices(), ["27b", "126b"]);
  baby.hear(1, 1000);
  baby.updates(32);
  // The next reply waits for the 28-update gap. The generic draw (180 >> 2) % 5 picks 25.
  assert.deepEqual(baby.voices(), ["25b"]);
  assert.equal(baby.sent("word-strength").length, 1);
});

test("a toy lesson announces the feedback turn and accepts one answer before the next attempt", () => {
  for (const [concept, word, answer, strength] of [[3, 2, "yes", 70], [4, 3, "no", 30]]) {
    const {learner} = groupLesson(12);
    const turns = () => learner.sent("lesson-turn").map(row => row.turn);
    assert.deepEqual(turns(), ["wait"]);
    for (let i = 0; i < 60 && turns().at(-1) !== "ready"; i++) learner.update();
    assert.deepEqual(turns(), ["wait", "ready"]);
    assert.equal(learner.sent("lesson-turn").at(-1).word, "ball");
    assert.deepEqual(learner.sent("word-strength"), []);
    learner.hear(concept, word);
    learner.updates(10);
    assert.deepEqual(turns(), ["wait", "ready", answer]);
    assert.deepEqual(learner.sent("word-strength").map(event => event.changes[0].strength), [strength]);
    learner.binding.stop();
    assert.equal(turns().at(-1), "");
  }
});

test("toy lesson feedback addresses later words to the learner until All babies is chosen again", () => {
  const {audience, learner, other} = groupLesson();
  other.hear(3, 2);
  learner.hear(3, 2);
  assert.equal(other.state.voice.soothed, 1);
  assert.equal(audience.value, "");
  learner.updates(10);
  assert.equal(learner.sent("word-strength").length, 1);
  assert.equal(audience.value, "learner");
  other.hear(4, 3);
  assert.equal(other.state.voice.disciplined, 0);
  audience.value = "";
  other.hear(4, 3);
  assert.equal(other.state.voice.disciplined, 1);
});

test("a pending correction keeps the listener selected after the player spoke", () => {
  const {audience, learner} = groupLesson();
  learner.hear(4, 3);
  audience.value = "other";
  learner.updates(10);
  assert.equal(learner.sent("word-strength").length, 1);
  assert.equal(audience.value, "other");
});

test("a sustained sound only turns a listener's head on a fresh cue during repetition and teaching", () => {
  const repeater = idleBaby({voice: true, crawl: true, live: true, entry: "24,24", sit: 3, words: Array(1000).fill(0),
                             stored: {development: "0,7,0,0"}, dictionary: lesson});
  repeater.entered();
  repeater.updates(4);
  repeater.words.fill(180);
  repeater.hear(93, 0);
  repeater.updates(12);
  for (const [baby, goal] of [[repeater, "reactToSound"], [groupLesson().learner, "teach"]]) {
    assert.equal(baby.resumes().at(-1), goal);
    baby.looks();
    baby.noise();
    // A draw of 45 always misses the spontaneous glance. A sound can catch the
    // listener's attention only on a listening step that coincides with event 42.
    const turns = [];
    for (let update = 1; update <= 60; update++) {
      baby.update();
      if (baby.looks().some(([kind]) => kind === "earCock")) turns.push(update);
    }
    assert.equal(baby.resumes().at(-1), goal);
    assert.ok(turns.length && turns.every(update => [1, 30, 59].includes(update)), goal + " " + turns);
  }
});

test("a loud sound addressed to another baby waits for a fresh sound event after All babies", () => {
  const {audience, learner, other} = groupLesson();
  learner.hear(3, 2);
  learner.updates(10);
  assert.equal(audience.value, "learner");
  other.words.fill(0); // A loud sound would soothe the baby.
  other.noise();
  other.update();
  assert.equal(other.state.voice.soothed, 0);
  assert.equal(other.state.voice.loud, true);
  audience.value = "";
  other.words.fill(180);
  other.updates(28);
  assert.equal(other.state.voice.soothed, 0);
  other.words.fill(0);
  other.update();
  assert.equal(other.state.voice.soothed, 1);
});

test("Yes and No during a toy lesson change the word without praising or scolding the baby", () => {
  const dictionary = lessonFeedback;
  for (const [answer, word, strengths] of [[4, 3, [30, 25]], [3, 2, [70, 15]]]) {
    const toys = [];
    const baby = idleBaby({voice: true, entry: "24,24", sit: 3, words: Array(2000).fill(180),
                           stored: {development: "1,7,0,1"}, dictionary, toys, greetings: true,
                           crawl: true, live: true, spins: true, walk: true, play: true, hold: true});
    baby.moveTo(500, 650);
    baby.entered();
    baby.updates(5);
    const toy = movableToy(500, 666);
    toy.dataset.toyKind = "pink-rag-doll";
    toys.push(toy);
    baby.hear(93, 0, true);
    baby.updates(45); // Give the baby time to try a word and wait 28 updates for feedback.
    assert.equal(baby.resumes().at(-1), "teach");
    baby.hear(answer, word);
    const {voice} = baby.state;
    assert.deepEqual([voice.disciplined, voice.soothed], [0, 0]);
    baby.updates(10);
    assert.deepEqual(baby.sent("word-strength").map(event => event.changes.map(row => row.strength)), [strengths]);
  }
});

function answeringBaby(reply, seeking = false) {
  const toys = [];
  const baby = idleBaby({voice: true, poop: true, seeking, entry: "24,24", sit: 3, words: Array(1200).fill(180),
                         stored: {development: "1,7,0,1", visits: "20"}, dictionary: lessonFeedback, toys,
                         greetings: true, crawl: true, live: true, spins: true, walk: true, play: true, hold: true});
  baby.moveTo(500, 640);
  baby.entered();
  baby.updates(5);
  if (!reply) return baby;
  if (reply === "teach") {
    const toy = movableToy(500, 656);
    toy.dataset.toyKind = "pink-rag-doll";
    toys.push(toy);
  }
  if (reply === "reactToNo") baby.hear(4);
  else baby.hear(93, 0, reply === "teach");
  baby.update();
  assert.equal(baby.resumes().at(-1), reply);
  return baby;
}

test("a due diaper keeps counting during No, word repetition and a toy lesson without ending the reply", () => {
  for (const reply of [null, "reactToNo", "reactToSound", "teach"]) {
    const baby = answeringBaby(reply);
    Object.assign(baby.state.diaper, {countdown: 1, block: 0});
    baby.update();
    assert.equal(baby.state.diaper.countdown, 0);
    assert.equal(baby.resumes().at(-1), reply ?? "poop", baby.resumes().join(", "));
    if (reply === "teach") {
      // Direct feedback still trains the attempt while the diaper goal waits.
      baby.updates(43);
      baby.hear(3, 2);
      baby.updates(10);
      assert.deepEqual(baby.sent("word-strength").map(event => event.changes.map(row => row.strength)), [[70, 15]]);
    }
  }
});

test("a room event cannot interrupt a reply with a request for the player but a pickup still works", () => {
  for (const reply of [null, "reactToNo", "reactToSound", "teach"]) {
    const baby = answeringBaby(reply, true);
    baby.state.want = {concept: 31, strength: 50, start: baby.state.ticks};
    // The Back Yard bark starts an event search. The request passes at 90 percent.
    baby.words.fill(90 * 4);
    baby.binding.pushed({event: 13, at: [0, 0], sprite: {kind: 5}});
    baby.update();
    assert.equal(baby.resumes().at(-1), reply ?? "wantAndSeekSprite", baby.resumes().join(", "));
    if (reply) {
      const {left, top} = baby.room.getScreenCTM().inverse();
      baby.pointer("pointerdown", left, top);
      assert.equal(baby.href(), "#held-reference-0");
      assert.equal(baby.state.want, null);
    }
  }
});

test("a due diaper can interrupt a word before the first listening step sets its protection", () => {
  const baby = answeringBaby();
  baby.hear(93, 0);
  Object.assign(baby.state.diaper, {countdown: 1, block: 0});
  baby.update();
  assert.equal(baby.resumes().at(-1), "poop");
  assert.ok(!baby.resumes().includes("reactToSound"));
});

test("another No and a loud sound during the response to No skip the ordinary reactions", () => {
  const baby = idleBaby({voice: true, greetings: true, crawl: true, entry: "24,24", sit: 3, words: Array(500).fill(180)});
  baby.entered();
  baby.updates(5);
  baby.hear(4);
  baby.updates(4);
  assert.equal(baby.resumes().at(-1), "reactToNo");
  const {voice} = baby.state;
  assert.equal(voice.disciplined, 1);
  baby.hear(4);
  baby.hear(7);
  assert.deepEqual([voice.disciplined, voice.soothed], [1, 0]);
  baby.update();
  baby.words.fill(0); // An ordinary loud sound would soothe the baby once.
  baby.noise();
  baby.update();
  baby.noise(false);
  assert.equal(voice.soothed, 0);
});

// A pickup long enough for a queued action to start and play its cue before the first held action ends.
// Alongside the blink's burp the house prepares action 34 for the pillow.
function pickupVoice(fullness, words, state = poopState(null)) {
  const baby = idleBaby({state, voice: true, stored: {fullness: String(fullness)}, words});
  addPickupSound(baby);
  baby.nodes["held-reference-1"] = baby.nodes["held-reference-2"] = baby.nodes["held-reference-0"];
  return baby;
}

test("lifting a baby after a meal can request a burp only above fullness 95", () => {
  // Word 200 misses the player request. Only the fuller baby draws again, and 196 passes, 200 misses.
  for (const [level, words, sound] of [[95, [200], 34], [96, [200, 196], 350], [96, [200, 200], 34]]) {
    const baby = pickupVoice(level, words);
    baby.press();
    assert.deepEqual([baby.state.voice.token, baby.state.voice.drama, baby.words], [sound, 1, []]);
    assert.deepEqual(baby.voices(), []);
    // Pick the first script if needed, then the ordinary wait.
    if (sound === 350) baby.words.push(0);
    baby.words.push(0, 0);
    baby.update();
    assert.equal(baby.state.layer.name, String(sound));
    baby.update();
    assert.deepEqual([baby.voices(), baby.words], [[sound + "a"], []]);
  }
});

// Start Pause's first script in the ordinary floor queue. Skip the 25% repeat, then enter
// its 30% block and let the inner 50% draw decide whether the baby calls to the player.
function pauseVoice(stage, cue = 49) {
  const dictionary = {concepts: [{concept: 31, entries: [{words: [], talk: [[0, [0, 1]]]}]}]};
  const baby = idleBaby({voice: true, entry: "24,24", scriptWords: [], dictionary,
                         stored: {development: `0,${stage},0,0`}, words: Array(24).fill(0)});
  baby.words.unshift(100, 116, cue * 4);
  baby.binding.entered(48);
  return baby;
}

test("pause cue 25 calls to the player with a sound, an attempt or the full word as speech develops", () => {
  for (const [stage, sound, rest] of [[0, 25, []], [1, 27, []], [4, 27, []], [7, 27, [126]]]) {
    const baby = pauseVoice(stage);
    const {voice} = baby.state;
    assert.equal(voice.token, -1);
    baby.update();
    assert.deepEqual([voice.token, voice.remaining, voice.drama], [sound, rest, 0]);
    assert.deepEqual(voice.dramaZero, []);
    baby.update();
    assert.equal(baby.state.layer.name, String(sound));
    assert.deepEqual(voice.dramaZero, rest.length ? [] : [2]);
  }
});

test("pause cue 25 respects the script draw, recent calls and an already waiting sound", () => {
  const skipped = pauseVoice(7, 50), recent = pauseVoice(7), busy = pauseVoice(7);
  recent.state.voice.dramaZero.push(0);
  busy.state.awayTicks = 28;
  Object.assign(busy.state.voice, {token: 111, drama: 1});
  for (const baby of [skipped, recent]) {
    baby.update();
    assert.equal(baby.state.voice.token, -1);
  }
  // The voice takes 111 before the pause cue can queue the next phrase.
  busy.update();
  assert.deepEqual([busy.state.voice.token, busy.state.voice.remaining], [27, [126]]);
  const speaking = pauseVoice(7);
  Object.assign(speaking.state.voice, {token: 111, remaining: [109], drama: 1});
  speaking.update();
  assert.equal(speaking.state.layer.name, "111");
  assert.equal(speaking.state.voice.token, 109);
  assert.deepEqual(recent.state.voice.dramaZero, [0]);
  assert.equal(busy.state.layer.name, "111");
  assert.deepEqual(busy.state.voice.dramaOne, [29]);
});

test("a lift can ask for the player before the pickup finishes or burp while that request is recent", () => {
  const dictionary = {concepts: [{concept: 31, entries: [{words: [], talk: [[0, [0, 1]]]}]}]};
  for (const [elapsed, sound] of [[419, 350], [420, 27]]) {
    const state = poopState(null, {development: "0,7,0,0"}, dictionary);
    state.voice.dramaZero.push(0);
    state.awayTicks = elapsed;
    // Word 196 passes the first 50 percent chance. Draw one for the urgency, then 99 percent.
    // Word zero draws either for the burp or once for the word's tiredness.
    const baby = pickupVoice(96, [196, 0, 396, 0], state);
    baby.press();
    assert.deepEqual([state.voice.token, state.voice.drama, baby.words], [sound, sound === 350 ? 1 : 0, []]);
    if (sound === 27) assert.deepEqual(state.voice.remaining, [126]);
    assert.deepEqual(state.voice.dramaZero, [0]);
  }
});

test("a pickup skips its draws during a layered sound and allows them on the last frame", () => {
  for (const last of [false, true]) {
    const baby = pickupVoice(96, [200, 196, 0, 0, 0]);
    baby.press();
    baby.updates(last ? 2 : 1);
    assert.equal(baby.state.layer.name, "350");
    baby.words.push(40, 0); // landing
    baby.pointer("pointerup", 500, 590);
    if (last) baby.words.push(200, 200);
    baby.pointer("pointerdown", 500, 590);
    assert.equal(baby.href(), "#held-reference-0");
    assert.equal(baby.state.layer.name, "350");
    assert.deepEqual([baby.state.voice.token, baby.words], [last ? 34 : -1, []]);
  }
});

test("neither a pickup word nor a burp replaces a waiting sound", () => {
  for (const words of [[0, 0], [200, 0]]) {
    const baby = pickupVoice(100, words);
    Object.assign(baby.state.voice, {token: 112, remaining: [25], drama: 1});
    baby.press();
    const {token, remaining, drama} = baby.state.voice;
    assert.deepEqual([token, remaining, drama, baby.words], [112, [25], 1, []]);
  }
});

test("the first held action can ask for the player once and marks the last syllable", () => {
  const dictionary = {concepts: [{concept: 31, entries: [{words: [], talk: [[0, [0, 1]]]}]}]};
  const state = poopState(null, {development: "0,7,0,0"}, dictionary);
  const baby = idleBaby({state, voice: true, words: Array(40).fill(0)});
  baby.press();
  assert.equal(state.voice.token, -1);
  baby.update();
  assert.equal(state.voice.token, 27);
  assert.equal(state.voice.drama, 0);
  baby.update();
  assert.deepEqual(state.voice.dramaZero, []);
  // Finish the first sound. The last syllable starts and marks the
  // occurrence on the next update (0x434283), one update before its own cue.
  baby.update();
  assert.deepEqual(baby.voices(), ["27a"]);
  assert.deepEqual(state.voice.dramaZero, []);
  baby.update();
  assert.equal(state.layer.name, "126");
  assert.deepEqual(state.voice.dramaZero, [4]);
  baby.updates(6);
  assert.deepEqual(baby.voices(), ["126a"]);
  assert.deepEqual(state.voice.dramaZero, [4]);
  assert.deepEqual(state.voice.dramaOne, []);
  assert.equal(state.ticks, 0);
});

test("a recent pickup can prevent another request until the held updates complete the period", () => {
  for (const [elapsed, requested] of [[418, false], [419, true]]) {
    const state = poopState(null);
    // A draw of one allows no repeats for 420 updates. The last update is in the hand.
    state.voice.dramaZero.push(0);
    state.ticks = state.developmentTicks = elapsed;
    const baby = idleBaby({state, voice: true, words: Array(20).fill(0)});
    baby.press();
    baby.update();
    assert.equal(state.voice.token, requested ? 25 : -1);
    baby.updates(4);
    assert.deepEqual(baby.voices(), requested ? ["25a"] : []);
    assert.equal(state.ticks, elapsed);
  }
});

test("after hearing no the baby can answer with its word for the player in tone 3", () => {
  const dictionary = {concepts: [{concept: 31, entries: [{words: [], talk: [[0, [0, 1]]]}]}]};
  const baby = idleBaby({voice: true, entry: "24,24", sit: 12, dictionary,
                         stored: {development: "0,7,0,0"}, words: Array(200).fill(0)});
  baby.entered();
  baby.updates(13);
  baby.hear(4);
  baby.words.fill(8);
  baby.updates(4);
  assert.equal(baby.resumes().at(-1), "reactToNo");
  assert.ok(baby.voices().includes("112a"));
  // Look up, draw the five angles, then choose the concept branch at the 75 percent boundary.
  baby.words.splice(0, 8, 4, 0, 0, 0, 0, 0, 236, 300);
  baby.updates(6);
  assert.deepEqual(baby.voices(), ["27a", "144a"]);
  assert.deepEqual(baby.sent("word-strength"), []);
});

test("a no during Babble starts the reaction and plays its sound after the first pose", () => {
  const baby = idleBaby({voice: true, entry: "24,24", words: [0, 0, 0]});
  baby.words.push(0, 0, 0);
  baby.entered();
  baby.words.push(0, 0);
  baby.update();
  assert.deepEqual(baby.voices(), ["23a"]);
  // The first no only gives a timed emotion. Plan 31 then draws its strength and five head angles.
  baby.words.push(0, 0);
  baby.hear(4);
  baby.words.push(0, 0, 0, 0, 0, 0);
  baby.update();
  assert.equal(baby.resumes().at(-1), "reactToNo");
  assert.deepEqual(baby.words, []);
  assert.deepEqual(baby.voices(), []);
  // The queued action starts first. Then the two percent draw misses at 8,
  // and the next ear cock takes five more draws. The cue plays on the next update.
  baby.words.push(0, 0, 0, 8, 0, 0, 0, 0, 0);
  baby.update();
  assert.deepEqual(baby.voices(), []);
  assert.deepEqual(baby.words, []);
  // The repeated sit requests another 112, which waits while the first one finishes.
  baby.words.push(8, 0, 0, 0, 0, 0);
  baby.update();
  assert.deepEqual(baby.voices(), ["112a"]);
  assert.deepEqual(baby.words, []);
});

test("discipline fades on the 420th shell update before a third no can start a cry", () => {
  for (const [frame, stages, offset = 0] of [[419, [0]], [420, []], [421, [0]], [840, []], [420, [], 100], [421, [0], 1]]) {
    const state = poopState(null);
    state.minuteOffset = offset;
    const baby = idleBaby({state, voice: true, entry: "24,24", sit: 400, words: Array(40).fill(0)});
    baby.entered();
    baby.updates(2);
    baby.binding.hear(4);
    baby.binding.hear(4);
    assert.equal(state.voice.disciplined, 2);
    // Time in a crib off screen advances the shell clock alone. Only a live update can lower the count.
    state.awayTicks = frame - 1 - offset - state.developmentTicks;
    baby.update();
    // A ten passes the first two nos' 90 percent test. At three it misses the 10 and passes the 75.
    baby.words.fill(40);
    baby.binding.hear(4);
    assert.deepEqual(baby.stages(), stages);
  }
});

test("soothing fades on the 420th shell update in the hand before the cry checks for ten", () => {
  for (const [frame, soothed, sub] of [[419, 10, 4], [420, 9, 3]]) {
    const state = cryingState({});
    state.ticks = state.developmentTicks = frame - 1;
    state.voice.soothed = 8;
    const baby = idleBaby({state, voice: true, cry: true, words: Array(20).fill(0)});
    baby.press();
    assert.equal(state.voice.soothed, 10);
    baby.update();
    assert.equal(state.voice.cry.sub, sub);
    assert.equal(state.voice.soothed, soothed);
    assert.equal(state.voice.soothedAt, frame === 420 ? -Infinity : frame - 1);
    assert.equal(state.voice.disciplined, 0);
  }
});

test("a baby told no often enough cries with sounds 112, 106 and 105 until soothing ends the cry", () => {
  // Action 2 plays 400 frames after the follow-up, so the entry's goal 8 stays on, which draws nothing and leaves the
  // baby neither free to talk nor to look around. Two updates say action 23's sound and end its layer.
  const baby = idleBaby({voice: true, entry: "24,24", sit: 400, words: [0, 0, 0]});
  baby.words.push(0, 0, 0);
  baby.entered();
  baby.updates(2);
  assert.deepEqual(baby.voices(), ["23a"]);
  // The first two nos pass the percentChance(90) (word 0) and draw rand2(3, 5) (word 0). The third fails the
  // percentChance(10) for word 40, a 10, and the percentChance(75) for word 300, a 75, passes the percentChance(50) and
  // draws rand2(2, 4). The fourth fails the percentChance(10) and passes the percentChance(75): crying stage 0.
  baby.words.push(0, 0, 0, 0, 40, 300, 0, 0);
  for (let no = 0; no < 3; no++) baby.hear(4);
  assert.deepEqual(baby.stages(), []);
  baby.words.push(40, 0);
  baby.hear(4);
  assert.deepEqual(baby.stages(), [0]);
  assert.deepEqual(baby.words, []);
  // A crying baby's goal draw holds only the idle goal.
  assert.deepEqual(searchGoals([200, 200, 300, 300], [0, 0, 1024, 768], true), [{name: "idle", weight: 50}]);
  assert.equal(searchGoals([200, 200, 300, 300], [0, 0, 1024, 768]).length, 3);
  // HandleCrying draws for sound and eyes only when the voice layer is free. The first update
  // starts action 112 and the second plays its sound. At four seconds the cry reaches sub-stage 1.
  const cry = (words, voices) => {
    baby.words.push(...words);
    baby.update();
    assert.deepEqual(baby.words, []);
    assert.deepEqual(baby.voices(), voices);
  };
  cry([0, 0, 0], []);
  cry([], ["112a"]);
  for (let update = 3; update <= 56; update++) cry([0, 0], []);
  // Sub-stage 1 says action 112 at the chance of 100 and then of 10 (word 0 passes both). After its second play a
  // percentChance(50) (word 0) moves to sub-stage 2 with sound 105, and the tears well up.
  cry([0, 0, 0], []);
  cry([], ["112a"]);
  cry([0, 0, 0], []);
  cry([], ["112a"]);
  cry([0, 0, 0, 0], []);
  // The frame popped after HandleCrying already shows the tears.
  assert.equal(baby.tears(), true);
  // Sub-stage 2: the tears stay for word 40, which fails their percentChance(2), and the sound chance is 10, then 25.
  // Sound 105 becomes 106 at a percentChance(75) (word 0), which the percentChance(80) keeps (word 0), and word 40
  // fails the percentChance(5) of a change of sub-stage. The tears stay up.
  cry([40], ["112a"]);
  cry([40, 0, 0, 0, 40, 0, 0], []);
  assert.equal(baby.tears(), true);
  cry([40], ["106a"]);
  cry([40, 0, 0, 40, 0, 0], []);
  cry([40], ["106a"]);
  // After two plays of 106 a percentChance(50) (word 0) and a percentChance(80) (word 0) make it 105, with tears shed.
  cry([40, 0, 0, 0, 40, 0, 0], []);
  // Shell update 70 draws the idle goal while the second frame of 105 plays.
  cry([0], ["105a"]);
  // Praise soothes once and each shh three times: a soothed count of 10 moves to sub-stage 4. The shed tears draw
  // nothing, the sound chance of 25 passes (word 0), the percentChance(30) fails for word 200, a 50, and the
  // percentChance(90) of a soothed baby (word 0) ends the cry. Its last action 112 still plays (script word 0).
  baby.hear(3);
  for (let shh = 0; shh < 3; shh++) baby.hear(7);
  cry([0, 200, 0, 0, 0], []);
  assert.deepEqual(baby.stages(), [0, -1]);
  // The tears reached level 100 before soothing took them down to 90. Nine updates dry them.
  cry([], ["112a"]);
  assert.equal(baby.tears(), true);
  for (let remaining = 7; remaining >= 0; remaining--) {
    cry([], []);
    assert.equal(baby.tears(), remaining > 0);
  }
});

// The places of the falling tears' frames in their filmstrip.
const TEAR_RECTS = {
  "tear-left-0": "100,100,104,102", "tear-left-1": "100,98,110,107", "tear-left-2": "101,97,115,107",
  "tear-left-3": "105,95,122,111", "tear-left-4": "108,94,127,96", "tear-left-5": "110,93,113,94",
  "tear-right-0": "124,100,128,102", "tear-right-1": "118,98,128,107", "tear-right-2": "113,97,127,107",
  "tear-right-3": "106,95,123,111", "tear-right-4": "101,94,120,96", "tear-right-5": "115,93,118,94",
};
// A crying baby on the floor whose tears start to shed in its next update. In sub-stage 2, after two plays of sound
// 106, its HandleCrying passes the sound chance (word 0), the percentChance(50) and the percentChance(80) of sound 105
// (words 0 and 0) and draws for the tear of the left and the right eye, `starts`. Word 40 then fails the
// percentChance(5) of a change of sub-stage, and the script of sound 105 and the eyes draw words 0 and 0. The sound
// lasts `frames` updates.
function sheddingBaby(starts, {frames = 9, head = 0} = {}) {
  const falling = {head};
  const baby = idleBaby({voice: true, cry: true, entry: "24,24", sit: 400, falling, words: [0, 0, 0],
                         state: cryingState({sub: 2, plays: 2, chance: 100})});
  baby.nodes["layered-105"].dataset.frames = `${frames},${frames}`;
  baby.entered();
  // The entry's second voice frame finishes before the first tear can start.
  baby.update();
  assert.deepEqual(baby.voices(), ["23a"]);
  assert.deepEqual(baby.falling(), []);
  baby.words.push(0, 0, 0, ...starts, 40, 0, 0);
  baby.update();
  assert.deepEqual(baby.words, []);
  // The next update with the words its HandleCrying draws for the tears that start.
  const next = (...words) => {
    baby.words.push(...words);
    baby.update();
    assert.deepEqual(baby.words, []);
    return baby.falling();
  };
  return {baby, falling, next};
}

test("a shed tear's burst follows its eye through six frames, the first of them twice", () => {
  // Word 100, a 25, fails the percentChance(25), so only the left eye's tear starts. Its eyeball lies at (509, 268),
  // and the middle of each frame 10 pixels right of it: the middle of the first is (102, 101).
  const {baby, next} = sheddingBaby([0, 100]);
  assert.deepEqual(baby.falling(), ["baby", "#tear-left-0 translate(417 167)"]);
  // Each update then draws for the right eye alone.
  assert.deepEqual(next(100), ["baby", "#tear-left-0 translate(417 167)"]);
  // The second frame's middle is (105, 102), its half pixel cut.
  assert.deepEqual(next(100), ["baby", "#tear-left-1 translate(414 166)"]);
  // The tear follows the baby.
  baby.moveTo(520, 310);
  assert.deepEqual(next(100), ["baby", "#tear-left-2 translate(431 176)"]);
  // The right eye's tear starts 10 pixels left of its eyeball, which lies at (504, 276).
  assert.deepEqual(next(0), ["baby", "#tear-right-0 translate(368 175)", "#tear-left-3 translate(426 175)"]);
  assert.deepEqual(next(), ["baby", "#tear-right-0 translate(368 175)", "#tear-left-4 translate(422 183)"]);
  // With its last frame shown the left eye's tear may start again at once, and does not for word 100.
  assert.deepEqual(next(100), ["baby", "#tear-right-1 translate(371 174)", "#tear-left-5 translate(428 185)"]);
  // The next update sends it away and draws for another start.
  assert.deepEqual(next(0), ["baby", "#tear-right-2 translate(374 174)", "#tear-left-0 translate(437 177)"]);
});

test("a tear that starts again as its last frame would show does not show that frame", () => {
  const {next} = sheddingBaby([0, 100]);
  for (let update = 0; update < 5; update++) next(100);
  assert.deepEqual(next(0, 100), ["baby", "#tear-left-0 translate(417 167)"]);
});

test("tears that the baby stops shedding play out where they fall", () => {
  // The sound lasts three updates. The tears keep their frames' own distance from then on, whatever the baby does.
  // Word 100 fails the sound chance of 25, and from the next update on the percentChance(2) of the tears on the baby.
  const {baby, next} = sheddingBaby([0, 100], {frames: 3});
  next(100);
  assert.deepEqual(next(100), ["baby", "#tear-left-1 translate(414 166)"]);
  assert.deepEqual(next(100, 100), ["baby", "#tear-left-2 translate(411 166)"]);
  baby.moveTo(600, 300);
  assert.deepEqual(next(100, 100), ["baby", "#tear-left-3 translate(411 166)"]);
  // The cry keeps drawing for tears and sound (100 misses both). It holds off the first
  // held action's request for the player while the burst beside the baby ends.
  baby.pointer("pointerdown", 600, 300);
  assert.deepEqual(next(100, 100, 0, 0, 0, 0), ["baby", "#tear-left-4 translate(411 166)"]);
  assert.deepEqual(next(100, 100), ["baby", "#tear-left-5 translate(411 166)"]);
  assert.deepEqual(next(100, 100), ["baby"]);
});

test("a tear of an eye that the face turns away does not start, and one that falls goes behind the baby", () => {
  // A face turned to 46 hides the right eye's side, whose draw passes without a start.
  const {falling, next} = sheddingBaby([100, 0], {head: 46, frames: 12});
  assert.deepEqual(next(0, 0), ["baby", "#tear-left-0 translate(417 167)"]);
  // HandleCrying sees the previous heading. PopScript turns the head for the following update.
  falling.head = -46;
  assert.deepEqual(next(0), ["baby", "#tear-left-0 translate(417 167)"]);
  assert.deepEqual(next(0), ["#tear-left-1 translate(414 166)", "baby", "#tear-right-0 translate(348 165)"]);
  // A hidden tear can start again after its last frame. The right side started two updates later.
  for (let update = 0; update < 4; update++) next();
  // The right eye's anchor is (474, 266). Its last two frames have centers (110, 95) and (116, 93).
  assert.deepEqual(next(0), ["#tear-left-0 translate(417 167)", "baby", "#tear-right-4 translate(364 171)"]);
  assert.deepEqual(next(100), ["#tear-left-0 translate(417 167)", "baby", "#tear-right-5 translate(358 173)"]);
});

// The baby's state for a room with the poop, with `diaper` as its loaded diaper, or null for the first update to load
// it. Making the state draws the talk wait, the baby's own sound and the draw of DumbDownVocalization (words 0, 0 and 0).
function poopState(diaper, stored = null, dictionary = null, resumeRhythms) {
  const doc = {getElementById: id => id === "baby-voice" ? {dataset: {babble: BABBLE.join(","),
                 phonemes: dictionary && lessonTones}} :
                 id === "babyz-voice-words" && dictionary ? {textContent: JSON.stringify(dictionary)} :
                 id === "babyz-storage" && stored ? {dataset: stored, resumeRhythms} : null,
               addEventListener() {}};
  const state = createBabyState(doc, draws([0, 0, 0]), () => null);
  state.diaper = diaper;
  return state;
}

// The baby has been playing for 2,520 updates, with 31 whole minutes since the last dirty diaper.
// Keep goal 8 through this update and leave both the extra goal (word 60) and hiccups (word 4) out.
function checkShortCountdown({seconds = 1860, countdown = 4000, ticks = 2520, run = ticks, away = 0,
                              priorRun = 0, fullness = 80, peer, held}, draws, expected) {
  const now = () => 10_000_000;
  const state = unmindful(poopState({status: 0, time: 10_000 - seconds, countdown, block: 0}));
  const options = {voice: true, poop: true, entry: "24,24", sit: 4, now};
  const baby = idleBaby({...options, state, stored: {fullness: String(fullness)}});
  if (held) {
    baby.nodes["held-reference-1"] = baby.nodes["held-reference-0"];
    baby.press();
  } else {
    baby.words.push(0, 0, 0);
    baby.entered();
  }
  if (peer) {
    const other = idleBaby({...options, shared: baby, words: [0, 0, 0],
                            state: poopState({status: 0, time: 10_000 - peer.seconds, countdown: peer.countdown, block: 0})});
    other.entered();
    if (peer.absent) other.room.setAttribute("display", "none");
  }
  Object.assign(state, {ticks, developmentTicks: run, awayTicks: away, priorRunUpdates: priorRun});
  baby.words.push(...draws, ...(held ? [] : [60]), 4);
  baby.update();
  assert.deepEqual(state.diaper, {status: 0, time: 10_000 - seconds, countdown: expected, block: 140});
  assert.deepEqual(baby.words, []);
  assert.deepEqual(baby.diapers(), []);
}

test("the short diaper countdown counts room arrivals and the previous group but skips time left in a crib", () => {
  checkShortCountdown({ticks: 2510, run: 2520, fullness: 81}, [20, 0], 210);
  checkShortCountdown({ticks: 2510, run: 2519, away: 50, fullness: 81}, [20], 3999);
  checkShortCountdown({ticks: 0, run: 0, priorRun: 2520, fullness: 81}, [20, 0], 210);
});

test("the short diaper countdown takes a full meal or the room's five percent chance", () => {
  // Even a full baby draws the room chance first. The next draw takes either end of rand2(15, 120).
  checkShortCountdown({fullness: 81}, [20, 420], 120 * 14);
  checkShortCountdown({}, [20], 3999);
  checkShortCountdown({}, [16, 0], 15 * 14);
  checkShortCountdown({seconds: 10_000}, [16, 0], 210); // A fresh baby's previous dirty time is zero.
  checkShortCountdown({held: true}, [16, 4], 16 * 14);
});

test("the short diaper countdown needs 31 whole minutes, 2521 updates and over 1680 counts left", () => {
  checkShortCountdown({seconds: 1859, fullness: 81}, [0], 3999);
  checkShortCountdown({ticks: 2519, fullness: 81}, [0], 3999);
  checkShortCountdown({countdown: 1681, fullness: 81}, [], 1680);
  checkShortCountdown({countdown: 1682, fullness: 81}, [20, 0], 210);
});

test("a playmate's recent or imminent dirty diaper blocks only the room draw for a short diaper countdown", () => {
  const recent = {seconds: 659, countdown: 1681};
  checkShortCountdown({peer: recent}, [], 3999);
  checkShortCountdown({peer: recent, fullness: 81}, [0], 210);
  checkShortCountdown({peer: {...recent, absent: true}}, [16, 0], 210);
  checkShortCountdown({peer: {seconds: 660, countdown: 1680}}, [], 3999);
  checkShortCountdown({peer: {seconds: 660, countdown: 1681}}, [16, 0], 210);
});

test("a periodic goal draw can queue a look behind the entry at 14 percent and skips it at 15", () => {
  for (const [chance, expected] of [[14, "lookAroundAtToys"], [15, "babble"]]) {
    const state = poopState({status: 0, time: 0, countdown: 5000, block: 0});
    const baby = idleBaby({voice: true, poop: true, entry: "24,24", sit: 3, state, words: [0, 0, 0]});
    baby.entered();
    // At 14, word 1004 draws LookAroundAtToys. In both cases word 4 skips the hiccups.
    baby.words.push(...(chance === 14 ? [56, 1004, 4] : [60, 4]));
    baby.updates(2);
    assert.deepEqual(baby.words, []);
    assert.deepEqual(baby.resumes(), []);
    // Only a still-empty queue will draw again here. Word 0 would choose Babble.
    baby.words.push(...Array(8).fill(0));
    baby.update();
    assert.deepEqual(baby.resumes(), [expected]);
  }
});

test("the first update loads the diaper as LoadBabyBiorhythms does, from the status the page was prepared with", () => {
  // The follow-up's action 23 and action 2 play as in the test of the baby's voice (words 0, 0 and 0), and action 2's
  // 400 frames keep the entry's goal 8, which draws nothing.
  const state = poopState(null);
  const baby = idleBaby({voice: true, poop: true, entry: "24,24", sit: 400, diaper: "1", state, words: [0, 0, 0],
                         now: () => 1_234_000_000});
  baby.entered();
  // percentChance(20) fails for word 80, a 20, so the countdown is rand2(2, 30) x 840, 1,680 for word 0. The dirty
  // diaper keeps the time of the load and draws the countdown again, rand2(30, 90) x 840, 32 x 840 for word 8, which
  // the update then counts down by 1. The block fails the 5 percent for the word the baby wants to say (word 20) and
  // the extra goal (word 60), then skips hiccups (word 4).
  baby.words.push(80, 0, 8, 20, 60, 4);
  baby.update();
  assert.deepEqual(baby.words, []);
  assert.deepEqual(state.diaper, {status: 1, time: 1_234_000, countdown: 26_879, block: 140});
  assert.equal(state.voice.wanted, -1);
  assert.deepEqual(baby.diapers(), []);
  assert.equal(baby.diaperStatus(), "1");
});

test("a short return uses a clean diaper's saved countdown without either load draw", () => {
  for (const countdown of [0, 1, 234]) {
    const state = poopState(null);
    const stored = {diaperCountdown: String(countdown), diaperTime: "999"};
    const baby = idleBaby({voice: true, poop: true, entry: "24,24", sit: 400, state, stored, words: [0, 0, 0]});
    baby.entered();
    baby.words.push(60, 4); // Skip the extra goal and hiccups. The entry still blocks the poop goal.
    baby.update();
    assert.deepEqual(baby.words, []);
    assert.deepEqual(state.diaper, {status: 0, time: 999, countdown: Math.max(0, countdown - 1), block: 140});
  }
});

test("a short return with a dirty diaper redraws only the dirty timer and resets the time", () => {
  const state = poopState(null), stored = {diaperCountdown: "234", diaperTime: "999"};
  const baby = idleBaby({voice: true, poop: true, entry: "24,24", sit: 400, diaper: "1", state, stored,
                         words: [0, 0, 0], now: () => 1_234_000_000});
  baby.entered();
  baby.words.push(8, 20, 60, 4); // Draw 32 minutes, then skip the word, extra goal and hiccups.
  baby.update();
  assert.deepEqual(baby.words, []);
  assert.deepEqual(state.diaper, {status: 1, time: 1_234_000, countdown: 26_879, block: 140});
});

test("a long return uses the dirty timer saved at load without drawing again after entry", () => {
  const stored = {diaperCountdown: String(32 * 840), diaperTime: "1234000"};
  const state = poopState(null, stored, null, {block: 0, dirty: 0});
  const baby = idleBaby({voice: true, poop: true, entry: "24,24", sit: 400, diaper: "1", state, stored,
                         words: [0, 0, 0], now: () => 1_234_005_000});
  baby.entered();
  baby.words.push(20, 60, 4); // Skip the word, extra goal and hiccups.
  baby.update();
  assert.deepEqual(baby.words, []);
  assert.deepEqual(state.diaper, {status: 1, time: 1_234_000, countdown: 26_879, block: 140});
  assert.ok(Number.isInteger(state.dirtySince));
});

test("a run-out poop countdown draws the poop after the entry's goal, and metascript 360 plays action 645", () => {
  // The entry's goal 8 sets byte 0x15f, so the first update's block does not draw the poop. The follow-up plays as in
  // the test of the baby's voice (words 0, 0 and 0).
  const state = poopState({status: 0, time: 0, countdown: 1, block: 0});
  const baby = idleBaby({voice: true, poop: true, entry: "24,24", state, words: [0, 0, 0]});
  assert.deepEqual(baby.entered(), ["idle-sit-0"]);
  assert.deepEqual(baby.words, []);
  // The update that finds the follow-up at its end runs the block, which gives no hiccups (word 4), and draws among
  // Babble, the idle goal, LookAroundAtToys and the poop, 950 in all: word 1804 draws 451, the poop. Plan 28 plays
  // metascript 360: word 0 passes the look at the user, action 13 only aims fudgers, and action 2 plays once for
  // word 0.
  baby.words.push(60, 4, 1804, 0, 0);
  assert.deepEqual(baby.update(), ["idle-sit-0"]);
  assert.deepEqual(baby.resumes(), ["poop"]);
  assert.deepEqual(baby.words, []);
  // Action 12, then the 50 and the 90 percent fail for words 200 and 360, and the else block plays action 645 behind
  // the transition from state 24 to 3. Its second frame pushes the vocal action 109, whose second frame says its sound.
  baby.words.push(200, 360);
  assert.deepEqual(baby.updates(3), [["reach-24-3-0"], ["poop-sit-0"], ["poop-sit-1"]]);
  assert.deepEqual(baby.words, []);
  assert.deepEqual(baby.voices(), ["23a"]);
  // Action 13, and action 2 once (word 0) from state 3, in the frames of transition 286 and action 2.
  baby.words.push(0);
  assert.deepEqual(baby.updates(2), [["planner-0"], ["planner-1"]]);
  assert.deepEqual(baby.voices(), ["109a"]);
  // The update that finds the metascript at its end: step 6 fails percentChance(3) for word 12, a 3, and in the plan's
  // first 3 seconds plays metascript 360 again: word 0 passes the look, then action 13 and action 2 once (word 0).
  baby.words.push(12, 0, 0);
  assert.deepEqual(baby.update(), ["idle-sit-0"]);
  assert.deepEqual(baby.words, []);
  assert.deepEqual(baby.diapers(), []);
  assert.equal(baby.diaperStatus(), "0");
});

function soiledDiaper(talk, choice) {
  // The follow-up plays as in the test above (words 0), and the first update's block gives no hiccups (word 4).
  const state = poopState({status: 0, time: 0, countdown: 1, block: 0});
  const baby = idleBaby({voice: true, poop: true, entry: "24,24", sit: 50, state, words: [0, 0, 0, 60, 4],
                         now: () => 1_234_000_000});
  baby.entered();
  // The follow-up's action 2 plays its 50 frames, so the update that finds it at its end, the 50th, draws the poop as
  // in the test above, and the poop's action 2 plays 50 frames from that update.
  baby.words.push(1804, 0, 0);
  baby.updates(50);
  assert.deepEqual(baby.words, []);
  assert.deepEqual(baby.resumes(), ["poop"]);
  // In the 100th update action 12 plays, the 50 percent fails (word 200), the 90 percent passes (word 0) and puts
  // action 361 on the layer, the 30 percent fails (word 200), and action 2 plays once more (word 0). The layer's second
  // frame, in the next update, says its sound.
  baby.words.push(200, 0, 200, 0);
  baby.updates(51);
  assert.deepEqual(baby.words, []);
  assert.deepEqual(baby.voices(), ["23a", "361a"]);
  // HandleBiorhythms' block, which ran in the first update, runs again in the 142nd: the poop is due, its draw (word 0)
  // gives the poop at priority 99, and AddGoal refuses it, as the active goal is the poop at that priority. The block
  // gives no hiccups (word 4).
  baby.words.push(0, 60, 4);
  baby.updates(48);
  assert.deepEqual(baby.words, []);
  assert.deepEqual(baby.diapers(), []);
  // In the 150th update, 100 updates, 7 seconds, into the plan, step 6 fails percentChance(3) (word 12) and
  // percentChance(50) (word 200) and dirties the diaper, which restarts the countdown at rand2(30, 90) x 840 (word 0). It
  // passes percentChance(75) (word 0), draws rand2(3, 8) for an emotion (word 0) and plays metascript 362, whose first
  // action is action 2. The block's count is 8 updates past its pass.
  if (talk) Object.assign(state.voice, {tones: JSON.parse(lessonTones),
    words: speechMemory({concepts: [{concept: 33, entries: [{words: [], talk}]}]})});
  baby.words.push(12, 200, 0, 0, 0);
  if (choice !== undefined) baby.words.push(choice);
  assert.deepEqual(baby.update(), ["idle-sit-0"]);
  assert.deepEqual(baby.words, []);
  assert.deepEqual(baby.diapers(), [1]);
  assert.equal(baby.diaperStatus(), "1");
  assert.deepEqual(state.diaper, {status: 1, time: 1_234_000, countdown: 25_200, block: 132});
  assert.equal(state.voice.wanted, 33);
  return baby;
}

test("past the plan's first 3 seconds the poop dirties the diaper and plays metascript 362", () => {
  const baby = soiledDiaper();
  // Step 13 counts the talk wait of 42 down without a draw.
  assert.deepEqual(baby.update(), ["idle-sit-1"]);
  assert.deepEqual(baby.words, []);
});

test("a fresh dirty diaper prompts the chosen word after 42 updates and repeats it during the same script", () => {
  // The second pronunciation is weaker. Word 4 selects it at the start of 362. All later draws favor the first.
  const baby = soiledDiaper([[0, [0]], [1, [1]]], 4);
  const {voice, development} = baby.state;
  baby.updates(41);
  assert.equal(voice.token, -1);
  assert.deepEqual(baby.voices(), []);
  development[1] = 7;
  baby.words.push(0, 0); // Tiredness and a five-second wait.
  baby.update();
  assert.deepEqual([voice.token, voice.drama, voice.repeats, baby.words], [126, 1, 0, []]);
  baby.words.push(...Array(40).fill(0));
  baby.updates(3);
  assert.deepEqual(baby.voices(), ["126a"]);
  baby.updates(66);
  assert.equal(voice.token, -1);
  baby.update();
  assert.equal(voice.token, 126);
  assert.deepEqual(voice.words.concepts.get(33).alternatives.map(word => word.strength), [50, 20]);
});

test("the dirty diaper request can become a baby sound or an attempt, and stays silent without a word", () => {
  for (const [stage, talk, action] of [[0, [[0, [1]]], 25], [1, [[0, [1]]], 120], [7, [], -1]]) {
    const baby = soiledDiaper(talk);
    baby.state.development[1] = stage;
    baby.words.push(...Array(12).fill(0));
    baby.updates(42);
    assert.equal(baby.state.voice.token, action);
    baby.updates(3);
    assert.deepEqual(baby.voices(), action === -1 ? [] : [action + "a"]);
  }
});

test("a waiting sound keeps its place when the dirty diaper request comes due", () => {
  const baby = soiledDiaper([[0, [1]]]);
  baby.state.development[1] = 7;
  baby.updates(41);
  // Two frames remain at the start of this turn. The voice cannot take the waiting sound yet.
  baby.state.layer = {name: "22", frames: 3, shown: 0, sounds: [], pairs: [], count: 1};
  baby.state.voice.token = 27;
  // The next request still waits seven seconds. Then pick script 0 for action 27 and restart the ordinary talk wait.
  baby.words.push(8, 0, 0, 0);
  baby.updates(3);
  assert.deepEqual(baby.voices(), []);
  baby.update();
  assert.deepEqual(baby.voices(), ["27a"]);
  assert.deepEqual(baby.words, []);
  baby.words.push(...Array(40).fill(0));
  // Of those four updates, the first made the request and three counted down the next 98.
  baby.updates(94);
  assert.equal(baby.state.voice.token, -1);
  baby.update();
  assert.equal(baby.state.voice.token, 126);
});

test("plan 28 refuses a toy offered before its first action and checks the hand again on its next pass", () => {
  for (const [word, sound] of [[0, 108], [4, 361], [8, 361], [12, 109]]) {
    const state = poopState({status: 0, time: 0, countdown: 1, block: 0});
    const baby = idleBaby({voice: true, poop: true, cry: true, entry: "24,24", sit: 50, state, words: [0, 0, 0, 60, 4]});
    for (const node of Object.values(baby.nodes)) if (node.dataset?.hitBalls) node.dataset.headBall = "0,-10";
    baby.nodes.ball = movableToy(500, 320);
    baby.entered();
    // The hand comes near for the seventh-update check at 49. The countdown then draws the poop at 50.
    baby.updates(48);
    baby.handTakes("ball");
    baby.update();
    // The refusal's first script plays action 280, variant 2, behind the transition into state 3.
    baby.words.push(1804, word, 0, 8);
    assert.deepEqual(baby.update(), ["reach-24-3-0"]);
    assert.deepEqual(baby.resumes(), ["poop"]);
    assert.equal(state.voice.token, sound);
    assert.deepEqual(baby.voices(), ["23a"]);
    // Action 108 alone has two authored voice scripts. The others need only the two talk-wait draws.
    baby.words.push(...(sound === 108 ? [0] : []), 0, 0);
    assert.deepEqual(baby.update(), ["cry-280-2-0"]);
    assert.equal(state.voice.token, -1);
    baby.handTakes("");
    // Step 6 repeats step 4. With the offer gone the ordinary action 360 returns to sitting.
    baby.words.push(12, 0, 0);
    assert.deepEqual(baby.update(), ["planner-0"]);
    assert.deepEqual(baby.voices(), [sound + "a"]);
    assert.deepEqual([baby.words, baby.diapers(), baby.resumes()], [[], [], ["poop"]]);
  }
});

test("a toy held before the face of a baby that poops is never tested, as the poop's priority is 99", () => {
  // The poop of the test above, with a ball in the hand 30 pixels below ball 63 from the update that draws the poop.
  // The offer test skips an active goal of priority 99 or more (0x55673a-0x55673e) and makes no draw, where its draw
  // would leave the offer at a 75 percent chance and otherwise delete the poop for the reach
  // (babyz/bugs/port/a-toy-held-to-the-babys-face-broke-off-its-poop-or-its-dance.md).
  const state = poopState({status: 0, time: 0, countdown: 1, block: 0});
  const baby = idleBaby({voice: true, poop: true, entry: "24,24", sit: 50, state, words: [0, 0, 0, 60, 4],
                         now: () => 1_234_000_000});
  for (const node of Object.values(baby.nodes)) if (node.dataset?.hitBalls) node.dataset.headBall = "0,-10";
  baby.nodes.ball = movableToy(500, 320);
  baby.entered();
  baby.words.push(1804, 0, 0);
  baby.updates(50);
  assert.deepEqual(baby.resumes(), ["poop"]);
  baby.handTakes("ball");
  baby.words.push(200, 0, 200, 0);
  baby.updates(51);
  baby.words.push(0, 60, 4);
  baby.updates(48);
  assert.deepEqual(baby.words, []);
  assert.deepEqual(baby.diapers(), []);
});

test("a diaper dirty for more than 15 minutes starts a cry about it, which says no word, and the cry stops later", () => {
  // Action 2's 400 frames keep the entry's goal 8. The diaper got dirty 16 minutes before the first update.
  let time = (1_000_000 + 16 * 60) * 1000;
  const state = poopState({status: 1, time: 1_000_000, countdown: 100_000, block: 0});
  const baby = idleBaby({voice: true, poop: true, entry: "24,24", sit: 400, state, words: [0, 0, 0], now: () => time});
  baby.entered();
  // Every draw is word 0. The first update's block makes concept 33 the word the baby wants to say and starts a cry
  // about it, and the cry pushes sound 112.
  baby.words.push(...Array(1000).fill(0));
  baby.update();
  assert.deepEqual(baby.stages(), [0]);
  assert.equal(state.voice.wanted, 33);
  assert.deepEqual(baby.voices(), ["23a"]);
  // Each time the cry may sound, at most every 3 seconds, its percentChance(20) for the word passes and takes the
  // sound's place, so the next 140 updates say only that first sound, and the cry goes on.
  baby.updates(140);
  assert.deepEqual(baby.voices(), ["112a"]);
  assert.deepEqual(baby.stages(), [0]);
  // The block's next pass, with the clock a minute after the diaper got dirty, stops the cry at percentChance(10).
  time = (1_000_000 + 60) * 1000;
  baby.update();
  assert.deepEqual(baby.stages(), [0, -1]);
});

// The chicken pox (babyz/illness.md#the-spots): which of the baby's seventeen spots show, a "1" for each.
test("the chicken pox shows trunc(trunc(6 x the level's distance from 0 or 100 / 4) x 17 / 100) spots", () => {
  const none = "0".repeat(17);
  // The set-up starts with every spot hidden. Level 3 shows none, as trunc(18 / 4) x 17 is below 100.
  assert.equal(chickenPoxSpots(3, null, [], draws([])), none);
  // Level 4 shows 1: of the 17 hidden spots, word 8 takes the one at (8 >> 2) modulo 17, spot 2.
  assert.equal(chickenPoxSpots(4, null, [], draws([8])), "00100000000000000");
  // Level 10 shows 2. Each draw takes a spot among those still hidden, in their order: spot 1 of 17, then the spot at
  // 1 of the other 16, spot 2.
  assert.equal(chickenPoxSpots(10, null, [], draws([4, 4])), "01100000000000000");
  // 50 shows 12, and a level past 50 shows as many as the level as far below 100: 12 at 51, 10 at 60 and none at 97.
  const twelve = "11111111111100000";
  assert.equal(chickenPoxSpots(50, twelve, [], draws([])), twelve);
  assert.equal(chickenPoxSpots(51, twelve, [], draws([])), twelve);
  // Going down, each draw takes a spot among those that show: the one at 4 of 12, spot 4, and the one at 0 of 11.
  assert.equal(chickenPoxSpots(60, twelve, [], draws([16, 0])), "01110111111100000");
  assert.equal(chickenPoxSpots(97, "01100000000000000", [], draws([4, 0])), none);
});

test("the chicken pox sets no spots up over a garment but the diaper, and a jumper keeps them as they are", () => {
  // A garment of kinds 2 to 20, here a shirt (kind 6) or a garment of the bubble suit (18), stops the set-up, and the
  // routine returns before it keeps the level. The diaper (kind 1) does not.
  assert.equal(chickenPoxSpots(4, null, [6], draws([])), null);
  assert.equal(chickenPoxSpots(4, null, [18], draws([])), null);
  assert.equal(chickenPoxSpots(4, null, [1], draws([0])), "10000000000000000");
  // Once set up, the spots follow the level under any garment but a jumper (kind 3).
  assert.equal(chickenPoxSpots(4, "0".repeat(17), [6], draws([0])), "10000000000000000");
  assert.equal(chickenPoxSpots(4, "0".repeat(17), [1, 3], draws([])), null);
  assert.equal(chickenPoxSpots(4, null, [3], draws([])), null);
});

// The biorhythms' block (HandleSickness) on a page with the poop: the stored brain values and the illness kept.
function sickBaby(stored, wornKinds) {
  const state = poopState({status: 0, time: 0, countdown: 100_000, block: 0});
  if (stored.visits !== undefined) state.visits = Number(stored.visits);
  return idleBaby({voice: true, poop: true, entry: "24,24", sit: 400, state, words: [0, 0, 0], stored,
                   live: !!wornKinds, crawl: !!wornKinds, wornKinds});
}

// A live play room with biorhythms and a rattle. The authored entry has no live turn draw.
function choosingBaby(draws, preferences = {}, resumeRhythms) {
  const stored = {fullness: "70", ...preferences};
  // A recent diaper change keeps the short countdown draw out of the toy choices.
  const state = poopState({status: 0, time: 100_000, countdown: 4000, block: 0}, stored, null, resumeRhythms);
  const toy = movableToy(500, 690);
  toy.id = toy.dataset.toyKind = "rattle";
  const baby = idleBaby({voice: true, poop: true, crawl: true, live: true, spins: true, walk: true, play: true,
                         toys: [toy], entry: "24,24", sit: 400, state, stored, words: [...draws], now: () => 100_000_000});
  baby.binding.enter();
  assert.deepEqual(baby.words, []);
  return {baby, state};
}

test("a fresh baby can choose a favorite toy on entry and a listed dislike rules it out", () => {
  // Draw 19 passes, 60 skips the player and word 8 picks the rattle. A second entry keeps the choice.
  const {baby, state} = choosingBaby([76, 240, 8]);
  assert.deepEqual(state.want, {concept: 90, strength: 50, start: 0});
  assert.equal(state.favoriteToy, 90);
  baby.binding.enter();
  assert.deepEqual(baby.sent("request"), [{concept: 90}]);
  assert.deepEqual(baby.sent("favorite-toy"), [{concept: 90, time: 100_000}]);
  assert.equal(choosingBaby([76, 240, 8], {dislikedToys: "90"}).state.favoriteToy, 91);
  // At 20 the initial draw misses. A new baby still sets the time of its empty choice.
  const skipped = choosingBaby([80]);
  assert.deepEqual(skipped.baby.sent("favorite-toy"), [{concept: -1, time: 100_000}]);
  assert.equal(skipped.state.want, null);
});

test("a want for the player, food or a toy follows the fullness test and the extra favorite draw", () => {
  // At fullness 69 a draw of 9 asks for food. A previous favorite toy can answer when the food list is empty.
  assert.equal(choosingBaby([0, 240, 36, 12], {fullness: "69"}).state.favoriteFood, 111);
  const toy = choosingBaby([0, 240, 36, 80], {fullness: "69", favoriteToys: "90"});
  assert.equal(toy.state.want.concept, 90);
  assert.equal(toy.state.favoriteToy, -1);
  // Below 60 the baby can want the player. A draw below 20 replaces even that choice.
  const held = choosingBaby([0, 236, 80]);
  assert.equal(held.state.want.concept, 31);
  held.baby.words.push(...Array(20).fill(0));
  held.baby.press();
  assert.equal(held.state.want, null);
  assert.deepEqual(held.baby.sent("request"), [{concept: 31}, {concept: -1}]);
  assert.equal(choosingBaby([0, 236, 76, 8]).state.want.concept, 90);
});

test("the food draw on entry waits a whole day from the last toy choice", () => {
  // The page opens at second 100,000. Only 13,600 or earlier reaches a whole day.
  const stored = {favoriteToy: "90", favoriteToyTime: "13600", favoriteFood: "111", favoriteFoodTime: "99999"};
  assert.equal(choosingBaby([80], {...stored, favoriteToyTime: "13601"}).state.favoriteFood, 111);
  assert.equal(choosingBaby([80, 120], stored).state.favoriteFood, 111);
  const cleared = choosingBaby([80, 116, 200], stored);
  assert.deepEqual(cleared.baby.sent("favorite-food"), [{concept: -1, time: 100_000}]);
  assert.equal(cleared.state.favoriteToy, 90);
  assert.equal(cleared.state.favoriteToyTime, 13_600);
  assert.equal(choosingBaby([80, 116, 196, 8], {...stored, favoriteFood: "-1"}).state.favoriteFood, 110);
  // Picking the same toy again resets its time, so the food draw no longer runs.
  const repeated = choosingBaby([0, 240, 76], stored);
  assert.deepEqual(repeated.baby.sent("favorite-toy"), [{concept: 90, time: 100_000}]);
  assert.equal(repeated.state.favoriteFood, 111);
});

test("a continuing baby skips both arrival choices and can still ask during play", () => {
  // A day has passed since the toy choice. A new visit could clear the favorite food here.
  const {baby, state} = choosingBaby([], {continuingVisit: "true", favoriteToy: "90",
                                         favoriteToyTime: "13600", favoriteFood: "111"});
  assert.equal(state.want, null);
  assert.deepEqual([state.favoriteToy, state.favoriteToyTime, state.favoriteFood], [90, 13600, 111]);
  for (const event of ["request", "favorite-food", "favorite-toy"]) assert.deepEqual(baby.sent(event), []);
  // The ordinary biorhythm block can still pick the player.
  baby.words.push(0, 0, 0);
  baby.entered();
  baby.words.push(60, 4, 396, 76, 236, 80);
  baby.update();
  assert.deepEqual(baby.sent("request"), [{concept: 31}]);
  assert.deepEqual(state.dramaFour, [state.ticks]);
  assert.deepEqual(baby.words, []);
});

test("a continuing baby can first forget the original request at 140 shell updates", () => {
  for (const elapsed of [138, 139]) {
    const want = {concept: 90, strength: 50, elapsed};
    const {baby, state} = choosingBaby([], {continuingVisit: "true"}, {want, requests: [elapsed]});
    assert.deepEqual(state.want, {concept: 90, strength: 50, start: -elapsed});
    baby.words.push(0, 0, 0);
    baby.entered();
    // At 140, a draw of 24 forgets a request of strength 50. The recent mark still blocks a new one.
    baby.words.push(...(elapsed === 139 ? [96] : []), 60, 4, 0, 0);
    baby.update();
    assert.deepEqual(baby.words, []);
    assert.equal(state.want?.concept ?? null, elapsed === 139 ? null : 90);
    assert.deepEqual(baby.sent("request"), elapsed === 139 ? [{concept: -1}] : []);
  }
});

test("two recent requests hold off the next choice across Play Together until the older reaches 8400 updates", () => {
  for (const age of [8398, 8399]) {
    const {baby, state} = choosingBaby([], {continuingVisit: "true"}, {requests: [1, age]});
    baby.words.push(0, 0, 0);
    baby.entered();
    // A draw of two leaves zero urgency with both marks and 50 percent with just one.
    baby.words.push(60, 4, 4, 196, ...(age === 8399 ? [76, 236, 80] : []));
    baby.update();
    assert.deepEqual(baby.words, []);
    assert.equal(state.want?.concept ?? null, age === 8399 ? 31 : null);
  }
});

test("the biorhythm block can choose a toy and remembers the request for drama variable four", () => {
  const {baby, state} = choosingBaby([80]);
  baby.words.push(0, 0, 0);
  baby.entered();
  // No hiccups, urgency 100, a draw below 20, skip the player and choose the rattle.
  baby.words.push(60, 4, 396, 76, 240, 8);
  baby.update();
  assert.equal(state.want.concept, 90);
  assert.deepEqual(state.dramaFour, [state.ticks]);
  assert.deepEqual(baby.words, []);
  // With a draw of one and one recent request urgency falls to zero, so the next draw stops here.
  state.diaper.block = 0;
  baby.words.push(60, 4, 0, 0);
  baby.update();
  assert.deepEqual(baby.words, []);
  assert.equal(state.favoriteToy, 90);
});

test("hunger and a dirty diaper still prompt a baby in the hand, without starting floor goals", () => {
  // Only sixteen complete minutes allow the independent cry draw. Both ages allow the word request.
  for (const seconds of [959, 960]) {
    const state = poopState({status: 1, countdown: 4000, time: 0, block: 0});
    const baby = idleBaby({state, voice: true, poop: true, stored: {fullness: "9"}, words: Array(40).fill(0),
                           now: () => seconds * 1000});
    baby.press();
    baby.update();
    assert.equal(state.want?.concept, 108);
    assert.deepEqual(baby.sent("favorite-food"), [{concept: 108, time: seconds}]);
    assert.equal(state.voice.wanted, 33);
    assert.equal(state.voice.cry?.concept, seconds === 960 ? 33 : undefined);
    assert.deepEqual(baby.sent("crying-stage"), seconds === 960 ? [{stage: 0}] : []);
    assert.deepEqual(baby.resumes(), []);
    assert.equal(state.diaper.block, 140);
    assert.equal(state.diaper.countdown, 3999);
  }
});

test("a baby in the hand can start hiccuping and pick a word without starting a floor goal", () => {
  const dictionary = {concepts: [{concept: 36, entries: [{words: [], talk: [[0, [0]]]}]}]};
  const state = unmindful(poopState({status: 0, countdown: 4000, block: 0}, null, dictionary));
  const baby = idleBaby({state, voice: true, poop: true});
  baby.nodes["held-reference-1"] = baby.nodes["held-reference-0"];
  baby.press();
  // Pass 1% and 30% for hiccups, then 25% and 50% for one of the two family words.
  baby.words.push(0, 116, 96, 196, 4);
  baby.update();
  assert.equal(state.hiccups, true);
  assert.equal(state.voice.wanted, 36);
  assert.deepEqual(baby.resumes(), []);
  assert.equal(state.ticks, 0);
  baby.words.push(196, 16);
  assert.deepEqual(blink(baby, state, "opened"), [353, 100]);
  assert.equal(state.hiccups, false);
  assert.deepEqual(baby.words, []);
});

for (const place of ["in the hand", "after landing"]) {
  test(`a food request can expire ${place} while the favorite is kept`, () => {
    const state = unmindful(poopState({status: 0, countdown: 4000, block: 0}));
    const stored = {fullness: "9"};
    const baby = idleBaby({state, voice: true, poop: true, stored});
    for (let i = 1; i <= 142; i++) baby.nodes["held-reference-" + i] = baby.nodes["held-reference-0"];
    baby.press();
    state.voice.wait = 200;
    baby.words.push(16, 4); // Choose peas and skip the hiccups.
    baby.update();
    assert.deepEqual(state.want, {concept: 112, strength: 50, start: 1});
    stored.fullness = "30";
    baby.updates(138);
    assert.deepEqual(baby.resumes(), []);
    const floor = place === "after landing";
    if (floor) {
      baby.words.push(40, 0, 1004, 0, 0); // Land, resume LookAroundAtToys and look at a point in the empty room.
      baby.pointer("pointermove", 500, 590);
      baby.pointer("pointerup", 500, 590);
    }
    baby.updates(2);
    assert.equal(state.want.concept, 112);
    assert.deepEqual(baby.resumes(), floor ? ["lookAroundAtToys"] : []);
    // The next block forgets the request at 24%. Only the floor checks for another goal.
    baby.words.push(96, ...(floor ? [60] : []), 4);
    baby.update();
    assert.equal(state.want, null);
    assert.equal(state.favoriteFood, 112);
    assert.deepEqual(baby.sent("favorite-food"), [{concept: 112, time: 0}]);
    assert.deepEqual(baby.sent("request"), [{concept: 112}, {concept: -1}]);
    assert.deepEqual(baby.words, []);
  });
}

test("a carried baby can pick a toy on the periodic want check and mark drama variable four", () => {
  const {baby, state} = choosingBaby([80]);
  baby.nodes["held-reference-1"] = baby.nodes["held-reference-0"];
  baby.press();
  // Skip hiccups, then pass urgency and 20%, pass over the player and pick the rattle.
  baby.words.push(4, 396, 76, 240, 8);
  baby.update();
  assert.deepEqual(state.want, {concept: 90, strength: 50, start: 1});
  assert.deepEqual(state.dramaFour, [1]);
  assert.deepEqual(baby.resumes(), []);
  assert.deepEqual(baby.words, []);
});

test("hunger picks a current favorite among foods the baby will accept", () => {
  // Below ten there is no first draw. From ten to 29 a four percent draw passes and five fails.
  // Word 4 on the food list skips the disliked cracker. The last word 4 always skips the hiccups.
  for (const [fullness, dislikedFoods, draws, favorite] of [
    ["9", "", [0], 108], ["9", "109,112", [4], 110], ["10", "", [20], -1],
    ["29", "", [16, 32], 116], ["30", "", [], -1], ["9", "108,109,110,111,112,113,114,115,116", [], -1],
  ]) {
    const state = poopState({status: 0, countdown: 100_000, block: 0});
    const baby = idleBaby({voice: true, poop: true, entry: "24,24", sit: 400, state, words: [0, 0, 0],
                           stored: {fullness, dislikedFoods}});
    baby.entered();
    baby.words.push(...draws, 60, 4);
    baby.update();
    assert.equal(state.favoriteFood, favorite);
    assert.deepEqual(state.want, favorite === -1 ? null : {concept: favorite, strength: 50, start: state.ticks});
    assert.equal(state.voice.cry, null);
    assert.deepEqual(baby.words, []);
  }
});

test("a hungry baby draws from the saved favorites with the current one last", () => {
  // Word 8 takes the appended favorite. At 20 percent it stays. At 19 percent the baby redraws
  // the current favorite, then chooses again from the list, which may give a different food.
  for (const [current, dislikes, draws, wanted, changed] of [
    ["112", "", [8, 80], 112, null],
    ["112", "", [0, 80], 111, null],
    ["-1", "", [4, 76, 16, 0], 111, 112],
    ["112", "112", [4, 76, 0], 111, -1],
  ]) {
    const stored = {fullness: "9", favoriteFood: current, favoriteFoods: "111,108", dislikedFoods: dislikes};
    const state = poopState({status: 0, countdown: 100_000, block: 0}, stored);
    const baby = idleBaby({voice: true, poop: true, entry: "24,24", sit: 400, state, words: [0, 0, 0], stored});
    baby.entered();
    baby.words.push(...draws, 60, 4);
    baby.update();
    assert.equal(state.favoriteFood, changed ?? Number(current));
    assert.equal(state.want.concept, wanted);
    assert.deepEqual(baby.sent("favorite-food"), changed === null ? [] : [{concept: changed, time: 0}]);
    assert.deepEqual(baby.words, []);
  }
});

test("the current favorite outlasts the want, and a new hunger draw can ask for the same food", () => {
  const state = poopState({status: 0, countdown: 100_000, block: 0});
  const stored = {fullness: "9"};
  let time = 0;
  const baby = idleBaby({voice: true, poop: true, entry: "24,24", sit: 400, state, words: [0, 0, 0], stored,
                         now: () => time});
  baby.entered();
  baby.words.push(16, 60, 4);
  baby.update();
  assert.equal(state.favoriteFood, 112);
  stored.fullness = "30";
  // A ten-second-old want is forgotten on a draw below 25. The current favorite still rules out other foods.
  state.ticks += 139;
  state.developmentTicks += 139;
  state.diaper.block = 0;
  baby.words.push(96, 60, 4);
  baby.update();
  assert.equal(state.want, null);
  assert.equal(state.favoriteFood, 112);
  stored.fullness = "9";
  state.diaper.block = 0;
  // A 19 percent draw selects a new favorite. Peas alone pass, so rand2(0, 0) needs no word.
  time = 10_000;
  baby.words.push(76, 60, 4);
  baby.update();
  assert.equal(state.want.concept, 112);
  assert.deepEqual(baby.sent("favorite-food"), [{concept: 112, time: 0}, {concept: 112, time: 10}]);
  assert.deepEqual(baby.words, []);
});

function babyInPlay({dirty = false, level = 50, state = null} = {}) {
  const stored = {energy: "70", fullness: String(level), brain3: "0", brain5: "0", brain6: "0",
                  spots: "0".repeat(17), diaperCountdown: "40000"};
  const baby = idleBaby({voice: true, poop: true, entry: "24,24", sit: 400, diaper: dirty ? "1" : "0",
                         state: state ?? unmindful(poopState(null, stored)), stored, words: Array(240).fill(0)});
  baby.entered();
  baby.words.fill(50 * 4);
  return baby;
}

test("a continuing visit keeps the dirty diaper and waits for the next illness check", () => {
  const stored = {energy: "70", fullness: "50", brain3: "0", brain5: "0", brain6: "0", spots: "0".repeat(17),
                  diaperTime: "720", diaperCountdown: "12345", continuingVisit: "true"};
  const state = unmindful(poopState(null, stored, null, {active: 25_200, block: 2, dirty: 25_199, held: 20}));
  const baby = idleBaby({voice: true, poop: true, entry: "24,24", sit: 400, diaper: "1", state, stored,
                         words: Array(240).fill(200)});
  baby.entered();
  baby.updates(2);
  assert.deepEqual(state.diaper, {status: 1, time: 720, countdown: 12343, block: 0});
  assert.deepEqual(baby.sent("illness"), []);
  baby.update();
  assert.equal(state.diaper.block, 140);
  assert.equal(state.illness.sick, true);
  assert.equal(stored.brain5, "2");
});

test("the long play age interval continues through changes of group", () => {
  const state = unmindful(poopState(null, {continuingVisit: "true"}, null, {active: 1_209_598}));
  const baby = babyInPlay({state});
  baby.update();
  assert.deepEqual(baby.sent("age"), []);
  baby.update();
  assert.equal(baby.sent("age").length, 1);
  baby.update();
  assert.equal(baby.sent("age").length, 1);
});

test("illness during play counts active updates across rooms, skips time away and starts only above 25200", () => {
  const first = babyInPlay(), {state} = first;
  state.awayTicks = 30_000;
  state.developmentTicks = 25_199;
  first.update();
  assert.deepEqual(first.sent("illness"), []);
  assert.equal(first.nodes["babyz-storage"].dataset.brain5, "0");
  first.binding.stop();
  // The next room uses the same baby. Only a due biorhythms block can start the illness.
  const next = babyInPlay({state});
  state.diaper.block = 1;
  next.update();
  assert.deepEqual(next.sent("care-fields"), []);
  next.update();
  assert.deepEqual(next.sent("care-fields"), [{illness: 2, sickness: 2}]);
  assert.deepEqual(next.sent("illness"), [{sick: true, spots: "0".repeat(17)}]);
  assert.equal(next.nodes["babyz-storage"].dataset.brain5, "2");
  state.diaper.block = 0;
  next.update();
  assert.deepEqual(next.sent("care-fields").at(-1), {illness: 3, sickness: 3});
  assert.equal(next.sent("illness").length, 1);
});

test("illness during play can start from a dirty diaper even while the baby is being held", () => {
  for (const dirty of [false, true]) {
    const baby = babyInPlay({dirty}), {state} = baby;
    baby.update();
    state.developmentTicks = 25_199;
    baby.press();
    assert.equal(baby.href(), "#held-reference-0");
    state.diaper.block = 0;
    baby.update();
    // A dirty diaper starts at one on load. The first active update already counts it up to two.
    assert.equal(baby.nodes["babyz-storage"].dataset.brain5, dirty ? "2" : "0");
    assert.equal(state.illness.sick, dirty);
    state.developmentTicks += 25_200;
    state.diaper.block = 1;
    baby.updates(2);
    assert.equal(baby.nodes["babyz-storage"].dataset.brain5, dirty ? "3" : "0");
  }
});

test("illness during play counts from release after a still hold", () => {
  const state = unmindful(poopState(null)), baby = idleBaby({voice: true, poop: true, reduced: true, state,
    entry: "24,24", words: Array(120).fill(0)});
  baby.entered();
  baby.press();
  assert.equal(baby.href(), "#held-reference-0");
  // A bite on a still frame can advance the face clock with no held action running.
  baby.binding.update();
  baby.pointer("pointerup", 500, 590);
  assert.equal(state.developmentTicks, 1);
  assert.equal(state.lastHeldOrTickled, state.developmentTicks);
});

test("illness during play keeps the hunger timer at fullness 10 but can clear it at 11", () => {
  for (const [level, draw, sick] of [[10, 5, true], [11, 5, false], [11, 4, true], [30, 4, false]]) {
    const baby = babyInPlay({level: 9}), {state} = baby;
    // The first check starts the hunger timer at one. Holding the baby rules out the contact timer.
    baby.update();
    baby.press();
    baby.nodes["babyz-storage"].dataset.fullness = String(level);
    baby.words.fill(draw * 4);
    state.diaper.block = 0;
    baby.update();
    // A successful 5% food request at 11 skips the reset. A later meal cannot cancel
    // an illness due this update, because HandleSickness runs before the next hunger check.
    baby.nodes["babyz-storage"].dataset.fullness = "50";
    baby.words.fill(50 * 4);
    state.developmentTicks = 25_200;
    state.diaper.block = 0;
    baby.update();
    assert.equal(baby.nodes["babyz-storage"].dataset.brain5, sick ? "2" : "0", String([level, draw]));
  }
});

test("illness during play checks each baby's own time since the last tickle", () => {
  const [tickled] = tickledGroup(19, []), other = babyInPlay();
  for (const baby of [tickled, other]) {
    baby.state.developmentTicks = 25_200;
    baby.state.diaper ??= {status: 0, time: 0, countdown: 10_000, block: 0};
    baby.state.diaper.block = 0;
    baby.update();
  }
  assert.equal(tickled.sent("tickled").length, 1);
  assert.equal(tickled.state.illness.sick, false);
  assert.equal(other.state.illness.sick, true);
});

test("the biorhythms' block makes an ill baby iller, moves its chicken pox on and caps its energy", () => {
  const baby = sickBaby({energy: "70", brain3: "0", brain4: "10", brain5: "30", brain6: "23", sick: "1",
                         spots: "11111000000000000"});
  // The page takes the illness up as it binds the baby and applies level 23, which shows the five spots kept.
  assert.deepEqual(baby.sent("illness"), [{sick: true, spots: "11111000000000000"}]);
  baby.entered();
  // The first update's block: the illness, which the baby has caught, counts up to 31, and the level to 24, which shows
  // 6 spots: word 8 takes the hidden spot at 2 of 12, spot 7. The sickness is the larger of 31 and twice 24, less half
  // the medicine, 43, and the energy drops to 100 less it. No hiccups (word 4).
  baby.words.push(8, 60, 4);
  baby.update();
  assert.deepEqual(baby.words, []);
  assert.deepEqual(baby.sent("care-fields"), [{illness: 31, chickenPox: 24, sickness: 43, energy: 57}]);
  assert.deepEqual(baby.sent("illness").at(-1), {sick: true, spots: "11111001000000000"});
  assert.deepEqual(baby.nodes["babyz-storage"].dataset, {energy: "57", brain3: "43", brain4: "10", brain5: "31",
    brain6: "24", sick: "1", spots: "11111000000000000"});
});

test("a short second visit with just a diaper sets up hidden spots before the first update", () => {
  const stored = {energy: "80", visits: "2", brain6: "0", sick: "0"};
  for (const kinds of [[1], [], [1, 3], [1, 20]]) {
    const baby = sickBaby({...stored}, kinds);
    const changed = kinds.some(kind => kind > 1) ? [] : [{sick: false, spots: "0".repeat(17)}];
    assert.deepEqual(baby.sent("illness"), changed, String(kinds));
    assert.deepEqual(baby.sent("care-fields"), []);
  }
  for (const preset of [{visits: "1"}, {visits: undefined}, {spots: "0".repeat(17)}, {continuingVisit: "true"}]) {
    assert.deepEqual(sickBaby({...stored, ...preset}).sent("illness"), []);
  }
});

test("chicken pox waits for the second visit to set spots up but uses an existing list on either visit", () => {
  const hidden = "0".repeat(17);
  for (const visits of ["1", "2"]) {
    const baby = sickBaby({visits, energy: "70", brain3: "0"});
    baby.entered();
    baby.words.push(60, 4); // No hiccups.
    baby.update();
    assert.deepEqual(baby.words, []);
    assert.deepEqual(baby.sent("illness"), visits === "1" ? [] : [{sick: false, spots: hidden}]);
  }
  const existing = sickBaby({visits: "1", energy: "70", brain6: "3", spots: hidden});
  existing.entered();
  existing.words.push(8, 60, 4); // Level 4 shows spot 2. No hiccups.
  existing.update();
  assert.deepEqual(existing.words, []);
  assert.deepEqual(existing.sent("illness").at(-1), {sick: false, spots: "00100000000000000"});
});

test("the biorhythms' block sets a healthy baby's spots up without a draw and gives it no sickness", () => {
  const baby = sickBaby({energy: "70", brain3: "3"});
  // A baby without a level or a spot that shows sends nothing as it binds.
  assert.deepEqual(baby.sent("illness"), []);
  baby.entered();
  baby.words.push(60, 4);
  baby.update();
  assert.deepEqual(baby.words, []);
  assert.deepEqual(baby.sent("care-fields"), [{sickness: 0}]);
  assert.deepEqual(baby.sent("illness"), [{sick: false, spots: "0".repeat(17)}]);
  // An illness the baby has not caught counts down, and the level stays at 100, where it adds no sickness.
  const ill = sickBaby({energy: "90", brain3: "0", brain5: "20", brain6: "100", spots: "0".repeat(17)});
  ill.entered();
  ill.words.push(60, 4);
  ill.update();
  assert.deepEqual(ill.words, []);
  assert.deepEqual(ill.sent("care-fields"), [{illness: 19, sickness: 19, energy: 81}]);
  // The level stays at 50 too, where twice its distance from 0 makes the sickness 100, which leaves no energy.
  const peak = sickBaby({energy: "90", brain3: "0", brain6: "50", spots: "11111111111100000"});
  peak.entered();
  peak.words.push(60, 4);
  peak.update();
  assert.deepEqual(peak.words, []);
  assert.deepEqual(peak.sent("care-fields"), [{sickness: 100, energy: 0}]);
});

test("drama variable 1's urgency counts its occurrences in the last period, and its list loses the second oldest", () => {
  // Variable 1 has a period of 240 seconds of 14 frames and the draw rand2(5, 8). A variable that never occurred is
  // at 100 without a draw.
  assert.equal(urgencyOfOccurring([], 0, 240, 5, 8, draws([])), 100);
  // Two occurrences less than 3,360 frames ago: word 12 draws 8, so (8 - 2) x 100 / 8 is 75.
  assert.equal(urgencyOfOccurring([3400, 100], 3401, 240, 5, 8, draws([12])), 75);
  // One 3,360 frames ago no longer counts: word 0 draws 5, and 5 x 100 / 5 is 100. As many as the draw give 0.
  assert.equal(urgencyOfOccurring([100], 3460, 240, 5, 8, draws([0])), 100);
  assert.equal(urgencyOfOccurring([5, 4, 3, 2, 1], 6, 240, 5, 8, draws([0])), 0);
  // The new frame goes first while the oldest is no more than 6,720 frames old.
  const times = [];
  for (const now of [10, 20, 30, 6730]) setJustOccurred(times, now, 240);
  assert.deepEqual(times, [6730, 30, 20, 10]);
  // Once it is older, the list keeps it and loses the second oldest.
  setJustOccurred(times, 6731, 240);
  assert.deepEqual(times, [6731, 6730, 30, 10]);
});

// A blink of the eyes as live-models.mjs reports it, with the count of 50 updates to its next step: the vocalization
// the baby asks for with it, which is cleared again, and the count it keeps.
function blink(baby, state, kind) {
  const detail = {blink: kind, countdown: 50};
  baby.binding.blink(detail);
  const asked = state.voice.token;
  state.voice.token = -1;
  return [asked, detail.countdown];
}

test("as a blink shuts the lids, a baby yawns at a percent chance of its brain value 3", () => {
  const state = poopState(null);
  const baby = idleBaby({voice: true, entry: "24,24", words: [0, 0, 0], state, stored: {brain3: "40"}});
  baby.entered();
  // percentChance(40) passes for word 156, a 39, and percentChance(80) for word 0: action 481, and the blink's next
  // step rand2(10, 30) updates away, 10 for word 0.
  baby.words.push(156, 0, 0);
  assert.deepEqual(blink(baby, state, "closed"), [481, 10]);
  // It fails for word 160, a 40, which leaves the count.
  baby.words.push(160);
  assert.deepEqual(blink(baby, state, "closed"), [-1, 50]);
  // percentChance(80) fails for word 320, an 80: action 482, rand2(2, 4) x 14 updates away, 3 x 14 for word 4.
  baby.words.push(0, 320, 4);
  assert.deepEqual(blink(baby, state, "closed"), [482, 42]);
  // Another vocalization that waits keeps its place, and the count changes all the same.
  state.voice.token = 23;
  baby.words.push(0, 0, 0);
  baby.binding.blink({blink: "closed", countdown: 50});
  assert.equal(state.voice.token, 23);
  // An opening asks for nothing from a baby that is not full and has no hiccups.
  state.voice.token = -1;
  assert.deepEqual(blink(baby, state, "opened"), [-1, 50]);
  assert.deepEqual(baby.words, []);
  // A new baby's brain value 3 is 0, at which the draw fails, even for word 0.
  const fresh = poopState(null);
  const other = idleBaby({voice: true, entry: "24,24", words: [0, 0, 0], state: fresh});
  other.entered();
  other.words.push(0);
  assert.deepEqual(blink(other, fresh, "closed"), [-1, 50]);
  assert.deepEqual(other.words, []);
});

test("as a blink opens the lids, a baby fuller than 97 burps, and one with the hiccups hiccups until they end", () => {
  const state = poopState(null);
  const baby = idleBaby({voice: true, entry: "24,24", words: [0, 0, 0], state, stored: {fullness: "98"}});
  baby.entered();
  // percentChance(10) passes for word 36, a 9: action 350. A baby at 97 makes no draw.
  baby.words.push(36);
  assert.deepEqual(blink(baby, state, "opened"), [350, 50]);
  baby.nodes["babyz-storage"].dataset.fullness = "97";
  assert.deepEqual(blink(baby, state, "opened"), [-1, 50]);
  // The hiccups: action 353 at each opening, twice the count at percentChance(50) (word 196, a 49), and they go on
  // when percentChance(5) fails (word 20, a 5).
  state.hiccups = true;
  baby.words.push(196, 20);
  assert.deepEqual(blink(baby, state, "opened"), [353, 100]);
  assert.equal(state.hiccups, true);
  // They end at percentChance(5) (word 16, a 4), here with the count kept (word 200, a 50).
  baby.words.push(200, 16);
  assert.deepEqual(blink(baby, state, "opened"), [353, 50]);
  assert.equal(state.hiccups, false);
  assert.deepEqual(baby.words, []);
});

test("the biorhythms' block gives a baby awake the hiccups at a 1 and then a 30 percent chance", () => {
  // As in the test of the diaper's load: the follow-up's draws (words 0), then the diaper's (words 80 and 0).
  const hiccups = (...words) => {
    const state = poopState(null);
    const baby = idleBaby({voice: true, poop: true, entry: "24,24", sit: 400, state, words: [0, 0, 0],
                           now: () => 1_234_000_000});
    baby.entered();
    baby.words.push(80, 0, 60, ...words);
    baby.update();
    assert.deepEqual(baby.words, []);
    return state.hiccups;
  };
  // Word 0 passes both, and word 120, a 30, fails the second, as word 4 fails the first.
  assert.equal(hiccups(0, 0), true);
  assert.equal(hiccups(0, 120), false);
  assert.equal(hiccups(4), false);
});

test("a sound ending with a recognized word cannot prompt another reply on the next update", () => {
  const baby = idleBaby({voice: true, entry: "24,24", scriptWords: [], words: Array(300).fill(0)});
  baby.entered();
  baby.updates(4);
  baby.noise();
  baby.hear(9);
  baby.update();
  baby.noise(false);
  baby.update();
  assert.equal(baby.state.voice.soothed, 0);
  assert.equal(baby.state.voice.soundAt, -Infinity);
  // No sound-only event has occurred yet, so a fresh noise can soothe at once.
  baby.noise();
  baby.update();
  assert.equal(baby.state.voice.soothed, 1);
});

test("a sound can prompt another response on the 29th house update even after time away", () => {
  const baby = idleBaby({voice: true, entry: "24,24", scriptWords: [], words: Array(300).fill(0)});
  baby.entered();
  baby.updates(4);
  baby.noise();
  baby.update();
  const first = baby.state.voice.soundAt;
  assert.ok(Number.isFinite(first));
  baby.noise(false);
  baby.state.awayTicks += 27;
  baby.noise();
  baby.update();
  assert.equal(baby.state.voice.soundAt, first);
  baby.update();
  assert.equal(baby.state.voice.soundAt, first + 29);
});

test("a loud sound makes the baby ask for action 111 once, and a lasting one a curious sound 29 updates later", () => {
  // As in the test of praise: the follow-up's action 23, then Babble (word 0, phoneme word 0).
  const baby = idleBaby({voice: true, entry: "24,24", words: [0, 0, 0]});
  baby.words.push(0, 0, 0);
  baby.entered();
  baby.words.push(0, 0);
  baby.update();
  assert.deepEqual(baby.voices(), ["23a"]);
  // A heard word (concept 9, which does nothing) prevents event 42 in this update.
  // Babble's 5 percent fails for word 20.
  baby.noise();
  baby.hear(9);
  baby.words.push(20);
  baby.update();
  assert.deepEqual(baby.words, []);
  // The update after it reacts as to concept -2: the soothing draw (word 0), and drama variable 1 never occurred, so
  // action 111 without a draw. The free layer says it with its second script (word 4), which marks variable 1, and
  // the talk wait starts again (words 0 and 0). Babble makes its draw last (word 20).
  baby.words.push(0, 4, 0, 0, 20);
  baby.update();
  assert.deepEqual(baby.words, []);
  assert.deepEqual(baby.voices(), ["111b"]);
  // The first event came on the update without a word. Another loud sound in the
  // next 28 updates gives no event, so these updates make only Babble's draw.
  baby.noise(false);
  baby.noise();
  for (let update = 0; update < 28; update++) {
    baby.words.push(20);
    baby.update();
    assert.deepEqual(baby.words, []);
  }
  assert.deepEqual(baby.voices(), []);
  // 29 updates after the first event the lasting sound gives the next one. Word 0 draws 5 for the urgency, which one
  // occurrence brings to 80, and word 0 the curious sound 22, which the free layer says with its second script (word
  // 4).
  baby.words.push(0, 0, 0, 4, 0, 0, 20);
  baby.update();
  assert.deepEqual(baby.words, []);
  assert.deepEqual(baby.voices(), ["22b"]);
  // Once the sound ends, the baby does not react again.
  baby.noise(false);
  baby.words.push(20);
  baby.update();
  assert.deepEqual(baby.words, []);
  assert.deepEqual(baby.voices(), []);
});

test("the baby keeps its sound history from room to room, and a heard word goes to the room that shows it", () => {
  // The house page keeps one state for the baby of all its rooms (bindEntryPlayback). The state draws the talk wait and
  // the baby's own sound (words 0, 0 and 0) once, and no room draws them again.
  const words = [0, 0, 0], heard = {};
  let shown = null;
  const state = createBabyState({
    getElementById: id => id === "baby-voice" ? {dataset: {babble: BABBLE.join(",")}} : null,
    addEventListener: (type, handler) => { heard[type] = handler; },
  }, draws(words), () => shown);
  assert.deepEqual(words, []);
  // In the first room the baby babbles as in the test of Babble's vocalization, and saying action 27 marks drama
  // variable 1.
  const first = idleBaby({voice: true, entry: "24,24", state});
  shown = first.binding;
  first.words.push(0, 0, 0);
  first.entered();
  first.words.push(0, 0, 0, 0, 0, 0, 0);
  first.updates(2);
  // Babble requests action 27 after the voice turn. The next update starts the layer.
  assert.deepEqual(first.voices(), ["23a"]);
  assert.deepEqual(first.update(), ["idle-sit-0"]);
  assert.deepEqual(first.voices(), []);
  assert.deepEqual(first.update(), ["idle-sit-0"]);
  assert.deepEqual(first.voices(), ["27a"]);
  assert.deepEqual(first.words, []);
  // In the second room the baby plays its entry's follow-up and starts Babble (words 0 and 0). The first room is left
  // running, so that a word it heard would draw from its generator, which has no word left.
  const second = idleBaby({voice: true, entry: "24,24", state});
  shown = second.binding;
  second.words.push(0, 0, 0);
  second.entered();
  second.words.push(0, 0);
  assert.deepEqual(second.update(), ["idle-sit-0"]);
  assert.deepEqual(second.voices(), ["23a"]);
  // An unrecognized phrase: the soothing draw (word 0), and drama variable 1 occurred in the first room, so its urgency
  // draws rand2(5, 8), 5 for word 0, which the one occurrence brings to 80, and word 0 the curious sound 22, not
  // action 111.
  second.words.push(0, 0, 0);
  heard["babyz-voice-word"]({detail: {concept: -2}});
  assert.deepEqual(second.words, []);
  // The free layer says action 22's second script (word 4) and restarts the wait before Babble's draw (word 20).
  second.words.push(4, 0, 0, 20);
  second.update();
  assert.deepEqual(second.voices(), ["22b"]);
  assert.deepEqual(second.words, []);
});

// The cry's goal, its plan and the tears (babyz/autonomous-play.md#crying-on-the-pages).
test("the cry's goal comes first in a crying baby's draw, where its filter answers", () => {
  const shell = [0, 0, 1024, 768];
  const never = () => assert.fail("the cry's filter runs only for a crying baby inside the room");
  assert.deepEqual(searchGoals([200, 200, 300, 300], shell, true, true, () => true),
                   [{name: "cry", weight: 500}, {name: "idle", weight: 50}]);
  assert.deepEqual(searchGoals([200, 200, 300, 300], shell, true, false, () => false), [{name: "idle", weight: 50}]);
  assert.deepEqual(searchGoals([50, 200, 150, 300], shell, true, false, never), [{name: "idle", weight: 50}]);
  assert.equal(searchGoals([200, 200, 300, 300], shell, false, false, never).length, 3);
});

// The baby's state with its voice crying as `cry` gives, in sub-stage 3 with sound 106 and a sound chance of 0 unless
// it says otherwise, so that each update's HandleCrying makes one draw, which fails, and with its tears as `tears`
// gives. Making the state draws as poopState says.
function cryingState(cry, tears) {
  const state = poopState(null);
  if (cry) {
    state.voice.cry = {sub: 3, start: 0, concept: -1, chance: 0, sound: 106, plays: 0, wordAt: -Infinity,
                       shed: false, closed: false, ...cry};
  }
  if (tears) Object.assign(state.voice.tears, tears);
  return state;
}

test("rocking can soothe a crying baby once per moving action and end the cry in the hand", () => {
  const state = cryingState({});
  state.voice.dramaZero.push(0);
  const baby = idleBaby({voice: true, cry: true, state, words: [0, 0, 0]});
  baby.nodes["held-moving-1"] = baby.nodes["held-moving-0"];
  baby.press();
  assert.deepEqual([state.voice.soothed, state.voice.soothedAt], [2, 0]);
  // The sound chance is zero. A recent request for the player keeps the first completed action quiet.
  baby.update();
  assert.equal(baby.href(), "#held-still-0");
  assert.equal(state.voice.soothed, 2);
  // Each two-frame moving action draws once, after handling the cry. A draw of 75 misses and 74 passes.
  for (let count = 0; count <= 8; count++) {
    baby.pointer("pointermove", 505 + count % 2, 300);
    baby.words.push(0, count ? 296 : 300);
    baby.update();
    assert.equal(baby.href(), "#held-moving-0");
    assert.equal(state.voice.soothed, 2 + count);
    if (count) assert.equal(state.voice.soothedAt, 2 + count * 2);
    if (count === 8) break;
    baby.words.push(0);
    baby.update();
    assert.equal(baby.href(), "#held-moving-1");
    assert.equal(state.voice.soothed, 2 + count);
  }
  // The next voice update finds ten soothes. Word 120 misses the normal 30 percent end chance,
  // but 356 passes the extra 90 percent one. The last sound is action 112.
  assert.equal(state.voice.cry.sub, 3);
  state.voice.cry.chance = 100;
  baby.words.push(0, 120, 356, 0, 0);
  baby.update();
  assert.deepEqual([baby.href(), baby.stages(), state.voice.cry], ["#held-moving-1", [-1], null]);
  assert.equal(state.layer.name, "112");
  assert.deepEqual([state.ticks, baby.words], [0, []]);
});

test("in the hand the cry waits three seconds after a word and a touch expires at the same boundary", () => {
  for (const [touchedAt, sub] of [[0, 0], [1, 1]]) {
    const state = cryingState({sub: 0, plays: 1, chance: 100, wordAt: 0});
    state.ticks = 1;
    state.touchedAt = touchedAt;
    const baby = idleBaby({voice: true, cry: true, state, words: Array(42).fill(0)});
    for (let index = 1; index <= 41; index++) baby.nodes["held-reference-" + index] = baby.nodes["held-reference-0"];
    baby.press();
    baby.updates(40);
    assert.equal(state.voice.cry.sub, 0);
    // The word at frame 0 no longer holds off the cry at frame 42. Only a touch later than that word
    // is recent enough to advance the cry ahead of its four-second delay.
    baby.update();
    assert.deepEqual([state.voice.cry.sub, state.ticks, baby.words], [sub, 1, []]);
  }
});

test("a held baby hears a loud sound before deciding whether to chew", () => {
  const state = poopState(null);
  const baby = idleBaby({voice: true, state, words: Array(60).fill(0)});
  baby.press();
  state.voice.soothed = 0; // Ignore the lift.
  state.voice.loud = true;
  state.bite = {food: "cookie", flavor: -1, chews: 2};
  baby.words.unshift(396, 0); // No soothing at 99 percent, then chew.
  baby.update();
  assert.deepEqual([state.voice.soothed, state.bite.chews], [0, 1]);
});

test("the automatic talk timer can start a sound while the hand holds the baby", () => {
  const state = poopState(null);
  const baby = idleBaby({voice: true, state, words: Array(100).fill(80)});
  for (const i of [1, 2, 3, 4]) baby.nodes["held-reference-" + i] = baby.nodes["held-reference-0"];
  baby.press();
  state.voice.wait = 2;
  baby.update();
  assert.deepEqual([state.voice.wait, state.voice.token], [1, -1]);
  baby.update();
  assert.deepEqual([state.voice.wait, state.voice.token], [0, 25]);
  baby.updates(2);
  assert.deepEqual(baby.voices(), ["25a"]);
  assert.deepEqual([state.ticks, state.carriedTicks], [0, 4]);
});

test("a baby can start a word in the hand and say it through the landing", () => {
  const state = poopState(null, {development: "0,7,0,0"}, lesson);
  const baby = idleBaby({voice: true, state, words: Array(100).fill(80)});
  baby.nodes["held-reference-1"] = baby.nodes["held-reference-0"];
  baby.press();
  Object.assign(state.voice, {wanted: 93, vary: false, repeats: 0, wait: 1});
  baby.update();
  assert.equal(state.voice.token, 27);
  assert.equal(state.ticks, 0);
  assert.deepEqual(baby.voices(), []);
  baby.pointer("pointermove", 500, 590);
  baby.pointer("pointerup", 500, 590);
  assert.equal(baby.href(), "#landing-0");
  baby.update();
  assert.equal(state.layer.name, "27");
  // Each sound is on the last frame of its two-frame script. The first mouth pose
  // has to finish before the voice can choose and start the next one.
  baby.update();
  assert.deepEqual([state.layer.name, state.layer.shown, state.voice.token, baby.voices()], ["27", 1, 126, ["27a"]]);
  baby.update();
  assert.deepEqual([state.layer.name, state.layer.shown, state.voice.token], ["126", 0, -1]);
  baby.update();
  assert.deepEqual(baby.voices(), ["126a"]);
});

test("a cry reaches four seconds across a lift and landing without counting the press or release", () => {
  const state = cryingState({sub: 0, plays: 1, chance: 100});
  state.ticks = 54;
  const baby = idleBaby({voice: true, cry: true, state, words: [0, 0, 40, 0, 0, 0]});
  baby.nodes["held-reference-1"] = baby.nodes["held-reference-0"];
  baby.press();
  baby.update();
  assert.equal(state.voice.cry.sub, 0);
  baby.pointer("pointermove", 500, 590);
  baby.pointer("pointerup", 500, 590);
  assert.deepEqual([baby.href(), state.voice.cry.sub], ["#landing-0", 0]);
  baby.update();
  assert.deepEqual([baby.href(), state.voice.cry.sub, state.ticks, baby.words], ["#landing-1", 1, 54, []]);
});

test("the looks and aims between the frames of action 691 reach the baby as the frame behind them is shown", () => {
  // The cry of the test below, up to action 691's first frame.
  const baby = idleBaby({voice: true, cry: true, crawl: true, live: true, entry: "24,24", state: cryingState({}),
                         words: [0, 0, 0]});
  baby.entered();
  baby.words.push(100, 0, 8, 0);
  baby.update();
  baby.looks();
  baby.words.push(0);
  assert.deepEqual(baby.update(), ["cry-691-0"]);
  assert.deepEqual(baby.looks(), [["scriptForward"], ["aim", 4, -12]]);
});

test("a crying baby's goal plays metascript 358, and action 390 or 391 while the crying sound is 105 or 107", () => {
  // The entry's follow-up plays as in the test of the baby's voice (words 0, 0 and 0).
  const state = cryingState({});
  const baby = idleBaby({voice: true, cry: true, crawl: true, live: true, entry: "24,24", state, words: [0, 0, 0]});
  assert.deepEqual(baby.entered(), ["idle-sit-0"]);
  assert.deepEqual(baby.words, []);
  // The follow-up still has one layered frame, so HandleCrying skips its draw. The next goal is drawn.
  // Drama variable 3 never occurred, so its urgency is 100 without a draw. Word 100 passes the cry's 25% threshold.
  // The cry and idle goals weigh 550 together. Word 0 draws the cry and word 8 selects metascript 358's third script.
  // Word 0 skips action 2. Action 12 only aims fudgers, then action 691 follows the transition from state 24 to 3.
  baby.words.push(100, 0, 8, 0);
  assert.deepEqual(baby.update(), ["reach-24-3-0"]);
  assert.deepEqual(baby.resumes(), ["cry"]);
  assert.deepEqual(baby.words, []);
  // Action 691 to state 71, action 12 and action 692 once (word 0), then action 50 and action 2 once (word 4), from
  // state 71 behind transition 693 and with transition 3 to 24 in the "planner-" frames. Each update's HandleCrying
  // draws once (word 0).
  baby.words.push(0, 0, 0, 0, 4, 0, 0);
  assert.deepEqual(baby.updates(5), [["cry-691-0"], ["cry-692-0"], ["cry-71-3-0"], ["planner-0"], ["planner-1"]]);
  assert.deepEqual(baby.words, []);
  // The update that finds the metascript at its end ends the step. The first end marks drama variable 3, and as no
  // action 390 or 391 has played, step 4 plays metascript 358 again: its first script (word 0) and action 2 twice
  // (word 0).
  state.awayTicks = 14;
  baby.words.push(0, 0, 0);
  assert.deepEqual(baby.update(), ["idle-sit-0"]);
  assert.deepEqual(state.voice.dramaThree, [7 + 14]);
  assert.deepEqual(baby.words, []);
  // With sound 105 the plan keeps the rest of the shown action, which drops the second action 2, and draws action 391
  // for word 200, a 50. The step ends in the same update, and step 4 plays action 391 behind the transition from state
  // 24 to 3.
  state.voice.cry.sound = 105;
  baby.words.push(0, 200, 0);
  baby.looks();
  assert.deepEqual(baby.updates(2), [["reach-24-3-0"], ["cry-391-0"]]);
  assert.deepEqual(baby.looks().filter(([kind, id]) => kind === "aim" && id === 4),
                   [["aim", 4, 20], ["aim", 4, 20]]);
  assert.deepEqual(baby.words, []);
  // Once action 391 has played, the step plays again at a percent draw below 20, word 400: metascript 358's first
  // script (word 0) and action 2 twice (word 0), from state 3 in the "planner-" frames.
  baby.words.push(0, 400, 0, 0);
  assert.deepEqual(baby.update(), ["planner-0"]);
  assert.deepEqual(baby.words, []);
  // When the cry is over, step 5 keeps the rest of the shown action and goes to step 8, and the plan succeeds. The next
  // goal, Babble (word 0, phoneme word 0), plays action 2 after it.
  state.voice.cry = null;
  baby.words.push(0, 0);
  assert.deepEqual(baby.update(), ["planner-1"]);
  assert.deepEqual(baby.resumes(), ["cry", "babble"]);
  assert.deepEqual(baby.words, []);
});

test("every 70th update a crying baby searches for a goal, and the cry's goal takes the entry's place", () => {
  // Action 2's 400 frames keep the entry's goal 8, which draws nothing. The follow-up plays as in the test of the
  // baby's voice. After its last frame each HandleCrying fails its sound chance of 0 (word 0).
  const state = cryingState({});
  const baby = idleBaby({voice: true, cry: true, entry: "24,24", sit: 400, state, words: [0, 0, 0]});
  baby.entered();
  baby.words.push(...Array(68).fill(0));
  baby.updates(69);
  assert.deepEqual(baby.words, []);
  assert.deepEqual(baby.resumes(), []);
  // The 70th draws among the cry and the idle goal: the cry's draw passes for word 100, and word 0 draws the cry at
  // priority 99, which replaces goal 8, whose byte 0x15c is set. Its plan keeps the rest of action 2 and queues
  // metascript 358's second script (word 4) after it.
  // The environment search runs before the sound check, which runs before the new goal.
  baby.words.push(100, 0, 0, 4);
  assert.deepEqual(baby.update(), ["idle-sit-70"]);
  assert.deepEqual(baby.resumes(), ["cry"]);
  assert.deepEqual(baby.words, []);
});

test("tears dry after the cry, and their balls stay on the baby until their level is back at 0", () => {
  // The tears aim at 100 at level 30 when the cry is over. Action 2's 400 frames keep the entry's goal 8, which keeps
  // the baby from talking, and the follow-up plays as in the test of the baby's voice (words 0, 0 and 0).
  const up = {aim: 100, level: 30, up: true, due: true, shown: true};
  const state = cryingState(null, up);
  const baby = idleBaby({voice: true, cry: true, entry: "24,24", sit: 400, state, words: [0, 0, 0]});
  baby.entered();
  assert.equal(baby.tears(), true);
  // Each update dries them by 10 without a draw.
  assert.deepEqual(baby.update(), ["idle-sit-1"]);
  assert.equal(baby.tears(), true);
  assert.deepEqual(baby.update(), ["idle-sit-2"]);
  assert.equal(baby.tears(), true);
  // At level 0 the tears are down, and the frame of that update is shown without them.
  baby.update();
  assert.equal(baby.tears(), false);
  assert.deepEqual(state.voice.tears, {aim: 0, level: 0, up: false, due: false, shown: false});
  assert.deepEqual(baby.words, []);
  // The hand takes the baby with the tears it has. They continue to dry through the pickup.
  const held = idleBaby({voice: true, cry: true, entry: "24,24", sit: 400, words: [0, 0, 0],
                         state: cryingState(null, up)});
  held.entered();
  for (const n of [1, 2, 3]) held.nodes["held-reference-" + n] = held.nodes["held-reference-0"];
  held.press();
  assert.equal(held.href(), "#held-reference-0");
  assert.equal(held.tears(), true);
  held.updates(2);
  assert.equal(held.tears(), true);
  held.update();
  assert.equal(held.tears(), false);
});

test("a new cry keeps the tears that were still drying", () => {
  // The tears of the last cry have dried to level 40 when the fourth no starts a cry, as in the test of the cry's
  // stages (words 40 and 0). Setting the stage clears their aim, level and byte, but nothing takes their balls away.
  const state = cryingState(null, {aim: 0, level: 50, up: true, due: true, shown: true});
  state.voice.disciplined = 3;
  const baby = idleBaby({voice: true, entry: "24,24", sit: 400, state, words: [0, 0, 0]});
  baby.entered();
  baby.update();
  assert.equal(state.voice.tears.level, 40);
  baby.words.push(40, 0);
  baby.binding.hear(4);
  assert.deepEqual(baby.stages(), [0]);
  assert.deepEqual(state.voice.tears, {aim: 0, level: 0, up: false, due: true, shown: true});
  // The first update draws for chance, sound and eyes. The next finishes the sound without another draw.
  baby.words.push(0, 0, 0);
  baby.updates(2);
  assert.equal(baby.tears(), true);
  assert.deepEqual(baby.words, []);
});

test("a dressed baby plays with its clothes on, goes to the closet's mirror and looks at itself in it", () => {
  const baby = idleBaby({voice: true, crawl: true, live: true, spins: true, walk: true, clothes: true, entry: "24,24",
                         state: poopState(null), words: [0, 0, 0]});
  baby.moveTo(200, 650);
  baby.entered();
  baby.looks();
  baby.voices();
  // Every word is 200, a percent draw of 50, and the first garment's reaction is certain. It takes the entry's place,
  // and metascript 479 looks down at the clothes, tilts the head by 13 and plays action 525 and action 2, behind their
  // transitions.
  baby.words.push(...Array(3000).fill(200));
  assert.equal(baby.dress(), true);
  assert.deepEqual(baby.updates(6), [["reach-24-3-0"], ["clothes-3-52-0"], ["clothes-525-0"], ["clothes-52-3-0"],
                                     ["planner-0"], ["planner-1"]]);
  assert.deepEqual(baby.resumes(), ["reactToClothing"]);
  assert.deepEqual(baby.looks(), [["scriptEyes", [400, 10000]], ["aim", 3, -13], ["scriptUser"]]);
  // The delight's sound is action 111, the third of the three, and no other follows at a draw of 50.
  assert.deepEqual(baby.voices().filter(sound => sound === "111a").length, 1);
  // The mirror's draw point, (450, 250), lies 471 pixels from the baby's. The point 400 left of it on the horizon is
  // held 200 inside the room, at (200, 600), within reach already, and the look on the mirror lasts no longer than
  // that way. The next goes to (450, 600).
  assert.deepEqual(baby.update(), ["reach-24-3-0"]);
  const looks = baby.looks();
  assert.deepEqual([looks[0], looks[2], looks.at(-1)], [["forward"], ["follow", [450, 250]], ["follow", [450, 600]]]);
  let shown;
  do { [shown] = baby.update(); } while (/^walk-(3-23|23-26|432)-/.test(shown));
  // It ends within 200 pixels, once the mirror lies at most 32 units from where the baby faces.
  const [place, turn] = [baby.at(), baby.turn()];
  assert.equal(place, "translate(320 650)");
  assert.ok(Number(turn) <= -40, `the walk ended at turn ${turn}`);
  baby.looks();
  // Metascript 480 plays action 1, the first time with the transitions from the walk before it, and action 417. Cue 4
  // before each looks at the mirror at the height of the baby's head: 5 pixels below the top of its rectangle, at
  // y 633, and 30 below it once the baby sits in state 2.
  const admires = [["idle-2-0"], ["clothes-2-39-0"], ["clothes-417-0"], ["clothes-39-2-0"], ["idle-2-0"]];
  assert.deepEqual(baby.updates(7), [["walk-23-4-0"], ["idle-4-2-0"], ...admires]);
  assert.deepEqual(baby.looks(), [["follow", [450, 638]], ["scriptUser"]]);
  assert.deepEqual(baby.updates(5), admires);
  assert.deepEqual(baby.looks(), [["follow", [450, 663]], ["follow", [450, 663]], ["scriptUser"]]);
  assert.deepEqual([baby.at(), baby.turn(), baby.resumes()], [place, turn, ["reactToClothing"]]);
  // Word 300, a 75, ends it after its 5 seconds, and the next goal is drawn.
  baby.updates(14 * 5);
  baby.words.fill(300);
  baby.updates(5);
  assert.equal(baby.resumes().length, 2);
});

test("the clothes' reaction gives the baby emotion 4 on a page that keeps its emotions", () => {
  // A page that shows the baby's face keeps the list of its emotions (createBabyState), here an empty one.
  const state = poopState(null);
  state.emotions = [];
  const baby = idleBaby({voice: true, crawl: true, live: true, spins: true, walk: true, clothes: true, entry: "24,24",
                         state, words: Array(3000).fill(200)});
  baby.moveTo(200, 650);
  baby.entered();
  assert.equal(baby.dress(), true);
  baby.updates(6);
  assert.deepEqual(baby.resumes(), ["reactToClothing"]);
  // Step 0 of plan 30 gives the baby emotion 4 at strength rand2(20, 100), 70 for word 200, at priority 75 and for as
  // long as the plan runs (BabyPlanReactToClothing, VA 0x573d0a).
  assert.deepEqual(state.emotions.filter(({emotion}) => emotion === 4)
    .map(({emotion, about, priority, strength, updates}) => [emotion, about, priority, strength, updates]),
                   [[4, null, 75, 70, null]]);
});

test("a group change keeps the recent clothing reaction until its 30 seconds elapse", () => {
  for (const [age, react] of [[419, false], [420, true]]) {
    const state = poopState(null, {}, null, {dressing: [age]});
    const baby = idleBaby({voice: true, crawl: true, live: true, spins: true, walk: true, clothes: true, state,
                           entry: "24,24", words: [0, 0, 0]});
    baby.entered();
    baby.words.push(0, 0);
    assert.equal(baby.dress(), true);
    assert.deepEqual(baby.words, []);
    baby.words.push(...Array(50).fill(200));
    baby.update();
    assert.equal(baby.resumes().includes("reactToClothing"), react);
  }
});

test("a garment put on within 30 seconds of the last reaction starts another only at its urgency", () => {
  const reacts = (seconds, ...draws) => {
    const state = poopState(null);
    const baby = idleBaby({voice: true, crawl: true, live: true, spins: true, walk: true, clothes: true, state,
                           entry: "24,24", words: [0, 0, 0]});
    baby.entered();
    // The reaction came before a lift and a visit to another room.
    state.voice.dramaSix = [0];
    state.carriedTicks = state.developmentTicks = 14;
    state.awayTicks = 14 * (seconds - 1);
    baby.words.push(...draws);
    assert.equal(baby.dress(), true);
    assert.deepEqual(baby.words, []);
    baby.words.push(...Array(50).fill(200));
    baby.update();
    return baby.resumes().includes("reactToClothing");
  };
  // One occurrence in the last 30 seconds leaves 0 percent for a draw of rand2(1, 2) that gives 1 (word 0) and 50 for
  // one that gives 2 (word 4), which word 196, a 49, passes and word 200 does not.
  assert.equal(reacts(29, 0, 0), false);
  assert.equal(reacts(29, 4, 196), true);
  assert.equal(reacts(29, 4, 200), false);
  assert.equal(reacts(30, 0, 396), true);
});

test("the fourth complete word can be followed by a fresh sound, even when the word has two syllables", () => {
  const state = poopState(null, {development: "0,7,0,0"}, lesson);
  const baby = idleBaby({voice: true, entry: "24,24", state, words: [0, 0, 0, ...Array(1000).fill(1004)]});
  baby.entered();
  baby.updates(4);
  baby.voices();
  Object.assign(state.voice, {wanted: 93, vary: false, repeats: 0});
  for (let i = 1; i <= 4; i++) {
    state.voice.wait = 1;
    baby.update();
    assert.equal(state.voice.wait, 48);
    assert.equal(state.voice.repeats, i);
    assert.equal(state.voice.token, 27);
    baby.updates(5);
    assert.deepEqual(baby.voices(), ["27b", "126b"]);
    assert.equal(state.voice.repeats, i);
  }
  state.voice.wait = 1;
  // Release the word, choose the fresh sound and reset the wait before the next LookAroundAtToys draw.
  baby.words.splice(0, baby.words.length, 0, 0, 0, 0, 0, 1004, 0, 0);
  baby.update();
  assert.deepEqual(baby.words, []);
  assert.deepEqual([state.voice.wanted, state.voice.repeats, state.voice.token], [-1, 0, 25]);
});

test("a continuing listener tries a practiced word a fourth time before letting it go", () => {
  const start = word => poopState(null, {development: "0,7,0,0"}, lesson, {word});
  const saved = {concept: 93, vary: false, repeats: 3};
  for (const invalid of [{concept: 90}, {vary: 1}, {repeats: -1}, {repeats: 1.5}, {repeats: 0x80000000}]) {
    assert.equal(start({...saved, ...invalid}).voice.wanted, -1);
  }
  const state = start(saved);
  const baby = idleBaby({voice: true, entry: "24,24", state, words: [0, 0, 0, ...Array(1000).fill(1004)]});
  baby.entered();
  baby.updates(4);
  baby.voices();
  state.voice.wait = 1;
  baby.update();
  assert.equal(state.voice.repeats, 4);
  baby.updates(5);
  assert.deepEqual(baby.voices(), ["27b", "126b"]);
  state.voice.wait = 1;
  baby.words.splice(0, baby.words.length, 0, 0, 0, 0, 0, 1004, 0, 0);
  baby.update();
  assert.equal(state.voice.wanted, -1);
  assert.equal(state.voice.repeats, 0);
});

test("the periodic care check can choose a word without hearing the player and keeps it between checks", () => {
  const state = poopState({status: 0, time: 0, countdown: 5000, block: 0}, {development: "0,7,0,0"}, lesson);
  const baby = idleBaby({voice: true, poop: true, entry: "24,24", state, words: Array(1000).fill(0)});
  baby.entered();
  baby.update();
  assert.deepEqual([state.voice.wanted, state.voice.vary, state.voice.repeats], [35, true, 0]);
  state.voice.repeats = 2;
  state.diaper.block = 0;
  baby.update();
  assert.equal(state.voice.repeats, 2);
});

function cryingRequest(stage = 7, dictionary = lesson) {
  const state = poopState(null, {development: `0,${stage},0,0`}, dictionary);
  // A long sit keeps the entry goal from drawing between the cry's syllables.
  const baby = idleBaby({voice: true, cry: true, entry: "24,24", sit: 40, state, words: [0, 0, 0, ...Array(80).fill(1004)]});
  baby.entered();
  baby.updates(4);
  baby.voices();
  Object.assign(state.voice, {token: 112, remaining: [25], wanted: 33, repeats: 2});
  const cry = state.voice.cry = cryingState({concept: 93, chance: 100}).voice.cry;
  baby.words.fill(0);
  return {baby, state, cry};
}

test("a cry replaces a pending sound with its own word and waits for both syllables before resuming", () => {
  const {baby, state, cry} = cryingRequest();
  baby.update();
  assert.deepEqual([cry.speaking, cry.plays, state.voice.token, state.voice.remaining], [true, 0, 27, [126]]);
  baby.updates(5);
  // The first syllable is unchanged. The baby is still crying when the final syllable takes tone 3.
  assert.deepEqual(baby.voices(), ["27a", "144a"]);
  assert.deepEqual([cry.speaking, cry.plays, state.voice.token, state.voice.wanted, state.voice.repeats],
                   [false, 0, -1, 33, 2]);
});

test("a cry that ends between syllables leaves the last one in the ordinary tone", () => {
  const {baby, state} = cryingRequest();
  baby.updates(2);
  assert.equal(state.voice.token, 126);
  state.voice.cry = null;
  baby.updates(4);
  assert.deepEqual(baby.voices(), ["27a", "126a"]);
});

test("a cry at stage four can fix the tone of a one-syllable attempt before playback", () => {
  const dictionary = {concepts: [{concept: 93, entries: [{words: [], talk: [[0, [0]]]}]}]};
  // Stay in sub-stage 3, ask for the word and shorten it. At the 50 percent boundary the
  // first phoneme takes tone 3 (31). Just below it the separate babble attempt stays 27.
  for (const [draw, action] of [[196, 27], [200, 31]]) {
    const {baby, state} = cryingRequest(4, dictionary);
    baby.words.splice(0, 5, 0, 4, 0, 0, draw);
    baby.update();
    assert.equal(state.voice.token, action);
    state.voice.cry = null;
    baby.updates(2);
    assert.deepEqual(baby.voices(), [action + "a"]);
  }
});

test("a group change preserves an active cry, soothing, tears, hiccups and the three-second touch window", () => {
  const firstVisit = {dataset: {}};
  const makeDoc = (visit, eyes = false) => ({
    getElementById: id => id === "baby-voice" ? {dataset: {babble: BABBLE.join(","), phonemes: lessonTones}} :
      id === "babyz-voice-words" ? {textContent: JSON.stringify(lesson)} :
      id === "baby-eyes" && eyes ? {} :
      id === "babyz-storage" ? visit : null,
    addEventListener() {},
  });
  const before = createBabyState(makeDoc(firstVisit, true), draws([0, 0, 0, 0, 0]), () => null);
  Object.assign(before, {ticks: 30, carriedTicks: 10, hiccups: true, touchedAt: 1});
  Object.assign(before.voice, {
    soothed: 8, soothedAt: 26,
    tears: {aim: 0, level: 30, up: true, due: true, shown: true},
    cry: {sub: 0, start: 10, concept: 93, chance: 100, sound: -1, plays: 1, wordAt: 0, shed: false, closed: true},
  });
  const rhythms = firstVisit.biorhythms();
  const nextVisit = {dataset: {continuingVisit: "true"}, resumeRhythms: rhythms};
  const state = createBabyState(makeDoc(nextVisit, true), draws([0, 0, 0, 0, 0]), () => null);
  const baby = idleBaby({voice: true, cry: true, entry: "24,24", sit: 400, state, words: Array(80).fill(200)});
  baby.binding.enter();
  assert.equal(baby.tears(), true);
  assert.equal(state.emotions[0].emotion, 1);
  // Two updates finish the entry sound. At tick 2 the word is 42 ticks old (3 seconds) while the touch is 41 ticks old,
  // advancing sub-stage 0 to 1 ahead of the 4-second cry timer.
  baby.words.splice(0, baby.words.length, 0, 200, 200);
  baby.entered();
  baby.words.splice(0, baby.words.length, 200, 200, 80, 0, 200, 200);
  baby.updates(2);
  assert.equal(state.voice.cry.sub, 1);
  assert.equal(state.voice.tears.level, 10);
  assert.equal(baby.tears(), true);
  // A blink still hiccups before clearing when the 5 percent end draw passes.
  baby.words.splice(0, baby.words.length, 200, 16);
  assert.deepEqual(blink(baby, state, "opened"), [353, 50]);
  assert.equal(state.hiccups, false);
  // One Shh adds 3 to the 8 saved soothes, pushing the cry into sub-stage 4 and ending it while removing emotion 1.
  baby.binding.hear(7);
  assert.equal(state.voice.soothed, 11);
  baby.words.splice(0, baby.words.length, 0, 120, 0, 200, 0, 200);
  baby.update();
  assert.equal(state.voice.cry, null);
  assert.deepEqual(baby.stages(), [-1]);
  assert.equal(state.emotions.length, 0);
  assert.equal(baby.tears(), false);

  // Invalid fields in resumeRhythms leave the fresh defaults intact.
  for (const bad of [
    {cry: {...rhythms.cry, sub: 5}},
    {cry: {...rhythms.cry, sound: 99}},
    {cry: {...rhythms.cry, chance: 101}},
    {cry: {...rhythms.cry, concept: 117}},
    {cry: {...rhythms.cry, word: -1}},
    {tears: {aim: 100, level: 0, up: false, due: true}},
    {tears: {aim: 0, level: 15, up: true, due: true}},
    {tears: {aim: 0, level: 10, up: false, due: true}},
    {soothed: -1, soothedAgo: -1, touched: -2, hiccups: "yes"},
  ]) {
    const clean = createBabyState(makeDoc({dataset: {}, resumeRhythms: bad}), draws([0, 0, 0]), () => null);
    assert.equal(clean.voice.cry, null);
    assert.equal(clean.voice.soothed, 0);
    assert.equal(clean.voice.soothedAt, -Infinity);
    assert.deepEqual(clean.voice.tears, {aim: 0, level: 0, up: false, due: false, shown: false});
    assert.equal(clean.hiccups, false);
    assert.equal(clean.touchedAt, -Infinity);
  }
});
