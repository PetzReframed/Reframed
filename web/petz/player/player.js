// This function runs unchanged in the preview and in the standalone HTML.
// Keep it independent of the generator, its imports and the saved pet.
export async function play(root, { clips, toys, wallpaper }) {
  async function decode(url) {
    const [header, data] = url.split(",");
    const raw = atob(data);
    const bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    return createImageBitmap(new Blob([bytes], { type: header.slice(5, -7) }));
  }

  const sheets = {};
  for (const [key, clip] of Object.entries(clips)) sheets[key] = await decode(clip.image);
  const icons = await Promise.all(toys.map(decode));
  const scene = wallpaper && await decode(wallpaper);
  const stage = document.createElement("canvas");
  stage.width = stage.height = 800;
  stage.tabIndex = 0;
  stage.setAttribute("aria-label", "Stroke the pet or tap the ground to call it. Hold still on the pet or right-drag to lift. Arrow keys move and Space pets.");
  stage.title = "Rub to pet • Hold still or right-drag to lift • Tap the ground to call";
  Object.assign(stage.style, { display: "block", width: "100%", touchAction: "none", cursor: "pointer" });
  const ctx = stage.getContext("2d");
  ctx.scale(2, 2);
  const bar = document.createElement("div");
  Object.assign(bar.style, { display: "flex", position: "absolute", bottom: "3%", left: "50%",
    transform: "translateX(-50%)", gap: "4px", padding: "5px", background: "#ece9d8",
    border: "2px outset #f9f7ed", borderRadius: "3px", boxShadow: "1px 2px 3px #0d36733d" });
  Object.assign(root.style, { position: "relative", background: "linear-gradient(#b7d7fe, #f2f8ff)" });
  root.replaceChildren(stage, bar);

  const fit = Math.min(1.6, ...Object.values(clips).map(c => Math.min(222 / c.width, 182 / c.height)));
  // Zero looks at the viewer, ±4 are the relaxed stances, ±8 are
  // profiles, and ±16 point away. One step turns 1/32 of a circle.
  const margin = fit * Math.max(...[clips.walk, clips.walkLeft, clips.rest, clips.restLeft, clips.carry]
    .map(c => Math.max(c.anchor, c.width - c.anchor) - 10));
  const clamp = (x, min, max) => Math.max(min, Math.min(max, x));
  const within = x => clamp(x, margin, 400 - margin);
  const floor = y => clamp(y, 193, 314);
  const buttons = [];
  let x = 200, y = 265, facing = 4, action = "idle", elapsed = 0;
  let route, turn, toy, drag, pointer, paused = false, previous, animation;
  let look = 6, blink = 1.1, wait = 2.8, energy = 0.4, curiosity = 0;
  let hand, landing;
  const side = () => facing < 0 ? -1 : 1;
  function key() {
    if (action === "carry" || action === "drop") return "carry";
    if (action === "walk") return route.key;
    const name = action === "turn" && Math.abs(facing) > 8 ? "turnBack" : action;
    return name + (facing < 0 ? "Left" : "");
  }
  function change(next) {
    action = next;
    elapsed = 0;
    if (next === "idle") {
      look = 6;
      blink = 0.7 + Math.random() * 1.4;
      wait = 1.8 + Math.random() * 2;
    }
  }
  function face(to, next) {
    let delta = to - facing;
    if (Math.abs(delta) > 16) delta -= Math.sign(delta) * 32;
    if (!delta) return change(next);
    turn = { from: facing, delta, next, duration: Math.abs(delta) / 22 };
    change("turn");
  }
  function arrive() {
    if (toy) face(8 * toy.side, toy.milk ? "drink" : "play");
    else face(4 * side(), "idle");
  }
  // Interest in a moving hand fades. After a game or a few walks the
  // pet usually takes a break, then has the energy to explore again.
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
    const dx = within(tx) - x, dy = floor(ty) - y;
    const length = Math.hypot(dx, dy);
    if (length < 4) return arrive();
    const vertical = Math.abs(dy) > Math.abs(dx);
    const key = vertical ? (dy > 0 ? "walkDown" : "walkUp") : (dx < 0 ? "walkLeft" : "walk");
    route = { key, x, y, dx, dy, ...walkFrames(clips[key], length / fit) };
    face(vertical ? (dy > 0 ? 0 : side() * 16) : Math.sign(dx) * 8, "walk");
  }
  function pet() {
    toy = null;
    curiosity = 0;
    face(4 * side(), "pet");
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
    const pose = clips[(milk ? "drink" : "play") + (sign < 0 ? "Left" : "")];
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
    facing = 0;
    hand.origin = hand.ground = floor(y);
    change("carry");
    stage.style.cursor = "grabbing";
  }
  function release(event) {
    if (!hand || (event && event.pointerId !== hand.id)) return;
    if (action === "carry") {
      const clip = clips.carry, index = frameIndex(clip);
      // Reverse an interrupted lift. After the pet is dangling, play
      // the landing once, starting at the end of the held loop.
      const quick = index < clip.entry;
      landing = { quick, start: quick ? index : clip.exit, from: y, floor: hand.ground,
        ticks: quick ? index + 1 : clip.count - clip.exit };
      change("drop");
    }
    hand = null;
    stage.style.cursor = "pointer";
  }
  function overPet(p) {
    // Sample the current pose, so a tap through the transparent parts of
    // a large hex or its shadow still calls the pet to that spot.
    const name = key(), clip = clips[name], index = frameIndex(clip);
    const { width, height, columns, anchor } = clip;
    const px = Math.floor((p.x - x) / fit + anchor), py = Math.floor((p.y - y) / fit + height - 20);
    if (px < 0 || px >= width || py < 0 || py >= height) return false;
    const sample = document.createElement("canvas");
    sample.width = sample.height = 1;
    const pixel = sample.getContext("2d");
    pixel.drawImage(sheets[name], index % columns * width + px, Math.floor(index / columns) * height + py,
      1, 1, 0, 0, 1, 1);
    return pixel.getImageData(0, 0, 1, 1).data[3] > 48;
  }
  stage.onpointermove = event => {
    if (!event.isPrimary || paused) return;
    const p = point(event);
    pointer = p;
    if (!hand) {
      curiosity = 3;
      return;
    }
    if (event.pointerId !== hand.id) return;
    const distance = Math.hypot(p.x - hand.x, p.y - hand.y);
    if (Math.hypot(event.clientX - hand.cx, event.clientY - hand.cy) > 10) hand.still = false;
    if (action !== "carry" && !hand.still) {
      if (hand.startY - p.y > 24 || p.y > y + 16 || Math.abs(p.x - x) > clips[key()].width * fit / 2 + 10) lift();
      else {
        hand.stroke += distance;
        if (hand.stroke >= 10) {
          hand.stroke = 0;
          hand.rubbing = 0.5;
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

  function step(dt) {
    elapsed += dt;
    curiosity = Math.max(0, curiosity - dt);
    if (hand) {
      hand.held += dt;
      hand.rubbing -= dt;
      if (action !== "carry" && hand.still && hand.held >= 0.5) lift();
    }
    if (toy) toy.time += dt;
    if (action === "carry") {
      const { grip, height } = clips.carry;
      const offset = grip[frameIndex(clips.carry)] * fit;
      x = within(hand.x);
      hand.ground = floor(hand.origin + hand.y - hand.startY);
      const clearance = 16 * Math.min(1, elapsed * 3);
      y = clamp(hand.y + offset, (height - 20) * fit, hand.ground - clearance);
    } else if (action === "drop") {
      const t = Math.min(1, elapsed * 20 / landing.ticks);
      y = landing.from + (landing.floor - landing.from) * Math.min(1, 4 * t * t);
      if (t === 1) face(4, "idle");
    } else if (action === "turn") {
      const t = Math.min(1, elapsed / turn.duration);
      facing = turn.from + turn.delta * t;
      if (Math.abs(facing) > 16) facing -= Math.sign(facing) * 32;
      if (t === 1) change(turn.next);
    } else if (action === "walk") {
      const end = route.frames.length - 1;
      const f = Math.min(end, elapsed * 20), i = Math.floor(f);
      const a = route.progress[i], b = route.progress[Math.min(i + 1, end)];
      const progress = a + (b - a) * (f - i);
      x = route.x + progress * route.dx;
      y = route.y + progress * route.dy;
      if (f === end && (!toy || toy.time >= toy.flight)) {
        energy = Math.max(0, energy - 0.35);
        arrive();
      }
    } else if (action === "idle") {
      const watch = drag ?? pointer;
      const aim = watch ? clamp((watch.x - x) / 18, -6, 6) : 3 * Math.sin(elapsed * 2.7) * side();
      const target = elapsed >= blink - 0.3 && elapsed < blink + 0.2 ? 6 : 6 + aim;
      look += clamp(target - look, -dt * 24, dt * 24);
      if (elapsed >= wait && !drag && !hand) chooseActivity();
    } else {
      const clip = clips[key()];
      if (action === "play" && toy.time < toy.flight && !toy.hit) {
        elapsed = 0;
        return;
      }
      if (action === "play" && elapsed * 20 >= clip.contact && !toy.hit) {
        toy.from = toy.x;
        toy.x = facing < 0 ? -24 : 424;
        toy.time = 0;
        toy.flight = Math.min(0.6, Math.abs(toy.x - toy.from) / 240);
        toy.hit = true;
      }
      if (elapsed * 20 >= clip.count + repeats(clip)) {
        if (action === "pet" && hand?.rubbing > 0) return change("pet");
        if (action === "play") energy = 0.15;
        if (action === "drink") energy = 0.9;
        toy = null;
        face(4 * side(), "idle");
      }
    }
  }
  // Only the sipping part repeats. Keep the pickup and release once each.
  function repeats(clip) {
    if (action === "drink") return 32;
    if (action === "pet" && clip.count < 20) return clip.count;
    return 0;
  }
  function frameIndex(clip) {
    const tick = Math.floor(elapsed * 20);
    if (action === "carry") return tick < clip.entry ? tick : clip.entry + (tick - clip.entry) % (clip.exit - clip.entry);
    if (action === "drop") return landing.start + (landing.quick ? -tick : tick);
    if (action === "turn") return Math.round(Math.abs(facing) - (Math.abs(facing) > 8 ? 8 : 0));
    if (action === "walk") return route.frames[Math.min(tick, route.frames.length - 1)];
    if (action === "idle") {
      const closing = Math.floor((elapsed - blink) * 20);
      return closing >= 0 && closing < 4 ? 13 + closing : Math.round(look);
    }
    if (action === "drink") {
      const lift = clip.count === 22 ? 8 : 6;
      if (tick >= lift + 32) return tick - 32;
      if (tick >= lift) return lift + (tick - lift) % 8;
    }
    return tick % clip.count;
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
    step(Math.min(0.05, (now - (previous ?? now)) / 1000));
    previous = now;
    ctx.clearRect(0, 0, 400, 400);
    ctx.imageSmoothingEnabled = true;
    if (scene) ctx.drawImage(scene, 0, 0, 400, 400);
    ctx.imageSmoothingEnabled = false;
    const name = key(), clip = clips[name], index = frameIndex(clip);
    const { width: w, height: h, anchor, columns } = clip;
    if (name === "carry") {
      ctx.fillStyle = "#24331f30";
      ctx.beginPath();
      const ground = action === "carry" ? hand.ground : landing.floor;
      ctx.ellipse(x, ground + 3, Math.max(35, (w - 24) * 0.45) * fit, 13 * fit, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.drawImage(sheets[name], index % columns * w, Math.floor(index / columns) * h, w, h,
      x - anchor * fit, y - (h - 20) * fit, w * fit, h * fit);
    if (action === "pet") {
      ctx.fillStyle = "#c94057";
      ctx.font = "26px sans-serif";
      const rubbing = hand?.rubbing > 0;
      ctx.fillText("♥", (rubbing ? hand.x : x) - 8, y - (h - 18) * fit - 9 * Math.sin(elapsed * 5));
    }
    if (toy && action !== "drink") {
      if (toy.milk) drawToy(toy, toy.x, toy.y - (icons[2].height / 2 + 2) * fit, 0);
      else {
        const t = toy.flight ? Math.min(1, toy.time / toy.flight) : 1;
        const bounce = toy.index === 0 ? Math.abs(Math.sin(t * Math.PI * 2)) * (toy.hit ? 50 : 110) * (1 - t) : 0;
        drawToy(toy, toy.from + (toy.x - toy.from) * t, toy.y - 16 - bounce, t * (toy.x - toy.from) / 17);
      }
    }
    if (drag) drawToy(drag, drag.x, drag.y, 0);
    animation = requestAnimationFrame(frame);
  }
  frame(performance.now());
  return () => {
    cancelAnimationFrame(animation);
    for (const image of [...Object.values(sheets), ...icons, scene]) image?.close();
    root.replaceChildren();
  };
}
