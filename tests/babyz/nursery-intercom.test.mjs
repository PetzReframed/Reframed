import assert from "node:assert/strict";
import test from "node:test";
import {bindNurseryToy, landingRollVelocity} from "../../web/babyz/intercom.mjs";

test("landing roll selects the newest contact whose rounded distance exceeds 25", () => {
  const contacts = [[25, 5], [24, 9], [0, 60], [0, 80], [-40, 0]];
  // Distances sqrt(650) and sqrt(657) round to 25 and 26.
  const [vx, vy] = landingRollVelocity(0, 0, contacts, 20);
  const length = Math.hypot(24, 9), speed = 20 * (0.05 + 0.7 * 24 / length);
  assert.ok(Math.abs(vx + speed * 24 / length) < 1e-10);
  assert.ok(Math.abs(vy + speed * 9 / length) < 1e-10);
  assert.deepEqual(landingRollVelocity(0, 0, [[1, 1], [2, 2], [3, 3], [4, 4], [-5, 0]], 1), [2, 0]);
});

function starBallScene(material, random = () => 0, localStorage, dataset = {}, id = "star-ball", height = 240, dropFrames) {
  const timers = new Set();
  const clock = {
    Math: {random},
    localStorage,
    addEventListener(type, fn) { this[type] = fn; },
    setTimeout(fn, ms) { assert.equal(ms, 30); timers.add(fn); return fn; },
    clearTimeout(fn) { timers.delete(fn); },
  };
  const advance = () => {
    for (const fn of [...timers]) { timers.delete(fn); fn(); }
  };
  const surface = {dataset: {floorCell: "64", roomFloors: "90,130,90,90", roomMaterials: `dddd,d${material}${material}d,dddd,dddd`}};
  const scene = {dataset: {}, querySelector: s => s === "[data-room-floors]" ? surface : null, querySelectorAll: () => []};
  const frame = {getAttribute: key => ({x: 0, y: 0, width: 36, height: 36})[key],
                 setAttribute() {}, removeAttribute() {}};
  const sounds = [];
  const toy = {
    id, dataset, ownerDocument: {addEventListener() {}}, closest: () => scene,
    ownerSVGElement: {viewBox: {baseVal: {width: 256, height}}, getScreenCTM: () => ({inverse() {}}),
                      createSVGPoint: () => ({matrixTransform() { return this; }})},
    querySelectorAll: selector => selector.includes("OnDropped") && dropFrames ? dropFrames : [frame],
    setPointerCapture() {}, dispatchEvent(event) { sounds.push(event.type); },
    setAttribute(key, value) { this[key] = value; }, getAttribute(key) { return this[key]; },
    addEventListener(type, fn) { this[type] = fn; },
  };
  bindNurseryToy(toy, clock);
  const hand = {pointerId: 1, isPrimary: true, pointerType: "touch", button: 0, timeStamp: 1, clientX: 178, clientY: 80};
  return {toy, hand, advance, timers, sounds, pagehide: () => clock.pagehide()};
}

function starBallDraws(draws) {
  return () => {
    assert.ok(draws.length, "unexpected Star Ball draw");
    return draws.shift() * 4 / 32768;
  };
}

test("Nursery reload restores the free toy rectangle and its physics without replaying a grab", () => {
  const records = new Map(), key = "babyz:Nursery:toy:star-ball";
  const storage = {getItem: k => records.get(k), setItem: (k, v) => records.set(k, v)};
  // Slots 9, 11, 19, 23, 25, 26 (bounce), 27 and 36, then friction out of 100.
  const draws = [0, 1, 3, 4, 5, 2, 6, 7, 2];
  const {toy, hand, advance, pagehide} = starBallScene("5", starBallDraws(draws), storage);
  assert.deepEqual(draws, []);
  toy.pointerdown({...hand, clientX: 216, clientY: 244});
  toy.pointerup({...hand, clientX: 208, clientY: 250});
  advance();
  // The page is left while the ball still rolls, so the roll runs to its end first and the record keeps its rest.
  pagehide();
  assert.deepEqual(JSON.parse(records.get(key)), {rect: [58, 177, 94, 213], elasticity: 92, friction: 33,
                                                  adjectives: [40, 46, 58, 19, 95, 21, 57]});
  const reopened = starBallScene("5", () => assert.fail("restored toy rerolled its physics"), storage);
  assert.equal(reopened.toy.transform, "translate(58 177)");
  assert.deepEqual(reopened.sounds, []);
  reopened.toy.pointerdown(hand);
  reopened.pagehide();
  reopened.toy.pointercancel(hand);
  assert.equal(reopened.toy.transform, "translate(58 177)");
  assert.deepEqual(JSON.parse(records.get(key)).rect, [58, 177, 94, 213]);
  for (const corrupt of ["{", '{"rect":[-1,0,35,36]}', '{"rect":[0,0,1,1]}']) {
    records.set(key, corrupt);
    assert.equal(starBallScene("5", () => 0, storage).toy.transform, undefined);
  }
});

