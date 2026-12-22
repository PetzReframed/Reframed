import assert from "node:assert/strict";
import test from "node:test";
import { asksForLayer, bindBabyPicking, createBabyState, createFace, faceLayers, layerPairs, setAnimLayer,
         stepFace } from "../../web/babyz/entry-playback.mjs";
import { bindLiveModels, drawBabyFrame, liveFrameAttributes, pictureMarkup, turnShift,
         unpackLayer } from "../../web/babyz/live-models.mjs";
import { unfeeling, unmindful } from "./looks-fixture.mjs";

// The baby's layers on the pages (babyz/live-drawing.md#the-layers): the tokens of the mouth and the brows, the
// layers the baby's place names for the module that draws the live frames, and that module's part: the moves a layer
// adds to a frame, and the frame drawn again when its place names other layers.
//
// The mouth's and the brows' layers as a page carries them (#baby-face), with authored scripts and frames. The rest
// mouth 11 and the bite's mouth 17 are types of one script. The open mouth 18 and the brows' types 1 to 3 have an
// intro, a loop and an outro. Each script names the frame its frames are measured from, then its frames.
const FACE = {
  mouth: {rest: 11, types: {11: [50, 50, 50], 17: [57, 57, 57], 18: [51, 52, 53]}},
  brows: {rest: 2, types: {1: [66, 67, 68], 2: [60, 61, 62], 3: [63, 64, 65]}},
  scripts: {50: "900:901,901,901", 57: "900:901,901", 51: "900:902,903", 52: "900:903,903", 53: "900:903,902",
            60: "800:800,801", 61: "800:801,801", 62: "800:801,800", 63: "800:802,803", 64: "800:803,803",
            65: "800:803,800", 66: "800:804,805", 67: "800:805,805", 68: "800:805,800"},
};
// The rest face: the loops of the two rest types show the same pair in every frame.
const REST = "900:901 800:801";
const shows = face => faceLayers(face).join(" ");

test("a layer script names each of its frames by its reference and the frame", () => {
  // A frame that is the reference adds no move.
  assert.deepEqual(layerPairs("900:901,900,902"), ["900:901", null, "900:902"]);
  // A script without a frame, as the bites' sound scripts, and a group whose frames the page does not hold.
  assert.deepEqual(layerPairs("0:"), []);
  assert.deepEqual(layerPairs(""), []);
});

test("the mouth and the brows start on the loop of their rest type", () => {
  const face = createFace(FACE);
  assert.deepEqual([face.mouth.requested, face.mouth.current], [50, 50]);
  assert.deepEqual([face.brows.requested, face.brows.current], [61, 61]);
  // Before the baby's first update each shows the first frame of its script.
  assert.equal(shows(face), REST);
  assert.equal(asksForLayer(face, 11), true);
  assert.equal(asksForLayer(face, 18), false);
  // The open mouth belongs to the mouth's token and layer 3 to the brows'.
  setAnimLayer(face, 18);
  assert.deepEqual([face.mouth.requested, face.brows.requested], [52, 61]);
  setAnimLayer(face, 3);
  assert.deepEqual([face.mouth.requested, face.brows.requested], [52, 64]);
  assert.equal(asksForLayer(face, 18), true);
  // A layer whose scripts the page does not hold changes nothing: the eyelids' 19 and the mouth's 9.
  setAnimLayer(face, 19);
  setAnimLayer(face, 9);
  assert.deepEqual([face.mouth.requested, face.brows.requested], [52, 64]);
  // A page without layers has no face.
  setAnimLayer(null, 18);
  assert.equal(asksForLayer(null, 18), false);
  assert.deepEqual(faceLayers(null), []);
});

