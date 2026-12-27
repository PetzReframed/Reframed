// The bottle's suckle state and the cry (babyz/feeding.md#the-bottle-and-the-cry), and the baby's voice in the high
// chair (babyz/autonomous-play.md#the-voice-off-the-floor), on a document model of the Kitchen as
// kitchen-feeding.test.mjs builds it, with the baby's voice.
import assert from "node:assert/strict";
import test from "node:test";
import {bindBabyPicking, createBabyState} from "../../web/babyz/entry-playback.mjs";
import {unfeeling, unmindful} from "./looks-fixture.mjs";

const GROUPS = {
  "chair-drop-": [3, "6,42", "chair-lift-"], "chair-sit-": [2, "42,42", "chair-lift-"],
  "suckle-start-": [1, "42,16", "held-reference-"], "suckle-a-": [2, "16,16", "held-reference-"],
  "suckle-b-": [2, "16,16", "held-reference-"], "suckle-end-": [1, "16,42", "chair-lift-"],
  "chair-lift-": [2, "42,6", "held-reference-"],
};

// A Kitchen 320 by 160 whose high chair seats the baby with ball 70 at (150, 100), the Milk Bottle and the baby's
// voice: babble action 27 and vocal action 112, one script of two frames that says "112a" after its first frame. The
// test keeps the baby's state (createBabyState) and sets its talk wait to 1000, so that the baby says nothing of its
// own. Each draw of the page takes the next word. The page draws the baby's eyelids, as asks() tells. With `feels` the
// baby keeps its emotions, and a draw past the last word takes word 0.
function chairBaby({words = [], fullness, feels = false, eyePoints} = {}) {
  const handlers = {};
  const scene = {dataset: {chairSit: "150,100"}, addEventListener: (type, handler) => { handlers[type] = handler; },
                 querySelectorAll: () => [], setPointerCapture() {}};
  const nodes = {"baby-touch": {}, "baby-eyes": {}, "baby-voice": {dataset: {babble: "27"}},
                 "layered-112": {dataset: {frames: "2", voice: ""},
                                 children: [{dataset: {layerFrame: "1", sound: "112a", script: "0"}}]}};
  const points = eyePoints ? {eyePoints, hitBalls: "[[81,0,0,12]]"} :
    {hitBalls: "[[81,0,0,12],[35,8,-30,9],[36,-8,-30,9]]"};
  const frame = extra => ({dataset: {...points, grabCenter: "0,0",
                                     holdCenter: "0,0", landingBall: "0,5", frameHeight: "24", ...extra}});
  for (const id of ["entry-reference-0", "held-reference-0", "held-reference-1", "held-reference-2",
                    "landing-0", "landing-1"]) nodes[id] = frame({});
  for (const [prefix, [count, states, pickupSequence]] of Object.entries(GROUPS)) {
    for (let i = 0; i < count; i++) {
      nodes[prefix + i] = frame({suckleBall: "0,-10", pickupSequence, ...(i ? {} : {states})});
    }
  }
  const bottle = {dataset: {nippleBall: "4,-6", holdBall: "0,0", flavor: "5", medicine: "-1"}};
  nodes["milk-bottle"] = bottle;
  nodes["baby-care"] = {dataset: {fullness: String(fullness)}};
  const room = {
    href: "#entry-reference-0", transform: "translate(60 90)", dataset: {floorCell: "320", roomFloors: "100"},
    closest: () => scene, getAttribute(name) { return name === "href" ? this.href : this.transform; },
    setAttribute(name, value) { if (name === "href") this.href = value; else this.transform = value; },
    ownerSVGElement: {getScreenCTM: () => ({inverse: () => ({left: 0, top: 0})}),
                      viewBox: {baseVal: {x: 0, y: 0, width: 320, height: 160}},
                      createSVGPoint: () => ({matrixTransform({left, top}) { return {x: this.x - left, y: this.y - top}; }})},
  };
  // The pose sits at its own translation: map the pointer into the pose's coordinates for the ball hit test.
  room.getScreenCTM = () => ({inverse: () => {
    const [, x, y] = /^translate\((\S+) (\S+)\)$/.exec(room.transform).map(Number);
    return {left: x, top: y};
  }});
  const timers = [];
  const clock = {
    matchMedia: () => ({matches: false}),
    setTimeout(callback, delay) { assert.equal(delay, 30); timers.push(callback); return callback; },
    clearTimeout(callback) { if (timers.includes(callback)) timers.splice(timers.indexOf(callback), 1); },
    Math: {random() {
      assert.ok(words.length || feels, "unexpected random draw");
      return (words.shift() ?? 0) / 32768;
    }},
  };
  const asked = [];
  // The drawing of a falling tear's first frame and the sprites the page puts beside the baby's place.
  nodes["tear-left-0"] = {dataset: {rect: "0,0,4,2"}};
  nodes["tear-right-0"] = {dataset: {rect: "0,0,4,2"}};
  const drawn = new Set();
  room.after = use => drawn.add(use);
  const doc = {getElementById: id => nodes[id] ?? null, addEventListener() {},
               createElementNS() {
                 const given = new Map();
                 return {given, setAttribute: (name, value) => given.set(name, value),
                         removeAttribute: name => given.delete(name)};
               },
               dispatchEvent({type, detail}) { if (type === "babyz-baby-eyes") asked.push(detail.expression); }};
  const state = unmindful(createBabyState(doc, () => 0, () => null));
  if (!feels) unfeeling(state);
  state.voice.wait = 1000;
  const events = [];
  bindBabyPicking(doc, room, () => {}, clock, () => {}, () => {}, () => {},
                  (type, detail) => events.push([type, detail]), state);
  const event = (clientX, clientY) => ({type: "pointerup", clientX, clientY, pointerId: 1, isPrimary: true, button: 0,
                                        target: {closest: () => null}});
  const baby = {
    room, words, state,
    tick() {
      assert.equal(timers.length, 1);
      timers.shift()();
      return room.href.slice(1);
    },
    // The hand holds the bottle at a point, or lets it go.
    hold(hand) {
      if (hand) {
        scene.dataset.heldToy = "milk-bottle";
        bottle.dataset.hand = hand.join(",");
      } else {
        delete scene.dataset.heldToy;
        delete bottle.dataset.hand;
      }
    },
    press: (x, y) => handlers.pointerdown(event(x, y)),
    // The expressions the page asked of the eyelids since the last look.
    asks: () => asked.splice(0),
    // Whether each falling tear shows.
    tears: () => Array.from(drawn, ({given}) => given.get("display") !== "none"),
    tearPositions: () => Array.from(drawn, ({given}) => given.get("transform")),
    stages: () => events.filter(([type]) => type === "crying-stage").map(([, detail]) => detail.stage),
    voices: () => events.filter(([type]) => type === "baby-voice").map(([, sound]) => sound),
  };
  // Carried to (150, 60) the baby glides onto the seat during action 435 and sits with action 433 from the third
  // update, which draws state 25's rand2(30, 500). With the bottle's ball 3 19 from the suckle ball, the fourth update
  // of state 25 starts state 46.
  baby.seat = () => {
    handlers.pointerdown(event(60, 90));
    handlers.pointermove(event(150, 60));
    handlers.pointerup(event(150, 60));
    for (let i = 0; i < 4; i++) baby.tick();
    baby.hold([146, 110]);
    baby.tick();
    assert.equal(baby.tick(), "suckle-start-0");
  };
  return baby;
}

