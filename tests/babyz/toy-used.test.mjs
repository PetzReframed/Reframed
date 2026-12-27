// What a toy does when the baby that holds it uses it (web/babyz/intercom.mjs, babyz/toys.md#what-a-used-toy-does):
// AlpoSprite::SetUsed pushes UsedA or DroppedA and then RestingA and plays a slow drop, a plush pushes one of its Chew
// groups, the Rubber Ducky squeaks, the Rag and Medicine Bottle only sound, and the Blue Brush answers nothing.
// The balls' answer is in ball-roll.test.mjs and the pillows' in pillows.test.mjs. A toy that lies in the room moves
// with the crawl's nudge, and the crawl's use of it (babyz/autonomous-play.md#toys-in-the-way) leaves a toy without
// UsedA quiet.
import assert from "node:assert/strict";
import test from "node:test";
import {bindNurseryToy} from "../../web/babyz/intercom.mjs";

const HAND = {pointerId: 1, isPrimary: true, pointerType: "touch", button: 0, timeStamp: 1, clientX: 228, clientY: 110};
const A = [["RestingA", 1], ["GrabbedA", 1], ["DroppedA", 2]];
// A plush draws mass, friction, taste, chew, softness, fuzz and bounce before its first use.
const plushDraws = [0, 1, 2, 3, 4, 5, 6];

// A toy of `kind` with the authored `groups`, each frame 36 pixels square, in a 256 by 240 room over four 64-pixel
// floor columns, which the baby holds at (100, 20). `draws` are the values of (rand() >> 2) the toy takes, in order.
// `shown` lists each frame the module shows, as its group and its place in it, and `sounds` the events of the toy.
function heldToy(kind, groups, draws = [], roomMaterials = "dddd,d55d,dddd,dddd") {
  const timers = new Set(), shown = [], sounds = [], heard = {};
  const clock = {
    Math: {random: () => (draws.shift() ?? 0) * 4 / 32768}, performance: {now: () => 1000},
    addEventListener() {},
    setTimeout(fn, ms) { assert.equal(ms, 30); timers.add(fn); return fn; },
    clearTimeout(fn) { timers.delete(fn); },
  };
  const surface = {dataset: {floorCell: "64", roomFloors: "90,130,90,90", roomMaterials}};
  const scene = Object.assign(new EventTarget(), {
    dataset: {}, querySelectorAll: () => [],
    querySelector: s => s === "[data-room-floors]" ? surface : s === '.movable-toy [data-toy-kind="toy-car"]' ? {} : null,
  });
  const frames = Object.fromEntries(groups.map(([group, count]) => [group, Array.from({length: count}, (_, index) => ({
    getAttribute: key => ({x: 0, y: 0, width: 36, height: 36})[key] ?? null,
    setAttribute() {}, removeAttribute() { shown.push(group + " " + index); },
  }))]));
  const id = "playroom-" + kind;
  const toy = {
    id, dataset: {toyKind: kind, room: "Playroom"}, transform: "translate(100 20)",
    ownerDocument: {addEventListener(type, fn) { (heard[type] ??= []).push(fn); }}, closest: () => scene,
    ownerSVGElement: {viewBox: {baseVal: {width: 256, height: 240}}, getAttribute: () => null,
                      getScreenCTM: () => ({inverse() {}}),
                      createSVGPoint: () => ({matrixTransform() { return this; }})},
    querySelectorAll: selector => frames[selector.split('"')[1]] ?? [],
    setPointerCapture() {}, dispatchEvent(event) { sounds.push(event.type); },
    setAttribute(key, value) { this[key] = value; }, getAttribute(key) { return this[key]; },
    addEventListener(type, fn) { this[type] = fn; },
  };
  bindNurseryToy(toy, clock);
  const tell = (type, detail = {}) => {
    for (const fn of heard[type] ?? []) fn({type, detail: {toy: id, ...detail}});
  };
  // One update: every timer that is due runs once.
  const advance = () => {
    for (const fn of [...timers]) { timers.delete(fn); fn(); }
  };
  tell("babyz-toy-baby-hold");
  shown.length = sounds.length = 0;
  return {toy, shown, sounds, draws, advance, use: () => tell("babyz-toy-used"), tell};
}

