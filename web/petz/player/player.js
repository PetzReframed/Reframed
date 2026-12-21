// This function runs unchanged in the preview and in the standalone HTML.
// Keep it independent of the generator, its imports and the saved pet.
export async function play(root, { clips, toys, wallpaper }) {
  async function decode(url) {
    const [header, data] = url.split(",");
    const bytes = Uint8Array.from(atob(data), ch => ch.charCodeAt(0));
    return createImageBitmap(new Blob([bytes], { type: header.slice(5, -7) }));
  }

  const sheets = {};
  for (const [key, clip] of Object.entries(clips)) sheets[key] = await decode(clip.image);
  const icons = await Promise.all(toys.map(decode));
  const scene = wallpaper && await decode(wallpaper);
  const stage = document.createElement("canvas");
  stage.width = stage.height = 800;
  stage.tabIndex = 0;
  stage.setAttribute("aria-label", "Tap the pet to stroke it or tap the ground to call it. Use arrow keys to move and Space to pet.");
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
  const margin = Math.max(...Object.values(clips).map(c => c.width * fit / 2));
  const clamp = (x, min, max) => Math.max(min, Math.min(max, x));
  const within = x => clamp(x, margin, 400 - margin);
  const floor = y => clamp(y, 193, 314);
  const buttons = [];
  let x = 200, y = 265, left = false, action = "idle", elapsed = 0, idle = 2.8;
  let goal, toy, drag, paused = false, previous, animation;
  function change(next) {
    action = next;
    elapsed = 0;
  }
  function walk(tx, ty) {
    goal = { x: within(tx), y: floor(ty) };
    left = goal.x < x;
    change("walk");
  }
  function pet() {
    toy = null;
    change("pet");
  }
  function point(event) {
    const rect = stage.getBoundingClientRect();
    return { x: (event.clientX - rect.left) * 400 / rect.width, y: (event.clientY - rect.top) * 400 / rect.height };
  }
  function approach() {
    const side = toy.x < x ? -1 : 1;
    const reach = (toy.milk ? clips.drink.width : clips.play.width) * fit * 0.36;
    walk(toy.x - side * reach, toy.y);
  }
  function offer(index, target) {
    const milk = index === 2;
    const tx = target?.x ?? (x > 200 ? 50 : 350);
    const ty = target?.y ?? 240 + Math.random() * 65;
    toy = { index, x: clamp(tx, 25, 375), y: floor(ty), time: 0, milk,
      from: target ? tx : 200, flight: milk ? 0 : index === 0 ? 0.7 : 1 };
    approach();
  }
  function pause() {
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
        if (paused || !event.isPrimary) return;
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
      button.onclick = event => { if (!paused && event.detail === 0) offer(index); };
    }
    button.onpointerenter = () => { button.style.boxShadow = "inset 0 0 0 2px #ffc75f"; };
    button.onpointerleave = () => { button.style.boxShadow = "none"; };
    buttons.push(button);
    bar.append(button);
  }
  stage.onpointerdown = event => {
    if (paused || !event.isPrimary) return;
    const p = point(event);
    const c = clips[action];
    if (Math.abs(p.x - x) <= c.width * fit / 2 && p.y >= y - c.height * fit && p.y <= y + 10) pet();
    else if (toy && Math.hypot(toy.x - p.x, toy.y - 15 - p.y) < 30) offer(toy.index);
    else {
      toy = null;
      walk(p.x, p.y);
    }
  };
  stage.onkeydown = event => {
    if (paused) return;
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
    if (toy) toy.time += dt;
    if (action === "walk") {
      const distance = Math.hypot(goal.x - x, goal.y - y), move = dt * (toy ? 104 : 72);
      if (distance > move) {
        x += (goal.x - x) * move / distance;
        y += (goal.y - y) * move / distance;
      } else if (!toy || toy.time >= toy.flight) {
        x = goal.x;
        y = goal.y;
        if (toy) left = toy.x < x;
        change(toy ? (toy.milk ? "drink" : "play") : "idle");
      }
    } else if (action === "idle") {
      if (elapsed >= idle) walk(x > 200 ? margin + Math.random() * 65 : 400 - margin - Math.random() * 65,
        211 + Math.random() * 98);
    } else {
      if (action === "play" && elapsed > clips.play.count * 0.032 && !toy.hit) {
        toy.from = toy.x;
        toy.x = left ? 354 : 46;
        toy.time = 0;
        toy.hit = true;
      }
      const duration = action === "drink" ? 2.4 : action === "pet" ? 2 : clips.play.count / 20 + 0.8;
      if (elapsed > duration) {
        toy = null;
        idle = 1.6 + Math.random() * 2.4;
        change("idle");
      }
    }
  }
  function drawToy(item, tx, ty, angle) {
    const icon = icons[item.index];
    ctx.save();
    ctx.translate(tx, ty);
    ctx.rotate(angle);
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
    const key = left && clips[action + "Left"] ? action + "Left" : action;
    const clip = clips[key];
    let index = Math.floor(elapsed * 20);
    if (action === "play") index = Math.min(index, clip.count - 1);
    else if (action === "idle") index %= clip.count + 22;
    const { width: w, height: h, columns, count } = clip;
    index = index >= count && action === "idle" ? 0 : index % count;
    ctx.drawImage(sheets[key], index % columns * w, Math.floor(index / columns) * h, w, h,
      Math.round(x - w * fit / 2), Math.round(y - (h - 20) * fit), w * fit, h * fit);
    if (action === "pet") {
      ctx.fillStyle = "#c94057";
      ctx.font = "26px sans-serif";
      ctx.fillText("♥", x - 8, y - (h - 18) * fit - 9 * Math.sin(elapsed * 5));
    }
    if (toy && action !== "drink") {
      if (toy.milk) drawToy(toy, toy.x, toy.y - 18, 0);
      else {
        const t = Math.min(1, toy.time / toy.flight);
        const bounce = toy.index === 0 ? Math.abs(Math.sin(t * Math.PI * 2)) * 110 * (1 - t) : 0;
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
