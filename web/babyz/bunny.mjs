// The visitor the Back Yard sends for (babyz/toys.md#the-bunny). tools/babyz/bunny.py prepares the model, the
// actions of SCP/BUNNY and their transitions. The bunny shares the baby's script commands and drawing, with its
// own queue, head, turn and depth order. Addresses are Babyz.exe's unless the module is named.
import {createEyelids} from "./eyes.mjs";
import {drawGazingFrame, pictureMarkup, turnShift} from "./live-models.mjs";
import {createLook} from "./look.mjs";

const center = ([l, t, r, b]) => [Math.trunc((l + r) / 2), Math.trunc((t + b) / 2)];
const distance = ([x, y], [px, py]) => Math.round(Math.hypot(x - px, y - py));

// GetChrzNearby (0x62325e) prefers a held Watering Can, then the nearest baby or hand. A tie goes to the
// first character (0x6236c9–0x6236e8), with the hand last. RunUpdate tests the distance again to decide to flee.
export function nearBunny(point, {can, hand, baby, babies = baby ? [baby] : []}) {
  if (can && distance(point, can) < 300) return {at: can, flee: true};
  let nearest = 500, target = null;
  for (const baby of babies) {
    const child = distance(point, baby);
    if (child < nearest) {
      nearest = child;
      target = baby;
    }
  }
  const cursor = hand ? distance(point, hand) : Infinity;
  if (cursor < 100 && cursor < nearest) return {at: hand, flee: true};
  return target && {at: target, flee: nearest < 200};
}

// IsLocomotionTargetReached (0x622ffb-0x6231cd), whose reach is greatest at a sideways turn.
export function inReach(point, target, turn) {
  const size = Math.abs(turn), k = size >= 70 ? 6 : 1;
  return distance(point, target) <= Math.trunc(200 / (Math.abs(size - 64) * k / 64 + 1));
}

// InitBunnyLnzAndScp sets the rotation limits to both half turns. DoFudgeModeAim
// normalizes first, then stops at either limit. Crossing it without landing on it keeps the speed.
export function bunnyTurn(aimFudger, rotation, turn) {
  const next = aimFudger(rotation, turn);
  if (Math.abs(next) === 128) rotation.velocity = 0;
  return next;
}