test("a toy without UsedA shows DroppedA and then RestingA, one frame in each update, and plays its slow drop", () => {
  const {shown, sounds, advance, use, tell} = heldToy("firetruck", A);
  use();
  assert.deepEqual([shown, sounds], [["DroppedA 0"], ["babyz-firetruck-drop"]]);
  // With a frame to come the toy pushes nothing more and plays the sound again.
  use();
  assert.deepEqual([shown, sounds], [["DroppedA 0"], ["babyz-firetruck-drop", "babyz-firetruck-drop"]]);
  // The event of another toy is not this toy's.
  tell("babyz-toy-used", {toy: "playroom-train"});
  assert.equal(sounds.length, 2);
  for (let update = 0; update < 4; update++) advance();
  assert.deepEqual(shown, ["DroppedA 0", "DroppedA 1", "RestingA 0"]);
  // Once the frames are shown, a use pushes them again.
  use();
  assert.deepEqual(shown.slice(3), ["DroppedA 0"]);
});

test("a toy whose filmstrip names UsedA shows UsedA in place of DroppedA", () => {
  const {shown, sounds, advance, use} = heldToy("train", [...A, ["UsedA", 2]], [0, 0]);
  use();
  for (let update = 0; update < 4; update++) advance();
  assert.deepEqual([shown, sounds], [["UsedA 0", "UsedA 1", "RestingA 0"], ["babyz-train-drop"]]);
});

test("a toy with neither group only plays its slow drop", () => {
  const {shown, sounds, advance, use} = heldToy("train", [["RestingA", 1], ["GrabbedA", 1]], [0, 0]);
  use();
  advance();
  assert.deepEqual([shown, sounds], [[], ["babyz-train-drop"]]);
});

test("a plush shows the Chew group its draw names, without a resting frame after it, and plays its slow drop", () => {
  for (const kind of ["dogz-plush", "catz-plush"]) {
    const groups = [...A, ["ChewA", 2], ["ChewB", 2], ["ChewC", 3]];
    // For each use the group, (rand() >> 2) % 3, where no frame is to come, and the chance
    // of the plush's own recording, which 50 of 100 leaves out.
    const {shown, sounds, draws, advance, use} = heldToy(kind, groups, [...plushDraws, 1, 50, 50, 2, 50, 0, 50]);
    use();
    assert.deepEqual([shown, sounds], [["ChewB 0"], [`babyz-${kind}-drop`]]);
    // A use with a frame to come draws no group.
    use();
    assert.equal(draws.length, 4);
    for (let update = 0; update < 3; update++) advance();
    assert.deepEqual(shown, ["ChewB 0", "ChewB 1"]);
    use();
    for (let update = 0; update < 4; update++) advance();
    assert.deepEqual(shown.slice(2), ["ChewC 0", "ChewC 1", "ChewC 2"]);
    use();
    assert.deepEqual(shown.slice(5), ["ChewA 0"]);
    assert.equal(draws.length, 0);
    assert.deepEqual(sounds, Array(4).fill(`babyz-${kind}-drop`));
  }
});

test("a held plush plays its own recording before the ground at its draw point and then its ordinary drop", () => {
  // Only the cell under the held frame's centre (118, 38) is wet.
  const {sounds, use} = heldToy("dogz-plush", [...A, ["ChewA", 2]], [...plushDraws, 0, 10, 4, 10], "dcdd,dddd,dddd,dddd");
  use();
  assert.deepEqual(sounds, ["babyz-dogz-plush-own4", "babyz-event-to-all", "babyz-surface-wet", "babyz-dogz-plush-drop"]);
  // The quiet period keeps the plush's own recording from playing again.
  sounds.length = 0;
  use();
  assert.deepEqual(sounds, ["babyz-surface-wet", "babyz-dogz-plush-drop"]);
});

