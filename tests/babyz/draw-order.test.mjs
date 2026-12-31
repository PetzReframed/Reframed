// The order in which a room draws its toys and the baby (web/babyz/draw-order.mjs,
// babyz/rooms.md#the-draw-order-on-the-pages), on a model of the scene and with the updates run by hand.
import assert from "node:assert/strict";
import test from "node:test";
import {photoLayers} from "../../web/babyz/camera-plan.mjs";
import {bindDrawOrder, sortSprites} from "../../web/babyz/draw-order.mjs";

const sprite = (name, rect, {key = rect[3], now = false} = {}) => ({name, rect, key, now});
const names = sprites => sprites.map(({name}) => name);

test("the sort puts the sprite with the higher bottom edge first and keeps the list's order of equal ones", () => {
  const sprites = [sprite("low", [0, 0, 10, 90]), sprite("first", [20, 0, 30, 50]), sprite("second", [40, 0, 50, 50]),
                   sprite("high", [60, 0, 70, 10])];
  assert.deepEqual(names(sortSprites(sprites)), ["high", "first", "second", "low"]);
});

test("two sprites that overlap keep their order until one of them is grabbed or the room is entered", () => {
  const over = () => [sprite("low", [0, 0, 10, 90]), sprite("high", [5, 0, 15, 50])];
  assert.deepEqual(names(sortSprites(over())), ["low", "high"]);
  assert.deepEqual(names(sortSprites(over(), true)), ["high", "low"]);
  const grabbed = over();
  grabbed[0].now = true;
  assert.deepEqual(names(sortSprites(grabbed)), ["high", "low"]);
  // Rectangles that share only an edge do not overlap.
  const beside = [sprite("low", [0, 0, 10, 90]), sprite("high", [10, 0, 20, 50])];
  assert.deepEqual(names(sortSprites(beside)), ["high", "low"]);
});

// A drawing of the scene: its class, and the toy it holds, whose frame is 20 pixels wide and 10 high.
function drawing(name, {kind = "movable-toy", id = name, at = [0, 0], toyKind, frame = "RestingA"} = {}) {
  const view = {style: {}, name, shown: true, matches: selector => selector.split(", ").includes("." + kind),
                getAttribute: () => view.shown ? null : "none", firstElementChild: null};
  if (kind !== "movable-toy") return view;
  const size = {x: "0", y: "0", width: "20", height: "10"};
  view.firstElementChild = {id, dataset: {toyKind}, ownerSVGElement: view, at, frame,
    getAttribute: attribute => attribute === "transform" ? `translate(${view.firstElementChild.at.join(" ")})` : null,
    querySelector: () => ({dataset: {toyFrame: view.firstElementChild.frame}, getAttribute: key => size[key]})};
  return view;
}

// A room with its drawings and the baby's answer. `update` runs one update and gives the drawings with a level, the
// first drawn first.
function room(views, baby = {}) {
  const changes = [];
  const scene = {dataset: {}, hidden: false, views, baby, closest: () => scene.hidden ? scene : null,
    querySelectorAll: () => scene.views,
    dispatchEvent(event) {
      if (event.type === "babyz-draw-order") Object.assign(event.detail, scene.baby);
      else changes.push(event.type);
    }};
  return {scene, changes};
}
function page(...scenes) {
  let run = null;
  bindDrawOrder({querySelectorAll: () => scenes}, {setInterval(update, time) {
    assert.equal(time, 30);
    run = update;
  }});
  return () => run();
}
const order = scene => scene.views.filter(view => view.style.zIndex)
  .sort((a, b) => a.style.zIndex - b.style.zIndex).map(view => view.name);

test("the baby is drawn over the toys behind it and under the toys before it", () => {
  const near = drawing("near", {at: [0, 200]}), far = drawing("far", {at: [0, 20]});
  const {scene, changes} = room([near, far, drawing("baby", {kind: "entry-centers"})],
                                {rect: [0, 0, 50, 100], offset: 50});
  const update = page(scene);
  assert.deepEqual(order(scene), ["far", "baby", "near"]);
  assert.equal(changes.length, 1);
  // An update that changes nothing writes nothing and tells nobody.
  update();
  assert.equal(changes.length, 1);
  // The offset of 50 keeps a toy that ends less than 50 rows below the baby under it.
  near.firstElementChild.at = [100, 135];
  update();
  assert.deepEqual(order(scene), ["far", "near", "baby"]);
});