test("a motion-only Star Ball save draws just the missing traits and keeps them after its next drop", () => {
  const key = "babyz:Nursery:toy:star-ball", old = {rect: [72, 160, 108, 196], elasticity: 92, friction: 33};
  const records = new Map([[key, JSON.stringify(old)]]);
  const storage = {getItem: k => records.get(k), setItem: (k, v) => records.set(k, v)};
  const draws = [1, 2, 3, 4, 5, 6, 7];
  const {toy, hand, pagehide} = starBallScene("5", starBallDraws(draws), storage);
  assert.deepEqual(draws, []);
  assert.equal(toy.transform, "translate(72 160)");
  const atRest = {...hand, clientX: 200, clientY: 250};
  toy.pointerdown(atRest);
  toy.pointerup(atRest);
  pagehide();
  assert.deepEqual(JSON.parse(records.get(key)), {...old, adjectives: [41, 47, 58, 19, 95, 21, 57]});
  starBallScene("5", () => assert.fail("migrated Star Ball drew again"), storage);
});

test("an imported Nursery ball keeps its native friction and a separate browser placement", () => {
  const records = new Map([["babyz:Nursery:toy:star-ball", '{"rect":[0,0,36,36],"elasticity":90,"friction":1}']]);
  const storage = {getItem: key => records.get(key), setItem: (key, value) => records.set(key, value)};
  const dataset = {placement: "80,160,116,196,99,92", friction: "99", elasticity: "92"};
  const {toy, hand, advance} = starBallScene("5", () => assert.fail("imported ball rerolled physics"), storage, dataset);
  toy.pointerdown({...hand, clientX: 216, clientY: 244});
  toy.pointerup({...hand, clientX: 208, clientY: 250});
  advance();
  advance();
  assert.equal(toy.transform, "translate(72 166)");
  const saved = JSON.parse(records.get("babyz:Nursery:toy:star-ball:" + dataset.placement));
  assert.deepEqual(saved, {rect: [72, 166, 108, 202], elasticity: 92, friction: 99});
  assert.equal(JSON.parse(records.get("babyz:Nursery:toy:star-ball")).friction, 1);
});

test("imported Nursery toy positions follow the saved session ID", () => {
  const dataset = {toyKind: "star-ball", placement: "80,160,116,196,99,92", friction: "99", elasticity: "92"};
  const legacy = "babyz:Nursery:toy:star-ball:" + dataset.placement;
  const records = new Map([[legacy, '{"rect":[10,10,46,46],"elasticity":92,"friction":99}']]);
  const storage = {getItem: key => records.get(key), setItem: (key, value) => records.set(key, value)};
  const open = id => starBallScene("5", () => assert.fail("imported physics rerolled"), storage, dataset, "star-ball-" + id);
  const {toy, hand, advance} = open(42);
  assert.equal(toy.transform, undefined);
  toy.pointerdown({...hand, clientX: 216, clientY: 244});
  toy.pointerup({...hand, clientX: 208, clientY: 250});
  advance();
  advance();
  assert.equal(open(42).toy.transform, "translate(72 166)");
  assert.equal(open(7).toy.transform, undefined);
  assert.deepEqual(JSON.parse(records.get(legacy)).rect, [10, 10, 46, 46]);
});

test("imported toy physics preserves friction and elasticity outside fresh toy ranges", () => {
  for (const [elasticity, impactY] of [[-20, 103], [150, 54]]) {
    const dataset = {friction: "150", elasticity: String(elasticity)};
    const {toy, hand, advance} = starBallScene("d", () => assert.fail("rerolled imported physics"), undefined, dataset);
    toy.pointerdown({...hand, clientX: 238});
    toy.pointerup({...hand, clientX: 238, clientY: 110});
    advance();
    advance();
    advance();
    assert.equal(toy.transform, `translate(110 ${impactY})`);
    toy.pointerdown({...hand, clientX: 204, clientY: 250});
    toy.pointerup({...hand, clientX: 208, clientY: 250});
    advance();
    assert.equal(toy.transform, "translate(84 160)");
    advance();
    assert.equal(toy.transform, "translate(82 160)");
  }
});

