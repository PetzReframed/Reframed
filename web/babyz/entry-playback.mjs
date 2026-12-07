export function sampleEntryPoint(firstX, floors, rand15) {
  // Babyz rand2 shifts the CRT result before taking the inclusive range modulus.
  const column = (rand15() >> 2) % floors.length;
  const verticalOffset = 40 + ((rand15() >> 2) % 41);
  return [firstX + column, floors[column] + verticalOffset];
}

export function rand2(low, high, rand15) {
  // rand2 gives low when high is not above it, and otherwise low plus (rand() >> 2) modulo the inclusive range
  // (Babyz.exe VA 0x4f9165-0x4f9193).
  return high - low < 1 ? low : low + ((rand15() >> 2) % (high - low + 1));
}

export function arrivalUpdates(rand15) {
  // A baby that arrives with the player from another room is not drawn for rand2(3, 6) updates
  // (BabySprite::SwitchToNewEnvironment and BabySprite::Draw, VA 0x58e925-0x58e939, 0x5887a0).
  return rand2(3, 6, rand15);
}

export function arrivalPlacement([left, top, , bottom], floor, [shellLeft, shellTop, , shellBottom], backYard, rand15) {
  // For the one adopted baby, BabyPlanEnterPlayscene::Execute puts the baby's draw point at x -1000 and at a height
  // drawn from 50 below the horizon ten pixels inside the room's left edge, 150 more in the Back Yard, to 100 above the
  // room's bottom, or to 50 below the first when that is lower (VA 0x56c216-0x56c32a). SetDrawPoint halves the
  // rectangle's sums toward zero, and ClipToPlaypen then holds the rectangle inside the room's world boundary, 200 left
  // of the room and below it and 300 above it, 1300 in the Back Yard (AlpoSprite::SetDrawPoint and ClipToPlaypen at
  // VA 0x641f9e and 0x64268f, Area::GetWorldBoundary at VA 0x68722e, Area_BackYard::GetWorldBoundary at Back Yard
  // module RVA 0x1d20). The baby then crawls in until its rectangle's left edge lies more than rand2(20, 50) inside the
  // room (VA 0x56c3fe-0x56c40f, 0x56c4d1-0x56c4fb). The rectangle is the frame's, relative to its translation.
  const low = floor + 50 + (backYard ? 150 : 0);
  let y = rand2(low, Math.max(shellBottom - 100, low + 50), rand15) - Math.trunc((top + bottom) / 2);
  y = Math.max(shellTop - (backYard ? 1300 : 300) - top, Math.min(shellBottom + 200 - bottom, y));
  const inset = rand2(20, 50, rand15);
  return {start: [shellLeft - 200 - left, y], end: [shellLeft + inset + 1 - left, y]};
}

export function hitBabyBall(balls, x, y) {
  // XBallz::HitTest checks strict rectangular extents from the front of the draw order.
  for (let i = balls.length - 1; i >= 0; i--) {
    const [id, cx, cy, radius] = balls[i];
    if (x > cx - radius && x < cx + radius && y > cy - radius && y < cy + radius) return id;
  }
  return -1;
}

export function highDropPosition(x, y, frameHeight, floor, ballX, ballY) {
  // DoWeNeedToAutoDrop takes this branch before testing ordinary obstacle rectangles.
  if (floor - y <= Math.trunc(frameHeight / 2)) return null;
  return [x - ballX, floor + 25 - ballY];
}

export function* descentPositions(start, target, updates) {
  let fraction = 0;
  for (let tick = 1; tick <= updates; tick++) {
    const angle = Math.trunc(128 * tick / updates);
    const sine = Math.round(256 * Math.sin(angle * Math.PI / 128));
    fraction = Math.min(1, fraction + (sine / 256) / (2 * Math.PI) / (updates / 10));
    yield start.map((value, axis) => value + Math.trunc((target[axis] - value) * fraction));
  }
}

// The groups an elevated release plays the rest of before the fall: the pickups, the held loops, the lifts out of the
// high chair and the crib, the shaken baby's action and the loops and transitions of a baby held asleep
// (babyz/sleep.md).
const HELD_GROUP = /^((?:held-(?:reference|repickup|still|moving|shaken|asleep-(?:still|moving|rise)|6-62|62-6)|chair-lift|crib-lift-(?:back|tummy|sit))-)(\d+)$/;

export function dropFrameIds(currentId, exists, {loop: name = "held-still-", lead = []} = {}) {
  // An awake auto drop appends action 19 to the script queue (Babyz.exe 0x53bf44-0x53bf8a,
  // PushScript writes at the queue end at 0x4d9e77), so the rest of the held action plays
  // first. Each time the queue empties during the descent, 0x53caf3-0x53cb2d pushes 19 again.
  // A baby held asleep falls with action 638 instead, `name`, behind the frames `lead` of the transition from state 6.
  const rest = [];
  const held = HELD_GROUP.exec(currentId);
  if (held) for (let i = Number(held[2]) + 1; exists(held[1] + i); i++) rest.push(held[1] + i);
  rest.push(...lead);
  const loop = [];
  for (let i = 0; exists(name + i); i++) loop.push(name + i);
  return tick => tick < rest.length ? rest[tick] : loop.length ? loop[(tick - rest.length) % loop.length] : null;
}

export function transitionPath(steps, from, to) {
  // BuildTransition takes one table entry, or two, three or four with the states between them in ascending order, the
  // first that fits (Babyz.exe 0x4d6a86, babyz/autonomous-play.md#the-script-queue). Each step is [name, from, to].
  const sorted = [...steps].sort((a, b) => a[2] - b[2]);
  let paths = [[from, []]];
  for (let length = 0; length < 4; length++) {
    const next = [];
    for (const [state, path] of paths) {
      for (const [name, start, end] of sorted) {
        if (start !== state) continue;
        if (end === to) return [...path, name];
        next.push([end, [...path, name]]);
      }
    }
    paths = next;
  }
  return [];
}

export function sleepyAt(energy, rand15) {
  // At a completed action in its crib a baby is sleepy below energy 25, or below 50 at a chance of (100 - energy) / 4
  // percent (BabyStateInCrib::Execute, VA 0x5c8820-0x5c886a).
  return energy < 25 || (energy < 50 && (rand15() >> 2) % 100 < Math.trunc((100 - energy) / 4));
}

export function ageCribList(list, ticks, now, rand15) {
  // While the player is in another room, the cursor looks at the crib list each update (CursorSprite::RunUpdate,
  // VA 0x5dcd0a-0x5dd367): more than 20 updates after its last look, at a 5 percent chance. Asleep, status 1, a baby
  // changes at a second 5 percent chance once more than rand2(10, 20) minutes have passed since its state last set the
  // status, to crying, 3, at a 75 percent chance and otherwise to awake, 2. Awake, after more than rand2(5, 10)
  // minutes, it changes in the same way to crying at a 50 percent chance and otherwise to asleep, and crying it falls
  // asleep at a 1 percent chance. A change puts the next look 50 updates later. `ticks` counts the updates, `now` is
  // time() in seconds.
  if (list.next + 20 >= ticks || (rand15() >> 2) % 100 >= 5) return;
  list.next = ticks;
  const chance = percent => (rand15() >> 2) % 100 < percent;
  if (list.status === 3) {
    if (chance(1)) Object.assign(list, {status: 1, next: ticks + 50});
    return;
  }
  if (!chance(5)) return;
  const minutes = Math.trunc((now - list.time) / 60);
  const [low, high, crying, other] = list.status === 1 ? [10, 20, 75, 2] : [5, 10, 50, 1];
  if (minutes > rand2(low, high, rand15)) Object.assign(list, {status: chance(crying) ? 3 : other, next: ticks + 50});
}

// The registered goals (RegisterDefaultGoals, Babyz.exe 0x5a516a) whose filters read only what the page
// has, in registry order: BabyGoalBabble (0), BabyGoalIdle (14) and BabyGoalLookAroundAtToys (17).
// The other filters are left out of the sum (babyz/autonomous-play.md).
const LANDING_GOALS = [["babble", 200, true], ["idle", 50, false], ["lookAroundAtToys", 200, true]];

export function searchGoals(rect, shell) {
  // The Babble and LookAroundAtToys filters need the draw rectangle at least 100 pixels inside the
  // shell's left, right and bottom edges (0x542db9-0x542e29, 0x54734b-0x5473b8).
  const inside = rect[0] >= shell[0] + 100 && rect[2] <= shell[2] - 100 && rect[3] <= shell[3] - 100;
  return LANDING_GOALS.filter(([, , inset]) => inside || !inset).map(([name, weight]) => ({name, weight}));
}

export function drawGoal(todo, rand15) {
  // NewAddGoalFromToDoList draws the inclusive rand2(0, total) and takes the first nonzero weight
  // that is at least what remains of the draw (0x5adb89-0x5adbfe, rand2 at 0x4f9165).
  const total = todo.reduce((sum, goal) => sum + goal.weight, 0);
  if (total < 1) return null;
  let draw = (rand15() >> 2) % (total + 1);
  for (const goal of todo) {
    if (goal.weight && draw <= goal.weight) return goal;
    draw -= goal.weight;
  }
}

export function drawPoint([left, top, right, bottom]) {
  // XSprite::GetDrawPoint halves the rectangle's sums toward zero (Babyz.exe 0x42c6f7-0x42c718).
  return [Math.trunc((left + right) / 2), Math.trunc((top + bottom) / 2)];
}

export function chairNearby([x, y], [seatX, seatY]) {
  // GetChairNearby takes a free high chair when the baby's draw point lies from 100 pixels left to 100 right of its
  // seat point and from 200 above to 10 below it (0x5d9a48-0x5d9ab9).
  return x >= seatX - 100 && x < seatX + 100 && y >= seatY - 200 && y < seatY + 10;
}

export function nextSuckleAction(current, rand15) {
  // After action 651 a 75 percent draw picks 62, after 62 a 95 percent draw keeps 62 (0x58b65a-0x58b6b0).
  return (rand15() >> 2) % 100 < (current === "suckle-b-" ? 75 : 95) ? "suckle-a-" : "suckle-b-";
}