test("a toy in the hand is drawn over the baby, and stays there after its release until the two are apart", () => {
  const toy = drawing("toy", {at: [10, 20]});
  const {scene} = room([toy, drawing("baby", {kind: "entry-centers"})], {rect: [0, 0, 50, 100], offset: 50});
  const update = page(scene);
  assert.deepEqual(order(scene), ["toy", "baby"]);
  scene.dataset.heldToy = "toy";
  update();
  assert.deepEqual(order(scene), ["baby", "toy"]);
  delete scene.dataset.heldToy;
  update();
  assert.deepEqual(order(scene), ["baby", "toy"]);
  toy.firstElementChild.at = [80, 20];
  update();
  assert.deepEqual(order(scene), ["toy", "baby"]);
});

test("a loose record rises above the chest in the hand and uses its landing depth while falling", () => {
  const chest = Object.assign(drawing("chest", {kind: "case"}),
                              {id: "babyz-chest", dataset: {drawRect: "30,30,155,160"}});
  const disc = drawing("disc", {kind: "closet-contents"}), toy = drawing("toy", {at: [50, 200]});
  disc.firstElementChild = {id: "", dataset: {}, getAttribute: () => disc.shown ? null : "none"};
  let rect = [50, 50, 90, 90];
  disc.babyzRecordRect = () => rect;
  const {scene} = room([disc, chest, toy]);
  const update = page(scene);
  assert.deepEqual(order(scene), ["disc", "chest", "toy"]);
  scene.dataset.heldToy = "record";
  disc.firstElementChild.dataset.held = "true";
  update();
  assert.deepEqual(order(scene), ["chest", "toy", "disc"]);
  delete scene.dataset.heldToy;
  delete disc.firstElementChild.dataset.held;
  rect = [180, 50, 220, 90];
  disc.firstElementChild.dataset.fall = "100";
  update();
  assert.deepEqual(order(scene), ["chest", "disc", "toy"]);
  disc.shown = false;
  update();
  assert.deepEqual(order(scene), ["chest", "toy"]);
});

test("the chest sorts with the toys and keeps the baby on the side of its approach", () => {
  const chest = Object.assign(drawing("chest", {kind: "case"}),
                              {id: "babyz-chest", dataset: {drawRect: "30,30,155,160"}});
  const baby = drawing("baby", {kind: "entry-centers"}), near = drawing("near", {at: [30, 220]});
  const {scene} = room([near, chest, baby], {rect: [0, 0, 50, 100], offset: 50});
  const update = page(scene);
  assert.deepEqual(order(scene), ["baby", "chest", "near"]);
  scene.baby.chestFront = false;
  update();
  assert.deepEqual(order(scene), ["chest", "baby", "near"]);
  scene.baby.chestFront = true;
  update();
  assert.deepEqual(order(scene), ["baby", "chest", "near"]);
  scene.dataset.heldToy = chest.id;
  update();
  assert.deepEqual(order(scene), ["baby", "near", "chest"]);
  chest.shown = false;
  update();
  assert.deepEqual(order(scene), ["baby", "near"]);
});

test("a falling chest sorts at ground level and joins stationary supports only when it slows", () => {
  const chest = Object.assign(drawing("chest", {kind: "case"}),
    {id: "babyz-chest", dataset: {drawRect: "30,30,155,160", fall: "100", moving: ""}});
  const far = drawing("far", {at: [180, 180]}), near = drawing("near", {at: [230, 320]});
  const {scene} = room([chest, far, near]);
  let behind;
  near.firstElementChild.babyzCheckRest = (_, rects) => { behind = rects.slice(); };
  const update = page(scene);
  update();
  assert.deepEqual(order(scene), ["far", "chest", "near"]);
  assert.deepEqual(behind, [[180, 180, 200, 190]]);
  delete chest.dataset.moving;
  delete chest.dataset.fall;
  update();
  assert.deepEqual(order(scene), ["chest", "far", "near"]);
  assert.deepEqual(behind, [[30, 30, 155, 160], [180, 180, 200, 190]]);
});

