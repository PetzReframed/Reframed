export function landingRollVelocity(x, y, history, impactSpeed) {
  const [oldX, oldY] = history.find(([px, py]) => Math.round(Math.hypot(x - px, y - py)) > 25) ?? history[4];
  const angle = Math.atan2(y - oldY, x - oldX);
  const speed = Math.max(2, impactSpeed * (0.05 + Math.abs(0.7 * Math.cos(angle))));
  return [speed * Math.cos(angle), speed * Math.sin(angle)];
}

// The Rattle's roll, 256 units to a turn, and the fudger that moves it on each update (Fudger::InternalUpdate,
// VA 0x4af28d): aimed at a roll, drifting by a step, or swinging under the hand (babyz/toys.md#the-rattle).
export function normalizeAngle(angle) {
  // NormalizeAngleFunc (VA 0x4f8c16) keeps both -128 and 128.
  while (angle < -128) angle += 256;
  while (angle > 128) angle -= 256;
  return angle;
}

export function roundAway(value) {
  // The fudgers truncate, then round a remainder of one half or more away from zero.
  const whole = Math.trunc(value);
  if (value > 0) return value - whole >= 0.5 ? whole + 1 : whole;
  if (value < 0) return whole - value >= 0.5 ? whole - 1 : whole || 0;
  return 0;
}

export function aimRoll(fudger, target) {
  // Fudger::SetAimTarget (VA 0x4ae505) keeps the speed the last aim left.
  fudger.mode = "aim";
  fudger.target = normalizeAngle(target);
}

export function driftRoll(fudger, step) {
  // Fudger::SetDriftTarget (VA 0x4ae644).
  fudger.mode = "drift";
  fudger.drift = step;
}

export function swingRoll(fudger, x) {
  // Fudger::SetSwingTarget (VA 0x4ae77c) keeps the hand's last x and this one. A swing that starts starts still.
  if (fudger.mode !== "swing") Object.assign(fudger, {mode: "swing", target: x, omega: 0});
  fudger.anchor = fudger.target;
  fudger.target = x;
}

// ScriptSprite::InitScriptSprite gives the roll fudger the angle mode and SetDefaultAimRate(1000, 3, 90, 0): a top
// speed of 10 units, reached in 3 updates, kept at 90 percent after each (VA 0x4d0fa3-0x4d0fe4, 0x4ae569-0x4ae5f2).
const AIM_TOP = 10, AIM_KEEP = 0.9;
// The Rattle swings on ScriptSprite's default length of 147 with a damping of 0.2 (VA 0x4cf750-0x4cf771).
const SWING_LENGTH = 147, SWING_DAMPING = 0.2;

function aimStep(fudger, roll, top = fudger.top ?? AIM_TOP, gain = top / 3) {
  // Fudger::DoFudgeModeAim (VA 0x4ae85b) with no lead: it speeds up toward the target, the shorter way round, until
  // the distance it would take to stop reaches the target, then slows down. The bounds compare the plain values.
  const {target} = fudger;
  let speed = fudger.velocity, stopping = 0, next;
  if (speed !== 0) {
    let step = speed, count = 0;
    do {
      stopping += step;
      step += speed > 0 ? -gain : gain;
    } while ((speed > 0) === (step > 0) && ++count < 10000);
  }
  let way = target;
  while (way < roll) way += 256;
  way -= roll;
  if (way > 128) way -= 256;
  if (speed > gain || speed < -gain || target < roll + speed - gain || roll + speed + gain < target) {
    if ((roll <= target && target <= roll + stopping) || (target <= roll && roll + stopping <= target)) {
      speed -= speed <= 0 ? -gain : gain;
    } else speed += way < 1 ? -gain : gain;
    speed = Math.max(-top, Math.min(top, speed));
    next = roundAway(roll + speed);
  } else {
    speed = 0;
    next = target;
  }
  fudger.velocity = speed * AIM_KEEP;
  return normalizeAngle(next);
}

function swingStep(fudger, roll) {
  // Fudger::DoFudgeModeSwing (VA 0x4af0e8): the roll is a pendulum that the hand's move since the last update tips.
  let angle = roll * (2 * Math.PI / 256);
  const moved = fudger.target - fudger.anchor;
  if (moved !== 0) {
    angle = Math.atan2(Math.sin(angle) * SWING_LENGTH + moved, Math.cos(angle) * SWING_LENGTH);
  }
  const push = -Math.sin(angle) * (10 / SWING_LENGTH) - SWING_DAMPING * fudger.omega;
  const next = roundAway((push * 0.5 + fudger.omega + angle) * (256 / (2 * Math.PI)));
  fudger.omega += push;
  return next;
}

export function updateRoll(fudger, roll) {
  if (fudger.mode === "aim") return aimStep(fudger, roll);
  // Fudger::DoFudgeModeDrift (VA 0x4aedf2).
  if (fudger.mode === "drift") return normalizeAngle(roll + fudger.drift);
  if (fudger.mode === "swing") return swingStep(fudger, roll);
  return roll;
}

// Sprite_Piano::FixRects lays the Floor Piano's seven keys across its draw rectangle, each from that many pixels right
// of its left edge to the next number, the right edge left out, and 44 pixels down from its top (Floor Piano RVA
// 0x12ee-0x140a, babyz/toys.md#the-floor-piano).
// The rolling group that Sprite_Ball::RunUpdate pushes for a velocity, 0 to 7 for UsedA to UsedH: by the quarter of
// the heading, atan2(vy, vx), above pi / 2, above 0, above -pi / 2 or below, then the second of the two for a speed
// above 5 (VA 0x691db6-0x691fbe, babyz/toys.md#the-roll-of-the-balls).
export function rollingGroup(vx, vy) {
  const heading = Math.atan2(vy, vx);
  const quarter = heading > Math.PI / 2 ? 0 : heading > 0 ? 1 : heading > -Math.PI / 2 ? 2 : 3;
  return 2 * quarter + (Math.hypot(vx, vy) > 5 ? 1 : 0);
}

// The Beach Ball's own update keeps a speed class, 0 up to a speed of 1, 1 up to 10 and 2 above, and the quarter of its
// heading, trunc(2 * (pi + heading) / pi) raised to at least 3, and pushes the group that this table names at the class
// plus twice the quarter. A quarter of 4, a heading of pi, reaches the module's class name and a helper's, which
// name no group (Beach Ball RVA 0x142b-0x1493, 0x14f0-0x1514, table at 0x80f0, babyz/toys.md#the-beach-ball).
export function beachSpeedClass(speed) {
  return speed > 1 ? speed > 10 ? 2 : 1 : 0;
}

export function beachQuarter(vx, vy) {
  return Math.max(Math.trunc((Math.PI + Math.atan2(vy, vx)) * 2 / Math.PI), 3);
}

export function petzBeachQuarter(vx, vy) {
  return Math.min(3, Math.max(0, Math.trunc((Math.PI + Math.atan2(vy, vx)) * 2 / Math.PI)));
}

const BEACH_GROUPS = [undefined, "UsedA", "UsedB", "UsedE", "UsedF", "UsedC", "UsedD", "UsedG", "UsedH"];

// Original Petz 5 Propeller Plane motion tables (direction delta, multiplier of captured flight speed).
const PLANE_MOTION_TABLES = {
  BankUp: [[0, 0], [0.06283185307, 0], [0.06283185307, 0], [0.06283185307, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [-0.06283185307, 0], [-0.06283185307, 0], [-0.06283185307, 0], [0, 0]],
  BankDown: [[0, 0], [-0.031415926535, 0], [-0.031415926535, 0], [-0.031415926535, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0.06283185307, 0], [0.06283185307, 0], [0.06283185307, 0], [0, 0]],
  Loop: [[-0.12566370614, 1.1], [-0.12566370614, 1.2], [-0.12566370614, 1.3], [-0.12566370614, 1.4], [-0.06283185307, 1.5], [0.06283185307, 1.4], [0.12566370614, 1.3], [0.37699111842, 1.2], [0.219911485745, 1.2], [0.219911485745, 1.1], [0.219911485745, 1.05], [0.219911485745, 1.0], [0.25132741228, 0.9], [0.219911485745, 0.8], [0.219911485745, 0.7], [0.219911485745, 0.6], [0.219911485745, 0.5], [0.219911485745, 0.45], [0.219911485745, 0.4], [0.25132741228, 0.035], [0.219911485745, 0.3], [0.219911485745, 0.25], [0.25132741228, 0.2], [0.282743338815, 0.25], [0.25132741228, 0.35], [0.282743338815, 0.45], [0.25132741228, 0.55], [0.25132741228, 0.65], [0.157079632675, 0.75], [0.18849555921, 0.8], [0.157079632675, 0.85], [0.18849555921, 0.9], [0.157079632675, 0.95], [0.18849555921, 1.0], [0.18849555921, 1.05], [0.157079632675, 1.1], [0.157079632675, 1.15], [0.094247779605, 1.08], [0.094247779605, 1.0], [0, 0], [-0.06283185307, 1.0], [-0.06283185307, 1.0], [-0.06283185307, 1.0]],
  UTurn: [[0, 1.0], [0, 0.95], [0, 0.9], [0, 0.8], [0, 0.7], [0, 0.6], [0, 0.5], [0, 0.4], [0, 0.3], [0, 0.2], [0, 0.1], [0, 0], [0, 0.1], [0, 0.2], [0, 0.3], [0, 0.4], [0, 0.5], [0, 0.6], [0, 0.7], [0, 0.8], [0, 0.9], [0, 1.0], [0, 0], [0, 0], [0, 0]],
};

// DownloadArea's constructor gives every room this table from a surface map's material to a ground, and no room module
// changes it (VA 0x688b27-0x688bf3). PlaySurfaceContactSound asks the room for the ground under a toy's draw point
// through GetSurfaceAdjAt, which answers 0 for a ground of 3, 1 for 1, 2 and 4, 2 for 5 and 3 for the others, and plays
// a wet contact for 0 and a sandy one for 1 and 2 (VA 0x6894c1-0x689526, 0x643fcc-0x644088,
// babyz/toys.md#the-ground-under-a-toy).
const MATERIAL_GROUNDS = [0, 1, 2, 0, 0, 0, 5, 0, 0, 0, 0, 1, 3, 0, 0, 0];

export function surfaceContact(material) {
  const ground = MATERIAL_GROUNDS[material];
  return ground === 3 ? "wet" : [1, 2, 4, 5].includes(ground) ? "sandy" : null;
}

const PIANO_KEYS = [[11, 35], [36, 56], [57, 76], [77, 96], [97, 116], [117, 136], [137, 158]];
const PIANO_KEY_HEIGHT = 44;
// The updates that each recording of a plush's own list keeps it quiet for (Dogz and Catz Plush RVA 0x3548,
// babyz/toys.md#the-dogz-and-catz-plush).
const PLUSH_QUIET = {"dogz-plush": [65, 20, 35, 45, 15, 45], "catz-plush": [50, 30, 35, 35, 20, 20]};
// The kind of treat each treat box makes (babyz/toys.md#the-cracker-box-and-the-cookie-jar).
const BOX_TREATS = {"cracker-box": "cracker", "cookie-jar": "cookie"};
// Sprite_TBox::FixRects makes the band along a box's top 25 pixels high, or 20 when the box's host is the case that
// Sprite_Case::create_case_type_instance makes, which the pages do not have (VA 0x6aa29e, 0x680ddc).
const TREAT_BAND = 25;
// The Red Toy Car's headings, 0 to 3, whose names end its group names (Red Toy Car RVA 0xa11c-0xa16c), as
// web/babyz/toy-car.mjs names them.
const CAR_HEADINGS = ["SE", "SW", "NW", "NE"];
// The ball of the baby that the Blue Brush measures the top of the head from (babyz/toys.md#the-blue-brush).
const HEAD_TOP_BALL = 35;
// The kind of seed each seed box makes (babyz/toys.md#the-seed-boxes-and-their-seeds).
const BOX_SEEDS = {"tulip-seeds": "tulip-seed", "daisy-seeds": "daisy-seed", "rose-seeds": "rose-seed"};
// Sprite_SBox::FixRects makes the band along a seed box's top 20 pixels high, or 15 while the hand holds the box
// (VA 0x6a991d).
const SEED_BAND = 20;
// Sprite_Block_Bucket_X1::FixRects gives the block inside the 35 rows below the bucket's top (VA 0x615d0e).
const BLOCK_BAND = 35;
// A seed that sprouts has five stages to grow through, from 5 down to 0, its bloom (Sprite_Seed's constructor,
// VA 0x6a8718).
export const SEED_STAGES = 5;

// The group Sprite_Seed pushes when a plant of a variety, 0 to 2 for A to C, reaches a stage: the table at
// VA 0x7b5848 names the variety's Bloom group for stage 0 and its Used group of the stage's letter, B to F, for stages
// 1 to 5.
export function bloomGroup(variety, stage) {
  return (stage ? "Used" : "Bloom") + "ABC"[variety] + "ABCDEF"[stage];
}

// The updates a seed waits: 112 to 1007 from its constructor, and 896 to 1007 after a drop, before it sprouts and
// before each stage (Sprite_Seed's constructor, RunClicksDropped and RunAlways, VA 0x6a8718, 0x6a8f12, 0x6a89ae).
// `draw` is (rand() >> 2) % its argument.
export function seedWait(draw, made = false) {
  return made ? 0x70 + draw(0x380) : 0x380 + draw(0x70);
}

// Whether a point lies in one of the rectangles of a room's region row, each without its right and bottom edge
// (Sprite_Seed::RunAlways, VA 0x6a8b7b, helper VA 0x658170).
export function inRegion([x, y], rects) {
  return rects.some(([left, top, right, bottom]) => x >= left && x < right && y >= top && y < bottom);
}

// Whether a room's region row 3, its walls, holds a rectangle, as Sprite_Cloc::RunClicksDropped asks (VA 0x697b97):
// the rectangle lies within the bounds of the row's rectangles, edges included, and the parts of it that the row's
// rectangles cover add up to its whole area. A room that leaves the row empty has no wall.
export function onWall([left, top, right, bottom], walls) {
  if (!walls.length) return false;
  const edge = (pick, index) => pick(...walls.map(wall => wall[index]));
  if (left < edge(Math.min, 0) || top < edge(Math.min, 1) || right > edge(Math.max, 2) || bottom > edge(Math.max, 3)) {
    return false;
  }
  let covered = 0;
  for (const [l, t, r, b] of walls) {
    const width = Math.min(right, r) - Math.max(left, l), height = Math.min(bottom, b) - Math.max(top, t);
    if (width > 0 && height > 0) covered += width * height;
  }
  return covered >= (right - left) * (bottom - top);
}

// A toy's place in the room's draw order (web/babyz/draw-order.mjs).
const drawLevel = toy => Number(toy.ownerSVGElement.style.zIndex);

// A room's floor, which the preparer writes on one element of the room's scene from the room's surface map: the horizon
// under each column, the rows of materials and the size of a cell (babyz/nursery.md#first-entry-toy-placement), and
// the room's short ledges, each as [left, top, right, bottom] (babyz/nursery.md#what-a-falling-toy-meets).
export function roomFloor(scene) {
  const surface = scene.querySelector("[data-room-floors]")?.dataset;
  return {horizons: surface?.roomFloors?.split(",").map(Number), materials: surface?.roomMaterials?.split(","),
          cell: Number(surface?.floorCell),
          ledges: (surface?.roomLedges ?? "").split(";").filter(Boolean).map(ledge => ledge.split(",").map(Number))};
}

export function restingOnRoomLedge(scene, rect) {
  if (!scene || !rect) return false;
  const [left, , right, bottom] = rect;
  const {ledges} = roomFloor(scene);
  return ledges.some(([l, y, r, low]) =>
    right > l && left < r && (bottom === low || bottom === Math.max(low, y + 4) || (bottom >= y - 2 && bottom <= low + 4)));
}

// AlpoSprite::IsLevitatingOverCase (VA 0x6449f7): whether a toy drawn at `rect` falls in front of `under`, the case
// that caseUnder finds, in a room `height` high. It does while the two overlap, the case's bottom lies 10 or more below
// the toy's and the toy's bottom lies at least the toy's height above the room's bottom.
export function overCase(under, [left, top, right, bottom], height) {
  if (!under) return false;
  const [l, t, r, b] = under;
  return l < right && t < bottom && left < r && top < b && b >= bottom + 10 && 2 * bottom - top <= height;
}

// A sprite's drawn rectangle in its room, as the draw order finds it (web/babyz/draw-order.mjs).
function shownRect(toy) {
  if (toy.dataset.hitRect) return toy.dataset.hitRect.split(",").map(Number);
  const [x, y] = /^translate\((\S+) (\S+)\)$/.exec(toy.getAttribute("transform"))?.slice(1).map(Number) ?? [];
  if (x === undefined) return null;
  if (toy.dataset.drawRect) return toy.dataset.drawRect.split(",").map((side, i) => Number(side) + (i % 2 ? y : x));
  const frame = toy.querySelector(":is([data-toy-frame], [data-food-frame]):not([display=none])") ??
    toy.querySelector(":scope > rect");
  if (!frame) return null;
  const [left, top, width, height] = ["x", "y", "width", "height"].map(name => Number(frame.getAttribute(name)));
  return [x + left, y + top, x + left + width, y + top + height];
}

// The case under a toy that moves (AlpoSprite::DoDefaultPhysics, VA 0x644e3c-0x645151,
// babyz/nursery.md#what-a-falling-toy-meets): the union of the drawn rectangles of the room's sprites that the room
// draws before the toy, that move slower than 1 and that `rect`, the toy's drawn rectangle, overlaps. The original
// leaves out the hand's sprite and the sprite it holds, props, a rooted plant, the pillows and the Red Toy Car, whose
// GetSpeed answers 10 whatever its speed (Red Toy Car VA 0x100012b0). On the pages these are the high chairs,
// the baby while neither the crib nor the high chair holds it, and the toys drawn before this
// one that nothing holds and no tray carries. The answer is null when there is none.
function caseUnder(toy, scene, [left, top, right, bottom]) {
  const level = view => Number(view?.style?.zIndex) || 0;
  const own = level(toy.id === "babyz-chest" ? toy : toy.ownerSVGElement);
  if (!own) return null;
  const rects = [];
  function addChair(index, rect) {
    const chair = scene.babyzChairs?.[index];
    if (chair && (chair.toy.dataset.held || chair.toy.dataset.moving !== undefined || level(chair.view) >= own)) return;
    rects.push(rect.split(",").map(Number));
  }
  if (scene.dataset?.chairRect) addChair(0, scene.dataset.chairRect);
  const second = scene.dataset?.secondChairRect && scene.querySelector("#second-chair");
  if (second && second.getAttribute("display") !== "none") addChair(1, scene.dataset.secondChairRect);
  // Each baby behind this toy contributes its own rectangle. A toy in a baby's hands is part of that drawing.
  const detail = {}, held = new Set();
  scene.dispatchEvent?.(new CustomEvent("babyz-draw-order", {detail}));
  for (const [view, baby] of detail.babies ?? [[scene.querySelector?.(":scope > svg.entry-centers"), detail]]) {
    const at = level(view);
    if (baby.rect && at && at < own) rects.push(baby.rect);
    if (baby.holds) held.add(baby.holds);
  }
  // GetRooted (slot +0x334) answers yes for a live plant only (Sprite_Seed).
  const rooted = other => /-seed$/.test(other.dataset.toyKind ?? "") &&
    Array.from(other.querySelectorAll?.("[data-toy-frame]") ?? []).some(frame =>
      frame.getAttribute("display") !== "none" && /^(Used|Bloom|Planted)[ABC][A-F]$/.test(frame.dataset.toyFrame));
  for (const view of scene.querySelectorAll?.(":scope > svg") ?? []) {
    const other = view.firstElementChild, at = level(view);
    if (view.id === "babyz-chest") {
      // Kind 4 participates even though it is not a movable toy (0x644f27).
      if (at && at < own && view.dataset.drawRect && view.dataset.moving === undefined && scene.dataset?.heldToy !== view.id &&
          view.getAttribute("display") !== "none") rects.push(view.dataset.drawRect.split(",").map(Number));
      continue;
    }
    if (!view.matches?.(".movable-toy, .nursery-prop") || !other?.id || other === toy || held.has(other) ||
        !at || at >= own || [view, other].some(node => node.getAttribute("display") === "none")) continue;
    const {dataset} = other;
    if (dataset.moving !== undefined || dataset.held || scene.dataset?.heldToy === other.id ||
        dataset.chairSlot !== undefined || dataset.cribX !== undefined ||
        dataset.tubSlot !== undefined || dataset.surpriseHost !== undefined ||
        /-pillow$|^toy-car$/.test(dataset.toyKind ?? "") || rooted(other)) continue;
    // GetLevitateRect (+0x2c4 at 0x644ff2 and 0x6450a1) includes the whole tower once, on its host.
    if (dataset.blockStructure === "member") continue;
    const drawn = detail.blocks?.get(other)?.rect ?? shownRect(other);
    if (drawn) rects.push(drawn);
  }
  let union = null;
  for (const [l, t, r, b] of rects) {
    if (!(left < r && top < b && l < right && t < bottom) || (!l && !t && !r && !b)) continue;
    union = union ? [Math.min(union[0], l), Math.min(union[1], t), Math.max(union[2], r), Math.max(union[3], b)]
      : [l, t, r, b];
  }
  return union;
}

function materialAt(materials, cell, x, y) {
  const row = materials[Math.min(materials.length - 1, Math.max(0, Math.floor(y / cell)))];
  return row[Math.min(row.length - 1, Math.max(0, Math.floor(x / cell)))];
}

function floorUnder(body, left, right) {
  const {horizons, cell} = body;
  const column = value => Math.max(0, Math.min(horizons.length - 1, Math.floor(value / cell)));
  const first = column(left), last = column(right);
  let floor = horizons[first];
  for (let i = first + 1; i <= last; i++) floor = Math.max(floor, horizons[i]);
  // A block falling from a structure keeps the structure's floor line as a lower bound.
  return Math.min(body.height - 4, (body.stacker?.()?.horizon(floor) ?? floor) +
    Number(body.toy.dataset?.floorOffset ?? 0));
}

// AlpoSprite::ClipToPlaypen (VA 0x64268f) holds the travelling chest inside the room's visible
// rectangle and every other sprite inside Area::GetWorldBoundary (VA 0x68722e, Back Yard RVA 0x1d20).
function worldBoundsFor(toy, scene, width, height) {
  if (toy?.id === "babyz-chest") return [0, 0, width, height];
  const top = (scene?.dataset?.room ?? toy?.dataset?.room) === "Back Yard" ? -1300 : -300;
  return [-200, top, width + 200, height + 200];
}

function clipToBounds([x, y], {left, top, right, bottom}, [bLeft, bTop, bRight, bBottom]) {
  return [Math.max(bLeft - left, Math.min(bRight - right, x)),
          Math.max(bTop - top, Math.min(bBottom - bottom, y))];
}

function createHandSampler(windowMs = 30) {
  let pointerId = null, samples = [];
  return {
    reset() {
      pointerId = null;
      samples = [];
    },
    sample(event, point) {
      if (!Number.isFinite(event.timeStamp)) {
        const baseline = pointerId === event.pointerId && samples.length ? samples.at(-1).point : point;
        pointerId = event.pointerId;
        samples = [{time: NaN, point}];
        return baseline;
      }
      const time = event.timeStamp;
      if (pointerId !== event.pointerId ||
          (samples.length && (!Number.isFinite(samples.at(-1).time) || time < samples.at(-1).time))) {
        samples = [];
      }
      pointerId = event.pointerId;
      const cutoff = time - windowMs;
      let baseline = point;
      if (samples.length) {
        baseline = samples[0].point;
        for (const entry of samples) {
          if (entry.time <= cutoff) baseline = entry.point;
          else break;
        }
      }
      samples.push({time, point});
      while (samples.length >= 2 && samples[1].time <= cutoff) samples.shift();
      return baseline;
    },
  };
}

// After two unchanged draws, a loose toy can fall again (0x648742–0x6489aa). A ledge holds only
// while the toy still overlaps its span horizontally. Below the horizon, check the rectangles already
// measured this frame before asking startMotion to scan the eligible sprites behind the toy.
function needsFall(body, rect, behind) {
  if (!body.materials || !body.horizons?.length || !(body.cell > 0)) return false;
  const [left, top, right, bottom] = rect, floor = floorUnder(body, left, right);
  if (bottom < floor) {
    return body.landsOnLedges === false ||
      !body.ledges.some(([l, y, r, low]) => right > l && left < r && (bottom === low || bottom === Math.max(low, y + 4)));
  }
  return bottom > floor && 2 * bottom - top <= body.height && behind.some(other => overCase(other, rect, body.height));
}

// AlpoSprite::DoDefaultPhysics for a toy that nothing holds (VA 0x644b0c, babyz/nursery.md#first-entry-toy-placement,
// babyz/toys.md#the-hand-and-a-toy): the flight, the rebound, the landing roll, the floor travel and the playpen
// clipping, one update every 30 ms, from the place `origin` with the velocity (dx, dy) of the hand's last move or of a
// push. The toy also lands on the room's short ledges and falls in front of the case, the still sprites drawn before
// it (babyz/nursery.md#what-a-falling-toy-meets). `body` is the toy as the motion needs it:
// - toy and scene, the toy's element and the scene of its room, and width and height, the room's size,
// - horizons, materials, cell and ledges, the room's floor (roomFloor), and landsOnLedges, false for a toy that no
//   ledge holds,
// - elasticity, the bounce adjective, and friction(), the friction adjective in each update of the floor travel,
// - bounds(), the rectangle of the frame the toy shows about its place, as {left, top, right, bottom},
// - position(), its place, or nothing while it has none, drawRect(), its drawn rectangle in the room, and
//   place([x, y]), which moves it,
// - contact(), which plays a floor contact, rest(), which the motion calls when it ends, next(update, addVelocity),
//   which schedules the next step and keeps its push for a car bump, and draw(range) for (rand() >> 2) % range,
// - stacker(), a block's rules, if any, roll(vx, vy), a ball's frames, moved(speed) and bounced(), which tell a 3D toy
//   its speed after an update and that it met the floor. A body may leave these four out.
// A toy that the motion does not move keeps its place: no update is to come and rest() is not called. While an update
// is to come and the toy moves at 1 or faster, it carries data-moving, which keeps it out of the other toys' case.
export function startMotion(body, origin, dx, dy, fromRest = false) {
  const {toy, scene, horizons, materials, cell, width, height} = body;
  if (toy.dataset) {
    delete toy.dataset.fall;
    delete toy.dataset.moving;
  }
  if (!horizons?.length || !(cell > 0)) return;
  const rebound = Math.max(0, body.elasticity) / 100;
  const mass = Number(toy.dataset?.gravity ?? 50);
  const gravity = 6.5 * mass / 50;
  const roomBounds = [0, 0, width, height];
  const worldBounds = worldBoundsFor(toy, scene, width, height);
  // Both ledge checks require byte 0x3dd5 (VA 0x645741, 0x64642f). The pillow and car constructors clear it
  // (Sprite_Pill VA 0x6a584e, Red Toy Car RVA 0x121b).
  const ledges = body.landsOnLedges === false ? [] : body.ledges ?? [];
  const stacker = () => body.stacker?.();
  function horizon(x, {left, right}) {
    return floorUnder(body, x + left, x + right);
  }
  // A toy that moves out of the hand tells the room's block structures, which a moving sprite knocks apart
  // (Sprite_Block_X1::RunUpdate, VA 0x6168d0, web/babyz/blocks.mjs).
  function bump(rolling) {
    if (body.carBump) return body.carBump(vx, vy, rolling);
    if (!scene.querySelector?.("[data-block-structure]")) return;
    scene.dispatchEvent(new CustomEvent("babyz-block-bump", {detail: {toy, rect: body.drawRect(), vx, vy, rolling}}));
  }
  let [x, y] = origin;
  // The travelling chest caps speed at 15; the bathtub, high chair and Big Teddy Bear cap speed at 40
  // before the base update (BathTub RVA 0x1cb0, VA 0x62c3f7 and Big Teddy Bear RVA 0x12d0). Light toys
  // with mass (adjective 21) below 50 scale release speed by mass * 0.02, matching Petz Reframed.
  const heavy = toy.id === "bathtub" || body.highChair;
  const limit = toy.id === "babyz-chest" ? 15 : heavy || toy.dataset?.toyKind === "big-teddy-bear" ? 40 : 200;
  const rawSpeed = Math.hypot(dx, dy);
  const massScale = !fromRest && mass > 0 && mass < 50 ? mass * 0.02 : 1;
  const scale = rawSpeed > 0 ? Math.min(1, limit / rawSpeed) * massScale : 0;
  let vx = dx * scale;
  let vy = dy * scale;
  let remainderX = 0, remainderY = 0;
  // The case of the other toys leaves out a sprite that moves at 1 or faster (GetSpeed, VA 0x411190).
  function moving(speed) {
    if (toy.dataset && speed >= 1) toy.dataset.moving = "";
    else if (toy.dataset) delete toy.dataset.moving;
  }
  // AlpoSprite::AddVelocity adds the car's push to the current velocity. SetVelocity clears the
  // fractional travel at +0x4470 without restarting the fall, ledge slide or roll (VA 0x643620, 0x643379).
  function addVelocity(dx, dy) {
    vx += dx;
    vy += dy;
    remainderX = remainderY = 0;
    const speed = Math.hypot(vx, vy);
    moving(speed);
    body.moved?.(speed);
    return speed;
  }
  function next(update) {
    moving(Math.hypot(vx, vy));
    body.next(update, addVelocity);
  }
  function rest() {
    if (toy.dataset) delete toy.dataset.moving;
    body.rest();
  }
  // The drawn place, the depth toward the viewer and its step in each update, whether the toy falls in front of the
  // case (state 3), the ledge it lies on (state 2) and whether it met the floor or a ledge in the last update and in
  // the one before.
  let screenX = x, screenY = y, depth = 0, depthStep = 1, levitating = false, onLedge = null;
  let contactSound = false, streak = false;
  const roomCenterX = Math.trunc(width / 2);
  function screenCenter(x, y, rect) {
    return [Math.trunc(x + (rect.left + rect.right) / 2), Math.trunc(y + (rect.top + rect.bottom) / 2)];
  }
  const initialRect = body.bounds();
  const history = Array(5).fill(screenCenter(screenX, screenY, initialRect));
  // The case under the toy drawn at (atX, atY) while the toy falls in front of it (AlpoSprite::IsLevitatingOverCase,
  // VA 0x6449f7), or null. Only a toy that meets the floor (materials) has one on the pages.
  function caseInFront(atX, atY, {left, top, right, bottom}) {
    if (!materials) return null;
    const drawn = [atX + left, atY + top, atX + right, atY + bottom];
    const under = caseUnder(toy, scene, drawn);
    return overCase(under, drawn, height) ? under : null;
  }
  // The logical place of a toy drawn `depth` toward the viewer from it (VA 0x645b05-0x645bfc).
  function deepen({left, right}) {
    const ratio = depth * 2.7 / 450;
    const frameCenterX = Math.trunc((left + right) / 2);
    x = Math.trunc((x + frameCenterX + roomCenterX * ratio) / (1 + ratio)) - frameCenterX;
    y -= Math.trunc(depth * 2.7);
  }
  // A toy let go on the floor in front of the case falls in front of it (state 3): the depth that its height above the
  // floor and a third of its way down to the case's bottom give raises its logical place, and the depth grows as it
  // falls (VA 0x645990-0x645caa).
  function fallInFront(under, rect, floor) {
    levitating = true;
    depthStep = 1;
    depth = Math.trunc((y + rect.bottom - floor) / 2.7) + Math.trunc((under[3] - (y + rect.bottom)) / 3);
    deepen(rect);
    vx *= 0.4;
  }
  // The contact of the last update plays as the next one starts (field 0x442a, VA 0x6453d9-0x645402). The page plays
  // it once while the toy meets the floor or a ledge in one update after another.
  function contactPlays() {
    if (contactSound && !streak) body.contact();
    streak = contactSound;
    contactSound = false;
  }
  function clampRestingToRoom(rect) {
    const [restX, restY] = clipToBounds([x, y], rect, roomBounds);
    if (restX !== x || restY !== y) {
      [x, y] = [restX, restY];
      body.place([x, y]);
    }
  }
  // A loose toy that stops completely outside the visible room snaps to the near border and rolls
  // back toward an interior floor target at (1 - drag) * 70 + 2, matching AlpoSprite::DoDefaultPhysics.
  function recoverOffscreen(rect, drag) {
    const {left, top, right, bottom} = rect;
    if (toy?.id === "babyz-chest" || Math.abs(drag) >= 1) return false;
    if (x + right > 0 && x + left < width && y + top < height && y + bottom > 0) return false;
    onLedge = null;
    let minX = 150, maxX = width - 150, minY = horizon(x, rect) + 150, maxY = height - 150;
    if (maxX <= minX) {
      const expand = Math.trunc((minX - maxX + 2) / 2);
      minX -= expand;
      maxX += expand;
    }
    if (maxY <= minY) {
      const expand = Math.trunc((minY - maxY + 2) / 2);
      minY -= expand;
      maxY += expand;
    }
    const targetX = minX + body.draw(maxX - minX);
    const targetY = minY + body.draw(maxY - minY);
    const [cx, cy] = screenCenter(x, y, rect);
    const angle = Math.atan2(targetY - cy, targetX - cx);
    const speed = Math.max(0, (1 - drag) * 70 + 2);
    if (!(speed >= 1)) return false;
    if (x + right < 0) x = -right;
    if (x + left > width) x = width - left;
    if (y + top > height) y = height - top;
    if (y + bottom < 0) y = -bottom;
    [x, y] = clipToBounds([x, y], rect, worldBounds);
    body.place([x, y]);
    remainderX = remainderY = 0;
    vx = Math.cos(angle) * speed;
    vy = Math.sin(angle) * speed;
    return true;
  }
  function startRoll(immediate) {
    remainderX = remainderY = 0;
    function roll() {
      const drag = ((100 - body.friction()) | 0) / 100;
      const rect = body.bounds();
      const {left, top, right, bottom} = rect;
      const kept = body.position();
      if (kept) [x, y] = kept;
      if (y + bottom > height + 100 && vy >= 0) vy = -vy;
      if (x + right > width + 100 && vx > 0) vx = -vx;
      if (y + top < -100 && vy <= 0) vy = -vy;
      if (x + left < -100 && vx < 0) vx = -vx;
      const floorDistance = y + top - horizon(x, rect);
      if (floorDistance < 0 && vy < 0) vy = -vy;
      if (floorDistance > 0 && vy < 0) {
        let angle = Math.atan2(vy, vx);
        if (angle > -Math.PI + 0.15 && angle < -0.15) {
          const speed = Math.hypot(vx, vy);
          const turn = (Math.abs(vy) / 700 + 13 / (floorDistance + 10)) * Math.sin(-angle);
          angle += angle < -Math.PI / 2 ? -turn : turn;
          vx = Math.cos(angle) * speed;
          vy = Math.sin(angle) * speed;
        }
      }
      remainderX += vx - Math.trunc(vx);
      remainderY += vy - Math.trunc(vy);
      const carryX = Math.trunc(remainderX), carryY = Math.trunc(remainderY);
      remainderX -= carryX;
      remainderY -= carryY;
      const nextX = x + Math.trunc(vx) + carryX, nextY = y + Math.trunc(vy) + carryY;
      [x, y] = clipToBounds([nextX, nextY], rect, worldBounds);
      body.place([x, y]);
      if (Math.hypot(vx, vy) < 1) {
        if (recoverOffscreen(rect, drag)) {
          body.moved?.(Math.hypot(vx, vy));
          body.roll?.(vx, vy);
          next(roll);
          return;
        }
        clampRestingToRoom(rect);
        body.roll?.(0, 0);
        // A toy that stops on the floor in front of the case is let go again where it lies and falls in front of it
        // in the same update (VA 0x648983-0x6489aa, 0x6453d9-0x6455af).
        const under = y + bottom > horizon(x, rect) && caseInFront(x, y, rect);
        if (under) {
          [screenX, screenY] = [x, y];
          vx = vy = 0;
          contactSound = streak = false;
          history.fill(screenCenter(x, y, rect));
          fallInFront(under, rect, horizon(x, rect));
          step();
          return;
        }
        stacker()?.landed();
        body.carBump?.(vx, vy, true);
        rest();
        return;
      }
      bump(true);
      vx *= drag;
      vy *= drag;
      // A block that rolls slower than 7.5 stops on the first face it shows (Sprite_Block_X1::RunUpdate).
      if (stacker()?.settle(Math.hypot(vx, vy))) vx = vy = 0;
      body.moved?.(Math.hypot(vx, vy));
      body.roll?.(vx, vy);
      next(roll);
    }
    if (immediate) roll();
    else next(roll);
  }
  // State 2 moves a toy along the ledge it lies on by its speed across, keeps its bottom on the ledge's bottom and
  // slows it by half the friction factor in each update (VA 0x646121-0x646231). Once its whole rectangle clears
  // either end of the ledge it drops back into airborne flight.
  function slide() {
    contactPlays();
    const rect = body.bounds();
    const kept = body.position();
    if (kept) [x, y] = kept;
    [x, y] = clipToBounds([x + Math.trunc(vx), onLedge[3] - rect.bottom], rect, worldBounds);
    body.place([x, y]);
    if (x + rect.right <= onLedge[0] || x + rect.left >= onLedge[2]) {
      onLedge = null;
      [screenX, screenY] = [x, y];
      vy = 0;
      bump(false);
      body.moved?.(Math.hypot(vx, vy));
      body.roll?.(vx, vy);
      next(step);
      return;
    }
    if (Math.hypot(vx, vy) < 1) {
      const floorDrag = ((100 - body.friction()) | 0) / 100;
      if (recoverOffscreen(rect, floorDrag)) {
        body.moved?.(Math.hypot(vx, vy));
        body.roll?.(vx, vy);
        next(roll);
        return;
      }
      clampRestingToRoom(rect);
      body.roll?.(0, 0);
      stacker()?.landed();
      rest();
      return;
    }
    bump(false);
    const drag = ((100 - body.friction()) | 0) / 100 * 0.5;
    vx *= drag;
    vy *= drag;
    body.moved?.(Math.hypot(vx, vy));
    body.roll?.(vx, vy);
    next(slide);
  }
  function step() {
    contactPlays();
    if (heavy) {
      const limit = Math.min(1, 40 / Math.hypot(vx, vy));
      vx *= limit;
      vy *= limit;
    }
    const rect = body.bounds();
    const {left, top, right, bottom} = rect;
    // A filmstrip change can clip the displayed rectangle between physics ticks.
    const kept = body.position();
    if (kept) [screenX, screenY] = kept;
    const frameCenterX = Math.trunc((left + right) / 2);
    const floor = horizon(screenX, rect);
    depth += depthStep;
    if (depth < 0) {
      depth = 0;
      depthStep = 1;
    }
    // The first ledge whose top the toy lies above, past either end by a third of its width at most, and whether its
    // drawn rectangle lies above that top too (VA 0x64642f-0x6465a1).
    const third = Math.trunc((right - left) / 3);
    const ledge = ledges.find(([l, t, r]) => x + left > l - third && x + right < r + third && y + bottom <= t);
    const aboveLedge = ledge && screenY + bottom <= ledge[1];
    // The case is the one under the toy as the update starts (VA 0x644e3c-0x645151).
    let under;
    const inFront = () => (under ??= caseInFront(screenX, screenY, rect) ?? false);
    contactSound = materials && y + bottom >= floor && vy >= 0;
    if (contactSound && vy < 15) {
      // A toy that meets the floor softly in front of the case falls in front of it from its drawn place, in the same
      // update (VA 0x6467a9-0x646b23).
      if (!levitating && inFront()) {
        levitating = true;
        [x, y] = [screenX, screenY];
        depth = Math.trunc((y + bottom - floor) / 2.7) + Math.trunc((under[3] - (y + top)) / 4);
        deepen(rect);
        step();
        return;
      }
      levitating = false;
      if (toy.dataset) delete toy.dataset.fall;
      x = screenX;
      y = screenY;
      const [cx, cy] = screenCenter(x, y, rect);
      [vx, vy] = landingRollVelocity(cx, cy, history, Math.hypot(vx, vy));
      body.contact();
      startRoll(true);
      return;
    }
    // A hard contact bounces the toy unless it falls in front of the case (VA 0x6470d5-0x647140).
    // AlpoSprite::RunAlways clears GetBounced before each update, so only actual bounces mark it.
    const bounced = contactSound && !inFront();
    if (bounced) {
      body.bounced?.();
      // AlpoSprite::DoDefaultPhysics lets a block set its own velocity at a bounce (FixBounce, slot +0x2ac,
      // VA 0x644b0c, 0x619efe).
      if (stacker()) [vx, vy] = stacker().bounce();
      const [cx, cy] = screenCenter(screenX, screenY, rect);
      const material = materialAt(materials, cell, cx, cy);
      const surfaceFactor = ["1", "2", "5"].includes(material) ? 0.5 : 1;
      vy = (-vy * 0.97 + gravity) * rebound * surfaceFactor;
    } else {
      vy = vy * 0.97 + gravity;
    }
    if ((x + right > width + 100 && vx > 0) || (x + left < -100 && vx < 0)) vx = -vx;
    const nextX = x + Math.trunc(vx), nextY = y + Math.trunc(vy);
    x = nextX;
    // The floor holds the toy unless it falls in front of the case (VA 0x6475a7-0x647653).
    y = !levitating && nextY + bottom >= floor ? floor + 1 - bottom : nextY;
    const shiftX = Math.trunc(depth * (x + frameCenterX - roomCenterX) / 450);
    const projectedX = x + Math.trunc(shiftX * 2.7);
    let projectedY = y + Math.trunc(depth * 2.7);
    // A toy drawn down onto the top of the ledge below it bounces up at 0.7 of its speed, drawn a little above the
    // ledge's bottom, and stays on the ledge when that leaves it slower than 12 (VA 0x6479fa-0x647d06).
    const middle = Math.trunc((2 * projectedX + left + right) / 2);
    if (aboveLedge && materials && projectedY + bottom >= ledge[1] && middle > ledge[0] && middle < ledge[2] &&
        !inFront()) {
      vx *= 0.7;
      vy *= -0.7;
      const low = Math.max(ledge[3], ledge[1] + 4);
      projectedY += low - (projectedY + bottom) - body.draw(Math.trunc((low - ledge[1]) / 4));
      contactSound = true;
      body.bounced?.();
      if (Math.hypot(vx, vy) < 12) {
        onLedge = [ledge[0], ledge[1], ledge[2], low];
        levitating = false;
        depth = depthStep = 0;
        [x, y] = [projectedX, projectedY];
      }
    }
    [screenX, screenY] = clipToBounds([projectedX, projectedY], rect, worldBounds);
    body.place([screenX, screenY]);
    body.moved?.(Math.hypot(vx, vy));
    // The room orders a toy in the air by the ground below it and one on a ledge by its own bottom
    // (AlpoSprite::GetAddH, VA 0x644962, web/babyz/draw-order.mjs).
    if (toy.dataset && onLedge) delete toy.dataset.fall;
    else if (toy.dataset) toy.dataset.fall = String(Math.max(0, floor - y - bottom));
    // A toy that falls in front of the case knocks no block (state 3, Sprite_Block_X1::RunUpdate).
    if (!levitating) bump(false);
    if (bounced) {
      history.pop();
      history.unshift(screenCenter(screenX, screenY, rect));
    }
    // ClipToPlaypen confines the drawn rectangle without cancelling the airborne update.
    if (onLedge) {
      body.roll?.(vx, vy);
      next(slide);
    } else if (materials || nextY + bottom < floor) {
      body.roll?.(vx, vy);
      next(step);
    } else {
      if (toy.dataset) delete toy.dataset.fall;
      [screenX, screenY] = clipToBounds([screenX, screenY], rect, roomBounds);
      body.place([screenX, screenY]);
      body.roll?.(0, 0);
      stacker()?.landed();
      rest();
      if (contactSound) body.next(() => body.contact());
    }
  }
  const {left, right, bottom} = initialRect;
  const initialFloor = horizon(x, initialRect);
  if (y + bottom >= initialFloor) {
    if (!materials) return;
    const under = caseInFront(x, y, initialRect);
    if (under) fallInFront(under, initialRect, initialFloor);
    else {
      if (dy >= 0) {
        if (dx || dy) startRoll(false);
        return;
      }
      vx *= 0.4;
      if (Math.hypot(vx, vy) < 2) {
        startRoll(false);
        return;
      }
      depth = Math.trunc((y + bottom - initialFloor) / 2.7);
      depthStep = -1;
      deepen(initialRect);
    }
  } else if (fromRest) {
    // An unsupported rest resumes flight directly. Only a release snaps to a nearby ledge.
    return next(step);
  } else if (Math.hypot(vx, vy) < 15 && caseInFront(x, y, initialRect)) {
    // A toy let go slowly in the air in front of the case falls in front of it (VA 0x6456f3-0x64571a).
    levitating = true;
  } else if (Math.hypot(vx, vy) < 15) {
    // A toy let go gently in the air slower than 15 lies on the first ledge that its bottom is near, 27 above the
    // ledge's top to 15 below its bottom, past either end by a quarter of its width at most, matching Petz Reframed.
    const quarter = Math.trunc((right - left) / 4);
    onLedge = ledges.find(([l, t, r, b]) => x + left > l - quarter && x + right < r + quarter &&
      y + bottom < b + 15 && y + bottom > t - 27) ?? null;
  }
  next(onLedge ? slide : step);
}

// The three rotations of a 3D toy, {rotationYZ, yaw, roll} from `rotation`, as ToySprite3D's Toss and Rest move them
// (babyz/kitchen.md#the-fall-of-the-kitchens-toys). Each has the default aim rate that ScriptSprite::InitScriptSprite
// gives the fudgers at fields 0x1d0, 0x288 and 0x340 (VA 0x4d0f50-0x4d1043). `resting(gentle)` answers GetRestingX,
// GetRestingY and GetRestingZ, and `freeAim` names the rotations that the toy's own RunUpdate aims at 0 while nothing
// holds it and it is slower than 20. `draw(range)` draws as (rand() >> 2) % range.
export function toyTurns({rotation, resting, freeAim = []}, draw) {
  const angles = {...rotation};
  const fudgers = Object.fromEntries(Object.entries(angles).map(([key, value]) =>
    [key, {mode: "none", target: value, velocity: 0, drift: 0}]));
  return {
    angles,
    rest(gentle) {
      // ToySprite3D::Rest aims the three rotations at the toy's resting ones with SetXYZRotation (VA 0x67d3bf,
      // 0x4d65de).
      for (const [key, value] of Object.entries(resting(gentle))) aimRoll(fudgers[key], value);
    },
    toss() {
      // ToySprite3D::Toss spins the roll by 16 to 31 units each update, either way (VA 0x67d344).
      const way = draw(2) ? 1 : -1;
      driftRoll(fudgers.roll, (16 + draw(16)) * way);
    },
    step(speed) {
      // The toy's own RunUpdate sets its aims after ToySprite3D's, and the fudgers move once in each update. The answer
      // tells whether a rotation changed.
      if (speed < 20) for (const key of freeAim) aimRoll(fudgers[key], 0);
      let changed = false;
      for (const [key, fudger] of Object.entries(fudgers)) {
        const next = updateRoll(fudger, angles[key]);
        changed ||= next !== angles[key];
        angles[key] = next;
      }
      return changed;
    },
    // A turn of 256 units is no turn.
    still: () => Object.entries(fudgers).every(([key, {mode, velocity, target}]) =>
      mode === "none" || (mode === "aim" && velocity === 0 && (angles[key] - target) % 256 === 0)),
  };
}

// A ZIP with room settings replaces the house before the old page finishes closing.
const roomsRestored = doc => doc?.getElementById?.("babyz-storage")?.dataset?.roomsRestored === "true";

const within = ([x, y], [left, top, right, bottom]) => x >= left && x < right && y >= top && y < bottom;

// HandleUserTugging (0x55b0f9) tests the baby's control sprite, including a Spoon or Milk Bottle.
// The hand is reserved, but the baby moves the toy until the tenth update gives it to the player.
function bindTug(toy, hit, handPoint, drawRect, gone, take) {
  let tug = null;
  function inside(event) {
    const at = handPoint(event);
    return at && within(at, drawRect());
  }
  function start(event) {
    if (tug || !inside(event)) return;
    hit.setPointerCapture(event.pointerId);
    toy.dataset.held = "true";
    tug = {press: event, count: 0, moved: false};
  }
  function move(event) {
    if (!tug || event.pointerId !== tug.press.pointerId) return false;
    tug.press = event;
    tug.moved = true;
    return true;
  }
  function end(event, keepCapture = false) {
    if (!tug || (event && event.pointerId !== tug.press.pointerId)) return;
    const {pointerId} = tug.press;
    tug = null;
    delete toy.dataset.held;
    if (!keepCapture && hit.hasPointerCapture?.(pointerId)) hit.releasePointerCapture(pointerId);
  }
  toy.addEventListener("babyz-toy-tug", ({detail}) => {
    if (!tug || detail.actor !== toy.dataset.babyHolder) return;
    if (detail.cancel || gone()) return end();
    // The browser cannot move the pointer. Follow the grip until the player moves it.
    // Outside the rectangle the count pauses while the button stays down.
    if (tug.moved && !inside(tug.press)) return;
    tug.moved = false;
    if (++tug.count < 10) return;
    const {press} = tug;
    end(null, true);
    if (take(press)) detail.taken = true;
  });
  return {start, move, end};
}

// The Kitchen's Milk Bottle, Spoon and foods are bound by their own modules and fall, rebound and roll by the same
// physics (babyz/kitchen.md#the-fall-of-the-kitchens-toys). Such a module asks for a motion with a babyz-toy-motion
// event on the document, whose detail gives
// - toy, which lies where the motion starts, scene, width and height, as startMotion's body does,
// - dx and dy, the hand's last move,
// - elasticity, and friction() for a toy that keeps one friction. The bottle and the Spoon are 3D toys, whose friction
//   this listener sets as they move,
// - bounds(), contact() and rest(), as the body does,
// - for a 3D toy whose turns the page draws, rotation, resting(gentle) and freeAim, as toyTurns takes them, and
//   turn(angles, moving), which draws the toy at `angles` and keeps the middle of its drawn rectangle while it is
//   `moving` and the bottom of that rectangle once it lies still. The listener goes on turning the toy after the motion
//   ends until each rotation has reached its aim, and calls rest() then.
// When an update is to come the listener gives the detail `stop`, which holds the motion as a grab does, and `resume`,
// which lets a held motion go on. While the toy moves, a car can also add to its velocity through addVelocity.
export function bindToyMotion(doc, clock = globalThis) {
  // A bottle, Spoon, jar or bowl can change rooms. Share the destination's floor across its resting
  // toys and use the draw order's existing updates, including for copies made after the room opened.
  for (const scene of doc.querySelectorAll?.(".scene") ?? []) {
    let floor;
    scene.babyzNeedsFall = (toy, rect, behind) => {
      const {held, babyHolder, chairSlot, chestSlot, cribX, gravity} = toy.dataset;
      if (held || babyHolder || chairSlot !== undefined || chestSlot !== undefined || cribX !== undefined ||
          Number(gravity) === 0) return false;
      floor ??= roomFloor(scene);
      return needsFall({...floor, toy, height: toy.ownerSVGElement.viewBox.baseVal.height}, rect, behind);
    };
  }
  // The Kitchen modules own the rectangle that captures the pointer and the grab after a tug.
  // Copies can appear in any room after this listener starts. Bind each on its first tug.
  const tugs = new WeakMap();
  doc.addEventListener("babyz-utensil-tug", ({detail: {toy, hit, event, point, take}}) => {
    if (!tugs.has(toy)) {
      const tug = bindTug(toy, hit, point, () => shownRect(toy), () => toy.closest("[hidden]"), take);
      hit.addEventListener("pointermove", tug.move);
      for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) hit.addEventListener(type, tug.end);
      tugs.set(toy, tug);
    }
    tugs.get(toy).start(event);
  });
  // The motions under way, each as the function that runs its next update, and the 3D toys that have bounced.
  const moving = new Set(), bouncedToys = new WeakSet();
  const draw = range => (Math.floor((clock.Math ?? Math).random() * 32768) >> 2) % range;
  doc.addEventListener("babyz-toy-motion", ({detail}) => {
    const {toy, scene, dx, dy} = detail;
    const timers = scene.babyzTimers ?? clock;
    let timer = null, waiting = null;
    function run(closing = false) {
      timers.clearTimeout(timer);
      moving.delete(run);
      const update = waiting;
      waiting = null;
      // A flight without gravity need never end. Keep the current place on exit.
      if (closing && Number(toy.dataset?.gravity) === 0) {
        delete toy.dataset.moving;
        detail.rest();
        return;
      }
      if (!roomsRestored(doc) && !detail.checkHit?.()) update();
    }
    function next(update, addVelocity) {
      waiting = update;
      detail.addVelocity = addVelocity;
      moving.add(run);
      timer = timers.setTimeout(run, 30);
    }
    // The travelling chest sorts as one view but moves the active design inside it.
    const position = detail.position ?? (() => /^translate\((\S+) (\S+)\)$/.exec(toy.getAttribute("transform")).slice(1).map(Number));
    // A portion can stick to rows 10 or 11 between moves, including on the update it comes to rest.
    // Those rows use the same full-rectangle coverage test as a mounted clock (0x626e9e–0x627280).
    if (detail.collide) detail.checkHit = () => detail.collide(position(), onWall);
    // ToySprite3D::RunClicksDropped rests a toy let go at a speed of 30 or less and tosses a faster one (VA
    // 0x67b00a-0x67b02c). After the physics of each update ToySprite3D::RunUpdate rests a tossed toy that has slowed to
    // 30 and tosses a faster one that has bounced (VA 0x67ac1e-0x67ac8c). Rest sets friction 40 and Toss friction 3 (VA
    // 0x67d3bf, 0x67d344), as for the Rattle.
    const turns = detail.turn ? toyTurns(detail, draw) : null;
    let friction;
    function rest(gentle) {
      friction = 40;
      turns?.rest(gentle);
    }
    function toss() {
      friction = 3;
      turns?.toss();
    }
    // A fall from rest keeps the toy's current turns. No new hand release calls Rest or Toss.
    if (detail.fromRest) friction = 40;
    else if (Math.hypot(dx, dy) <= 30) rest(true);
    else toss();
    function turn(speed, moving) {
      if (turns?.step(speed)) detail.turn({...turns.angles}, moving);
    }
    // The toy comes to rest once its turns have ended too.
    function settle() {
      turn(0, false);
      if (turns.still()) detail.rest();
      else next(settle);
    }
    bouncedToys.delete(toy);
    const tossed = {
      friction: () => friction,
      bounced: () => bouncedToys.add(toy),
      moved(speed) {
        const didBounce = bouncedToys.delete(toy);
        if (speed <= 30) {
          if (friction === 3) rest(false);
        } else if (didBounce) toss();
        turn(speed, true);
      },
    };
    startMotion({
      ...tossed, ...detail, ...roomFloor(scene), position, next, draw,
      // A high chair also moves its seat and the three tray places.
      place: detail.place ?? (([x, y]) => toy.setAttribute("transform", `translate(${x} ${y})`)),
      drawRect() {
        const [x, y] = position(), {left, top, right, bottom} = detail.bounds();
        return [x + left, y + top, x + right, y + bottom];
      },
      rest() {
        if (turns && !turns.still()) next(settle);
        else detail.rest();
      },
    }, position(), dx, dy, detail.fromRest);
    if (!waiting) return;
    detail.stop = () => {
      timers.clearTimeout(timer);
      moving.delete(run);
      delete toy.dataset?.moving;
    };
    detail.resume = () => next(waiting, detail.addVelocity);
  });
  // A page that closes runs each motion to its end at once, so the Kitchen keeps the place where the toy comes to rest.
  clock.addEventListener?.("pagehide", () => {
    for (const toy of doc.querySelectorAll?.('[data-held="true"]') ?? []) tugs.get(toy)?.end();
    if (roomsRestored(doc)) return;
    for (const run of [...moving]) while (moving.has(run)) run(true);
  });
}

