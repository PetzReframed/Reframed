import { chooseGoalRequest } from "../goal-selection.js";
import { createPlayerHand } from "./hand.js";
import { createPlayerActor } from "./scene.js";
import { createYarnStrand } from "./yarn.js";
import { createPlayerToy, playerToys } from "./ball.js";
import { nativeMouthDistance } from "../native-toy-mouth-distance.js";
import { headingTo, turnPlan, walkYaws } from "./heading.js";
import { normalizePetzAngle, setNativeFudgerSwing, stepNativeFudger } from "../motion.js";

function bytes(data) {
  const raw = atob(data), out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

function imageBlob(url) {
  const [header, data] = url.split(",");
  return new Blob([bytes(data)], { type: header.slice(5, -7) });
}

function decode(url) {
  return createImageBitmap(imageBlob(url));
}

async function unpack(data) {
  const stream = new Blob([bytes(data)]).stream().pipeThrough(new DecompressionStream("gzip"));
  return new Response(stream).json();
}

// This module runs both on the generator page and inside the offline widget.
export async function play(root, { data, toys, wallpaper, hand, petting, pickup, chew }) {
  const appearance = await unpack(data);
  if (chew) appearance.clips.chew = await unpack(chew);
  const actor = createPlayerActor(appearance);
  const icons = await Promise.all(toys.map(async data => {
    if (!data) return null;
    const toy = await unpack(data);
    toy.image = await decode(toy.image);
    return toy;
  }));
  const scene = wallpaper && await decode(wallpaper);
  // Native cursor hotspots stay in CSS pixels at every player size.
  const cursors = hand.map(({ image, hotspotX, hotspotY }) => {
    const url = URL.createObjectURL(imageBlob(image));
    const frame = new Image();
    frame.src = url;
    return { url, image: frame, hotspotX, hotspotY, css: `url("${url}") ${hotspotX} ${hotspotY}, pointer` };
  });
  try {
    await Promise.all(cursors.map(cursor => cursor.image.decode()));
    return mountPlayer(root, actor, { icons, scene, cursors, petting, pickup });
  } catch (error) {
    for (const cursor of cursors) URL.revokeObjectURL(cursor.url);
    throw error;
  }
}

export function mountPlayer(root, actor, { icons, scene, cursors, petting = true, pickup = true }) {
  const { clips, fit, margin, species } = actor;
  const cursor = createPlayerHand(root, cursors, species);
  const stage = document.createElement("canvas");
  stage.width = stage.height = 800;
  stage.tabIndex = 0;
  const hints = [];
  if (petting) hints.push("Drag the hand to stroke your pet");
  if (pickup) hints.push("Press and hold or right-click to pick up your pet");
  hints.push("Tap the ground to call your pet");
  stage.title = hints.join(". ") + ".";
  hints.push("Use the arrow keys to move your pet");
  if (petting) hints.push("Press Space or Enter to stroke your pet");
  stage.setAttribute("aria-label", hints.join(". ") + ".");
  Object.assign(stage.style, { display: "block", width: "100%", touchAction: "none" });
  // Keep the stage on the same software drawing path as the pet pixels.
  const ctx = stage.getContext("2d", { willReadFrequently: true });
  ctx.scale(2, 2);
  const bar = document.createElement("div");
  Object.assign(bar.style, { position: "absolute", inset: "0", pointerEvents: "none" });
  Object.assign(root.style, { position: "relative", overflow: "clip", background: "linear-gradient(#b7d7fe, #f2f8ff)" });
  root.replaceChildren(stage, bar);

  const clamp = (x, min, max) => Math.max(min, Math.min(max, x));
  const within = x => clamp(x, margin, 400 - margin);
  const buttons = [], items = [];
  const yarn = icons[1] && createYarnStrand(icons[1].colors);
  const bottle = icons[2];
  const sizes = icons.map((icon, i) => {
    if (!icon) return null;
    if (i === 2) return [icon.width * fit, icon.image.height * fit];
    if (icon.bounds) return icon.bounds[icon.strips.RestingA[0]].slice(2);
    return [icon.width ?? icon.size, icon.height ?? icon.size];
  });
  let x = 200, y = 265, yaw = -32, action = "idle", tick = 0;
  let route, turn, toy, drag, pointer, paused = false, previous, animation;
  let wait = 56, energy = 0.4, curiosity = 0;
  let hand, landing, swing, dirty = true, remainder = 0;
  let presented, drewDrag = false;
  let view = actor.pose("idle", 0, yaw, 0, null, -yaw);
  const ground = view.bottom;
  const topEdge = Math.ceil((ground - view.top) * fit) + 8;
  const floor = y => clamp(y, topEdge, 384);
  // Each enabled toy has one persistent place in the room, including
  // while the pet is resting, being held or playing with another toy.
  for (const [index, start] of playerToys.entries()) {
    if (icons[index]) items[index] = looseToy(index, start.x, start.y);
  }
  if (yarn) yarn.step(items[1].x, items[1].y - 16);
  function change(next) {
    action = next;
    tick = 0;
    dirty = true;
    if (next === "idle") wait = 36 + Math.floor(Math.random() * 40);
  }
  function face(target, next) {
    if (Math.abs(normalizePetzAngle(target - yaw)) <= 12) {
      yaw = target;
      return next();
    }
    const plan = turnPlan(species, yaw, target);
    turn = { ...plan, next, foot: x + view.points[plan.pivot][0] * fit };
    change(plan.action);
  }
  function arrive() {
    if (!toy) return change("idle");
    const next = toy.held ? "give" : toy.action;
    if (toy.speed) {
      const target = toy.predict(clips[next].contact ?? 1);
      if (Math.hypot(target.x - toy.goal.x, target.y - toy.goal.y) > 25) return change("idle");
    }
    face(-64 * toy.side, () => change(next));
  }
  function chooseActivity() {
    if (pointer && curiosity > 0 && Math.abs(pointer.x - x) > 55 && Math.random() < 0.7) {
      curiosity = 0;
      return walk(pointer.x, pointer.y + 36);
    }
    // Use Reframed's weighted goal draw with the objects in this pen.
    // Moving balls attract attention. Tired pets take a break first.
    const targets = items.filter(item => item && !item.milk);
    const choices = targets.map(item => item.speed || item.strip === "Blown" ? 100 : Math.round(65 * energy));
    const { index } = chooseGoalRequest([Math.round(90 * (1 - energy)), 40, ...choices],
      () => Math.floor(Math.random() * 32768));
    if (energy < 0.1 || index === 0) {
      energy = 1;
      change("rest");
    } else if (index === 1) {
      const target = x > 200 ? margin + Math.random() * 75 : 400 - margin - Math.random() * 75;
      walk(target, topEdge + Math.random() * (382 - topEdge));
    } else {
      notice(targets[index - 2]);
    }
  }
  function walk(tx, ty) {
    tx = within(tx);
    ty = floor(ty);
    const target = headingTo(tx - x, ty - y);
    function start() {
      let dx = tx - x, dy = ty - y;
      const length = Math.hypot(dx, dy);
      if (length < 4) return arrive();
      const { frames, progress } = walkFrames(clips.walk, length / fit);
      // After turning, use the actual stride duration to intercept a
      // moving ball, including ricochets before the paw reaches it.
      if (toy?.speed) {
        const goal = approach(frames.length - 1 + clips[toy.action].contact);
        dx = goal.x - x;
        dy = goal.y - y;
      }
      const yaws = walkYaws(yaw, headingTo(dx, dy), frames.length);
      // Approach a toy with the last steps already facing its contact point.
      if (toy) {
        const count = Math.min(12, Math.floor(frames.length / 2));
        yaws.splice(-count, count, ...walkYaws(yaws.at(-count), -64 * toy.side, count));
      }
      route = { x, y, dx, dy, frames, progress, yaws };
      change("walk");
    }
    // Steer through smaller corrections. To reverse, step around the
    // planted hind paw before measuring the rest of the walk.
    if (Math.hypot(tx - x, ty - y) >= 4 && Math.abs(normalizePetzAngle(target - yaw)) > 48) face(target, start);
    else start();
  }
  function pet() {
    leaveToy();
    curiosity = 0;
    change("pet");
  }
  // Repeat only the middle stride. The entry and exit start in the
  // same pose one stride apart. Never show both copies at a loop seam.
  function walkFrames({ travel, entry, exit }, distance) {
    const stride = travel[exit] - travel[entry];
    const once = travel.at(-1);
    const repeats = clamp(1 + Math.round((distance - once) / stride), 0, 24);
    const frames = [], progress = [];
    function append(first, stop, offset) {
      for (let i = first; i < stop; i++) {
        frames.push(i);
        progress.push(travel[i] + offset);
      }
    }
    append(0, entry, 0);
    for (let i = 0; i < repeats; i++) append(entry, exit, i * stride);
    append(exit, travel.length, (repeats - 1) * stride);
    const total = progress.at(-1);
    return { frames, progress: progress.map(n => clamp(n / total, 0, 1)) };
  }
  function point(event) {
    const rect = stage.getBoundingClientRect();
    return { x: (event.clientX - rect.left) * 400 / rect.width, y: (event.clientY - rect.top) * 400 / rect.height };
  }
  function approach(ticks) {
    const goal = toy.predict(ticks);
    const reach = clips[toy.action].reach * fit + (toy.action === "play" ? 9 : 0);
    toy.goal = { x: goal.x, y: goal.y };
    toy.side = goal.x < x ? -1 : 1;
    if (goal.x + reach > 400 - margin || goal.x - reach < margin) toy.side = goal.x > 200 ? 1 : -1;
    return { x: within(goal.x - reach * toy.side), y: floor(goal.y) };
  }
  function pursue() {
    const goal = approach(40);
    walk(goal.x, goal.y);
  }
  function looseToy(index, tx, ty, vx = 0, vy = 0, rise = 0, height = 0) {
    const [width, size] = sizes[index], edge = Math.max(22, Math.ceil(width / 2) + 2);
    const top = Math.max(topEdge, Math.ceil(size));
    const groundY = Math.max(top, Math.round(floor(ty)));
    return createPlayerToy(index, Math.round(clamp(tx, edge, 400 - edge)), groundY, vx, vy, top,
      Math.max(height, top - ty), rise, size, edge);
  }
  function leaveToy() {
    if (toy?.held) {
      const { index, screenX, screenY } = toy;
      const height = y - screenY - sizes[index][1] / 2;
      items[index] = looseToy(index, screenX, y, 0, 0, 0, height);
    }
    toy = null;
  }
  function notice(item) {
    toy = item;
    toy.held = false;
    const spec = playerToys[toy.index];
    toy.action = toy.milk ? "drink" : spec.chew ? "chew" : species === "dog" && spec.fetch ? "fetch" : "play";
    toy.home = x;
    curiosity = 0;
    change("idle");
  }
  function offer(index, target) {
    leaveToy();
    const item = items[index], spec = playerToys[index];
    if (target && index === 7) {
      // The feather's drop strip already contains its falling path.
      const { bounds, strips } = icons[index];
      const center = ([, y, , h]) => y + h / 2;
      const fall = center(bounds[strips.RestingA[0]]) - center(bounds[strips.DroppedA[0]]);
      const bottom = target.y + sizes[index][1] / 2;
      const feather = items[index] = looseToy(index, target.x, bottom + fall, target.vx, 0);
      feather.strip = "DroppedA";
      feather.fallScale = clamp((feather.y - bottom) / fall, 0, 1);
    } else if (target) {
      const lift = Math.max(0, -target.vy) + Math.abs(target.vx) * 0.4;
      const rise = lift > 3 ? Math.min(lift, spec.bounce ? 16 : 9) : 0;
      const offset = index === 2 ? (bottle.image.height - bottle.grip) * fit : sizes[index][1] / 2;
      const vy = index === 6 ? target.vy : target.vy * (target.vy < 0 ? 0.35 : 0.75);
      items[index] = looseToy(index, target.x, target.y + offset, target.vx, vy, rise);
      if (items[index].strip === "RestingA") items[index].strip = "DroppedA";
    } else if (spec.speed) {
      const speed = spec.speed;
      items[index] = looseToy(index, item.x, item.y, item.x > 200 ? -speed : speed, item.y > 230 ? -4 : 4,
        spec.rise);
      if (index === 7) items[index].strip = "Blown";
    } else if (index === 8) {
      item.strip = "UsedA";
      item.frame = 0;
    }
    notice(items[index]);
  }
  function mouth() {
    const [mx, my] = view.points[actor.tongue];
    return { x: x + mx * fit, y: y + (my - ground) * fit };
  }
  function grabToy(index, event, element) {
    if (paused || hand || drag || !event.isPrimary || action === "drop") return;
    element.setPointerCapture(event.pointerId);
    cursor.grab();
    leaveToy();
    drag = { index, milk: index === 2, id: event.pointerId, frame: 0, ...point(event),
      start: point(event), at: event.timeStamp, vx: 0, vy: 0, original: items[index] };
    items[index] = null;
    change("idle");
  }
  function moveToy(event) {
    if (!drag || event.pointerId !== drag.id) return;
    const p = point(event), dt = Math.max(16, event.timeStamp - drag.at);
    if (Math.hypot(p.x - drag.start.x, p.y - drag.start.y) > 4) drag.moved = true;
    const mix = dt / (dt + 16), dx = p.x - drag.x, dy = p.y - drag.y;
    // Limit the speed along the gesture, keeping the release angle intact.
    const limit = drag.index === 6 ? 45 : 18;
    const scale = Math.min(50 / dt, limit / Math.hypot(dx, dy));
    drag.vx += (dx * scale - drag.vx) * mix;
    drag.vy += (dy * scale - drag.vy) * mix;
    Object.assign(drag, p, { at: event.timeStamp });
  }
  function releaseToy(event) {
    if (!drag || event.pointerId !== drag.id) return;
    if (event.type === "pointerup") {
      const p = point(event);
      if (Math.hypot(p.x - drag.x, p.y - drag.y) > 1) moveToy(event);
    }
    const held = drag;
    drag = null;
    if (event.type !== "pointerup") {
      cursor.reset();
      items[held.index] = held.original;
      change("idle");
      return;
    }
    cursor.release();
    const momentum = clamp((90 - (event.timeStamp - held.at)) / 60, 0, 1);
    held.vx *= momentum;
    held.vy *= momentum;
    if (!held.moved && !held.fed) {
      items[held.index] = held.original;
      offer(held.index);
    } else if (held.fed) {
      if (action === "drink" && species === "cat") {
        toy = items[2] = looseToy(2, held.x, y);
        toy.side = held.side;
        change("nurse");
      } else {
        items[2] = looseToy(2, held.x, held.y + (bottle.image.height - bottle.grip) * fit);
        change("idle");
      }
    } else offer(held.index, held);
  }
  function feed() {
    // Plan 94 offers the nipple every fifth tick. State 67 measures
    // the hand from the animated drink ball while the pet is latched.
    const tip = mouth();
    const distance = nativeMouthDistance({ x: Math.round((tip.x - drag.x) / fit),
      y: Math.round((tip.y - drag.y) / fit) }, { x: 0, y: 0 });
    if ((action === "drink" || action === "pull") && distance > 100) change("idle");
    else if (action === "drink" && distance > 75) change("pull");
    else if ((action === "idle" || action === "walk") && tick % 5 === 0 && distance < bottle.grip - bottle.tip + 20) {
      drag.fed = true;
      drag.side = drag.x < tip.x ? -1 : 1;
      change("drink");
    }
  }
  function pause() {
    if (drag) releaseToy({ pointerId: drag.id });
    release();
    cursor.reset();
    paused = !paused;
    pauseButton.textContent = paused ? "▶" : "Ⅱ";
    label(pauseButton, paused ? "Resume" : "Pause");
    if (paused) cancelAnimationFrame(animation);
    else {
      previous = undefined;
      animation = requestAnimationFrame(frame);
    }
  }
  function label(button, text) {
    button.title = text;
    button.setAttribute("aria-label", text);
  }
  let pauseButton;
  for (const [index, { title }] of [...playerToys, { title: "Pause" }].entries()) {
    if (index < playerToys.length && !icons[index]) continue;
    const button = document.createElement("button");
    button.type = "button";
    label(button, title);
    Object.assign(button.style, { position: "absolute", padding: "0", minWidth: "0", boxShadow: "none", cursor: "inherit",
      borderRadius: "4px", touchAction: "none", pointerEvents: "auto" });
    if (index === playerToys.length) {
      pauseButton = button;
      Object.assign(button.style, { background: "linear-gradient(white, #e4e2d6)", border: "1px solid #636d80",
        color: "#11489a", font: "bold 16px sans-serif", width: "30px", height: "30px",
        right: "2%", top: "2%", boxShadow: "1px 2px 3px #0d36733d" });
      button.textContent = "Ⅱ";
      button.onclick = pause;
    } else {
      // Keep keyboard focus and the touch target over the actual toy.
      Object.assign(button.style, { width: "10%", height: "10%", transform: "translate(-50%, -50%)",
        background: "transparent", border: "none" });
      button.onpointerdown = event => grabToy(index, event, button);
      button.onpointermove = moveToy;
      button.onpointercancel = button.onlostpointercapture = button.onpointerup = releaseToy;
      button.onclick = event => {
        if (!paused && !hand && !drag && event.detail === 0) offer(index);
      };
    }
    buttons[index] = button;
    bar.append(button);
  }
  function lift() {
    leaveToy();
    swing = { mode: "idle", forceTarget: false, target: 0, value: 0, previousValue: 0,
      min: -20, max: 20, fudgeMode: 2 };
    hand.origin = hand.ground = floor(y);
    hand.yaws = walkYaws(yaw, 0, clips.carry.entry + 1);
    change("carry");
    cursor.lift();
    bar.style.visibility = "hidden";
  }

  // State 9 holds the top of logical ball 2 under the original cursor
  // hotspot. Only the shadow and eventual landing use the walking limits.
  function followHand() {
    const [sx] = view.points[actor.scruff];
    x = clamp(hand.x - sx * fit, -view.left * fit, 400 - view.right * fit);
    const top = clamp(hand.y - view.gripY * fit, -view.top * fit, 400 - view.bottom * fit);
    y = top + ground * fit;
    hand.ground = Math.max(floor(hand.origin + hand.y - hand.startY), Math.min(384, top + view.bottom * fit + 12));
    hand.gripX = x + sx * fit;
    hand.gripY = top + view.gripY * fit;
  }
  function release(event) {
    if (!hand || (event && event.pointerId !== hand.id)) return;
    const lifted = action === "carry";
    if (lifted) {
      if (event?.type === "pointerup") Object.assign(hand, point(event));
      if (dirty) pose();
      followHand();
      const clip = clips.carry, index = frameIndex();
      const quick = index < clip.entry;
      landing = { quick, start: quick ? index : clip.exit, x, y, floor: hand.ground,
        ticks: quick ? index + 1 : clip.count - clip.exit, yaws: hand.yaws, pitch: swing.value };
      change("drop");
    }
    hand = null;
    if (event?.type === "pointerup" && (petting || lifted)) cursor.release();
    else cursor.reset();
    bar.style.visibility = "";
  }
  function overPet(p) {
    return actor.hit((p.x - x) / fit + view.anchor, (p.y - y) / fit + ground + view.baseline);
  }
  stage.onpointermove = event => {
    if (!event.isPrimary || paused) return;
    if (drag) return moveToy(event);
    const p = point(event);
    pointer = p;
    if (!hand) {
      curiosity = 60;
      return;
    }
    if (event.pointerId !== hand.id) return;
    const distance = Math.hypot(p.x - hand.x, p.y - hand.y);
    if (Math.hypot(event.clientX - hand.cx, event.clientY - hand.cy) > 10) hand.still = false;
    if (action !== "carry" && !hand.still) {
      if (pickup && (hand.startY - p.y > 24 || p.y > y + 16 || Math.abs(p.x - x) > margin)) lift();
      else if (petting) {
        hand.stroke += distance;
        if (hand.stroke >= 10) {
          hand.stroke = 0;
          hand.rubbing = 10;
          if (action === "idle") pet();
        }
      }
    }
    Object.assign(hand, p);
  };
  stage.onpointerleave = () => { pointer = null; };
  stage.oncontextmenu = event => event.preventDefault();
  stage.onpointerup = stage.onpointercancel = stage.onlostpointercapture = event => drag ? releaseToy(event) : release(event);
  stage.onblur = () => release();
  stage.onpointerdown = event => {
    if (paused || hand || drag || !event.isPrimary) return;
    const p = point(event);
    const item = items.findLast(item => item && (!behind(item) || !overPet(p)) &&
      hitsToy(item, p));
    if (item && event.button === 0) return grabToy(item.index, event, stage);
    if (overPet(p)) {
      if (!pickup && (!petting || event.button === 2)) return;
      stage.setPointerCapture(event.pointerId);
      hand = { id: event.pointerId, ...p, cx: event.clientX, cy: event.clientY, startY: p.y,
        still: true, held: 0, stroke: 0, rubbing: 0 };
      if (event.button === 2) lift();
      else if (petting) {
        cursor.pet();
        pet();
      }
    } else if (event.button === 2) return;
    else {
      leaveToy();
      cursor.call();
      walk(p.x, p.y);
    }
  };
  stage.onkeydown = event => {
    if (paused || hand || drag) return;
    if (petting && (event.key === " " || event.key === "Enter")) pet();
    else if (event.key.startsWith("Arrow")) {
      leaveToy();
      walk(x + (event.key === "ArrowRight" ? 80 : event.key === "ArrowLeft" ? -80 : 0),
        y + (event.key === "ArrowDown" ? 50 : event.key === "ArrowUp" ? -50 : 0));
    } else return;
    event.preventDefault();
  };

  function frameIndex() {
    const clip = clips[action];
    if (action === "carry") return tick < clip.entry ? tick : clip.entry + (tick - clip.entry) % (clip.exit - clip.entry);
    if (action === "drop") return landing.start + (landing.quick ? -tick : tick);
    if (action === "walk") return route.frames[Math.min(tick, route.frames.length - 1)];
    if (action === "drink" || action === "nurse") {
      const lift = action === "nurse" ? 15 : species === "cat" ? 8 : 6;
      const length = action === "nurse" ? 12 : 8;
      if (!drag && tick >= lift + 2 * length) return tick - 2 * length;
      if (tick >= lift) return lift + (tick - lift) % length;
    }
    return tick % clip.count;
  }
  function pose() {
    let lead = 0, watch = null, pitch = 0;
    const index = frameIndex(), turning = action.startsWith("turn");
    if (turning) {
      yaw = turn.yaws[index];
      lead = normalizePetzAngle(turn.yaws.at(-1) - yaw);
    } else if (action === "walk") {
      yaw = route.yaws[Math.min(tick, route.yaws.length - 1)];
      lead = normalizePetzAngle(route.yaws[Math.min(tick + 4, route.yaws.length - 1)] - yaw);
      const target = drag ?? (toy?.held ? null : toy);
      if (target) {
        const direction = headingTo(target.x - x, target.y - y);
        lead = clamp(normalizePetzAngle(direction - yaw), -26, 26);
        watch = { y: clamp((target.y - (target.height ?? 0) - y + 40) * 0.25, -22, 22) };
      }
    } else if (action === "carry") {
      yaw = hand.yaws[Math.min(tick, hand.yaws.length - 1)];
      const input = setNativeFudgerSwing(swing, -Math.round(hand.x), false, 147, 0.2);
      swing = stepNativeFudger(input, swing.value).state;
      pitch = swing.value;
    } else if (action === "drop") {
      if (landing.quick) yaw = landing.yaws[index];
      pitch = Math.round(landing.pitch * (1 - tick / landing.ticks));
    } else if (action === "idle") {
      const attention = drag ?? toy ?? (curiosity > 0 ? pointer : null);
      if (attention) {
        const [nx, ny] = view.points[actor.scruff];
        watch = {
          x: clamp((attention.x - x - nx * fit) * 0.5, -86, 86),
          y: clamp((attention.y - (attention.height ?? 0) - y + (ground - ny) * fit) * 0.3, -32, 32),
        };
      }
    } else if (action === "pet") lead = -yaw;
    view = actor.pose(action === "drop" ? "carry" : action, index, yaw, pitch, watch, lead);
    if (turning) x = within(turn.foot - view.points[turn.pivot][0] * fit);
    dirty = false;
  }
  function step() {
    tick++;
    curiosity = Math.max(0, curiosity - 1);
    if (petting && hand && action !== "carry" && !cursor.busy) {
      cursor.stroke(actor.contact((hand.x - x) / fit, (hand.y - y) / fit + ground));
    } else cursor.step();
    if (hand) {
      hand.held++;
      hand.rubbing--;
      if (pickup && action !== "carry" && hand.still && hand.held >= 10) lift();
    }
    if (drag) drag.frame++;
    for (const item of items) if (item) item.step(icons[item.index].strips);
    if (yarn) {
      if (drag?.index === 1) yarn.step(drag.x, drag.y);
      else yarn.step(items[1].x, items[1].y - 16 - items[1].height);
    }
    if (drag?.milk) feed();
    if (action === "drop") {
      if (tick >= landing.ticks) {
        x = within(landing.x);
        y = landing.floor;
        change("idle");
      }
    } else if (action.startsWith("turn")) {
      if (tick >= turn.yaws.length) turn.next();
    } else if (action === "walk") {
      if (tick >= route.frames.length - 1) {
        x = route.x + route.dx;
        y = route.y + route.dy;
        energy = Math.max(0, energy - 0.35);
        arrive();
      }
    } else if (action === "idle") {
      if (drag && tick >= 10 && Math.hypot(drag.x - x, drag.y - y + 40) > 115) {
        walk(drag.x - Math.sign(drag.x - x) * 55, drag.y + 38);
      } else if (!drag && !hand) {
        if (toy?.flying && !toy.returning) return;
        if (toy && tick >= 5 && !(toy.milk && toy.speed)) pursue();
        else if (tick >= 24 && Math.abs(yaw) > 80) face(x > 200 ? 32 : -32, () => change("idle"));
        else if (tick >= wait) chooseActivity();
      }
    } else if (action !== "carry") {
      const clip = clips[action];
      if (action === "drink" && drag) return;
      if (tick === clip.contact) {
        if (action !== "give") {
          const reach = x + toy.side * clip.reach * fit;
          const tolerance = sizes[toy.index][0] / 2 + (action === "play" ? 12 : 30) * fit;
          if (Math.abs(toy.x - reach) > tolerance || Math.abs(toy.y - toy.height - y) > tolerance) {
            if (!toy.speed) toy = null;
            return change("idle");
          }
        }
        if (action === "play") {
          const spec = playerToys[toy.index], speed = spec.bounce ? 9 : 7;
          toy = items[toy.index] = looseToy(toy.index, toy.x, toy.y, toy.side * speed,
            Math.round(Math.random() * 5 - 2.5), spec.rise ? 6 : 0);
          if (toy.index === 7) toy.strip = "Blown";
        } else if (action === "fetch" || action === "chew") {
          if (species === "dog") {
            toy = items[toy.index] = { ...looseToy(toy.index, toy.x, toy.y), held: true, home: toy.home };
          }
          if (toy.index === 8) {
            toy.strip = "UsedA";
            toy.frame = 0;
          }
        } else if (action === "give") {
          toy = items[toy.index] = looseToy(toy.index, x + toy.side * clip.reach * fit, y, toy.side * 2);
        }
      }
      const extra = action === "drink" ? 16 : action === "nurse" ? 24 : action === "pet" && species === "dog" ? clip.count : 0;
      if (tick >= clip.count + extra) {
        if (action === "pet" && hand?.rubbing > 0) change("pet");
        else if (action === "play" && energy > 0.3 && Math.random() < 0.65) notice(toy);
        else if (toy?.held) {
          toy.side = toy.home < x ? -1 : 1;
          walk(toy.home, floor(y + 40));
        } else {
          if (action === "play" || action === "give") energy = 0.15;
          if (action === "drink" || action === "nurse") energy = 0.9;
          toy = null;
          change("idle");
        }
      }
    }
  }
  function place() {
    const time = tick + remainder / 50;
    if (action === "carry") followHand();
    else if (action === "drop") {
      const t = Math.min(1, 2 * time / landing.ticks);
      x = landing.x + (within(landing.x) - landing.x) * t;
      y = landing.y + (landing.floor - landing.y) * t * t;
    } else if (action === "walk") {
      const i = Math.min(route.progress.length - 1, Math.floor(time));
      const a = route.progress[i], b = route.progress[i + 1] ?? a;
      const fraction = a + (b - a) * (time - i);
      x = route.x + fraction * route.dx;
      y = route.y + fraction * route.dy;
    }
  }
  function drawToy(item, tx, ty, angle) {
    const icon = icons[item.index];
    const { image, size, strips, bounds } = icon;
    let frame, rect;
    if (strips) {
      const held = item === drag || (item.held && item.strip !== "UsedA");
      frame = held ? strips.GrabbedA[Math.min(item.frame, strips.GrabbedA.length - 1)] : strips[item.strip][item.frame];
      if (bounds) {
        // The original strips include movement within the frame. Keep the
        // interactive target on the visible sprite as it rises or flutters.
        rect = bounds[frame];
        const [left, top, w, h] = rect;
        if (!held) {
          const [rx, ry, rw, rh] = bounds[item.flying ? strips.GrabbedA[0] : strips.RestingA[0]];
          tx += left - rx + (w - rw) / 2;
          ty += (top - ry + (h - rh) / 2) * (item.strip === "DroppedA" ? item.fallScale ?? 1 : 1);
        }
        if (!item.flying) {
          tx = clamp(tx, w / 2, 400 - w / 2);
          ty = clamp(ty, h / 2, 400 - h / 2);
        }
      }
    }
    item.screenX = tx;
    item.screenY = ty;
    item.screenWidth = rect?.[2] ?? sizes[item.index][0];
    item.screenHeight = rect?.[3] ?? sizes[item.index][1];
    const button = buttons[item.index];
    button.hidden = false;
    button.style.left = tx / 4 + "%";
    button.style.top = ty / 4 + "%";
    button.style.pointerEvents = behind(item) ? "none" : "auto";
    if (item.index === 1) yarn.draw(ctx, tx, ty);
    if (item.milk) {
      item.angle = angle;
      ctx.save();
      ctx.translate(tx, ty);
      ctx.rotate(angle);
      ctx.scale(fit, fit);
      const attached = action === "drink" || action === "pull" || action === "nurse";
      const { width, image } = icon;
      ctx.drawImage(image, attached ? width : 0, 0, width, image.height,
        -width / 2, -image.height / 2, width, image.height);
      ctx.restore();
    } else if (!strips) {
      ctx.save();
      ctx.translate(tx, ty);
      ctx.rotate(item.angle ?? 0);
      ctx.drawImage(image, -icon.width / 2, -icon.height / 2);
      ctx.restore();
    } else {
      const width = size ?? icon.width, height = size ?? icon.height;
      const [left, top, w, h] = rect ?? [0, 0, size, size];
      const columns = image.width / width;
      ctx.drawImage(image, frame % columns * width + left, Math.floor(frame / columns) * height + top,
        w, h, tx - w / 2, ty - h / 2, w, h);
    }
  }
  function hitsToy(item, p) {
    if (item.outside) return false;
    const dx = p.x - item.screenX, dy = p.y - item.screenY;
    if (icons[item.index].size) return Math.hypot(dx, dy) < Math.max(23, item.screenWidth / 2 + 4);
    const sin = Math.sin(item.angle), cos = Math.cos(item.angle);
    return Math.abs(dx * cos + dy * sin) <= item.screenWidth / 2 + 5 &&
      Math.abs(dy * cos - dx * sin) <= item.screenHeight / 2 + 5;
  }
  function behind(item) {
    return item !== drag && !item.flying && !(item === toy && (item.held || action === "drink" || action === "nurse")) &&
      item.y < y - 8;
  }
  function drawBottle(item) {
    const tip = mouth(), half = bottle.image.height * fit / 2;
    const spout = half - bottle.tip * fit;
    if (item === drag) {
      const attached = action === "drink" || action === "pull";
      // Keep the base outside the muzzle as it reaches past the hand.
      const dx = attached ? drag.side * Math.max(half, drag.side * (drag.x - tip.x)) : drag.x - tip.x;
      const angle = Math.atan2(-dx, drag.y - tip.y);
      const length = attached ? spout : half - bottle.grip * fit;
      const base = attached ? tip : drag;
      drawToy(item, base.x - length * Math.sin(angle), base.y + length * Math.cos(angle), angle);
      return;
    }
    const drinking = item === toy && (action === "drink" || action === "nurse");
    const i = frameIndex();
    const lift = drinking ? Math.min(1, action === "nurse" ? 1 : i / 5, (clips[action].count - 1 - i) / 5) : 0;
    const angle = drinking ? -item.side * 2.2 * lift : 0;
    const { tx, ty, height } = position(item);
    if (!lift) toyShadow(tx, ty, bottle.width * fit / 2, height);
    drawToy(item, tx + (tip.x - tx - spout * Math.sin(angle)) * lift,
      (ty - height - half) * (1 - lift) + (tip.y + spout * Math.cos(angle)) * lift, angle);
  }
  function toyShadow(tx, ty, radius, height) {
    ctx.fillStyle = height > 10 ? "#24331f1a" : "#24331f33";
    ctx.beginPath();
    ctx.ellipse(tx, ty - 1, radius * 0.85, radius * 0.24, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  function position(item) {
    const next = item.predict(1), t = remainder / 50;
    if (next.outside || item.flying && next.landed) return { tx: item.x, ty: item.y, height: item.height };
    return { tx: item.x + (next.x - item.x) * t, ty: item.y + (next.y - item.y) * t,
      height: item.height + (next.height - item.height) * t };
  }
  function drawItem(item) {
    if (item.milk) return drawBottle(item);
    if (item.outside) {
      buttons[item.index].hidden = true;
      return;
    }
    const [width, size] = sizes[item.index];
    if (item === toy && item.held) {
      const [mx, my] = view.points[actor.mouth];
      return drawToy(item, x + mx * fit, y + (my - ground) * fit);
    }
    const { tx, ty, height } = position(item);
    if (!item.flying) toyShadow(tx, ty, width / 2, height);
    drawToy(item, tx, ty - size / 2 - height);
  }
  function frame(now) {
    remainder += Math.min(150, now - (previous ?? now));
    previous = now;
    // High-refresh screens can request many identical frames per game
    // tick. Only interpolate movement between poses. Input draws at once.
    const moving = action === "walk" || action === "drop" || items.some(item => item?.speed);
    if (!dirty && remainder < 50 && !hand && !drag && !drewDrag && (!moving || now - presented < 15)) {
      animation = requestAnimationFrame(frame);
      return;
    }
    presented = now;
    drewDrag = !!drag;
    if (dirty) {
      remainder = 0;
      pose();
    }
    if (remainder >= 50) {
      // Preserve 20 Hz logic on slower devices. Only rasterize the pose
      // that will actually be presented on this display refresh.
      while (remainder >= 50) {
        remainder -= 50;
        step();
      }
      pose();
    }
    place();
    ctx.clearRect(0, 0, 400, 400);
    ctx.imageSmoothingEnabled = true;
    if (scene) ctx.drawImage(scene, 0, 0, 400, 400);
    ctx.imageSmoothingEnabled = false;

    for (const item of items) if (item && behind(item)) drawItem(item);
    const feet = y + (view.bottom - ground) * fit;
    const floorY = action === "carry" ? Math.max(hand.ground, feet + 10) :
      action === "drop" ? Math.max(landing.floor, feet) : y;
    ctx.fillStyle = "#24331f30";
    ctx.beginPath();
    ctx.ellipse(x + (view.left + view.right) * fit / 2, floorY + 3,
      Math.max(35, (view.right - view.left - 10) * 0.45) * fit, 13 * fit, 0, 0, Math.PI * 2);
    ctx.fill();
    const top = y - ground * fit;
    ctx.drawImage(view.image, x - view.anchor * fit, top - view.baseline * fit,
      view.image.width * fit, view.image.height * fit);
    for (const item of items) if (item && !behind(item)) drawItem(item);
    if (action === "carry") {
      const grip = cursor.frame;
      ctx.drawImage(grip.image, hand.gripX - grip.hotspotX, hand.gripY - grip.hotspotY);
    }
    if (drag?.milk) drawBottle(drag);
    else if (drag) drawToy(drag, drag.x, drag.y, 0);
    animation = requestAnimationFrame(frame);
  }
  frame(performance.now());
  return () => {
    cancelAnimationFrame(animation);
    actor.dispose();
    for (const icon of icons) icon?.image.close();
    scene?.close();
    root.style.cursor = "";
    for (const cursor of cursors) URL.revokeObjectURL(cursor.url);
    root.replaceChildren();
  };
}