test("two babies can pass the chest on opposite sides in the same update", () => {
  const chest = Object.assign(drawing("chest", {kind: "case"}),
                              {id: "babyz-chest", dataset: {drawRect: "30,30,155,160"}});
  const first = drawing("first", {kind: "entry-centers"}), second = drawing("second", {kind: "entry-centers"});
  const babies = new Map([[first, {rect: [0, 0, 50, 100], offset: 50, chestFront: false}],
                          [second, {rect: [70, 0, 150, 120], offset: 50, chestFront: true}]]);
  const {scene} = room([first, second, chest], {babies});
  const update = page(scene);
  assert.deepEqual(order(scene), ["second", "chest", "first"]);
  scene.dataset.heldToy = chest.id;
  update();
  assert.deepEqual(order(scene), ["first", "second", "chest"]);
});

test("a crawler can pass in front of a playmate with its toy until either baby is lifted", () => {
  const crawler = drawing("crawler", {kind: "entry-centers"}), peer = drawing("peer", {kind: "entry-centers"});
  const ball = drawing("ball");
  const moving = {rect: [0, 0, 50, 100], offset: 50, holds: ball.firstElementChild};
  const other = {rect: [25, 20, 75, 120], offset: 50};
  const babies = new Map([[crawler, moving], [peer, other]]);
  const {scene} = room([crawler, peer, ball], {babies});
  const update = page(scene);
  assert.deepEqual(order(scene), ["crawler", "ball", "peer"]);
  moving.peerFix = {baby: peer, front: true};
  other.peerFix = {baby: crawler, front: false};
  update();
  assert.deepEqual(order(scene), ["peer", "crawler", "ball"]);
  other.offset = 20000;
  update();
  assert.deepEqual(order(scene), ["crawler", "ball", "peer"]);
  moving.peerFix.front = false;
  other.peerFix.front = true;
  moving.offset = 20000;
  other.offset = 50;
  update();
  assert.deepEqual(order(scene), ["peer", "crawler", "ball"]);
  moving.offset = 50;
  babies.delete(peer);
  update();
  assert.deepEqual(order(scene), ["crawler", "ball"]);
});

test("conflicting links between two or three playmates leave equal depths in stable order", () => {
  for (const front of [true, false]) {
    for (const count of [2, 3]) {
      const roles = ["left", "middle", "right"].slice(0, count);
      const views = roles.map(name => drawing(name, {kind: "entry-centers"}));
      const babies = new Map(views.map((view, i) => [view, {rect: [i, 20, i + 50, 120], offset: 50,
        peerFix: {baby: views[(i + 1) % count], front}}]));
      const {scene, changes} = room(views, {babies});
      const update = page(scene);
      for (let i = 0; i < 5; i++) {
        assert.deepEqual(order(scene), roles);
        update();
      }
      assert.equal(changes.length, 1);
    }
  }
});

test("only the rider goes behind the dinosaur and the camera follows the same order", () => {
  const rider = drawing("rider", {kind: "entry-centers"}), guest = drawing("guest", {kind: "entry-centers"});
  const front = drawing("dinosaur", {kind: "prop"});
  const babies = new Map([[rider, {rect: [225, 200, 325, 325], offset: 50}],
                          [guest, {rect: [130, 330, 230, 430], offset: 50}]]);
  const {scene} = room([guest, rider, drawing("ball", {at: [0, 90]})], {babies});
  scene.dataset.slide = "150,100,325,225,250,220,-26";
  scene.querySelector = selector => selector === "img[data-slide-front]" ? front : null;
  for (const view of scene.views) view.localName = "svg";
  front.localName = "img";
  scene.children = [front, ...scene.views];
  const shot = () => names(photoLayers(scene, () => true));
  const update = page(scene);
  assert.deepEqual(shot(), ["dinosaur", "ball", "rider", "guest"]);
  babies.get(rider).sliding = true;
  update();
  assert.deepEqual(shot(), ["rider", "dinosaur", "ball", "guest"]);
  delete babies.get(rider).sliding;
  babies.get(rider).offset = 20000;
  update();
  assert.deepEqual(shot(), ["dinosaur", "ball", "guest", "rider"]);
});