export function bunnyVisit(room, player, rand15) {
  const {form, width, height} = room;
  const draw = range => (rand15() >> 2) % range;
  // InitBunnyLnzAndScp loads the sprite's own ScriptRand table before rolling the entry side.
  const choose = player.scriptChoices(rand15);
  // InitBunnyLnzAndScp and InitToyExtraCode (0x6222dd-0x6223f9, 0x621f07-0x621fa9). Only a start on the left
  // has the minimum y of 470. The first hop has no targetSprite4. Later hops and runs take the aim below.
  const left = draw(100) < 50, x = left ? -200 : width + 200, y = left ? Math.max(height - 200, 470) : height - 200;
  const middle = Math.trunc(width / 2) - 50 + draw(101);
  let target = [middle, Math.max(room.floor(middle), y + draw(21))];
  let turn = left ? -64 : 64, aiming = false, watching = false, leaving = false, near = null;
  const rotation = {top: 10, step: 10 / 3, velocity: 0, target: null};
  const sprite = {type: 12, kind: 6, grabable: false, comforting: 100, concept: 102, rect: [x, y, x, y]};
  const look = createLook(form.head), eyelids = createEyelids();
  let origin, previous, chest, neck, depth = null;
  const eyes = {
    room: () => [0, 0, width, height],
    look: (kind, detail) => look[kind](detail, {neck, turn}),
    rate: look.rate,
  };

  // Each action starts in a script state. BuildTransition (0x4d6a86) puts up to four actions in front of it.
  // A metascript instead plays its subactions, resolving its random operands only when their commands are reached.
  let state = form.start;
  function scriptFor(number) {
    const variants = form.scripts[number];
    return variants[choose(variants.length)];
  }
  function* actions(number) {
    const script = scriptFor(number);
    if (form.actions[number]) {
      const [start] = form.actions[number];
      if (state !== start) {
        for (const step of player.transitionPath(form.transitions, state, start)) yield [step, scriptFor(step)];
      }
      yield [number, script];
      return;
    }
    const program = {ops: script, pos: 0, loops: []};
    for (;;) {
      // BUNNY uses playAction2 only. Defer each choice until the action is queued. The first play chooses
      // its script, then any transitions (0x4d8cc7, 0x4d8dae, 0x4d82ff), before the next repeat chooses.
      const plays = player.runMetascript(program, form.scripts, {}, rand15, null, eyes, () => -1);
      if (!plays) return;
      for (const [id] of plays) yield* actions(id);
    }
  }

  let queue = actions(2), frames = [], index = 0, last = -1;
  function pop() {
    // PopScript calls UpdateFudgers even when it finds the end of the action (0x4e3964, 0x4e4dfc).
    eyelids.step();
    if (index === frames.length) {
      const next = queue.next();
      if (next.done) return false;
      const [number, script] = next.value;
      state = form.actions[number][1];
      frames = script;
      index = 0;
    }
    const frame = frames[index];
    if (rotation.target !== null) turn = bunnyTurn(player.aimFudger, rotation, turn);
    look.step({neck, turn});
    const head = look.head(), picture = drawGazingFrame(form, frame, depth, turn, head, eyelids.lids, look.iris);
    depth = picture.depthOrder;
    const ball = number => picture.balls.find(([id]) => id === number).slice(1, 3);
    // Glue each action to the preceding one at the chest, ball 6 (GetGlueBall, 0x4d48af). Within the action
    // MoveFrameRect preserves the model's origin except for the change of turn and tilt. The hop and the run
    // travel by the actual displacement of the balls in the successive frames.
    const glue = ball(form.glue);
    if (!previous) origin = center(picture.bounds).map((v, i) => [x, y][i] - v);
    else if (!index) origin = chest.map((v, i) => v - glue[i]);
    else {
      const shift = turnShift(form, previous.frame, previous.turn, turn, frame, "", previous.head);
      origin = origin.map((v, i) => v + shift[i]);
    }
    const at = point => point.map((v, i) => v + origin[i]);
    chest = at(glue);
    neck = form.head && at(ball(form.head.neck));
    previous = {frame, turn, head};
    sprite.rect = picture.bounds.map((v, i) => v + origin[i % 2]);
    if (aiming) {
      // SetTargetLocation (0x4d8ee7) measures from key ball 9, the belly. Use the rotation's default aim rate.
      const angle = player.pointAngle(at(ball(form.belly)), target);
      if (angle !== 0x7fff) rotation.target = angle;
    }
    room.show(picture, origin, sprite.rect);
    index++;
    return true;
  }

  function watch() {
    // StateBunnyWatching (0x622ed2). ResetStack(0, 5) keeps the rest of the current motion.
    watching = true;
    aiming = false;
    rotation.target = null;
    rotation.velocity = 0;
    queue = actions(near ? 67 : draw(2) ? 42 : 66);
  }
  function remove() {
    sprite.rect = null;
    room.remove();
  }
  pop(); // Entry to state 1 in InitToyExtraCode.
  function update(now) {
    // RunUpdate asks for EyesNormal(0) before the proximity check, after the initial hop frame.
    eyelids.ask("normal");
    if (!(now % 5)) {
      near = nearBunny(center(sprite.rect), room.points());
      if (!leaving && near?.flee) {
        leaving = true;
        target = [draw(2) ? width + 200 : -200, height + 100];
      }
    }
    if (!(now % 28)) room.event(19, sprite);
    if (watching && !leaving) {
      if (near) look.follow({at: () => near?.at, rate: 2500});
      if (!pop()) watch();
      return true;
    }
    if (watching) {
      // ResetStack(2, 5) cuts the motion short when the watching bunny bolts.
      watching = false;
      frames = [];
      index = 0;
      queue = [][Symbol.iterator]();
    }
    // StateBunnyLocomote (0x6228a6). A departing bunny runs until its draw rectangle clears the screen.
    const done = !pop();
    const [l, t, r, b] = sprite.rect;
    if (leaving && (l >= width || t >= height || r <= 0 || b <= 0)) {
      remove();
      return false;
    }
    if (!leaving && (near && !(now % 14) || done && inReach(center(sprite.rect), target, turn))) {
      watch();
      if (done) pop();
    } else if (done) {
      last = leaving ? 69 : draw(100) < (last === 2 ? 10 : 50) ? 2 : draw(2) ? 42 : 66;
      if (last === 2 || last === 69) aiming = true;
      queue = actions(last);
      pop();
    }
    return true;
  }
  return {sprite, update, remove};
}

