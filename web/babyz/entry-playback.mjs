export function sampleEntryPoint(firstX, floors, rand15) {
  // Babyz rand2 shifts the CRT result before taking the inclusive range modulus.
  const column = (rand15() >> 2) % floors.length;
  const verticalOffset = 40 + ((rand15() >> 2) % 41);
  return [firstX + column, floors[column] + verticalOffset];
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

export function dropFrameIds(currentId, exists) {
  // An awake auto drop appends action 19 to the script queue (Babyz.exe 0x53bf44-0x53bf8a,
  // PushScript writes at the queue end at 0x4d9e77), so the rest of the held action plays
  // first. Each time the queue empties during the descent, 0x53caf3-0x53cb2d pushes 19 again.
  const rest = [];
  const held = /^((?:held-(?:reference|repickup|still|moving)|chair-lift)-)(\d+)$/.exec(currentId);
  if (held) for (let i = Number(held[2]) + 1; exists(held[1] + i); i++) rest.push(held[1] + i);
  const loop = [];
  for (let i = 0; exists("held-still-" + i); i++) loop.push("held-still-" + i);
  return tick => tick < rest.length ? rest[tick] : loop.length ? loop[(tick - rest.length) % loop.length] : null;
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

// The page has no personality. GetTraitValue2 takes trait 0 from Personality::GetBehavioralAttitude, which gives
// 50 to a personality without goal attitudes (0x5b59e4-0x5b59eb), and the page uses that value.
const TRAIT_ZERO = 50;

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
  const seatPoint = scene.dataset?.chairSit?.split(",").map(Number);
  let seat = null;
  function stopDescent() {
    if (descentTimer !== null) clock.clearTimeout(descentTimer);
    descentTimer = null;
    if (seat?.state === "suckle") onFeeding?.("suckle-end");
    seat = null;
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
    // metascript the page does not interpret, so the final landing pose stays.
    if (goal.name !== "idle") playFrames("planner-");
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
    // PushScript appends the action behind the transition from the neutral state (babyz/autonomous-play.md).
    const start = groupStates(prefix)[0];
    const transition = start === seat.neutral ? null : ["suckle-start-", "suckle-end-"].find(name => {
      const [from, to] = groupStates(name);
      return from === seat.neutral && to === start;
    });
    for (const name of transition ? [transition, prefix] : [prefix]) {
      const ids = frameGroup(name);
      const action = {end: groupStates(name)[1], last: ids.at(-1)};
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
  function seatInChair(frameId) {
    // BabyStateHeld tests for a chair before the ordinary drop and enters state 12 (0x53a976-0x53aacf).
    if (!seatPoint || !doc.getElementById("chair-drop-0") || !chairNearby(drawPoint(drawRect()), seatPoint)) {
      return false;
    }
    // State 12 resets the queue without a transition and pushes action 435 (0x5c3d6a-0x5c3d84, 0x5c3f26-0x5c3f39),
    // then glides ball 70 from where it is to the seat in 18 updates (0x5c3f3f-0x5c3fd4), as HandleMiscEnvironment
    // moves a falling baby (0x557371-0x5575f5).
    const release = pairOf(frameId, "landingBall");
    seat = {state: "drop", queue: [], neutral: null, shown: null, release,
            glide: descentPositions(translation(), [seatPoint[0] - release[0], seatPoint[1] - release[1]], 18)};
    push("chair-drop-");
    pop();
    descentTimer = clock.setTimeout(seatUpdate, 30);
    return true;
  }
  function glide() {
    let step = seat.glide.next();
    if (step.done) return;
    if (reduced()) for (let next = seat.glide.next(); !next.done; next = seat.glide.next()) step = next;
    const [bx, by] = pairOf(shownId(), "landingBall");
    const [x, y] = step.value;
    roomPose.setAttribute("transform", `translate(${x + seat.release[0] - bx} ${y + seat.release[1] - by})`);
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
  function seatUpdate() {
    descentTimer = null;
    if (seat.state === "drop") {
      if (pop()) {
        // The update that finds action 435 finished adds the high chair goal and resumes the planner
        // (0x5c4670-0x5c48e3). The page starts plan 15 in that update, as a landing's hand-off draws its goal.
        onResume?.("highchair");
        enterSeated();
        seated();
      } else glide();
    } else if (seat.state === "seated") seated();
    else suckle();
    descentTimer = clock.setTimeout(seatUpdate, 30);
  }
  function descend(start, target, updates, releaseBall, frameAt) {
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
      if (!beginHighDrop(origin[0] + cx, origin[1] + cy, id)) playLanding();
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
  function beginHighDrop(x, y, frameId) {
    const frame = doc.getElementById(frameId).dataset;
    const floor = floorAt(x);
    const ball = frame.landingBall.split(",").map(Number);
    const target = highDropPosition(x, y, Number(frame.frameHeight), floor, ...ball);
    if (!target) return false;
    const [cx, cy] = frame.holdCenter.split(",").map(Number);
    const exists = id => Boolean(doc.getElementById(id)?.dataset.landingBall);
    descend([x-cx, y-cy], target, Math.trunc((floor + 25 - y) / 10), ball, dropFrameIds(frameId, exists));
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
    if (heldPointer !== null || scene.dataset?.heldToy || !event.isPrimary || event.button !== 0 ||
        event.target.closest("input,button,.movable-toy")) return;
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
    stopDescent();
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
      function showHeld(sequence, index) {
        const moving = sampleHand();
        if (!sequence) sequence = moving ? "held-moving-" : "held-still-";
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
        if (reduced) return;
        if (doc.getElementById(sequence + (index + 1))) {
          heldTimer = clock.setTimeout(() => showHeld(sequence, index + 1), 30);
        } else if (doc.getElementById("held-still-0") || doc.getElementById("held-moving-0")) {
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
        // The held frame and native hand both use integer room pixels.
        if (!seatInChair(frameId) && !beginHighDrop(Math.floor(point.x), Math.floor(point.y), frameId)) playLanding();
      }
    }
    heldPointer = null;
    lastPointer = null;
    for (const control of heldControls) control.disabled = false;
    heldControls = [];
    delete roomPose.dataset.held;
    status.textContent = "";
  }
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) scene.addEventListener(type, release);
  return stopDescent;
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
    roomPose?.setAttribute("href", "#entry-reference-" + index);
  }, clock);
  const stopDescent = bindBabyPicking(doc, roomPose, playback.stop, clock,
                                      () => playDiaperCue(Number(doc.getElementById("held-audio")?.dataset.diaperStatus),
                                        () => Math.floor(clock.Math.random() * 32768),
                                        (group, slot) => doc.dispatchEvent(new CustomEvent("babyz-held-cue-24", {detail: {group, slot}}))),
                                      detail => doc.dispatchEvent(new CustomEvent("babyz-held-scuffle", {detail})),
                                      goal => doc.dispatchEvent(new CustomEvent("babyz-resume-after-held", {detail: {goal}})),
                                      (type, detail) => doc.dispatchEvent(new CustomEvent("babyz-" + type, {detail})));
  slider.addEventListener("input", () => {
    stopDescent?.();
    playback.seek(slider.valueAsNumber);
  });
  doc.getElementById("pose-play").addEventListener("click", () => {
    stopDescent?.();
    playback.play();
  });
  if (roomPose && !clock.matchMedia("(prefers-reduced-motion: reduce)").matches) playback.play();
}

if (typeof document !== "undefined") bindEntryPlayback(document);