test("a baby in the hand is drawn over every toy", () => {
  const {scene} = room([drawing("toy", {at: [10, 300]}), drawing("baby", {kind: "entry-centers"})],
                       {rect: [0, 250, 50, 350], offset: 50});
  const update = page(scene);
  scene.views[0].firstElementChild.at = [10, 600];
  update();
  assert.deepEqual(order(scene), ["baby", "toy"]);
  scene.baby = {rect: [0, 550, 50, 650], offset: 20000};
  update();
  assert.deepEqual(order(scene), ["toy", "baby"]);
});

test("a food splat rises above the hand and sorts across overlaps on every spreading frame", () => {
  const serving = drawing("serving", {at: [10, 20]}), spoon = drawing("spoon", {at: [10, 20]});
  const baby = drawing("baby", {kind: "entry-centers"});
  const {scene} = room([serving, spoon, baby], {rect: [0, 0, 50, 100], offset: 50});
  scene.dataset.heldToy = "spoon";
  const update = page(scene);
  assert.deepEqual(order(scene), ["serving", "baby", "spoon"]);
  serving.firstElementChild.dataset.foodSplat = "";
  update();
  assert.deepEqual(order(scene), ["baby", "spoon", "serving"]);
  // A lifted baby also has offset 20,000. Its lower edge decides which one is in front.
  delete scene.dataset.heldToy;
  scene.baby.offset = 20000;
  update();
  assert.deepEqual(order(scene), ["spoon", "serving", "baby"]);
  scene.baby.rect = [0, 0, 50, 25];
  update();
  assert.deepEqual(order(scene), ["spoon", "baby", "serving"]);
});

test("a falling toy is ordered by the ground below it", () => {
  const toy = drawing("toy", {at: [100, 20]});
  const {scene} = room([toy, drawing("baby", {kind: "entry-centers"})], {rect: [0, 0, 50, 100], offset: 50});
  const update = page(scene);
  toy.firstElementChild.dataset.fall = "300";
  update();
  assert.deepEqual(order(scene), ["baby", "toy"]);
});

function bubble(name, rect) {
  return {...drawing(name, {kind: "toy-bubbles"}), babyzBubble: {rect}};
}

test("a floating bubble can pass behind a lifted baby and a toy in the baby's hands", () => {
  const high = bubble("high", [10, 60, 20, 70]), low = bubble("low", [10, 95, 20, 105]);
  const held = drawing("held"), baby = drawing("baby", {kind: "entry-centers"});
  const {scene} = room([low, baby, held, high, drawing("models", {kind: "toy-bubbles"})],
                       {rect: [0, 0, 50, 100], offset: 50, holds: held.firstElementChild});
  const update = page(scene);
  assert.deepEqual(order(scene), ["baby", "held", "high", "low"]);
  scene.baby.offset = 20000;
  update();
  assert.deepEqual(order(scene), ["high", "baby", "held", "low"]);
  // The bubble's bottom crosses the baby's. Overlap keeps it in front until they separate.
  low.babyzBubble.rect = [10, 80, 20, 90];
  update();
  assert.deepEqual(order(scene), ["high", "baby", "held", "low"]);
  low.babyzBubble.rect = [50, 80, 60, 90];
  update();
  assert.deepEqual(order(scene), ["high", "low", "baby", "held"]);
  scene.views.splice(scene.views.indexOf(high), 1);
  scene.baby.offset = 50;
  update();
  assert.deepEqual(order(scene), ["baby", "held", "low"]);
});

test("a toy in the baby's hands is drawn with the baby, and the bubbles over every toy", () => {
  const held = drawing("held", {at: [0, 500]}), bubbles = bubble("bubbles", [0, 0, 10, 10]);
  const {scene} = room([held, bubbles, drawing("near", {at: [0, 200]}), drawing("baby", {kind: "entry-centers"})],
                       {rect: [0, 0, 50, 100], offset: 50, holds: held.firstElementChild});
  page(scene);
  assert.deepEqual(order(scene), ["baby", "held", "near", "bubbles"]);
});