// Sprite_BathTub_X1::SloshToyUpAndDown (BathTub RVA 0x2da0). A toy slows as it approaches
// either crest. From four pixels out, each update has a 5 percent chance to send it back.
function sloshToy(float, draw) {
  const {offset, up} = float, distance = Math.abs(offset);
  const outward = up ? offset >= 0 : offset <= 0;
  if (outward && distance >= 4) {
    if (draw(100) < 5) float.up = !up;
    return;
  }
  const step = distance < 2.5 ? 0.5 : (5 - distance) * 0.2;
  float.offset += up ? step : -step;
}

// A travelling first-fill toy can also be the model for copies from its original shelf.
const toyHomes = new WeakMap();
// A restored first-fill toy can still supply fresh copies with the original motion settings.
const stockMotion = new WeakMap();
// A box can keep a different kind of item above its usual supply. Copies from another room may bind first.
const boxContents = new WeakMap(), waitingForBox = new WeakMap();
// Toys saved inside a Surprise Box wait until all copies are restored to reattach cleanly.
const waitingForSurprise = new WeakMap();

// The room prefix "clothes-closet-" also occurs on the cabinet's original models.
const isClosetCopy = toy => /-closet-\d+$/.test(toy.id);
// A cabinet can copy a visible toy. Only the toy in the room keeps its first-fill size.
// Both rubber balls and the Ducky draw at RVA 0x1120, the Rattle at RVA 0x11a9.
const variableSizes = {"duo-ball": 35, "star-ball": 40, rattle: 40, "amoeba-rattle": 40, "polka-dot-rattle": 40,
                       ducky: 35, rag: 10, "toy-car": 35, "blue-brush": 40, block: 35,
                       "medicine-dropper": 55, "stuffed-man": 35};

// InitToyExtraCode assigns these attributes in order after size. A row gives
// the index, lower bound and number of possible values (11 unless specified).
// See babyz/toys.md. The 4-value saves for the Drum and its peers keep the
// same order: mass, chew, softness, fuzz. Motion has its own save fields.
const hardToy = [[9, 60], [10, 60, 5], [19, 50], [23, 15], [24, 20], [26, 50]];
const chewToy = [[9, 35], [10, 28, 5], [11, 65], [19, 90], [23, 15], [24, 35], [26, 15]];
const plushToy = [[9, 65], [10, 28, 5], [11, 65], [19, 90], [23, 55], [24, 55], [26, 25]];
const clothToy = [[9, 4], [10, 80, 5], [19, 90], [23, 80], [24, 40], [26, 10]];
const pillowToy = [[9, 35], [10, 30, 5], [19, 75], [23, 90], [24, 15], [26, 15]];
const dropperToy = [[9, 55], [10, 40, 1], [11, 90], [19, 90], [20, 75], [26, 75], [14, 90]];
const smallDoll = [...dropperToy, [23, 90]];
const rattleToy = [[9, 55], [10, 40, 1], [11, 70], [19, 90], [20, 75], [26, 45]];
const surpriseToy = [[9, 55], [10, 25, 1], [19, 50], [23, 15], [24, 20], [26, 20, 1]];
const rubberBall = [[11, 45], [19, 55], [23, 15], [25, 90], [26, 90], [27, 15], [36, 50]];
const looseTreat = [[9, 5], [10, 28, 5], [11, 90], [13, 90], [23, 15], [26, 15]];
const treatBox = [[9, 55], [10, 28, 5], [11, 90], [19, 15], [26, 5]];
const heavyToy = [[9, 90], [10, 28, 5], [26, 15]];
const toyRolls = {
  drum: hardToy, train: hardToy, plane: hardToy, "block-bucket": hardToy, intercom: hardToy,
  "medicine-bottle": hardToy, thermometer: hardToy,
  ducky: chewToy, "stuffed-man": chewToy, "catz-plush": plushToy, "dogz-plush": plushToy,
  rag: clothToy, towel: clothToy, sponge: clothToy, "white-pillow": pillowToy, "blue-pillow": pillowToy,
  "medicine-dropper": dropperToy, "clown-doll": smallDoll, "pink-rag-doll": smallDoll,
  "brown-rag-doll": smallDoll, "teddy-bear": smallDoll, "panda-bear": smallDoll,
  piggy: smallDoll, "santa-doll": smallDoll, "witch-doll": smallDoll,
  "big-teddy-bear": [[9, 100, 1], [10, 100, 1], [11, 90], [19, 90], [20, 75], [26, 0, 1], [14, 90]],
  "star-ball": [[9, 40], ...rubberBall], "duo-ball": [[9, 35], ...rubberBall],
  "beach-ball": [[9, 15], [10, 10, 1], [19, 45], [23, 45], [25, 90], [26, 90], [27, 90], [36, 90]],
  rattle: rattleToy, "amoeba-rattle": rattleToy, "polka-dot-rattle": rattleToy,
  "surprise-box": surpriseToy, "surprise-lid": surpriseToy,
  "toy-car": [[9, 35], [10, 30, 5], [26, 25], [33, 75]],
  "blue-brush": [[9, 55], [10, 29, 5], [19, 15], [23, 15], [24, 15], [26, 15], [30, 90], [32, 90]],
  block: [[9, 35], [10, 28, 5], [19, 90], [23, 15], [24, 35], [26, 35]],
  firetruck: [[9, 35], [10, 28, 5], [19, 90], [23, 15], [24, 35], [26, 15]],
  cookie: looseTreat, cracker: looseTreat, "cookie-jar": treatBox, "cracker-box": treatBox,
  "watering-can": heavyToy, "cuckoo-clock": heavyToy,
};

function rollToyTraits(rolls, stored, draw) {
  const old = Array.isArray(stored.adjectives) ? stored.adjectives : [];
  const adjectives = [];
  let friction, elasticity;
  for (const [index, low, count = 11] of rolls) {
    const previous = index === 10 ? stored.friction : index === 26 ? stored.elasticity :
      old[old.length === 39 ? index : adjectives.length];
    const value = Number.isInteger(previous) && previous >= low && previous < low + count ? previous :
      count === 1 ? low : low + draw(count);
    if (index === 10) friction = value;
    else if (index === 26) elasticity = value;
    else adjectives.push(value);
  }
  // Only the two rubber balls choose friction separately, after the other draws.
  if (friction === undefined) {
    if ([1, 2, 33, 99].includes(stored.friction)) friction = stored.friction;
    else {
      const roll = draw(100);
      friction = roll < 2 ? 1 : roll < 4 ? 33 : roll === 4 ? 99 : 1 + draw(2);
    }
  }
  return {friction, elasticity, adjectives};
}