test("below fullness 10 the end of the suckle state starts a cry about the bottle, and the next suckle ends it", () => {
  const baby = chairBaby({words: [0], fullness: 5});
  baby.seat();
  // HandleVocalization (0x5880d4) runs before the state (0x5881df). The talk wait runs in both updates of the
  // drop and all four of state 25, including the one that starts state 46.
  assert.equal(baby.state.voice.wait, 994);
  // Taken away, the bottle ends state 46, which starts a cry about concept 108, milkBottle. Only state 25 draws.
  baby.words.push(80);
  baby.hold([300, 150]);
  baby.tick();
  assert.deepEqual(baby.stages(), [0]);
  assert.equal(baby.state.voice.cry.concept, 108);
  assert.equal(baby.state.voice.cry.plays, 0);
  assert.deepEqual(baby.words, []);
  // The next voice turn draws the sound chance, the 20 percent word chance (word 80 fails) and the eyes.
  baby.words.push(80, 80, 80);
  baby.hold([146, 110]);
  baby.tick();
  assert.equal(baby.state.voice.cry.plays, 1);
  assert.deepEqual(baby.voices(), []);
  assert.deepEqual(baby.words, []);
  // HandleCrying checks the layer before the pop (0x52f0cf). Action 112's second frame plays without another draw.
  baby.tick();
  assert.deepEqual(baby.voices(), ["112a"]);
  // The next turn draws again before the fourth update of state 25 starts state 46 and ends the cry.
  baby.words.push(80, 80, 80);
  baby.tick();
  assert.deepEqual(baby.stages(), [0, -1]);
  assert.equal(baby.state.voice.cry, null);
  assert.equal(baby.state.voice.wait, 994);
  assert.deepEqual(baby.words, []);
});