test("each visible Playroom baby sorts with its own toy and an absent baby has no drawing", () => {
  const far = drawing("far", {kind: "entry-centers"}), near = drawing("near", {kind: "entry-centers"});
  const absent = drawing("absent", {kind: "entry-centers"});
  const ball = drawing("ball", {at: [100, 0]}), drum = drawing("drum", {at: [100, 400]});
  const front = {rect: [0, 190, 50, 240], offset: 50, holds: ball.firstElementChild};
  const back = {rect: [0, 0, 50, 40], offset: 50, holds: drum.firstElementChild};
  const babies = new Map([[near, front], [far, back]]);
  const {scene} = room([ball, near, drum, absent, far, drawing("between", {at: [0, 140]})], {...front, babies});
  const update = page(scene);
  assert.deepEqual(order(scene), ["far", "drum", "between", "near", "ball"]);
  front.holds = null;
  back.offset = 20000;
  update();
  assert.deepEqual(order(scene), ["ball", "between", "near", "far", "drum"]);
});

test("a tower sorts as one sprite and keeps its own order across its extended top and bottom", () => {
  const host = drawing("base", {toyKind: "block", at: [0, 100]});
  const member = drawing("top", {toyKind: "block", at: [0, 80]});
  host.firstElementChild.dataset.blockStructure = "host";
  member.firstElementChild.dataset.blockStructure = "member";
  const blocks = new Map([[host.firstElementChild, {rect: [0, 60, 20, 130], layers: [host, member]}]]);
  const toy = drawing("toy", {at: [50, 110]});
  const {scene} = room([member, toy, host], {blocks});
  const update = page(scene);
  // The toy ends below either individual block, but above the bottom of the stack's bounds.
  assert.deepEqual(order(scene), ["toy", "base", "top"]);
  toy.firstElementChild.at = [50, 140];
  update();
  assert.deepEqual(order(scene), ["base", "top", "toy"]);
  // A toy moving across the space just above the top still overlaps, preserving the previous order.
  toy.firstElementChild.at = [0, 52];
  update();
  assert.deepEqual(order(scene), ["base", "top", "toy"]);
  toy.firstElementChild.at = [0, 50];
  update();
  assert.deepEqual(order(scene), ["toy", "base", "top"]);
});

test("a food fight keeps the bowl in front without pulling it behind a nearer toy", () => {
  const bowl = drawing("bowl", {at: [0, 20]}), toy = drawing("toy", {at: [0, 155]});
  const baby = drawing("baby", {kind: "entry-centers"});
  const {scene} = room([bowl, toy, baby], {rect: [0, 0, 50, 100], offset: 50});
  const update = page(scene);
  assert.deepEqual(order(scene), ["bowl", "baby", "toy"]);
  scene.baby.toyInFront = bowl.firstElementChild;
  update();
  assert.deepEqual(order(scene), ["baby", "bowl", "toy"]);
  // The bowl now overlaps the toy. The mark permits the ordinary sort to put it last,
  // and mode 3 leaves that order alone once the baby is behind it.
  bowl.firstElementChild.at = [0, 160];
  update();
  assert.deepEqual(order(scene), ["baby", "toy", "bowl"]);
  delete scene.baby.toyInFront;
  bowl.firstElementChild.at = [0, 150];
  update();
  assert.deepEqual(order(scene), ["baby", "toy", "bowl"]);
  bowl.firstElementChild.at = [80, 20];
  update();
  assert.deepEqual(order(scene), ["bowl", "baby", "toy"]);
});