export function bindNurseryToy(toy, clock = globalThis, startingScene) {
  if (!toy) return;
  const svg = toy.ownerSVGElement;
  const home = toy.closest(".scene");
  const roomTimers = home.babyzTimers?.forToy();
  const timers = roomTimers ?? clock;
  let scene = home;
  const kind = toy.dataset?.toyKind ?? toy.id;
  // The tub is a room fixture. Its Back group serves for rest, grab and release (BathTub RVA 0x1fa0, 0x1ff0).
  const bathtub = kind === "bathtub";
  // The Rubber Duo Ball is a Sprite_Ball as the Rubber Star Ball is (babyz/toys.md#the-rubber-duo-ball), and so is the
  // Beach Ball, with its own update and release (babyz/toys.md#the-beach-ball).
  const beach = kind === "beach-ball";
  const petzBeach = beach && toy.dataset?.petzBeach === "true";
  const ball = kind === "star-ball" || kind === "duo-ball" || beach;
  // The Floor Piano plays its keys under the hand, which takes it only by its top (babyz/toys.md#the-floor-piano).
  const piano = kind === "floor-piano";
  // The Drum beats under a press on its top, and the hand takes it only by its lower part (babyz/toys.md#the-drum).
  const drum = kind === "drum";
  // The Nursery's five picture books share Sprite_Picture_Book_Base (babyz/toys.md#the-picture-books).
  const book = toy.dataset?.pictureBook !== undefined;
  // The ball, the Firetruck, the Floor Piano, the Drum, the Train and the Plane keep ToySprite's grab and release
  // handlers, and the Intercom has its own (babyz/toys.md#the-hand-and-a-toy).
  const trainOrPlane = kind === "train" || kind === "plane";
  const petzPlane = kind === "plane" && toy.dataset?.petzPlane === "true";
  // The Block Bucket is a ToySprite with ToySprite's grab, release and rest and the Drum's hold anchor. It keeps a
  // block inside, which a press on the 35 rows below its top takes out (babyz/toys.md#the-block-bucket).
  const bucket = kind === "block-bucket";
  // A block is a Sprite_Block_X1 of the bucket's Block.toy, with its own grab, the Drum's hold anchor and ToySprite's
  // release, whose groups its filmstrip does not hold. Its rules run in web/babyz/blocks.mjs
  // (babyz/toys.md#the-blocks).
  const block = kind === "block";
  // The Rubber Ducky is a Sprite_Chew, whose slots are ToySprite's but for SetUsed (babyz/toys.md#the-rubber-ducky).
  const ducky = kind === "ducky";
  const stuffed = kind === "stuffed-man";
  // The Dogz and Catz Plush are Sprite_Chews too, with their own update and foley
  // (babyz/toys.md#the-dogz-and-catz-plush).
  const plush = Object.hasOwn(PLUSH_QUIET, kind);
  // The Sponge keeps ToySprite's grab, release and rest, with its own hold anchor and foley. Its update scrubs only
  // food stains in the Kitchen (babyz/toys.md#the-sponge).
  const sponge = kind === "sponge";
  // The Rag keeps ToySprite's release and rest, and its own grab does ToySprite's twice. It has the Sponge's hold
  // anchor and foley, and its update scrubs a baby it overlaps in the hand (babyz/toys.md#the-rag).
  const rag = kind === "rag" || kind === "towel";
  // The Towel has the Rag's code with a hold anchor of its own (babyz/toys.md#the-towel).
  const towel = kind === "towel";
  // The Blue Brush is a Sprite_Brus, with ToySprite's grab, release and rest and AlpoSprite's hold anchor. Its update
  // strokes the top of a baby's head in the hand (babyz/toys.md#the-blue-brush).
  const brush = kind === "blue-brush";
  // The Thermometer's own grab shows its Off group, and its release and rest DroppedA and RestingA. Its update reads
  // the illness of a baby whose head it is held over (thermometerTick).
  const thermometer = kind === "thermometer";
  // The Medicine Bottle's own grab, release and rest show its CapOn groups while it holds its dropper and its CapOff
  // groups once a press on its upper part has given the hand the dropper (babyz/toys.md#the-medicine-bottle).
  const bottle = kind === "medicine-bottle";
  // The Medicine Dropper is a Sprite_Dropper, a 3D toy with ToySprite3D's grab, AlpoSprite's physics and a release of
  // its own, which puts it back into a bottle. The page draws it unturned, with a frame for its dose and one without
  // (babyz/toys.md#the-medicine-dropper).
  const dropper = kind === "medicine-dropper";
  // The Cracker Box is a Sprite_TBox, a toy that keeps a treat inside, with ToySprite's grab, release and rest and its
  // own hold anchor and foley. A treat is a Sprite_Trea of the box's module with ToySprite's slots but for its hold
  // anchor (babyz/toys.md#the-cracker-box-and-the-cookie-jar).
  const treatKind = BOX_TREATS[kind];
  const box = treatKind !== undefined;
  const treat = Object.values(BOX_TREATS).includes(kind);
  // The Cookie Jar is a Sprite_TBox too, with a lid that its own clicks open and shut
  // (babyz/toys.md#the-cracker-box-and-the-cookie-jar).
  const jar = kind === "cookie-jar";
  // A garment that a closet or the baby gives the hand is a Sprite_Clot_Flat of its module, a diaper's class
  // Sprite_Clot_Diaper among them, with ToySprite's grab, release and rest. A dirty diaper shows its Dirty groups in
  // place of the A groups (Sprite_Clot_Diaper::RunClicksGrabbed and RunClicksDropped, VA 0x6abe7b, 0x6abeb5,
  // babyz/clothing.md#a-garment-in-the-hand). Every garment has the same initializer and the same foley.
  const garment = toy.dataset?.garment !== undefined;
  const dirtyDiaper = garment && kind.startsWith("dirty-");
  // An added garment is a Sprite_Clot_More, a 3D toy without pictures of its own, which the page draws as it turns
  // (garmentFrame).
  const modelled = garment && toy.dataset.model !== undefined;
  const foley = garment ? "garment" : kind;
  // The White and Blue Pillow are Sprite_Pills, with ToySprite's grab and release, and their own rest, update and drop
  // test (babyz/toys.md#the-white-and-blue-pillow).
  const pillow = kind === "white-pillow" || kind === "blue-pillow";
  // The Yellow, Red and Blue Picture Frame are Sprite_Picts, with ToySprite's grab, AlpoSprite's hold anchor and
  // physics, and their own release and rest. A frame let go in a room without a wall region falls as ToySprite's toys
  // do (babyz/toys.md#the-yellow-red-and-blue-picture-frame).
  const pictureFrame = kind.endsWith("-picture-frame");
  const wallFrame = pictureFrame && toy.dataset.wallFrame !== undefined;
  let photo = null, picture = null, inset = wallFrame ? toy.querySelector("[data-picture-inset]") : null;
  // The Nursery's fitted frame starts on the wall. Camera and closet copies start on RestingA,
  // also when reading their older records which only kept a position and optional photograph.
  const floorFrame = wallFrame && !inset;
  // The Cuckoo Clock is a Sprite_Cloc, with ToySprite's grab, AlpoSprite's hold anchor and physics, and its own
  // release and rest: let go on a wall it hangs there, and elsewhere it falls. Its update, which swings its pendulum,
  // draws its hands and sends the cuckoo out, runs in web/babyz/cuckoo-clock.mjs (babyz/toys.md#the-cuckoo-clock).
  const cuckoo = kind === "cuckoo-clock";
  const wallToy = cuckoo || wallFrame;
  // Kitchen letters have two resting frames and a single hold anchor, as the clock does (babyz/kitchen.md).
  const magnet = kind === "kitchen-magnet";
  const attached = magnet && toy.dataset.magnet !== "loose";
  // The Red Toy Car is a ToySprite with its own grab, release, update and foley, whose groups each come in four
  // headings. Its update drives it, which web/babyz/toy-car.mjs runs (babyz/toys.md#the-red-toy-car).
  const car = kind === "toy-car";
  // The Watering Can is a Sprite_WCan, with ToySprite's grab, release and rest and AlpoSprite's hold anchor. Its update
  // pours while the hand holds it over a sprite of the room (babyz/toys.md#the-watering-can).
  const can = kind === "watering-can";
  // A seed box is a Sprite_SBox, a toy that keeps one seed inside, with ToySprite's grab, release and rest and
  // AlpoSprite's hold anchor. A seed is a Sprite_Seed of the box's module, with its own grab, release, rest and update
  // (babyz/toys.md#the-seed-boxes-and-their-seeds).
  const seedKind = BOX_SEEDS[kind];
  const seedBox = seedKind !== undefined;
  const seed = Object.values(BOX_SEEDS).includes(kind);
  const petzSeed = seed && toy.dataset?.petzSeed === "true";
  // The Bubble Machine is a ToySprite with ToySprite's grab, release and rest and AlpoSprite's hold anchor. Its own
  // update blows bubbles, which web/babyz/bubbles.mjs runs (babyz/toys.md#the-bubble-machine).
  const machine = kind === "bubble-machine";
  // The Flowers' bowl is a Sprite_Bowl_F1, with AlpoSprite's hold anchor and foley. Sprite_Bowl's grab, release, rest
  // and use name groups that its filmstrip does not hold, so only its own update changes its frame: it pushes GrabbedA
  // whenever no frame is to come while the hand holds the bowl (babyz/toys.md#the-flowers-and-the-butterflies).
  const bowl = kind === "flowers";
  const petzFlowers = bowl && toy.dataset?.petzFlowers === "true";
  // Both potted plants inherit ToySprite's grab, release and rest (babyz/toys.md#the-potted-plants).
  const plant = kind === "tall-green-plant" || kind === "yellow-flowers-plant";
  // Restored rattles share the Rattle's turning, shaking and sound rules.
  const rattle = kind === "rattle" || toy.dataset?.rattleModel !== undefined;
  // Surprise.toy's gift box (closed or open) and separate removable lid (web/babyz/surprise.mjs).
  const surpriseBox = toy.dataset?.surpriseBox !== undefined;
  const surpriseLid = toy.dataset?.surpriseLid !== undefined;
  const canHideInSurprise = !surpriseBox && !surpriseLid && !bathtub && !plant && !magnet && !piano &&
    kind !== "big-teddy-bear" && !garment;
  // A seed that a box gives the hand is a new seed. The hidden model of those copies is no seed of the room.
  const sown = seed && isClosetCopy(toy);
  // These caseable toys restore RestingA through ToySprite::RemInHostExtraCode when they leave the chest.
  const standardRest = ball || kind === "firetruck" || piano || drum || trainOrPlane || ducky || stuffed || plush ||
    sponge || rag || box || brush || can || seedBox || machine || bucket || book || surpriseLid;
  const toySprite = standardRest || treat || garment || pillow || pictureFrame || car || thermometer || bottle ||
    seed || block || cuckoo || bowl || magnet || plant || surpriseBox;
  // GetDropTest checks GetBaskable, independently of the seated baby's size limit for picking up toys.
  // Big Teddy Bear clears the flag its doll class sets (module RVA 0x1245, babyz/kitchen.md#high-chairs).
  const baskable = box || treat || sponge || rag || ball || ducky || stuffed || plush || brush || rattle ||
    kind === "intercom" || kind === "firetruck" || trainOrPlane || piano || drum || bucket || block || car ||
    machine || thermometer || bottle || bowl || seedBox || cuckoo || surpriseLid ||
    (toy.dataset?.doll && kind !== "big-teddy-bear");
  let tray, crib;
  const supported = () => toy.dataset?.chairSlot !== undefined || toy.dataset?.cribX !== undefined;
  // The car's groups end in the name of its heading, 1, SW, as its constructor sets it (Red Toy Car RVA 0x11f3).
  let heading = 1;
  const frames = group => Array.from(toy.querySelectorAll('[data-toy-frame="' + group + '"]'));
  // The prepared room still owns the record while a toy travels. Its sound bank stays there too.
  const chest = toy.ownerDocument.getElementById?.("babyz-chest");
  // Block.toy sets GetCaseable but has no AwayA strip. Only loose blocks can travel, never the hidden models.
  const caseable = chest && (block ? isClosetCopy(toy) : toy.ownerDocument.getElementById("chest-picture-" + kind));
  // After its container travels, the hand takes a seed, dropper, snack or surprise lid in the new room.
  // These still use the original room's sounds. A seed can travel on its own after the bloom is picked.
  const followsContainer = chest && (sown || dropper || treat || surpriseLid);
  const changesRoom = caseable || followsContainer;
  const awayFrame = caseable?.firstElementChild;
  const listeners = [];
  function inRoom(type, handle) {
    scene.addEventListener(type, handle);
    if (changesRoom) listeners.push([type, handle]);
  }
  function toySound(event) {
    // Saving on pagehide settles even the toys left in other rooms.
    if (scene.closest?.("[hidden]")) return;
    (scene === home ? toy : home).dispatchEvent(new Event("babyz-" + event, {bubbles: true}));
  }
  const [room, entry] = toyEntry(toy);
  const storageKey = "babyz:" + room + ":toy:" + entry;
  const largerOnly = toy.dataset?.largerOnly !== undefined;
  let saved;
  try {
    if (!bathtub) saved = JSON.parse(clock.localStorage?.getItem(storageKey) ?? "null");
    // First-fill toys keep their last place even when put away. Never bring one back from an obsolete record.
    if (saved && (largerOnly || (caseable && (saved.destination || saved.chest !== undefined))) &&
        readMembership(room, clock).away.includes(entry)) {
      saved = null;
    }
  } catch {
    // A malformed record or blocked local storage leaves the prepared room usable.
  }
  const draw = range => (Math.floor((clock.Math ?? Math).random() * 32768) >> 2) % range;
  // Live dolls share the Playroom's converted DOLL actions. Each copy has its own pose, turn and hand grip.
  let doll;
  function firstDollFrame(record) {
    for (const frame of toy.querySelectorAll("[data-toy-frame]")) frame.remove();
    const frame = doll.initial(record);
    frame.removeAttribute("display");
    toy.append(frame);
    toy.dataset.toyHold = frame.getAttribute("data-hold");
    return frame;
  }
  if (toy.dataset?.doll) {
    const detail = {name: toy.dataset.doll, draw, normalizeAngle, aimStep};
    toy.ownerDocument.dispatchEvent(new CustomEvent("babyz-doll", {detail}));
    doll = detail.doll;
  }
  // The Rattle holds one frame for each roll, and the one it shows first is the roll it rests at
  // (babyz/toys.md#the-rattle). Of an added garment the page keeps the upright frame and draws each other one when the
  // garment turns there.
  const turning = rattle || modelled;
  const initialSurpriseOpen = surpriseBox && toy.dataset.surpriseOpen === "true";
  let surpriseOpen = initialSurpriseOpen;
  let flowerStage = 2, flowerRush = 0, flowerWait = 0, flowerButterflyWait = 0, flowerTimer = null;
  let planeDirection = Math.PI, planeSpeed = 0, planeCapturedSpeed = 0, planePause = -1, planeFlying = false;
  let planeQueue = [], planeMotion = null, planeMotionIndex = 0, planeRest = [0, 0];
  const suffix = dirtyDiaper ? "Dirty" : car ? CAR_HEADINGS[heading] : bottle ? "CapOn"
    : surpriseBox ? (initialSurpriseOpen ? "B" : "A") : petzFlowers ? "C" : "A";
  if (modelled) {
    const upright = garmentFrame(toy, 0);
    upright.removeAttribute("display");
    toy.append(upright);
  }
  const turns = turning ? frames("Turn") : [];
  const byRoll = new Map(turns.map(frame => [Number(frame.getAttribute("data-roll")), frame]));
  // The preparer puts each spread's pictures on the background that the rest table names (VA 0x7b4868).
  const pages = book ? [...frames("FrontRest"), ...frames("MiddleRest"), ...frames("BackRest")] : null;
  let page = Number(toy.dataset?.pictureBook || 1);
  // A new bowl shows its filmstrip's first frame, the first of GrabbedA (ToySprite::InitToyResources, VA 0x6792f2).
  let [rest] = doll ? [firstDollFrame(saved)]
    : turning ? turns.filter(frame => frame.getAttribute("display") !== "none")
    : book ? [pages[page - 1]]
    : bathtub ? frames("Back")
    : attached ? frames("Stuck")
    : frames(block ? "StackNeutral" : wallToy && !floorFrame ? "HangingA" : bowl && !petzFlowers ? "GrabbedA" : dropper ? "Full"
      : toySprite ? "Resting" + suffix : "OnResting");
  // A copy that a closet gives the hand starts on this frame, whatever frame the toy shows by then (copyToy).
  rest.setAttribute("data-toy-rest", "");
  let grabbed = dropper || bathtub ? [rest] : frames(thermometer ? "Off" : toySprite ? "Grabbed" + suffix : "OnGrabbed");
  let dropped = dropper ? [] : frames(toySprite ? "Dropped" + suffix : "OnDropped");
  function syncFlowerFrames() {
    const letter = "ABCDEF"[flowerStage];
    [rest] = frames("Resting" + letter);
    grabbed = frames("Grabbed" + letter);
    dropped = frames("Dropped" + letter);
  }
  function planeGoingLeft() {
    while (planeDirection > Math.PI) planeDirection -= 2 * Math.PI;
    while (planeDirection < -Math.PI) planeDirection += 2 * Math.PI;
    return planeDirection > Math.PI / 2 || planeDirection < -Math.PI / 2;
  }
  function syncPlaneFacing() {
    const letter = planeGoingLeft() ? "A" : "R";
    [rest] = frames("Resting" + letter);
    grabbed = frames("Grabbed" + letter);
    dropped = frames("Dropped" + letter);
  }
  // The car's resting, grabbed and dropped frames are those of the heading it faces.
  function face(next) {
    heading = next;
    [rest] = frames("Resting" + CAR_HEADINGS[next]);
    grabbed = frames("Grabbed" + CAR_HEADINGS[next]);
    dropped = frames("Dropped" + CAR_HEADINGS[next]);
  }
  function setSurpriseState(open) {
    surpriseOpen = open;
    const letter = open ? "B" : "A";
    [rest] = frames("Resting" + letter);
    grabbed = frames("Grabbed" + letter);
    dropped = frames("Dropped" + letter);
  }
  // Sprite_Cloc's constructor makes a new clock not physical (VA 0x6977eb): it hangs, rests on HangingA and comes to
  // it through MountedA. A clock that fell is physical and shows DroppedA and RestingA (Sprite_Cloc::RunClicksDropped,
  // VA 0x697b97, RemInHostExtraCode, VA 0x69833d).
  let physical = floorFrame;
  function settle(falls) {
    physical = falls;
    [rest] = frames(falls ? "RestingA" : magnet ? "Stuck" : "HangingA");
    dropped = magnet && !falls ? [] : frames(falls ? "DroppedA" : "MountedA");
  }
  // The bottle's byte 0x4528, whether it holds its dropper, which its constructor sets (Medicine Bottle RVA 0x1120).
  // Its SetUsed shows RestingCapOn or RestingCapOff by it and plays the bottle's foley type 1, and its grab and release
  // show the groups of the cap (Medicine Bottle RVA 0x18f0, babyz/toys.md#the-medicine-bottle). The record keeps no
  // cap, as the bottle's saved data does not, so a reload shows the bottle with its dropper.
  let capOn = true;
  function cap(on) {
    capOn = on;
    const group = on ? "CapOn" : "CapOff";
    [rest] = frames("Resting" + group);
    grabbed = frames("Grabbed" + group);
    dropped = frames("Dropped" + group);
    show(rest);
    dropSound(translation());
  }
  // The dropper shows Full while it holds its dose, byte 0x4570, and Empty once a baby has taken it
  // (Sprite_Dropper::SetMedicine, VA 0x6255dc).
  function dose(full) {
    toy.dataset.dose = full ? "1" : "0";
    [rest] = frames(full ? "Full" : "Empty");
    grabbed = [rest];
    if (dropperPose) turnDropper(dropperPose);
    else show(rest);
  }
  // The rectangles of the room's region row 3, its walls, and the draw rectangles of the room's toys that the page
  // draws in its image, which no clock hangs over (tools/babyz/room_browser.py).
  const rectangles = text => (text ?? "").split(";").filter(Boolean).map(rect => rect.split(",").map(Number));
  let walls = wallToy ? rectangles(scene.dataset.wall) : [];
  let fixtures = wallToy ? rectangles(scene.dataset.wallBlockers) : [];
  // A seed's variety, 0 to 2, what it is, a seed, a live plant or a picked one, the stage of a live plant, 5 down to
  // its bloom at 0, and the updates it still waits (Sprite_Seed's fields 0x4528, 0x452c, 0x452d, 0x4534 and 0x4540,
  // babyz/toys.md#the-seed-boxes-and-their-seeds).
  let variety = 0, phase = "seed", stage = SEED_STAGES, wait = 0, planted = null, seedRush = 0;
  // SetLive enables GetBaskable and GetCaseable (0x6a921d–0x6a9227). Only a bloom
  // can be picked. SetDead on pickup (0x6a9285) leaves both flags set.
  const pickedFlower = () => sown && phase === "dead";
  const canStow = () => caseable && (!seed || pickedFlower());
  function findSupports() {
    const fits = baskable || pickedFlower();
    tray = fits && scene.dataset.chairTray;
    crib = fits && scene.dataset.cribDrop?.split(",").map(Number);
  }
  // SetUsed's table at 0x7b5890 spells the first variety's earliest rests PlantedDE and PlantedDF.
  // GetCommentIndex returns -1 and the group is skipped (0x6a904f, 0x4ab117); Petz 5 SPR seeds resolve AE and AF.
  const plantedFrame = () => frames("Planted" + (!petzSeed && !variety && stage >= 4 ? "D" : "ABC"[variety]) + "ABCDEF"[stage])[0];
  // A seed shows its A groups and a picked plant its B groups (Sprite_Seed::RunClicksGrabbed and RunClicksDropped,
  // VA 0x6a8ecc, 0x6a8f12). A live plant keeps the last frame of its growth or of a touch.
  function seedLook() {
    const letter = phase === "dead" ? "B" : "A";
    rest = phase === "live" ? planted ?? frames(bloomGroup(variety, stage)).at(-1) : frames("Resting" + letter)[0];
    grabbed = frames("Grabbed" + letter);
    dropped = frames("Dropped" + letter);
  }
  // The rectangles of the room's region row 2, where a seed sprouts. Only the Back Yard fills that row
  // (babyz/rooms.md#ledges-and-adjacency-regions).
  let soil = sown ? rectangles(scene.dataset.seedGround) : [];
  const keyFrames = piano ? PIANO_KEYS.map((_, index) => frames("Key" + (index + 1))[0]) : [];
  const beats = drum ? frames("Beats") : [];
  const scrubbing = rag || sponge ? frames("Scrubbing") : brush ? frames("UsedA") : [];
  const lidOpen = jar ? frames("FloorLidOpen")[0] : null;
  // A pillow that a closet gives the hand grows into it with TakeOutA, and a toy let go over a pillow presses it down
  // with UsedA (babyz/toys.md#the-white-and-blue-pillow).
  const takeOut = pillow || surpriseBox || surpriseLid
    ? frames(surpriseBox && surpriseOpen ? "TakeOutB" : "TakeOutA") : [];
  const pressed = pillow ? frames("UsedA") : [];
  // A new picture frame is not physical, so the one a closet gives the hand shows MountedA in place of GrabbedA
  // (Sprite_Pict::RemInHostExtraCode, VA 0x6a3852, ToySprite::RemInHostExtraCode, VA 0x67a1a9).
  // A new Cuckoo Clock is not physical either (Sprite_Cloc::RemInHostExtraCode, VA 0x69833d).
  const mounted = pictureFrame || cuckoo ? frames("MountedA") : [];
  // A ball rolls through its groups UsedA to UsedH (babyz/toys.md#the-roll-of-the-balls).
  const rolls = ball ? Array.from("ABCDEFGH", letter => frames("Used" + letter)) : [];
  let {horizons, materials, cell, ledges} = roomFloor(scene);
  const bounds = new WeakMap();
  function frameBounds(frame) {
    if (!bounds.has(frame)) {
      const left = Number(frame.getAttribute("x")), top = Number(frame.getAttribute("y"));
      bounds.set(frame, {left, top, right: left + Number(frame.getAttribute("width")),
                         bottom: top + Number(frame.getAttribute("height"))});
    }
    return bounds.get(frame);
  }
  // The car's record keeps the heading it faces, whose resting frame its rectangle fits, and the page shows that frame
  // in place of the prepared one. The original keeps no heading: a car loaded again faces SW.
  const preparedRest = rest;
  if (car && [0, 1, 2, 3].includes(saved?.heading)) face(saved.heading);
  // The clock's record keeps whether it is physical, as the original's saved data does (Sprite_Cloc's destructor and
  // InitToyExtraCode, VA 0x69783f, 0x697a60), so its rectangle fits the frame it rests on.
  // Sprite_Pict also saves its Physical flag separately from the picture (VA 0x6a2c71).
  if (wallToy && typeof saved?.physical === "boolean") settle(saved.physical);
  if (magnet) settle(typeof saved?.stuck === "boolean" ? !saved.stuck : !attached);
  if (surpriseBox && typeof saved?.surpriseOpen === "boolean") setSurpriseState(saved.surpriseOpen);
  if (petzFlowers) {
    flowerWait = 320 + draw(1280);
    flowerButterflyWait = 70 + draw(70);
    if (Number.isInteger(saved?.flowerStage) && saved.flowerStage >= 0 && saved.flowerStage <= 5) {
      flowerStage = saved.flowerStage;
      syncFlowerFrames();
    }
  }
  if (petzPlane && typeof saved?.planeRight === "boolean") {
    planeDirection = saved.planeRight ? 0 : Math.PI;
    syncPlaneFacing();
  }
  // On an original host import InitToyExtraCode(false) starts a live plant one stage
  // from bloom (VA 0x6a88c8). Browser copies keep the frame and remaining wait.
  if (seed && !sown) toy.planPlant = () => {
    const variety = draw(3), stage = 1;
    const frame = frames(bloomGroup(variety, stage)).at(-1);
    return {frame, variety, stage, phase: "live", wait: seedWait(draw)};
  };
  const keptSeed = sown && [0, 1, 2].includes(saved?.variety) && ["seed", "live", "dead"].includes(saved.phase) &&
    Number.isInteger(saved.stage) && saved.stage >= 0 && saved.stage <= SEED_STAGES &&
    Number.isInteger(saved.wait) && saved.wait >= 0 && saved.wait < 0x3f0;
  if (keptSeed) {
    ({variety, phase, stage, wait} = saved);
    if (phase === "live" && saved.planted === true) planted = plantedFrame();
    seedLook();
  }
  const {left, top, right, bottom} = frameBounds(rest);
  const {width, height} = svg.viewBox.baseVal;
  const rect = saved?.rect;
  const validRect = (!magnet || typeof saved?.stuck === "boolean") &&
    Array.isArray(rect) && rect.length === 4 && rect.every(Number.isSafeInteger) &&
    rect[2] - rect[0] === right - left && rect[3] - rect[1] === bottom - top &&
    rect[0] >= 0 && rect[1] >= 0 && rect[2] <= width && rect[3] <= height;
  // Check browser and ZIP records independently of the original room reader.
  // A page prepared with a placement already has the source file's motion.
  const motionSettings = {};
  if (validRect && toy.dataset?.placement === undefined) {
    const {gravity, floorOffset} = saved;
    if (Number.isInteger(gravity) && gravity >= 0 && gravity <= 100) motionSettings.gravity = gravity;
    if (Number.isInteger(floorOffset) && Math.abs(floorOffset) <= height) motionSettings.floorOffset = floorOffset;
    if (motionSettings.gravity !== undefined || motionSettings.floorOffset !== undefined) {
      const data = toy.dataset;
      const stock = {gravity: data.gravity ?? "50", floorOffset: data.floorOffset ?? "0"};
      if (data.toyAdjectives) stock.toyAdjectives = data.toyAdjectives;
      stockMotion.set(toy, stock);
      if (motionSettings.gravity !== undefined) data.gravity = String(gravity);
      if (motionSettings.floorOffset !== undefined) data.floorOffset = String(floorOffset);
    }
  }
  // A hidden letter has no closet copies. Leave it out of the door's show/hide list until it has a saved place.
  if (magnet && largerOnly && !validRect) return;
  // The book's registry record keeps its spread (VA 0x6a4439, 0x6a44b5). All five have the same bounds.
  if (book && validRect && Number.isInteger(saved.page) && saved.page >= 1 && saved.page <= pages.length) {
    page = saved.page;
    rest = pages[page - 1];
  }
  // GetCurrentPageNumber (slot +0x3f0, VA 0x649e20) gives the baby the spread, also while a turn plays.
  if (book) toy.dataset.pictureBook = String(page);
  if (doll && saved && !validRect) rest = firstDollFrame();
  if (car && !validRect) face(1);
  if (wallToy && !validRect) settle(floorFrame);
  if (magnet && !validRect) settle(!attached);
  if (surpriseBox && !validRect) setSurpriseState(initialSurpriseOpen);
  if (petzFlowers && !validRect) {
    flowerStage = 2;
    syncFlowerFrames();
  }
  if (petzPlane && !validRect) {
    planeDirection = Math.PI;
    syncPlaneFacing();
  }
  // Sprite_Seed's constructor draws a new seed's variety and then its first wait (VA 0x6a8718).
  if (sown && !(keptSeed && validRect)) {
    [variety, phase, stage] = [draw(3), "seed", SEED_STAGES];
    wait = seedWait(draw, true);
    seedLook();
  }
  findSupports();
  if (rest !== preparedRest) {
    preparedRest.setAttribute("display", "none");
    rest.removeAttribute("display");
  }
  // A Duo Ball that a closet gives the hand is a new toy: its InitToyExtraCode draws its size, adjective 8, as 35 +
  // (rand() >> 2) % 11 before its bounce and friction, and the room's record keeps it (Rubber Duo Ball RVA
  // 0x1159-0x117c, babyz/toys.md#the-rubber-duo-ball). A new Rag draws its size as 10 + (rand() >> 2) % 11 (Rag RVA
  // 0x1339-0x1356, babyz/toys.md#the-rag). A new Red Toy Car draws it as the Duo Ball does (Red Toy Car RVA
  // 0x14d8-0x14ed). The offer test reads it from the element.
  // A new seed draws it as the Rag does (Tulip, Daisy and Rose Seeds RVA 0x128a-0x12ac).
  // A new block draws it as the Duo Ball does (Sprite_Block_X1::InitToyExtraCode, VA 0x6164cb), and a new Medicine
  // Dropper as 55 + (rand() >> 2) % 11 (Medicine Dropper RVA 0x1120-0x126c).
  // Both treat modules draw 5–10 for a loose snack (RVA 0x11f0).
  let drawnSize = null;
  const lowestSize = treat ? 5 : seed ? 10 : variableSizes[kind];
  if (lowestSize !== undefined && toy.dataset.placement === undefined) {
    const size = validRect ? saved.size : null, count = treat ? 6 : 11;
    if (Number.isInteger(size) && size >= lowestSize && size < lowestSize + count) drawnSize = size;
    else if (toy.dataset.toySize === undefined && (stuffed || isClosetCopy(toy))) drawnSize = lowestSize + draw(count);
    if (drawnSize !== null) toy.dataset.toySize = String(drawnSize);
  }
  // BathTub.toy GetDropTest (RVA 0x21f0) also requires GetTubbable. The Rag and Towel leave it clear.
  const bathToy = (ducky || stuffed || ball || plush || bottle || rattle) && Number(toy.dataset?.toySize) < 100;
  const tubRect = () => scene.dataset.bathtubRect.split(",").map(Number);
  // The car's constructor draws its beep, one of twelve, which its saved data never gives back (Red Toy Car RVA
  // 0x122d-0x126b, babyz/bugs/original/the-red-toy-car-forgets-its-beep.md). The page keeps it in the car's record.
  const beep = !car ? 0 : validRect && Number.isInteger(saved.beep) && saved.beep >= 0 && saved.beep < 12 ? saved.beep
    : draw(12);
  const traits = toyRolls[kind];
  function toyPhysics() {
    const preparedFriction = Number(toy.dataset?.friction), preparedElasticity = Number(toy.dataset?.elasticity);
    if (Number.isInteger(preparedFriction) && Number.isInteger(preparedElasticity)) {
      return {friction: preparedFriction, elasticity: preparedElasticity};
    }
    if (!materials) return {friction: 0, elasticity: 0};
    const stored = validRect ? saved : {};
    if (traits) {
      // A hidden model is a source of new copies, never a toy in play.
      const model = !validRect && !isClosetCopy(toy) && (dropper || block || treat || surpriseLid ||
        toy.dataset?.closetModel !== undefined);
      return rollToyTraits(traits, stored, model ? () => 0 : draw);
    }
    // A garment's initializer sets friction 40 and draws elasticity 20 to 30 (White Diaper RVA 0x119b-0x11a1,
    // 0x121c-0x1231).
    if (garment) {
      const keep = Number.isInteger(stored.elasticity) && stored.elasticity >= 20 && stored.elasticity <= 30;
      return {friction: 40, elasticity: keep ? stored.elasticity : 20 + draw(11)};
    }
    // The Floor Piano's initializer sets friction 50 and bounce 10 without a draw (Floor Piano RVA 0x1bc5-0x1c03).
    if (piano) return {friction: 50, elasticity: 10};
    // A seed's initializer draws friction 28 to 38 and bounce 15 to 25 (Tulip, Daisy and Rose Seeds RVA 0x12ca-0x12e6,
    // 0x1303-0x131f).
    if (seed) {
      const kept = Number.isInteger(stored.friction) && stored.friction >= 28 && stored.friction <= 38;
      const keep = Number.isInteger(stored.elasticity) && stored.elasticity >= 15 && stored.elasticity <= 25;
      return {friction: kept ? stored.friction : 28 + draw(11), elasticity: keep ? stored.elasticity : 15 + draw(11)};
    }
    // A new bowl's constructors draw (rand() >> 2) % 0x70, % 0x380 and % 0x46, which only the butterfly branch of its
    // update reads, and its initializer draws adjective 9, 55 to 65, and then the friction, 30 to 34. It sets no
    // bounce, so AlpoSprite's -1 stays and the bowl does not rebound (VA 0x6963f6, Flowers RVA 0x2cbc-0x2cf5,
    // 0x2ddf-0x2e11). The hidden model of the closet's copies is no bowl of the room and draws nothing.
    if (bowl) {
      const kept = Number.isInteger(stored.friction) && stored.friction >= 30 && stored.friction <= 34;
      if (kept || !isClosetCopy(toy)) return {friction: kept ? stored.friction : 30, elasticity: -1};
      for (const range of [0x70, 0x380, 0x46, 11]) draw(range);
      return {friction: 30 + draw(5), elasticity: -1};
    }
    // The remaining fixtures use their two motion draws. A magnet and potted
    // plant have the same friction but the plant hardly rebounds.
    const [low, bounce] = magnet ? [70, 45] : plant || bathtub ? [70, 5] :
      pictureFrame ? [28, 15] : seedBox ? [28, 5] : machine ? [21, 25] : [60, 50];
    const oldFriction = stored.friction ?? preparedFriction;
    const friction = Number.isInteger(oldFriction) && oldFriction >= low && oldFriction <= low + 4
      ? oldFriction : low + draw(5);
    const keep = Number.isInteger(stored.elasticity) && stored.elasticity >= bounce && stored.elasticity <= bounce + 10;
    const elasticity = keep ? stored.elasticity : bounce + draw(11);
    return {friction, elasticity};
  }
  const physics = toyPhysics();
  const {elasticity} = physics;
  // A closet copy can start with the room toy's attributes. Use its own draws or restored values
  // for the baby's comparison. Imported placements already supply all 39 original adjectives.
  if (toy.dataset?.toyAdjectives && toy.dataset.placement === undefined) {
    const values = toy.dataset.toyAdjectives.split(",");
    if (toy.dataset.toySize !== undefined) values[8] = toy.dataset.toySize;
    if (motionSettings.gravity !== undefined) values[21] = motionSettings.gravity;
    if (motionSettings.floorOffset !== undefined) values[22] = motionSettings.floorOffset;
    if (materials) {
      values[10] = physics.friction;
      values[26] = elasticity;
      if (physics.adjectives) {
        let next = 0;
        for (const [index] of traits) {
          if (index !== 10 && index !== 26) values[index] = physics.adjectives[next++];
        }
      }
    }
    toy.dataset.toyAdjectives = values.join(",");
  }
  // ToySprite3D::Toss and Rest change the Rattle's friction while it moves (babyz/toys.md#the-rattle). The page keeps
  // the friction it rests with.
  let {friction} = physics;
  let current = rest, previousFrame = rest, pointer = null, previous = "", controls = [];
  let previousSlot, previousCribX, previousFloat, floating = null, fromSlot = null;
  let insideBox = null, fromBox = null;
  let inSurpriseBox = null, fromSurpriseBox = null;
  let surprise = null;
  const pending = new Map();
  // The room requests one update every 30 ms. Its conversion of 14 completed updates
  // to a game second does not set the cadence of a toy's motion or filmstrip.
  const updateMs = 30;
  function nextTick(kind, callback, delay = updateMs, addVelocity) {
    // The Red Toy Car takes its physics step before it drives and only while its room is shown.
    if (car && kind === "motion") {
      pending.set(kind, {callback, addVelocity});
      return;
    }
    const id = timers.setTimeout(() => {
      pending.delete(kind);
      callback();
    }, delay);
    pending.set(kind, {id, callback, addVelocity});
  }
  const handSampler = createHandSampler(updateMs);
  let approached = false;
  const activeBounds = () => pending.has("motion")
    ? worldBoundsFor(toy, scene, width, height)
    : [0, 0, width, height];
  let lastFreePosition = null;
  let positionDirty = false;
  // A toy put back in a closet keeps no place.
  let away = false;
  const babyHolds = () => Boolean(toy.dataset?.babyHolder);
  const tug = bindTug(toy, toy, handPoint, drawRect, () => scene.closest?.("[hidden]") || away, press => {
    if (!pick(press.pointerId)) return false;
    handSampler.reset();
    approached = false;
    move(press);
    return true;
  });
  // The Rattle's roll and its fudger, its speed and whether it has bounced, the point the hand holds it by, its last
  // draw point, and its state before a grab that may be cancelled.
  const restRoll = turning ? Number(rest.getAttribute("data-roll")) : 0;
  let shownRoll = restRoll, speed = 0, bounced = false, heldAt = null, drawn = null, turnTimer = null;
  let beforeGrab = null, rattleDropped = false, rattlePose = null, depthSwing = null, shownTilt = 0;
  const fudger = {mode: "none", target: restRoll, velocity: 0, drift: 0, anchor: 0, omega: 0};
  // The grabbed frame that shows next, the Floor Piano's key that plays, 0 for none, and the press that plays its keys
  // with the point where that press is.
  let liftTimer = null, playedKey = 0, keysPointer = null, keysAt = null;
  // A ball's frames still to show after a release or of its rolling group, one in each update, and those of a grab
  // that may be cancelled.
  let queue = [], queueBeforeGrab = [];
  // The car's update, once web/babyz/toy-car.mjs drives it.
  let driver = null;
  // The Bubble Machine's update, once web/babyz/bubbles.mjs runs it.
  let blower = null;
  // A block's rules, once web/babyz/blocks.mjs runs them.
  let stacker = null;
  // The Cuckoo Clock's update, once web/babyz/cuckoo-clock.mjs runs it.
  let timekeeper = null;
  if (validRect) {
    toy.setAttribute("transform", `translate(${rect[0] - left} ${rect[1] - top})`);
    // The smaller first fill leaves this toy out. Only a saved place brings it back, including
    // a destination room or slot that the ordinary travel handlers restore below.
    if (largerOnly) svg.removeAttribute("display");
  } else if (doll && toy.dataset.placement) {
    // Imported dolls have only a centre until the first live pose is drawn. Fit its bounds as ClipToPlaypen
    // does, without treating the starting placement as a move by the player (babyz/nursery.md).
    const [x, y] = translation();
    const {left, top, right, bottom} = frameBounds(rest);
    const cx = Math.max(-left, Math.min(width - right, x)), cy = Math.max(-top, Math.min(height - bottom, y));
    if (cx !== x || cy !== y) toy.setAttribute("transform", `translate(${cx} ${cy})`);
  }
  function translation() {
    return /^translate\((\S+) (\S+)\)$/.exec(toy.getAttribute("transform")).slice(1).map(Number);
  }
  if (turning) drawn = translation();
  // A kept seed counts its updates where it lies, so its record follows it from there.
  if (sown && validRect) lastFreePosition = translation();
  function saveTubGuests() {
    for (const guest of scene.querySelectorAll?.("[data-tub-slot]") ?? []) guest.babyzSaveTubPlace?.();
  }
  function savePosition() {
    if (bathtub) saveTubGuests();
    if (surprise) surprise.rested();
    // The Medicine Dropper's constructor makes it not saveable, byte 0x3de0 (VA 0x6243ce), so the room keeps no record
    // of it.
    if (away || !positionDirty || !lastFreePosition || toy.dataset?.unsaved !== undefined ||
        roomsRestored(toy.ownerDocument)) return;
    if (doll && (turnTimer !== null || pointer !== null || babyHolds() || pending.has("motion"))) return;
    // Reload shows the resting artwork, which may extend beyond the last dropped frame. A car's is that of its heading,
    // and a bottle's that of its cap, which comes back with a reload.
    const {left, top, right, bottom} = frameBounds(bottle ? preparedRest : rest);
    const x = Math.max(-left, Math.min(width - right, lastFreePosition[0]));
    const y = Math.max(-top, Math.min(height - bottom, lastFreePosition[1]));
    const record = {rect: [x + left, y + top, x + right, y + bottom], ...motionSettings};
    if (tray && toy.dataset.chairSlot !== undefined) record.tray = Number(toy.dataset.chairSlot);
    if (toy.dataset?.cribX !== undefined) record.crib = true;
    if (floating) record.tub = floating.slot;
    if (toy.dataset?.chestSlot !== undefined) record.chest = Number(toy.dataset.chestSlot);
    else if (scene !== home) record.destination = scene.dataset.room;
    if (toy.dataset?.shelfSlot !== undefined) record.shelf = Number(toy.dataset.shelfSlot);
    if (insideBox) record.box = [...toyEntry(insideBox.holder), insideBox.index];
    if (inSurpriseBox) record.surpriseBox = toyEntry(inSurpriseBox);
    if (surprise) Object.assign(record, surprise.record());
    if (materials) Object.assign(record, {friction: physics.friction, elasticity});
    if (drawnSize !== null) record.size = drawnSize;
    if (physics.adjectives) record.adjectives = physics.adjectives;
    if (car) Object.assign(record, {heading, beep});
    if (book) record.page = page;
    if (doll) Object.assign(record, doll.record());
    if (wallToy) record.physical = physical;
    if (magnet) record.stuck = !physical;
    if (photo) record.photo = photo;
    if (picture) record.picture = picture;
    if (sown) Object.assign(record, {variety, phase, stage, wait});
    if (phase === "live" && planted) record.planted = true;
    if (petzFlowers) record.flowerStage = flowerStage;
    if (petzPlane) record.planeRight = !planeGoingLeft();
    // A block's record keeps the face it shows and the structure it stands in (web/babyz/blocks.mjs).
    if (stacker) Object.assign(record, stacker.record());
    try {
      clock.localStorage?.setItem(storageKey, JSON.stringify(record));
    } catch {
      // Storage quotas and file-origin restrictions do not affect the current visit.
    }
    positionDirty = false;
  }
  // A page that closes runs the toy's motion to its end at once, so the room keeps the place where the toy comes to
  // rest, as the Kitchen keeps its toys', and not a place in the air.
  clock.addEventListener?.("pagehide", () => {
    tug.end();
    if (roomsRestored(toy.ownerDocument)) return;
    if (planeFlying) {
      stopPlaneFlight();
      syncPlaneFacing();
      show(rest);
      lastFreePosition = translation();
      positionDirty = true;
    }
    for (let motion = pending.get("motion"); motion; motion = pending.get("motion")) {
      timers.clearTimeout(motion.id);
      pending.delete("motion");
      // With no gravity a flight need never end. Keep the last displayed place.
      if (Number(toy.dataset?.gravity) === 0) break;
      motion.callback();
    }
    if (doll && pointer === null && !babyHolds()) {
      while (turnTimer !== null) {
        timers.clearTimeout(turnTimer);
        dollTick();
      }
    }
    savePosition();
  });
  function show(frame) {
    current.setAttribute("display", "none");
    frame.removeAttribute("display");
    current = frame;
    if (floating) toy.babyzPositionInTub();
    if (toy.dataset?.cribX !== undefined) positionInCrib();
    if (inset) positionInset();
    if (tray) positionOnTray();
    // The clock's hands follow the face of the frame it shows.
    timekeeper?.shown();
    surprise?.syncFrame(frame);
  }
  function positionOnTray() {
    if (toy.dataset.chairSlot === undefined) return;
    // PositionToysOnTray keeps the bottom of each dropped or resting frame at the tray place (VA 0x62c59f).
    const {left, top, right, bottom} = frameBounds(current);
    scene.dispatchEvent(new CustomEvent("babyz-chair-position", {detail: {toy, rect: [left, top, right, bottom]}}));
  }
  // Sprite_Ball::RunUpdate, after the motion of an update with the velocity it leaves (VA 0x691c93-0x69203d,
  // babyz/toys.md#the-roll-of-the-balls). A ball that has bounced and moves faster than 3 drops the frames it has
  // left. With none left, a moving ball takes the rolling group of its heading's quarter, the first of the two for a
  // speed of 5 or less, and a still one keeps the frame it shows. A ball that stops drops what it has left. Then it
  // shows its next frame.
  function rollFrame(vx, vy) {
    const pace = Math.hypot(vx, vy);
    const didBounce = bounced;
    bounced = false;
    if (beach) beachUpdate(vx, vy, pace);
    else {
      if (pace > 3 && didBounce) queue = [];
      if (!queue.length && pace > 0) queue = [...rolls[rollingGroup(vx, vy)]];
      else if (!pace) queue = [];
    }
    if (queue.length) show(queue.shift());
  }
  // Sprite_Ball_B2::RunUpdate in place of Sprite_Ball's (Beach Ball RVA 0x1370-0x15da, babyz/toys.md#the-beach-ball).
  // It sets the friction for the next update, 10 below a speed of 20 and 20 otherwise. A still ball drops the frames
  // it has left. With none left, a moving ball steps its kept speed class one toward the speed's, or down while its
  // heading's quarter differs from the kept one, which it takes once the class reaches 0. At class 0 it pushes
  // RestingA five times, and otherwise the group of the class and the quarter.
  let beachClass = 0, beachKept = 0;
  function beachUpdate(vx, vy, pace) {
    friction = pace < 20 ? 10 : 20;
    if (queue.length) {
      if (!pace) queue = [];
      return;
    }
    if (!(pace > 0)) return;
    const quarter = petzBeach ? petzBeachQuarter(vx, vy) : beachQuarter(vx, vy);
    if (quarter !== beachKept) {
      if (--beachClass <= 0) [beachClass, beachKept] = [0, quarter];
    } else beachClass += Math.sign(beachSpeedClass(pace) - beachClass);
    const group = BEACH_GROUPS[beachClass + 2 * beachKept];
    queue = !beachClass ? Array(5).fill(rest) : group ? frames(group) : [];
  }
  // Sprite_Ball_B2::RunClicksDropped sets the friction, the speed class and the quarter from the speed and the heading
  // the hand gives, then runs ToySprite's release (Beach Ball RVA 0x15e0-0x1692). AlpoSprite::RunClicks has capped
  // that speed at 200 (VA 0x6408c7-0x6408fd).
  function beachRelease(dx, dy) {
    const pace = Math.min(200, Math.hypot(dx, dy));
    friction = pace < 20 ? 10 : 20;
    beachClass = beachSpeedClass(pace);
    beachKept = petzBeach ? petzBeachQuarter(dx, dy) : beachQuarter(dx, dy);
  }
  // XSprite::GetDrawPoint (VA 0x42c6e0) uses the centre of the current drawing. A release supplies the position
  // the hand just set, including the keyboard's transform. A toy used in place keeps its own translation.
  function groundContact(at) {
    if (!materials || !at) return;
    const [x, y] = at, {left, top, right, bottom} = frameBounds(current);
    const material = materialAt(materials, cell, Math.trunc((2 * x + left + right) / 2),
                                Math.trunc((2 * y + top + bottom) / 2));
    const sound = surfaceContact(parseInt(material, 16));
    if (sound && !scene.closest?.("[hidden]")) toy.dispatchEvent(new Event("babyz-surface-" + sound, {bubbles: true}));
  }
  // AlpoSprite::PlayFoleySound plays the ground before the flavor for type 1 (VA 0x6437cf). Some toys handle
  // that type entirely themselves. The Rattle plays its own recording before passing it on (RVA 0x12d4).
  // A travelling toy's ground sounds in its current room, while toySound uses its original room's bank.
  function dropSound(at) {
    if (bathtub) return; // PlayFoleySound skips pickup and release (BathTub RVA 0x2130).
    if (rattle) toySound(kind + "-drop");
    if (!(kind === "firetruck" || ducky || sponge || rag || dropper || book || doll)) groundContact(at);
    toySound(rattle ? kind + "-plastic" : foley + "-drop");
  }
  function handPoint(event) {
    const matrix = svg.getScreenCTM();
    if (!matrix) return;
    const point = svg.createSVGPoint();
    point.x = event.clientX;
    point.y = event.clientY;
    const local = point.matrixTransform(matrix.inverse());
    return [Math.floor(local.x), Math.floor(local.y)];
  }
  function holdPoint(frame) {
    // ToySprite3D::PutToyInHand holds the toy by the ball at field 0x452c, which each frame places (VA 0x67c125): the
    // Rattle by ball 0 and the Medicine Dropper by ball 4 (VA 0x6243fc). An added garment has no such ball and hangs
    // from its middle.
    if (turning || dropper || doll) return frame.getAttribute("data-hold").split(",").map(Number);
    // AlpoSprite's default GetHoldMagic is (128,90); Intercom overrides it with (300,300), and so do Sprite_Drum
    // (VA 0x598b90) and the Train's and the Plane's own (module RVA 0x11f0, babyz/toys.md#the-train-and-the-plane), and
    // the Rubber Ducky's (module RVA 0x1410), the Sponge's and the Rag's (module RVA 0x11f0), the Cracker Box's and
    // its crackers' (module RVA 0x25c0, 0x2540-0x25a0) and the Cookie Jar's (module RVA 0x1600). The cookie's is
    // (315, 308) (Cookie Jar RVA 0x1e90). A diaper's is Clot::GetHoldMagic, the Drum's code (VA 0x598b90), and the
    // Block Bucket's slot holds that routine too, a block's and a Kitchen Magnet's.
    if (kind === "cookie") return [315, 308];
    // The Towel's is (300, 350) and the Thermometer's (330, 300) (Towel RVA 0x11f0, Thermometer GetHoldMagic). The
    // Medicine Bottle and both potted plants use (300, 300) (Medicine Bottle RVA 0x1210, plant modules RVA 0x1160).
    if (towel) return [300, 350];
    if (thermometer) return [330, 300];
    return toySprite && !drum && !trainOrPlane && !ducky && !sponge && !rag && !box && !treat && !garment && !bottle &&
      !bucket && !block && !book && !magnet && !plant ? [128, 90] : [300, 300];
  }
  function carry([x, y]) {
    const [holdX, holdY] = holdPoint(current);
    return [x - holdX, y - holdY];
  }
  function place([x, y], inMotion = false) {
    const before = surprise ? translation() : null;
    toy.setAttribute("transform", `translate(${x} ${y})`);
    if (bathtub) moveTub();
    if (surprise) surprise.moved(x - before[0], y - before[1], [x, y], inMotion || pointer !== null || pending.has("motion"));
    if (pointer === null) {
      lastFreePosition = [x, y];
      positionDirty = true;
    }
  }
  function positionInset() {
    const [x, y] = current.getAttribute("data-inset").split(",");
    inset.setAttribute("x", x);
    inset.setAttribute("y", y);
  }
  function releasePhoto() {
    const url = photo && inset?.getAttribute("href");
    if (url) toy.ownerDocument.defaultView.URL.revokeObjectURL(url);
  }
  if (inset) positionInset();
  if (pictureFrame && !inset) {
    const inside = current.getAttribute("data-inset");
    const [, , w, h] = inside?.split(",").map(Number) ?? [];
    function addInset() {
      inset = toy.ownerDocument.createElementNS("http://www.w3.org/2000/svg", "image");
      inset.setAttribute("display", "none");
      inset.setAttribute("width", w);
      inset.setAttribute("height", h);
      positionInset();
      toy.append(inset);
    }
    function framePhoto(reference) {
      photo = {key: reference.key, id: reference.id};
      if (!inside) return;
      addInset();
      toy.ownerDocument.dispatchEvent(new CustomEvent("babyz-frame-inset", {
        detail: {image: inset, photo, width: w, height: h},
      }));
    }
    if (validRect && typeof saved.photo?.key === "string" && typeof saved.photo.id === "string") framePhoto(saved.photo);
    if (floorFrame && inside && svg.getAttribute("display") !== "none") {
      if (validRect && typeof saved.picture === "string") picture = saved.picture;
      function showPicture(url, restored) {
        if (away) return;
        // A slow gallery lookup may still be drawing to its own image. Replace it only after a valid inset.
        if (photo) {
          releasePhoto();
          inset.remove();
          inset = null;
          photo = null;
        }
        if (!inset) addInset();
        inset.setAttribute("href", url);
        inset.removeAttribute("display");
        picture = url;
        if (!restored) {
          lastFreePosition ??= translation();
          positionDirty = true;
          if (pointer === null && !pending.has("motion")) savePosition();
          // As with a new camera frame, reload needs both the copy and its picture.
          try {
            return JSON.parse(clock.localStorage?.getItem(storageKey) ?? "null")?.picture === url &&
              readMembership(room, clock).copies.includes(entry);
          } catch {
            return false;
          }
        }
      }
      toy.ownerDocument.dispatchEvent(new CustomEvent("babyz-picture-frame", {
        detail: {frame: toy, width: w, height: h, picture, show: showPicture},
      }));
    }
    toy.addEventListener("babyz-camera-drop", ({detail}) => {
      // BabyPhotos::on_add_photo_to_new_photo_frame sets the physical flag and positions the frame at
      // (half the shell width, GetHorizonAt + 50) before loading its picture (0x5040d1-0x50417d).
      const middle = Math.floor(width / 2);
      const floor = horizons?.length && cell > 0 ? horizons[Math.min(horizons.length - 1, Math.floor(middle / cell))] : 0;
      place([Math.max(-left, Math.min(width - right, middle - left - Math.floor((right - left) / 2))),
             Math.max(-top, Math.min(height - bottom, floor + 50 - top - Math.floor((bottom - top) / 2)))]);
      show(rest);
      framePhoto(detail);
      savePosition();
    });
  }
  // Sprite_Block_X1 checks GetSpeed and GetAngle separately (0x617035, 0x617061).
  // The Red Toy Car always answers 10 (RVA 0x12b0), even between drives. Its
  // physics angle survives a roll (0x6485f8) and is independent of its steering.
  let carAngle = 0;
  function carBump(vx, vy, rolling = true) {
    if (vx || vy) carAngle = Math.atan2(vy, vx);
    if (!scene.babyzHasBlockStructure) return;
    scene.dispatchEvent(new CustomEvent("babyz-block-bump", {detail: {
      toy, rect: drawRect(), vx: 10 * Math.cos(carAngle), vy: 10 * Math.sin(carAngle), rolling,
    }}));
  }
  // The toy as the motion needs it (startMotion). The Rattle's update reads the speed and the bounce the motion tells.
  const motionBody = {
    toy, scene, horizons, materials, cell, ledges, landsOnLedges: !pillow && !car, width, height, elasticity, drawRect,
    place(at) {
      const before = lastFreePosition;
      place(at, true);
      if (stacker && before && (before[0] !== at[0] || before[1] !== at[1])) stacker.moved();
    },
    draw, friction: () => friction, stacker: () => stacker, bounds: () => frameBounds(current),
    position: () => lastFreePosition, rest: savePosition, carBump: car ? carBump : undefined,
    next: (update, addVelocity) => nextTick("motion", update, updateMs, addVelocity),
    roll: ball ? rollFrame : undefined,
    moved(pace) {
      speed = pace;
    },
    bounced() {
      bounced = true;
    },
    contact() {
      // These modules also play the ground for a floor contact (type 4), before their own drop sound.
      if (ball || can || box || seedBox || machine || bathtub) groundContact(lastFreePosition);
      if (bathtub) return;
      toySound(foley + (car ? "-crash" : "-contact"));
    },
  };
  // After a toy has been placed, another sprite can move behind it or a changed frame can
  // leave its feet above the floor (0x648742–0x6489aa). Leave first-entry display positions alone.
  if (!car) toy.babyzCheckRest = (rect, behind) => {
    // An imported placement can override the stock adjectives. Only start a passive fall
    // that gravity and friction can bring to rest, including when pagehide drains the motion.
    if ((!lastFreePosition && !validRect) ||
        !(Number(toy.dataset.gravity ?? 50) > 0) || friction <= 0 || friction > 100 || elasticity > 100 ||
        away || pointer !== null || keysPointer !== null || turnTimer !== null || liftTimer !== null ||
        pending.has("motion") || pending.has("filmstrip") || floating || phase === "live" ||
        ((wallToy || magnet) && !physical) || babyHolds() || toy.dataset.held || scene.dataset.heldToy === toy.id ||
        toy.dataset.blockStructure || toy.dataset.chestSlot !== undefined || supported() ||
        toy.dataset.tubSlot !== undefined || toy.dataset.cabinetSlot !== undefined || inSurpriseBox) return;
    if (needsFall(motionBody, rect, behind)) startMotion(motionBody, translation(), 0, 0, true);
  };
  function startToyMotion(origin, dx, dy, moveCar = false) {
    // Only a drop can start the Red Toy Car's physics (RVA 0x165a-0x16e2). The room clips the drawn
    // rectangle, so a still car falls only with its bottom at or above the smooth horizon, the mean
    // of the room's floor columns (SurfaceMap::ComputeSmoothHorizon, VA 0x609e81).
    if (car) {
      if (!moveCar || !horizons?.length) return;
      carAngle = Math.atan2(dy, dx);
      if (Math.hypot(dx, dy) < 0.5) {
        const horizon = Math.trunc(horizons.reduce((sum, y) => sum + y, 0) / horizons.length);
        if (drawRect()[3] > horizon) return;
        dx = dy = 0;
      }
    }
    // A clock that hangs is not physical and keeps its place, as the room's props do, whose flag it shares
    // (AlpoSprite's field 0x3ddf).
    if (floating || supported() || ((wallToy || magnet) && !physical)) return;
    bounced = false;
    startMotion(motionBody, origin, dx, dy);
  }
  function sampleHand(event, at) {
    return handSampler.sample(event, at);
  }
  // CursorSprite::HandleCursorWiggling (0x5dd5f5) reads the preceding twenty directions
  // once per update. A run of five or more samples doesn't count towards ten changes.
  // Follow only this drag, on the toy's own room timer, independently of the release speed.
  let stopWave = null;
  function watchWave(previous) {
    const directions = [], grip = toy.babyzGrip;
    function sample() {
      if (scene.closest?.("[hidden]")) return stopWave();
      if (directions.length === 20) {
        let changes = 0, same = 0;
        for (let i = 1; i < directions.length; i++) {
          if (directions[i] === directions[i - 1]) same++;
          else {
            if (same < 4) changes++;
            same = 0;
          }
        }
        if (changes < 10) directions.splice(0, 5);
        else {
          directions.length = 0;
          handEvent(4, grip);
          if (!grip.held) return;
        }
      }
      // A tie counts as right or down, even when the pointer is still.
      directions.push((heldAt[0] < previous[0] ? 1 : 2) + (heldAt[1] < previous[1] ? 0 : 2));
      previous = heldAt;
      timer = timers.setTimeout(sample, updateMs);
    }
    let timer = timers.setTimeout(sample, updateMs);
    stopWave = () => {
      grip.held = false;
      timers.clearTimeout(timer);
      stopWave = null;
    };
  }
  toy.ownerDocument.addEventListener("pointermove", event => {
    if (pointer !== null || !event.isPrimary || event.pointerType !== "mouse") return;
    const at = handPoint(event);
    if (at) {
      approached = true;
      sampleHand(event, at);
    }
  }, {capture: true, passive: true});
  function move(event) {
    if (tug.move(event)) return;
    if (event.pointerId === keysPointer) keysAt = handPoint(event) ?? keysAt;
    if (event.pointerId !== pointer) return;
    const at = handPoint(event);
    if (at) {
      sampleHand(event, at);
      if (!stopWave && heldAt && event.type === "pointermove" && !garment && !treat &&
          (at[0] !== heldAt[0] || at[1] !== heldAt[1])) {
        watchWave(heldAt);
      }
      heldAt = at;
      if (dropper) {
        toy.dataset.hand = at.join(",");
        // Until the next baby update the tip stays on the mouth, even if the pointer moves.
        if (dropperPose?.mouth) return;
      }
      place(carry(at));
      if (dirtyDiaper) checkGenie();
    }
  }
  // Shows a frame of a turning toy. Of a garment's frames only the upright one stays in the page.
  function showTurn(frame, rotationYZ = 0) {
    const last = current;
    shownTilt = rotationYZ;
    if (modelled) toy.append(frame);
    show(frame);
    if (modelled && last !== rest && last !== frame) last.remove();
  }
  function turnTo(next, rotationYZ = 0) {
    shownRoll = next;
    const roll = ((next + 128) & 255) - 128;
    if (Number(current.getAttribute("data-roll")) === roll && shownTilt === rotationYZ) return;
    const before = frameBounds(current);
    // The upright garment frame is reusable only when both angles are zero.
    const frame = (!rotationYZ && byRoll.get(roll)) || garmentFrame(toy, roll, rotationYZ);
    showTurn(frame, rotationYZ);
    if (floating || supported()) return;
    if (pointer !== null) {
      place(carry(heldAt));
      return;
    }
    // ScriptSprite::PopScriptOnHoldPoint keeps the midpoint of the drawn rectangle when the frame changes
    // (VA 0x4d5ed1). The page keeps the bottom of a toy at rest instead, so that it stays on what it lay on
    // (babyz/toys.md#the-rattle).
    const frameBoundsNow = frameBounds(frame);
    let [x, y] = lastFreePosition ?? translation();
    if (!pending.has("motion")) y += before.bottom - frameBoundsNow.bottom;
    place(clipToBounds([x, y], frameBoundsNow, activeBounds()));
  }
  function restTurn() {
    // ToySprite3D::Rest sets friction 40 and aims the roll at GetRestingZ, which the Rattle and the garments draw from
    // -8 to 8 (VA 0x67d3bf, 0x58b890, Rattle RVA 0x1630).
    friction = doll ? physics.friction : 40;
    aimRoll(fudger, doll ? 0 : draw(17) - 8);
  }
  function tossTurn() {
    // ToySprite3D::Toss sets friction 3 and spins the roll by 16 to 31 units each update, either way (VA 0x67d344).
    friction = 3;
    const way = draw(2) ? 1 : -1;
    driftRoll(fudger, (16 + draw(16)) * way);
  }
  function letGo(throwSpeed) {
    // ToySprite3D::RunClicksDropped rests a toy that leaves the hand at 30 or slower and tosses it otherwise
    // (VA 0x67b00a-0x67b02c).
    speed = throwSpeed;
    if (throwSpeed <= 30) restTurn();
    else tossTurn();
  }
  // Both hands keep ball 0 under the grip. Only a change of angles needs another picture.
  if (toy.dataset?.rattleModel) toy.addEventListener("babyz-rattle-align", ({detail: {point, yaw, roll, rotationYZ}}) => {
    if (babyHolds()) alignRattle(point, yaw, roll, rotationYZ);
  });
  function alignRattle(point, yaw, roll, rotationYZ) {
    if (!rattlePose || yaw !== rattlePose.yaw || roll !== shownRoll || rotationYZ !== rattlePose.rotationYZ) {
      const detail = {model: rattlePose?.model ?? JSON.parse(toy.dataset.rattleModel), yaw, roll, rotationYZ};
      toy.ownerDocument.dispatchEvent(new CustomEvent("babyz-rattle-frame", {detail}));
      if (detail.frame) {
        toy.append(detail.frame);
        show(detail.frame);
        rattlePose?.frame.remove();
        rattlePose = detail;
        shownRoll = roll;
      } else turnTo(roll);
    }
    place(carry(point));
  }
  function releaseRattlePose() {
    if (!rattlePose) return;
    // Resume the loose Rattle's roll at the last grip. The loose frames have no yaw or YZ rotation.
    const [x, y] = translation(), [hx, hy] = holdPoint(current);
    show(byRoll.get(shownRoll));
    rattlePose.frame.remove();
    rattlePose = null;
    place(carry([x + hx, y + hy]));
  }
  function showDoll(frame) {
    const last = current;
    if (last !== frame) {
      toy.append(frame);
      show(frame);
      last.remove();
    }
    rest = frame;
    toy.dataset.toyHold = frame.getAttribute("data-hold");
  }
  // AlignToChrz (0x67b5c4) moves the doll's ball 18 to the baby's hand. Reattach on a change of
  // either pose, including a doll transition while the baby stays still.
  let dollAt;
  function alignDoll() {
    const [x, y] = current.getAttribute("data-baby-hold").split(",").map(Number);
    place([dollAt[0] - x, dollAt[1] - y]);
  }
  if (doll) toy.addEventListener("babyz-doll-align", ({detail: {point, turn, roll}}) => {
    if (!babyHolds()) return;
    dollAt = point;
    alignDoll();
    if (doll.aim(turn) || roll !== fudger.target) {
      aimRoll(fudger, roll);
      nextDollFrame();
    }
  });
  function nextDollFrame() {
    if (turnTimer === null) turnTimer = timers.setTimeout(dollTick, updateMs);
  }
  function dollTick() {
    turnTimer = null;
    if (pointer === null && !babyHolds()) {
      const pace = pending.has("motion") ? speed : 0;
      if (pace < 20) aimRoll(fudger, 0);
      if (pace <= 30 && friction === 3) restTurn();
      if (pace > 30 && bounced) tossTurn();
      bounced = false;
    }
    shownRoll = updateRoll(fudger, shownRoll);
    const before = frameBounds(current), {frame, more} = doll.step(shownRoll);
    showDoll(frame);
    // The player's grip stays on ball 6 even when a baby has just given up the doll.
    if (pointer !== null) place(carry(heldAt));
    else if (babyHolds() && dollAt) alignDoll();
    else if (supported()) lastFreePosition = translation();
    else if (!babyHolds()) {
      const frameBoundsNow = frameBounds(frame);
      let [x, y] = translation();
      if (!pending.has("motion")) y += before.bottom - frameBoundsNow.bottom;
      place(clipToBounds([x, y], frameBoundsNow, activeBounds()));
    }
    if (more || shownRoll !== (babyHolds() ? fudger.target : 0) || fudger.mode === "drift" || fudger.velocity) nextDollFrame();
    else savePosition();
  }
  function turnTick() {
    turnTimer = null;
    // While the hand holds it, the Rattle swings toward upright under the hand's moves (Rattle RVA 0x1350-0x13d8).
    // ScriptSprite::UpdateSwing, which a garment keeps, passes the hand's x with the other sign (VA 0x4dd238).
    if (pointer !== null) swingRoll(fudger, modelled ? -heldAt[0] : heldAt[0]);
    else if (modelled || !babyHolds()) {
      // Sprite_Rattle::RunUpdate aims the roll at the resting roll while the speed is below 20 (VA 0x6a81db), then
      // ToySprite3D::RunUpdate rests a tossed toy that slowed to 30 or tosses a faster one that has bounced
      // (VA 0x67ac1e-0x67ac8c).
      // A toy that no motion moves is still.
      const pace = pending.has("motion") ? speed : 0;
      if (pace < 20 && !modelled) aimRoll(fudger, restRoll);
      if (pace <= 30) {
        if (friction === 3) restTurn();
      } else if (bounced) tossTurn();
      bounced = false;
    }
    const roll = updateRoll(fudger, shownRoll);
    if (depthSwing) {
      // UpdateSwing divides y (Rattle RVA 0x13da) or -y (ScriptSprite VA 0x4dd36d) by
      // GetInvSinAfterTilt, round(1 / sin(7 * 2π / 256)) = 6 at 0x4839a6–0x483a10.
      swingRoll(depthSwing, Math.trunc((modelled ? -heldAt[1] : heldAt[1]) / 6));
      depthSwing.angle = updateRoll(depthSwing, depthSwing.angle);
    }
    if (modelled) turnTo(roll, depthSwing?.angle);
    else if (depthSwing?.angle) alignRattle(heldAt, 0, roll, depthSwing.angle);
    else {
      if (depthSwing) releaseRattlePose();
      turnTo(roll);
    }
    // On the release update GetDropped still sees the previous holder. Sprite_Rattle::RunUpdate reads
    // the roll after ToySprite3D has shown its frame and doubles the aim rate (VA 0x6a8273-0x6a82e1).
    if (rattleDropped && pointer === null && !babyHolds()) {
      fudger.top = 20;
      aimRoll(fudger, shownRoll > 0 ? 64 : -64);
    }
    rattleDropped = false;
    // The Rattle shakes when its draw point moved more than 25 pixels since the last update (VA 0x6a82e6-0x6a843f).
    const [x, y] = translation();
    if (!modelled && roundAway(Math.hypot(x - drawn[0], y - drawn[1])) > 25) {
      toySound(kind + "-shake");
    }
    drawn = [x, y];
    const still = fudger.mode === "aim" && fudger.velocity === 0 && shownRoll === fudger.target;
    if (pointer !== null || pending.has("motion") || !still) turnTimer = timers.setTimeout(turnTick, 30);
    else savePosition();
  }
  function lift(index, sequence = grabbed) {
    // ToySprite::RunClicksGrabbed pushes the grabbed group, which shows its frames once, one in each update, and keeps
    // the last (VA 0x679cce, Filmstrip::Update VA 0x4ab497). A pillow's update pushes the group again in the update
    // after its last frame while the hand holds it, so it sways in the hand (Sprite_Pill::RunUpdate, VA
    // 0x6a58a2-0x6a5953). The Flowers' update pushes GrabbedA for the bowl the same way (Flowers RVA 0x2e76-0x2ee6).
    // The bowl's grab drops the frames to come and names no group of its filmstrip (VA 0x696572, 0x679d24), so the
    // bowl's update pushes GrabbedA in the update of the grab, which runs the clicks first (Oberon::Run, VA 0x5f3287).
    liftTimer = null;
    show(sequence[index]);
    if (index + 1 < sequence.length) liftTimer = timers.setTimeout(() => lift(index + 1, sequence), updateMs);
    else if (pillow || bowl) liftTimer = timers.setTimeout(() => lift(0), 30);
    else if (dropper && toy.dataset.dropperModel && scene.babyzAimAtContainer) liftTimer = timers.setTimeout(aimDropper, updateMs);
  }
  function drawRect() {
    const [x, y] = translation(), {left, top, right, bottom} = frameBounds(current);
    return [x + left, y + top, x + right, y + bottom];
  }
  // Back is in filmstrip coordinates. The front starts at its prepared room position, so move the
  // water by the displacement of Back. FixRects and GetSitAlignPoint follow the same draw rectangle.
  const tubStart = bathtub && translation();
  function moveTub() {
    const [x, y] = translation(), rect = drawRect();
    const [left, top, right, bottom] = rect;
    const seat = [Math.trunc((left + right) / 2), Math.trunc((top + bottom) / 2) + 10];
    scene.querySelector("#bathtub-water").setAttribute("transform", `translate(${x - tubStart[0]} ${y - tubStart[1]})`);
    scene.dataset.bathtubRect = rect.join(",");
    scene.dataset.bathtub = seat.join(",");
    scene.dispatchEvent(new CustomEvent("babyz-tub-move", {detail: {seat, rect}}));
    for (const guest of scene.querySelectorAll("[data-tub-slot]")) guest.babyzPositionInTub();
  }
  // FixRects gives the tub two places 65 pixels in from each side, 30 below the top (RVA 0x29ca).
  // PositionToysInTub sets the draw point of the current frame on each update (RVA 0x2ce0).
  function tubOrigin(slot, {left, top, right, bottom}) {
    const [l, t, r] = tubRect();
    return [(slot ? r - 65 : l + 65) - Math.floor((left + right) / 2), t + 30 - Math.floor((top + bottom) / 2)];
  }
  function floatGuest(guest, slot, bounds, saveGuest) {
    // MoveAlpoInside refuses a busy place even if the other one is free (RVA 0x2474–0x259d).
    if (slot === undefined || scene.querySelector(`[data-tub-slot="${slot}"]`)) return null;
    const state = {slot, offset: 0, up: draw(100) < 50};
    guest.dataset.tubSlot = String(slot);
    guest.babyzPositionInTub = () => {
      const frame = bounds();
      const [x, y] = tubOrigin(slot, frame);
      // A moved tub can put the top of a bottle outside the room. Keep a valid fallback for a saved slot.
      state.at = [Math.max(-frame.left, Math.min(width - frame.right, x)),
                  Math.max(-frame.top, Math.min(height - frame.bottom, y))];
      guest.setAttribute("transform", `translate(${x} ${y - Math.trunc(state.offset)})`);
    };
    guest.babyzSaveTubPlace = saveGuest;
    guest.babyzPositionInTub();
    state.tick = () => {
      if (scene.closest?.("[hidden]")) return;
      const before = Math.trunc(state.offset);
      sloshToy(state, draw);
      if (Math.trunc(state.offset) !== before) guest.babyzPositionInTub();
    };
    return state;
  }
  function floatTick() {
    if (!floating) return;
    floating.tick();
    nextTick("tub", floatTick);
  }
  function positionInCrib() {
    // Sprite_Crib::Draw rechecks the current frame's half sizes, so a wide drop or a new pose
    // can move the centre farther from the bars. Adjective 5 puts a doll lower (0x671b00–0x671cbc).
    const {left, top, right, bottom} = frameBounds(current);
    const half = Math.trunc((right - left) / 2);
    const x = Math.max(crib[0] + 10 + half, Math.min(crib[2] - 10 - half, Number(toy.dataset.cribX)));
    const y = crib[3] - 90 + (doll || Number(toy.dataset.toyAdjectives?.split(",", 6)[5]) === 100 ? 25 : 0);
    toy.dataset.cribX = String(x);
    toy.setAttribute("transform", `translate(${x - left - half} ${y - bottom})`);
    // Save a centre independent of the width of the drop animation.
    const bounds = frameBounds(rest);
    lastFreePosition = [x - Math.trunc((bounds.left + bounds.right) / 2), y - bounds.bottom];
  }
  function dropInCrib(point) {
    // Sprite_Crib::GetDropTest checks the centre and counts the toys, independently of the baby seats.
    if (!crib || !within(point, crib) || scene.querySelectorAll("[data-crib-x]").length >= 10) return;
    if (wallToy) settle(true);
    toy.dataset.cribX = String(point[0]);
    positionInCrib();
  }
  function floatAt(slot) {
    floating = floatGuest(toy, slot, () => frameBounds(current), () => {
      if (!floating) return;
      const restBounds = frameBounds(rest);
      const [x, y] = tubOrigin(floating.slot, restBounds);
      lastFreePosition = [Math.max(-restBounds.left, Math.min(width - restBounds.right, x)),
                          Math.max(-restBounds.top, Math.min(height - restBounds.bottom, y))];
      positionDirty = true;
      savePosition();
    });
    if (!floating) return;
    // Keep the resting frame at the waterline, independent of the drop animation and the current bob.
    lastFreePosition = tubOrigin(slot, frameBounds(rest));
    nextTick("tub", floatTick);
  }
  function tubSlotAt([x, y]) {
    if (!scene.dataset.bathtubRect) return;
    const [left, top, right, bottom] = tubRect();
    if (!within([x, y], [left, top - 10, right, bottom - 30])) return;
    // Compare the rounded distances. A tie goes to the right (RVA 0x237e–0x2483).
    const distance = at => Math.round(Math.hypot(x - at, y - (top + 30)));
    return distance(left + 65) < distance(right - 65) ? 0 : 1;
  }
  if (bathtub) {
    // The Milk Bottle has its own grip and resting drawing. It shares the Ducky's two places.
    scene.babyzFloatBottle = (bottle, [left, top, right, bottom], point, slot, saveGuest) =>
      floatGuest(bottle, slot ?? tubSlotAt(point), () => ({left, top, right, bottom}), saveGuest);
    scene.dispatchEvent(new Event("babyz-tub-ready"));
  }
  // Bind new blocks to the bucket's room before the stacker records a position or looks for neighbours.
  if (startingScene) arriveIn(startingScene);
  else if (changesRoom && validRect && saved.destination && svg.getAttribute("display") !== "none") {
    const rooms = toy.ownerDocument.querySelectorAll("section.house-room");
    const target = Array.from(rooms).find(section => section.dataset.room === saved.destination);
    if (target) arriveIn(target.querySelector(".scene"));
  }
  if (validRect && saved.crib === true && saved.chest === undefined) {
    dropInCrib([Math.trunc((rect[0] + rect[2]) / 2), Math.trunc((rect[1] + rect[3]) / 2)]);
  }
  // Restore a tray place only after the saved destination has supplied its chairs.
  if (tray && validRect && saved.chest === undefined && Number.isInteger(saved.tray) &&
      saved.tray >= 0 && saved.tray < 6 && !scene.querySelector(`[data-chair-slot="${saved.tray}"]`)) {
    const second = scene.dataset.secondChairTray && toy.ownerDocument.getElementById("second-chair");
    if (saved.tray < 3 || second) {
      toy.dataset.chairSlot = String(saved.tray);
      if (saved.tray >= 3) second.removeAttribute("display");
      // A moved chair resets on reload. Keep the slot claimed while the Kitchen sets up its tray positions.
      const kitchen = scene.querySelector("#kitchen-fridge");
      if (kitchen && kitchen.dataset.ready === undefined) {
        kitchen.addEventListener("babyz-chair-ready", positionOnTray, {once: true});
      } else positionOnTray();
    } else {
      // A layout without the second chair leaves each item on the floor, as for food in kitchen-fridge.mjs.
      const x = Math.trunc(width * (saved.tray - 2) / 4) - Math.trunc((right - left) / 2);
      const dx = Math.max(-left, Math.min(width - right, x - left));
      toy.setAttribute("transform", `translate(${dx} ${height - bottom})`);
    }
  }
  if (bathToy && scene.dataset.bathtubRect && validRect && [0, 1].includes(saved.tub) && saved.chest === undefined) {
    floatAt(saved.tub);
  }
  // Kitchen Magnet.toy, RunClicksDropped (RVA 0x1ae0). Use the centre of GrabbedA, even for a fast throw.
  // A letter sticks only to a shut door, even when both cabinets are in reach.
  const [freezer, refrigerator] = magnet ? rectangles(scene.dataset.magnetZones) : [];
  const fridge = magnet ? scene.querySelector("#kitchen-fridge") : null;
  function magnetPoint() {
    const [left, top, right, bottom] = drawRect();
    return [Math.trunc((left + right) / 2), Math.trunc((top + bottom) / 2)];
  }
  function dropMagnet() {
    const point = magnetPoint();
    const onFreezer = fridge.dataset.freezerOpen !== "true" && within(point, freezer);
    const onFridge = fridge.dataset.open !== "true" && within(point, refrigerator);
    settle(!onFreezer && !onFridge);
    positionDirty = true;
  }
  function followDoor() {
    // Draw checks the complete refrigerator door against Stuck, whose centre can differ from GrabbedA's
    // (RVA 0x1dd0). The refrigerator toggles the display of the letters on it (kitchen-fridge.mjs).
    const point = magnetPoint();
    delete svg.dataset.fridgeShown;
    delete svg.dataset.freezerShown;
    // A saved letter can be on a different door by the time the doors' saved states have loaded.
    const onFridge = within(point, rectangles(fridge.dataset.container)[0]);
    if (!physical) svg.dataset[onFridge ? "fridgeShown" : "freezerShown"] = "shut";
    if (!physical && fridge.dataset[onFridge ? "open" : "freezerOpen"] === "true") svg.setAttribute("display", "none");
    else svg.removeAttribute("display");
    // RunAlways lets go after three consecutive updates outside both insets (RVAs 0x13d6–0x14a5).
    // A stuck letter stays still, so only one already outside the insets needs the countdown.
    if (physical || within(point, freezer) || within(point, refrigerator)) return;
    function check(left) {
      nextTick("magnet", () => {
        if (left > 1) return check(left - 1);
        settle(true);
        followDoor();
        lastFreePosition = translation();
        positionDirty = true;
        playFrames([...dropped, rest]);
        startToyMotion(lastFreePosition, 0, 0);
        savePosition();
      });
    }
    check(3);
  }
  if (magnet || treat || block) toy.dataset.toyHold = holdPoint(rest).join(",");
  if (magnet) followDoor();
  // A treat box's band: its draw rectangle's top TREAT_BAND rows (Sprite_TBox::FixRects, VA 0x6aa29e). The Cookie
  // Jar's FixRects then makes its own band, which the treat takes as its grab rectangle at the next FixRects of a jar
  // that has not moved: while the lid is open, the part below the top third, 3/10 of the jar's height, and while it is
  // shut, none (Cookie Jar RVA 0x1780-0x1921).
  function band() {
    const [left, top, right, bottom] = drawRect();
    // A seed box's band is its draw rectangle's top SEED_BAND rows (Sprite_SBox::FixRects, VA 0x6a991d).
    if (seedBox) return [left, top, right, top + SEED_BAND];
    if (bucket) return [left, top, right, top + BLOCK_BAND];
    if (!jar) return [left, top, right, top + TREAT_BAND];
    const below = top + Math.trunc((bottom - top) / 3);
    return current === lidOpen ? [left, below, right, below + Math.trunc(3 * (bottom - top) / 10)] : [0, 0, 0, 0];
  }
  // The room's treats of the box's kind, one hidden model for each class, and the class of the treat the box keeps.
  // GetNewTrea makes a treat when the box becomes a host and again when the hand takes it out, and the Cracker Box's
  // slot +0x3f4 draws its class by rand2(1, 4) (Sprite_TBox VA 0x6aa062, 0x6aa25f, 0x6aa5c7, Cracker Box RVA 0x2080).
  // The Cookie Jar's makes its one cookie without a draw (Cookie Jar RVA 0x1750). The treat inside is not drawn: the
  // box's own frames show its treats. The page draws the class when it binds the box and keeps no record of it.
  // A seed box keeps one seed the same way: Sprite_SBox::GetNewSeed makes a seed when the box becomes a host and again
  // when the hand takes it out, each a new seed of the box's one class, and plays no sound (VA 0x6a96e1, 0x6a98de,
  // 0x6a9c46, Tulip, Daisy and Rose Seeds RVA 0x16c0).
  // The Block Bucket keeps one block the same way: get_new_block makes a block when the bucket becomes a host and
  // again when its block leaves it, and a new block draws one of its twelve filmstrips (VA 0x615f84, 0x615cd9,
  // 0x616621). The slot +0x354 that get_new_block calls plays a sound only for a bucket that moves at 30 or faster, so
  // a bucket at rest gives its block without one (babyz/toys.md#the-block-bucket).
  // A box that travelled still dispenses copies of its own model, including after a reload.
  const treats = box || seedBox || bucket ? Array.from(home.querySelectorAll(
    `.movable-toy [data-toy-kind="${treatKind ?? seedKind ?? "block"}"]:not([id*="-closet-"])`)) : [];
  const drawClass = () => treats.length > 1 ? draw(treats.length) : 0;
  let treatClass = drawClass();
  // Both constructors set GetSBoxable and GetTBoxable (VA 0x6a8718, 0x6a9e08). Only the box's usual kind is
  // deleted on return. The other kind joins the host at the end (0x6a9818, 0x6aa199, 0x5e669c).
  function storeInBox(holder) {
    const contents = boxContents.get(holder);
    if (!contents || (treat ? !BOX_SEEDS[holder.dataset.toyKind] : !BOX_TREATS[holder.dataset.toyKind])) return false;
    if (holder.ownerSVGElement.getAttribute("display") === "none" &&
        holder.dataset.chestSlot === undefined && holder.dataset.shelfSlot === undefined) return false;
    insideBox = {holder, index: contents.length};
    contents.push({toy, discard() { away = true; putAway(); }});
    svg.setAttribute("display", "none");
    timers.clearTimeout(growTimer);
    growTimer = null;
    timers.clearTimeout(flowerTimer);
    flowerTimer = null;
    stopPlaneFlight();
    return true;
  }
  if (box || seedBox) boxContents.set(toy, []);
  // A toy that can hide inside an open Surprise Box exposes this minimal interface to web/babyz/surprise.mjs.
  const surpriseGuest = canHideInSurprise ? {
    toy, svg, drawRect, translation,
    placeAt(at) {
      place(at);
      lastFreePosition = at;
      positionDirty = true;
    },
    shift(dx, dy, hostBusy = false) {
      const [x, y] = translation();
      place([x + dx, y + dy]);
      if (pointer === null && !pending.has("motion") && !hostBusy) savePosition();
    },
    save() {
      if (pointer === null && !pending.has("motion")) savePosition();
    },
    setHost(hostBox) {
      inSurpriseBox = hostBox;
      if (hostBox) toy.dataset.surpriseHost = hostBox.id;
      else delete toy.dataset.surpriseHost;
    },
    setHidden(hidden) {
      if (hidden) svg.setAttribute("display", "none");
      else if (!away && toy.dataset.chestSlot === undefined && toy.dataset.shelfSlot === undefined) {
        svg.removeAttribute("display");
      }
    },
    moveTo(target) {
      arriveIn(target);
      lastFreePosition = translation();
      positionDirty = true;
      savePosition();
    },
    discard() {
      inSurpriseBox = null;
      delete toy.dataset.surpriseHost;
      away = true;
      putAway();
    },
  } : null;
  if (canHideInSurprise && validRect && !supported() && Array.isArray(saved?.surpriseBox) && saved.surpriseBox.length === 2) {
    const [source, name] = saved.surpriseBox;
    if (typeof source === "string" && typeof name === "string") {
      const waiting = waitingForSurprise.get(toy.ownerDocument) ?? [];
      waiting.push({
        restore(toys, final) {
          const host = toys.get(source + "\n" + name);
          const detail = {guest: surpriseGuest, accepted: false};
          host?.dispatchEvent(new CustomEvent("babyz-surprise-restore", {detail}));
          if (detail.accepted) return true;
          if (final) {
            lastFreePosition = translation();
            positionDirty = true;
            savePosition();
          }
          return false;
        },
      });
      waitingForSurprise.set(toy.ownerDocument, waiting);
    }
  }
  if (validRect && isClosetCopy(toy) && (treat || (sown && phase === "seed")) && !supported() &&
      Array.isArray(saved.box) && saved.box.length === 3) {
    const [source, name, index] = saved.box;
    if (typeof source === "string" && typeof name === "string" && Number.isSafeInteger(index) && index >= 0) {
      const waiting = waitingForBox.get(toy.ownerDocument) ?? [];
      waiting.push({index, restore(toys) {
        if (storeInBox(toys.get(source + "\n" + name))) return;
        // A missing box leaves its contents loose at their last saved positions.
        lastFreePosition = translation();
        positionDirty = true;
        savePosition();
      }});
      waitingForBox.set(toy.ownerDocument, waiting);
    }
  }
  // AlpoSprite::RunClicks gives the treat to the hand and moves it into the room, and the empty box makes the next
  // one, whose MoveAlpoInside is followed by the box's foley type 1, a slow drop (VA 0x64029f, 0x6aa5c7).
  function takeTreat(press) {
    // Host::RunClicks asks the last child first. Removing it leaves the normal treat or seed inside, so the
    // box makes no replacement and plays no refill sound (VA 0x5e3873, 0x6aa25f, 0x6a98de).
    const stored = boxContents.get(toy)?.at(-1);
    if (stored) {
      stored.toy.dispatchEvent(new CustomEvent("babyz-closet-grab", {detail: press}));
      return true;
    }
    const model = treats[treatClass];
    if (!model) return false;
    giveCopy(toy.ownerDocument, model, press, clock, undefined, bucket ? toy : null);
    treatClass = drawClass();
    if (box) dropSound(translation());
    return true;
  }
  // Sprite_TBox and Sprite_SBox::GetDropTest (VA 0x6aa08f, 0x6a970e) both stop the search inside a room box's
  // band. Only the last drawn box gets to take a matching toy (2). Even a refusal (1) shields the sprites below.
  // Sprite_Block_Bucket_X1::GetDropTest (VA 0x615b7d) only answers a block overlapping its full draw rectangle.
  if (box || seedBox || bucket) {
    inRoom("babyz-drop-test", ({detail}) => {
      if (away || pointer !== null || babyHolds() || supported() || floating || svg.getAttribute("display") === "none") {
        return;
      }
      if (bucket) {
        if (detail.kind !== "block") return;
        const [l, t, r, b] = detail.rect, [left, top, right, bottom] = drawRect();
        if (l >= right || t >= bottom || left >= r || top >= b) return;
      } else if (!within(detail.point, band())) return;
      detail.offer(toy);
    });
  }
  if (box || seedBox) {
    inRoom(box ? "babyz-treat-drop" : "babyz-seed-drop", event => {
      if (event.detail.receiver === toy) event.preventDefault();
    });
  }
  // AlpoSprite::SetUsed (VA 0x642f7b): a pillow with no frame to come shows UsedA and then RestingA, and either way it
  // plays its foley type 1, a slow drop.
  function pressPillow() {
    if (!pending.has("filmstrip")) {
      const next = index => {
        show(pressed[index] ?? rest);
        if (index < pressed.length) nextTick("filmstrip", () => next(index + 1));
      };
      next(0);
    }
    dropSound(translation());
  }
  // Sprite_Pill::GetDropTest (VA 0x6a5974) answers a toy let go gently when its draw rectangle, from half its height
  // down, overlaps the pillow's from a quarter of the pillow's height down, edges apart, and the pillow lies in a room.
  // It then presses the pillow (slot +0x354, SetUsed) and answers 1. AlpoSprite::RunClicks asks every sprite but the
  // toy itself (VA 0x640a0a), so a pillow offers itself, and the toy that is let go chooses (pointerup).
  if (pillow) {
    inRoom("babyz-pillow-drop", event => {
      const {toy: other, rect: [l, t, r, b], onto} = event.detail;
      if (other === toy || away || pointer !== null || svg.getAttribute("display") === "none") return;
      const [left, top, right, bottom] = drawRect();
      if (left < r && top + Math.trunc((bottom - top) / 4) < b && l < right && t + Math.trunc((b - t) / 2) < bottom) {
        onto.push({toy, press: pressPillow});
      }
    });
  }
  // Sprite_Dropper::RunClicksDropped takes the first sprite of toy type 34, a Medicine Bottle, whose byte 0x3dac is
  // clear and whose draw rectangle overlaps the dropper's, edges apart. It sets that byte and calls the bottle's
  // SetUsed, which puts the cap back on (cap, VA 0x6246e6, babyz/toys.md#the-medicine-dropper).
  if (bottle) {
    inRoom("babyz-dropper-return", event => {
      const [l, t, r, b] = event.detail.rect;
      if (capOn || event.defaultPrevented || away || svg.getAttribute("display") === "none") return;
      const [left, top, right, bottom] = drawRect();
      if (left < r && top < b && l < right && t < bottom) {
        event.preventDefault();
        event.detail.back = () => cap(true);
      }
    });
  }
  // PutToyInHand follows ball 4 until RunUpdateTugging holds ball 0 on the mouth (0x67b088–0x67b2fe).
  // Keep a single live frame. A moving mouth or pointer alone only translates the last drawing.
  let dropperPose = null;
  function aimDropper() {
    if (!dropperPose?.mouth) scene.babyzAimAtContainer(toy);
    liftTimer = timers.setTimeout(aimDropper, updateMs);
  }
  function turnDropper({yaw, rotationYZ, distance, mouth}) {
    if (pointer === null) return;
    const dose = toy.dataset.dose === "1";
    if (!dropperPose || dropperPose.yaw !== yaw || dropperPose.rotationYZ !== rotationYZ ||
        dropperPose.distance !== distance || Boolean(dropperPose.mouth) !== Boolean(mouth) || dropperPose.dose !== dose) {
      const detail = {model: dropperPose?.model ?? JSON.parse(toy.dataset.dropperModel),
                      room: {width, height}, pointTransform: dropperPose?.pointTransform,
                      yaw, rotationYZ, distance, mouth, dose};
      toy.ownerDocument.dispatchEvent(new CustomEvent("babyz-dropper-frame", {detail}));
      if (!detail.frame) return;
      toy.append(detail.frame);
      show(detail.frame);
      dropperPose?.frame.remove();
      dropperPose = detail;
    }
    dropperPose.mouth = mouth;
    if (mouth) {
      const [x, y] = current.getAttribute("data-tip").split(",").map(Number);
      place([mouth[0] - x, mouth[1] - y]);
    } else place(carry(heldAt));
  }
  // A baby that takes the dropper's dose empties it (SetMedicine(false), BabyStateSuckleSprite, VA 0x58b3c9-0x58b4dc),
  // and the exit of its suckle plays the dropper's foley type 5 (VA 0x58b1c3-0x58b1d5, web/babyz/entry-playback.mjs).
  if (dropper) {
    toy.addEventListener("babyz-dropper-turn", ({detail}) => turnDropper(detail));
    toy.ownerDocument.addEventListener("babyz-suckle-sprite-dose", event => {
      if (!away && event.detail?.toy === toy.id) dose(false);
    });
    toy.ownerDocument.addEventListener("babyz-suckle-sprite-end", event => {
      if (away || event.detail?.toy !== toy.id) return;
      if (dropperPose?.mouth) turnDropper({...dropperPose, mouth: null});
      toySound("medicine-dropper-in");
    });
  }
  // Sprite_Block_Bucket_X1::GetDropTest answers 2 for a block whose rectangle overlaps the bucket's (VA 0x615b7d), and
  // its MoveAlpoInside marks a block that the hand brings to be deleted (slot +0x7c,
  // AlpoSprite::SetShouldIBeDeleted, VA 0x642af6).
  if (bucket) {
    // At cue 2 the baby gets a fresh block. Leave treatClass for the hand. Both toys have the
    // same hold anchor, so the bucket's current transform gives the new block its first free position.
    toy.addEventListener("babyz-bucket-reach", ({detail}) => {
      if (away || pointer !== null || babyHolds() || svg.getAttribute("display") === "none" ||
          scene.closest?.("[hidden]")) return;
      const model = treats[drawClass()];
      if (model) detail.block = keptCopy(toy.ownerDocument, model, clock, undefined, toy);
    });
  }
  function keyUnder(at) {
    const [left, top] = drawRect();
    const index = PIANO_KEYS.findIndex(([from, to]) => within(at, [left + from, top, left + to, top + PIANO_KEY_HEIGHT]));
    return keyFrames[index] ? index + 1 : 0;
  }
  function cutFilmstrip() {
    // Filmstrip::JumpCut drops the frames still to come (VA 0x4ab45a).
    const filmstrip = pending.get("filmstrip");
    if (!filmstrip) return;
    timers.clearTimeout(filmstrip.id);
    pending.delete("filmstrip");
    if (!pending.has("motion")) savePosition();
  }
  // An event that the toy sends to every character with PushEventToAllChrz, which entry playback gives the baby of
  // the room (web/babyz/entry-playback.mjs pushed). The Floor Piano and the Drum send themselves as the event's sprite,
  // for the baby's goal 22, which plays music: their toy type, adjective 2, 37 and 25 (Floor Piano RVA 0x1b81, Drum RVA
  // 0x17e3), adjective 0 of 6, the kind ToySprite::InitToy gives a toy (VA 0x6790fc-0x67910f), and NiceNoisy,
  // adjective 34, of 100 (Floor Piano RVA 0x1c0d, Drum RVA 0x18cf, babyz/autonomous-play.md#playing-music). A plush
  // sends itself for the baby's goal 23, which plays with a toy: toy type 23 for the Dogz Plush and 13 for the Catz
  // Plush (Dogz and Catz Plush RVA 0x124d) and adjective 0 of 6 (babyz/autonomous-play.md#other-events).
  const sprite = piano || drum ? {type: piano ? 37 : 25, kind: 6, noisy: 100, toy}
    : book ? {type: 39, kind: 6, concept: 103, toy}
    : plush ? {type: kind === "dogz-plush" ? 23 : 13, kind: 6, toy} : null;
  if (sprite) toy.addEventListener("babyz-toy-sprite", event => { event.detail.sprite = sprite; });
  const pushEvent = (event, source) => toy.dispatchEvent(new CustomEvent("babyz-event-to-all", {
    bubbles: true, detail: {event, toy, sprite, ...source},
  }));
  // The document's hand also sends a toy event, with the cursor as its second sprite. Playback looks up the
  // toy's own sprite, including the Red Toy Car's moving target, when it handles the event.
  const handEvent = (event, wave) => toy.ownerDocument.dispatchEvent?.(
    new CustomEvent("babyz-event-to-all", {detail: {event, toy, fromHand: true, ...(wave && {wave})}}));
  // RunUpdate lowers the count at 0x45a0 on every 14th shell update for the piano, at 0x4538 on every 28th for
  // the drum (Floor Piano RVA 0x1464, Drum RVA 0x13b0). Read the house clock on a hit or room change,
  // without waking an idle instrument. Only standalone scenes need the elapsed-time estimate.
  let played = 0, lastPeriod = null;
  function decayPlayed() {
    const frame = toy.ownerDocument.getElementById?.("babyz-storage")?.shellFrame?.() ??
      (clock.performance?.now() ?? 0) / 30;
    const period = Math.floor(frame / (piano ? 14 : 28));
    if (lastPeriod !== null) played = Math.max(0, played - (period - lastPeriod));
    lastPeriod = scene.closest?.("[hidden]") ? null : period;
  }
  if (piano || drum) {
    for (const type of ["babyz-room-enter", "babyz-house-visit"]) toy.ownerDocument.addEventListener(type, decayPlayed);
    const keys = piano ? keyFrames.flatMap((frame, i) => frame ? [i + 1] : []) : beats.length ? [1] : [];
    if (keys.length) toy.setAttribute("aria-keyshortcuts", keys.join(" "));
  }
  // Each hit sends event 13, or event 17 on reaching three, which starts the count again
  // (Floor Piano RVA 0x1869-0x189d, Drum RVA 0x1579-0x15c0).
  // All hits count toward event 17. Only hits from the player can add the hand to a jam (0x532722).
  // A baby's hit sends the musician as the second sprite (0x6260cb, 0x6343fa). A listener can meet that baby.
  function pushPlayed(playedByHand, musician) {
    decayPlayed();
    played = (played + 1) % 3;
    pushEvent(played ? 13 : 17, playedByHand ? {playedByHand} : musician && {musician});
  }
  function playKey(key, playedByHand = true, musician) {
    // play_key plays the key's recording and shows its frame, and stop_playing_keys shows the resting frame again
    // (Floor Piano RVA 0x1840-0x1afe, 0x17d0-0x183d). A piano in the hand keeps its grabbed frames.
    toySound(kind + "-key" + key);
    pushPlayed(playedByHand, musician);
    if (pointer !== null) return;
    // Keep one update running while a key sounds, even if the hand joins a baby's note halfway through.
    if (!playedKey) {
      cutFilmstrip();
      nextTick("filmstrip", keysTick);
    }
    playedKey = key;
    show(keyFrames[key - 1]);
  }
  // HitPiano plays even under a held finger (0x633b97). While a press lasts, sample the
  // hand first and count down the baby's four updates even if the hand changes the note.
  let hitUpdates = 0;
  function hitKey(key, playedByHand = false, musician) {
    if (pointer !== null || !keyFrames[key - 1]) return;
    playKey(key, playedByHand, musician);
    hitUpdates = 4;
  }
  if (piano) toy.addEventListener("babyz-piano-hit", ({detail}) => hitKey(detail.key, false, detail.musician));
  function stopKeys() {
    playedKey = 0;
    hitUpdates = 0;
    cutFilmstrip();
    show(rest);
  }
  function keysTick() {
    // While a key plays and the press lasts, each update plays the key the hand has moved to and stops the keys once
    // the hand has left the piano (Floor Piano RVA 0x15af-0x16ba).
    if (keysPointer !== null) {
      if (!within(keysAt, drawRect())) return stopKeys();
      const key = keyUnder(keysAt);
      if (key && key !== playedKey) playKey(key);
    }
    if (hitUpdates > 0 && --hitUpdates === 0) stopKeys();
    else nextTick("filmstrip", keysTick);
  }
  function pressKeys(id, at) {
    keysPointer = id;
    keysAt = at;
    toy.setPointerCapture(id);
  }
  function releaseKeys(id) {
    if (id !== keysPointer) return;
    keysPointer = null;
    // The update that finds the button up after a press stops a key that plays (Floor Piano RVA 0x16c8-0x16ea).
    if (playedKey) stopKeys();
  }
  if (drum) toy.addEventListener("babyz-drum-hit", event => {
    if (pointer === null) beat(false, event?.detail?.musician);
  });
  function beat(playedByHand = true, musician) {
    // A beat plays the Drum's recording, cuts to its Beats group and shows each of its frames once, one in each update,
    // keeping the last (Drum RVA 0x151a-0x1573). A drum in the hand keeps its grabbed frames.
    toySound(kind + "-beat");
    pushPlayed(playedByHand, musician);
    if (pointer !== null) return;
    cutFilmstrip();
    function next(index) {
      show(beats[index]);
      if (index + 1 < beats.length) nextTick("filmstrip", () => next(index + 1));
    }
    next(0);
  }
  // A plush's PlayFoleySound plays, for a pickup or a slow drop, at a 20 percent chance and once its quiet count is
  // spent, one of the six recordings of its own list, which sets that count again, and sends event 13 about the plush
  // with the empty sprite. Its update spends the count, one in each update (Dogz Plush RVA 0x1640-0x16d7 and
  // 0x13d6-0x13e7, babyz/toys.md#the-dogz-and-catz-plush).
  // This timer belongs to the plush, including while it is held. A grab suspends the
  // motion and filmstrip in pending, and a release can discard them.
  let quiet = 0, brushed = 0, plushTimer = null;
  function playPlush(slot) {
    quiet = PLUSH_QUIET[kind][slot];
    wakePlush();
    toySound(kind + "-own" + slot);
    pushEvent(13);
  }
  function plushFoley() {
    if (plush && draw(100) < 20 && !quiet) playPlush(draw(6));
  }
  let wakePlush;
  if (plush) {
    const brushes = '.movable-toy:not([display]) [data-toy-kind="blue-brush"]';
    function watchBrush() {
      if (plushTimer !== null || away || svg.getAttribute?.("display") === "none") return;
      plushTimer = timers.setTimeout(plushTick, updateMs);
    }
    function plushTick() {
      plushTimer = null;
      if (away || svg.getAttribute?.("display") === "none") return;
      // Keep the quiet period on the room clock even without a brush. A trip
      // to another room must not use up the remaining updates.
      const hidden = scene.closest?.("[hidden]");
      const resting = quiet > 0;
      if (resting && !hidden) quiet--;
      const toys = scene.querySelectorAll(brushes);
      if (quiet || toys.length) watchBrush();
      if (!toys.length) {
        brushed = 0;
        return;
      }
      if (hidden || resting) return;
      // RunUpdate tests the count before adding one. While the brush stays, the first
      // update after the quiet count plays again (Dogz RVA 0x14cc, Catz 0x14d8).
      const [left, top, right, bottom] = drawRect();
      for (const other of toys) {
        const rect = shownRect(other);
        if (rect && left < rect[2] && top < rect[3] && right > rect[0] && bottom > rect[1]) {
          if (brushed < 14) brushed++;
          else playPlush(5);
          return;
        }
      }
      brushed = 0;
    }
    toy.addEventListener("babyz-brush-present", watchBrush);
    wakePlush = watchBrush;
  }
  function checkBrush() {
    if ((!plush && !brush) || svg.getAttribute?.("display") === "none") return;
    if (plush && scene.querySelector('.movable-toy:not([display]) [data-toy-kind="blue-brush"]')) {
      wakePlush();
    }
    if (!brush) return;
    // A brush taken from the medicine cabinet can arrive after the plush.
    for (const other of scene.querySelectorAll('.movable-toy:not([display]) [data-toy-kind$="-plush"]')) {
      other.dispatchEvent(new Event("babyz-brush-present"));
    }
  }
  checkBrush();
  // A toy follows the occupants of its current room, including babies drawn by a seat. The room's character
  // list is in drawing order. A single baby keeps the null marker used by the Watering Can.
  function roomBabies() {
    const drawing = {toyTargets: true, heads: brush || thermometer};
    scene.dispatchEvent?.(new CustomEvent("babyz-draw-order", {detail: drawing}));
    if (drawing.babies) {
      const depth = view => Number(view.style?.zIndex || 0);
      return [...drawing.babies].sort(([a], [b]) => depth(a) - depth(b));
    }
    if (drawing.rect) return [[null, drawing]];
    // A stand-alone room without entry playback still has its own pose and frame.
    const pose = scene.querySelector("#room-entry-pose");
    if (!pose || pose.getAttribute("display") === "none") return [];
    const page = toy.ownerDocument, text = page.getElementById(pose.getAttribute("href").slice(1))?.dataset.hitBalls;
    if (!text) return [];
    const balls = JSON.parse(text);
    let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity];
    for (const [, bx, by, r] of balls) {
      [left, top] = [Math.min(left, bx - r), Math.min(top, by - r)];
      [right, bottom] = [Math.max(right, bx + r), Math.max(bottom, by + r)];
    }
    const [, x, y] = /^translate\((\S+) (\S+)\)$/.exec(pose.getAttribute("transform")).map(Number);
    drawing.rect = [x + left - 5, y + top - 5, x + right + 5, y + bottom + 5];
    drawing.bathtub = pose.dataset?.container === "bathtub";
    if (drawing.heads) {
      const ball = balls.find(([index]) => index === HEAD_TOP_BALL);
      if (ball) drawing.headY = y + ball[2];
      const values = page.getElementById("baby-energy") ?? page.getElementById("babyz-storage");
      drawing.illness = Number(values?.dataset.brain5 ?? 0);
    }
    return [[null, drawing]];
  }
  // Sprite_Brus::IsBrushingTopOfHead (VA 0x6970ec): the baby's draw rectangle down to 20 rows above the point of its
  // universal ball 11, ball 35 (BabySprite::MapFromUBall, table at VA 0x794694). A frame without that ball misses.
  function overHead([left, top, right, bottom], {rect: [l, t, r], headY}) {
    return headY !== undefined && left < r && top < headY - 20 && right > l && bottom > t;
  }
  // The Rag's update while the hand holds it (Rag RVA 0x1410-0x1638). ToySprite::RunUpdate shows its next frame. With
  // no frame to come, the stack's read position at 0x98 no longer below its count at 0x90 (Rag RVA 0x1435-0x144c,
  // Filmstrip::Update VA 0x4ab497), it takes each shown character of the room but its holder whose draw rectangle,
  // less 5 on each side, overlaps its own, edges apart, pushes Scrubbing and plays foley type 5, one of its six wipes.
  // A baby in a bathtub, a sprite of type 3 at its field 0x5444, counts only its upper half (overBody). So the Rag
  // scrubs a baby once in every ten updates, the length of its Scrubbing group.
  let scrubTimer = null, scrubQueue = [];
  function overBody([left, top, right, bottom], {rect: [l, t, r, b], bathtub}) {
    if (bathtub) b = Math.trunc((t + b) / 2);
    return left < r - 5 && top < b - 5 && right > l + 5 && bottom > t + 5;
  }
  function scrubTick() {
    scrubTimer = null;
    if (scrubQueue.length) show(scrubQueue.shift());
    // Sprite_Brus::RunUpdate (VA 0x696d55) makes the same walk, checking the head. Each hit appends a group
    // and plays foley type 5. Only after all those groups end does the next walk start (Rag RVA 0x1604, Brush
    // VA 0x69704b).
    if (sponge) {
      // Sponge RVA 0x142d–0x152e. A busy filmstrip delays the next wipe but each visible stain
      // inside the inset rectangle still gets its own removal draw on every update.
      const [l, t, r, b] = drawRect();
      for (const stain of scene.querySelectorAll("[data-food-stain]")) {
        if (stain.getAttribute("display") === "none" ||
            !within(stain.dataset.foodStain.split(",").map(Number), [l + 5, t + 5, r - 5, b - 5])) continue;
        if (!scrubQueue.length && liftTimer === null) {
          scrubQueue.push(...scrubbing);
          toySound("sponge-scrub");
        }
        if (draw(100) < 25) stain.dispatchEvent(new Event("babyz-wipe"));
      }
    } else if (!scrubQueue.length && liftTimer === null) {
      const rect = drawRect();
      for (const [, baby] of roomBabies()) {
        if (!(brush ? overHead(rect, baby) : overBody(rect, baby))) continue;
        scrubQueue.push(...scrubbing);
        toySound(kind + (brush ? "-stroke" : "-scrub"));
      }
    }
    scrubTimer = timers.setTimeout(scrubTick, updateMs);
  }
  // Sprite_WCan::RunUpdate while the hand holds the can (VA 0x6aa9a8, babyz/toys.md#the-watering-can). The water falls
  // on the left quarter of the lower half of the can's draw rectangle, and on the left half once it pours. The first
  // sprite of the room that overlaps that part, edges apart, starts the pour: PourA, the pouring flag and foley type 7,
  // the loop of the water. While it pours, a sprite under the water pushes PourB when no frame is to come. With no
  // frame to come and none pushed, the pour ends: PourC, and foley type 6, the last of the water, once the loop has
  // stopped. The page asks the room's visible babies, the chest and the toys the hand can carry.
  let pouring = false, pourTimer = null, pourQueue = [];
  function behindChest([l, t, r, b], [left, top, right, bottom], view) {
    // GetIsBehind follows the actual drawing order. The chest must leave less than
    // 50 pixels uncovered on both axes to block the tickle (0x6aad76-0x6ab04e).
    const babyView = view ?? scene.querySelector(":scope > svg.entry-centers");
    if (!(Number(chest.style.zIndex) > Number(babyView?.style.zIndex))) return false;
    const w = Math.min(r, right) - Math.max(l, left), h = Math.min(b, bottom) - Math.max(t, top);
    const overlap = w > 0 && h > 0;
    return r - l - (overlap ? w : 0) < 50 && b - t - (overlap ? h : 0) < 50;
  }
  function endPour() {
    if (!pouring) return;
    pouring = false;
    toySound(kind + "-pour-end");
    if (scene !== home) scene.dispatchEvent(new CustomEvent("babyz-water-flow", {detail: false}));
  }
  function pourTick() {
    pourTimer = null;
    const [left, top, right, bottom] = drawRect();
    const rect = [left, top + Math.trunc((bottom - top) / 2), left + Math.trunc((right - left) / (pouring ? 2 : 4)),
                  bottom];
    const reaches = box => box && box[0] < rect[2] && box[1] < rect[3] && rect[0] < box[2] && rect[1] < box[3];
    const cover = chest?.dataset?.drawRect && scene.querySelector("#babyz-chest") === chest &&
      chest.getAttribute("display") !== "none" && chest.dataset.drawRect.split(",").map(Number);
    const under = [];
    if (reaches(cover)) under.push(chest);
    // GetHostList(0) sees a high chair or tub but skips its contents (0x6aab3e, 0x5e41ef).
    // The tub reports its own back frame. Older pages paint the first chair into the room.
    if (scene.dataset.chairRect) {
      const first = scene.babyzChairs?.[0]?.view;
      const second = scene.babyzChairs?.[1]?.view ?? scene.querySelector("#second-chair");
      if (first?.getAttribute("display") !== "none" &&
          reaches(scene.dataset.chairRect.split(",").map(Number))) under.push(first ?? scene);
      if (second && second.getAttribute("display") !== "none" && scene.dataset.secondChairRect &&
          reaches(scene.dataset.secondChairRect.split(",").map(Number))) under.push(second);
    }
    // The can clears its one target each update. Each exposed baby replaces it as the room is scanned
    // (0x6aaa0c, 0x6ab05d, 0x6ab2b5). Keep the last in drawing order. A covered baby still sustains the pour.
    let wet = false, target;
    for (const [view, {rect: baby, inChair, bathtub}] of roomBabies()) {
      if (inChair || bathtub || !reaches(baby)) continue;
      wet = true;
      if (pouring && cover && behindChest(baby, cover, view)) continue;
      target = view;
    }
    if (target !== undefined) under.push(target);
    toy.dispatchEvent(new CustomEvent("babyz-toy-pour", {bubbles: true, detail: {toy, rect, under}}));
    if (under.length && !pouring) {
      pourQueue.push(...frames("PourA"));
      pouring = true;
      toySound(kind + "-pour");
      if (scene !== home) scene.dispatchEvent(new CustomEvent("babyz-water-flow", {detail: true}));
    } else if ((wet || under.length) && !pourQueue.length) pourQueue.push(...frames("PourB"));
    if (!pourQueue.length && pouring) {
      pourQueue.push(...frames("PourC"));
      endPour();
    }
    if (pourQueue.length) show(pourQueue.shift());
    pourTimer = timers.setTimeout(pourTick, 30);
  }
  // Sprite_Thermometer_X1::RunUpdate while the hand holds the Thermometer (Thermometer RVA 0x1410-0x1990,
  // babyz/toys.md#the-thermometer). ToySprite::RunUpdate shows the next frame first. The update counts (field 0x9d8),
  // and while its step (0x9dc) is below the reading (0x9e0) it climbs one step every 4 updates and pushes that step's
  // On group with sound 0 of its list, the beep (PlaySoundIndex, slot +0x380, RVA 0x1479-0x165d). Then it walks the
  // room's babies (RVA 0x16a3-0x193a). Over the top of a baby's head, the brush's test (IsMonitoringTopOfHead,
  // RVA 0x19e0), it starts at step 0, takes step 1, On1 with the beep, once the count passes 15 and then the reading
  // once it passes 15 again: GetBabyBiorhythm2(baby, 5), the illness (slot +0x84c), divided by 30, plus 4, within 4
  // to 7 (RVA 0x17f4-0x18e3). Off the head before the reading, it starts over (RVA 0x18eb-0x192c). Out of the hand it
  // starts over too (RVA 0x1942-0x1983), which the release does.
  let thermometerTimer = null, thermometerQueue = [], reading = {count: 0, step: -1, value: -1};
  function thermometerStep() {
    thermometerQueue = frames("On" + reading.step);
    toySound("thermometer-beep");
  }
  function thermometerTick() {
    thermometerTimer = null;
    if (thermometerQueue.length) show(thermometerQueue.shift());
    reading.count++;
    if (reading.step < reading.value && reading.count >= 4) {
      Object.assign(reading, {step: reading.step + 1, count: 0});
      thermometerStep();
    }
    // Stop at the first head (RVA 0x1731, 0x17fa). Compare the target at +0x9f0 after the hit test so
    // passing over an earlier, untouched baby cannot restart the reading on every update.
    const babies = roomBabies(), rect = drawRect();
    const hit = babies.find(([, baby]) => overHead(rect, baby));
    if (hit) {
      const [target, baby] = hit;
      if (reading.target !== target) reading = {target, step: 0, count: 0, value: -1};
      else if (reading.step === 0 && reading.count > 15) {
        Object.assign(reading, {step: 1, count: 0});
        thermometerStep();
      } else if (reading.step === 1 && reading.count > 15) {
        // A baby that the page does not keep is a new one, whose illness is 0 (PetzInfoPOD::PetzInfoPOD, VA 0x5fb7f8).
        const value = Math.trunc(baby.illness / 30) + 4;
        Object.assign(reading, {value: Math.min(7, Math.max(4, value)), count: 0});
      }
    } else if (babies.length && reading.value < 0) reading = {count: 0, step: -1, value: -1};
    thermometerTimer = timers.setTimeout(thermometerTick, 30);
  }
  // Sprite_Seed::RunAlways (VA 0x6a89ae, babyz/toys.md#the-seed-boxes-and-their-seeds). A seed that lies in a room, out
  // of the hand, counts its wait down, and at 0 it sprouts once its draw point lies in the room's region row 2: it
  // becomes a live plant at stage 5, waits again and pushes the group of that stage. A live plant counts down the same
  // way and at 0 steps one stage toward its bloom, stage 0. A rushed plant would wait 224 to 279 updates. The Watering
  // Can's update rushes none, and no other caller of SetRush is established (babyz/toys.md#the-watering-can), so the
  // page rushes none. The page counts while it shows the room.
  let growTimer = null, phaseBeforeGrab = phase;
  function plantFrames(touched = false) {
    // Filmstrip::PushGroup appends the next stage even if a touch is still playing (VA 0x4ab297).
    const busy = queue.length;
    const group = touched ? "Used" + "ABC"[variety] + "ABCDEF"[stage] : bloomGroup(variety, stage);
    queue.push(...frames(group));
    planted = touched ? plantedFrame() : null;
    if (planted) queue.push(planted);
    rest = queue.at(-1);
    positionDirty = true;
    if (busy) return;
    const next = () => {
      show(queue.shift());
      if (queue.length) nextTick("filmstrip", next);
      else savePosition();
    };
    next();
  }
  function growSoon() {
    // A picked plant and a plant in bloom wait for nothing, and a seed sprouts only in a room that fills the row.
    const growing = phase === "seed" ? soil.length > 0 : phase === "live" && stage > 0;
    if (sown && growing && !away && growTimer === null) growTimer = timers.setTimeout(growTick, 30);
  }
  function growTick() {
    growTimer = null;
    if (svg.getAttribute("display") !== "none" && !scene.closest?.("[hidden]") && pointer === null) {
      const count = () => {
        if (!wait) return;
        wait--;
        positionDirty = true;
      };
      if (phase === "seed") {
        count();
        // XSprite::GetDrawPoint halves the sums of the drawn rectangle's edges toward zero (VA 0x42c6f7-0x42c718).
        const [left, top, right, bottom] = drawRect();
        if (!wait && inRegion([Math.trunc((left + right) / 2), Math.trunc((top + bottom) / 2)], soil)) {
          [phase, stage, wait] = ["live", SEED_STAGES, seedWait(draw)];
          plantFrames();
        }
      }
      // The update that makes a seed a plant counts the plant's first wait down once as well.
      if (phase === "live") {
        count();
        if (stage && !wait) {
          stage--;
          const rushed = seedRush > 0;
          if (rushed) seedRush--;
          wait = rushed ? 0x140 + draw(0x50) : seedWait(draw);
          plantFrames();
        }
      }
    }
    growSoon();
  }
  growSoon();
  function flowerSoon() {
    if (!petzFlowers || away || flowerTimer !== null) return;
    if (flowerStage > 0 || scene.dataset?.room === "Back Yard") {
      flowerTimer = timers.setTimeout(flowerTick, 30);
    }
  }
  function flowerTick() {
    flowerTimer = null;
    if (away || !petzFlowers) return;
    const visible = svg.getAttribute("display") !== "none" && !scene.closest?.("[hidden]");
    const unheld = pointer === null && !babyHolds() && toy.dataset.chestSlot === undefined &&
      toy.dataset.shelfSlot === undefined && !inSurpriseBox;
    if (visible && unheld) {
      if (flowerStage > 0) {
        if (flowerWait > 0) flowerWait--;
        if (!flowerWait) {
          flowerStage--;
          const rushed = flowerRush > 0;
          if (rushed) flowerRush--;
          flowerWait = rushed ? 160 + draw(80) : 1280 + draw(320);
          syncFlowerFrames();
          const growGroup = flowerStage === 0 ? "GrowA" : flowerStage === 1 ? "GrowB" : "Used" + "ABCDEF"[flowerStage];
          if (!pending.has("motion") && noFrameToCome()) playFrames([...frames(growGroup), rest]);
          lastFreePosition ??= translation();
          positionDirty = true;
        }
      } else if (scene.dataset?.room === "Back Yard") {
        // Stages 0 and 1 outdoors call visiting butterflies (Sprite_Bowl_F1::RunUpdate 10002940).
      }
      if (flowerStage < 2 && scene.dataset?.room === "Back Yard") {
        if (flowerButterflyWait > 0) flowerButterflyWait--;
        else {
          flowerButterflyWait = 420 + draw(840);
          scene.dispatchEvent?.(new CustomEvent("babyz-call-butterfly", {detail: {toy}}));
        }
      }
    }
    flowerSoon();
  }
  flowerSoon();
  function stopPlaneFlight() {
    if (!planeFlying) return;
    planeFlying = false;
    planeQueue = [];
    planeMotion = null;
    planePause = -1;
    planeRest = [0, 0];
    delete toy.dataset?.moving;
    timers.clearTimeout(pending.get("plane")?.id);
    pending.delete("plane");
  }
  function pickNextPlaneStrip() {
    const choice = draw(8);
    const base = choice <= 2 ? "Fly" : ["BankUp", "BankDown", "Loop", "BarrelRoll", "UTurn"][choice - 3];
    planeMotion = PLANE_MOTION_TABLES[base] ?? null;
    planeMotionIndex = 0;
    if (choice === 4) toySound("plane-fly5");
    else if (choice === 5 || choice === 6) toySound("plane-bank");
    else if (choice === 7) toySound("plane-uturn");
    planeCapturedSpeed = planeSpeed;
    syncPlaneFacing();
    planeQueue = [...frames(base + (planeGoingLeft() ? "A" : "R"))];
  }
  function planeTick() {
    if (!planeFlying || away || pointer !== null || babyHolds() || supported() ||
        svg.getAttribute("display") === "none") {
      stopPlaneFlight();
      return;
    }
    if (scene.closest?.("[hidden]")) {
      nextTick("plane", planeTick);
      return;
    }
    if (planePause > 0) {
      planePause--;
      nextTick("plane", planeTick);
      return;
    }
    const firstReentry = planePause === 0;
    planePause = -1;
    if (firstReentry) {
      toySound("plane-fly5");
      handEvent(5);
    }
    const stepX = planeSpeed * Math.cos(planeDirection) + planeRest[0];
    const stepY = planeSpeed * Math.sin(planeDirection) + planeRest[1];
    const mx = Math.trunc(stepX), my = Math.trunc(stepY);
    planeRest = [stepX - mx, stepY - my];
    const [tx, ty] = translation();
    place([tx + mx, ty + my], true);
    if (!planeQueue.length) {
      const [l, t, r, b] = drawRect();
      const outside = !(l < width && t < height && r > 0 && b > 0);
      if (!firstReentry) {
        if (outside) {
          const cx = Math.trunc((l + r) / 2), cy = Math.trunc((t + b) / 2);
          const halfW = Math.trunc((r - l) / 2);
          const q = Math.max(1, Math.trunc(height / 4));
          const targetY = Math.max(q, Math.min(q * 3, draw(q * 2) - q + cy));
          const left = planeGoingLeft();
          const targetX = left ? -halfW - 2 : width + halfW + 2;
          planeDirection = left ? 0 : Math.PI;
          planePause = draw(12);
          planeRest = [0, 0];
          syncPlaneFacing();
          const [nx, ny] = translation();
          place([nx + targetX - cx, ny + targetY - cy], true);
          nextTick("plane", planeTick);
          return;
        }
        planeSpeed -= 4;
      }
      if (planeSpeed < 20 || Number.isNaN(planeSpeed)) {
        const landingSpeed = Math.max(0, planeSpeed);
        const landingVx = landingSpeed * Math.cos(planeDirection);
        const landingVy = landingSpeed * Math.sin(planeDirection);
        stopPlaneFlight();
        syncPlaneFacing();
        toySound("plane-land");
        playFrames([...frames("Land" + (planeGoingLeft() ? "A" : "R")), rest]);
        lastFreePosition = translation();
        positionDirty = true;
        startToyMotion(lastFreePosition, landingVx, landingVy);
        if (!pending.has("motion")) savePosition();
        return;
      }
      pickNextPlaneStrip();
    } else if (planeMotion && planeMotionIndex < planeMotion.length) {
      const [dAngle, factor] = planeMotion[planeMotionIndex++];
      planeDirection += planeGoingLeft() ? dAngle : -dAngle;
      if (factor !== 0 && !Number.isNaN(factor)) planeSpeed = planeCapturedSpeed * factor;
    }
    if (planeQueue.length) show(planeQueue.shift());
    nextTick("plane", planeTick);
  }
  function launchPlane(dx, dy) {
    const raw = Math.hypot(dx, dy);
    if (dx !== 0 || dy !== 0) {
      const angle = Math.atan2(dy, dx);
      planeDirection = angle > Math.PI / 2 || angle < -Math.PI / 2 ? Math.PI : 0;
    }
    syncPlaneFacing();
    if (raw < 30 || supported()) return false;
    stopPlaneFlight();
    cutFilmstrip();
    const motion = pending.get("motion");
    if (motion) {
      timers.clearTimeout(motion.id);
      pending.delete("motion");
    }
    const magnitude = Math.trunc(raw - 30);
    const launch = Math.min(Math.trunc(magnitude / 25), 7) + 1;
    planeSpeed = launch * 2 + 20;
    planePause = -1;
    planeRest = [0, 0];
    planeFlying = true;
    toy.dataset.moving = "";
    pickNextPlaneStrip();
    toySound("plane-fly");
    if (planeQueue.length) show(planeQueue.shift());
    nextTick("plane", planeTick);
    return true;
  }
  let rabbitHolds = false;
  function pick(id, sequence = null, sound = "pickup") {
    rabbitHolds = false;
    // A press that plays the Floor Piano's keys keeps the hand busy, so the keyboard cannot take the piano until the
    // press ends (babyz/bugs/port/a-keyboard-lift-left-the-floor-pianos-keys-playing.md). `sequence` are the frames the
    // hand shows, the grabbed ones but for a toy a closet gives, and `sound` the foley the toy plays.
    if (pointer !== null || keysPointer !== null || scene.dataset.heldToy ||
        scene.querySelector('[data-held="true"]')) return false;
    // RunUpdate uses GetOccupied, which checks the baby alone. Both toys may ride (BathTub RVA 0x1cdd, 0x16e0).
    if (bathtub && scene.querySelector('[data-container="bathtub"]')) return false;
    // Sprite_Seed::RunAlways lets the hand take a live plant only in bloom (SetGrabable, slot +0x298,
    // VA 0x6a8e60-0x6a8e86).
    if (phase === "live" && stage) return false;
    if (piano && playedKey) stopKeys();
    // Sprite_Seed::RunClicksGrabbed makes a live plant a picked one, which shows its B groups from then on (SetDead,
    // VA 0x6a8ecc, 0x6a9285).
    phaseBeforeGrab = phase;
    if (phase === "live") {
      phase = "dead";
      seedLook();
      positionDirty = true;
    }
    if (planeFlying) {
      stopPlaneFlight();
      syncPlaneFacing();
    }
    for (const {id} of pending.values()) timers.clearTimeout(id);
    delete toy.dataset?.moving;
    releaseRattlePose();
    previousFrame = current;
    previous = toy.getAttribute("transform");
    if (tray) {
      previousSlot = toy.dataset.chairSlot;
      delete toy.dataset.chairSlot;
    }
    previousCribX = toy.dataset?.cribX;
    if (previousCribX !== undefined) delete toy.dataset.cribX;
    previousFloat = floating;
    if (floating) {
      floating = null;
      delete toy.dataset.tubSlot;
    }
    if (inSurpriseBox) {
      fromSurpriseBox = inSurpriseBox;
      inSurpriseBox.dispatchEvent(new CustomEvent("babyz-surprise-detach", {detail: {toy}}));
      inSurpriseBox = null;
      delete toy.dataset.surpriseHost;
    }
    queueBeforeGrab = queue;
    queue = [];
    controls = Array.from(scene.querySelectorAll("#spin-mobile:enabled, button[data-picture-frame]:enabled, #choose-picture:enabled, input[data-nursery-window]:enabled"));
    for (const control of controls) control.disabled = true;
    pointer = id;
    // GetGrabCurs defaults to 4. These classes use grip 5, including a seed after SetLive.
    toy.babyzSpecialHand = Boolean(ball || drum || bucket || ducky || stuffed || plush || towel || bottle ||
      dropper || box || pictureFrame || cuckoo || rattle || toy.dataset?.doll || bowl ||
      kind === "intercom" || seedBox || pickedFlower() || surpriseBox || surpriseLid);
    scene.dataset.heldToy = toy.id;
    // A baby can find the toy before the first move. A wave from the same
    // drag shares this grip, and a new grab always gets its own.
    if (!garment && !treat) toy.babyzGrip = {held: true};
    toy.setAttribute("aria-pressed", "true");
    // ToySprite::RunClicksGrabbed posts event zero only once the hand has taken the toy (0x679d82).
    if (toy.dataset.banner) {
      toy.ownerDocument.dispatchEvent(new CustomEvent("babyz-banner", {detail: JSON.parse(toy.dataset.banner)}));
    }
    // Revoke the claim before the hand moves the toy. Even a quick take and release between baby updates
    // must end the old holder's split drawing or its aimed throw.
    if (toy.dataset?.babyHolder) {
      const actor = toy.dataset.babyHolder;
      delete toy.dataset.babyHolder;
      scene.dispatchEvent?.(new CustomEvent("babyz-toy-taken", {detail: {toy, actor}}));
    }
    driver?.grab();
    blower?.reset();
    timekeeper?.reset();
    if (turning || doll) {
      // The grab keeps the Rattle's roll (ToySprite3D::RunClicksGrabbed, VA 0x67ae31). A pointer moves its ball 0 to
      // the hand. The keyboard holds it where ball 0 is.
      beforeGrab = {shownRoll, friction, speed, drawn, fudger: {...fudger}, turning: turnTimer !== null};
      const [x, y] = translation(), [holdX, holdY] = holdPoint(current);
      heldAt = [x + holdX, y + holdY];
      if (modelled || toy.dataset?.rattleModel) depthSwing = {angle: 0};
      speed = 0;
      if (doll) {
        doll.grab();
        aimRoll(fudger, 0);
        timers.clearTimeout(turnTimer);
        dollTick();
      } else if (turnTimer === null) turnTimer = timers.setTimeout(turnTick, 30);
    } else if (block) {
      // A block has no grabbed group. It leaves its structure and shows one of its faces
      // (Sprite_Block_X1::SetGrabbing and RunClicksGrabbed, VA 0x619613, 0x61947e).
      stacker?.grab();
    } else if (book && !sequence) {
      // From the floor the book closes first (RunClicksGrabbed, VA 0x6a4617). The shelf gives the hand a closed
      // copy through RemInHostExtraCode (VA 0x67a25d), passing GrabbedA alone.
      lift(0, [...frames("PreGrabbed"), ...grabbed]);
    } else lift(0, sequence ?? grabbed);
    if (rag || brush || (sponge && scene.querySelector(".food-stains"))) {
      scrubTimer = timers.setTimeout(scrubTick, updateMs);
    }
    if (dropper) {
      const [x, y] = translation(), [hx, hy] = holdPoint(current);
      heldAt = [x + hx, y + hy];
      toy.dataset.hand = heldAt.join(",");
    }
    if (can) pourTimer = timers.setTimeout(pourTick, 30);
    if (thermometer) thermometerTimer = timers.setTimeout(thermometerTick, 30);
    plushFoley();
    if (bathtub) scene.dispatchEvent(new Event("babyz-tub-slosh"));
    else if (sound) toySound(foley + "-" + sound);
    // AlpoSprite::RunClicksGrabbed (VA 0x641201). A shelf gives its copy through RemInHostExtraCode instead.
    if (!sequence) handEvent(2);
    if (dirtyDiaper && id === "keyboard") checkGenie();
    return true;
  }
  function release(id, cancel, slow = null, tubSlot) {
    if (pointer !== id) return;
    if (stopWave) stopWave();
    else if (toy.babyzGrip) toy.babyzGrip.held = false;
    delete toy.babyzGrip;
    if (liftTimer !== null) timers.clearTimeout(liftTimer);
    liftTimer = null;
    if (scrubTimer !== null) timers.clearTimeout(scrubTimer);
    scrubTimer = null;
    scrubQueue = [];
    // A can that leaves the hand stops its water and plays the last of it (Sprite_WCan::RunUpdate, VA 0x6aa9a8).
    if (pourTimer !== null) timers.clearTimeout(pourTimer);
    pourTimer = null;
    pourQueue = [];
    endPour();
    if (thermometerTimer !== null) timers.clearTimeout(thermometerTimer);
    thermometerTimer = null;
    thermometerQueue = [];
    reading = {count: 0, step: -1, value: -1};
    depthSwing = null;
    if (shownTilt && !cancel) {
      // A garment's grip stays at its center. Keep the drop position and roll as it leaves the hand.
      const roll = Number(current.getAttribute("data-roll"));
      showTurn(byRoll.get(roll) ?? garmentFrame(toy, roll));
    }
    releaseRattlePose();
    pointer = null;
    heldAt = null;
    if (dropper) {
      delete toy.dataset.hand;
      if (dropperPose) {
        show(rest);
        dropperPose.frame.remove();
        dropperPose = null;
      }
    }
    delete scene.dataset.heldToy;
    for (const control of controls) control.disabled = false;
    controls = [];
    toy.setAttribute("aria-pressed", "false");
    const slot = toy.dataset?.cabinetSlot;
    delete toy.dataset?.cabinetSlot;
    if (cancel && slot !== undefined) {
      away = true;
      putAway();
      scene.dispatchEvent(new CustomEvent("babyz-cabinet-cancel", {detail: {kind, slot: Number(slot)}}));
      return;
    }
    if (cancel) {
      toy.setAttribute("transform", previous);
      if (bathtub) moveTub();
      if (previousSlot !== undefined) toy.dataset.chairSlot = previousSlot;
      if (previousCribX !== undefined) toy.dataset.cribX = previousCribX;
      if (previousFloat) {
        floating = previousFloat;
        toy.dataset.tubSlot = String(floating.slot);
      }
      if (phase !== phaseBeforeGrab) {
        phase = phaseBeforeGrab;
        seedLook();
      }
      if (doll) {
        doll.cancel();
        timers.clearTimeout(turnTimer);
        turnTimer = null;
        showDoll(previousFrame);
        if (beforeGrab.turning) nextDollFrame();
      } else if (turning) showTurn(previousFrame);
      else show(previousFrame);
      queue = queueBeforeGrab;
      if (turning || doll) {
        ({shownRoll, friction, speed, drawn} = beforeGrab);
        Object.assign(fudger, beforeGrab.fudger);
      }
      if (fromSlot) restoreSlot(fromSlot.slot, fromSlot.key);
      fromSlot = null;
      if (fromBox) storeInBox(fromBox);
      fromBox = null;
      if (fromSurpriseBox && surpriseGuest) {
        fromSurpriseBox.dispatchEvent(new CustomEvent("babyz-surprise-reattach", {detail: {guest: surpriseGuest}}));
      }
      fromSurpriseBox = null;
      for (const [kind, {callback, addVelocity}] of pending) nextTick(kind, callback, undefined, addVelocity);
      // The grab took a block out of its structure. It stands on it again where it can, and falls where it cannot.
      if (stacker && !supported() && toy.dataset.chestSlot === undefined && stacker.drop() !== "stack" && !pending.has("motion")) {
        lastFreePosition = translation();
        startToyMotion(lastFreePosition, 0, 0);
      }
      return;
    }
    fromSlot = null;
    fromBox = null;
    fromSurpriseBox = null;
    blower?.reset();
    timekeeper?.drop();
    pending.clear();
    // A successful offer clears the hand while the baby keeps the toy (0x55e902, 0x55ed30).
    if (babyHolds()) return;
    if (insideBox || inSurpriseBox || toy.dataset?.chestSlot !== undefined || toy.dataset?.shelfSlot !== undefined) {
      if (turnTimer !== null) timers.clearTimeout(turnTimer);
      turnTimer = null;
      if (doll) {
        // A held transition can have a different size from the lying or seated doll on reload.
        doll.cancel();
        showDoll(doll.initial(doll.record()));
        shownRoll = 0;
        Object.assign(fudger, {mode: "none", target: 0, velocity: 0});
      }
      return;
    }
    if (doll && !away) {
      doll.drop();
      nextDollFrame();
    }
    if (magnet) dropMagnet();
    if (bathtub) scene.dispatchEvent(new Event("babyz-tub-slosh"));
    if (tubSlot !== undefined) floatAt(tubSlot);
    // Sprite_Seed::RunClicksDropped draws a seed's wait again (VA 0x6a8f12).
    if (sown && phase === "seed") {
      wait = seedWait(draw);
      positionDirty = true;
    }
    if (slow) {
      plushFoley();
      dropSound(lastFreePosition);
    }
    // RunClicksDropped sends the previous holder after a gentle drop's foley or directly on a throw
    // (VA 0x641230-0x64128f). A return to storage or a transfer bypasses the room release.
    if (slow !== null && !away && !supported()) {
      if (rattle) rattleDropped = true;
      handEvent(slow ? 3 : 5);
    }
    // The car cannot drive on a tray or inside the crib.
    if (driver && !supported()) driver.drop();
    else dropFrames();
    if (magnet) followDoor();
    // RunClicksDropped sends event 17 after queuing the open book. The shelf takes a book without running it.
    if (book && !away) pushEvent(17);
    growSoon();
    flowerSoon();
  }
  function dropFrames() {
    function advance(index) {
      // The Rattle has no dropped frames: it keeps the roll the hand left it at and turns from there. A block has
      // neither a dropped nor a resting group, so ToySprite's release keeps the frame it shows. Neither has the bowl:
      // it keeps the frame the hand left it on (Sprite_Bowl::RunClicksDropped, VA 0x696598).
      show(dropped[index] ?? (turning || block || (bowl && !petzFlowers) ? current : rest));
      if (lastFreePosition && !floating && !supported()) {
        const [x, y] = lastFreePosition;
        const [clippedX, clippedY] = clipToBounds([x, y], frameBounds(current), activeBounds());
        if (x !== clippedX || y !== clippedY) place([clippedX, clippedY]);
      }
      // A ball shows the rest of the dropped group and the resting frame in the updates of its motion, by its own
      // update's rule (babyz/toys.md#the-roll-of-the-balls). A tray or crib has no floor motion to advance them.
      if (ball && !supported()) {
        queue = [...dropped.slice(index + 1), rest];
        if (!pending.has("motion")) savePosition();
      } else if (index < dropped.length) nextTick("filmstrip", () => advance(index + 1));
      else if (!pending.has("motion")) savePosition();
    }
    advance(0);
  }
  // Sprite_Cloc::RunClicksDropped (VA 0x697b97), before the release. A clock that the hand lets go while it moves more
  // than one pixel an update falls, and so does one whose draw rectangle overlaps, edges apart, another sprite of the
  // room but the hand and the sprites whose adjective 0 is 4 or 5, the room's props and fixtures: the baby and the
  // toys block it. Such a clock becomes physical and takes ToySprite's release with DroppedA and RestingA. Otherwise
  // a clock whose draw rectangle the room's walls hold (onWall) stays not physical, plays foley type 5, one of its
  // three hooks, and takes ToySprite's release with MountedA and HangingA, and one that they do not hold falls.
  function hangOrFall(dx, dy) {
    // Sprite_Pict::RunClicksDropped extends the bottom by seven pixels for both tests (VA 0x6a2e12).
    const rect = drawRect();
    if (wallFrame) rect[3] += 7;
    const [left, top, right, bottom] = rect;
    const over = ([l, t, r, b]) => left < r && top < b && l < right && t < bottom;
    const blockers = fixtures.filter(over);
    for (const [, baby] of roomBabies()) if (over(baby.rect)) blockers.push(baby.rect);
    scene.dispatchEvent(new CustomEvent("babyz-wall-test", {detail: {toy, rect, blockers}}));
    const hangs = Math.hypot(dx, dy) <= 1 && !blockers.length && onWall(rect, walls);
    settle(!hangs);
    if (hangs) toySound(kind + "-hook");
  }
  // Each toy answers the wall test of a clock or a picture frame.
  if (changesRoom || scene.dataset.wall || scene.querySelector('.movable-toy [data-toy-kind="cuckoo-clock"]')) {
    inRoom("babyz-wall-test", event => {
      const {toy: other, rect: [l, t, r, b], blockers} = event.detail;
      if (other === toy || away || svg.getAttribute("display") === "none") return;
      const [left, top, right, bottom] = drawRect();
      if (left < r && top < b && l < right && t < bottom) blockers.push(toy);
    });
  }
  function garmentPoint() {
    const [left, top, right, bottom] = drawRect();
    return [Math.trunc((left + right) / 2), Math.trunc((top + bottom) / 2)];
  }
  function checkGenie() {
    scene.dispatchEvent(new CustomEvent("babyz-genie-hold", {detail: {point: garmentPoint()}}));
  }
  // The diaper genie takes a dirty diaper on a gentle release and plays its own sound
  // instead of the diaper's (Clothes Closet RVA 0x16a0-0x17de).
  function dropInGenie(id, detail) {
    const ask = new CustomEvent("babyz-genie-drop", {bubbles: true, cancelable: true, detail});
    toy.dispatchEvent(ask);
    if (!ask.defaultPrevented) return false;
    away = true;
    release(id, false);
    putAway();
    return true;
  }
  // Sprite_Clot_Flat::RunClicksDropped (VA 0x699c59) puts a garment let go over the baby on it, at any speed, plays its
  // foley type 1, the sound of a slow drop, and deletes the garment. A dirty diaper does not go on (VA 0x589a80). The
  // playback asks whether the baby takes it (babyz/clothing.md#putting-clothes-on).
  function dressesBaby() {
    if (!garment || dirtyDiaper) return false;
    const ask = new CustomEvent("babyz-clothes-drop", {bubbles: true, cancelable: true,
                                                       detail: {garment: toy.dataset.garment, point: garmentPoint()}});
    toy.dispatchEvent(ask);
    return ask.defaultPrevented;
  }
  function putAway(cleaning = false) {
    // SpriteCloset::MoveAlpoInside deletes the toy (VA 0x6615c1). A copy from a closet goes with its place, and the
    // room's own toy stays hidden, as the model of the closet's copies, also after a reload
    // (babyz/rooms.md#the-closets).
    // Host::~Host marks the remaining children for deletion with their box (VA 0x5e2f84).
    for (const item of boxContents.get(toy) ?? []) item.discard();
    boxContents.delete(toy);
    if (inSurpriseBox) {
      inSurpriseBox.dispatchEvent(new CustomEvent("babyz-surprise-detach", {detail: {toy}}));
      inSurpriseBox = null;
      delete toy.dataset.surpriseHost;
    }
    surprise?.discard();
    stacker?.remove(cleaning);
    blower?.stop();
    if (plushTimer !== null) timers.clearTimeout(plushTimer);
    for (const {id} of pending.values()) timers.clearTimeout(id);
    pending.clear();
    timers.clearTimeout(turnTimer);
    turnTimer = null;
    timers.clearTimeout(growTimer);
    growTimer = null;
    timers.clearTimeout(flowerTimer);
    flowerTimer = null;
    stopPlaneFlight();
    if (!isClosetCopy(toy)) {
      svg.setAttribute("display", "none");
      changeMembership(room, clock, kept => kept.away.includes(entry) || kept.away.push(entry));
      return;
    }
    releasePhoto();
    svg.remove();
    changeMembership(room, clock, kept => { kept.copies = kept.copies.filter(copy => copy !== entry); });
    try {
      clock.localStorage?.removeItem(storageKey);
    } catch {
      // Blocked local storage keeps nothing to remove.
    }
  }
  // Sprite_Case::CleanUpPlaypen checks the room's toys for GetCleanable, !GetRooted and GetPhysical
  // (VA 0x6837b8–0x683870). Both potted plants, the magnets and the Big Teddy Bear clear GetCleanable.
  // Optional Keep Items Hung On Walls / Keep Items On Ledges flags match Petz Reframed's Cleanup dialog.
  function onRoomLedge() {
    if (motionBody.landsOnLedges === false || pending.has("motion")) return false;
    if (stacker) {
      let lowestBottom = -Infinity, lowestRect = null;
      for (const member of scene.querySelectorAll(`.movable-toy [data-toy-kind="${kind}"]`)) {
        if (member.dataset?.blockStructure && member.dataset.blockStructure === toy.dataset?.blockStructure) {
          const r = shownRect(member);
          if (r && r[3] > lowestBottom) {
            lowestBottom = r[3];
            lowestRect = r;
          }
        }
      }
      if (lowestRect) return restingOnRoomLedge(scene, lowestRect);
    }
    return restingOnRoomLedge(scene, drawRect());
  }
  toy.addEventListener("babyz-clean-up-toy", ({detail}) => {
    const keepWalls = detail?.keepWalls ?? true;
    const keepLedges = detail?.keepLedges === true;
    if (detail.scene !== scene || away || svg.getAttribute("display") === "none" ||
        pointer !== null || keysPointer !== null || babyHolds() || toy.dataset.chestSlot !== undefined ||
        supported() || toy.dataset.tubSlot !== undefined || toy.dataset.cabinetSlot !== undefined ||
        inSurpriseBox || plant || bathtub || magnet || kind === "big-teddy-bear" || phase === "live" ||
        (wallToy && !physical && keepWalls) || (keepLedges && onRoomLedge())) return;
    if (wallToy && !physical) settle(true);
    away = true;
    putAway(true);
    detail.count++;
  });
  toy.addEventListener("pointerdown", event => {
    if (!event.isPrimary || event.button !== 0) return;
    if (babyHolds() && !drum) {
      if (pointer !== null || keysPointer !== null || scene.dataset.heldToy ||
          scene.querySelector('[data-held="true"]')) return;
      tug.start(event);
      return;
    }
    let key = 0, beating = false;
    if (piano) {
      // Sprite_Piano::RunClicks answers a new press while the hand holds nothing. With no key playing it plays the key
      // under the press. AlpoSprite::RunClicks then gives the piano to the hand when the press lies in its grab
      // rectangle, the top quarter of its draw rectangle (babyz/toys.md#the-floor-piano).
      const at = handPoint(event);
      if (!at || pointer !== null || keysPointer !== null || scene.dataset.heldToy ||
          scene.querySelector('[data-held="true"]')) return;
      // A fresh press during a note can lift the piano, but only the next held update
      // can sound a different key (Floor Piano RVA 0x1594–0x16eb).
      if (!playedKey) key = keyUnder(at);
      const [left, top, right, bottom] = drawRect();
      if (!within(at, [left, top, right, top + Math.trunc((bottom - top) / 4)])) {
        if (key) playKey(key);
        pressKeys(event.pointerId, at);
        return;
      }
    }
    if (drum) {
      // The head extends one third into the grip (Drum RVA 0x1305–0x139c). A loose Drum can beat and
      // lift on the same press. The baby's Drum attaches without shifting, so the head plays in place
      // and only a press below it takes the Drum directly from the baby (0x13e0–0x1678, babyz/toys.md#the-drum).
      const at = handPoint(event);
      if (!at || pointer !== null || scene.dataset.heldToy || scene.querySelector('[data-held="true"]')) return;
      const rect = drawRect();
      if (!within(at, rect)) return;
      const [, top, , bottom] = rect;
      const grabTop = top + Math.trunc((bottom - top) / 3);
      beating = at[1] < grabTop + Math.trunc((bottom - grabTop) / 3);
      if (beating && (babyHolds() || at[1] < grabTop)) return beat();
    }
    if (book) {
      // FixRects gives the hand the middle and each turn a whole third of the width, rounded down (VA 0x6a48e4).
      // A new press can turn a page only with no frames left to show (RunClicks, VA 0x6a4c38).
      const at = handPoint(event);
      if (!at || pointer !== null || scene.dataset.heldToy || scene.querySelector('[data-held="true"]')) return;
      const [left, top, right, bottom] = drawRect();
      if (!within(at, [left, top, right, bottom])) return;
      const third = Math.trunc((right - left) / 3);
      const step = at[0] < left + third ? -1 : at[0] >= right - third ? 1 : 0;
      if (step) {
        if (!noFrameToCome() || page + step < 1 || page + step > pages.length) return;
        page += step;
        toy.dataset.pictureBook = String(page);
        rest = pages[page - 1];
        playFrames([...frames(step > 0 ? "ForePage" : "BackPage"), rest]);
        toySound(foley + "-turn");
        pushEvent(13);
        lastFreePosition = translation();
        positionDirty = true;
        savePosition();
        return;
      }
    }
    if (bottle && capOn) {
      // Sprite_MedBottle_X1::RunClicks answers a new press on a bottle that holds its dropper, anywhere in its draw
      // rectangle but the bottom 40 rows, while the hand holds nothing. It makes a new Medicine Dropper and gives it to
      // the hand, clears the bottle's bytes 0x4528 and 0x3dac and calls the bottle's SetUsed with the dropper (cap),
      // and the bottle stays where it is (Medicine Bottle RVA 0x12c0-0x14c7). Any other press goes to
      // AlpoSprite::RunClicks, which gives the hand the bottle: by its bottom 40 rows while it holds its dropper, and
      // anywhere once it does not (babyz/toys.md#the-medicine-bottle).
      const at = handPoint(event);
      const [left, top, right, bottom] = drawRect();
      if (!at || within(at, [left, top, right, bottom - 40])) {
        if (at && pointer === null && !scene.dataset.heldToy && !scene.querySelector('[data-held="true"]') &&
            takeFromCloset(toy.ownerDocument, {toy: "medicine-dropper", pointer: event}, clock, home)) cap(false);
        return;
      }
    }
    if (box || seedBox || bucket) {
      // Host::RunClicks runs the treat inside before the box (VA 0x5e3873), and Sprite_TBox::FixRects gives the last
      // treat the band as its grab rectangle (slot +0x300, VA 0x6aa29e). So a new press in the band while the hand
      // holds nothing takes the treat out, and the box stays where it is. The Block Bucket gives its block the same
      // way (Sprite_Block_Bucket_X1::FixRects, VA 0x615d0e, AlpoSprite::SetGrabRect, VA 0x410a10).
      const at = handPoint(event);
      if (!at || pointer !== null || scene.dataset.heldToy || scene.querySelector('[data-held="true"]')) return;
      const [left, top, right, bottom] = drawRect(), open = current === lidOpen;
      // The Cookie Jar's clicks take a new press first: in the top third of an open jar it shuts the lid, pushing
      // RestingA, and in the upper half of a shut jar it opens the lid, pushing FloorLidOpen, without a sound. Another
      // press goes to AlpoSprite::RunClicks, which gives the hand the jar by its grab rectangle, its whole draw
      // rectangle while the lid is open and its lower half while it is shut (Cookie Jar RVA 0x1930-0x1b07,
      // 0x1780-0x1921, AlpoSprite::GetGrabRect VA 0x410920).
      if (jar && within(at, [left, top, right, top + Math.trunc((bottom - top) / (open ? 3 : 2))])) {
        cutFilmstrip();
        show(open ? rest : lidOpen);
        return;
      }
      if (within(at, band()) && takeTreat(event)) return;
      if (jar && !open && !within(at, [left, bottom - Math.trunc((bottom - top) / 2), right, bottom])) return;
    }
    if (surprise) {
      const at = handPoint(event);
      if (at && pointer === null && !scene.dataset.heldToy && !scene.querySelector('[data-held="true"]') &&
          surprise.press(at, event)) return;
    }
    if (!pick(event.pointerId)) return;
    if (key) {
      // The original leaves the key that lifts the piano playing, so after the drop a press on that key plays nothing.
      // The page stops the key once the hand holds the piano, without the cut to the resting frame, so the grabbed
      // frames still show (babyz/bugs/original/a-floor-piano-lifted-by-a-key-ignores-the-next-press.md).
      playKey(key);
      playedKey = 0;
    }
    if (beating) beat();
    toy.setPointerCapture(event.pointerId);
    if (event.pointerType !== "mouse" || !approached) handSampler.reset();
    approached = false;
    move(event);
  });
  toy.addEventListener("pointermove", move);
  toy.addEventListener("pointerup", event => {
    tug.end(event);
    releaseKeys(event.pointerId);
    if (pointer !== event.pointerId) return;
    approached = false;
    // Measure and clip the loose Rattle in the same frame its release will show.
    releaseRattlePose();
    const at = handPoint(event), origin = at && carry(at);
    let placed;
    if (origin) {
      // RunClicks tests the held frame before RunClicksDropped opens a book or changes the toy's pose
      // (VA 0x6409e6–0x640c83). Keep the release position inside the room while letting subsequent
      // motion updates travel within Area::GetWorldBoundary.
      place(origin);
      placed = clipToBounds(origin, frameBounds(magnet || wallFrame ? current : rest), [0, 0, width, height]);
      lastFreePosition = placed;
      positionDirty = true;
    }
    // RunClicks takes the displacement of the two hand samples before clipping the sprite.
    const prior = at && sampleHand(event, at);
    const [dx, dy] = prior ? [at[0] - prior[0], at[1] - prior[1]] : [0, 0];
    const slow = prior && Math.hypot(dx, dy) < 30;
    // The drop tests take a gentle release (closet.mjs). A closet that keeps the toy's kind takes the toy back, and
    // MoveAlpoInside plays its foley type 1 with the toy's flavor, the sound of a slow drop (VA 0x6615c1, 0x643791).
    // XSprite::GetDrawPoint halves the sums of the drawn rectangle's edges toward zero (VA 0x42c6f7-0x42c718).
    const [left, top, right, bottom] = drawRect();
    const detail = {kind, point: [Math.trunc((left + right) / 2), Math.trunc((top + bottom) / 2)], scene};
    if (slow && placed && canStow() && stow(event.pointerId, detail.point, at)) return;
    // The moved tub can overlap a closet or the edge of the room. GetDropTest sees the uncut
    // held frame and answers before the closet even when MoveAlpoInside finds that place busy.
    const tubSlot = bathToy && slow && placed ? tubSlotAt(detail.point) : undefined;
    if (dirtyDiaper && slow && placed && dropInGenie(event.pointerId, detail)) return;
    // AlpoSprite::RunClicks asks the room's sprites for a toy let go gently, from the last drawn to the first, and
    // stops at the first that answers (VA 0x6409e6-0x640a98). A bucket that a block overlaps takes it in and deletes
    // it, without a sound. A structure that the block can stand on or beside takes it in, and the block keeps its
    // place there: its release handler does not run, so no drop sounds. A block whose draw rectangle it only overlaps
    // ends the asking, and the block falls as any toy. A box can stop the block before either one does.
    if (slow && placed) {
      const offer = other => {
        if (!detail.receiver || drawLevel(other) >= drawLevel(detail.receiver)) detail.receiver = other;
      };
      scene.dispatchEvent?.(new CustomEvent("babyz-drop-test",
        {detail: {kind, point: detail.point, rect: [left, top, right, bottom], offer}}));
    }
    let stacked;
    if (block && slow && placed) {
      stacked = stacker?.drop(null, detail.receiver ? drawLevel(detail.receiver) : -1);
      if (!stacked && detail.receiver?.dataset.toyKind === "block-bucket") {
        away = true;
        release(event.pointerId, false);
        putAway();
        return;
      }
      if (stacked === "stack") {
        release(event.pointerId, false);
        savePosition();
        return;
      }
    }
    const ask = new CustomEvent("babyz-closet-drop", {bubbles: true, cancelable: true, detail});
    // A treat box takes a treat released in its band, and Sprite_TBox::MoveAlpoInside deletes a treat, type 55, that
    // the hand brings (VA 0x6aa199), as a closet's copy goes.
    // A seed box takes a seed that has not sprouted the same way (Sprite_SBox::MoveAlpoInside, VA 0x6a9818).
    const intoBox = new CustomEvent(seed ? "babyz-seed-drop" : "babyz-treat-drop",
                                    {bubbles: true, cancelable: true, detail});
    if ((treat || (seed && phase === "seed")) && slow && placed) {
      toy.dispatchEvent(intoBox);
      if (!intoBox.defaultPrevented && storeInBox(detail.receiver)) {
        release(event.pointerId, false);
        savePosition();
        return;
      }
    }
    if (surpriseLid && slow && placed && scene.querySelector?.("[data-surprise-box]")) {
      const lidDrop = {point: detail.point, accepted: false};
      scene.dispatchEvent?.(new CustomEvent("babyz-surprise-close-lid", {detail: lidDrop}));
      if (lidDrop.accepted) {
        away = true;
        release(event.pointerId, false);
        putAway();
        return;
      }
    }
    if (canHideInSurprise && tubSlot === undefined && !detail.receiver && !stacked && slow && placed &&
        scene.querySelector?.("[data-surprise-box]")) {
      const hideDrop = {toy, guest: surpriseGuest, point: detail.point, rect: [left, top, right, bottom], accepted: false};
      scene.dispatchEvent?.(new CustomEvent("babyz-surprise-toy-drop", {detail: hideDrop}));
      if (hideDrop.accepted) {
        release(event.pointerId, false);
        lastFreePosition = translation();
        positionDirty = true;
        savePosition();
        return;
      }
    }
    // AlpoSprite::RunClicks asks the sprites from the last drawn to the first (VA 0x6409e6-0x640a98). A free pillow's
    // update sorts it below every toy and above the room's closets (Sprite_Pill::RunUpdate, VA 0x6a5895), so of the
    // pillows the toy lies over the last drawn answers, before any closet, and the toy stays in the room. That pillow
    // plays its part before the toy's own release (VA 0x640c83). Only a room that holds a pillow asks.
    const onto = [];
    if (tubSlot === undefined && !detail.receiver && !stacked && slow && placed &&
        scene.querySelector('[data-toy-kind$="-pillow"]')) {
      toy.dispatchEvent(new CustomEvent("babyz-pillow-drop",
                                        {bubbles: true, detail: {toy, rect: [left, top, right, bottom], onto}}));
    }
    const pillowBelow = onto.sort((a, b) => drawLevel(a.toy) - drawLevel(b.toy)).at(-1);
    pillowBelow?.press();
    if (tubSlot === undefined && !detail.receiver && !stacked && !pillowBelow && slow && placed &&
        (scene.querySelector(".closet-contents[data-keeps]") || scene.querySelector("#kitchen-fridge"))) {
      // A cabinet uses the hand to choose a shelf even when the toy started in another room (0x65cc19).
      detail.hand = at;
      // Keep the actual toy for a shelf picture even in its home room (the Kitchen Pink Rag Doll).
      // Local cabinet models such as the Spoon keep their separate inventory.
      const fridge = scene.querySelector("#kitchen-fridge");
      if (fridge) {
        const ownPicture = scene !== home || fridge.querySelector(`[data-shelf-kind="${kind}"]`);
        if (treat || (canStow() && ownPicture)) detail.roomToy = toy;
      }
      toy.dispatchEvent(ask);
      if (detail.shelf !== undefined) {
        storeInSlot(detail.shelf, "shelf");
        release(event.pointerId, false);
        if (!treat) dropSound(lastFreePosition);
        savePosition();
        return;
      }
    }
    if (ask.defaultPrevented || intoBox.defaultPrevented || dressesBaby()) {
      away = true;
      release(event.pointerId, false, true);
      putAway();
      return;
    }
    // The dropper's own release goes into a Medicine Bottle without its dropper whose draw rectangle its own overlaps,
    // edges apart: it plays its foley type 7, goes, and the bottle takes it back (Sprite_Dropper::RunClicksDropped,
    // VA 0x6246e6). Otherwise it is let go as ToySprite3D's toys are (VA 0x67af23).
    const intoBottle = new CustomEvent("babyz-dropper-return",
                                       {bubbles: true, cancelable: true, detail: {rect: [left, top, right, bottom]}});
    if (dropper) toy.dispatchEvent(intoBottle);
    if (intoBottle.defaultPrevented) {
      toySound("medicine-dropper-out");
      away = true;
      release(event.pointerId, false);
      putAway();
      intoBottle.detail.back();
      return;
    }
    if (slow && placed && !stacked && !pillowBelow) dropInCrib(detail.point);
    if (wallToy && toy.dataset.cribX === undefined) hangOrFall(dx, dy);
    if (tray && slow && placed) {
      // Keep the resting rectangle for a reload. The drop animation follows the tray through show().
      const {left, top, right, bottom} = frameBounds(rest);
      scene.dispatchEvent(new CustomEvent("babyz-chair-drop", {cancelable: true,
        detail: {toy, point: detail.point, rect: [left, top, right, bottom]}}));
      if (toy.dataset.chairSlot !== undefined) lastFreePosition = translation();
    }
    if (placed && !supported() && (placed[0] !== origin[0] || placed[1] !== origin[1])) place(placed);
    if (petzPlane && (dx !== 0 || dy !== 0)) {
      const angle = Math.atan2(dy, dx);
      planeDirection = angle > Math.PI / 2 || angle < -Math.PI / 2 ? Math.PI : 0;
      syncPlaneFacing();
    }
    release(event.pointerId, false, slow, tubSlot);
    if (turning || doll) letGo(Math.hypot(dx, dy));
    if (beach) beachRelease(dx, dy);
    if (placed) savePosition();
    if (prior && !supported()) {
      if (!(petzPlane && launchPlane(dx, dy))) startToyMotion(lastFreePosition, dx, dy, true);
    }
    stillBall();
  });
  for (const type of ["pointercancel", "lostpointercapture"]) {
    toy.addEventListener(type, event => {
      tug.end(event);
      releaseKeys(event.pointerId);
      release(event.pointerId, true);
    });
  }
  toy.addEventListener("keydown", event => {
    if (event.repeat) return;
    // Port addition. Only the focused instrument takes bare number keys, with the same free hand as a press.
    if ((piano || drum) && /^[1-7]$/.test(event.key)) {
      const key = Number(event.key);
      if (event.defaultPrevented || event.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
          toy.ownerDocument.activeElement !== toy || away || svg.getAttribute?.("display") === "none" ||
          scene.closest?.("[hidden]") || pointer !== null || keysPointer !== null || babyHolds() ||
          scene.dataset.heldToy || scene.querySelector('[data-held="true"]') ||
          (piano ? !keyFrames[key - 1] : key !== 1 || !beats.length)) return;
      event.preventDefault();
      if (piano) hitKey(key, true);
      else beat();
      return;
    }
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    if (pointer === "keyboard") {
      if (toy.transform?.baseVal?.numberOfItems) {
        const {e, f} = toy.transform.baseVal.getItem(0).matrix;
        lastFreePosition = [e, f];
      }
      if (dirtyDiaper && dropInGenie("keyboard", {kind, point: garmentPoint(), scene})) return;
      if (dressesBaby()) {
        away = true;
        release("keyboard", false, true);
        putAway();
        return;
      }
      // A block that the keyboard lets go stands on a structure as one that the hand lets go gently.
      const stacked = stacker?.drop() === "stack";
      let tubSlot;
      if (!stacked && (crib || (bathToy && scene.dataset.bathtubRect))) {
        const [l, t, r, b] = drawRect();
        const point = [Math.trunc((l + r) / 2), Math.trunc((t + b) / 2)];
        if (crib) dropInCrib(point);
        else tubSlot = tubSlotAt(point);
      }
      if (wallToy && toy.dataset.cribX === undefined) hangOrFall(0, 0);
      release("keyboard", false, stacked ? null : true, tubSlot);
      if (turning || doll) letGo(0);
      if (beach) beachRelease(0, 0);
      if (lastFreePosition && !stacked) startToyMotion(lastFreePosition, 0, 0, true);
      stillBall();
    } else pick("keyboard");
  });
  toy.addEventListener("blur", () => release("keyboard", true));
  // A closet's slot puts its new toy straight into the hand: SpriteCloset::check_run_clicks_on_rect makes the toy and
  // gives it to the hand without the toy's own press handling, so no key or beat plays (Babyz.exe VA 0x660ec8,
  // babyz/rooms.md#the-closets).
  function arriveIn(target) {
    if (scene === target) return;
    for (const [type, handle] of listeners) {
      scene.removeEventListener(type, handle);
      target.addEventListener(type, handle);
    }
    toyHomes.set(toy, home);
    scene = target;
    roomTimers?.moveTo(target);
    stacker?.moveTo(target);
    surprise?.moveTo(target);
    scene.append(svg);
    handSampler.reset();
    approached = false;
    ({horizons, materials, cell, ledges} = roomFloor(scene));
    Object.assign(motionBody, {scene, horizons, materials, cell, ledges});
    findSupports();
    if (sown) soil = rectangles(scene.dataset.seedGround);
    flowerSoon();
    if (wallToy) {
      walls = rectangles(scene.dataset.wall);
      fixtures = rectangles(scene.dataset.wallBlockers);
    }
  }
  function storeInSlot(slot, key = "chest") {
    blower?.stop();
    toy.dataset[key + "Slot"] = String(slot);
    svg.setAttribute("display", "none");
    surprise?.hideInSlot(true);
  }
  function chestFrame(fallback) {
    if (!block) return awayFrame ?? fallback;
    // Without an AwayA strip the chest uses the block's own drawing (0x683091). On reload the
    // stacker may not have bound it yet. BLOCK_GROUPS stores its faces in the stacker's B, F, L, R order.
    if (stacker || !validRect || !Number.isInteger(saved.face)) return current;
    return toy.querySelectorAll("[data-neutral]")[saved.face] ?? current;
  }
  function freeSavedSlot(slot, key, offered = false) {
    if (roomsRestored(toy.ownerDocument)) return;
    try {
      const kept = JSON.parse(clock.localStorage?.getItem(storageKey) ?? "null");
      if (kept?.[key] !== slot) return; // Leave a newer placement alone.
      delete kept[key];
      if (offered) {
        // A baby takes the toy without a drop. For a reload during the hold, keep its packed
        // resting pose (a doll's held frame can be larger) on the floor under the hand.
        const [left, top, right, bottom] = kept.rect, w = right - left, h = bottom - top;
        const [a, , b] = drawRect();
        const x = Math.max(0, Math.min(width - w, Math.trunc((a + b - w) / 2)));
        const y = horizons?.length && cell > 0 ? Math.max(h, floorUnder(motionBody, x, x + w)) : height;
        kept.rect = [x, y - h, x + w, y];
        if (scene !== home) kept.destination = scene.dataset.room;
        else delete kept.destination;
      }
      clock.localStorage.setItem(storageKey, JSON.stringify(kept));
    } catch {
      // The toy still leaves the slot when storage is blocked.
    }
  }
  function restoreSlot(slot, key = "chest") {
    const container = key === "chest" ? chest : scene.querySelector("#kitchen-fridge");
    const detail = {toy, slot, frame: chestFrame(rest), accepted: false};
    toy.dispatchEvent(new CustomEvent("babyz-" + key + "-restore", {bubbles: true, detail}));
    if (detail.accepted || (container && container.dataset?.ready === undefined)) storeInSlot(slot, key);
    else {
      delete toy.dataset[key + "Slot"];
      svg.removeAttribute("display");
      surprise?.hideInSlot(false);
      // A missing container, smaller cabinet or occupied slot leaves this toy in its room.
      freeSavedSlot(slot, key);
    }
  }
  function stow(id, point, hand) {
    const detail = {toy, frame: chestFrame(doll ? previousFrame : rest), point, hand, slot: null};
    toy.dispatchEvent(new CustomEvent("babyz-chest-drop", {bubbles: true, detail}));
    if (detail.slot === null) return false;
    storeInSlot(detail.slot);
    release(id, false);
    savePosition();
    return true;
  }
  if (caseable) {
    toy.addEventListener("babyz-chest-sync", () => restoreSlot(Number(toy.dataset.chestSlot)));
    toy.addEventListener("babyz-chest-transfer", ({detail: {scene: target, slot, point}}) => {
      if (slot !== null) {
        storeInSlot(slot);
        place(translation());
        savePosition();
        return;
      }
      // A smaller chest returns excess toys to the active room.
      arriveIn(target);
      delete toy.dataset.chestSlot;
      svg.removeAttribute("display");
      surprise?.hideInSlot(false);
      if (wallToy) settle(true);
      blower?.reset();
      show(rest);
      const {left, top, right, bottom} = frameBounds(rest);
      if (point && standardRest && awayFrame) {
        // Filmstrip::Update centres RestingA on the open chest's AwayA picture (0x4ab63e–0x4ab6ec).
        const x = point[0] - Math.trunc((left + right) / 2), y = point[1] - Math.trunc((top + bottom) / 2);
        place([Math.max(-left, Math.min(width - right, x)), Math.max(-top, Math.min(height - bottom, y))]);
      } else {
        const x = draw(Math.max(1, width - (right - left) + 1)) - left;
        const y = Math.max(-top, Math.trunc(height / 2) - bottom);
        place([x, y]);
      }
      savePosition();
      checkBrush();
      startToyMotion(lastFreePosition, 0, 0, true);
    });
  }
  if (caseable || treat) {
    if (validRect && (canStow() || (treat && !saved.box && !supported())) && svg.getAttribute("display") !== "none") {
      if (canStow() && Number.isInteger(saved.chest)) restoreSlot(saved.chest);
      else if (Number.isInteger(saved.shelf)) restoreSlot(saved.shelf, "shelf");
    }
    toy.addEventListener("babyz-shelf-sync", () => restoreSlot(Number(toy.dataset.shelfSlot), "shelf"));
    for (const key of caseable ? ["chest", "shelf"] : ["shelf"]) toy.addEventListener("babyz-" + key + "-take", ({detail}) => {
      const {scene: target, pointer: press} = detail;
      const stored = toy.dataset[key + "Slot"];
      if (stored === undefined || target.dataset.heldToy || target.querySelector('[data-held="true"]')) return;
      arriveIn(target);
      fromSlot = {slot: Number(stored), key};
      delete toy.dataset[key + "Slot"];
      svg.removeAttribute("display");
      surprise?.hideInSlot(false);
      if (!pick(press.pointerId)) {
        storeInSlot(fromSlot.slot, key);
        fromSlot = null;
        return;
      }
      detail.taken = true;
      checkBrush();
      toy.setPointerCapture(press.pointerId);
      move(press);
    });
  }
  toy.addEventListener("babyz-closet-grab", event => {
    const press = event.detail;
    const target = insideBox?.holder.closest(".scene") ?? (followsContainer && press.target?.closest(".scene"));
    if (target && target !== scene) {
      arriveIn(target);
      if (sown) {
        timers.clearTimeout(growTimer);
        growTimer = null;
        growSoon();
      }
    }
    // Sprite_Pill::RemInHostExtraCode pushes TakeOutA and then GrabbedA for a pillow the hand takes out of a closet
    // (VA 0x6a5b1a-0x6a5b95), and a picture frame shows MountedA once, keeping its last frame, as a Cuckoo Clock does.
    // The Medicine Bottle gives the hand its dropper with the dropper's foley type 5 in place of a pickup (Medicine
    // Bottle RVA 0x1433-0x1441).
    const sequence = pictureFrame || cuckoo ? mounted : [...takeOut, ...grabbed];
    const grabSound = press.babyzQuietPickup ? null : dropper ? "in" : "pickup";
    if (!pick(press.pointerId, sequence, grabSound)) return;
    if (insideBox) {
      fromBox = insideBox.holder;
      boxContents.get(fromBox).pop();
      insideBox = null;
      svg.removeAttribute("display");
      growSoon();
    }
    toy.setPointerCapture(press.pointerId);
    if (press.pointerType !== "mouse" || !approached) handSampler.reset();
    approached = false;
    move(press);
  });
  // A baby that fumbles the toy attaches it and lets it go again with DetachSprites(-1, 666), which leaves it where the
  // hand held it with no speed, and the hand is empty. The toy then falls or rests by its own physics
  // (babyz/toys.md#reaching-for-the-toy). The Rattle's roll keeps the swing it had until its own update aims it.
  toy.ownerDocument.addEventListener("babyz-toy-fumble", event => {
    if (event.detail?.toy !== toy.id || pointer === null) return;
    lastFreePosition = translation();
    positionDirty = true;
    release(pointer, false);
    if (modelled || doll) letGo(0);
    startToyMotion(lastFreePosition, 0, 0);
  });
  // A baby that bites a treat from the hand deletes it, and the hand holds nothing (PossiblyChompDownOnFood,
  // VA 0x5a04c1-0x5a051c, babyz/feeding.md#a-treat-from-the-hand). The treat goes with its record.
  if (treat) {
    toy.ownerDocument.addEventListener("babyz-treat-eaten", event => {
      if (!named(event) || heldByAnother(event)) return;
      away = true;
      tug.end();
      delete toy.dataset.babyHolder;
      if (pointer !== null) release(pointer, false);
      putAway();
    });
  }
  // A Red Toy Car that drives into a toy of its room asks for the toy's draw rectangle (Red Toy Car RVA 0x2f7b-0x2fb7,
  // babyz/toys.md#the-red-toy-car), and may push it. With a travelling chest any room can receive a car.
  if (chest || scene.querySelector('.movable-toy [data-toy-kind="toy-car"]')) {
    inRoom("babyz-toy-bump", event => {
      const {toy: other, rect: [l, t, r, b], hits} = event.detail;
      if (other === toy || away || svg.getAttribute("display") === "none") return;
      const [left, top, right, bottom] = drawRect();
      if (l < right && t < bottom && r > left && b > top) {
        // Size only gates a push. Crackers and cookies are at most 10 (both modules RVA 0x1234).
        const size = Number(toy.dataset?.toySize ?? (treat ? 10 : undefined));
        hits.push({toy, size, free: pointer === null && !babyHolds(), push: pushed});
      }
    });
  }
  // A Watering Can in the hand asks the room's toys which of them lie under its water, edges apart (Sprite_WCan::
  // RunUpdate, VA 0x6aa9a8). A room that carries the can holds it or its closet's model. The water makes a toy wet,
  // adjective 14 at 1, which nothing on the pages reads, so the page keeps no mark of it
  // (babyz/toys.md#the-watering-can).
  if (chest || scene.querySelector('.movable-toy [data-toy-kind="watering-can"]')) {
    inRoom("babyz-toy-pour", event => {
      const {toy: other, rect: [l, t, r, b], under} = event.detail;
      // GetHostList(0) visits only the room's own sprites. A seated toy belongs to its host.
      if (other === toy || away || supported() || babyHolds() || toy.dataset.tubSlot !== undefined ||
          toy.dataset.cabinetSlot !== undefined || inSurpriseBox || svg.getAttribute("display") === "none") return;
      const [left, top, right, bottom] = drawRect();
      if (left < r && top < b && l < right && t < bottom) {
        under.push(toy);
        if (petzSeed && phase === "live" && stage > 0 && !seedRush) {
          seedRush = 3;
          const rushedWait = 0x140 + draw(0x50);
          if (wait > rushedWait) wait = rushedWait;
          positionDirty = true;
          if (noFrameToCome()) plantFrames(true);
        }
        if (petzFlowers && flowerStage > 0 && !flowerRush) {
          flowerRush = 2;
          const rushedWait = 160 + draw(80);
          if (flowerWait > rushedWait) flowerWait = rushedWait;
        }
      }
    });
  }
  // The car adds to a moving toy's velocity before SetUsed checks its speed (VA 0x6431a0).
  // A baby swat supplies its own velocity and may ask for a separate use.
  function pushed(dx, dy, swat) {
    // BumpLove skips only AddVelocity for a rooted seed (RVA 0x30a2–0x30e4). A tray,
    // crib, tub or Surprise Box runs no room physics on its contents, but SetUsed still reaches them.
    if (!swat && phase === "live") return used(true);
    if (!swat && (supported() || floating || inSurpriseBox)) return used();
    // Sprite_Block_X1::SetUsed takes a block out of its structure as a grab does (VA 0x61952b).
    stacker?.leave();
    const motion = pending.get("motion");
    const addVelocity = !swat && motion?.addVelocity;
    if (motion && !addVelocity) {
      timers.clearTimeout(motion.id);
      pending.delete("motion");
    }
    lastFreePosition = translation();
    positionDirty = true;
    const speed = addVelocity ? addVelocity(dx, dy) : Math.hypot(dx, dy);
    // A car always uses the toy, even mid-roll. Only a plain throw supplies its own drop.
    const use = !swat || swat.use;
    if (!use && ball && !queue.length) queue = [...rolls[0], rest];
    if (!use && (ball || speed >= 30)) dropSound(lastFreePosition);
    if (!addVelocity) {
      if (turning || doll) {
        letGo(speed);
        if (doll) nextDollFrame();
        else if (turnTimer === null) turnTimer = timers.setTimeout(turnTick, 30);
      }
      startToyMotion(lastFreePosition, dx, dy, Boolean(motion));
    }
    if (use) used(true, speed);
  }
  if (!wallToy && !magnet && !car) {
    toy.addEventListener("babyz-rabbit-ball-carry", ({detail}) => {
      if (away || pointer !== null || babyHolds() || supported() || floating ||
          svg.getAttribute("display") === "none") {
        rabbitHolds = false;
        return;
      }
      if (detail?.holding && Number.isFinite(detail.x) && Number.isFinite(detail.y)) {
        const motion = pending.get("motion");
        if (motion) {
          timers.clearTimeout(motion.id);
          pending.delete("motion");
        }
        delete toy.dataset?.moving;
        delete toy.dataset?.fall;
        rabbitHolds = true;
        place(carry([detail.x, detail.y]));
        lastFreePosition = translation();
        positionDirty = true;
      } else if (rabbitHolds) {
        rabbitHolds = false;
        lastFreePosition = translation();
        positionDirty = true;
        if (!pending.has("motion")) startToyMotion(lastFreePosition, 0, 0);
      }
    });
    toy.addEventListener("babyz-ball-impulse", ({detail}) => {
      rabbitHolds = false;
      if (away || pointer !== null || babyHolds() || supported() || floating ||
          svg.getAttribute("display") === "none") return;
      pushed(Number(detail?.vx) || 0, Number(detail?.vy) || 0, {use: false});
    });
  }
  // The baby's own pick-up, let-go and swat reach the toy as document events that name its id
  // (web/babyz/entry-playback.mjs, babyz/toys.md#playing-with-the-toy). A toy the baby holds follows the baby's hand
  // ball there, so its own motion stops until the baby lets go, which leaves it where it was held with no speed
  // (DetachSprites). A swat gives it a velocity as a push does. The hand may take a toy from the baby.
  // The claim stays on the toy through an aimed throw until the actual drop. It is separate from the player's
  // data-held flag, so the hand can still pick up this or another toy. Untagged pages have one baby.
  const named = event => !away && event.detail?.toy === toy.id;
  const heldByAnother = event => babyHolds() && toy.dataset.babyHolder !== (event.detail.actor || "main");
  toy.ownerDocument?.addEventListener?.("babyz-toy-baby-hold", event => {
    if (!named(event)) return;
    const {detail} = event;
    const accepted = !heldByAnother(event) && (pointer !== null) === Boolean(detail.offered) && !inSurpriseBox &&
      toy.dataset.chestSlot === undefined && toy.dataset.cribX === undefined && svg.getAttribute?.("display") !== "none";
    if (detail.actor) detail.accepted = accepted;
    if (!accepted || babyHolds()) return;
    toy.dataset.babyHolder = detail.actor || "main";
    if (fromSlot) freeSavedSlot(fromSlot.slot, fromSlot.key, true);
    if (pointer !== null) {
      const id = pointer;
      release(id, false);
      if (id !== "keyboard" && toy.hasPointerCapture?.(id)) toy.releasePointerCapture(id);
    }
    if (rattle) {
      // RunUpdate checks the shake even in a baby's hand (0x6a82e6). End the cursor swing and leave
      // positioning to carryToy. The roll has no resting aim until release, so turnTick keeps sampling.
      fudger.mode = "none";
      if (turnTimer === null) {
        drawn = translation();
        turnTick();
      }
    }
    if (doll) {
      dollAt = null;
      doll.baby();
      restTurn();
      timers.clearTimeout(turnTimer);
      turnTimer = null;
      nextDollFrame();
    }
    if (tray && toy.dataset.chairSlot !== undefined) {
      // A successful seated pickup frees the place even while the toy is still over the tray.
      delete toy.dataset.chairSlot;
      toy.style.translate = "";
      lastFreePosition = translation();
      positionDirty = true;
      savePosition();
    }
    if (magnet) {
      cutFilmstrip();
      timers.clearTimeout(pending.get("magnet")?.id);
      pending.delete("magnet");
      settle(true);
      followDoor();
      show(grabbed[0]);
    }
    stacker?.leave();
    const motion = pending.get("motion");
    if (motion) {
      timers.clearTimeout(motion.id);
      pending.delete("motion");
    }
  });
  toy.ownerDocument?.addEventListener?.("babyz-toy-baby-drop", event => {
    if (!named(event)) return;
    const accepted = !heldByAnother(event) && (!event.detail.actor || babyHolds());
    if (event.detail.actor) event.detail.accepted = accepted;
    if (!accepted) return;
    tug.end();
    delete toy.dataset.babyHolder;
    if (pointer !== null) return;
    releaseRattlePose();
    if (tray && event.detail.tray) {
      const {left, top, right, bottom} = frameBounds(rest);
      const [l, t, r, b] = drawRect();
      const point = [Math.trunc((l + r) / 2), Math.trunc((t + b) / 2)];
      scene.dispatchEvent(new CustomEvent("babyz-chair-drop", {cancelable: true,
        detail: {toy, point, rect: [left, top, right, bottom], fromBaby: true, chair: event.detail.chair}}));
    }
    lastFreePosition = translation();
    positionDirty = true;
    if (doll) {
      doll.drop();
      letGo(Math.hypot(event.detail.dx ?? 0, event.detail.dy ?? 0));
      nextDollFrame();
    }
    if (toy.dataset.chairSlot !== undefined) return savePosition();
    if (event.detail.base && stacker?.drop(event.detail.base) === "stack") return savePosition();
    if (magnet) {
      cutFilmstrip();
      playFrames([...dropped, rest]);
      savePosition();
    }
    if (!(petzPlane && launchPlane(event.detail.dx ?? 0, event.detail.dy ?? 0))) {
      startToyMotion(lastFreePosition, event.detail.dx ?? 0, event.detail.dy ?? 0);
    }
    stillBall();
  });
  toy.ownerDocument?.addEventListener?.("babyz-toy-swat", event => {
    if (!named(event) || babyHolds() || inSurpriseBox) return;
    const {dx, dy, offered, use} = event.detail;
    if (pointer !== null) {
      if (!offered || !use) return;
      // The offered toy is still in an Area. AlpoSprite::SetUsed clears the holder only
      // without UsedA (0x64308c–0x6430c4). These overrides leave the hand in control.
      if (piano || plush || rag || bowl || block || seed || ducky || (!brush && frames("UsedA").length)) {
        return used(true, Math.hypot(dx, dy));
      }
      const id = pointer;
      lastFreePosition = translation();
      if (wallToy) hangOrFall(dx, dy);
      release(id, false);
      if (id !== "keyboard" && toy.hasPointerCapture?.(id)) toy.releasePointerCapture(id);
    }
    pushed(dx, dy, event.detail);
  });
  // The crawl's nudge gives a toy in the room a velocity alone (babyz/autonomous-play.md#toys-in-the-way):
  // AlpoSprite::SetVelocity sets its speed and heading (VA 0x643285), which the page starts as a throw from where the
  // toy lies, in place of any motion it had. The use that may follow is an event of its own.
  toy.ownerDocument?.addEventListener?.("babyz-toy-nudge", event => {
    if (!named(event) || pointer !== null || babyHolds() || inSurpriseBox) return;
    const motion = pending.get("motion");
    if (motion) {
      timers.clearTimeout(motion.id);
      pending.delete("motion");
    }
    lastFreePosition = translation();
    positionDirty = true;
    startToyMotion(lastFreePosition, event.detail.dx, event.detail.dy, Boolean(motion));
  });
  // A garment the tub takes off the baby flies out of the tub (babyz/clothing.md#the-bath-on-the-pages):
  // CreateClothingTakenOffBaby moves the new garment's draw point, the middle of its draw rectangle, to `point` and
  // sets its velocity (SetVelocity, VA 0x5988ec-0x598a03), which the page starts as the nudge's throw.
  if (garment) {
    toy.addEventListener("babyz-garment-tossed", ({detail: {point: [x, y], dx, dy}}) => {
      // The pickup plays even when the cursor never holds the garment (0x598891–0x5988b6).
      // Sprite_Clot_Flat::InitToy queues DroppedA and RestingA (0x699b92–0x699c4d).
      toySound("garment-pickup");
      dropFrames();
      const [left, top, right, bottom] = drawRect(), [tx, ty] = translation();
      place([tx + x - Math.trunc((left + right) / 2), ty + y - Math.trunc((top + bottom) / 2)]);
      // Only a tossed dirty diaper gets the baby as its previous holder (0x598ab1–0x598acf).
      // Its drop selects the Dirty groups and plays type 1 below speed 30 (0x6abeb5, 0x641230).
      if (dirtyDiaper) {
        const slow = Math.hypot(dx, dy) < 30;
        if (slow) dropSound(lastFreePosition);
        pushEvent(slow ? 3 : 5);
      }
      startToyMotion(lastFreePosition, dx, dy);
      // SetVelocity alone leaves a model upright. A fast bounce can start its turn (0x67ac1e–0x67ac5b).
      if (modelled && pending.has("motion")) {
        aimRoll(fudger, shownRoll);
        turnTick();
      }
    });
  }
  // The baby's use of the toy it holds or, with `room`, of a toy in the room that its crawl touches (slot +0x354,
  // babyz/toys.md#what-a-used-toy-does, babyz/autonomous-play.md#toys-in-the-way). CharacterSprite::AttachSprite moves
  // a held toy into the baby (Oberon::MoveAlpoToHost, VA 0x5d7cea), so its host is no room.
  // AlpoSprite::SetUsed (VA 0x642f7b) then makes a toy whose filmstrip names UsedA push UsedA and RestingA when it has
  // no frame to come, and another toy whose filmstrip names DroppedA push DroppedA and RestingA when it has none, and
  // either way plays foley type 1, a slow drop. The classes with a routine of their own answer by it.
  const noFrameToCome = () => liftTimer === null && !pending.has("filmstrip") && !queue.length;
  // Filmstrip::PushGroup shows the frames one in each update and keeps the last (VA 0x4ab297).
  function playFrames(sequence) {
    const next = index => {
      show(sequence[index]);
      if (index + 1 < sequence.length) nextTick("filmstrip", () => next(index + 1));
    };
    if (sequence.length) next(0);
  }
  function slowDrop() {
    plushFoley();
    // The ground's contact is that under the toy where the baby holds it.
    lastFreePosition = translation();
    dropSound(lastFreePosition);
  }
  // A ball in the baby's hands is grabbed, so its update only shows its next frame, one in each update
  // (Sprite_Ball::RunUpdate, VA 0x691c93). Once the baby lets go, the updates of its motion show the rest.
  function heldBallFrame() {
    if (!babyHolds() || !queue.length) return;
    show(queue.shift());
    nextTick("filmstrip", heldBallFrame);
  }
  // A free ball that does not move drops the frames it has to come (Sprite_Ball::RunUpdate), so none wait for a
  // later use or push.
  function stillBall() {
    if (ball && !pending.has("motion")) queue = [];
  }
  function used(room = false, speed = 0) {
    // Sprite_Brus::SetUsed only clears the brush's holder (SetGrabbing, slot +0x290, VA 0x6970cb), and
    // Sprite_Block_X1::SetUsed moves a block only out of a structure or a bucket (VA 0x61952b).
    // The Medicine Bottle delegates non-dropper uses to AlpoSprite (RVA 0x19aa). Its CapOn and
    // CapOff strips have neither UsedA nor DroppedA, so only the ordinary slow drop applies.
    if (block && room && toy.getAttribute("data-block-structure") !== null) stacker?.leave();
    if (brush || block) return;
    // The piano plays 1 + rand() % 7 with the full draw, then keeps the key down for four updates (RVA 0x1230).
    if (piano) {
      const key = 1 + Math.floor((clock.Math ?? Math).random() * 32768) % 7;
      if (pointer === null) hitKey(key);
      else if (keyFrames[key - 1]) playKey(key, false);
      return;
    }
    // Sprite_Chew::SetUsed (0x69749c) pushes UsedA with foley type 5 and no following rest.
    // The Ducky lacks UsedA and squeaks for every foley type.
    if (ducky || stuffed) {
      if (pointer === null ? noFrameToCome() : liftTimer === null) {
        if (stuffed && pointer !== null) lift(0, frames("UsedA"));
        else if (stuffed) playFrames(frames("UsedA"));
        toySound(foley + (stuffed ? "-use" : "-drop"));
      }
      return;
    }
    if (pointer !== null) {
      // The hand's sequence stops on release or cancellation. A pillow or bowl keeps
      // swaying and the Bubble Machine keeps its own loop.
      if (liftTimer === null && !machine && !rag && !seed) {
        const sequence = plush ? frames("Chew" + "ABC"[draw(3)]) : [...frames("UsedA"), ...frames("RestingA")];
        if (sequence.length) lift(0, sequence);
      }
      return slowDrop();
    }
    if (pillow) return pressPillow();
    // Sprite_Bowl::SetUsed pushes no group of the bowl's filmstrip and plays foley type 1 at any speed, in a room too
    // (VA 0x6965cf-0x6966b2). Petz 5 Flowers play the current stage's Used group before settling back on Resting.
    if (bowl) {
      if (petzFlowers && noFrameToCome()) playFrames([...frames("Used" + "ABCDEF"[flowerStage]), rest]);
      return slowDrop();
    }
    if (ball) {
      if (!queue.length && !pending.has("filmstrip")) {
        queue = [...rolls[0], ...frames("RestingA")];
        if (babyHolds()) heldBallFrame();
        else stillBall();
      }
      return slowDrop();
    }
    // A plush's own SetUsed pushes ChewA, ChewB or ChewC, by (rand() >> 2) % 3, when no frame is to come, and plays
    // foley type 1 either way (Dogz Plush RVA 0x15c0, Catz Plush RVA 0x15d0). It pushes no resting group after it.
    if (plush) {
      if (noFrameToCome()) playFrames(frames("Chew" + "ABC"[draw(3)]));
      return slowDrop();
    }
    // The Rag's and the Towel's own SetUsed only play foley type 1 (Rag RVA 0x16e0). Sprite_Seed::SetUsed plays it
    // for a seed and for a picked plant, the only ones a baby can hold (VA 0x6a8f74). The Bubble Machine's update
    // pushes UsedA whenever no frame is to come, so its use finds one to come. The Red Toy Car's filmstrip names
    // neither group, and the Rattle has no filmstrip.
    // A swat or the crawl can use a rooted plant. With no frame to come Sprite_Seed::SetUsed pushes
    // the Used and Planted groups of its stage without a sound. Otherwise it plays a slow drop (VA 0x6a8f74).
    if (seed && phase === "live" && noFrameToCome()) return plantFrames(true);
    // A toy in a room whose filmstrip does not name UsedA plays its slow drop only when it moves at 30 or faster
    // (AlpoSprite::SetUsed, VA 0x642f7b), and the crawl's nudge gives it 15 at most.
    const usedGroup = surpriseBox && surpriseOpen ? "UsedB" : "UsedA";
    const restGroup = surpriseBox && surpriseOpen ? "RestingB" : "RestingA";
    const dropGroup = surpriseBox && surpriseOpen ? "DroppedB" : "DroppedA";
    const usedA = frames(usedGroup);
    if (room && !usedA.length && !rag && !seed && !machine) {
      if (speed >= 30) slowDrop();
      return;
    }
    if (!rag && !seed && !machine && !car && !turning && noFrameToCome()) {
      const first = usedA.length ? usedA : frames(dropGroup);
      if (first.length) playFrames([...first, ...frames(restGroup)]);
    }
    slowDrop();
  }
  toy.ownerDocument?.addEventListener?.("babyz-toy-used", event => {
    if (named(event) && pointer === null && !heldByAnother(event)) used(event.detail.room);
  });
  // A toy can reach a tray through the chest even when its first room has no chair.
  if (baskable || sown) toy.addEventListener("babyz-chair-tap", () => used());
  // The car's own update runs in web/babyz/toy-car.mjs on this body. The page writes that module after this one, and
  // on the house page another room's copy of this one may bind the car first, so each module asks for the other.
  if (car) {
    const body = {
      clock: timers, toy, beep, room: [width, height], frames, bounds: frameBounds, show, translation, place,
      // A bump asks the room the car now drives in. Its recordings stay with the room that supplied it.
      get scene() { return scene; },
      savePosition, draw, roomBabies, current: () => current, heading: () => heading,
      face: next => {
        face(next);
        positionDirty = true;
      },
      held: () => pointer !== null, away: () => away,
      falling: () => toy.dataset?.fall !== undefined,
      boundsLimit: activeBounds,
      physics() {
        const motion = pending.get("motion");
        pending.delete("motion");
        // A throw or fall already checks the stack as part of its own update.
        if (motion) motion.callback();
        else carBump();
      },
      // The car cannot drive on a tray, in the crib or in the baby's hand.
      hidden: () => supported() || babyHolds() ||
        svg.getAttribute("display") === "none" || Boolean(scene.closest?.("[hidden]")),
      // DownloadArea::GetHorizonAt answers the floor's horizon in the column of a point inside the room (VA 0x416420).
      horizonAt: x => horizons?.length > 0 && cell > 0
        ? horizons[Math.min(horizons.length - 1, Math.floor(Math.max(0, Math.min(width - 1, x)) / cell))] : 0,
      dispatch: name => toySound(kind + "-" + name),
      attach: hooks => {
        driver = hooks;
      },
    };
    const announce = () => toy.ownerDocument.dispatchEvent(new CustomEvent("babyz-toy-car-bind", {detail: body}));
    toy.ownerDocument.addEventListener("babyz-toy-car-ready", () => driver || announce());
    announce();
  }
  // The machine can move, but the bubbles it already blew stay in the room that received them.
  if (machine) {
    const layer = home.querySelector(".toy-bubbles [data-bubble-layer]");
    const body = {
      clock, toy, frames, show, drawRect, draw, layer,
      get scene() { return scene; },
      away: () => away,
      stored: () => svg.getAttribute("display") === "none",
      // The Playroom and tub already have a layer. Other rooms only need an empty drawing surface.
      // Reuse the prepared bubbles and pop recordings from the original layer.
      field() {
        const host = scene;
        let target = host.querySelector(".toy-bubbles [data-bubble-layer]");
        if (!target) {
          const view = layer.ownerSVGElement.cloneNode(false);
          target = layer.cloneNode(false);
          target.removeAttribute("id");
          target.dataset.room = host.dataset.room;
          view.append(target);
          host.append(view);
        }
        return {clock, draw, scene: host, layer: target, models: layer, hidden: () => Boolean(host.closest?.("[hidden]"))};
      },
      // Whether the baby holds the machine, which then pumps and makes no bubble.
      held: babyHolds,
      hidden: () => Boolean(scene.closest?.("[hidden]")),
      // The frames of a grab or a release are still to come.
      busy: () => liftTimer !== null || pending.has("filmstrip"),
      dispatch: name => toySound(kind + "-" + name),
      attach: hooks => {
        blower = hooks;
      },
    };
    const announce = () => toy.ownerDocument.dispatchEvent(
      new CustomEvent("babyz-bubble-machine-bind", {detail: body}));
    toy.ownerDocument.addEventListener("babyz-bubble-machine-ready", () => blower || announce());
    announce();
  }
  // The Cuckoo Clock's update runs in web/babyz/cuckoo-clock.mjs on this body, coupled as the car's is. The clock's
  // element holds, beside its frames, the frames of its pendulum, of which the update shows one below a clock that
  // hangs, and the path of its hands (tools/babyz/nursery_browser.py).
  if (cuckoo) {
    const body = {
      clock: timers, toy, frames, show,
      swing: Array.from(toy.querySelectorAll("[data-clock-swing]")),
      hands: toy.querySelector("[data-clock-hands]"),
      // Sprite_Cloc::FixRects (VA 0x6980d3): the face of the frame the clock shows, which each frame carries.
      face: () => current.getAttribute("data-face")?.split(",").map(Number) ?? null,
      // Whether the clock shows HangingA or a later frame of its filmstrip, the cuckoo's.
      hanging: () => ["HangingA", "BirdA"].includes(current.getAttribute("data-toy-frame")),
      // AlpoSprite::GetGrabbing answers the hand or the baby that holds the clock (slot +0x28c).
      held: () => pointer !== null || babyHolds(), away: () => away,
      // A room that the house page hides, and the hidden model of the closet's copies, keep the clock as it is.
      hidden: () => svg.getAttribute("display") === "none" || Boolean(scene.closest?.("[hidden]")),
      // The frames of a grab or a release are still to come.
      busy: () => liftTimer !== null || pending.has("filmstrip"),
      // The clock can hang in a room without its own clock sound bank.
      dispatch: name => toySound(kind + "-" + name),
      attach: hooks => {
        timekeeper = hooks;
      },
    };
    const announce = () => toy.ownerDocument.dispatchEvent(
      new CustomEvent("babyz-cuckoo-clock-bind", {detail: body}));
    toy.ownerDocument.addEventListener("babyz-cuckoo-clock-ready", () => timekeeper || announce());
    announce();
  }
  // A block's rules run in web/babyz/blocks.mjs on this body, coupled as the car's update is. Only a block that the
  // bucket gave is a block of the room: the hidden models of those copies are none.
  if (block && isClosetCopy(toy)) {
    const stopMotion = () => {
      const motion = pending.get("motion");
      if (!motion) return;
      timers.clearTimeout(motion.id);
      pending.delete("motion");
    };
    const body = {
      clock, toy, scene, draw, frames, show, drawRect, translation, bounds: frameBounds,
      // The record the block was placed from, with the face and the structure it kept.
      saved: validRect ? saved : null,
      current: () => current,
      get level() { return drawLevel(toy); },
      // The rules move a block whether or not the hand holds it.
      place: at => {
        toy.setAttribute("transform", `translate(${at[0]} ${at[1]})`);
        lastFreePosition = at;
        positionDirty = true;
      },
      away: () => away,
      // A block hosted by a chair cannot join a floor stack.
      hidden: () => supported() || svg.getAttribute("display") === "none" ||
        Boolean(scene.closest?.("[hidden]")),
      held: () => pointer !== null || babyHolds(),
      moving: () => pending.has("motion"),
      // Whether frames are still to come, and Filmstrip::JumpCut, which drops them (VA 0x4ab45a).
      playing: () => pending.has("filmstrip"),
      cut: cutFilmstrip,
      // Filmstrip::PushGroup shows the group's frames, one in each update, and keeps the last (VA 0x4ab297).
      play(sequence) {
        cutFilmstrip();
        const next = index => {
          show(sequence[index]);
          if (index + 1 < sequence.length) nextTick("filmstrip", () => next(index + 1));
        };
        if (sequence.length) next(0);
      },
      // The default physics take a block that a structure lets fall or a moving toy knocks away, with the velocity
      // it was given.
      fall(dx, dy) {
        stopMotion();
        lastFreePosition = translation();
        positionDirty = true;
        startToyMotion(lastFreePosition, dx, dy);
      },
      // The block's record changed: it keeps the structure the block stands in.
      touch() {
        if (away) return;
        lastFreePosition ??= translation();
        positionDirty = true;
        if (pointer === null && !pending.has("motion")) savePosition();
      },
      dispatch: name => toySound(kind + "-" + name),
      attach: hooks => {
        stacker = hooks;
      },
    };
    const announce = () => toy.ownerDocument.dispatchEvent(new CustomEvent("babyz-block-bind", {detail: body}));
    toy.ownerDocument.addEventListener("babyz-blocks-ready", () => stacker || away || announce());
    announce();
  }
  // A Surprise Box's lid, front-rim overlay and contained toys run in web/babyz/surprise.mjs on this body.
  if (surpriseBox && (isClosetCopy(toy) || svg.getAttribute("display") !== "none")) {
    const body = {
      toy, svg, frames, drawRect,
      get scene() { return scene; },
      get level() { return drawLevel(toy); },
      initialOpen: surpriseOpen,
      current: () => current,
      away: () => away,
      held: () => pointer !== null || babyHolds(),
      hidden: () => svg.getAttribute("display") === "none" || Boolean(scene.closest?.("[hidden]")),
      setOpen(next) {
        surpriseOpen = next;
        const letter = next ? "B" : "A";
        [rest] = frames("Resting" + letter);
        grabbed = frames("Grabbed" + letter);
        dropped = frames("Dropped" + letter);
        show(rest);
        lastFreePosition = translation();
        positionDirty = true;
        savePosition();
      },
      spawnLid(event) {
        event.babyzQuietPickup = true;
        takeFromCloset(toy.ownerDocument, {toy: "surprise-lid", pointer: event}, clock, home);
      },
      dispatch: name => toySound(kind + "-" + name),
      attach: hooks => {
        surprise = hooks;
      },
    };
    const announce = () => toy.ownerDocument.dispatchEvent(new CustomEvent("babyz-surprise-bind", {detail: body}));
    toy.ownerDocument.addEventListener("babyz-surprise-ready", () => surprise || away || announce());
    announce();
  }
}