export function fullChance(fullness, trait, rand15) {
  // Above fullness 95 the baby is full at a 20 percent chance when trait 0 is at least 30, or 5 percent
  // otherwise (0x58b535-0x58b560).
  return fullness > 95 && (rand15() >> 2) % 100 < (trait >= 30 ? 20 : 5);
}

export function handFedFullChance(fullness, trait, rand15) {
  // At a completed action of state 23 a baby above fullness 95 is full at a 25 percent chance when trait 0 is at least
  // 30, or 5 percent otherwise (0x59f216, 0x59f632-0x59f63c).
  return fullness > 95 && (rand15() >> 2) % 100 < (trait >= 30 ? 25 : 5);
}

export function offeredPoint(rect, point) {
  // HandleMiscEnvironment offers the held sprite to the baby while GetSpriteLocation1, the middle of its draw
  // rectangle, lies inside the baby's draw rectangle grown by 50 on each side (0x55656f-0x556642).
  const [left, top, right, bottom] = rect;
  const [x, y] = point;
  return x >= left - 50 && x < right + 50 && y >= top - 50 && y < bottom + 50;
}

export function pointAngle([x1, y1], [x2, y2]) {
  // AlpoSprite::PtToPtAngle (0x649222) turns atan2 of the first point less the second into 256ths of a turn, rounded
  // half away from zero, and adds 64, so that a second point straight below the first lies at 0. NormalizeAngleFunc
  // folds the sum into -128 to 128 (0x4f8c16). Two equal points give 0x7fff.
  if (x1 === x2 && y1 === y2) return 0x7fff;
  const turns = Math.atan2(y1 - y2, x1 - x2) * 256 / (2 * Math.PI);
  const angle = (turns < 0 ? -Math.round(-turns) : Math.round(turns)) + 64;
  return angle > 128 ? angle - 256 : angle;
}

export function inFrontOfFace(head, point) {
  // BabySprite::IsSpriteInFrontOfMyFace (0x58db95) needs the sprite's location at most 200 pixels, rounded, from ball
  // 63, the baby's facing within 100 units either way, and the angle from the ball to the location less than 40 units
  // from the facing, an angle of 0x7fff counting as 0. The page's baby is unturned and aims no fudger, so its facing
  // is 0 and the location must lie below the head.
  const angle = pointAngle(head, point);
  const near = Math.round(Math.hypot(point[0] - head[0], point[1] - head[1])) <= 200;
  return near && (angle === 0x7fff || Math.abs(angle) < 40);
}

// The page has no personality. GetTraitValue2 takes trait 0 from Personality::GetBehavioralAttitude, which gives
// 50 to a personality without goal attitudes (0x5b59e4-0x5b59eb), and the page uses that value.
const TRAIT_ZERO = 50;
// ClearFood gives the spoon flavor 13 (Sprite_Spoon::ClearFood, 0x63e1cc), and the bite reads the spoon's flavor
// after clearing it (0x5a0130, 0x5a02b7), so every spoonful's Food Blob has flavor 13.
const SPOONFUL_FLAVOR = 13;
// The transition groups the pose view may hold: the high chair's between states 42 and 16, those of the crib and of
// sleep (babyz/sleep.md) and those of the reach for an offered toy (babyz/toys.md), each named by the states it plays
// between.
const TRANSITIONS = ["suckle-start-", "suckle-end-", "crib-3-24-", "crib-24-3-", "crib-23-49-", "crib-49-23-",
                     "crib-27-50-", "crib-50-27-", "crib-4-3-", "reach-24-3-", "reach-3-30-", "reach-30-3-"];