test("the whole tower goes behind its builder and the bucket stays in front of the held block", () => {
  const base = drawing("base"), top = drawing("top"), block = drawing("held"), bucket = drawing("bucket");
  base.firstElementChild.dataset.blockStructure = "host";
  top.firstElementChild.dataset.blockStructure = "member";
  const blocks = new Map([[base.firstElementChild, {rect: [0, 60, 20, 210], layers: [base, top]}]]);
  const builder = drawing("builder", {kind: "entry-centers"}), other = drawing("other", {kind: "entry-centers"});
  const babies = new Map([[builder, {rect: [0, 0, 50, 100], offset: 50, holds: block.firstElementChild,
                                     toyBehind: base.firstElementChild, toyInFront: bucket.firstElementChild}],
                          [other, {rect: [90, 0, 150, 180], offset: 50}]]);
  const {scene} = room([top, base, bucket, block, builder, other], {babies, blocks});
  const update = page(scene);
  assert.deepEqual(order(scene), ["base", "top", "builder", "held", "bucket", "other"]);
  // A loose block from the top can become the builder's next held toy. Never move it separately.
  blocks.clear();
  delete top.firstElementChild.dataset.blockStructure;
  delete base.firstElementChild.dataset.blockStructure;
  Object.assign(babies.get(builder), {holds: top.firstElementChild, toyBehind: top.firstElementChild});
  block.shown = false;
  scene.dataset.heldToy = "base";
  update();
  assert.deepEqual(order(scene), ["builder", "top", "bucket", "other", "base"]);
});

test("a picked-up, hidden or replaced toy cannot be moved by a stale play target", () => {
  const base = drawing("base", {at: [0, 180]}), baby = drawing("baby", {kind: "entry-centers"});
  const {scene} = room([base, baby], {rect: [0, 0, 50, 100], offset: 50, toyBehind: base.firstElementChild});
  const update = page(scene);
  assert.deepEqual(order(scene), ["base", "baby"]);
  scene.dataset.heldToy = "base";
  update();
  assert.deepEqual(order(scene), ["baby", "base"]);
  delete scene.dataset.heldToy;
  base.shown = false;
  update();
  assert.deepEqual(order(scene), ["baby"]);
  scene.views[0] = drawing("replacement", {id: "base", at: [0, 180]});
  update();
  assert.deepEqual(order(scene), ["baby", "replacement"]);
});

test("the Floor Piano, the pillows and a clock on the wall lie below the other toys, and the hand raises them", () => {
  const piano = drawing("piano", {toyKind: "floor-piano", at: [0, 500]});
  const clock = drawing("clock", {toyKind: "cuckoo-clock", at: [100, 400], frame: "HangingA"});
  const {scene} = room([drawing("ball", {at: [200, 10]}), piano, clock]);
  const update = page(scene);
  assert.deepEqual(order(scene), ["clock", "piano", "ball"]);
  scene.dataset.heldToy = "piano";
  update();
  assert.deepEqual(order(scene), ["clock", "ball", "piano"]);
});

test("growing, resting and blooming plants sort behind ordinary toys and above the pillows on entry", () => {
  const {scene} = room([
    drawing("can", {toyKind: "watering-can", at: [0, 50]}),
    drawing("daisy", {toyKind: "daisy-seed", frame: "PlantedBC", at: [0, 222]}),
    drawing("tulip", {toyKind: "tulip-seed", frame: "UsedAF", at: [0, 220]}),
    drawing("rose", {toyKind: "rose-seed", frame: "BloomCA", at: [0, 224]}),
    drawing("pillow", {toyKind: "white-pillow", at: [0, 260]}),
    drawing("pot", {toyKind: "yellow-flowers-plant", at: [0, 70]}),
  ]);
  page(scene);
  assert.deepEqual(order(scene), ["pillow", "tulip", "daisy", "rose", "can", "pot"]);
});

test("sprouting preserves an overlap until the toys separate and picking restores ordinary depth", () => {
  const seed = drawing("flower", {toyKind: "rose-seed", at: [0, 100]});
  const ball = drawing("ball", {at: [0, 96]});
  const {scene} = room([seed, ball]);
  const update = page(scene);
  assert.deepEqual(order(scene), ["ball", "flower"]);
  seed.firstElementChild.frame = "UsedBF";
  update();
  assert.deepEqual(order(scene), ["ball", "flower"]);
  ball.firstElementChild.at = [20, 96];
  update();
  assert.deepEqual(order(scene), ["flower", "ball"]);
  seed.firstElementChild.frame = "BloomBA";
  scene.dataset.heldToy = "flower";
  update();
  assert.deepEqual(order(scene), ["ball", "flower"]);
  seed.firstElementChild.frame = "RestingB";
  delete scene.dataset.heldToy;
  update();
  assert.deepEqual(order(scene), ["ball", "flower"]);
});

