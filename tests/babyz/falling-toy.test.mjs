// What a falling toy meets (web/babyz/intercom.mjs startMotion, babyz/nursery.md#what-a-falling-toy-meets): a toy
// let go near a short ledge lies on it and slides along it, a falling toy bounces off a ledge's top and stays on the
// ledge when it bounces slowly, and a toy over the case, the still sprites the room draws before it, falls in front of
// the case past the floor line, knocking no block, as AlpoSprite::DoDefaultPhysics moves it (VA 0x644b0c).
import assert from "node:assert/strict";
import test from "node:test";
import {overCase, startMotion} from "../../web/babyz/intercom.mjs";

// A short ledge, (left, top, right, bottom), 20 thick.
const LEDGE = [100, 100, 200, 120];

// A room 400 by 300 whose floor lies at 200 across its four 100-pixel columns, over a material that does not soften a
// bounce. The room draws the toy, 20 pixels square at its place, third: `views` are its other sprites, `chair` the
// high chair's rectangle and `baby` the baby's view, rectangle and held toy, which the baby's playback gives the draw
// order. `blocks` stands a block structure in the room. Each update runs when `run` asks for it.
function motion({ledges = [], landsOnLedges, draws = [], chair, second, views = [], baby, heldToy, blocks = false,
                 blockDrawings} = {}) {
  const events = [], places = [], contacts = [], ranges = [];
  const scene = {
    dataset: {...(chair && {chairRect: chair.join(",")}), ...(heldToy && {heldToy}),
              ...(second && {secondChairRect: second.rect.join(",")})},
    querySelector(selector) {
      if (selector === "#second-chair") return {getAttribute: () => second.visible ? null : "none"};
      if (selector === "[data-block-structure]") return blocks ? {} : null;
      return selector === ":scope > svg.entry-centers" ? baby?.view ?? null : null;
    },
    querySelectorAll: selector => selector === ":scope > svg" ? views : [],
    dispatchEvent(event) {
      events.push(event);
      if (event.type === "babyz-draw-order") Object.assign(event.detail, baby, {blocks: blockDrawings});
    },
  };
  const toy = {dataset: {}, ownerSVGElement: {style: {zIndex: "3"}}};
  let at = null, waiting = null, rests = 0;
  const body = {
    toy, scene, horizons: [200, 200, 200, 200], materials: ["dddd", "dddd", "dddd"], cell: 100, ledges, landsOnLedges,
    width: 400, height: 300, elasticity: 50, friction: () => 40,
    bounds: () => ({left: 0, top: 0, right: 20, bottom: 20}),
    position: () => at, drawRect: () => [at[0], at[1], at[0] + 20, at[1] + 20],
    place(point) {
      at = point;
      places.push(point);
    },
    // The contact records how many places the toy had taken when it played.
    contact: () => contacts.push(places.length),
    rest: () => { rests += 1; },
    next: update => { waiting = update; },
    // (rand() >> 2) % range, here the next of `draws`, or 0.
    draw: range => {
      ranges.push(range);
      return draws.shift() ?? 0;
    },
  };
  return {
    toy, places, contacts, ranges,
    rests: () => rests,
    bumps: () => events.filter(({type}) => type === "babyz-block-bump").map(({detail}) => detail.rolling),
    start(origin, dx, dy) {
      at = origin;
      startMotion(body, origin, dx, dy);
    },
    // Runs `count` updates, or every one to come.
    run(count = Infinity) {
      for (let update = 0; update < count && waiting; update++) {
        const next = waiting;
        waiting = null;
        next();
      }
    },
  };
}