export function bindBabyPicking(doc, roomPose, onHold, clock = globalThis, onCue, onScuffle, onResume, onFeeding) {
  const status = doc.getElementById("baby-touch");
  if (!status || !roomPose) return;
  const scene = roomPose.closest(".scene");
  const frameBalls = new Map();
  const floors = roomPose.dataset.roomFloors?.split(",").map(Number);
  let heldPointer = null;
  let lastPointer = null;
  let heldTimer = null;
  let heldControls = [];
  let descentTimer = null;
  // The Kitchen's high chair seat (Sprite_HighChair_X1::GetSitAlignPoint), and the baby's state while it sits there.
  // The Nursery's crib and sleep keep their state there too (babyz/sleep.md).
  const seatPoint = scene.dataset?.chairSit?.split(",").map(Number);
  let seat = null;
  // A held baby's sleep: its held sleep level, 100 while it sleeps in the hand, the shake count and the state its last
  // held action ended in (BabyStateHeld, VA 0x539c4c).
  let heldSleep = null;
  function stopDescent() {
    if (descentTimer !== null) clock.clearTimeout(descentTimer);
    descentTimer = null;
    if (seat?.state === "suckle") onFeeding?.("suckle-end");
    // Leaving state 23 restores the spoon (RestoreSpoon through slot +0x654 on exit, 0x59e5d3).
    if (seat?.state === "handfed") onFeeding?.("spoon-restore");
    seat = null;
    tieToCrib(false);
  }
  function floorAt(x) {
    const column = Math.floor(x / Number(roomPose.dataset.floorCell));
    return floors[Math.max(0, Math.min(floors.length - 1, column))];
  }
  function drawRect() {
    // The page's frame rectangle: the visible balls plus five pixels, as data-frame-height measures it.
    const id = roomPose.getAttribute("href").slice(1);
    if (!frameBalls.has(id)) frameBalls.set(id, JSON.parse(doc.getElementById(id).dataset.hitBalls));
    let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity];
    for (const [, bx, by, r] of frameBalls.get(id)) {
      [left, top] = [Math.min(left, bx - r), Math.min(top, by - r)];
      [right, bottom] = [Math.max(right, bx + r), Math.max(bottom, by + r)];
    }
    const [, x, y] = /^translate\((\S+) (\S+)\)$/.exec(roomPose.getAttribute("transform")).map(Number);
    return [x + left - 5, y + top - 5, x + right + 5, y + bottom + 5];
  }
  function playFrames(prefix, done) {
    const first = doc.getElementById(prefix + "0");
    if (!first) return;
    if (clock.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      let index = 0;
      while (doc.getElementById(prefix + (index + 1))) index++;
      roomPose.setAttribute("href", "#" + prefix + index);
      if (done) descentTimer = clock.setTimeout(done, 30);
      return;
    }
    function advance(index, frame) {
      descentTimer = null;
      roomPose.setAttribute("href", "#" + prefix + index);
      if (Number(frame.dataset.cueMask) & (1 << 24)) onCue?.();
      const next = doc.getElementById(prefix + (index + 1));
      if (next) descentTimer = clock.setTimeout(() => advance(index + 1, next), 30);
      else if (done) descentTimer = clock.setTimeout(done, 30);
    }
    advance(0, first);
  }
  function resumeAfterLanding() {
    // The update after the final landing frame finds the script queue empty (0x4e39b5-0x4e39ed):
    // BabyStateDropped enters BabyStateGimmeSpace (0x53cb6b), which resumes the planner in that
    // same update (0x53d198-0x53d1e5). Resuming deletes the finished goal and draws a new one at once.
    descentTimer = null;
    // The prepared room is the shell rectangle at g_ShlGlobals + 0x5c0.
    const box = roomPose.ownerSVGElement.viewBox.baseVal;
    const goal = drawGoal(searchGoals(drawRect(), [box.x, box.y, box.x + box.width, box.y + box.height]),
                          () => Math.floor(clock.Math.random() * 32768));
    onResume?.(goal.name);
    // Babble and LookAroundAtToys push action 2 behind its transition from state 3, and the state they
    // enter pops the first frame in this update (0x539883, 0x53d3bd). The idle goal's action 10 is a
    // metascript the page does not interpret, so the final landing pose stays. Where the pose view holds the reach,
    // the floor's updates play them and take an offered toy.
    if (doc.getElementById("reach-0")) {
      enterFloor(goal.name !== "idle" && "planner-");
      descentTimer = clock.setTimeout(seatUpdate, 30);
    } else if (goal.name !== "idle") playFrames("planner-");
  }
  function playLanding() {
    playFrames("landing-", resumeAfterLanding);
  }
  // The high chair and the Milk Bottle (babyz/feeding.md). The baby's script queue is seat.queue, one frame per update.
  const random = () => Math.floor(clock.Math.random() * 32768);
  const reduced = () => clock.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const shownId = () => roomPose.getAttribute("href").slice(1);
  const pairOf = (id, key) => doc.getElementById(id).dataset[key].split(",").map(Number);
  function translation() {
    return /^translate\((\S+) (\S+)\)$/.exec(roomPose.getAttribute("transform")).slice(1).map(Number);
  }
  function frameGroup(prefix) {
    const ids = [];
    while (doc.getElementById(prefix + ids.length)) ids.push(prefix + ids.length);
    return ids;
  }
  const groupStates = prefix => doc.getElementById(prefix + "0").dataset.states.split(",").map(Number);
  function push(prefix) {
    // PushScript appends the action behind the transition from the neutral state (babyz/autonomous-play.md). After an
    // action still queued, as the actions of a metascript follow one another, the page takes that action's end state,
    // and after a suppressed transition none.
    const start = groupStates(prefix)[0];
    const from = seat.queue.length ? seat.queue.at(-1).action.end : seat.neutral;
    const steps = TRANSITIONS.filter(name => doc.getElementById(name + "0")).map(name => [name, ...groupStates(name)]);
    const path = seat.suppress || from === null || from === start ? [] : transitionPath(steps, from, start);
    seat.suppress = false;
    for (const name of [...path, prefix]) {
      const ids = frameGroup(name);
      const [start, end] = groupStates(name);
      const action = {start, end, last: ids.at(-1)};
      for (const id of ids) seat.queue.push({id, action});
    }
  }
  function resetStack() {
    // ResetStack(0, 5) keeps the rest of the action on screen and drops the actions queued after it.
    seat.queue = seat.queue.filter(entry => entry.action === seat.shown?.action);
  }
  function pop() {
    // PopScript shows one frame per update. Finding the queue empty sets the neutral state to the end state of the
    // last action and lets the state push and pop again in the same update (babyz/autonomous-play.md).
    const entry = seat.queue.shift();
    if (!entry) {
      if (seat.shown) seat.neutral = seat.shown.action.end;
      return true;
    }
    seat.shown = entry;
    roomPose.setAttribute("href", "#" + (reduced() ? entry.action.last : entry.id));
    const data = doc.getElementById(entry.id).dataset;
    if (data.scuffle === "true") onScuffle?.((random() >> 2) % 100 < 50 ? "first" : "otherwise");
    if (Number(data.cueMask) & (1 << 24)) onCue?.();
    if (data.sound) onFeeding?.("script-sound", data.sound);
    return false;
  }
  function align() {
    // States 25 and 46 hold ball 70 on the seat after each pop (0x5c771a-0x5c77ef, 0x58b70a-0x58b7e0).
    const [bx, by] = pairOf(shownId(), "landingBall");
    roomPose.setAttribute("transform", `translate(${seatPoint[0] - bx} ${seatPoint[1] - by})`);
  }
  function heldBottle() {
    const toy = doc.getElementById(scene.dataset?.heldToy ?? "");
    return toy?.dataset.nippleBall && toy.dataset.hand ? toy : null;
  }
  function distances(toy) {
    // GetHandDistFromChrzMouth and GetToyDistFromChrzMouth measure from the hand and from the bottle's ball 3 to the
    // suckle ball and truncate the length (0x67c611, 0x67c53b).
    const [x, y] = translation();
    const [sx, sy] = pairOf(shownId(), "suckleBall");
    const hand = toy.dataset.hand.split(",").map(Number);
    const [nx, ny] = toy.dataset.nippleBall.split(",").map(Number);
    const [hx, hy] = toy.dataset.holdBall.split(",").map(Number);
    const length = ([ax, ay]) => Math.trunc(Math.hypot(ax - x - sx, ay - y - sy));
    return {hand: length(hand), toy: length([hand[0] + nx - hx, hand[1] + ny - hy])};
  }
  const fullness = () => Number(doc.getElementById("baby-care")?.dataset.fullness ?? 50);
  // The spoon (babyz/feeding.md#spoon-and-hand-feeding). Its element keeps its balls and draw rectangle relative to
  // its translation, and data-food while it carries a portion.
  const toyTranslation = toy => /^translate\((\S+) (\S+)\)$/.exec(toy.getAttribute("transform")).slice(1).map(Number);
  function spoonBall(spoon, key) {
    const [x, y] = toyTranslation(spoon);
    const [bx, by] = spoon.dataset[key].split(",").map(Number);
    return [x + bx, y + by];
  }
  function offer() {
    // Every 7th update (0x556516-0x55652c) the sprite the hand holds becomes the offered sprite, baby field 0x5430,
    // while it lies near the baby, and stops being it when it does not. An empty hand clears it (0x5570cc). The page
    // offers the spoon, and a movable toy to a baby on the floor, whose offer it tests from the 14th update after the
    // toy became the offered sprite (0x5566a1, babyz/toys.md#the-offer-test).
    const toy = doc.getElementById(scene.dataset?.heldToy ?? "");
    const movable = seat.state === "floor" && Boolean(toy?.dataset.toyKind);
    if (!toy?.dataset.mouthBall && !movable) {
      seat.offered = null;
      return;
    }
    if (seat.ticks % 7) return;
    if (!offeredPoint(drawRect(), drawPoint(heldRect(toy)))) seat.offered = null;
    else if (movable && seat.offered === toy && seat.ticks - seat.offeredAt > 13) testOffer(toy);
    else if (!seat.offered) Object.assign(seat, {offered: toy, offeredAt: seat.ticks});
  }
  function heldRect(toy) {
    // The draw rectangle of the held sprite: the spoon keeps its own relative to its translation, and a movable toy
    // has the rectangle of the frame it shows.
    const [x, y] = toyTranslation(toy);
    if (toy.dataset.drawRect) {
      const [left, top, right, bottom] = toy.dataset.drawRect.split(",").map(Number);
      return [x + left, y + top, x + right, y + bottom];
    }
    const frame = Array.from(toy.querySelectorAll("[data-toy-frame]"))
      .find(image => image.getAttribute("display") !== "none");
    const left = x + Number(frame.getAttribute("x")), top = y + Number(frame.getAttribute("y"));
    return [left, top, left + Number(frame.getAttribute("width")), top + Number(frame.getAttribute("height"))];
  }
  function spoonDistances(spoon) {
    // GetToyDistFromChrzMouth measures from the spoon's ball 4, which Sprite_Spoon::Sprite_Spoon stores at 0x4528
    // (0x63c5f8), and GetHandDistFromChrzMouth from the hand, each to the suckle ball (0x67c53b, 0x67c611).
    const [x, y] = translation();
    const [sx, sy] = pairOf(shownId(), "suckleBall");
    const length = ([ax, ay]) => Math.trunc(Math.hypot(ax - x - sx, ay - y - sy));
    const held = scene.dataset?.heldToy === spoon.id && Boolean(spoon.dataset.hand);
    return {toy: length(spoonBall(spoon, "mouthBall")),
            hand: held ? length(spoon.dataset.hand.split(",").map(Number)) : Infinity, held};
  }
  function startLayer(name) {
    // PushLayeredScript plays an action on the baby's layer. The page shows its first frame in the update that pushes
    // it, then one frame each update, and plays a soundPlay command's slots with the frame that follows it. It draws
    // none of the layer's frames.
    const node = doc.getElementById("layered-" + name);
    seat.layer = {frames: Number(node.dataset.frames), shown: 0,
                  sounds: Array.from(node.children, child => [Number(child.dataset.layerFrame), child.dataset.sound])};
    layerSounds();
  }
  function layerSounds() {
    for (const [at, slots] of seat.layer.sounds) if (at === seat.layer.shown) onFeeding?.("script-sound", slots);
  }
  function advanceLayer() {
    if (!seat.layer) return;
    if (++seat.layer.shown < seat.layer.frames) layerSounds();
    else seat.layer = null;
  }
  // ScriptSprite::GetLayeredFramesRemaining(0).
  const layerLeft = () => seat.layer ? seat.layer.frames - seat.layer.shown - 1 : 0;
  function chew() {
    // HandleVocalization (0x4340a4-0x43416f): while chews remain and no layered frame is left, a 90 percent draw
    // chews once, with action 341 while chews remain and action 342 at the last, which swallows the Food Blob as a
    // meal through BabyJustAteSomething.
    if (!(seat.chews > 0) || layerLeft() > 0 || (random() >> 2) % 100 >= 90) return;
    if (--seat.chews > 0) {
      startLayer("chew");
      return;
    }
    startLayer("swallow");
    onFeeding?.("meal", {flavor: SPOONFUL_FLAVOR});
  }
  function seatInChair(frameId) {
    // BabyStateHeld tests for a chair before the ordinary drop and enters state 12 (0x53a976-0x53aacf).
    if (!seatPoint || !doc.getElementById("chair-drop-0") || !chairNearby(drawPoint(drawRect()), seatPoint)) {
      return false;
    }
    // State 12 resets the queue without a transition and pushes action 435 (0x5c3d6a-0x5c3d84, 0x5c3f26-0x5c3f39),
    // then glides ball 70 from where it is to the seat in 18 updates (0x5c3f3f-0x5c3fd4), as HandleMiscEnvironment
    // moves a falling baby (0x557371-0x5575f5).
    const release = pairOf(frameId, "landingBall");
    seat = {state: "drop", queue: [], neutral: null, shown: null, release, ticks: 0, offered: null, chews: 0,
            layer: null, glide: descentPositions(translation(), [seatPoint[0] - release[0], seatPoint[1] - release[1]], 18)};
    push("chair-drop-");
    pop();
    descentTimer = clock.setTimeout(seatUpdate, 30);
    return true;
  }
  function glide(motion = seat) {
    // One step of HandleMiscEnvironment's glide of ball 70, the chair's, the crib's or a sleeping baby's back to its
    // place in the crib, which keeps its glide and the ball's place in the frame it started from.
    let step = motion.glide.next();
    if (step.done) return false;
    if (reduced()) for (let next = motion.glide.next(); !next.done; next = motion.glide.next()) step = next;
    const [bx, by] = pairOf(shownId(), "landingBall");
    const [x, y] = step.value;
    roomPose.setAttribute("transform", `translate(${x + motion.release[0] - bx} ${y + motion.release[1] - by})`);
    return true;
  }
  function enterSeated() {
    // Plan 15's first step calls Highchair1, which keeps the rest of the current action and enters state 25
    // (0x52c16f). Its entry pushes action 433 and draws rand2(30, 500) for a later test (0x5c556e-0x5c571f).
    resetStack();
    seat.state = "seated";
    seat.counter = 0;
    push("chair-sit-");
    random();
  }
  function seated() {
    // State 25 ends after its third update while the cursor holds a bottle whose ball 3 lies within 20 of the suckle
    // ball (0x5c578f-0x5c582a, 0x5c5a3d-0x5c5aa1). Plan 15 then starts state 46 for a bottle within 100 whose
    // medicine adjective is 0 or less (0x56d88f-0x56d955, 0x56db76-0x56db91).
    seat.counter++;
    const toy = heldBottle();
    if (toy && seat.counter > 3 && Number(toy.dataset.medicine) <= 0 && distances(toy).toy < 20) {
      // SuckleSprite1 keeps the rest of the current action (0x52d1c9). State 46 hides the bottle's ball 3 and
      // pushes action 62 (0x58adf2-0x58ae9f).
      resetStack();
      seat.state = "suckle";
      seat.count = 0;
      seat.action = "suckle-a-";
      seat.toy = toy;
      onFeeding?.("suckle-start");
      push("suckle-a-");
      suckle();
      return;
    }
    // A sprite offered at field 0x5430 with an edible adjective of at least 99, a spoon with food, ends state 25 in
    // the same way (0x5c591d-0x5c5942, 0x5c5a70-0x5c5aa1).
    if (seat.counter > 3 && seat.offered?.dataset.food && doc.getElementById("spoon-bite-0")) {
      enterHandFed();
      return;
    }
    pop();
    align();
  }
  function enterHandFed() {
    // Plan 15's step 2 takes the offered spoon (edible 99, 0x56d992-0x56d9ad) to step 4, which calls HandFed1 with it
    // (0x56da73-0x56da8e). HandFed1 keeps the rest of the current action and enters state 23 (0x52c093), whose entry
    // keeps the spoon and pushes action 433 in a chair (0x59e5d3).
    resetStack();
    seat.state = "handfed";
    seat.spoon = seat.offered;
    seat.mouthOpen = false;
    seat.inMouth = false;
    seat.waited = 0;
    push("chair-sit-");
    handFed();
  }
  function leaveHandFed() {
    // Plan 15 goes back to step 0 after state 23 whatever its status (0x56daa5, 0x56dac7, 0x56dae9), and leaving the
    // state restores the spoon.
    onFeeding?.("spoon-restore");
    enterSeated();
    seated();
  }
  function openMouth(food, near, full) {
    // PossiblyOpenMouthForFood (0x59f906) opens the mouth for a spoon with food closer than 100 while the baby does not
    // chew, a full baby only on every 14th update at a 10 percent chance. The page draws no face layer.
    if (!food || seat.chews > 0 || seat.mouthOpen || near > 99) return;
    if (full && (seat.ticks % 14 || (random() >> 2) % 100 >= 10)) return;
    seat.mouthOpen = true;
  }
  function chompDown(food, near) {
    // PossiblyChompDownOnFood (0x59ff67) bites a spoon with food closer than 10 to the open mouth (0x5a001a). It
    // clears the queue with ResetStack(2, 5), pushes action 443 and then 464, whose first variant plays action 433
    // rand2(1, 3) times (0x5a003d-0x5a0062). The spoon loses its food and hides balls 5 to 18 in the mouth
    // (0x5a0130), the baby chews rand2(3, 7) + 1 times (0x5a017f-0x5a0191), plays layered action 343 (0x5a01e2) and
    // closes its eyes at an 80 percent chance (0x5a0adf), and the spoon returns after 15 updates (0x5a0b3f).
    if (!food || !seat.mouthOpen || near >= 10) return;
    seat.chews = 3 + (random() >> 2) % 5 + 1;
    random();
    onFeeding?.("spoon-bite");
    startLayer("bite");
    seat.queue = [];
    push("spoon-bite-");
    for (let repeat = 1 + (random() >> 2) % 3; repeat > 0; repeat--) push("chair-sit-");
    seat.mouthOpen = false;
    seat.inMouth = true;
    seat.waited = 0;
    seat.returnIn = 15;
  }
  function spoonInMouth(near, hand, held) {
    // DoSpoonFoodInMouth (0x5a0b59) restores the spoon when its 15 updates run out, or at once when the hand is more
    // than 200 from the mouth or lets the spoon go. The open mouth closes for a spoon 201 or more away.
    if (seat.inMouth && (--seat.returnIn < 1 || hand > 200 || !held)) {
      seat.inMouth = false;
      onFeeding?.("spoon-restore");
    }
    if (seat.mouthOpen && near >= 201) seat.mouthOpen = false;
  }
  function handFed() {
    // State 23's update (0x59e5d3): without chews left it counts its updates and ends with status 4 after more than 140
    // in a chair (0x59f223-0x59f24e). Otherwise the mouth, bite and spoon routines run before the pop. Talking and
    // PossiblyVomitOrThrowFood are not played.
    const spoon = seat.spoon;
    const {toy: near, hand, held} = spoonDistances(spoon);
    const food = Boolean(spoon.dataset.food);
    if (!(seat.chews > 0) && ++seat.waited > 140) {
      leaveHandFed();
      return;
    }
    openMouth(food, near, fullness() > 95);
    chompDown(food, near);
    spoonInMouth(near, hand, held);
    if (!pop()) {
      align();
      return;
    }
    // At a completed action: an open mouth with nothing offered ends the state with status 3, LookAtSprite1 draws its
    // 75 percent chance, and a full baby ends it by the full rule. The page pushes action 433 again: the choice of
    // action 463 for a full baby tests IsSpriteInFrontOfMyFace (0x58db95), which needs the baby's facing.
    if (seat.mouthOpen && !seat.offered) {
      leaveHandFed();
      return;
    }
    random();
    if (handFedFullChance(fullness(), TRAIT_ZERO, random)) {
      leaveHandFed();
      return;
    }
    push("chair-sit-");
    pop();
    align();
  }
  function leaveSuckle() {
    // Plan 15 goes back to its first step (0x56db9c). Leaving state 46, a baby below fullness 30 draws whether it
    // wants the bottle again, which the page does not act on, and the bottle plays foley 5 and shows ball 3
    // (0x58b0d6-0x58b0f9, 0x58b1c3-0x58b23c).
    const level = fullness();
    if (level >= 10 && level < 30) random();
    onFeeding?.("suckle-end");
    enterSeated();
    seated();
  }
  function suckle() {
    // State 46 ends with status 4 unless the cursor holds the bottle with the hand within 100 of the suckle ball
    // (0x58b2c1-0x58b33f).
    const toy = heldBottle();
    if (toy !== seat.toy || distances(toy).hand > 100) {
      leaveSuckle();
      return;
    }
    if (!pop()) {
      align();
      return;
    }
    if (Number(toy.dataset.medicine) <= 0) {
      // BabyJustAteSomething on the first, third and every other completed action (0x58b4f2-0x58b521).
      if (seat.count % 2 === 0) onFeeding?.("meal", {flavor: Number(toy.dataset.flavor)});
      const full = fullChance(fullness(), TRAIT_ZERO, random);
      seat.count++;
      if (full && seat.count > 10) {
        leaveSuckle();
        return;
      }
      // EyesClosed at 20 percent, otherwise EyesNormal (0x58b60c-0x58b651). The page draws no eyelids.
      random();
    }
    seat.action = nextSuckleAction(seat.action, random);
    push(seat.action);
    pop();
    align();
  }
  // The Nursery's crib and sleep (babyz/sleep.md). The crib's three places: the bounds that hold ball 70 when the hand
  // lets the baby go and the sit point it glides to (Area_Nursery::RealInitArea, Nursery module RVA 0x1a29-0x1c58).
  const cribLedges = (scene.dataset?.cribLedges ?? "").split(";").filter(Boolean).map(ledge => {
    const [left, top, right, bottom, x, y] = ledge.split(",").map(Number);
    return {rect: [left, top, right, bottom], point: [x, y]};
  });
  const now = () => Math.floor(clock.Date.now() / 1000);
  // The energy line below the room keeps brain value 0, the energy, and brain value 3 (babyz/feeding.md).
  const energyLine = () => doc.getElementById("baby-energy");
  const energy = () => Number(energyLine()?.dataset.energy ?? 50);
  const brain3 = () => Number(energyLine()?.dataset.brain3 ?? 50);
  function setEnergy(value) {
    // XBrain::SetVal through the energy line, and to the storage in a babyz-care-fields event.
    const line = energyLine();
    if (line) {
      line.dataset.energy = String(value);
      line.textContent = `Energy: ${value}`;
    }
    onFeeding?.("care-fields", {energy: value});
  }
  // While BabyStateDroppedOntoTableCouch and BabyStateInCrib tie the baby to the Nursery's crib, Host::FixZFixes draws
  // it just before the crib sprite, under the crib's front and every layer after it (VA 0x5c3656-0x5c372b,
  // 0x5c85b5-0x5c8770, 0x5e6f52). The page moves the baby's layer before the crib's front for that time.
  const overlay = roomPose.ownerSVGElement, cribFront = scene.querySelector?.("img[data-crib-front]");
  let untiedBefore;
  function tieToCrib(tied) {
    if (!cribFront || tied === (untiedBefore !== undefined)) return;
    if (tied) {
      untiedBefore = overlay.nextSibling;
      scene.insertBefore(overlay, cribFront);
      return;
    }
    if (untiedBefore?.parentNode === scene) scene.insertBefore(overlay, untiedBefore);
    else scene.append(overlay);
    untiedBefore = undefined;
  }
  function cribLedge(point) {
    // GetTableCouchNearby takes the first ledge of the table and couch list whose bounds hold ball 70, left and top
    // edges included, and lie inside the shell (VA 0x592abb-0x592c7c).
    const box = roomPose.ownerSVGElement.viewBox.baseVal;
    const [sl, st, sr, sb] = [box.x, box.y, box.x + box.width, box.y + box.height];
    return cribLedges.find(({rect: [left, top, right, bottom]}) => point[0] >= left && point[0] < right &&
      point[1] >= top && point[1] < bottom && [left, right].every(x => x >= sl && x <= sr) &&
      [top, bottom].every(y => y >= st && y <= sb));
  }
  function seatInCrib(frameId) {
    // BabyStateHeld tests the table and couch ledges after the chair and enters state 14 (VA 0x53aad9-0x53abab).
    if (!cribLedges.length || !doc.getElementById("crib-sit-0")) return false;
    const [bx, by] = pairOf(frameId, "landingBall");
    const [x, y] = translation();
    const ledge = cribLedge([x + bx, y + by]);
    if (!ledge) return false;
    // State 14 resets the queue without a transition, pushes the ledge's action 20 and glides ball 70 to the ledge's
    // sit point in 25 updates (BabyStateDroppedOntoTableCouch::Execute, VA 0x5c33c0-0x5c3557).
    seat = {state: "cribdrop", queue: [], neutral: null, shown: null, ticks: 0, offered: null, chews: 0, layer: null,
            ledge, release: [bx, by], glide: descentPositions([x, y], [ledge.point[0] - bx, ledge.point[1] - by], 25)};
    tieToCrib(true);
    push("landing-");
    pop();
    descentTimer = clock.setTimeout(seatUpdate, 30);
    return true;
  }
  function cribDrop() {
    // HandleMiscEnvironment takes the glide's step before the state runs (BabySprite::RunUpdate, VA 0x588098,
    // 0x5881df). When the glide's count reaches 20, five before its end, the state has the crib play slot rand() % 7
    // of its sound list before its pop (VA 0x5c372c-0x5c3778).
    if (seat.ticks === 20) onFeeding?.("crib-sound", random() % 7);
    if (pop()) {
      // The update that finds action 20 finished adds the ledge's goal 15, BabyGoalInCrib, at priority 100 and
      // resumes the planner, whose plan 17 enters state 26 (VA 0x5c39c2-0x5c3a1f, 0x5c3b01, 0x54706a, 0x56e62d).
      onResume?.("inCrib");
      enterCrib();
      inCrib();
      return;
    }
    // The page takes the step after the pop, as for the high chair, so that the shown frame's ball 70 is on the glide.
    glide();
  }
  function setStatus(status) {
    // SetBabyInCribList keeps the status, time() and a next look of 0 in the cursor's crib list (VA 0x5ddbbe).
    seat.status = status;
    seat.list = {status, time: now(), next: 0};
  }
  function enterCrib() {
    // InCrib0 keeps the rest of the current action (VA 0x52c24b). BabyStateInCrib's entry lets the baby stay behind
    // when the player leaves, gives it status 2, awake, pushes action 577 and then draws the rand2(60, 120) seconds it
    // waits before it wants out (VA 0x5c8056-0x5c8135).
    resetStack();
    setStatus(2);
    Object.assign(seat, {state: "crib", asleep: false, sleepy: false, wantsOut: false, count: 0, lastCry: 0,
                         drift: null, action: 577});
    pushAction(577);
    seat.wait = rand2(60, 120, random);
  }
  function pushAction(action) {
    // The actions of the crib and of sleep by the page's groups: an action with frames, or a metascript's first
    // script, whose rand2 counts and chances the page draws as it pushes them. 578 and 12 only look and turn, and 630
    // cries on the baby's layer, which the page does not draw.
    const repeat = (prefix, low, high) => { for (let n = rand2(low, high, random); n > 0; n--) push(prefix); };
    const chance = percent => (random() >> 2) % 100 < percent;
    if (action === 577) repeat("crib-sit-", 3, 8);
    else if (action === 628) repeat("crib-sit-", 2, 4);
    else if (action === 566) {
      repeat("crib-sit-", 2, 4);
      repeat("crib-sit-", 1, 2);
      if (chance(50)) {
        push("crib-yawn-");
        repeat("crib-sit-", 1, 2);
      }
    } else if (action === 572) {
      repeat("crib-sit-", 1, 2);
      push("crib-yawn-");
      repeat("crib-sit-", 1, 2);
      repeat("crib-sit-", 2, 4);
    } else if (action === 574 || action === 575) {
      const side = action === 574 ? "back" : "tummy";
      repeat(`crib-sleep-${side}-`, 2, 5);
      if (chance(20)) push(`crib-stir-${side}-`);
    } else if (action === 573) {
      repeat("crib-stretch-tummy-", 1, 2);
      push("crib-crawl-tummy-");
      repeat("crib-stretch-tummy-", 1, 2);
    } else push({568: "crib-lie-back-", 570: "crib-lie-tummy-", 569: "crib-wake-back-", 571: "crib-wake-tummy-"}[action]);
  }
  function sleepScripts(sleepy) {
    // HandleSleepScripts (VA 0x53e9c8) at a completed action: asleep, the baby gains two points of energy up to 100
    // (0x53ea16-0x53ea93).
    const before = energy();
    if (seat.asleep) setEnergy(Math.min(before + 2, 100));
    if (!seat.asleep) {
      // Awake, 566 goes on to lie on the back, 568, at a 66 percent chance, or on the tummy, 570. Either goes on asleep
      // to 574 or 575, a wake action, 569 or 571, to 572, and 572 ends. Another action becomes 566 for a sleepy baby
      // (0x53eaaa-0x53ebe6).
      const action = seat.action;
      if (action === 566) seat.action = (random() >> 2) % 100 < 66 ? 568 : 570;
      else if (action === 568 || action === 570) Object.assign(seat, {action: action === 568 ? 574 : 575, asleep: true});
      else if (action === 569 || action === 571) seat.action = 572;
      else if (action === 572) return false;
      else if (sleepy) seat.action = 566;
      return true;
    }
    // Asleep, it wakes above energy 95, or above 85 at a 10 percent chance, both counted before the gain: from the
    // tummy behind action 573 with 571, from the back with 569 (0x53ebe6-0x53ec53).
    if (before > 95 || (before > 85 && (random() >> 2) % 100 < 10)) {
      if (seat.action === 575) {
        pushAction(573);
        seat.action = 571;
      } else seat.action = 569;
      seat.asleep = false;
    }
    return true;
  }
  function completedInCrib() {
    // At a completed action (VA 0x5c87c5-0x5c8ab5) the sleepy test runs again while the baby is not sleepy or is
    // asleep. A sleepy or asleep baby has status 1 and its sleep actions, and returns to action 577 when they end. An
    // awake one has status 2 and action 577 until it wants out, after its wait or within 30 seconds of its last crying,
    // then status 3, starting to cry with action 628 at a 75 percent chance and stopping at a 20 percent chance.
    // GetSecondsSinceFrame counts 14 updates a second (VA 0x5d69f0).
    if (!seat.sleepy || seat.asleep) seat.sleepy = sleepyAt(energy(), random);
    if (seat.asleep || seat.sleepy) {
      // The sleep actions start the count of the wait again and end the wish to get out.
      setStatus(1);
      if (!sleepScripts(seat.sleepy)) seat.action = 577;
      Object.assign(seat, {count: 0, wantsOut: false});
      return;
    }
    if (!seat.wantsOut) {
      setStatus(2);
      seat.action = 577;
      if (seat.count > seat.wait * 14 || (seat.lastCry > 0 && Math.trunc((seat.ticks - seat.lastCry) / 14) < 30)) {
        seat.wantsOut = true;
      }
    }
    if (!seat.wantsOut) return;
    setStatus(3);
    if (seat.action !== 577 && seat.action !== 628) seat.action = 577;
    if (seat.action === 628) {
      if ((random() >> 2) % 100 < 20) seat.action = 577;
    } else if ((random() >> 2) % 100 < 75) {
      seat.action = 628;
      seat.lastCry = seat.ticks;
    }
  }
  function placeInCrib(changed) {
    // An awake baby, or one whose status just changed, has ball 70 on the ledge's sit point after each pop. An asleep
    // one glides back there in 25 updates when ball 70 lies more than 10 pixels away on an update the shell counts by
    // 14 (VA 0x5c8ddf-0x5c90e1).
    const [px, py] = seat.ledge.point;
    const [bx, by] = pairOf(shownId(), "landingBall");
    if (!seat.asleep || changed) {
      seat.drift = null;
      roomPose.setAttribute("transform", `translate(${px - bx} ${py - by})`);
      return;
    }
    if (seat.drift && !glide(seat.drift)) seat.drift = null;
    const [x, y] = translation();
    if (seat.ticks % 14 === 0 && Math.round(Math.hypot(x + bx - px, y + by - py)) > 10) {
      seat.drift = {release: [bx, by], glide: descentPositions([x, y], [px - bx, py - by], 25)};
    }
  }
  function inCrib() {
    // BabyStateInCrib's update (VA 0x5c81a8-0x5c90e1): it counts its updates and takes up a status the cursor changed
    // while the player was in another room (ageCribList), after ResetStack(2, 5) without a transition: asleep with
    // energy 20 and action 575 or 574 at a 50 percent chance, awake or crying with energy 75 and action 577 or 628
    // (0x5c81db-0x5c8469).
    seat.count++;
    const changed = seat.list.status !== seat.status;
    if (changed) {
      seat.status = seat.list.status;
      Object.assign(seat, {queue: [], suppress: true});
      if (seat.status === 1) {
        Object.assign(seat, {asleep: true, sleepy: false, action: (random() >> 2) % 100 < 50 ? 575 : 574});
        setEnergy(20);
      } else {
        Object.assign(seat, {asleep: false, wantsOut: seat.status === 3, action: seat.status === 3 ? 628 : 577});
        setEnergy(75);
      }
    }
    if (pop()) {
      completedInCrib();
      pushAction(seat.action);
      pop();
    }
    placeInCrib(changed);
  }
  function staysBehind() {
    // A baby in its crib stays behind when the player leaves (BabyStateInCrib, VA 0x5c8056). The Nursery stops running,
    // and the cursor looks at the crib list in the room the player goes to.
    if (seat?.state !== "crib") return false;
    if (descentTimer !== null) clock.clearTimeout(descentTimer);
    descentTimer = clock.setTimeout(away, 30);
    return true;
  }
  function away() {
    seat.ticks++;
    ageCribList(seat.list, seat.ticks, now(), random);
    descentTimer = clock.setTimeout(away, 30);
  }
  function resume() {
    // Back in the Nursery the baby goes on in its crib, and its next update takes up the crib list's status.
    if (seat?.state !== "crib") return;
    if (descentTimer !== null) clock.clearTimeout(descentTimer);
    descentTimer = clock.setTimeout(seatUpdate, 30);
  }
  function sleepOnFloor() {
    // A baby held asleep and put on the floor lands with action 641 and adds goal 32, BabyGoalSleep, at priority 99
    // with 1 as the token's sleepy value (BabyStateDropped::Execute, VA 0x53c256-0x53c2fc).
    seat = {state: "sleepdrop", queue: [], neutral: null, shown: null, ticks: 0, offered: null, chews: 0, layer: null};
    push("drop-asleep-");
    pop();
    descentTimer = clock.setTimeout(seatUpdate, 30);
  }
  function floorSleep() {
    // BabyStateSleep's update: at a completed action HandleSleepScripts(true) gives the next action, and its false,
    // after action 572, ends the plan step (VA 0x564d11-0x564da6). The planner then draws the next goal, and Babble and
    // LookAroundAtToys push action 2 from the state 24 that 572 ends in.
    if (!pop()) return;
    if (sleepScripts(true)) {
      pushAction(seat.action);
      pop();
      return;
    }
    seat = null;
    const box = roomPose.ownerSVGElement.viewBox.baseVal;
    const goal = drawGoal(searchGoals(drawRect(), [box.x, box.y, box.x + box.width, box.y + box.height]), random);
    onResume?.(goal.name);
    if (doc.getElementById("reach-0")) enterFloor(goal.name !== "idle" && "crib-sit-");
    else if (goal.name !== "idle") playFrames("crib-sit-");
  }
  // The floor (babyz/toys.md#the-offer-and-the-reach-on-the-pages). Where the pose view holds the reach, a baby on the
  // floor under the goal drawn after a landing or a floor sleep plays its frames from the queue, and each update tests
  // a movable toy the hand holds out to it and runs the reach that the offer starts.
  function enterFloor(prefix) {
    // The shown frame is the last of its action, whose end state the drawn goal's action starts from.
    const id = shownId();
    const [start, end] = groupStates(id.replace(/\d+$/, ""));
    seat = {state: "floor", queue: [], neutral: end, shown: {id, action: {start, end, last: id}}, script: end, ticks: 0,
            offered: null, chews: 0, layer: null, reach: null, popped: -1};
    if (prefix) {
      push(prefix);
      popFloor();
    }
  }
  function popFloor() {
    // BabySprite::PopScript pops once per update: after a pop that shows a frame it pops nothing more in that update
    // and answers true, which ends a state's update, and the page returns null (VA 0x588a4d-0x588a6d,
    // 0x588b17-0x588b2e). A pop that finds the queue empty leaves the next one free. PopScript keeps the script state
    // at 0x36c4: an action's start state while its frames show and its end state once the queue runs empty
    // (ScriptSprite::PopScript, VA 0x4dd9a8, 0x4ddc5f).
    if (seat.popped === seat.ticks) return null;
    const done = pop();
    if (!done) seat.popped = seat.ticks;
    seat.script = done ? seat.neutral : seat.shown.action.start;
    return done;
  }
  function keepRest() {
    // ResetStack(0, 5) keeps the rest of the shown action, whose end state the next pushed action starts from.
    resetStack();
    if (!seat.queue.length) seat.neutral = seat.shown.action.end;
  }
  function ballPoint(key) {
    const [x, y] = translation();
    const [bx, by] = pairOf(shownId(), key);
    return [x + bx, y + by];
  }
  function testOffer(toy) {
    // The test goes on for a toy in front of the baby's face while the active goal is not goal 26 (0x5566e3-0x556710).
    // The page's baby has no want, crying stage, eating goal or custom listening context, and its movable toys are
    // neither edible nor a spoon or a bottle, so of the tests that leave the offer as it is only percentChance(75)
    // remains (0x556a39). Otherwise the goals give way to goal 26 for the toy, or to goal 23 for a toy of size 100,
    // which the page does not play, and the offer is cleared (0x556b8d-0x556e6d).
    if (seat.reach || !inFrontOfFace(ballPoint("headBall"), drawPoint(heldRect(toy)))) return;
    if ((random() >> 2) % 100 < 75) return;
    seat.offered = null;
    if (Number(toy.dataset.toySize) !== 100) reachFor(toy);
  }
  function reachFor(toy) {
    // Goal 26 selects plan 29 in the same update, whose first step calls ReachOutForCursorHeldSprite1 (0x573529). The
    // toy becomes the interactor, ResetStack(0, 5) keeps the rest of the shown action and state 40 starts
    // (0x52cfa8-0x52d068). Its entry pushes action 372 for a baby sitting in state 3 or 24 (0x55de93-0x55df6e) and
    // pops as the state's updates do until the reach begins (0x55e1c5-0x55e2ad, 0x55edbd). UpdateState then runs the
    // state's first update, whose pop is refused in this update. The page always reaches with action 372: it leaves
    // out the 25 percent chance of action 1, whose reach 268 the pose view does not hold, and the vocalizations and the
    // head and torso aims with their draws.
    keepRest();
    seat.reach = {toy, start: seat.ticks, inReach: false, count: 0};
    push("reach-");
    reachPop(seat.reach);
  }
  function reachPop(reach) {
    // State 40 pops at 0x55edbd, and a refused pop ends its update (0x55edca). The reach begins once a pop leaves the
    // script state at 30 (0x55f00d-0x55f044), and at a completed action short of the grab's end state the state pushes
    // the reach again and pops in the same update (0x55f112, 0x55f14a, 0x55f18b).
    const done = popFloor();
    if (done === null) return;
    if (seat.script === 30) reach.inReach = true;
    if (done) {
      push("reach-");
      popFloor();
    }
  }
  function handInToy(toy) {
    // The point of universal ball 7, ball 91, in the toy's draw rectangle, left and top edges included
    // (0x55e7d6-0x55e869).
    const [x, y] = ballPoint("handBall");
    const [left, top, right, bottom] = heldRect(toy);
    return x >= left && x < right && y >= top && y < bottom;
  }
  function reachFails({toy, start}) {
    // Plan 29 fails after more than 10 seconds of 14 updates (0x573796), for a toy more than 400 pixels away from draw
    // point to draw point (GetDistanceToSprite1, 0x5737b7), and for one that neither the hand nor the baby holds
    // (0x573b4f-0x573bcb). Adjective 35 would exempt a toy from the last two, and every toy of the first fills has -1.
    if (scene.dataset?.heldToy !== toy.id || Math.trunc((seat.ticks - start) / 14) > 10) return true;
    const [bx, by] = drawPoint(drawRect());
    const [tx, ty] = drawPoint(heldRect(toy));
    return Math.round(Math.hypot(tx - bx, ty - by)) > 400;
  }
  function nextGoal() {
    // Goal 26 ends with its plan. Its failure status 4 becomes 5 (0x54c5d2), UpdateGoals deletes it, and with no goal
    // left MaybeAddPauseGoal adds none (0x555a3f-0x555a47) and the next goal is drawn at once (0x5ab540-0x5ab567,
    // 0x5ab230). The first action of that goal keeps the rest of the shown one: Babble and LookAroundAtToys push
    // action 2 behind the transitions from the reach state, through PlayScript3 or LookAroundAtToys1 (ResetStack(0, 5),
    // 0x52c45b). The idle goal's action 10 is a metascript the page does not play. Its variants go on to actions that
    // start in state 2, 4, 5 or 24, and the transitions BuildTransition chooses from the reach state 30 to each of
    // those begin with action 373 to state 3. The page plays that transition, and the baby sits on in state 3. The
    // state the goal enters pops in its entry.
    seat.reach = null;
    keepRest();
    const box = roomPose.ownerSVGElement.viewBox.baseVal;
    const goal = drawGoal(searchGoals(drawRect(), [box.x, box.y, box.x + box.width, box.y + box.height]), random);
    onResume?.(goal.name);
    if (goal.name !== "idle") push("planner-");
    else if (seat.shown.action.end === 30) push("reach-30-3-");
    popFloor();
  }
  function floor() {
    // seatUpdate ran HandleMiscEnvironment's offer. UpdateGoals then runs plan 29, and the state runs last
    // (BabySprite::RunUpdate, VA 0x588098, 0x5881df).
    const reach = seat.reach;
    if (!reach) {
      popFloor();
      return;
    }
    // Plan 29 checks from the update after the one it started in. Its PlanFailure (0x57380a) ends goal 26 inside
    // UpdateGoals, so the next goal's state starts and pops there, and UpdateState then runs that state's first update,
    // whose pop is refused when the first one showed a frame.
    if (reach.start !== seat.ticks && reachFails(reach)) {
      nextGoal();
      popFloor();
      return;
    }
    // State 40 counts the updates it starts in the reach state 30 once the reach has begun, and from the sixth tests
    // the hand (0x55e793-0x55e869). ShouldWeFumbleGrasp answers yes without a draw at development stage 0, which the
    // page's baby has (0x44a0c8). The baby attaches the toy at ball 119 and lets it go at once with
    // DetachSprites(-1, 666), the hand lets go of it, and the plan step's status 4, which SetPlanStepStatus hands to
    // UpdateGoals at once (0x5ac31f), fails plan 29 and goal 26. The next goal's state pops in its entry, and state 40
    // returns without a pop of its own (0x55e8a6-0x55edb0).
    if (reach.inReach && seat.script === 30 && ++reach.count >= 6 && handInToy(reach.toy)) {
      onFeeding?.("toy-fumble", {toy: reach.toy.id});
      nextGoal();
      return;
    }
    reachPop(reach);
  }
  function seatUpdate() {
    descentTimer = null;
    // The page runs the baby's layer, HandleMiscEnvironment's offer and the state before HandleVocalization's chew.
    seat.ticks++;
    advanceLayer();
    offer();
    if (seat.state === "drop") {
      if (pop()) {
        // The update that finds action 435 finished adds the high chair goal and resumes the planner
        // (0x5c4670-0x5c48e3). The page starts plan 15 in that update, as a landing's hand-off draws its goal.
        onResume?.("highchair");
        enterSeated();
        seated();
      } else glide();
    } else if (seat.state === "seated") seated();
    else if (seat.state === "handfed") handFed();
    else if (seat.state === "suckle") suckle();
    else if (seat.state === "cribdrop") cribDrop();
    else if (seat.state === "crib") inCrib();
    else if (seat.state === "sleepdrop") {
      if (pop()) {
        // The landing's end resumes the planner (VA 0x53cb4d-0x53cb75), whose plan 35 takes the sleepy value and
        // enters state 43 (VA 0x54d758, 0x575fe2, 0x52d0c6). Sleepy, BabyStateSleep is asleep at once, keeps action 575
        // and pushes 485 (VA 0x564a0f-0x564a4f, 0x564bd8-0x564c26).
        onResume?.("sleep");
        Object.assign(seat, {state: "sleep", asleep: true, sleepy: true, action: 575});
        push("crib-sleep-tummy-");
        pop();
      }
    } else if (seat.state === "floor") floor();
    else floorSleep();
    if (!seat) return;
    chew();
    descentTimer = clock.setTimeout(seatUpdate, 30);
  }
  function descend(start, target, updates, releaseBall, frameAt, asleep) {
    const positions = descentPositions(start, target, updates);
    function draw([x, y], tick) {
      const id = frameAt(tick);
      if (id) {
        roomPose.setAttribute("href", "#" + id);
        const [bx, by] = doc.getElementById(id).dataset.landingBall.split(",").map(Number);
        x += releaseBall[0] - bx;
        y += releaseBall[1] - by;
      }
      roomPose.setAttribute("transform", `translate(${x} ${y})`);
      return [x, y];
    }
    function recheck(origin) {
      descentTimer = null;
      // When the descent ends, DoWeNeedToAutoDrop tests the displayed pose again (0x53c935-0x53c99d).
      const id = roomPose.getAttribute("href").slice(1);
      const [cx, cy] = doc.getElementById(id).dataset.holdCenter.split(",").map(Number);
      // A baby held asleep lands with action 20 too (VA 0x53c9ca-0x53ca07).
      if (!beginHighDrop(origin[0] + cx, origin[1] + cy, id, asleep)) playLanding();
    }
    if (clock.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      let last = start;
      for (const position of positions) last = position;
      const origin = draw(last, updates - 1);
      descentTimer = clock.setTimeout(() => recheck(origin), 30);
      return;
    }
    let tick = 0;
    function advance() {
      const origin = draw(positions.next().value, tick);
      descentTimer = clock.setTimeout(++tick < updates ? advance : () => recheck(origin), 30);
    }
    descentTimer = clock.setTimeout(advance, 30);
  }
  // The states a group of frames plays between: its first frame's, or state 6 for the held groups that carry none.
  const heldStates = prefix => (doc.getElementById(prefix + "0")?.dataset.states ?? "6,6").split(",").map(Number);
  const endState = id => heldStates(id.replace(/\d+$/, ""))[1];
  function beginHighDrop(x, y, frameId, asleep = false) {
    const frame = doc.getElementById(frameId).dataset;
    const floor = floorAt(x);
    const ball = frame.landingBall.split(",").map(Number);
    const target = highDropPosition(x, y, Number(frame.frameHeight), floor, ...ball);
    if (!target) return false;
    const [cx, cy] = frame.holdCenter.split(",").map(Number);
    const exists = id => Boolean(doc.getElementById(id)?.dataset.landingBall);
    // A baby held asleep falls with action 638, behind the transition from state 6 where the held action ends there,
    // and an awake one whose held action ends in state 62 falls with action 19 behind the transition back
    // (BabyStateDropped::Execute, VA 0x53bf38-0x53bf90).
    const end = endState(frameId);
    const transition = asleep ? end === 6 && "held-6-62-" : end === 62 && "held-62-6-";
    const lead = transition ? frameGroup(transition) : [];
    descend([x-cx, y-cy], target, Math.trunc((floor + 25 - y) / 10), ball,
            dropFrameIds(frameId, exists, asleep ? {loop: "held-asleep-still-", lead} : {lead}), asleep);
    return true;
  }
  function pointerIn(event, element) {
    const transform = element.getScreenCTM();
    if (!transform) return null;
    const point = roomPose.ownerSVGElement.createSVGPoint();
    point.x = event.clientX;
    point.y = event.clientY;
    return point.matrixTransform(transform.inverse());
  }
  function moveHeld(event) {
    if (event.pointerId !== heldPointer) return;
    lastPointer = event;
    const room = pointerIn(event, roomPose.ownerSVGElement);
    if (!room) return;
    const frame = doc.getElementById(roomPose.getAttribute("href").slice(1));
    const [cx, cy] = frame.dataset.holdCenter.split(",").map(Number);
    roomPose.setAttribute("transform", `translate(${Math.floor(room.x)-cx} ${Math.floor(room.y)-cy})`);
  }
  scene.addEventListener("pointerdown", event => {
    // A room the baby is not in keeps its place for the baby out of sight, as while the baby sleeps in its crib.
    if (heldPointer !== null || scene.dataset?.heldToy || !event.isPrimary || event.button !== 0 ||
        roomPose.getAttribute("display") === "none" || event.target.closest("input,button,.movable-toy")) return;
    const local = pointerIn(event, roomPose);
    if (!local) return;
    const frame = roomPose.getAttribute("href").slice(1);
    const data = doc.getElementById(frame).dataset;
    if (!frameBalls.has(frame)) frameBalls.set(frame, JSON.parse(data.hitBalls));
    const x = Math.floor(local.x), y = Math.floor(local.y);
    const ball = hitBabyBall(frameBalls.get(frame), x, y);
    status.textContent = ball < 0 ? "" : `Baby selected (ball ${ball}).`;
    if (ball < 0) delete roomPose.dataset.selectedBall;
    else roomPose.dataset.selectedBall = String(ball);
    if (ball < 0 || !data.grabCenter) return;
    const [cx, cy] = data.grabCenter.split(",").map(Number);
    // RunClicks uses a 150-pixel square at the model's default scale.
    if (x < cx - 75 || x >= cx + 75 || y < cy - 75 || y >= cy + 75) return;
    scene.setPointerCapture(event.pointerId);
    heldControls = Array.from(scene.querySelectorAll("#spin-mobile:enabled, button[data-picture-frame]:enabled, #choose-picture:enabled, input[data-nursery-window]:enabled"));
    for (const control of heldControls) control.disabled = true;
    // BabyStateHeld starts the held sleep level at 100 for a baby lifted asleep from its crib or the floor, which
    // sleeps on in the hand, and at 0 for any other, and the shake count at 0 (BabyStateHeld::Execute,
    // VA 0x53a328-0x53a388, 0x53a3f8). The page keeps them where the pose view holds the frames of a baby held asleep.
    const asleep = Boolean(seat?.asleep && (seat.state === "crib" || seat.state === "sleep"));
    stopDescent();
    heldSleep = doc.getElementById("held-asleep-still-0") ? {level: asleep ? 100 : 0, shake: 0, end: 6} : null;
    heldPointer = event.pointerId;
    roomPose.dataset.held = "true";
    status.textContent = "Holding baby.";
    onHold?.();
    // Actions 286 and 2 run in states 3 and 24, which pick up with action 17 as the landing does (0x5944ad).
    const pickup = frame.startsWith("entry-reference-") ? "held-reference-"
      : frame.startsWith("planner-") ? doc.getElementById("landing-0").dataset.pickupSequence : data.pickupSequence;
    if (pickup && doc.getElementById(pickup + "0")) {
      const reduced = clock.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const history = [];
      function sampleHand() {
        const p = pointerIn(lastPointer ?? event, roomPose.ownerSVGElement);
        if (!p) return false;
        const x = Math.floor(p.x), y = Math.floor(p.y);
        const moving = history.some(point => point.x !== x || point.y !== y);
        history.push({x, y});
        if (history.length > 5) history.shift();
        return moving;
      }
      // The groups still to play of the held action pushed last, behind its transition.
      let heldNext = [];
      function heldLoop(moving) {
        // The held state's next action at a completed one (VA 0x53b840-0x53b951). Moving, it is 598 in state 6 while
        // the shake count runs, else for a baby held asleep 669 from state 6 and 640 from state 62, and 67 otherwise.
        // Still, it is 638 for a baby held asleep and 19 for any other. An action that starts in the other of states 6
        // and 62 plays behind the transition between them.
        if (!heldSleep) return [moving ? "held-moving-" : "held-still-"];
        const {level, end, shake: shaken} = heldSleep;
        const name = !moving ? (level === 100 ? "held-asleep-still-" : "held-still-")
          : end === 6 && shaken > 0 ? "held-shaken-"
          : level === 100 ? (end === 6 ? "held-asleep-rise-" : "held-asleep-moving-") : "held-moving-";
        return heldStates(name)[0] === end ? [name] : [end === 6 ? "held-6-62-" : "held-62-6-", name];
      }
      function heldCompleted(rocked) {
        // Then the sleep level (VA 0x53b951-0x53bc96). The tiredness is 100 less the energy, and at least 20 while
        // the hand rocks the baby with a moving action other than 598. A baby below energy 25 is at level 70 at least.
        // Below level 100 a baby that does not cry rises by 10 at a chance of half the tiredness in percent, and
        // sleeps at 100. A baby held asleep gains one point of energy instead and, unless a 30 percent draw passes,
        // wakes at a 10 percent chance. The page draws no eyelids and plays no vocalization.
        let tired = 100 - energy();
        if (tired > 75) heldSleep.level = Math.max(heldSleep.level, 70);
        if (rocked) tired = Math.max(tired, 20);
        if (heldSleep.level < 100 && (random() >> 2) % 100 < Math.trunc(tired / 2)) {
          heldSleep.level += 10;
          if (heldSleep.level > 99) heldSleep.level = 100;
        } else if (heldSleep.level === 100) {
          setEnergy(Math.min(energy() + 1, 100));
          if ((random() >> 2) % 100 >= 30 && (random() >> 2) % 100 < 10) heldSleep.level = 0;
        }
      }
      function shake() {
        // Each update the shake count runs down. At 0, for a baby that does not cry and whose brain value 3 is below
        // 20, below sleep level 50 or else at a 10 percent chance, a hand that moved more than 100 pixels since the
        // last update starts the count at 35 and wakes a baby held asleep (VA 0x53a711-0x53a960).
        heldSleep.shake = Math.max(0, heldSleep.shake - 1);
        if (heldSleep.shake || brain3() >= 20 || (heldSleep.level >= 50 && (random() >> 2) % 100 >= 10)) return;
        const [previous, last] = history.slice(-2);
        if (last && previous && Math.round(Math.hypot(last.x - previous.x, last.y - previous.y)) > 100) {
          if (heldSleep.level === 100) heldSleep.level = 0;
          heldSleep.shake = 35;
        }
      }
      function showHeld(sequence, index) {
        const moving = sampleHand();
        if (heldSleep) shake();
        if (!sequence) {
          if (!heldNext.length) {
            heldNext = heldLoop(moving);
            if (heldSleep) heldCompleted(moving && heldNext.at(-1) !== "held-shaken-");
          }
          sequence = heldNext.shift();
        }
        const id = sequence + index;
        const layer = doc.getElementById(id);
        if (!layer) return;
        roomPose.setAttribute("href", "#" + id);
        const data = layer.dataset;
        if (data.scuffle === "true") {
          const percent = (Math.floor(clock.Math.random() * 32768) >> 2) % 100;
          onScuffle?.(percent < 50 ? "first" : "otherwise");
        }
        if (Number(data.cueMask) & (1 << 24)) onCue?.();
        if (lastPointer) moveHeld(lastPointer);
        heldTimer = null;
        if (heldSleep && !doc.getElementById(sequence + (index + 1))) heldSleep.end = endState(id);
        if (reduced) return;
        if (doc.getElementById(sequence + (index + 1))) {
          heldTimer = clock.setTimeout(() => showHeld(sequence, index + 1), 30);
        } else if (heldNext.length || doc.getElementById("held-still-0") || doc.getElementById("held-moving-0")) {
          heldTimer = clock.setTimeout(() => showHeld(null, 0), 30);
        }
      }
      showHeld(pickup, 0);
    }
    moveHeld(event);
  });
  scene.addEventListener("pointermove", moveHeld);
  function release(event) {
    if (event.pointerId !== heldPointer) return;
    if (heldTimer !== null) clock.clearTimeout(heldTimer);
    heldTimer = null;
    // Capture loss can report (0,0) or no coordinates. The last captured
    // hand position is where the baby was held when input stopped.
    if (floors && event.type === "pointerup") moveHeld(event);
    if (lastPointer && floors) {
      const point = pointerIn(lastPointer, roomPose.ownerSVGElement);
      const frameId = roomPose.getAttribute("href").slice(1);
      const frame = doc.getElementById(frameId).dataset;
      if (point && frame.landingBall) {
        // The held frame and native hand both use integer room pixels. The high chair and the crib take a baby asleep
        // or awake. Otherwise a baby held asleep falls from high up with action 638 and lands as an awake one does, and
        // one let go near the floor lands asleep (babyz/sleep.md#lifting-the-baby-out).
        const asleep = heldSleep?.level === 100;
        if (!seatInChair(frameId) && !seatInCrib(frameId) &&
            !beginHighDrop(Math.floor(point.x), Math.floor(point.y), frameId, asleep)) {
          if (asleep && doc.getElementById("drop-asleep-0")) sleepOnFloor();
          else playLanding();
        }
      }
    }
    heldSleep = null;
    heldPointer = null;
    lastPointer = null;
    for (const control of heldControls) control.disabled = false;
    heldControls = [];
    delete roomPose.dataset.held;
    status.textContent = "";
  }
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) scene.addEventListener(type, release);
  function arrive(room) {
    // The house page moves the baby into this room with the player (house-travel.mjs, babyz/travel.md). Leaving the
    // last room emptied the baby's queue, as BabySprite::ResetCharacter does (VA 0x58e338), and
    // SwitchToNewEnvironment does so again here (VA 0x58e82f). The page has no crawl frames: it shows the entry
    // action's last frame, as after a fresh entry, outside the room while the baby is not drawn and where its crawl
    // ends once it is.
    stopDescent();
    const updates = arrivalUpdates(random);
    let last = 0;
    while (doc.getElementById("entry-reference-" + (last + 1))) last++;
    roomPose.setAttribute("href", "#entry-reference-" + last);
    roomPose.setAttribute("transform", "translate(0 0)");
    const box = roomPose.ownerSVGElement.viewBox.baseVal;
    const {start, end} = arrivalPlacement(drawRect(), floorAt(box.x + 10),
                                          [box.x, box.y, box.x + box.width, box.y + box.height],
                                          room === "Back Yard", random);
    roomPose.setAttribute("transform", `translate(${start[0]} ${start[1]})`);
    // BabySprite::RunUpdate counts those updates down from the one the player arrives in, and the baby is drawn
    // again in the update the count reaches 0 (VA 0x587c38-0x587c5a).
    let unseen = updates - 1;
    function reveal() {
      descentTimer = null;
      if (--unseen > 0) {
        descentTimer = clock.setTimeout(reveal, 30);
        return;
      }
      roomPose.setAttribute("transform", `translate(${end[0]} ${end[1]})`);
      roomPose.removeAttribute("display");
    }
    descentTimer = clock.setTimeout(reveal, 30);
  }
  return {stop: stopDescent, arrive, staysBehind, resume};
}

