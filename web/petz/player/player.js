import { createPlayerActor } from "./scene.js";
import { headingTo, turnPlan, walkYaws } from "./heading.js";
import { normalizePetzAngle, setNativeFudgerSwing, stepNativeFudger } from "../motion.js";

function bytes(data) {
  const raw = atob(data), out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

function decode(url) {
  const [header, data] = url.split(",");
  return createImageBitmap(new Blob([bytes(data)], { type: header.slice(5, -7) }));
}

// This module runs both on the generator page and inside the offline widget.
// Only the interactive drawing passes and controllers travel with the player.
export async function play(root, { data, toys, wallpaper, hand: cursor }) {
  const stream = new Blob([bytes(data)]).stream().pipeThrough(new DecompressionStream("gzip"));
  const actor = createPlayerActor(await new Response(stream).json());
  const glove = await decode(cursor.image);
  const icons = await Promise.all(toys.map(decode));
  const scene = wallpaper && await decode(wallpaper);
  return mountPlayer(root, actor, { glove, icons, scene, cursor });
}

export function mountPlayer(root, actor, { glove, icons, scene, cursor }) {
  const { clips, fit, margin, species } = actor;
  const stage = document.createElement("canvas");
  stage.width = stage.height = 800;
  stage.tabIndex = 0;
  stage.setAttribute("aria-label", "Stroke the pet or tap the ground to call it. Hold still on the pet or right-drag to lift. Arrow keys move and Space pets.");
  stage.title = "Rub to pet • Hold still or right-drag to lift • Tap the ground to call";
  Object.assign(stage.style, { display: "block", width: "100%", touchAction: "none", cursor: "pointer" });
  // Keep the stage on the same software drawing path as the pet pixels.
  const ctx = stage.getContext("2d", { willReadFrequently: true });
  ctx.scale(2, 2);
  const bar = document.createElement("div");
  Object.assign(bar.style, { display: "flex", position: "absolute", bottom: "3%", left: "50%",
    transform: "translateX(-50%)", gap: "4px", padding: "5px", background: "#ece9d8",
    border: "2px outset #f9f7ed", borderRadius: "3px", boxShadow: "1px 2px 3px #0d36733d" });
  Object.assign(root.style, { position: "relative", background: "linear-gradient(#b7d7fe, #f2f8ff)" });
  root.replaceChildren(stage, bar);

  const clamp = (x, min, max) => Math.max(min, Math.min(max, x));
  const within = x => clamp(x, margin, 400 - margin);
  const floor = y => clamp(y, 193, 314);
  const buttons = [];
  let x = 200, y = 265, yaw = -32, action = "idle", tick = 0;
  let route, turn, toy, drag, pointer, paused = false, previous, animation;
  let wait = 56, energy = 0.4, curiosity = 0;
  let hand, landing, swing, dirty = true, remainder = 0;
  let presented, drewDrag = false;
  let view = actor.pose("idle", 0, yaw, 0, null, -yaw);
  const ground = view.bottom;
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
    face(-64 * toy.side, () => change(toy.milk ? "drink" : "play"));
  }
  function chooseActivity() {
    if (pointer && curiosity > 0 && Math.abs(pointer.x - x) > 55 && Math.random() < 0.7) {
      curiosity = 0;
      walk(pointer.x, pointer.y + 36);
    } else if (Math.random() > energy) {
      energy = 1;
      change("rest");
    } else {
      const target = x > 200 ? margin + Math.random() * 75 : 400 - margin - Math.random() * 75;
      walk(target, 211 + Math.random() * 98);
    }
  }
  function walk(tx, ty) {
    tx = within(tx);
    ty = floor(ty);
    const target = headingTo(tx - x, ty - y);
    function start() {
      const dx = tx - x, dy = ty - y, length = Math.hypot(dx, dy);
      if (length < 4) return arrive();
      const { frames, progress } = walkFrames(clips.walk, length / fit);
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
    toy = null;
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
  function offer(index, target) {
    const milk = index === 2;
    const tx = clamp(target?.x ?? (x > 200 ? 80 : 320), 25, 375);
    const ty = floor(target?.y ?? 240 + Math.random() * 65);
    const sign = tx < x ? -1 : 1;
    const pose = clips[milk ? "drink" : "play"];
    const reach = (pose.reach * fit + (milk ? 0 : 9)) * sign;
    const goal = within(clamp(tx - reach, 23 - reach, 377 - reach));
    toy = { index, x: goal + reach, y: ty, time: 0, milk, side: sign,
      from: target ? tx : 200, flight: milk || target ? 0 : index === 0 ? 0.7 : 1 };
    walk(goal, ty);
  }
  function pause() {
    release();
    paused = !paused;
    buttons[3].textContent = paused ? "▶" : "Ⅱ";
    label(buttons[3], paused ? "Resume" : "Pause");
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
  for (const [index, title] of ["Throw the rubber star ball", "Roll the yarn ball", "Offer milk", "Pause"].entries()) {
    const button = document.createElement("button");
    button.type = "button";
    label(button, title);
    Object.assign(button.style, { background: "linear-gradient(white, #e4e2d6)", border: "1px solid #636d80", padding: "0", borderRadius: "4px",
      color: "#11489a", display: "grid", placeItems: "center", font: "bold 18px sans-serif",
      cursor: "pointer", minWidth: "0", width: "42px", height: "42px", touchAction: "none" });
    if (index === 3) {
      button.textContent = "Ⅱ";
      button.onclick = pause;
    } else {
      const icon = document.createElement("canvas");
      icon.width = icon.height = 40;
      icon.getContext("2d").drawImage(icons[index], 20 - icons[index].width / 2, 20 - icons[index].height / 2);
      button.append(icon);
      button.onpointerdown = event => {
        if (paused || hand || !event.isPrimary) return;
        button.setPointerCapture(event.pointerId);
        drag = { index, ...point(event) };
      };
      button.onpointermove = event => {
        if (drag && button.hasPointerCapture(event.pointerId)) Object.assign(drag, point(event));
      };
      button.onpointercancel = () => { drag = null; };
      button.onpointerup = event => {
        if (!drag) return;
        const p = point(event);
        drag = null;
        if (!paused) offer(index, p.y < 330 ? p : null);
      };
      button.onclick = event => { if (!paused && !hand && event.detail === 0) offer(index); };
    }
    button.onpointerenter = () => { button.style.boxShadow = "inset 0 0 0 2px #ffc75f"; };
    button.onpointerleave = () => { button.style.boxShadow = "none"; };
    buttons.push(button);
    bar.append(button);
  }
  function lift() {
    toy = null;
    swing = { mode: "idle", forceTarget: false, target: 0, value: 0, previousValue: 0,
      min: -20, max: 20, fudgeMode: 2 };
    hand.origin = hand.ground = floor(y);
    hand.yaws = walkYaws(yaw, 0, clips.carry.entry + 1);
    change("carry");
    stage.style.cursor = "none";
    bar.style.visibility = "hidden";
  }

  // State 9 holds the top of logical ball 2 under the original cursor
  // hotspot. Only the shadow and eventual landing use the walking limits.
  function followHand() {
    const [sx] = view.points[actor.scruff];
    x = clamp(hand.x - sx * fit, -view.left * fit, 400 - view.right * fit);
    const top = clamp(hand.y - view.gripY * fit, -view.top * fit, 400 - view.bottom * fit);
    y = top + ground * fit;
    hand.ground = Math.max(floor(hand.origin + hand.y - hand.startY), Math.min(314, top + view.bottom * fit + 12));
    hand.gripX = x + sx * fit;
    hand.gripY = top + view.gripY * fit;
  }
  function release(event) {
    if (!hand || (event && event.pointerId !== hand.id)) return;
    if (action === "carry") {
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
    stage.style.cursor = "pointer";
    bar.style.visibility = "";
  }
  function overPet(p) {
    return actor.hit((p.x - x) / fit + view.anchor, (p.y - y) / fit + ground + view.baseline);
  }
  stage.onpointermove = event => {
    if (!event.isPrimary || paused) return;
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
      if (hand.startY - p.y > 24 || p.y > y + 16 || Math.abs(p.x - x) > margin) lift();
      else {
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
  stage.onpointerup = stage.onpointercancel = stage.onlostpointercapture = release;
  stage.onblur = () => release();
  stage.onpointerdown = event => {
    if (paused || hand || !event.isPrimary) return;
    const p = point(event);
    if (overPet(p)) {
      stage.setPointerCapture(event.pointerId);
      hand = { id: event.pointerId, ...p, cx: event.clientX, cy: event.clientY, startY: p.y,
        still: true, held: 0, stroke: 0, rubbing: 0 };
      if (event.button === 2) lift();
      else pet();
    } else if (event.button === 2) return;
    else if (toy && Math.hypot(toy.x - p.x, toy.y - 15 - p.y) < 30) offer(toy.index);
    else {
      toy = null;
      walk(p.x, p.y);
    }
  };
  stage.onkeydown = event => {
    if (paused || hand) return;
    if (event.key === " " || event.key === "Enter") pet();
    else if (event.key.startsWith("Arrow")) {
      toy = null;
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
    if (action === "drink") {
      const lift = species === "cat" ? 8 : 6;
      if (tick >= lift + 32) return tick - 32;
      if (tick >= lift) return lift + (tick - lift) % 8;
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
    } else if (action === "carry") {
      yaw = hand.yaws[Math.min(tick, hand.yaws.length - 1)];
      const input = setNativeFudgerSwing(swing, -Math.round(hand.x), false, 147, 0.2);
      swing = stepNativeFudger(input, swing.value).state;
      pitch = swing.value;
    } else if (action === "drop") {
      if (landing.quick) yaw = landing.yaws[index];
      pitch = Math.round(landing.pitch * (1 - tick / landing.ticks));
    } else if (action === "idle") {
      const attention = drag ?? (curiosity > 0 ? pointer : null);
      if (attention) {
        const [nx, ny] = view.points[actor.scruff];
        watch = {
          x: Math.round(clamp((attention.x - x - nx * fit) * 0.5, -86, 86)),
          y: Math.round(clamp((attention.y - y + (ground - ny) * fit) * 0.3, -32, 32)),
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
    if (hand) {
      hand.held++;
      hand.rubbing--;
      if (action !== "carry" && hand.still && hand.held >= 10) lift();
    }
    if (toy) toy.time += 0.05;
    if (action === "drop") {
      if (tick >= landing.ticks) {
        x = within(landing.x);
        y = landing.floor;
        change("idle");
      }
    } else if (action.startsWith("turn")) {
      if (tick >= turn.yaws.length) turn.next();
    } else if (action === "walk") {
      if (tick >= route.frames.length - 1 && (!toy || toy.time >= toy.flight)) {
        x = route.x + route.dx;
        y = route.y + route.dy;
        energy = Math.max(0, energy - 0.35);
        arrive();
      }
    } else if (action === "idle") {
      if (!drag && !hand) {
        if (tick >= 24 && Math.abs(yaw) > 80) face(x > 200 ? 32 : -32, () => change("idle"));
        else if (tick >= wait) chooseActivity();
      }
    } else if (action !== "carry") {
      const clip = clips[action];
      if (action === "play" && !toy.hit) {
        if (toy.time < toy.flight) tick = 0;
        if (tick === clip.contact) {
          toy.from = toy.x;
          toy.x = toy.side < 0 ? -24 : 424;
          toy.time = 0;
          toy.flight = Math.min(0.6, Math.abs(toy.x - toy.from) / 240);
          toy.hit = true;
        }
      }
      const extra = action === "drink" ? 32 : action === "pet" && species === "dog" ? clip.count : 0;
      if (tick >= clip.count + extra) {
        if (action === "pet" && hand?.rubbing > 0) change("pet");
        else {
          if (action === "play") energy = 0.15;
          if (action === "drink") energy = 0.9;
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
    ctx.save();
    ctx.translate(tx, ty);
    ctx.rotate(angle);
    if (item.milk) ctx.scale(fit, fit);
    ctx.drawImage(icon, -icon.width / 2, -icon.height / 2);
    ctx.restore();
  }
  function frame(now) {
    remainder += Math.min(150, now - (previous ?? now));
    previous = now;
    // High-refresh screens can request many identical frames per game
    // tick. Only interpolate movement between poses. Input draws at once.
    const moving = action === "walk" || action === "drop" || (toy && toy.time < toy.flight);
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
    if (action === "carry") {
      ctx.drawImage(glove, hand.gripX - cursor.hotspotX, hand.gripY - cursor.hotspotY);
    }
    if (action === "pet") {
      ctx.fillStyle = "#c94057";
      ctx.font = "26px sans-serif";
      ctx.fillText("♥", (hand?.rubbing > 0 ? hand.x : x) - 8, top + view.top * fit - 6 - 5 * Math.sin(tick / 4));
    }
    if (toy?.milk) {
      const [mx, my] = view.points[actor.tongue];
      const i = frameIndex();
      const lift = action === "drink" ? Math.min(1, i / 5, (clips.drink.count - 1 - i) / 5) : 0;
      const angle = -toy.side * 2.2 * lift;
      const bottle = (icons[2].height / 2 + 2) * fit;
      drawToy(toy, toy.x + (x + mx * fit - toy.x - bottle * Math.sin(angle)) * lift,
        (toy.y - bottle) * (1 - lift) + (top + my * fit + bottle * Math.cos(angle)) * lift, angle);
    } else if (toy) {
      const t = toy.flight ? Math.min(1, (toy.time + remainder / 1000) / toy.flight) : 1;
      const bounce = toy.index === 0 ? Math.abs(Math.sin(t * Math.PI * 2)) * (toy.hit ? 50 : 110) * (1 - t) : 0;
      drawToy(toy, toy.from + (toy.x - toy.from) * t, toy.y - 16 - bounce, t * (toy.x - toy.from) / 17);
    }
    if (drag) drawToy(drag, drag.x, drag.y, 0);
    animation = requestAnimationFrame(frame);
  }
  frame(performance.now());
  return () => {
    cancelAnimationFrame(animation);
    actor.dispose();
    for (const image of [...icons, scene, glove]) image?.close();
    root.replaceChildren();
  };
}