// A toy's room and the name its records are kept under in that room: its id, and the saved record it was prepared
// from, if any.
export function toyEntry(toy) {
  return [toy.dataset?.room ?? "Nursery", toy.id + (toy.dataset?.placement ? ":" + toy.dataset.placement : "")];
}

// The host keeps the toys its room holds (babyz/rooms.md#saved-room-records): a copy a closet gave the hand stays, and
// a toy put back in a closet is gone (SpriteCloset::MoveAlpoInside, VA 0x6615c1). babyz:<room>:toys keeps, by their
// entries, the copies the room holds and its own toys that went back, which a reload restores (babyz/storage.md).
export function readMembership(room, clock = globalThis) {
  let kept = null;
  try {
    kept = JSON.parse(clock.localStorage?.getItem("babyz:" + room + ":toys") ?? "null");
  } catch {
    // A malformed record or blocked local storage leaves the room as prepared.
  }
  const entries = list => Array.isArray(list) ? list.filter(entry => typeof entry === "string") : [];
  return {away: entries(kept?.away), copies: entries(kept?.copies)};
}

function changeMembership(room, clock, change) {
  const kept = readMembership(room, clock), before = JSON.stringify(kept);
  change(kept);
  if (JSON.stringify(kept) === before) return;
  const key = "babyz:" + room + ":toys";
  try {
    if (kept.away.length || kept.copies.length) clock.localStorage?.setItem(key, JSON.stringify(kept));
    else clock.localStorage?.removeItem(key);
  } catch {
    // Storage quotas and file-origin restrictions do not affect the current visit.
  }
}