test("a layer that is asked for waits for the script that plays, then plays its intro, loop and outro", () => {
  const face = createFace(FACE);
  const update = () => { stepFace(face); return shows(face); };
  assert.equal(update(), REST);
  // Food is offered: the open mouth and the brows' layer 3. The rest mouth's script has two frames left and the
  // brows' loop one. The brows' outro follows their loop, and its last frame is their reference, which adds no move.
  setAnimLayer(face, 18);
  setAnimLayer(face, 3);
  assert.deepEqual([update(), update(), update()], [REST, REST, "900:902"]);
  assert.deepEqual([face.mouth.current, face.brows.current], [51, 62]);
  // The intro and the loop of each.
  assert.deepEqual([update(), update(), update(), update()],
                   ["900:903 800:802", "900:903 800:803", "900:903 800:803", "900:903 800:803"]);
  assert.deepEqual([face.mouth.current, face.brows.current], [52, 64]);
  // The bite: the open mouth's loop ends, its outro plays, and the bite's one script follows. The brows keep their
  // layer while the mouth asks for the bite.
  setAnimLayer(face, 17);
  assert.deepEqual([update(), update(), update(), update()],
                   ["900:903 800:803", "900:903 800:803", "900:902 800:803", "900:901 800:803"]);
  assert.deepEqual([face.mouth.current, face.brows.current], [57, 64]);
  // Both rest types are asked for. The bite's type has one script, so the rest script follows it at once, and the
  // brows go back to their rest type through their outro and its intro.
  setAnimLayer(face, 11);
  setAnimLayer(face, 2);
  assert.deepEqual([update(), update(), update(), update(), update()],
                   ["900:901 800:803", "900:901", "900:901", REST, REST]);
  assert.deepEqual([face.mouth.current, face.brows.current], [50, 61]);
});

test("an intro that ends with another type asked for goes on with that type's loop", () => {
  const face = createFace(FACE);
  const update = () => { stepFace(face); return shows(face); };
  setAnimLayer(face, 18);
  setAnimLayer(face, 3);
  for (let count = 0; count < 5; count++) update();
  // Both play their intro. The mouth then asks for the bite and the brows for their rest type.
  assert.deepEqual([face.mouth.current, face.brows.current], [51, 63]);
  setAnimLayer(face, 17);
  setAnimLayer(face, 2);
  // Neither the loop and the outro of the type that was started nor the intro of the new type plays.
  assert.deepEqual([update(), update()], ["900:901 800:803", REST]);
  assert.deepEqual([face.mouth.current, face.brows.current], [57, 61]);
});

// The seated baby of kitchen-spoon.test.mjs with the spoon, on a page that carries the baby's face (#baby-face) and
// the frames of its layered actions (data-poses). With `face` false the page carries neither. `voice` adds the baby's
// voice and a vocal action of two scripts. The page draws the baby's eyelids, as asks() tells. With `feels` the baby
// keeps its emotions, and a draw past the last word takes word 0.
const GROUPS = {
  "chair-drop-": [3, "6,42", "chair-lift-"], "chair-sit-": [2, "42,42", "chair-lift-"],
  "spoon-bite-": [2, "42,42", "chair-lift-"], "chair-lift-": [2, "42,6", "held-reference-"],
};