// PetzApp::Run requests a 30 ms application tick in Babyz.exe at 0x50a9be.
export function createEntryPlayback(frameCount, display, clock = globalThis) {
  let frame = 0;
  let timer = null;

  function stop() {
    if (timer !== null) clock.clearTimeout(timer);
    timer = null;
  }

  function advance() {
    timer = null;
    frame += 1;
    display(frame);
    if (frame + 1 < frameCount) timer = clock.setTimeout(advance, 30);
  }

  function play() {
    stop();
    frame = 0;
    display(frame);
    if (frameCount > 1) timer = clock.setTimeout(advance, 30);
  }

  function seek(index) {
    stop();
    frame = index;
    display(frame);
  }

  return {play, seek, stop};
}

export function playDiaperCue(status, rand15, play) {
  const draw = count => (rand15() >> 2) % count;
  play("diaper", draw(15));
  if (status === 1 && draw(100) < 50) play("squish", draw(4));
}

export function bindGazeControl(control, irises) {
  const points = Array.from(irises, iris => ({
    iris, centered: iris.dataset.eyeCenter.split(","),
    original: [iris.getAttribute("cx"), iris.getAttribute("cy")],
  }));
  function apply() {
    for (const {iris, centered, original} of points) {
      const [x, y] = control.checked ? centered : original;
      iris.setAttribute("cx", x);
      iris.setAttribute("cy", y);
    }
  }
  control.addEventListener("change", apply);
  if (control.checked) apply();
}