// The models of the toys that only a closet or the baby gives the hand, which lie in a template of the room so that the
// browser loads their pictures with the first copy (tools/babyz/nursery_browser.py room_toys).
const templates = root => Array.from(root.querySelectorAll?.("template[data-toy-models]") ?? []);

// The frame of an added garment at a roll and tilt, which the page's live drawing makes (web/babyz/live-models.mjs), or null on
// a page that does not draw the baby live.
function garmentFrame(toy, roll, rotationYZ = 0) {
  const detail = {garment: toy.dataset.garment, roll, rotationYZ, frame: null};
  toy.dispatchEvent(new CustomEvent("babyz-garment-frame", {bubbles: true, detail}));
  return detail.frame;
}

// Whether the page can draw a model: the live drawing starts after the toys, and tells them with babyz-garments-ready.
function drawable(doc, model) {
  if (model.dataset.model === undefined) return true;
  const detail = {garment: model.dataset.garment, roll: 0, frame: null};
  doc.dispatchEvent(new CustomEvent("babyz-garment-frame", {detail}));
  return detail.frame !== null;
}

// A copy of a room's toy under `id`, drawn above it and bound as a toy of its own. A copy of a template's model is
// drawn above the template.
function copyToy(model, id, clock, above = model.ownerSVGElement, {bucket, restoring = false, startingScene} = {}) {
  const view = model.ownerSVGElement.cloneNode(true), toy = view.querySelector("[role=button]");
  if (stockMotion.has(model)) Object.assign(toy.dataset, stockMotion.get(model));
  // Earlier saves left the model's size on the copy and omitted the size field.
  if (!restoring && toy.dataset.placement === undefined && Object.hasOwn(variableSizes, toy.dataset.toyKind)) {
    delete toy.dataset.toySize;
  }
  // The model may be the room's toy that went back in a closet.
  view.removeAttribute("display");
  // A baby can be holding the model, with its own drawing showing the toy instead of this layer.
  view.removeAttribute("opacity");
  toy.id = id;
  // bindBlock records the starting position immediately, before either hand takes the copy.
  if (bucket) toy.setAttribute("transform", bucket.getAttribute("transform"));
  delete toy.dataset.babyHolder;
  toy.removeAttribute("data-held");
  if (toy.dataset.chairSlot !== undefined) toy.style.translate = "";
  delete toy.dataset.chairSlot;
  delete toy.dataset.cribX;
  delete toy.dataset.tubSlot;
  delete toy.dataset.surpriseHost;
  delete toy.dataset.chestSlot;
  delete toy.dataset.shelfSlot;
  delete toy.dataset.largerOnly;
  toy.setAttribute("aria-pressed", "false");
  // The copy is a new toy at rest. The model may show the last frame of a roll, a drop or a beat, and the Rattle any
  // roll, so the copy shows only the frame its model rested on when it was bound
  // (babyz/bugs/port/a-toy-from-a-closet-kept-the-frame-the-rooms-toy-showed.md).
  for (const frame of toy.querySelectorAll("[data-toy-frame]")) {
    if (frame.getAttribute("data-toy-frame") === "Rattle") frame.remove();
    else frame.setAttribute("display", "none");
  }
  for (const frame of toy.querySelectorAll("[data-toy-rest]")) frame.removeAttribute("display");
  const home = toyHomes.get(model);
  if (home) home.append(view);
  else above.after(view);
  toy.dataset.bound = "";
  bindNurseryToy(toy, clock, startingScene ?? bucket?.closest(".scene"));
  return toy;
}