test("separate saved Star Ball instances share their ball sounds and retain independent positions", () => {
  const records = new Map();
  const storage = {getItem: key => records.get(key), setItem: (key, value) => records.set(key, value)};
  for (const [id, x] of [["star-ball-12", 200], ["star-ball-13", 220]]) {
    const {toy, sounds, hand} = starBallScene("5", () => 0, storage, {toyKind: "star-ball"}, id);
    toy.pointerdown({...hand, clientX: x, clientY: 250});
    toy.pointerup({...hand, clientX: x, clientY: 250});
    assert.deepEqual(sounds, ["babyz-star-ball-pickup", "babyz-star-ball-drop"]);
  }
  assert.deepEqual(JSON.parse(records.get("babyz:Nursery:toy:star-ball-12")).rect, [72, 160, 108, 196]);
  assert.deepEqual(JSON.parse(records.get("babyz:Nursery:toy:star-ball-13")).rect, [92, 160, 128, 196]);
});

function assertStarBallRebound(material, afterImpact, afterSound) {
  // Bounce 90 on the sixth draw and friction 99 on the ninth.
  const draws = [1, 2, 3, 4, 5, 0, 6, 7, 4];
  const {toy, hand, advance, timers, sounds} = starBallScene(material, starBallDraws(draws));
  assert.deepEqual(draws, []);
  toy.pointerdown({...hand, clientX: 238});
  toy.pointerup({...hand, clientX: 238, clientY: 110});
  assert.equal(toy.transform, "translate(110 20)");
  advance();
  assert.equal(toy.transform, "translate(110 57)");
  advance();
  assert.equal(toy.transform, "translate(110 100)");
  advance();
  assert.equal(toy.transform, `translate(110 ${afterImpact})`);
  assert.deepEqual(sounds, ["babyz-star-ball-pickup"]);
  advance();
  assert.equal(toy.transform, `translate(110 ${afterSound})`);
  assert.deepEqual(sounds, ["babyz-star-ball-pickup", "babyz-star-ball-contact"]);
  let beforeLanding;
  for (let i = 0; timers.size && i < 40; i++) {
    const before = Number(toy.transform.match(/ (\d+)\)/)[1]), previousSounds = sounds.length;
    advance();
    if (sounds.length > previousSounds) beforeLanding = before;
  }
  assert.equal(timers.size, 0);
  // The soft landing restarts floor travel with the minimum speed of two.
  assert.ok(beforeLanding > 95);
  assert.equal(toy.transform, `translate(110 ${beforeLanding + 2})`);
  // Catching the ball during flight cancels its pending motion.
  toy.pointerdown(hand);
  toy.pointerup({...hand, clientY: 110});
  toy.pointerdown({...hand, clientY: 130});
  advance();
  assert.equal(toy.transform, "translate(50 40)");
}

test("gentle and stationary releases above the Nursery floor retain their drop sound and fall", () => {
  for (const dx of [0, 14, 15, 29]) {
    const {toy, hand, advance, sounds} = starBallScene("5");
    toy.pointerdown({...hand, clientX: 178 - dx, clientY: 110});
    toy.pointerup({...hand, clientY: 110});
    assert.deepEqual(sounds, ["babyz-star-ball-pickup", "babyz-star-ball-drop"]);
    advance();
    assert.equal(toy.transform, `translate(${50 + dx} 28)`);
    advance();
    assert.equal(toy.transform, `translate(${50 + dx * 2} 43)`);
  }
});

test("a toy in the air names its height above the floor below it, and one at rest none", () => {
  // The floor lies at row 130 under the toy, whose frame ends 36 rows below its place. The hand lets it go at row 20,
  // and gravity adds 6.5 pixels an update to its fall, before the projection that brings it nearer. The room's draw
  // order adds the height to the toy's bottom edge (web/babyz/draw-order.mjs).
  const {toy, hand, advance, timers} = starBallScene("5");
  toy.pointerdown({...hand, clientY: 110});
  toy.pointerup({...hand, clientY: 110});
  const heights = [];
  while (timers.size) {
    advance();
    heights.push(toy.dataset.fall);
  }
  assert.deepEqual(heights.slice(0, 3), ["68", "56", "38"]);
  assert.equal(heights.at(-1), undefined);
});

test("canceling a second Nursery grab resumes the interrupted throw and its contact sound", () => {
  for (const cancel of ["pointercancel", "lostpointercapture"]) {
    const placement = {friction: "99", elasticity: "90"};
    const reference = starBallScene("5", undefined, undefined, placement);
    const interrupted = starBallScene("5", undefined, undefined, placement);
    for (const scene of [reference, interrupted]) {
      scene.toy.pointerdown({...scene.hand, clientX: 238});
      scene.toy.pointerup({...scene.hand, clientX: 238, clientY: 110});
      scene.advance();
    }
    const {toy, hand, advance, timers, sounds} = interrupted;
    toy.pointerdown(hand);
    advance();
    assert.equal(toy.transform, "translate(50 -10)");
    assert.equal(timers.size, 0);
    toy[cancel](hand);
    toy.lostpointercapture(hand);
    assert.equal(toy.transform, reference.toy.transform);
    for (let tick = 0; tick < 40; tick++) {
      advance();
      reference.advance();
      assert.equal(toy.transform, reference.toy.transform);
      assert.equal(timers.size, reference.timers.size);
    }
    assert.equal(timers.size, 0);
    assert.ok(reference.sounds.includes("babyz-star-ball-contact"));
    assert.deepEqual(sounds.slice(2), reference.sounds.slice(1));
  }
});

