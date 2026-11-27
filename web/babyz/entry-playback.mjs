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

export function bindBabyPicking(doc, roomPose, onHold, clock = globalThis, onCue, onScuffle) {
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
  function stopDescent() {
    if (descentTimer !== null) clock.clearTimeout(descentTimer);
    descentTimer = null;
  }
  function floorAt(x) {
    const column = Math.floor(x / Number(roomPose.dataset.floorCell));
    return floors[Math.max(0, Math.min(floors.length - 1, column))];
  }
  function playLanding() {
    const first = doc.getElementById("landing-0");
    if (!first) return;
    if (clock.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      let index = 0;
      while (doc.getElementById("landing-" + (index + 1))) index++;
      roomPose.setAttribute("href", "#landing-" + index);
      return;
    }
    function advance(index, frame) {
      descentTimer = null;
      roomPose.setAttribute("href", "#landing-" + index);
      if (Number(frame.dataset.cueMask) & (1 << 24)) onCue?.();
      const next = doc.getElementById("landing-" + (index + 1));
      if (next) descentTimer = clock.setTimeout(() => advance(index + 1, next), 30);
    }
    advance(0, first);
  }
  function descend(start, target, updates, releaseBall, playDropAction) {
    const positions = descentPositions(start, target, updates);
    const dropFrames = [];
    if (playDropAction) {
      for (let i = 0; i < updates; i++) {
        const frame = doc.getElementById("held-still-" + i);
        if (!frame?.dataset.landingBall) break;
        dropFrames.push(frame);
      }
    }
    function draw([x, y], tick) {
      if (dropFrames.length) {
        // StateDropped pushes the same awake action 19 as the stationary held loop.
        const index = tick % dropFrames.length;
        roomPose.setAttribute("href", "#held-still-" + index);
        const [bx, by] = dropFrames[index].dataset.landingBall.split(",").map(Number);
        x += releaseBall[0] - bx;
        y += releaseBall[1] - by;
      }
      roomPose.setAttribute("transform", `translate(${x} ${y})`);
      return [x, y];
    }
    function recheck(origin) {
      descentTimer = null;
      const frame = dropFrames[(updates - 1) % dropFrames.length].dataset;
      const [cx, cy] = frame.holdCenter.split(",").map(Number);
      if (!beginHighDrop(origin[0] + cx, origin[1] + cy, frame, true)) playLanding();
    }
    if (clock.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      let last = start;
      for (const position of positions) last = position;
      const origin = draw(last, updates - 1);
      if (dropFrames.length) descentTimer = clock.setTimeout(() => recheck(origin), 30);
      return;
    }
    let tick = 0;
    function advance() {
      const origin = draw(positions.next().value, tick);
      descentTimer = null;
      if (++tick < updates) descentTimer = clock.setTimeout(advance, 30);
      else if (dropFrames.length) descentTimer = clock.setTimeout(() => recheck(origin), 30);
    }
    descentTimer = clock.setTimeout(advance, 30);
  }
  function beginHighDrop(x, y, frame, playDropAction) {
    const floor = floorAt(x);
    const ball = frame.landingBall.split(",").map(Number);
    const target = highDropPosition(x, y, Number(frame.frameHeight), floor, ...ball);
    if (!target) return false;
    const [cx, cy] = frame.holdCenter.split(",").map(Number);
    descend([x-cx, y-cy], target, Math.trunc((floor + 25 - y) / 10), ball, playDropAction);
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
    const pickup = frame.startsWith("entry-reference-") ? "held-reference-" : data.pickupSequence;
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
        const x = Math.floor(point.x), y = Math.floor(point.y);
        const inStateSix = frameId.startsWith("held-still-") || frameId.startsWith("held-moving-");
        // The held frame and native hand both use integer room pixels.
        const descending = beginHighDrop(Math.floor(x), Math.floor(y), frame, inStateSix);
        if (!descending) playLanding();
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
                                      detail => doc.dispatchEvent(new CustomEvent("babyz-held-scuffle", {detail})));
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