function seatedBaby({words = [], face = true, voice = false, feels = false, dislikedFoods} = {}) {
  const handlers = {};
  const scene = {dataset: {chairSit: "150,100"}, addEventListener: (type, handler) => { handlers[type] = handler; },
                 querySelectorAll: () => [], setPointerCapture() {}};
  const nodes = {"baby-touch": {}, "baby-eyes": {}};
  if (dislikedFoods) nodes["babyz-storage"] = {dataset: {dislikedFoods}};
  const frame = extra => ({dataset: {hitBalls: "[[81,0,0,12]]", grabCenter: "0,0", holdCenter: "0,0",
                                     landingBall: "0,5", frameHeight: "24", ...extra}});
  for (const id of ["entry-reference-0", "held-reference-0", "landing-0", "landing-1"]) nodes[id] = frame({});
  for (const [prefix, [count, states, pickupSequence]] of Object.entries(GROUPS)) {
    for (let i = 0; i < count; i++) {
      nodes[prefix + i] = frame({suckleBall: "0,-10", pickupSequence, ...(i ? {} : {states})});
    }
  }
  // A layered action: the frame count of each script, its sounds, and on a page with layers each script's frames.
  const layer = (frames, sounds, poses) => ({
    dataset: {frames: String(frames), ...(face ? {poses} : {})},
    children: sounds.map(([at, sound, script]) => ({dataset: {layerFrame: String(at), sound, script}})),
  });
  nodes["layered-bite"] = layer(0, [[0, "2430,2431"], [0, "2420"]], "0:");
  nodes["layered-chew"] = layer(3, [[1, "2400"]], "700:700,701,702");
  nodes["layered-swallow"] = layer(2, [[0, "2440"]], "710:711,712");
  if (face) nodes["baby-face"] = {dataset: {face: JSON.stringify(FACE)}};
  if (voice) {
    nodes["baby-voice"] = {dataset: {babble: "27"}};
    nodes["layered-27"] = layer([2, 3], [[0, "187", 0], [0, "188", 1]], "720:721,722;730:731,730,732");
    nodes["layered-27"].dataset.voice = "";
  }
  // The spoon: ball 4 lies 4 above its translation and its draw rectangle is centred on it.
  const spoon = {id: "spoon", transform: "translate(0 0)",
                 dataset: {mouthBall: "0,-4", drawRect: "-5,-10,5,10", food: ""},
                 getAttribute() { return this.transform; }};
  nodes.spoon = spoon;
  const screen = (left, top) => () => ({inverse: () => ({left, top})});
  // Each frame the playback shows, with the layers the place names as the frame is shown.
  const shown = [];
  const room = {
    href: "#entry-reference-0", transform: "translate(60 90)", dataset: {floorCell: "320", roomFloors: "100"},
    closest: () => scene, getAttribute(name) { return name === "href" ? this.href : this.transform; },
    setAttribute(name, value) {
      if (name !== "href") this.transform = value;
      else {
        this.href = value;
        shown.push([value.slice(1), this.dataset.layers]);
      }
    },
    ownerSVGElement: {getScreenCTM: screen(0, 0), viewBox: {baseVal: {x: 0, y: 0, width: 320, height: 160}},
                      createSVGPoint: () => ({matrixTransform({left, top}) {
                        return {x: this.x - left, y: this.y - top};
                      }})},
  };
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
  const baby = {room, scene, spoon, timers, words, shown, events: []};
  // The spoon module's part: the bite empties the spoon.
  const onFeeding = (type, detail) => {
    baby.events.push([type, detail]);
    if (type === "spoon-bite") spoon.dataset.food = "";
  };
  const asked = [];
  const doc = {getElementById: id => nodes[id], addEventListener() {},
               dispatchEvent({type, detail}) { if (type === "babyz-baby-eyes") asked.push(detail.expression); }};
  // The expressions the page asked of the eyelids since the last look.
  baby.asks = () => asked.splice(0);
  baby.state = unmindful(createBabyState(doc, () => 0, () => null));
  if (!feels) unfeeling(baby.state);
  if (voice) baby.state.voice.wait = 1000;
  bindBabyPicking(doc, room, () => {}, clock, () => {}, () => {}, () => {}, onFeeding, baby.state);
  const event = (clientX, clientY) => ({type: "pointerup", clientX, clientY, pointerId: 1, isPrimary: true, button: 0,
                                        target: {closest: () => null}});
  baby.press = (x, y) => handlers.pointerdown(event(x, y));
  baby.tick = () => {
    assert.equal(timers.length, 1);
    timers.shift()();
    return room.href.slice(1);
  };
  // The hand holds the spoon with ball 4 at (x, y), or lets it go.
  baby.hold = (point, food = spoon.dataset.food) => {
    spoon.dataset.food = food;
    if (!point) {
      delete scene.dataset.heldToy;
      delete spoon.dataset.hand;
      return;
    }
    scene.dataset.heldToy = "spoon";
    spoon.transform = `translate(${point[0]} ${point[1] + 4})`;
    spoon.dataset.hand = `${point[0]},${point[1] + 4}`;
  };
  baby.of = type => baby.events.filter(([name]) => name === type).map(([, detail]) => detail);
  // Seat the baby: four updates show action 433's last frame on the seat, with its mouth at (150, 85).
  handlers.pointerdown(event(60, 90));
  handlers.pointermove(event(150, 60));
  handlers.pointerup(event(150, 60));
  for (let update = 0; update < 4; update++) baby.tick();
  assert.equal(room.href, "#chair-sit-1");
  assert.equal(room.transform, "translate(150 95)");
  return baby;
}