test("a restored ball keeps its gravity and signed floor offset after a drop and reload", () => {
  const key = "babyz:Nursery:toy:star-ball", rect = [0, 0, 36, 36];
  const records = new Map([[key, JSON.stringify({rect, gravity: 25, floorOffset: -2})]]);
  const storage = {getItem: k => records.get(k), setItem: (k, v) => records.set(k, v)};
  const open = () => starBallScene("5", undefined, storage);
  const drop = ({toy, hand}, clientY) => {
    toy.pointerdown({...hand, clientY});
    toy.pointerup({...hand, clientY});
  };
  const first = open();
  drop(first, 110);
  first.advance();
  first.advance();
  assert.equal(first.toy.transform, "translate(50 34)");
  first.pagehide();
  const saved = JSON.parse(records.get(key));
  assert.deepEqual([saved.gravity, saved.floorOffset], [25, -2]);
  assert.notDeepEqual(saved.rect, rect);
  const next = open();
  // Its bottom is at 129, below the adjusted horizon of 128.
  drop(next, 183);
  next.advance();
  assert.equal(next.toy.transform, "translate(50 93)");

  records.set(key, JSON.stringify({rect, gravity: 0, floorOffset: 0}));
  const floating = open();
  drop(floating, 110);
  floating.advance();
  assert.equal(floating.toy.transform, "translate(50 22)");
  // A zero-gravity flight cannot be drained to the floor on page exit.
  floating.toy.setAttribute = () => assert.fail("advanced a zero-gravity flight on page exit");
  floating.pagehide();
  assert.deepEqual(JSON.parse(records.get(key)).rect, [50, 22, 86, 58]);
  assert.equal(open().toy.dataset.gravity, "0");
});

test("invalid saved motion or a mismatched rectangle leaves the model's physics alone", () => {
  const rect = [0, 0, 36, 36];
  for (const record of [{rect, gravity: 101, floorOffset: -241}, {rect, gravity: -5, floorOffset: "1"},
    {rect, gravity: "36", floorOffset: 0.5}, {rect: [0, 0, 35, 35], gravity: 25, floorOffset: -2}]) {
    const {toy} = starBallScene("5", undefined, {getItem: () => JSON.stringify(record)}, {gravity: "30"});
    assert.deepEqual([toy.dataset.gravity, toy.dataset.floorOffset], ["30", undefined]);
  }
});

test("imported Nursery toy gravity scales the vertical acceleration independently of projection", () => {
  for (const [gravity, positions] of [[0, [22, 25]], [25, [25, 34]], [100, [35, 63]]]) {
    const {toy, hand, advance} = starBallScene("5", undefined, undefined, {gravity: String(gravity)});
    const event = {...hand, clientY: 110};
    toy.pointerdown(event);
    toy.pointerup(event);
    for (const y of positions) {
      advance();
      assert.equal(toy.transform, `translate(50 ${y})`);
    }
  }
});

test("imported Nursery floor offsets adjust the horizon before the four-pixel room limit", () => {
  for (const [offset, releaseY, expectedY] of [[-1, 93, 93], [0, 93, 97], [1, 93, 98], [200, 119, 123]]) {
    const {toy, hand, advance} = starBallScene("5", undefined, undefined, {floorOffset: String(offset)}, "star-ball", 160);
    const event = {...hand, clientY: releaseY + 90};
    toy.pointerdown(event);
    toy.pointerup(event);
    advance();
    assert.equal(toy.transform, `translate(50 ${expectedY})`);
  }
});

test("keyboard placement of the star ball starts gravity from its current room position", () => {
  const {toy, advance, sounds} = starBallScene("5");
  toy.transform = {baseVal: {numberOfItems: 1, getItem: () => ({matrix: {e: 50, f: 20}})}};
  const key = {key: "Enter", preventDefault() {}};
  toy.keydown(key);
  toy.keydown(key);
  advance();
  assert.equal(toy.transform, "translate(50 28)");
  assert.deepEqual(sounds, ["babyz-star-ball-pickup", "babyz-star-ball-drop"]);
});

test("an airborne Nursery throw projects away from the room midpoint as depth advances", () => {
  for (const [x, projectedX] of [[8, 6], [212, 214]]) {
    const {toy, hand, advance} = starBallScene("5");
    toy.pointerdown({...hand, clientX: x + 128, clientY: 155});
    toy.pointerup({...hand, clientX: x + 128, clientY: 135});
    for (let tick = 1; tick <= 4; tick++) advance();
    assert.equal(toy.transform, `translate(${x} 44)`);
    advance();
    assert.equal(toy.transform, `translate(${projectedX} 60)`);
  }
});

