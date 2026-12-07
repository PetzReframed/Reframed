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
const AIM_TOP = 10, AIM_STEP = 10 / 3, AIM_KEEP = 0.9;
// The Rattle swings on ScriptSprite's default length of 147 with a damping of 0.2 (VA 0x4cf750-0x4cf771).
const SWING_LENGTH = 147, SWING_DAMPING = 0.2;

function aimStep(fudger, roll) {
  // Fudger::DoFudgeModeAim (VA 0x4ae85b) with no lead: it speeds up toward the target, the shorter way round, until
  // the distance it would take to stop reaches the target, then slows down. The bounds compare the plain values.
  const {target} = fudger;
  let speed = fudger.velocity, stopping = 0, next;
  if (speed !== 0) {
    let step = speed, count = 0;
    do {
      stopping += step;
      step += speed > 0 ? -AIM_STEP : AIM_STEP;
    } while ((speed > 0) === (step > 0) && ++count < 10000);
  }
  let way = target;
  while (way < roll) way += 256;
  way -= roll;
  if (way > 128) way -= 256;
  if (speed > AIM_STEP || speed < -AIM_STEP || target < roll + speed - AIM_STEP || roll + speed + AIM_STEP < target) {
    if ((roll <= target && target <= roll + stopping) || (target <= roll && roll + stopping <= target)) {
      speed -= speed <= 0 ? -AIM_STEP : AIM_STEP;
    } else speed += way < 1 ? -AIM_STEP : AIM_STEP;
    speed = Math.max(-AIM_TOP, Math.min(AIM_TOP, speed));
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
const PIANO_KEYS = [[11, 35], [36, 56], [57, 76], [77, 96], [97, 116], [117, 136], [137, 158]];
const PIANO_KEY_HEIGHT = 44;

export function bindNurseryToy(toy, clock = globalThis) {
  if (!toy) return;
  const svg = toy.ownerSVGElement;
  const scene = toy.closest(".scene");
  const kind = toy.dataset?.toyKind ?? toy.id;
  const ball = kind === "star-ball";
  // The Floor Piano plays its keys under the hand, which takes it only by its top (babyz/toys.md#the-floor-piano).
  const piano = kind === "floor-piano";
  // The Drum beats under a press on its top, and the hand takes it only by its lower part (babyz/toys.md#the-drum).
  const drum = kind === "drum";
  // The ball, the Firetruck, the Floor Piano and the Drum keep ToySprite's grab and release handlers, and the Intercom
  // has its own (babyz/toys.md#the-hand-and-a-toy).
  const toySprite = ball || kind === "firetruck" || piano || drum;
  const frames = group => Array.from(toy.querySelectorAll('[data-toy-frame="' + group + '"]'));
  // The Rattle holds one frame for each roll, and the one it shows first is the roll it rests at
  // (babyz/toys.md#the-rattle).
  const turning = kind === "rattle";
  const turns = turning ? frames("Turn") : [];
  const byRoll = new Map(turns.map(frame => [Number(frame.getAttribute("data-roll")), frame]));
  const [rest] = turning ? turns.filter(frame => frame.getAttribute("display") !== "none")
    : frames(toySprite ? "RestingA" : "OnResting");
  const grabbed = frames(toySprite ? "GrabbedA" : "OnGrabbed");
  const dropped = frames(toySprite ? "DroppedA" : "OnDropped");
  const keyFrames = piano ? PIANO_KEYS.map((_, index) => frames("Key" + (index + 1))[0]) : [];
  const beats = drum ? frames("Beats") : [];
  const surface = scene.querySelector("[data-room-floors]")?.dataset;
  const horizons = surface?.roomFloors?.split(",").map(Number);
  const materials = surface?.roomMaterials?.split(",");
  const cell = Number(surface?.floorCell);
  // Each room keeps its own toys, the Nursery's when the toy names no other room (babyz/toys.md#saved-effects).
  const room = toy.dataset?.room ?? "Nursery";
  const storageKey = "babyz:" + room + ":toy:" + toy.id + (toy.dataset?.placement ? ":" + toy.dataset.placement : "");
  const bounds = new WeakMap();
  function frameBounds(frame) {
    if (!bounds.has(frame)) {
      const left = Number(frame.getAttribute("x")), top = Number(frame.getAttribute("y"));
      bounds.set(frame, {left, top, right: left + Number(frame.getAttribute("width")),
                         bottom: top + Number(frame.getAttribute("height"))});
    }
    return bounds.get(frame);
  }
  const {left, top, right, bottom} = frameBounds(rest);
  const {width, height} = svg.viewBox.baseVal;
  let saved;
  try {
    saved = JSON.parse(clock.localStorage?.getItem(storageKey) ?? "null");
  } catch {
    // A malformed record or blocked local storage leaves the prepared room usable.
  }
  const rect = saved?.rect;
  const validRect = Array.isArray(rect) && rect.length === 4 && rect.every(Number.isSafeInteger) &&
    rect[2] - rect[0] === right - left && rect[3] - rect[1] === bottom - top &&
    rect[0] >= 0 && rect[1] >= 0 && rect[2] <= width && rect[3] <= height;
  const draw = range => (Math.floor((clock.Math ?? Math).random() * 32768) >> 2) % range;
  function toyPhysics() {
    const preparedFriction = Number(toy.dataset?.friction), preparedElasticity = Number(toy.dataset?.elasticity);
    if (Number.isInteger(preparedFriction) && Number.isInteger(preparedElasticity)) {
      return {friction: preparedFriction, elasticity: preparedElasticity};
    }
    if (!materials) return {friction: 0, elasticity: 0};
    const stored = validRect ? saved : {};
    if (ball) {
      if ([1, 2, 33, 99].includes(stored.friction) && Number.isInteger(stored.elasticity) &&
          stored.elasticity >= 90 && stored.elasticity <= 100) return stored;
      const elasticity = 90 + draw(11), roll = draw(100);
      const friction = roll < 2 ? 1 : roll < 4 ? 33 : roll === 4 ? 99 : 1 + draw(2);
      return {elasticity, friction};
    }
    // The Rattle's initializer sets friction 40 and draws elasticity 45 to 55 (Rattle RVA 0x11e9-0x1264).
    if (turning) {
      const keep = Number.isInteger(stored.elasticity) && stored.elasticity >= 45 && stored.elasticity <= 55;
      return {friction: 40, elasticity: keep ? stored.elasticity : 45 + draw(11)};
    }
    // The Floor Piano's initializer sets friction 50 and bounce 10 without a draw (Floor Piano RVA 0x1bc5-0x1c03).
    if (piano) return {friction: 50, elasticity: 10};
    // The Intercom's initializer draws friction 60 to 64 and elasticity 50 to 60 (babyz/nursery.md), as the Drum's does
    // (Drum RVA 0x1817-0x18c5), and the Firetruck's 28 to 32 and 15 to 25 (babyz/toys.md#the-firetruck).
    const [low, bounce] = kind === "firetruck" ? [28, 15] : [60, 50];
    const oldFriction = stored.friction ?? preparedFriction;
    const friction = Number.isInteger(oldFriction) && oldFriction >= low && oldFriction <= low + 4
      ? oldFriction : low + draw(5);
    const keep = Number.isInteger(stored.elasticity) && stored.elasticity >= bounce && stored.elasticity <= bounce + 10;
    const elasticity = keep ? stored.elasticity : bounce + draw(11);
    return {friction, elasticity};
  }
  const physics = toyPhysics();
  const {elasticity} = physics;
  // ToySprite3D::Toss and Rest change the Rattle's friction while it moves (babyz/toys.md#the-rattle). The page keeps
  // the friction it rests with.
  let {friction} = physics;
  const rebound = Math.max(0, elasticity) / 100;
  const gravity = 6.5 * Number(toy.dataset?.gravity ?? 50) / 50;
  const floorOffset = Number(toy.dataset?.floorOffset ?? 0);
  let current = rest, previousFrame = rest, pointer = null, previous = "", controls = [];
  const pending = new Map();
  function nextTick(kind, callback) {
    const id = clock.setTimeout(() => {
      pending.delete(kind);
      callback();
    }, 30);
    pending.set(kind, {id, callback});
  }
  let handId = null, handTick = -1, hand = null, previousHand = null;
  let lastFreePosition = null;
  let positionDirty = false;
  // The Rattle's roll and its fudger, its speed and whether it has bounced, the point the hand holds it by, its last
  // draw point, and its state before a grab that may be cancelled.
  const restRoll = turning ? Number(rest.getAttribute("data-roll")) : 0;
  let shownRoll = restRoll, speed = 0, bounced = false, heldAt = null, drawn = null, turnTimer = null;
  let beforeGrab = null;
  const fudger = {mode: "none", target: restRoll, velocity: 0, drift: 0, anchor: 0, omega: 0};
  // The grabbed frame that shows next, the Floor Piano's key that plays, 0 for none, and the press that plays its keys
  // with the point where that press is.
  let liftTimer = null, playedKey = 0, keysPointer = null, keysAt = null, keysTimer = null;
  if (validRect) toy.setAttribute("transform", `translate(${rect[0] - left} ${rect[1] - top})`);
  function translation() {
    return /^translate\((\S+) (\S+)\)$/.exec(toy.getAttribute("transform")).slice(1).map(Number);
  }
  if (turning) drawn = translation();
  function savePosition() {
    if (!positionDirty || !lastFreePosition) return;
    // Reload shows the resting artwork, which may extend beyond the last dropped frame.
    const x = Math.max(-left, Math.min(width - right, lastFreePosition[0]));
    const y = Math.max(-top, Math.min(height - bottom, lastFreePosition[1]));
    const record = {rect: [x + left, y + top, x + right, y + bottom]};
    if (materials) Object.assign(record, {friction: physics.friction, elasticity});
    try {
      clock.localStorage?.setItem(storageKey, JSON.stringify(record));
    } catch {
      // Storage quotas and file-origin restrictions do not affect the current visit.
    }
    positionDirty = false;
  }
  clock.addEventListener?.("pagehide", savePosition);
  function show(frame) {
    current.setAttribute("display", "none");
    frame.removeAttribute("display");
    current = frame;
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
    // ToySprite3D::PutToyInHand holds the Rattle by ball 0, which each frame places (VA 0x67c125).
    if (turning) return frame.getAttribute("data-hold").split(",").map(Number);
    // AlpoSprite's default GetHoldMagic is (128,90); Intercom overrides it with (300,300), and so does Sprite_Drum
    // (VA 0x598b90).
    return toySprite && !drum ? [128, 90] : [300, 300];
  }
  function carry([x, y]) {
    const [holdX, holdY] = holdPoint(current);
    return [x - holdX, y - holdY];
  }
  function place([x, y]) {
    toy.setAttribute("transform", `translate(${x} ${y})`);
    if (pointer === null) {
      lastFreePosition = [x, y];
      positionDirty = true;
    }
  }
  function startToyMotion(origin, dx, dy) {
    if (!horizons?.length || !(cell > 0)) return;
    function horizon(x, {left, right}) {
      const column = value => Math.max(0, Math.min(horizons.length - 1, Math.floor(value / cell)));
      const floor = Math.max(...horizons.slice(column(x + left), column(x + right) + 1));
      return Math.min(height - 4, floor + floorOffset);
    }
    let [x, y] = origin;
    const scale = Math.min(1, 200 / Math.hypot(dx, dy));
    let vx = dx * scale;
    let vy = dy * scale;
    function startRoll(immediate) {
      let remainderX = 0, remainderY = 0;
      function roll() {
        const drag = ((100 - friction) | 0) / 100;
        const rect = frameBounds(current);
        const {left, top, right, bottom} = rect;
        if (lastFreePosition) [x, y] = lastFreePosition;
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
        x = Math.max(-left, Math.min(width - right, nextX));
        y = Math.max(-top, Math.min(height - bottom, nextY));
        place([x, y]);
        if (Math.hypot(vx, vy) < 1) {
          savePosition();
          return;
        }
        vx *= drag;
        vy *= drag;
        speed = Math.hypot(vx, vy);
        nextTick("motion", roll);
      }
      if (immediate) roll();
      else nextTick("motion", roll);
    }
    let screenX = x, screenY = y, depth = 0, depthStep = 1;
    const initialRect = frameBounds(current);
    const {bottom} = initialRect;
    const roomCenterX = Math.trunc(width / 2);
    const initialFloor = horizon(x, initialRect);
    if (y + bottom >= initialFloor) {
      if (!materials) return;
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
      const ratio = depth * 2.7 / 450;
      const frameCenterX = Math.trunc((initialRect.left + initialRect.right) / 2);
      x = Math.trunc((x + frameCenterX + roomCenterX * ratio) / (1 + ratio)) - frameCenterX;
      y -= Math.trunc(depth * 2.7);
    }
    let contactSound = false;
    function screenCenter(x, y, rect) {
      return [Math.trunc(x + (rect.left + rect.right) / 2), Math.trunc(y + (rect.top + rect.bottom) / 2)];
    }
    const history = Array(5).fill(screenCenter(screenX, screenY, initialRect));
    function playContact() {
      toy.dispatchEvent(new Event("babyz-" + kind + "-contact", {bubbles: true}));
    }
    function step() {
      if (contactSound) playContact();
      const rect = frameBounds(current);
      const {left, top, right, bottom} = rect;
      // A filmstrip change can clip the displayed rectangle between physics ticks.
      if (lastFreePosition) [screenX, screenY] = lastFreePosition;
      const frameCenterX = Math.trunc((left + right) / 2);
      const floor = horizon(screenX, rect);
      depth += depthStep;
      if (depth < 0) {
        depth = 0;
        depthStep = 1;
      }
      contactSound = materials && y + bottom >= floor && vy >= 0;
      // AlpoSprite::DoDefaultPhysics marks a toy that bounces, and nothing clears the mark (VA 0x647140, 0x647bf8).
      // The page marks it when the toy meets the floor.
      if (contactSound) bounced = true;
      if (contactSound && vy < 15) {
        x = screenX;
        y = screenY;
        const [cx, cy] = screenCenter(x, y, rect);
        [vx, vy] = landingRollVelocity(cx, cy, history, Math.hypot(vx, vy));
        playContact();
        startRoll(true);
        return;
      }
      if (contactSound) {
        const [cx, cy] = screenCenter(screenX, screenY, rect);
        const row = materials[Math.min(materials.length - 1, Math.max(0, Math.floor(cy / cell)))];
        const material = row[Math.min(row.length - 1, Math.max(0, Math.floor(cx / cell)))];
        const surfaceFactor = ["1", "2", "5"].includes(material) ? 0.5 : 1;
        vy = (-vy * 0.97 + gravity) * rebound * surfaceFactor;
      } else {
        vy = vy * 0.97 + gravity;
      }
      if ((x + right > width + 100 && vx > 0) || (x + left < -100 && vx < 0)) vx = -vx;
      speed = Math.hypot(vx, vy);
      const nextX = x + Math.trunc(vx), nextY = y + Math.trunc(vy);
      x = nextX;
      y = nextY + bottom >= floor ? floor + 1 - bottom : nextY;
      const shiftX = Math.trunc(depth * (x + frameCenterX - roomCenterX) / 450);
      const projectedX = x + Math.trunc(shiftX * 2.7), projectedY = y + Math.trunc(depth * 2.7);
      screenX = Math.max(-left, Math.min(width - right, projectedX));
      screenY = Math.max(-top, Math.min(height - bottom, projectedY));
      place([screenX, screenY]);
      if (contactSound) {
        history.pop();
        history.unshift(screenCenter(screenX, screenY, rect));
      }
      // ClipToPlaypen confines the drawn rectangle without cancelling the airborne update.
      if (materials || nextY + bottom < floor) {
        nextTick("motion", step);
      } else {
        savePosition();
        if (contactSound) nextTick("motion", playContact);
      }
    }
    nextTick("motion", step);
  }
  function sampleHand(event, at) {
    // PrepareDrawFrame shifts the room's cursor history before polling its next position.
    // Keep the last event before this tick, including movement before a mouse grab.
    const tick = Math.floor(event.timeStamp / 30);
    if (handId !== event.pointerId) previousHand = at;
    else if (tick !== handTick) previousHand = hand;
    handId = event.pointerId;
    handTick = tick;
    hand = at;
    return previousHand;
  }
  toy.ownerDocument.addEventListener("pointermove", event => {
    if (pointer !== null || !event.isPrimary || event.pointerType !== "mouse") return;
    const at = handPoint(event);
    if (at) sampleHand(event, at);
  }, {capture: true, passive: true});
  function move(event) {
    if (event.pointerId === keysPointer) keysAt = handPoint(event) ?? keysAt;
    if (event.pointerId !== pointer) return;
    const at = handPoint(event);
    if (at) {
      sampleHand(event, at);
      heldAt = at;
      place(carry(at));
    }
  }
  function turnTo(next) {
    shownRoll = next;
    const frame = byRoll.get(((next + 128) & 255) - 128);
    if (frame === current) return;
    const before = frameBounds(current);
    show(frame);
    if (pointer !== null) {
      place(carry(heldAt));
      return;
    }
    // ScriptSprite::PopScriptOnHoldPoint keeps the midpoint of the drawn rectangle when the frame changes
    // (VA 0x4d5ed1). The page keeps the bottom of a toy at rest instead, so that it stays on what it lay on
    // (babyz/toys.md#the-rattle).
    const {left, top, right, bottom} = frameBounds(frame);
    let [x, y] = lastFreePosition ?? translation();
    if (!pending.has("motion")) y += before.bottom - bottom;
    place([Math.max(-left, Math.min(width - right, x)), Math.max(-top, Math.min(height - bottom, y))]);
  }
  function restTurn() {
    // ToySprite3D::Rest sets friction 40 and aims the roll at the Rattle's GetRestingZ, -8 to 8 (VA 0x67d3bf,
    // Rattle RVA 0x1630).
    friction = 40;
    aimRoll(fudger, draw(17) - 8);
  }
  function tossTurn() {
    // ToySprite3D::Toss sets friction 3 and spins the roll by 16 to 31 units each update, either way (VA 0x67d344).
    friction = 3;
    const way = draw(2) ? 1 : -1;
    driftRoll(fudger, (16 + draw(16)) * way);
  }
  function letGo(throwSpeed) {
    // ToySprite3D::RunClicksDropped rests the Rattle when it leaves the hand at 30 or slower and tosses it otherwise
    // (VA 0x67b00a-0x67b02c).
    speed = throwSpeed;
    if (throwSpeed <= 30) restTurn();
    else tossTurn();
  }
  function turnTick() {
    turnTimer = null;
    // While the hand holds it, the Rattle swings toward upright under the hand's moves (Rattle RVA 0x1350-0x13d8).
    if (pointer !== null) swingRoll(fudger, heldAt[0]);
    else {
      // Sprite_Rattle::RunUpdate aims the roll at the resting roll while the speed is below 20 (VA 0x6a81db), then
      // ToySprite3D::RunUpdate rests a tossed toy that slowed to 30 or tosses a faster one that has bounced
      // (VA 0x67ac1e-0x67ac8c).
      // A toy that no motion moves is still.
      const pace = pending.has("motion") ? speed : 0;
      if (pace < 20) aimRoll(fudger, restRoll);
      if (pace <= 30) {
        if (friction === 3) restTurn();
      } else if (bounced) tossTurn();
    }
    turnTo(updateRoll(fudger, shownRoll));
    // The Rattle shakes when its draw point moved more than 25 pixels since the last update (VA 0x6a82e6-0x6a843f).
    const [x, y] = translation();
    if (roundAway(Math.hypot(x - drawn[0], y - drawn[1])) > 25) {
      toy.dispatchEvent(new Event("babyz-" + kind + "-shake", {bubbles: true}));
    }
    drawn = [x, y];
    const still = fudger.mode === "aim" && fudger.velocity === 0 && shownRoll === fudger.target;
    if (pointer !== null || pending.has("motion") || !still) turnTimer = clock.setTimeout(turnTick, 30);
    else savePosition();
  }
  function lift(index) {
    // ToySprite::RunClicksGrabbed pushes the grabbed group, which shows its frames once, one in each update, and keeps
    // the last (VA 0x679cce, Filmstrip::Update VA 0x4ab497).
    liftTimer = null;
    show(grabbed[index]);
    if (index + 1 < grabbed.length) liftTimer = clock.setTimeout(() => lift(index + 1), 30);
  }
  const within = ([x, y], [left, top, right, bottom]) => x >= left && x < right && y >= top && y < bottom;
  function drawRect() {
    const [x, y] = translation(), {left, top, right, bottom} = frameBounds(current);
    return [x + left, y + top, x + right, y + bottom];
  }
  function keyUnder(at) {
    const [left, top] = drawRect();
    return 1 + PIANO_KEYS.findIndex(([from, to]) => within(at, [left + from, top, left + to, top + PIANO_KEY_HEIGHT]));
  }
  function cutFilmstrip() {
    // Filmstrip::JumpCut drops the frames still to come (VA 0x4ab45a).
    const filmstrip = pending.get("filmstrip");
    if (!filmstrip) return;
    clock.clearTimeout(filmstrip.id);
    pending.delete("filmstrip");
    if (!pending.has("motion")) savePosition();
  }
  function playKey(key) {
    // play_key plays the key's recording and shows its frame, and stop_playing_keys shows the resting frame again
    // (Floor Piano RVA 0x1840-0x1afe, 0x17d0-0x183d). A piano in the hand keeps its grabbed frames.
    playedKey = key;
    toy.dispatchEvent(new Event("babyz-" + kind + "-key" + key, {bubbles: true}));
    if (pointer !== null) return;
    cutFilmstrip();
    show(keyFrames[key - 1]);
  }
  function stopKeys() {
    playedKey = 0;
    cutFilmstrip();
    show(rest);
  }
  function keysTick() {
    // While a key plays and the press lasts, each update plays the key the hand has moved to and stops the keys once
    // the hand has left the piano (Floor Piano RVA 0x15af-0x16ba).
    keysTimer = null;
    if (!within(keysAt, drawRect())) {
      stopKeys();
      return;
    }
    const key = keyUnder(keysAt);
    if (key && key !== playedKey) playKey(key);
    keysTimer = clock.setTimeout(keysTick, 30);
  }
  function pressKeys(id, at) {
    keysPointer = id;
    keysAt = at;
    toy.setPointerCapture(id);
    if (playedKey) keysTimer = clock.setTimeout(keysTick, 30);
  }
  function releaseKeys(id) {
    if (id !== keysPointer) return;
    keysPointer = null;
    if (keysTimer !== null) clock.clearTimeout(keysTimer);
    keysTimer = null;
    // The update that finds the button up after a press stops a key that plays (Floor Piano RVA 0x16c8-0x16ea).
    if (playedKey) stopKeys();
  }
  function beat() {
    // A beat plays the Drum's recording, cuts to its Beats group and shows each of its frames once, one in each update,
    // keeping the last (Drum RVA 0x151a-0x1573). A drum in the hand keeps its grabbed frames.
    toy.dispatchEvent(new Event("babyz-" + kind + "-beat", {bubbles: true}));
    if (pointer !== null) return;
    cutFilmstrip();
    function next(index) {
      show(beats[index]);
      if (index + 1 < beats.length) nextTick("filmstrip", () => next(index + 1));
    }
    next(0);
  }
  function pick(id) {
    if (pointer !== null || scene.dataset.heldToy || scene.querySelector('[data-held="true"]')) return false;
    for (const {id} of pending.values()) clock.clearTimeout(id);
    previousFrame = current;
    previous = toy.getAttribute("transform");
    controls = Array.from(scene.querySelectorAll("#spin-mobile:enabled, button[data-picture-frame]:enabled, #choose-picture:enabled, input[data-nursery-window]:enabled"));
    for (const control of controls) control.disabled = true;
    pointer = id;
    scene.dataset.heldToy = toy.id;
    toy.setAttribute("aria-pressed", "true");
    if (turning) {
      // The grab keeps the Rattle's roll (ToySprite3D::RunClicksGrabbed, VA 0x67ae31). A pointer moves its ball 0 to
      // the hand. The keyboard holds it where ball 0 is.
      beforeGrab = {shownRoll, friction, speed, drawn, fudger: {...fudger}};
      const [x, y] = translation(), [holdX, holdY] = holdPoint(current);
      heldAt = [x + holdX, y + holdY];
      speed = 0;
      if (turnTimer === null) turnTimer = clock.setTimeout(turnTick, 30);
    } else lift(0);
    toy.dispatchEvent(new Event("babyz-" + kind + "-pickup", {bubbles: true}));
    return true;
  }
  function release(id, cancel, slow = false) {
    if (pointer !== id) return;
    if (liftTimer !== null) clock.clearTimeout(liftTimer);
    liftTimer = null;
    pointer = null;
    heldAt = null;
    delete scene.dataset.heldToy;
    for (const control of controls) control.disabled = false;
    controls = [];
    toy.setAttribute("aria-pressed", "false");
    if (cancel) {
      toy.setAttribute("transform", previous);
      show(previousFrame);
      if (turning) {
        ({shownRoll, friction, speed, drawn} = beforeGrab);
        Object.assign(fudger, beforeGrab.fudger);
      }
      for (const [kind, {callback}] of pending) nextTick(kind, callback);
      return;
    }
    pending.clear();
    if (slow) toy.dispatchEvent(new Event("babyz-" + kind + "-drop", {bubbles: true}));
    function advance(index) {
      // The Rattle has no dropped frames: it keeps the roll the hand left it at and turns from there.
      show(dropped[index] ?? (turning ? current : rest));
      if (lastFreePosition) {
        const [x, y] = lastFreePosition;
        const {left, top, right, bottom} = frameBounds(current);
        const clippedX = Math.max(-left, Math.min(width - right, x));
        const clippedY = Math.max(-top, Math.min(height - bottom, y));
        if (x !== clippedX || y !== clippedY) place([clippedX, clippedY]);
      }
      if (index < dropped.length) nextTick("filmstrip", () => advance(index + 1));
      else if (!pending.has("motion")) savePosition();
    }
    advance(0);
  }
  toy.addEventListener("pointerdown", event => {
    if (!event.isPrimary || event.button !== 0) return;
    let key = 0, beating = false;
    if (piano) {
      // Sprite_Piano::RunClicks answers a new press while the hand holds nothing. With no key playing it plays the key
      // under the press. AlpoSprite::RunClicks then gives the piano to the hand when the press lies in its grab
      // rectangle, the top quarter of its draw rectangle (babyz/toys.md#the-floor-piano).
      const at = handPoint(event);
      if (!at || pointer !== null || keysPointer !== null || scene.dataset.heldToy ||
          scene.querySelector('[data-held="true"]')) return;
      key = playedKey ? 0 : keyUnder(at);
      const [left, top, right, bottom] = drawRect();
      if (!within(at, [left, top, right, top + Math.trunc((bottom - top) / 4)])) {
        if (key) playKey(key);
        pressKeys(event.pointerId, at);
        return;
      }
    }
    if (drum) {
      // Sprite_Drum::FixRects keeps the draw rectangle without its top third as the grab rectangle, and as the head the
      // part from the top to a third of the way down the grab rectangle. Sprite_Drum::RunClicks beats the drum at a new
      // press on the head while the hand holds nothing, and AlpoSprite::RunClicks then gives the drum to the hand when
      // the press lies in the grab rectangle (Drum RVA 0x1305-0x139c, 0x13e8-0x1514, babyz/toys.md#the-drum).
      const at = handPoint(event);
      if (!at || pointer !== null || scene.dataset.heldToy || scene.querySelector('[data-held="true"]')) return;
      const [left, top, right, bottom] = drawRect();
      const grabTop = top + Math.trunc((bottom - top) / 3);
      beating = within(at, [left, top, right, grabTop + Math.trunc((bottom - grabTop) / 3)]);
      if (!within(at, [left, grabTop, right, bottom])) {
        if (beating) beat();
        return;
      }
    }
    if (!pick(event.pointerId)) return;
    if (key) playKey(key);
    if (beating) beat();
    toy.setPointerCapture(event.pointerId);
    if (event.pointerType !== "mouse") handId = null;
    move(event);
  });
  toy.addEventListener("pointermove", move);
  toy.addEventListener("pointerup", event => {
    releaseKeys(event.pointerId);
    if (pointer !== event.pointerId) return;
    const at = handPoint(event);
    let placed;
    if (at) {
      const origin = carry(at);
      // Keep the resting toy reachable when the captured pointer leaves the page.
      const {width, height} = svg.viewBox.baseVal;
      const box = key => Number(rest.getAttribute(key));
      placed = [Math.max(-box("x"), Math.min(width - box("x") - box("width"), origin[0])),
                Math.max(-box("y"), Math.min(height - box("y") - box("height"), origin[1]))];
      place(placed);
      lastFreePosition = placed;
      positionDirty = true;
    }
    // RunClicks takes the displacement of the two hand samples before clipping the sprite.
    const prior = at && sampleHand(event, at);
    const [dx, dy] = prior ? [at[0] - prior[0], at[1] - prior[1]] : [0, 0];
    const slow = prior && Math.hypot(dx, dy) < 30;
    release(event.pointerId, false, slow);
    if (turning) letGo(Math.hypot(dx, dy));
    if (placed) savePosition();
    if (prior) startToyMotion(lastFreePosition, dx, dy);
  });
  for (const type of ["pointercancel", "lostpointercapture"]) {
    toy.addEventListener(type, event => {
      releaseKeys(event.pointerId);
      release(event.pointerId, true);
    });
  }
  if (piano) {
    // Sprite_Piano::RunClicks runs in every update wherever the hand is. A press away from the piano that leaves the
    // hand empty stops a key that still counts as playing in the next update, held or let go (Floor Piano RVA
    // 0x15af-0x16ea, babyz/bugs/original/a-floor-piano-lifted-by-a-key-ignores-the-next-press.md).
    scene.addEventListener("pointerdown", event => {
      if (!event.isPrimary || event.button !== 0 || !playedKey || pointer !== null || keysPointer !== null ||
          toy.contains(event.target)) return;
      clock.setTimeout(() => {
        if (playedKey && pointer === null && keysPointer === null && !scene.dataset.heldToy &&
            !scene.querySelector('[data-held="true"]')) stopKeys();
      }, 30);
    });
  }
  toy.addEventListener("keydown", event => {
    if (event.repeat || (event.key !== "Enter" && event.key !== " ")) return;
    event.preventDefault();
    if (pointer === "keyboard") {
      if (toy.transform?.baseVal?.numberOfItems) {
        const {e, f} = toy.transform.baseVal.getItem(0).matrix;
        lastFreePosition = [e, f];
      }
      release("keyboard", false, true);
      if (turning) letGo(0);
      if (lastFreePosition) startToyMotion(lastFreePosition, 0, 0);
    } else pick("keyboard");
  });
  toy.addEventListener("blur", () => release("keyboard", true));
  // A baby that fumbles the toy attaches it and lets it go again with DetachSprites(-1, 666), which leaves it where the
  // hand held it with no speed, and the hand is empty. The toy then falls or rests by its own physics
  // (babyz/toys.md#reaching-for-the-toy). The Rattle's roll keeps the swing it had until its own update aims it.
  toy.ownerDocument.addEventListener("babyz-toy-fumble", event => {
    if (event.detail?.toy !== toy.id || pointer === null) return;
    lastFreePosition = translation();
    positionDirty = true;
    release(pointer, false);
    startToyMotion(lastFreePosition, 0, 0);
  });
}

export function bindMovableToys(doc, clock = globalThis) {
  // The house page holds this module once in each room that has movable toys, so each copy binds only the toys no
  // copy has bound yet.
  for (const toy of doc.querySelectorAll(".movable-toy [role=button]:not([data-bound])")) {
    toy.dataset.bound = "";
    bindNurseryToy(toy, clock);
  }
}

if (typeof document !== "undefined") bindMovableToys(document);