// One room timer drives both the visits and the recordings. The baby's module has already bound the room when
// the yard asks for the script routines. A page prepared without Bunny.toy has no model and no visits.
export function bindBunny(scene, rand15) {
  const node = scene.querySelector?.("#yard-bunny");
  if (!node) return null;
  const doc = scene.ownerDocument, player = {};
  doc.dispatchEvent(new CustomEvent("babyz-script-player", {detail: player}));
  const form = JSON.parse(doc.getElementById("yard-bunny-model").textContent);
  const {width, height} = node.ownerSVGElement.viewBox.baseVal;
  const floor = scene.querySelector("[data-room-floors]").dataset, floors = floor.roomFloors.split(",").map(Number);
  let hand = null, bunny = null;
  scene.addEventListener("babyz-lesson-visitors", ({detail}) => {
    if (!bunny?.sprite.rect || scene.closest("[hidden]")) return;
    const [left, top, right, bottom] = bunny.sprite.rect;
    if (left < width && top < height && right > 0 && bottom > 0) detail.sprites.push(bunny.sprite);
  });
  scene.addEventListener("pointermove", event => {
    const box = scene.getBoundingClientRect(), scale = width / box.width;
    hand = [Math.round((event.clientX - box.left) * scale), Math.round((event.clientY - box.top) * scale)];
  });
  for (const name of ["pointerleave", "pointercancel"]) scene.addEventListener(name, () => { hand = null; });
  const room = {
    form, width, height,
    floor: x => floors[Math.floor(x / Number(floor.floorCell))],
    points() {
      const drawing = {}, babies = [];
      scene.dispatchEvent(new CustomEvent("babyz-draw-order", {detail: drawing}));
      for (const {rect} of drawing.babies?.values() ?? [drawing]) if (rect) babies.push(center(rect));
      const held = scene.dataset.heldToy && doc.getElementById(scene.dataset.heldToy);
      let can = null;
      if (held?.dataset.toyKind === "watering-can") {
        const box = scene.getBoundingClientRect(), scale = width / box.width, rect = held.getBoundingClientRect();
        can = [Math.trunc((rect.left + rect.width / 2 - box.left) * scale),
               Math.trunc((rect.top + rect.height / 2 - box.top) * scale)];
      }
      return {can, hand, babies};
    },
    show(picture, [x, y], rect) {
      node.dataset.hitRect = rect.join(",");
      node.innerHTML = pictureMarkup(picture, {clipId: "bunny-eye"});
      node.setAttribute("transform", `translate(${x} ${y})`);
      node.removeAttribute("display");
    },
    event: (event, sprite) => scene.dispatchEvent(new CustomEvent("babyz-event-to-all", {
      bubbles: true, detail: {event, sprite}})),
    remove() {
      node.setAttribute("display", "none");
      node.replaceChildren();
      delete node.dataset.hitRect;
    },
  };
  function leave() {
    bunny?.remove();
    bunny = hand = null;
  }
  doc.addEventListener("babyz-baby-leave", leave);
  return {
    leave,
    update(now) {
      // Host runs the sprites before Area_BackYard makes its draw, even while a bunny is out (RVA 0x144e).
      if (bunny && !bunny.update(now)) bunny = null;
      if (!(now % 140) && (rand15() >> 2) % 100 < 5 && !bunny) bunny = bunnyVisit(room, player, rand15);
    },
  };
}