test("a floor release rolls the Rubber Star Ball with signed fractional travel and its sampled friction", () => {
  // The second random draw gives friction case 2, hence a 33 percent speed loss per tick.
  const {toy, hand, advance, timers, sounds} = starBallScene("5", () => 8 / 32768);
  toy.pointerdown({...hand, clientX: 216, clientY: 244});
  toy.pointerup({...hand, clientX: 208, clientY: 250});
  assert.equal(toy.transform, "translate(80 160)");
  assert.deepEqual(sounds, ["babyz-star-ball-pickup", "babyz-star-ball-drop"]);
  for (const position of ["72 166", "67 170", "64 172", "61 174"]) {
    advance();
    assert.equal(toy.transform, `translate(${position})`);
  }
  for (let i = 0; timers.size && i < 20; i++) advance();
  assert.equal(timers.size, 0);
  assert.deepEqual(sounds, ["babyz-star-ball-pickup", "babyz-star-ball-drop"]);
});

test("an airborne Nursery Intercom rebounds with its saved elasticity and plays its plastic contact sound", () => {
  for (const [material, impactY] of [["5", 94], ["d", 84]]) {
    const {toy, hand, advance, sounds} = starBallScene(material, () => assert.fail("rerolled imported physics"),
      undefined, {toyKind: "intercom", friction: "62", elasticity: "59"}, "intercom-3");
    toy.pointerdown({...hand, clientX: 410, clientY: 290});
    toy.pointerup({...hand, clientX: 410, clientY: 320});
    for (const y of [57, 100, impactY]) {
      advance();
      assert.equal(toy.transform, `translate(110 ${y})`);
    }
    assert.deepEqual(sounds, ["babyz-intercom-pickup"]);
    advance();
    assert.deepEqual(sounds, ["babyz-intercom-pickup", "babyz-intercom-contact"]);
  }
});

test("the Nursery Intercom contacts the floor and rolls from its displayed frame center", () => {
  const frame = (y, height, x = 0) => ({
    getAttribute: key => ({x, y, width: 36, height})[key], setAttribute() {}, removeAttribute() {},
  });
  for (const [second, expectedPosition, contact] of [
    [frame(0, 36), "110 97", false], [frame(1, 36), "110 95", true],
    [frame(0, 37), "112 93", true], [frame(0, 37, -32), "108 93", true],
  ]) {
    const {toy, hand, advance, sounds} = starBallScene("5", () => 0, undefined, {}, "intercom", 240,
      [frame(0, 36), second]);
    const event = {...hand, clientX: 410, clientY: 393};
    toy.pointerdown(event);
    toy.pointerup(event);
    advance();
    assert.equal(toy.transform, `translate(${expectedPosition})`);
    assert.equal(sounds.includes("babyz-intercom-contact"), contact);
  }
});

test("an airborne Nursery Intercom samples the floor beneath its clipped frame at the world boundary", () => {
  const frames = [[36, 36], [350, 37]].map(([width, height]) => ({
    getAttribute: key => ({x: 0, y: 0, width, height})[key], setAttribute() {}, removeAttribute() {},
  }));
  const {toy, hand, advance, sounds} = starBallScene("5", () => 0, undefined, {}, "intercom", 240, frames);
  const event = {...hand, clientX: 520, clientY: 353};
  toy.pointerdown(event);
  toy.pointerup(event);
  assert.equal(toy.transform, "translate(220 53)");
  advance();
  // ClipToPlaypen bounds airborne sprites at width + 200 (456), so the 350-wide frame spans x=106..456 into column one.
  assert.equal(toy.transform, "translate(106 61)");
  assert.deepEqual(sounds, ["babyz-intercom-pickup", "babyz-intercom-drop"]);
});

test("a stationary Nursery Intercom shifts inward when its dropped artwork reaches past the room edge", () => {
  const records = new Map();
  const storage = {getItem: key => records.get(key), setItem: (key, value) => records.set(key, value)};
  const frames = [0, 1, 0].map(offset => ({
    getAttribute: key => ({x: offset, y: 0, width: 36 + offset, height: 36})[key],
    setAttribute() {}, removeAttribute() {},
  }));
  const {toy, hand, advance, timers} = starBallScene("5", () => 0, storage, {}, "intercom", 240, frames);
  const event = {...hand, clientX: 520, clientY: 460};
  toy.pointerdown(event);
  toy.pointerup(event);
  assert.equal(toy.transform, "translate(220 160)");
  for (let i = 0; i < frames.length; i++) {
    advance();
    assert.equal(toy.transform, "translate(218 160)");
  }
  assert.equal(timers.size, 0);
  assert.deepEqual(JSON.parse(records.get("babyz:Nursery:toy:intercom")).rect, [218, 160, 254, 196]);
});