test("the seated baby's place names the layers of each frame of a spoonful", () => {
  // The baby feels emotion 0 since the hand lifted it, whose expression is layer 2 of the brows and, for word 0, layer
  // 13 of the mouth, which this page does not hold.
  const baby = seatedBaby({feels: true});
  const {mouth, brows} = baby.state.face;
  // The place names the rest face from the start: every frame so far was shown with it.
  assert.equal(baby.shown.length > 0, true);
  assert.deepEqual(baby.shown.filter(([, layers]) => layers !== REST), []);
  baby.hold([150, 85], "banana-food-jar");
  baby.tick();
  baby.tick();
  // The draws of the spoonful in kitchen-spoon.test.mjs that are not 0: behind the chew count's (word 0 gives 4) and
  // the eyes', the repeats of action 433 (word 4 gives 2).
  baby.words.push(0, 0, 4);
  // An update: the frame it shows, the layers the place names as the frame is shown, and those at the update's end.
  const update = () => [baby.tick(), baby.shown.at(-1)[1], baby.room.dataset.layers];
  // The 7th update opens the mouth and bites at once, so the mouth asks for the bite's script before the open
  // mouth's intro could start. The first chew waits for the next update.
  assert.deepEqual(update(), ["spoon-bite-0", REST, REST]);
  assert.deepEqual([mouth.requested, brows.requested], [57, 64]);
  assert.equal(baby.state.bite.chews, 4);
  assert.deepEqual(Array.from({length: 9}, update), [
    // A chew's first frame is its reference. On slot 0 the next two precede the mouth's and the brows'.
    ["spoon-bite-1", REST, REST],
    ["chair-sit-0", "700:701 " + REST, "700:701 " + REST],
    // The bite's mouth follows the rest mouth. The brows' outro ends on their reference frame.
    ["chair-sit-1", "700:702 900:901", "700:702 900:901"],
    // All three frames of each remaining chew stay through the end of their update.
    ["chair-sit-0", "900:901 800:802", "900:901 800:802"],
    ["chair-sit-1", "700:701 900:901 800:803", "700:701 900:901 800:803"],
    ["chair-sit-0", "700:702 900:901 800:803", "700:702 900:901 800:803"],
    ["chair-sit-1", "900:901 800:803", "900:901 800:803"],
    ["chair-sit-0", "700:701 900:901 800:803", "700:701 900:901 800:803"],
    ["chair-sit-1", "700:702 900:901 800:803", "700:702 900:901 800:803"],
  ]);
  assert.equal(baby.state.bite.chews, 1);
  assert.deepEqual(baby.of("meal"), []);
  assert.deepEqual(update(), ["chair-sit-0", "710:711 900:901 800:803", "710:711 900:901 800:803"]);
  assert.equal(mouth.requested, 50);
  assert.deepEqual(baby.of("meal"), [{flavor: 13}]);
  // The bite cleared the expression, which comes back once the mouth no longer asks for the bite's script. The brows
  // go back to layer 2 through the outro of layer 3.
  assert.deepEqual(Array.from({length: 6}, update), [
    ["chair-sit-1", "710:712 900:901 800:803", "710:712 900:901 800:803"],
    ["chair-sit-0", "900:901 800:803", "900:901 800:803"],
    ["chair-sit-1", "900:901", "900:901"],
    ["chair-sit-0", "900:901", "900:901"],
    ["chair-sit-1", REST, REST],
    ["chair-sit-0", REST, REST],
  ]);
  assert.deepEqual([mouth.current, brows.current], [50, 61]);
});

test("a bite closes the baby's eyes at four chances in five, and the completed action opens them", () => {
  // The mouth that opens for the food asks for normal eyes. The bite's draw for the eyes follows the chew count's: word
  // 316 (79) closes them, word 320 (80) leaves them open.
  for (const [word, asks] of [[316, ["normal", "closed", "normal"]], [320, ["normal"]]]) {
    const baby = seatedBaby({words: [0, 0, word, 4, 0, 0, 0]});
    baby.hold([150, 85], "banana-food-jar");
    const seen = [];
    for (let update = 5; update <= 13; update++) {
      const frame = baby.tick();
      for (const asked of baby.asks()) seen.push([frame, asked]);
    }
    assert.deepEqual(seen.map(([, asked]) => asked), asks, `word ${word}`);
    const frames = ["spoon-bite-0", "spoon-bite-0", "chair-sit-0"];
    assert.deepEqual(seen.map(([frame]) => frame), frames.slice(0, asks.length));
    assert.deepEqual(baby.words, []);
  }
});

test("a page without layer frames gives the baby's place no layers", () => {
  const baby = seatedBaby({face: false, words: [0, 0, 0, 4, 0, 0, 0, 0, 0, 0, 0]});
  assert.equal(baby.state.face, null);
  baby.hold([150, 85], "banana-food-jar");
  for (let update = 5; update <= 17; update++) baby.tick();
  assert.deepEqual(baby.of("meal"), [{flavor: 13}]);
  assert.equal("layers" in baby.room.dataset, false);
});