test("the Rubber Ducky squeaks and shows no frame, and the Rag and the Towel only play their slow drop", () => {
  for (const kind of ["ducky", "rag", "towel"]) {
    const {shown, sounds, advance, use} = heldToy(kind, [...A, ["UsedA", 2], ["Scrubbing", 2]], [0, 0]);
    use();
    advance();
    assert.deepEqual([shown, sounds], [[], [`babyz-${kind}-drop`]], kind);
  }
});

test("the Blue Brush answers a use with no frame and no sound", () => {
  const {shown, sounds, advance, use} = heldToy("blue-brush", [...A, ["UsedA", 2]], [0, 0]);
  use();
  advance();
  assert.deepEqual([shown, sounds], [[], []]);
});

const capOn = [["RestingCapOn", 1], ["GrabbedCapOn", 1], ["DroppedCapOn", 2]];

test("a baby using a Medicine Bottle sounds its slow drop without moving the cap", () => {
  const {shown, sounds, advance, use} = heldToy("medicine-bottle", capOn, [0, 0]);
  use();
  advance();
  assert.deepEqual([shown, sounds], [[], ["babyz-medicine-bottle-drop"]]);
});

test("a toy the hand has taken from the baby ignores the baby's use", () => {
  const {toy, shown, sounds, use} = heldToy("firetruck", A, [0, 0]);
  toy.pointerdown({...HAND, clientX: 118, clientY: 38});
  for (let i = 0; i < 10; i++) toy["babyz-toy-tug"]({detail: {actor: "main"}});
  assert.equal(toy.dataset.babyHolder, undefined);
  assert.equal(toy["aria-pressed"], "true");
  shown.length = sounds.length = 0;
  use();
  assert.deepEqual([shown, sounds], [[], []]);
});

// The toy let go by the baby, at rest on the floor after its fall, and its place.
function roomToy(kind, groups, roomMaterials) {
  const made = heldToy(kind, groups, [0, 0], roomMaterials);
  made.tell("babyz-toy-baby-drop");
  for (let update = 0; update < 100; update++) made.advance();
  made.shown.length = made.sounds.length = 0;
  return made;
}
const at = toy => /^translate\((\S+) (\S+)\)$/.exec(toy.transform).slice(1).map(Number);

function carTarget(toy) {
  const hits = [];
  toy.closest().dispatchEvent(new CustomEvent("babyz-toy-bump", {detail: {toy: {}, rect: [0, 0, 256, 240], hits}}));
  assert.equal(hits.length, 1);
  return hits[0];
}

test("a car squeezes the Stuffed Man once while two bumps add their motion", () => {
  const {toy, advance, shown, sounds} = roomToy("stuffed-man", [...A, ["UsedA", 16]]);
  const [x, y] = at(toy);
  const first = carTarget(toy);
  assert.ok(first.free && first.size < 100);
  first.push(3, 0);
  carTarget(toy).push(2, 0);
  assert.deepEqual([shown, sounds], [["UsedA 0"], ["babyz-stuffed-man-use"]]);
  advance();
  assert.deepEqual(at(toy), [x + 5, y]);
  for (let update = 1; update < 16; update++) advance();
  assert.deepEqual(shown, Array.from({length: 16}, (_, index) => "UsedA " + index));
});

test("a slow car hit makes the Ducky squeak and the Rag play its drop sound", () => {
  for (const kind of ["ducky", "rag"]) {
    const {toy, shown, sounds, advance} = roomToy(kind, A);
    toy.dataset.toySize = kind === "ducky" ? "35" : "13";
    const [x, y] = at(toy);
    carTarget(toy).push(4, 0);
    assert.deepEqual([shown, sounds], [[], [`babyz-${kind}-drop`]]);
    advance();
    assert.deepEqual(at(toy), [x + 4, y]);
  }
});

test("a car cannot push a toy held by the player or by a baby", () => {
  // The Stuffed Man's (128, 90) grip keeps the authored frame inside the room under HAND.
  const {toy} = roomToy("stuffed-man", A);
  toy.pointerdown(HAND);
  assert.equal(carTarget(toy).free, false);
  toy.pointercancel(HAND);
  assert.equal(carTarget(heldToy("stuffed-man", A).toy).free, false);
});