test("from fullness 10 to 29 the suckle state's end cries at a percentChance(30), and from 30 it draws nothing", () => {
  // Word 116 passes the 30 percent chance and word 120 fails it. State 25 draws word 0.
  for (const [fullness, words, stages] of [[20, [116, 0], [0]], [20, [120, 0], []], [30, [0], []]]) {
    const baby = chairBaby({words: [0], fullness});
    baby.seat();
    baby.words.push(...words);
    baby.hold([300, 150]);
    baby.tick();
    assert.deepEqual(baby.stages(), stages, String(words));
    assert.deepEqual(baby.words, [], String(words));
    if (stages.length) baby.words.push(80, 80, 80);
    baby.tick();
    assert.deepEqual(baby.words, [], String(words));
  }
});

test("a crying baby's eyes turn sad or close by the sound's last draw, and open when the cry ends", () => {
  const baby = chairBaby({fullness: 5, feels: true});
  baby.seat();
  assert.deepEqual(baby.asks(), ["normal"]);
  baby.words.push(80);
  baby.hold([300, 150]);
  baby.tick();
  assert.deepEqual(baby.asks(), []);
  assert.deepEqual(baby.state.emotions.map(({emotion, strength}) => [emotion, strength]), [[1, 50]]);
  // The next update draws the cry's own sad expression before the first sound's 25 percent eye draw.
  baby.words.push(0, 0, 80, 80, 80);
  baby.tick();
  assert.deepEqual(baby.asks(), ["sad"]);
  // Word 80 (20) passes it. The eyes close as the second frame plays without another draw.
  baby.tick();
  assert.deepEqual(baby.asks(), ["closed"]);
  assert.deepEqual(baby.voices(), ["112a"]);
  assert.deepEqual(baby.words, []);
  // Word 100 (25) fails the next eye draw, so the eyes reopen to a sad look one update later.
  baby.words.push(80, 80, 100);
  baby.tick();
  assert.deepEqual(baby.asks(), []);
  assert.deepEqual(baby.words, []);
  baby.words.push(80, 80, 80);
  baby.hold([146, 110]);
  baby.tick();
  assert.deepEqual(baby.asks(), ["sad"]);
  // The suckle state ends the cry and takes its emotion away, so that the next update's expression opens the eyes.
  assert.deepEqual(baby.stages(), [0, -1]);
  assert.deepEqual(baby.state.emotions, []);
  baby.tick();
  assert.deepEqual(baby.asks(), ["normal"]);
});