test("a vocal action's frames reach the baby's place in updates that show no new frame", () => {
  // State 25's draw, the action's script (word 4 gives the second of two) and the two draws of the talk wait.
  const baby = seatedBaby({voice: true, words: [0, 4, 0, 0]});
  baby.state.voice.token = 27;
  const update = () => [baby.tick(), baby.room.dataset.layers];
  // The baby stays on action 433's last frame. Its voice pushes the action at the end of an update. The script's
  // second frame is its reference, and the layer ends after its third frame.
  assert.deepEqual(Array.from({length: 4}, update), [["chair-sit-1", "730:731 " + REST], ["chair-sit-1", REST],
                                                     ["chair-sit-1", "730:732 " + REST], ["chair-sit-1", REST]]);
  assert.deepEqual(baby.of("baby-voice"), ["188"]);
  assert.equal(baby.state.voice.token, -1);
  assert.deepEqual(baby.words, []);
});

test("a disliked food adds an emotion about the player until the mouth opens or the baby leaves", () => {
  for (const lift of [true, false]) {
    const baby = seatedBaby({feels: true, dislikedFoods: "112"});
    baby.hold([150, 135], "peas-food-jar");
    for (let update = 5; update <= 7; update++) baby.tick();
    const dislike = baby.state.emotions[0];
    assert.deepEqual(dislike, {emotion: 2, about: "player", strength: 25, priority: 75, updates: null});
    if (lift) {
      baby.hold(null);
      baby.press(150, 95);
    } else {
      // Zero passes the 14th update's opening draw.
      for (let update = 8; update <= 14; update++) baby.tick();
    }
    assert.equal(baby.state.emotions.includes(dislike), false);
  }
});

test("a reluctant mouth uses the dislike brows and eyes and can shut again on the same update", () => {
  for (const [opening, closing, mouth] of [[40, null, 50], [36, 36, 50], [36, 40, 52]]) {
    const baby = seatedBaby({words: Array(10).fill(396), dislikedFoods: "112"});
    baby.hold([150, 135], "peas-food-jar");
    for (let update = 5; update <= 13; update++) baby.tick();
    assert.equal(baby.state.face.mouth.requested, 50);
    baby.asks();
    // Skip the feeder recheck, then try 9 and 10 percent on the opening and closing draws.
    baby.words.splice(0, baby.words.length, 396, opening);
    if (closing !== null) baby.words.push(closing);
    baby.tick();
    assert.equal(baby.state.face.mouth.requested, mouth);
    assert.equal(baby.state.face.brows.requested, closing === null ? 61 : 67);
    assert.deepEqual(baby.asks(), closing === null ? [] : ["mean"]);
    assert.deepEqual(baby.words, []);
  }
});

test("a lift shuts an open mouth but a baby with a bite keeps chewing until the swallow", () => {
  // The spoon 50 below the mouth opens it, and no bite follows.
  const open = seatedBaby({words: [0]});
  open.hold([150, 135], "banana-food-jar");
  for (let update = 5; update <= 7; update++) open.tick();
  assert.deepEqual([open.state.face.mouth.requested, open.state.face.brows.requested], [52, 64]);
  open.hold(null);
  open.press(150, 95);
  assert.equal(open.room.href, "#chair-lift-0");
  assert.equal(open.state.face.mouth.requested, 50);
  assert.deepEqual(open.words, []);
  // Lift the baby at the second frame of a chew. Its first pickup frame keeps that pose and the bite's mouth.
  const chewing = seatedBaby({words: [0, 0, 0, 4, 0]});
  chewing.hold([150, 85], "banana-food-jar");
  for (let update = 5; update <= 9; update++) chewing.tick();
  assert.equal(chewing.room.dataset.layers, "700:701 " + REST);
  assert.equal(chewing.state.face.mouth.requested, 57);
  chewing.hold(null);
  chewing.press(150, 95);
  assert.equal(chewing.room.href, "#chair-lift-0");
  assert.equal(chewing.room.dataset.layers, "700:701 " + REST);
  assert.equal(chewing.state.face.mouth.requested, 57);
  chewing.words.push(0, 0, 0);
  for (let i = 0; i < 7; i++) chewing.tick();
  assert.deepEqual(chewing.of("meal"), []);
  assert.equal(chewing.state.face.mouth.requested, 57);
  chewing.tick();
  assert.deepEqual(chewing.of("meal"), [{flavor: 13}]);
  assert.match(chewing.room.dataset.layers, /^710:711 /);
  assert.equal(chewing.state.face.mouth.requested, 50);
  assert.deepEqual(chewing.words, []);
});