// Another sprite of the room, which the room draws at `level`, with the data `dataset`, showing the frame `frame`,
// 60 by 160 at (120, 60) unless `rect` says otherwise.
function sprite(level, dataset = {}, {rect = [120, 60, 180, 220], frame = "RestingA", hidden = false} = {}) {
  const [left, top, right, bottom] = rect;
  const sizes = {x: "0", y: "0", width: String(right - left), height: String(bottom - top)};
  const shown = {dataset: {toyFrame: frame}, getAttribute: name => sizes[name] ?? null};
  const other = {
    id: `sprite-${level}`, dataset, getAttribute: name => name === "transform" ? `translate(${left} ${top})` : null,
    querySelector: () => shown, querySelectorAll: () => [shown],
  };
  return {style: {zIndex: String(level)}, firstElementChild: other, matches: () => true,
          getAttribute: name => name === "display" && hidden ? "none" : null};
}

// Whether the toy, let go still at (140, 100) in the air, falls in front of the case: such a toy knocks no block in its
// first update (state 3, Sprite_Block_X1::RunUpdate, VA 0x6168d0), and one that falls on does.
function fallsInFront(options) {
  const toy = motion({blocks: true, ...options});
  toy.start([140, 100], 0, 0);
  toy.run(1);
  return toy.bumps().length === 0;
}

test("a toy falls in front of a case that it overlaps and that reaches 10 below it", () => {
  const under = [100, 50, 200, 260];
  assert.equal(overCase(null, [140, 100, 160, 120], 300), false);
  assert.equal(overCase(under, [140, 100, 160, 120], 300), true);
  // Sides that only touch do not overlap.
  assert.equal(overCase(under, [200, 100, 220, 120], 300), false);
  assert.equal(overCase(under, [80, 100, 100, 120], 300), false);
  // The case's bottom lies 10 or more below the toy's (AlpoSprite::IsLevitatingOverCase, VA 0x644a8e).
  assert.equal(overCase(under, [140, 230, 160, 250], 300), true);
  assert.equal(overCase(under, [140, 231, 160, 251], 300), false);
  // The toy's bottom lies the toy's height or more above the room's bottom (VA 0x644aa3).
  assert.equal(overCase(under, [140, 100, 160, 120], 140), true);
  assert.equal(overCase(under, [140, 100, 160, 120], 139), false);
});

test("a toy let go slower than 15 near a short ledge lies on it, while a faster throw flies past", () => {
  const toy = motion({ledges: [LEDGE]});
  // Its bottom, at 115, lies between 27 above the ledge's top and 15 below the ledge's bottom.
  toy.start([140, 95], 6, 0);
  assert.equal(toy.toy.dataset.moving, "");
  toy.run();
  // The ledge holds its bottom at 120. It slides 6, then 1.8, and stops, keeping 0.3 of its speed in each update.
  assert.deepEqual(toy.places, [[146, 100], [147, 100], [147, 100]]);
  assert.deepEqual([toy.rests(), toy.contacts, toy.toy.dataset.moving], [1, [], undefined]);
  // A throw at 15 or faster near the same ledge flies freely instead of snapping onto the ledge.
  const thrown = motion({ledges: [LEDGE]});
  thrown.start([140, 95], 12, -20);
  thrown.run(1);
  assert.ok(thrown.places[0][1] < 95, `the thrown toy rose to ${thrown.places[0]}`);
  // A pillow lies on no ledge and falls.
  const pillow = motion({ledges: [LEDGE], landsOnLedges: false});
  pillow.start([140, 95], 6, 0);
  pillow.run(1);
  assert.deepEqual(pillow.places, [[146, 103]]);
});

test("a toy that slides completely off the end of a short ledge drops to the floor", () => {
  const toy = motion({ledges: [LEDGE]});
  // Placed near the right end of LEDGE (100..200) with speed 14 (< 15), its first slide step puts left=200 >= right.
  toy.start([186, 95], 14, 0);
  toy.run();
  assert.ok(toy.places.at(-1)[1] + 20 > 200, `the toy landed on the floor at ${toy.places.at(-1)}`);
  assert.equal(toy.rests(), 1);
});