test("the high chair covers the tears its baby sheds", () => {
  const baby = chairBaby({words: [0], fullness: 5});
  baby.seat();
  baby.words.push(80, 80, 80, 80);
  baby.hold([300, 150]);
  baby.tick();
  baby.tick();
  assert.deepEqual(baby.words, []);
  // The next update draws only for the two tears while action 112 finishes. Only the left eye's falls.
  baby.state.voice.cry.shed = true;
  baby.words.push(0, 100);
  baby.tick();
  assert.deepEqual(baby.voices(), ["112a"]);
  assert.deepEqual(baby.words, []);
  assert.deepEqual(baby.tears(), [false]);
});

test("a crying baby places both tears at the projected eyes even when neither eye is hittable", () => {
  const baby = chairBaby({words: [0], fullness: 5, eyePoints: "8,-30 -8,-29"});
  baby.seat();
  baby.words.push(80, 80, 80, 80);
  baby.hold([300, 150]);
  baby.tick();
  baby.tick();
  const [, x, y] = /^translate\((\S+) (\S+)\)$/.exec(baby.room.transform).map(Number);
  baby.state.voice.cry.shed = true;
  baby.words.push(0, 0);
  baby.tick();
  assert.deepEqual(baby.words, []);
  assert.deepEqual(baby.voices(), ["112a"]);
  // Each 4 by 2 frame is centered ten pixels to its own side of the eye.
  assert.deepEqual(baby.tearPositions(), [`translate(${x + 16} ${y - 31})`, `translate(${x - 20} ${y - 30})`]);
  assert.deepEqual(baby.tears(), [false, false]);
});

test("a baby shuts its eyes at a fifth of its completed suckle actions", () => {
  // Each completed action of state 46 from the second on draws the full chance's word where the baby is full, its eyes
  // and the next action. Word 76 (19) closes the eyes and word 80 (20) opens them.
  const baby = chairBaby({words: [0], fullness: 50});
  baby.seat();
  baby.asks();
  const seen = [];
  for (const word of [76, 80]) {
    // The next action's draw follows the eyes'.
    baby.words.push(word, 0);
    while (baby.words.length) baby.tick();
    seen.push(...baby.asks());
  }
  assert.deepEqual(seen, ["closed", "normal"]);
});

test("a hungry baby cries for the bottle during pickup before the held action finishes", () => {
  const baby = chairBaby({words: [0], fullness: 5});
  baby.seat();
  baby.hold(null);
  baby.asks();
  baby.press(150, 95);
  // Leaving the suckle asks for sad eyes. The first held update keeps them without repeating the cue.
  assert.deepEqual(baby.asks(), ["sad"]);
  // A clear layer lets the cry draw. Word 80 misses the bottle word and closes the eyes.
  baby.words.push(80, 80, 80);
  assert.equal(baby.tick(), "held-reference-1");
  assert.equal(baby.state.voice.cry.plays, 1);
  assert.deepEqual(baby.voices(), []);
  assert.deepEqual(baby.words, []);
  assert.equal(baby.tick(), "held-reference-2");
  assert.deepEqual(baby.voices(), ["112a"]);
  assert.deepEqual(baby.asks(), ["closed"]);
  assert.deepEqual(baby.words, []);
});

test("a hungry baby lifted out of the suckle state runs the same exit and starts the cry", () => {
  const baby = chairBaby({words: [0], fullness: 5});
  baby.seat();
  // A hand that holds the bottle cannot take the baby, so it lets the bottle go first. The press comes before the next
  // update, while the baby is still in state 46, and lifts it from its suckle frame with action 17.
  baby.hold(null);
  baby.press(150, 95);
  assert.equal(baby.room.href, "#held-reference-0");
  assert.deepEqual(baby.stages(), [0]);
  assert.equal(baby.state.voice.cry.concept, 108);
  assert.deepEqual(baby.words, []);
});