// A gray palette: index i is #iiiiii.
const PALETTE = Array.from({length: 256}, (_, index) => `#${index.toString(16).padStart(2, "0").repeat(3)}`);
const drawnBall = fill => ({diameter: 10, shown: true, fill, outline: -1, outlineColor: -1, fuzz: 0, texture: null});
// A layer frame's moves packed as tools/babyz/baby_model.py pack_layer packs them: a byte for the ball and three
// signed bytes for its move, in base64.
const packLayer = moves => btoa(String.fromCharCode(...moves.flat().map(value => value & 255)));

// A live form of the kind tools/babyz/baby_model.py live_frames and layer_form prepare: three base balls and two added
// balls, both scales 256 so that points keep their coordinates. Ball 1's frame angles turn a quarter about the upright
// axis, which takes a move (x, y, z) to (z, y, -x). Both added balls are attached to ball 1: ball 3, which comes to lie
// 6 to its right, and the hidden ball 4, 8 below it, whose point the page reads as the mouth's. The layers are the two
// of the rest face above and one that takes ball 0 far to the left.
const MOUTH = {"data-suckle-ball": 4};
function liveForm(fields = {}) {
  return {name: "Authored baby", palette: PALETTE, roll: 0, scales: {points: 256, balls: 256}, drawSmallBalls: false,
          drawLinesBeforeBalls: false,
          balls: [...[40, 90, 140, 190].map(fill => drawnBall(fill)), {...drawnBall(0), shown: false}], lines: [],
          paintBalls: [], textures: [], polygons: [], eyes: [], baseBallCount: 3, addedGroups: [0, 0],
          attached: {3: [1, 0, 0, 6], 4: [1, 0, 8, 0]}, tears: [], origin: [0, 0],
          frames: {10: {frame: [[0, 0, 0, 0, 0, 0], [40, 0, 0, 0, 64, 0], [-20, 40, 30, 0, 0, 0]]}},
          layers: {"900:901": packLayer([[0, 3, -2, 0], [1, 0, 0, 5]]),
                   "800:801": packLayer([[1, 2, 0, 0], [2, 0, 1, 0]]), "700:701": packLayer([[0, -40, 0, 0]])},
          ...fields};
}

test("a packed layer frame unpacks to its moves", () => {
  // tools/babyz/baby_model.py pack_layer: a byte for the ball, then its move along X, Y and Z as three signed bytes.
  assert.deepEqual(unpackLayer("DAQAAA=="), [[12, 4, 0, 0]]);
  assert.deepEqual(unpackLayer(packLayer([[1, -3, 2, 1], [255, -128, 127, 0]])),
                   [[1, -3, 2, 1], [255, -128, 127, 0]]);
  assert.deepEqual(unpackLayer(""), []);
  assert.throws(() => unpackLayer("DAQA"), /whole moves/);
});