test("a toy that falls onto a short ledge bounces off its top and stays on it when it bounces slower than 12", () => {
  // Thrown up from more than 27 above the ledge's top, it meets the ledge in its fourth update at 16 and bounces at
  // 0.7 of that, 11.2. The draw lifts it 3 above the ledge's bottom, of the 5 that a ledge 20 thick allows.
  const slow = motion({ledges: [LEDGE], draws: [3]});
  slow.start([140, 50], 0, -10);
  slow.run();
  assert.deepEqual(slow.places,
                   [[140, 49], [140, 55], [140, 67], [140, 97], [140, 100], [140, 100], [140, 100], [140, 100]]);
  assert.deepEqual(slow.ranges, [5]);
  // Its contact plays as the next update starts, and it slides to a stop with its bottom on the ledge's bottom.
  assert.deepEqual([slow.contacts, slow.rests(), slow.toy.dataset.moving], [[4], 1, undefined]);
  // Let go from rest, it meets the ledge at 18.9 in its third update and bounces at 13.2, drawn with its bottom on
  // the ledge's bottom. It rises, and with its drawn bottom below the ledge's top it falls past the ledge to the floor.
  const fast = motion({ledges: [LEDGE]});
  fast.start([140, 50], 0, 0);
  fast.run();
  assert.deepEqual(fast.places.slice(0, 4), [[140, 58], [140, 73], [140, 100], [140, 90]]);
  assert.ok(fast.places.at(-1)[1] + 20 > 200, `the toy lies at ${fast.places.at(-1)}`);
  assert.equal(fast.rests(), 1);
});

test("the second chair affects falling toys only while it is visible", () => {
  for (const visible of [true, false]) {
    const room = motion({chair: [300, 50, 380, 270], second: {rect: [100, 50, 200, 260], visible}});
    room.start([140, 100], 0, 0);
    room.run();
    assert.deepEqual(room.places.at(-1), [138, visible ? 240 : 211]);
  }
});

test("a toy let go over the high chair falls in front of it past the floor line to the chair's bottom", () => {
  const chair = motion({chair: [100, 50, 200, 260]});
  chair.start([140, 100], 0, 0);
  chair.run();
  // The floor line at 200 does not hold it. It meets the line at 30.6 in front of the chair, without a bounce, and
  // again at 36.2 with its drawn bottom at 262, no longer 10 above the chair's, which bounces it.
  assert.deepEqual(chair.places.slice(4, 7), [[140, 203], [140, 242], [140, 230]]);
  assert.deepEqual(chair.places.at(-1), [138, 240]);
  // The two updates in a row that meet the floor line play the contact once, as the second starts, and the landing
  // plays it again.
  assert.deepEqual(chair.contacts, [6, 10]);
  // Without the chair the floor line holds it.
  const floor = motion();
  floor.start([140, 100], 0, 0);
  floor.run();
  assert.deepEqual(floor.places.at(-1), [138, 211]);
  assert.deepEqual(floor.contacts, [6, 10]);
});

test("a ball can fall in front of a travelling chest behind it, except while the hand moves the chest", () => {
  const chest = {id: "babyz-chest", style: {zIndex: "2"}, dataset: {drawRect: "120,60,180,220"},
                 getAttribute: () => null};
  assert.equal(fallsInFront({views: [chest]}), true);
  assert.equal(fallsInFront({views: [chest], heldToy: chest.id}), false);
  chest.style.zIndex = "4";
  assert.equal(fallsInFront({views: [chest]}), false);
});