test("a frame hangs behind toys and comes to the front in the hand", () => {
  const frame = drawing("frame", {toyKind: "red-picture-frame", at: [100, 90], frame: "HangingA"});
  frame.firstElementChild.dataset.wallFrame = "";
  const {scene} = room([drawing("toy", {at: [200, 10]}), frame]);
  const update = page(scene);
  assert.deepEqual(order(scene), ["frame", "toy"]);
  scene.dataset.heldToy = "frame";
  update();
  assert.deepEqual(order(scene), ["toy", "frame"]);
});

test("the crib draws its bars over the toys inside and frees the layer when the last toy leaves", () => {
  const front = {style: {}}, duck = drawing("duck"), ball = drawing("ball"), shoe = drawing("shoe");
  const {scene} = room([duck, ball, shoe]);
  scene.dataset.cribDrop = "100,40,350,280";
  scene.querySelector = selector => selector === "img[data-crib-front]" ? front : null;
  duck.firstElementChild.dataset.cribX = "180";
  ball.firstElementChild.dataset.cribX = "220";
  const update = page(scene);
  assert.equal(front.style.zIndex, "3");
  assert.deepEqual([duck, ball, shoe].map(view => view.style.zIndex), ["1", "2", "4"]);
  delete duck.firstElementChild.dataset.cribX;
  scene.dataset.heldToy = "duck";
  update();
  assert.equal(front.style.zIndex, "2");
  assert.deepEqual(order(scene), ["ball", "shoe", "duck"]);
  delete ball.firstElementChild.dataset.cribX;
  scene.dataset.heldToy = "ball";
  update();
  assert.equal(front.style.zIndex, "");
  assert.deepEqual(order(scene), ["shoe", "duck", "ball"]);
});

test("a high chair lifts its seated baby, the baby's toy and its tray together past a loose toy", () => {
  const chair = drawing("first", {kind: "nursery-prop"}), second = drawing("second", {kind: "nursery-prop"});
  const baby = drawing("baby", {kind: "entry-centers"}), spoon = drawing("spoon"), jar = drawing("jar");
  const loose = drawing("ball", {at: [510, 290]});
  const {scene} = room([chair, second, jar, loose, spoon, baby], {
    chairBabies: [null, {view: baby, holds: spoon.firstElementChild}],
  });
  const body = {dataset: {}};
  scene.babyzChairs = [{view: chair, toy: {dataset: {}}, rectKey: "chairRect"},
    {view: second, toy: body, rectKey: "secondChairRect"}];
  jar.firstElementChild.dataset.chairSlot = "4";
  scene.dataset.chairRect = "30,40,190,220";
  scene.dataset.secondChairRect = "220,50,390,230";
  let behind;
  loose.firstElementChild.babyzCheckRest = (_, views) => { behind = views.slice(); };
  const update = page(scene);
  assert.deepEqual(order(scene), ["first", "second", "baby", "spoon", "jar", "ball"]);
  scene.dataset.secondChairRect = "480,200,650,380";
  body.dataset.held = "true";
  update();
  assert.deepEqual(order(scene), ["first", "ball", "second", "baby", "spoon", "jar"]);
  delete body.dataset.held;
  body.dataset.moving = "";
  update();
  // Releasing the chair preserves the overlap until it clears the ball.
  assert.deepEqual(order(scene), ["first", "ball", "second", "baby", "spoon", "jar"]);
  scene.dataset.secondChairRect = "350,100,520,280";
  update();
  assert.deepEqual(order(scene), ["first", "second", "baby", "spoon", "jar", "ball"]);
  assert.deepEqual(behind, [[30, 40, 190, 220]]);
  delete body.dataset.moving;
  update();
  assert.deepEqual(behind, [[30, 40, 190, 220], [350, 100, 520, 280]]);
  jar.firstElementChild.dataset.held = "true";
  update();
  assert.deepEqual(order(scene), ["first", "second", "baby", "spoon", "ball", "jar"]);
});