test("a layer moves each ball by its move turned by the ball's own frame angles", () => {
  const baby = liveForm();
  // Where each drawn ball lies on the screen, and the mouth's point.
  const places = (layers, yaw = 0, form = baby) => {
    const data = liveFrameAttributes(form, 10, MOUTH, yaw, layers);
    return [Object.fromEntries(JSON.parse(data["data-hit-balls"]).map(([index, x, y]) => [index, [x, y]])),
            data["data-suckle-ball"]];
  };
  assert.deepEqual(places(""), [{0: [0, 0], 1: [40, 0], 2: [-20, 40], 3: [46, 0]}, "40,8"]);
  // The mouth's layer moves ball 0 as its move says. Ball 1's angles turn its move (0, 0, 5) to 5 along X, and the
  // added ball and the mouth's point go with ball 1.
  assert.deepEqual(places("900:901"), [{0: [3, -2], 1: [45, 0], 2: [-20, 40], 3: [51, 0]}, "45,8"]);
  // The brows' layer adds to it: ball 2 goes down by 1, and ball 1's move (2, 0, 0) is turned to 2 toward the viewer,
  // which shows once the baby is turned a quarter: (x, y, z) is then drawn at (z, y).
  assert.deepEqual(places(REST), [{0: [3, -2], 1: [45, 0], 2: [-20, 41], 3: [51, 0]}, "45,8"]);
  assert.deepEqual(places("", 64), [{0: [0, 0], 1: [0, 0], 2: [30, 40], 3: [0, 0]}, "0,8"]);
  assert.deepEqual(places(REST, 64), [{0: [0, -2], 1: [-2, 0], 2: [30, 41], 3: [-2, 0]}, "-2,8"]);
  // A pair the form does not hold adds nothing, and a form without layers draws its frames as they are.
  assert.deepEqual(places("1:2 900:901"), places("900:901"));
  assert.deepEqual(places(REST, 0, liveForm({layers: undefined})), places(""));
  // The frame's own records stay as they are, and a pair's moves are unpacked once and kept.
  assert.deepEqual(baby.frames[10], liveForm().frames[10]);
  assert.deepEqual(baby.layers["900:901"], [[0, 3, -2, 0], [1, 0, 0, 5]]);
  // The drawing places the balls the same way.
  const drawn = picture => Object.fromEntries(picture.balls.map(([index, x, y]) => [index, [x, y]]));
  assert.deepEqual(drawn(drawBabyFrame(baby, 10)), places("")[0]);
  assert.deepEqual(drawn(drawBabyFrame(baby, 10, null, 0, null, REST)), places(REST)[0]);
  // A ball's place is kept in 16-bit words.
  const far = liveForm();
  far.frames[10].frame[0] = [32767, 0, 0, 0, 0, 0];
  assert.deepEqual(places("900:901", 0, far)[0][0], [-32766, -2]);
});

test("a new turn works the frame before out with the layers it was shown with", () => {
  const baby = liveForm();
  // Unturned, ball 2 is the leftmost at -20. A quarter turn draws each ball at its depth, 30 for ball 2 and 0 for the
  // others, so the left edge of the frame's rectangle moves from -30 to -10.
  assert.deepEqual(turnShift(baby, 10, 0, 64), [-20, 0]);
  // Shown with the layer that takes ball 0 to -40, the frame before has its left edge at -50.
  assert.deepEqual(turnShift(baby, 10, 0, 64, 10, "700:701"), [-40, 0]);
  // At one turn nothing moves, whatever the layers.
  assert.deepEqual(turnShift(baby, 10, 0, 0, 10, "700:701"), [0, 0]);
});