test("a sliding Nursery Intercom uses its own saved floor friction during its drop animation", () => {
  const records = new Map();
  const storage = {getItem: k => records.get(k), setItem: (k, v) => records.set(k, v)};
  const {toy, hand, advance, sounds, timers} = starBallScene("5", () => assert.fail("rerolled saved friction"),
    storage, {toyKind: "intercom", friction: "62", elasticity: "59"}, "intercom");
  toy.pointerdown({...hand, clientX: 370, clientY: 460});
  toy.pointerup({...hand, clientX: 380, clientY: 460});
  assert.equal(toy.transform, "translate(80 160)");
  advance();
  assert.equal(toy.transform, "translate(90 160)");
  advance();
  assert.equal(toy.transform, "translate(93 160)");
  for (let tick = 0; timers.size && tick < 12; tick++) advance();
  assert.equal(timers.size, 0);
  assert.deepEqual(sounds, ["babyz-intercom-pickup", "babyz-intercom-drop"]);
  assert.equal(JSON.parse(records.get("babyz:Nursery:toy:intercom")).friction, 62);
  assert.equal(JSON.parse(records.get("babyz:Nursery:toy:intercom")).elasticity, 59);
});

test("an upward floor throw projects the Rubber Star Ball out of its release depth", () => {
  const {toy, hand, advance, sounds} = starBallScene("5");
  toy.pointerdown({...hand, clientX: 198, clientY: 280});
  toy.pointerup({...hand, clientX: 208, clientY: 250});
  assert.equal(toy.transform, "translate(80 160)");
  advance();
  assert.equal(toy.transform, "translate(85 136)");
  advance();
  assert.equal(toy.transform, "translate(91 118)");
  assert.deepEqual(sounds, ["babyz-star-ball-pickup"]);
  toy.pointerdown({...hand, clientX: 210, clientY: 200});
  advance();
  assert.equal(toy.transform, "translate(82 110)");
});

test("a high Nursery toss flies above the upper edge within the world boundary and falls back into reach", () => {
  const {toy, hand, advance, timers, sounds} = starBallScene("5");
  toy.pointerdown({...hand, clientX: 238, clientY: 160});
  toy.pointerup({...hand, clientX: 238, clientY: 110});
  const ys = [];
  for (let tick = 0; tick < 8; tick++) {
    advance();
    ys.push(Number(/^translate\(110 (-?\d+)\)$/.exec(toy.transform)[1]));
    assert.ok(timers.size > 0);
  }
  assert.equal(ys[0], -20);
  assert.ok(Math.min(...ys) < -80 && Math.min(...ys) >= -300, ys.join(", "));
  let y = -1;
  for (let tick = 0; tick < 8 && y <= 0; tick++) {
    advance();
    y = Number(/^translate\(110 (-?\d+)\)$/.exec(toy.transform)[1]);
  }
  assert.ok(y > 0 && y < 95);
  assert.deepEqual(sounds, ["babyz-star-ball-pickup"]);
  toy.pointerdown({...hand, clientX: 238, clientY: y + 90});
  advance();
  assert.equal(toy.transform, `translate(110 ${y})`);

  // Area::GetWorldBoundary caps drawn ascent at -300 indoors and -1300 in the Back Yard.
  for (const [room, cap] of [["Nursery", -300], ["Back Yard", -1300]]) {
    const fast = starBallScene("5", () => 0, undefined, {room});
    fast.toy.pointerdown({...fast.hand, clientX: 238, clientY: 310});
    fast.toy.pointerup({...fast.hand, clientX: 238, clientY: 110});
    let highest = 0;
    for (let tick = 0; tick < 12; tick++) {
      fast.advance();
      highest = Math.min(highest, Number(/^translate\(110 (-?\d+)\)$/.exec(fast.toy.transform)[1]));
    }
    assert.equal(highest, cap, room);
  }
});