test("the case is made of the still sprites that the room draws before the toy", () => {
  assert.equal(fallsInFront(), false);
  assert.equal(fallsInFront({views: [sprite(2)]}), true);
  assert.equal(fallsInFront({chair: [100, 50, 200, 260]}), true);
  // A seed that has not rooted is one too.
  assert.equal(fallsInFront({views: [sprite(2, {toyKind: "tulip-seed"})]}), true);
  // A sprite drawn after the toy or hidden, one that moves, one that the hand holds, one on the high chair's tray, a
  // pillow, a plant that has rooted and the Red Toy Car, whose speed is never below 1, are not.
  for (const [why, view] of [
    ["drawn after", sprite(4)],
    ["hidden", sprite(2, {}, {hidden: true})],
    ["moving", sprite(2, {moving: ""})],
    ["held", sprite(2, {held: "true"})],
    ["on the tray", sprite(2, {chairSlot: "0"})],
    ["a pillow", sprite(2, {toyKind: "white-pillow"})],
    ["a rooted plant", sprite(2, {toyKind: "tulip-seed"}, {frame: "UsedAB"})],
    ["the car", sprite(2, {toyKind: "toy-car"})],
  ]) assert.equal(fallsInFront({views: [view]}), false, why);
  const carried = sprite(2);
  assert.equal(fallsInFront({views: [carried], heldToy: carried.firstElementChild.id}), false);
  // The baby is one while the room draws it before the toy, and the toy it holds, drawn with it, is not.
  const baby = {view: {style: {zIndex: "2"}}, rect: [120, 60, 180, 220]};
  assert.equal(fallsInFront({baby}), true);
  assert.equal(fallsInFront({baby: {...baby, view: {style: {zIndex: "4"}}}}), false);
  const held = sprite(2);
  const holding = {view: {style: {zIndex: "1"}}, rect: [0, 0, 1, 1], holds: held.firstElementChild};
  assert.equal(fallsInFront({views: [held], baby: holding}), false);
});

test("a toy falls in front of a second baby behind it but ignores both babies' held toys", () => {
  const views = [sprite(1), sprite(2)], first = {style: {zIndex: "1"}}, second = {style: {zIndex: "2"}};
  const babies = new Map([[first, {rect: [0, 0, 1, 1], holds: views[0].firstElementChild}],
                          [second, {rect: [120, 60, 180, 220], holds: views[1].firstElementChild}]]);
  assert.equal(fallsInFront({views, baby: {babies}}), true);
  second.style.zIndex = "4";
  assert.equal(fallsInFront({views, baby: {babies}}), false);
});

test("a toy let go over the gap in a block structure falls in front of the whole tower", () => {
  // The toy spans (140,100)-(160,120). No single block lies under it.
  const base = sprite(1, {toyKind: "block", blockStructure: "host"}, {rect: [100, 145, 132, 178]});
  const top = sprite(2, {toyKind: "block", blockStructure: "member"}, {rect: [100, 95, 132, 128]});
  const side = sprite(2, {toyKind: "block", blockStructure: "member"}, {rect: [150, 145, 182, 178]});
  const blockDrawings = new Map([[base.firstElementChild, {rect: [100, 75, 182, 198]}]]);
  assert.equal(fallsInFront({views: [base, top, side], blockDrawings}), true);
  // Only the host counts for the room, even if a member that overlaps still has an earlier drawing level.
  base.style.zIndex = "4";
  const member = sprite(2, {toyKind: "block", blockStructure: "member"});
  assert.equal(fallsInFront({views: [base, member], blockDrawings}), false);
});

test("a toy thrown up from the floor knocks blocks as it flies", () => {
  // A toss from the floor flies in state 0 (AlpoSprite::DoDefaultPhysics, VA 0x645d34), which
  // Sprite_Block_X1::RunUpdate answers.
  const toy = motion({blocks: true});
  toy.start([140, 185], 10, -20);
  toy.run(1);
  assert.deepEqual(toy.bumps(), [false]);
});

test("a toy that stops rolling in front of the case is let go again and falls in front of it", () => {
  // It rolls right, its bottom 5 below the floor line, and stops over a toy drawn before it.
  const toy = motion({views: [sprite(2, {}, {rect: [140, 150, 200, 260]})]});
  toy.start([120, 185], 3, 0);
  toy.run(4);
  // In the update it stops it falls in front of that toy from where it stopped (VA 0x648983-0x6489aa).
  assert.deepEqual(toy.places, [[123, 185], [124, 185], [125, 185], [126, 185], [127, 194]]);
  assert.equal(toy.rests(), 0);
  toy.run();
  assert.ok(toy.places.at(-1)[1] > 194, `the toy lies at ${toy.places.at(-1)}`);
  assert.equal(toy.rests(), 1);
});