export function bindEntryPlayback(doc, clock = globalThis) {
  const frames = doc.querySelectorAll("#baby-pose g[data-frame]");
  if (!frames.length) return;
  const slider = doc.getElementById("pose-frame");
  const roomPose = doc.getElementById("room-entry-pose");
  const gaze = doc.getElementById("pose-gaze");
  if (gaze) bindGazeControl(gaze, doc.querySelectorAll("defs [data-eye-center]"));
  if (roomPose?.dataset?.entryFloors) {
    const floors = roomPose.dataset.entryFloors.split(",").map(Number);
    const [x, y] = sampleEntryPoint(Number(roomPose.dataset.firstX), floors,
                                    () => Math.floor(clock.Math.random() * 32768));
    roomPose.setAttribute("transform", `translate(${x} ${y})`);
  }
  const number = doc.getElementById("pose-number");
  let shown = 0;
  const playback = createEntryPlayback(frames.length, index => {
    frames[shown].setAttribute("display", "none");
    frames[index].removeAttribute("display");
    shown = index;
    slider.value = String(index);
    number.value = frames[index].dataset.frame;
    // The baby the player sees: on the house page this id goes with the player from room to room (house-travel.mjs).
    doc.getElementById("room-entry-pose")?.setAttribute("href", "#entry-reference-" + index);
  }, clock);
  const bind = pose => bindBabyPicking(doc, pose, playback.stop, clock,
                                       () => playDiaperCue(Number(doc.getElementById("held-audio")?.dataset.diaperStatus),
                                         () => Math.floor(clock.Math.random() * 32768),
                                         (group, slot) => doc.dispatchEvent(new CustomEvent("babyz-held-cue-24", {detail: {group, slot}}))),
                                       detail => doc.dispatchEvent(new CustomEvent("babyz-held-scuffle", {detail})),
                                       goal => doc.dispatchEvent(new CustomEvent("babyz-resume-after-held", {detail: {goal}})),
                                       (type, detail) => doc.dispatchEvent(new CustomEvent("babyz-" + type, {detail})));
  // The house page holds the baby's place in each of its rooms. Every place is bound here, before the rooms' own
  // modules, so that the baby takes a press first in whichever room it is (babyz/travel.md).
  const babies = new Map([[roomPose, bind(roomPose)]]);
  for (const pose of doc.querySelectorAll("use[data-house-baby]")) if (!babies.has(pose)) babies.set(pose, bind(pose));
  const stopShown = () => babies.get(doc.getElementById("room-entry-pose"))?.stop();
  doc.addEventListener("babyz-baby-leave", event => {
    playback.stop();
    const baby = babies.get(event.detail.baby);
    // A baby in its crib stays behind and says so by cancelling the announcement (house-travel.mjs, babyz/sleep.md).
    if (baby?.staysBehind()) event.preventDefault();
    else baby?.stop();
  });
  doc.addEventListener("babyz-baby-arrive", event => babies.get(event.detail.baby)?.arrive(event.detail.room));
  doc.addEventListener("babyz-baby-return", event => babies.get(event.detail.baby)?.resume());
  slider.addEventListener("input", () => {
    stopShown();
    playback.seek(slider.valueAsNumber);
  });
  doc.getElementById("pose-play").addEventListener("click", () => {
    stopShown();
    playback.play();
  });
  if (roomPose && !clock.matchMedia("(prefers-reduced-motion: reduce)").matches) playback.play();
}

if (typeof document !== "undefined") bindEntryPlayback(document);