test("a diagonal Nursery floor roll travels past the visible edge and recovers or clamps at rest", () => {
  for (const [x, y, first, second, resting] of [
    [2, 160, "-6 166", "-11 170", "0 177"],
    [80, 202, "72 208", "67 212", "58 204"],
  ]) {
    const {toy, hand, advance, timers, sounds} = starBallScene("5", () => 8 / 32768);
    toy.pointerdown({...hand, clientX: 128 + x + 8, clientY: 90 + y - 6});
    toy.pointerup({...hand, clientX: 128 + x, clientY: 90 + y});
    advance();
    assert.equal(toy.transform, `translate(${first})`);
    advance();
    assert.equal(toy.transform, `translate(${second})`);
    for (let i = 0; timers.size && i < 20; i++) advance();
    assert.equal(timers.size, 0);
    assert.equal(toy.transform, `translate(${resting})`);
    assert.deepEqual(sounds, ["babyz-star-ball-pickup", "babyz-star-ball-drop"]);
  }
  // A roll that stops completely outside the visible room snaps to the border and rolls back inside.
  const offscreen = starBallScene("5", () => 0, undefined, {friction: "50", elasticity: "50"});
  offscreen.toy.pointerdown({...offscreen.hand, clientX: 178, clientY: 250});
  offscreen.toy.pointerup({...offscreen.hand, clientX: 130, clientY: 250});
  for (let i = 0; offscreen.timers.size && i < 30; i++) offscreen.advance();
  assert.equal(offscreen.timers.size, 0);
  const [finalX, finalY] = offscreen.toy.transform.match(/-?\d+/g).map(Number);
  assert.ok(finalX > 0 && finalX <= 220 && finalY >= 0 && finalY <= 204, offscreen.toy.transform);
});

test("a floor impact below the Nursery lower edge projects within the world boundary and rebounds into view", () => {
  // Bind with the smaller room so the projected impact extends below its visible floor.
  const {toy: ball, hand: input, advance: tick, sounds: heard} = starBallScene("5", () => 0, undefined, {}, "star-ball", 134);
  ball.pointerdown({...input, clientX: 238});
  ball.pointerup({...input, clientX: 238, clientY: 110});
  tick();
  tick();
  assert.equal(ball.transform, "translate(110 100)");
  tick();
  assert.equal(ball.transform, "translate(110 89)");
  tick();
  assert.deepEqual(heard, ["babyz-star-ball-pickup", "babyz-star-ball-contact"]);
});