test("a car can push a loose cracker or cookie but only rattles one on a tray", () => {
  for (const kind of ["cracker", "cookie"]) {
    const loose = roomToy(kind, A), [x, y] = at(loose.toy);
    const hit = carTarget(loose.toy);
    assert.ok(hit.free && hit.size < 100);
    hit.push(4, 0);
    loose.advance();
    assert.deepEqual([at(loose.toy), loose.shown, loose.sounds], [[x + 4, y], [], []]);
    const tray = roomToy(kind, A);
    tray.toy.dataset.chairSlot = "0";
    carTarget(tray.toy).push(4, 0);
    tray.advance();
    assert.deepEqual([at(tray.toy), tray.toy.dataset.chairSlot, tray.shown], [[x, y], "0", ["DroppedA 0", "DroppedA 1"]]);
    assert.equal(tray.sounds.at(-1), `babyz-${kind}-drop`);
  }
});

test("the baby's swat plays one use of a train or plush while a throw only pushes it", () => {
  const groups = [...A, ["UsedA", 2]];
  const train = roomToy("train", groups);
  train.tell("babyz-toy-swat", {dx: 50, dy: 0, use: true});
  assert.deepEqual([train.shown, train.sounds], [["UsedA 0"], ["babyz-train-drop"]]);
  const plush = roomToy("dogz-plush", [...A, ["ChewB", 2]]);
  plush.draws.push(1, 50);
  plush.tell("babyz-toy-swat", {dx: 0, dy: -50, use: true});
  assert.deepEqual([plush.shown, plush.sounds], [["ChewB 0"], ["babyz-dogz-plush-drop"]]);
  const thrown = roomToy("train", groups);
  thrown.tell("babyz-toy-swat", {dx: 50, dy: 0});
  assert.deepEqual([thrown.shown, thrown.sounds], [[], ["babyz-train-drop"]]);
});

test("a swat of the offered Train plays its UsedA sequence in the hand and a cancelled grab stops it", () => {
  const {toy, shown, sounds, advance, tell} = roomToy("train", [...A, ["UsedA", 3]]);
  toy.dataset.toySize = "100";
  const scene = toy.closest();
  toy.pointerdown(HAND);
  const held = toy.transform;
  shown.length = sounds.length = 0;
  tell("babyz-toy-swat", {dx: 50, dy: 0, use: true});
  assert.deepEqual([shown, sounds], [[], []]); // A push from before the grab has no claim.
  tell("babyz-toy-swat", {dx: 50, dy: 0, use: true, offered: true});
  advance();
  assert.deepEqual([shown, sounds], [["UsedA 0", "UsedA 1"], ["babyz-train-drop"]]);
  assert.equal(scene.dataset.heldToy, toy.id);
  assert.equal(toy.transform, held);
  toy.pointercancel(HAND);
  advance();
  assert.equal(scene.dataset.heldToy, undefined);
  assert.equal(shown.at(-1), "RestingA 0");
});

test("a swat of a waved chew toy squeaks in the hand while the Blue Brush comes loose", () => {
  for (const kind of ["ducky", "stuffed-man", "blue-brush"]) {
    const {toy, sounds, shown, tell} = roomToy(kind, kind === "ducky" ? A : [...A, ["UsedA", 2]]);
    toy.dataset.toySize = "50";
    toy.pointerdown(HAND);
    shown.length = sounds.length = 0;
    tell("babyz-toy-swat", {dx: 75, dy: 0, use: true, offered: true});
    if (kind === "blue-brush") assert.equal(toy.closest().dataset.heldToy, undefined);
    else {
      assert.equal(toy.closest().dataset.heldToy, toy.id);
      assert.deepEqual(sounds, [kind === "ducky" ? "babyz-ducky-drop" : "babyz-stuffed-man-use"]);
      assert.deepEqual(shown, kind === "ducky" ? [] : ["UsedA 0"]);
      toy.pointercancel(HAND);
    }
  }
});