test("the tub carries both layers and their guests through the room's drawing order", () => {
  const tub = drawing("bathtub", {at: [20, 50]}), front = drawing("front", {kind: "nursery-prop"});
  const baby = drawing("baby", {kind: "entry-centers"}), duck = drawing("duck");
  duck.firstElementChild.dataset.tubSlot = "0";
  const {scene} = room([tub, front, duck, baby, drawing("far"), drawing("near", {at: [20, 130]})],
    {tubBaby: baby});
  scene.querySelector = selector => selector === "#bathtub-front" ? {ownerSVGElement: front} : null;
  const update = page(scene);
  assert.deepEqual(order(scene), ["far", "bathtub", "duck", "front", "baby", "near"]);
  delete scene.baby.tubBaby;
  scene.dataset.heldToy = "bathtub";
  update();
  assert.deepEqual(order(scene), ["far", "near", "bathtub", "duck", "front"]);
  delete scene.dataset.heldToy;
  delete duck.firstElementChild.dataset.tubSlot;
  scene.dataset.heldToy = "duck";
  update();
  assert.deepEqual(order(scene), ["far", "bathtub", "front", "near", "duck"]);
});

test("the tub draws its front over floating toys and the hand lifts a toy above the water", () => {
  const tub = drawing("front", {kind: "nursery-prop"}), duck = drawing("duck"), other = drawing("other", {at: [50, 0]});
  const {scene} = room([tub, duck, other, drawing("rag", {at: [10, 20]})]);
  scene.querySelector = selector => selector === "#bathtub-front" ? {ownerSVGElement: tub} : null;
  duck.firstElementChild.dataset.tubSlot = "0";
  other.firstElementChild.dataset.tubSlot = "1";
  const update = page(scene);
  assert.deepEqual(order(scene), ["duck", "other", "front", "rag"]);
  delete duck.firstElementChild.dataset.tubSlot;
  scene.dataset.heldToy = "duck";
  update();
  assert.deepEqual(order(scene), ["other", "front", "rag", "duck"]);
  delete other.firstElementChild.dataset.tubSlot;
  update();
  assert.deepEqual(order(scene), ["other", "rag", "duck"]);
});

test("a hidden toy, a closet and a baby that the crib or the chair holds have no level", () => {
  const toy = drawing("toy"), closet = drawing("closet", {kind: "closet-contents"});
  const {scene} = room([closet, toy, drawing("baby", {kind: "entry-centers"})], {rect: [0, 0, 50, 100], offset: 50});
  const update = page(scene);
  assert.deepEqual(order(scene), ["toy", "baby"]);
  scene.baby = {};
  toy.shown = false;
  update();
  assert.deepEqual(order(scene), []);
});

test("returning to a room keeps tied toys in their last order and sorts changed depths fully", () => {
  const ball = drawing("ball", {at: [5, 5]}), doll = drawing("doll", {at: [0, 5]});
  const home = room([ball, doll]).scene, away = room([drawing("other")]).scene;
  away.hidden = true;
  const update = page(home, away);
  home.dataset.heldToy = "ball";
  update();
  delete home.dataset.heldToy;
  update();
  assert.deepEqual(order(home), ["doll", "ball"]);
  function visitOtherRoom() {
    [home.hidden, away.hidden] = [true, false];
    update();
    [home.hidden, away.hidden] = [false, true];
    update();
  }
  visitOtherRoom();
  assert.deepEqual(order(home), ["doll", "ball"]);
  ball.firstElementChild.at[1] = 4;
  update();
  assert.deepEqual(order(home), ["doll", "ball"]);
  visitOtherRoom();
  assert.deepEqual(order(home), ["ball", "doll"]);
});

test("a room that the player enters is sorted anew", () => {
  const before = room([drawing("other")]).scene;
  const low = drawing("low", {at: [0, 5]}), high = drawing("high", {at: [5, 0]});
  const {scene} = room([low, high]);
  scene.hidden = true;
  const update = page(before, scene);
  assert.deepEqual([order(before), order(scene)], [["other"], []]);
  [before.hidden, scene.hidden] = [true, false];
  update();
  assert.deepEqual(order(scene), ["high", "low"]);
});