// A closet's slot gives the hand a new toy of a kind the room carries: a copy of the room's own toy of that kind, with
// an id of its own (babyz/rooms.md#the-closets). It returns whether the room has such a toy.
// When `anywhere` is set (the travelling Petz Reframed Carrying Case), search templates and models across the house
// and move the new copy directly into `scene`.
export function takeFromCloset(doc, detail, clock = globalThis,
  scene = detail?.scene ?? detail?.pointer?.target?.closest?.(".scene")) {
  const {toy: kind, pointer, anywhere = false} = detail ?? {};
  const selector = `.movable-toy [data-toy-kind="${kind}"]`;
  if (!scene) return false;
  let template = templates(scene).find(({content, dataset}) => dataset?.cameraFrame === undefined &&
    content.querySelector(selector));
  if (!template && anywhere) {
    template = templates(doc).find(({content, dataset}) => dataset?.cameraFrame === undefined &&
      content.querySelector(selector));
  }
  let model = template?.content.querySelector(selector);
  if (!model && doc.getElementById?.("babyz-chest")) {
    const all = Array.from(doc.querySelectorAll(selector)).filter(toy => !isClosetCopy(toy));
    model = all.find(toy => (toyHomes.get(toy) ?? toy.closest(".scene")) === scene) ??
      (anywhere ? all[0] : undefined);
  } else if (!model) model = scene.querySelector(selector);
  if (!model || !drawable(doc, model)) return false;
  giveCopy(doc, model, pointer, clock, template, undefined, anywhere ? scene : undefined);
  if (detail) detail.taken = true;
  return true;
}