test("a swat knocks the offered Drum from the hand and a later pointer release cannot drop it again", () => {
  const {toy, sounds, advance, tell} = roomToy("drum", [...A, ["Beats", 2]]);
  toy.dataset.toySize = "100";
  const [x, y] = at(toy);
  toy.pointerdown({...HAND, clientX: x + 18, clientY: y + 27});
  toy.pointermove({...HAND, clientX: 400, clientY: 320});
  assert.equal(toy.closest().dataset.heldToy, toy.id);
  sounds.length = 0;
  tell("babyz-toy-swat", {dx: 50, dy: 0, use: true, offered: true});
  assert.equal(toy.closest().dataset.heldToy, undefined);
  assert.equal(toy["aria-pressed"], "false");
  assert.deepEqual(sounds, ["babyz-drum-drop"]);
  const position = at(toy);
  toy.pointerup(HAND);
  assert.deepEqual(at(toy), position);
  advance();
  assert.ok(at(toy)[0] > position[0]);
});

test("a toy without UsedA in the room sounds from speed 30 and shows no DroppedA", () => {
  for (const [kind, groups] of [["firetruck", A], ["medicine-bottle", capOn]]) {
    for (const dx of [29, 30]) {
      const {tell, shown, sounds} = roomToy(kind, groups, "dddd,dddd,dddd,dddd");
      tell("babyz-toy-swat", {dx, dy: 0, use: true});
      assert.deepEqual([shown, sounds], [[], dx === 30 ? [`babyz-${kind}-drop`] : []], kind);
    }
  }
});

test("the crawl's nudge slides a toy that lies on the floor from its place, without a sound", () => {
  const {toy, sounds, advance, tell} = roomToy("firetruck", A);
  const [x, y] = at(toy);
  advance();
  assert.deepEqual(at(toy), [x, y]);
  // The nudge's velocity, 5 to the right, carries the toy 5 pixels in the next update.
  tell("babyz-toy-nudge", {dx: 5, dy: 0});
  advance();
  assert.deepEqual([at(toy), sounds], [[x + 5, y], []]);
});

test("a toy the crawl uses in the room shows UsedA as a held one does, and one without UsedA answers nothing", () => {
  // AlpoSprite::SetUsed answers a toy whose filmstrip names UsedA whatever its host. Another toy whose host is the
  // room plays its slow drop only at a speed of 30 or more, and pushes no DroppedA.
  const train = roomToy("train", [...A, ["UsedA", 2]]);
  train.tell("babyz-toy-used", {room: true});
  for (let update = 0; update < 4; update++) train.advance();
  assert.deepEqual([train.shown, train.sounds], [["UsedA 0", "UsedA 1", "RestingA 0"], ["babyz-train-drop"]]);
  const firetruck = roomToy("firetruck", A);
  firetruck.tell("babyz-toy-used", {room: true});
  firetruck.advance();
  assert.deepEqual([firetruck.shown, firetruck.sounds], [[], []]);
});

test("the Stuffed Man picks a size on first fill, squeaks once per squeeze and holds the last UsedA frame", () => {
  const {toy, shown, sounds, use, advance, tell} = heldToy("stuffed-man", [...A, ["UsedA", 16]], [10, 0, 0]);
  assert.equal(toy.dataset.toySize, "45");
  use();
  use();
  for (let update = 0; update < 18; update++) advance();
  assert.deepEqual(shown, Array.from({length: 16}, (_, index) => "UsedA " + index));
  assert.deepEqual(sounds, ["babyz-stuffed-man-use"]);
  use();
  assert.equal(shown.at(-1), "UsedA 0");
  tell("babyz-toy-baby-drop");
  for (let update = 0; update < 100; update++) advance();
  assert.ok(sounds.includes("babyz-stuffed-man-contact"));
  toy.pointerdown(HAND);
  toy.pointerup(HAND);
  assert.deepEqual(sounds.slice(-2), ["babyz-stuffed-man-pickup", "babyz-stuffed-man-drop"]);
});