test("the page hands the playback the layers' scripts and draws a live frame with the layers its place names", () => {
  // The pose view leaves a second group of frame 10 to the page. The form names the scripts of two layered actions,
  // one of which the page holds no group for, and the mouth's and the brows' layers.
  const baby = liveForm({origin: [3, -2], groups: [["planner-0", 10, {}]],
                         ballPoints: {"data-landing-ball": 2, ...MOUTH},
                         layerScripts: {chew: ["700:700,701", "900:901"], swallow: ["800:801"]}, face: FACE});
  const made = (dataset = {}) => ({attributes: {}, dataset, innerHTML: "", setAttribute(key, value) {
    this.attributes[key] = value;
    if (key.startsWith("data-")) {
      this.dataset[key.slice(5).replace(/-([a-z])/g, (_, letter) => letter.toUpperCase())] = value;
    }
  }});
  const defs = {append(child) { elements[child.attributes.id] = child; }};
  const elements = {"entry-reference-0": {...made({liveFrame: "10"}), parentNode: defs}, "held-reference-0": made(),
                    "layered-chew": made(), "baby-live": {textContent: JSON.stringify(baby)}};
  const place = {attributes: {href: "#entry-reference-0"}, getAttribute(name) { return this.attributes[name] ?? null; }};
  const listeners = {}, observers = [];
  const doc = {getElementById: id => elements[id] ?? null, querySelectorAll: () => [place],
               addEventListener(type, listener) { listeners[type] = listener; },
               createElementNS(namespace, name) {
                 assert.deepEqual([namespace, name], ["http://www.w3.org/2000/svg", "g"]);
                 return made();
               }};
  globalThis.MutationObserver = class {
    constructor(callback) { observers.push(callback); }
    observe() {}
  };
  try {
    bindLiveModels(doc);
  } finally {
    delete globalThis.MutationObserver;
  }
  // The layered group carries its scripts' frames and #baby-face the mouth's and the brows' layers, as the playback
  // reads them.
  assert.equal(elements["layered-chew"].dataset.poses, "700:700,701;900:901");
  assert.deepEqual(layerPairs(elements["layered-chew"].dataset.poses.split(";")[0]), [null, "700:701"]);
  assert.deepEqual(elements["baby-face"].attributes, {id: "baby-face", "data-face": JSON.stringify(FACE)});
  assert.equal(shows(createFace(JSON.parse(elements["baby-face"].dataset.face))), REST);
  const group = elements["entry-reference-0"];
  const markup = picture => pictureMarkup(picture, {dx: -3, dy: 2, clipId: "live-eye-entry-reference-0"});
  // Until the playback names a layer the frame is drawn as it is.
  const plain = drawBabyFrame(baby, "10");
  assert.equal(group.innerHTML, markup(plain));
  const name = layers => {
    place.attributes["data-layers"] = layers;
    observers[0]([{target: place}]);
  };
  // The playback names the rest face: the frame is drawn again with it, on the order its first drawing left, and its
  // group carries the data of the balls where the layers leave them. The mouth's point lies 5 further right.
  name(REST);
  assert.equal(group.innerHTML, markup(drawBabyFrame(baby, "10", plain.depthOrder, 0, null, REST)));
  assert.notEqual(group.innerHTML, markup(plain));
  for (const [key, value] of Object.entries(liveFrameAttributes(baby, 10, baby.ballPoints, 0, REST))) {
    assert.equal(group.attributes[key], value, key);
  }
  assert.equal(group.attributes["data-suckle-ball"], "42,10");
  assert.equal(elements["planner-0"].attributes["data-suckle-ball"], undefined);
  // The same layers again leave the drawing as it is.
  group.innerHTML = "kept";
  name(REST);
  assert.equal(group.innerHTML, "kept");
  // A group the playback only reads gets its data with the place's layers and is not drawn.
  listeners["babyz-baby-frame"]({detail: {place, read: "planner-0"}});
  assert.equal(elements["planner-0"].attributes["data-suckle-ball"], "42,10");
  assert.equal(elements["planner-0"].innerHTML, "");
  // A prepared frame is shown as it was prepared and ends the order: the next live frame starts afresh.
  place.attributes.href = "#held-reference-0";
  name("700:701 " + REST);
  assert.equal(elements["held-reference-0"].innerHTML, "");
  place.attributes.href = "#entry-reference-0";
  observers[0]([{target: place}]);
  assert.equal(group.innerHTML, markup(drawBabyFrame(baby, "10", null, 0, null, "700:701 " + REST)));
  // A frame shown at a new turn moves the origin by the frame before worked out with its own layers.
  const show = (href, turn, layers) => {
    Object.assign(place.attributes, {href, "data-turn": String(turn), "data-layers": layers});
    const detail = {place, shift: [0, 0]};
    listeners["babyz-baby-frame"]({detail});
    return detail.shift;
  };
  assert.deepEqual(show("#entry-reference-0", 0, "700:701"), [0, 0]);
  assert.deepEqual(show("#planner-0", 64, REST), [-40, 0]);
  assert.notDeepEqual(turnShift(baby, 10, 0, 64, 10, REST), [-40, 0]);
});

test("a page whose form holds no layers gets none and draws its frames as they are", () => {
  const baby = liveForm({origin: [3, -2], layers: undefined});
  const elements = {"entry-reference-0": {setAttribute() {}, dataset: {liveFrame: "10"}, innerHTML: "",
                                          parentNode: {append() { assert.fail("no group is made"); }}},
                    "layered-chew": {setAttribute() { assert.fail("the layered group gets no data"); }},
                    "baby-live": {textContent: JSON.stringify(baby)}};
  const place = {attributes: {href: "#entry-reference-0"}, getAttribute(name) { return this.attributes[name] ?? null; }};
  const doc = {getElementById: id => elements[id] ?? null, querySelectorAll: () => [place], addEventListener() {}};
  globalThis.MutationObserver = class { observe() {} };
  try {
    bindLiveModels(doc);
  } finally {
    delete globalThis.MutationObserver;
  }
  assert.equal("baby-face" in elements, false);
  assert.equal(elements["entry-reference-0"].innerHTML,
               pictureMarkup(drawBabyFrame(baby, "10"), {dx: -3, dy: 2, clipId: "live-eye-entry-reference-0"}));
});