// A new copy of `model`, which the room keeps among its copies: a closet's toy, a box's treat or a garment the tub
// takes off.
function keptCopy(doc, model, clock, above, bucket, startingScene) {
  let copy = 1;
  while (doc.getElementById(`${model.id}-closet-${copy}`)) copy++;
  const toy = copyToy(model, `${model.id}-closet-${copy}`, clock, above, {bucket, startingScene});
  const [room, entry] = toyEntry(toy);
  // A toy that is not saveable, the Medicine Dropper, goes with the visit (savePosition).
  if (toy.dataset.unsaved === undefined) changeMembership(room, clock, kept => kept.copies.push(entry));
  return toy;
}

// The hand takes a new copy of `model`: a closet's toy or a box's treat.
function giveCopy(doc, model, pointer, clock, above, bucket, startingScene) {
  const toy = keptCopy(doc, model, clock, above, bucket, startingScene);
  toy.dispatchEvent(new CustomEvent("babyz-closet-grab", {detail: pointer}));
}

// The tub takes the baby's garments off and tosses each out of the tub (babyz/clothing.md#the-bath-on-the-pages): a new
// copy of the room's model of the garment, with its draw point at `point` and the velocity (dx, dy)
// (BabySprite::CreateClothingTakenOffBaby, VA 0x598802). It returns whether the room has the model.
export function tossGarment(doc, {scene, toy: kind, point, dx, dy}, clock = globalThis) {
  const selector = `.movable-toy [data-toy-kind="${kind}"]`;
  const template = templates(scene).find(({content}) => content.querySelector(selector));
  const model = (template?.content ?? scene).querySelector(selector);
  if (!model || !drawable(doc, model)) return false;
  const toy = keptCopy(doc, model, clock, template);
  toy.dispatchEvent(new CustomEvent("babyz-garment-tossed", {detail: {point, dx, dy}}));
  return true;
}