test("an airborne Nursery ball travels past either side edge and returns after crossing the logical margin", () => {
  for (const [x, dx, checkOffscreen] of [[10, -60, pos => pos < 0 && pos >= -200],
                                         [210, 60, pos => pos > 220 && pos <= 420]]) {
    const {toy, hand, advance} = starBallScene("5");
    toy.pointerdown({...hand, clientX: x + 128 - dx, clientY: 120});
    toy.pointerup({...hand, clientX: x + 128, clientY: 110});
    for (let tick = 0; tick < 3; tick++) {
      advance();
      const currentX = Number(/^translate\((-?\d+) /.exec(toy.transform)[1]);
      assert.ok(checkOffscreen(currentX), toy.transform);
    }
    advance();
    assert.ok(toy.transform.startsWith(`translate(${x} `), toy.transform);
  }
});

test("a gentle backward floor roll turns on either side of the heading and respects the horizon boundary", () => {
  for (const direction of [-1, 1]) {
    for (const [y, nextY] of [[129, 130], [130, 129], [131, 131]]) {
      const {toy, hand, advance} = starBallScene("5");
      toy.pointerdown({...hand, clientX: 208 - 3 * direction, clientY: 91 + y});
      toy.pointerup({...hand, clientX: 208, clientY: 90 + y});
      advance();
      assert.equal(toy.transform, `translate(${80 + direction} ${nextY})`);
    }
  }
});

for (const [material, afterImpact, afterSound] of [["5", 89, 83], ["d", 74, 54]]) {
  test(`a thrown Rubber Star Ball rebounds on Nursery material ${material} after first contact across its width`,
       () => assertStarBallRebound(material, afterImpact, afterSound));
}

test("the powered Intercom follows its hand anchor, plays the drop group, and returns to rest", () => {
  const frame = () => ({
    attrs: {x: "270", y: "252", width: "66", height: "104"},
    getAttribute(key) { return this.attrs[key]; },
    setAttribute(key, value) { this.attrs[key] = value; },
    removeAttribute(key) { delete this.attrs[key]; },
  });
  const rest = frame(), grabbed = frame(), dropped = [frame(), frame()], control = {};
  const groups = {OnResting: [rest], OnGrabbed: [grabbed], OnDropped: dropped};
  const scene = {dataset: {}, querySelector: () => null, querySelectorAll: () => [control]};
  const svg = {
    viewBox: {baseVal: {width: 800, height: 600}}, getScreenCTM: () => ({inverse: () => 2}),
    createSVGPoint: () => ({matrixTransform(scale) { return {x: this.x / scale, y: this.y / scale}; }}),
  };
  const sounds = [];
  const page = {addEventListener(type, listener) { this[type] = listener; }};
  const toy = Object.assign(frame(), {
    id: "intercom", dataset: {}, ownerSVGElement: svg, ownerDocument: page,
    closest: () => scene, setPointerCapture(id) { this.pointer = id; },
    querySelectorAll: selector => groups[selector.split('"')[1]],
    addEventListener(type, listener) { this[type] = listener; },
    dispatchEvent(event) { assert.equal(event.bubbles, true); sounds.push(event.type); },
  });
  let next;
  const clock = {setTimeout(fn, ms) { assert.equal(ms, 30); next = fn; return fn; },
                 clearTimeout() { next = undefined; }};
  bindNurseryToy(toy, clock);
  toy.setAttribute("transform", "translate(162 -33)");
  const hand = {pointerId: 2, pointerType: "touch", isPrimary: true, button: 0, clientX: 800, clientY: 600, timeStamp: 0};
  toy.pointerdown(hand);
  toy.pointerdown(hand);
  assert.deepEqual(sounds, ["babyz-intercom-pickup"]);
  assert.equal(toy.pointer, 2);
  assert.equal(toy.attrs.transform, "translate(100 0)");
  assert.equal(toy.attrs["aria-pressed"], "true");
  assert.equal(control.disabled, true);
  toy.pointermove({...hand, pointerId: 1, clientX: 900});
  assert.equal(toy.attrs.transform, "translate(100 0)");
  toy.pointermove({...hand, clientY: 700});
  assert.equal(toy.attrs.transform, "translate(100 50)");
  toy.pointerup({...hand, clientY: 700});
  assert.equal(control.disabled, false);
  assert.equal(grabbed.attrs.display, "none");
  assert.equal(dropped[0].attrs.display, undefined);
  next();
  assert.equal(dropped[0].attrs.display, "none");
  next();
  assert.equal(dropped[1].attrs.display, "none");
  assert.equal(rest.attrs.display, undefined);
  toy.pointerdown(hand);
  toy.pointercancel(hand);
  assert.equal(toy.attrs.transform, "translate(100 50)");
  assert.equal(toy.attrs["aria-pressed"], "false");
  scene.querySelector = () => ({dataset: {held: "true"}});
  toy.pointerdown(hand);
  assert.equal(toy.attrs["aria-pressed"], "false");
  assert.deepEqual(sounds, ["babyz-intercom-pickup", "babyz-intercom-pickup"]);
  scene.querySelector = () => null;
  for (const [dx, dy, pause, audible] of [[0, 29, false, true], [18, 24, false, false], [100, 50, true, true]]) {
    sounds.length = 0;
    toy.pointerdown(hand);
    const end = {...hand, clientX: hand.clientX + dx * 2, clientY: hand.clientY + dy * 2};
    toy.pointermove(end);
    toy.pointerup({...end, timeStamp: pause ? 30 : 1});
    assert.deepEqual(sounds, audible ? ["babyz-intercom-pickup", "babyz-intercom-drop"] : ["babyz-intercom-pickup"]);
  }
  const mouse = {...hand, pointerType: "mouse", pointerId: 1};
  // An approach before the grab counts toward speed until the next room tick.
  page.pointermove({...mouse, timeStamp: 92, clientX: 700});
  sounds.length = 0;
  toy.pointerdown({...mouse, timeStamp: 125});
  toy.pointerup({...mouse, timeStamp: 138});
  assert.deepEqual(sounds, ["babyz-intercom-pickup"]);
  // A flick straddling a 30 ms boundary keeps its 30 ms rolling baseline, while pausing >= 30 ms drops gently.
  sounds.length = 0;
  toy.pointerdown({...mouse, timeStamp: 190});
  toy.pointermove({...mouse, timeStamp: 209, clientX: 920});
  toy.pointerup({...mouse, timeStamp: 211, clientX: 922});
  assert.deepEqual(sounds, ["babyz-intercom-pickup"]);
  sounds.length = 0;
  toy.pointerdown({...mouse, timeStamp: 250});
  toy.pointermove({...mouse, timeStamp: 269, clientX: 920});
  toy.pointerup({...mouse, timeStamp: 299, clientX: 922});
  assert.deepEqual(sounds, ["babyz-intercom-pickup", "babyz-intercom-drop"]);
  const star = Object.assign(frame(), {
    ...toy, attrs: {}, id: "star-ball", querySelectorAll: selector =>
      ({RestingA: [rest], GrabbedA: [grabbed], DroppedA: [dropped[0]]})[selector.split('"')[1]] ?? [],
  });
  bindNurseryToy(star, clock);
  sounds.length = 0;
  star.pointerdown(hand);
  assert.equal(star.attrs.transform, "translate(272 210)");
  assert.equal(scene.dataset.heldToy, "star-ball");
  toy.pointerdown(hand);
  assert.equal(toy.attrs["aria-pressed"], "false");
  star.pointerup(hand);
  assert.deepEqual(sounds, ["babyz-star-ball-pickup", "babyz-star-ball-drop"]);
  // With no motion the ball keeps its dropped frame: Sprite_Ball::RunUpdate drops the resting frame still to come at
  // speed 0 (babyz/toys.md#the-roll-of-the-balls).
  assert.equal(dropped[0].attrs.display, undefined);
  assert.equal(rest.attrs.display, "none");
});