// The camera can give any room its own copy, including rooms whose closet holds no frames.
export function putPhotoInFrame(doc, detail, clock = globalThis) {
  const {scene, photo} = detail;
  const template = scene?.querySelector("template[data-camera-frame]");
  if (!template || roomsRestored(doc)) return false;
  const model = template.content.querySelector("[role=button]");
  const toy = keptCopy(doc, model, clock, template);
  toy.dispatchEvent(new CustomEvent("babyz-camera-drop", {detail: photo}));
  // A copy can still be played with when either room write was refused.
  // A reload needs both the copy in the room list and its photo in the toy record.
  const [room, entry] = toyEntry(toy);
  try {
    const saved = JSON.parse(clock.localStorage?.getItem("babyz:" + room + ":toy:" + entry) ?? "null")?.photo;
    detail.saved = saved?.key === photo.key && saved.id === photo.id && readMembership(room, clock).copies.includes(entry);
  } catch {
    detail.saved = false;
  }
  return true;
}

// A reload hides the rooms' own toys that went back in a closet and brings back the copies, each at the place it keeps.
export function restoreMembership(doc, clock = globalThis) {
  const toys = new Map(), holders = new Map();
  for (const toy of doc.querySelectorAll(".movable-toy [role=button]")) toys.set(toyEntry(toy).join("\n"), toy);
  for (const template of templates(doc)) {
    for (const toy of template.content.querySelectorAll(".movable-toy [role=button]")) {
      toys.set(toyEntry(toy).join("\n"), toy);
      holders.set(toy, template);
    }
  }
  for (const room of new Set(Array.from(toys.values(), toy => toyEntry(toy)[0]))) {
    const {away, copies} = readMembership(room, clock);
    for (const entry of away) {
      const toy = toys.get(room + "\n" + entry);
      if (!toy) continue;
      delete toy.dataset.chairSlot;
      delete toy.dataset.cribX;
      delete toy.dataset.tubSlot;
      delete toy.dataset.surpriseHost;
      toy.ownerSVGElement.setAttribute("display", "none");
    }
    for (const entry of copies) {
      const model = toys.get(room + "\n" + entry.replace(/-closet-\d+(?=:|$)/, ""));
      if (model && entry.includes("-closet-") && !toys.has(room + "\n" + entry) && drawable(doc, model)) {
        toys.set(room + "\n" + entry, copyToy(model, entry.split(":")[0], clock, holders.get(model), {restoring: true}));
      }
    }
  }
  const waiting = waitingForBox.get(doc);
  if (waiting) {
    waitingForBox.delete(doc);
    for (const item of waiting.sort((a, b) => a.index - b.index)) item.restore(toys);
  }
  flushWaitingSurprise(doc, toys, Boolean(doc.documentElement && "surpriseBoxes" in doc.documentElement.dataset));
}

function flushWaitingSurprise(doc, toys = null, final = true) {
  const list = waitingForSurprise.get(doc);
  if (!list?.length) return;
  if (!toys) {
    toys = new Map();
    for (const item of doc.querySelectorAll(".movable-toy [role=button]")) toys.set(toyEntry(item).join("\n"), item);
  }
  const remaining = [];
  for (const item of list) {
    if (!item.restore(toys, final)) remaining.push(item);
  }
  if (remaining.length && !final) waitingForSurprise.set(doc, remaining);
  else waitingForSurprise.delete(doc);
}

export function bindMovableToys(doc, clock = doc?.babyzSimClock ?? globalThis) {
  // The house page holds this module once in each room that has movable toys, so each copy binds only the toys no
  // copy has bound yet, and only the first copy restores the rooms' closet toys, takes toys from the closets and moves
  // the toys that other modules bind.
  for (const toy of doc.querySelectorAll(".movable-toy [role=button]:not([data-bound])")) {
    toy.dataset.bound = "";
    bindNurseryToy(toy, clock);
  }
  if (doc.documentElement && !("closetToys" in doc.documentElement.dataset)) {
    doc.documentElement.dataset.closetToys = "";
    bindNurseryToy(doc.getElementById("bathtub"), clock);
    const source = doc.getElementById("babyz-photo-frame");
    if (source) {
      for (const section of doc.querySelectorAll("section.house-room")) {
        const template = source.cloneNode(true);
        template.removeAttribute("id");
        template.dataset.toyModels = "";
        template.dataset.cameraFrame = "";
        const model = template.content.querySelector("[role=button]");
        model.dataset.room = section.dataset.room;
        model.id = section.dataset.room.toLowerCase().replaceAll(" ", "-") + "-camera-frame";
        model.querySelector('[data-toy-frame="RestingA"]').setAttribute("data-toy-rest", "");
        section.querySelector(".scene").append(template);
      }
      doc.addEventListener("babyz-frame-photo", ({detail}) => {
        detail.placed = putPhotoInFrame(doc, detail, clock);
      });
    }
    restoreMembership(doc, clock);
    doc.addEventListener("babyz-surprise-ready", () => flushWaitingSurprise(doc, null, true));
    doc.addEventListener("babyz-garments-ready", () => restoreMembership(doc, clock));
    doc.addEventListener("babyz-closet-take", event => takeFromCloset(doc, event.detail, clock));
    doc.addEventListener("babyz-garment-toss", event => tossGarment(doc, event.detail, clock));
    bindToyMotion(doc, clock);
  }
}

if (typeof document !== "undefined") bindMovableToys(document);
