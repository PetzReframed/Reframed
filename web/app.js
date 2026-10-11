import { drawModel } from "./renderer.js";

const $ = (id) => {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Missing UI element: ${id}`);
  return element;
};
const canvas = $("world");
const ctx = canvas.getContext("2d");
if (!ctx) throw new Error("A browser with Canvas 2D support is required.");
const SAVE_KEY = "petz-online.prototype.v1";
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const controls = ["pet", "feed", "play", "call", "adopt", "breed", "scene", "preview-animation"];
let catalog, model, background, state;
let busy = true;
let toy = null;
let carrying = false;
let target = null;
let elapsed = 0;
let lastTime = 0;
let saveTimer = 0;
let interaction = "";
let interactionUntil = 0;
let storageFailed = false;
let bounds = { x: 512, y: 560, width: 150, height: 230 };

function error(message) {
  $("error").textContent = message;
  $("error").hidden = false;
}

function setBusy(value) {
  busy = value;
  controls.forEach((id) => { $(id).disabled = value; });
}

async function json(url) {
  const response = await fetch(url);
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || `Request failed (${response.status})`);
  return result;
}

async function sceneImage(id) {
  const response = await fetch(`/api/scenes/${id}`);
  if (!response.ok) {
    const detail = await response.json();
    throw new Error(detail.error || "Could not load scene.");
  }
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    return image;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function save() {
  if (!state || storageFailed) return;
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
    $("save-status").textContent = "Saved in this browser";
  } catch (cause) {
    storageFailed = true;
    $("save-status").textContent = "Saving unavailable";
    error(`Browser saving failed: ${cause.message}. Keep this tab open to retain your current pet.`);
  }
}

function readSave() {
  const raw = localStorage.getItem(SAVE_KEY);
  if (raw === null) return null;
  const value = JSON.parse(raw);
  if (!value || value.version !== 1 ||
      !catalog.breeds.some((breed) => breed.id === value.breedId) ||
      !catalog.scenes.some((scene) => scene.id === value.sceneId) ||
      typeof value.name !== "string" || !value.name.trim() || value.name.length > 24 ||
      !["fullness", "happiness", "energy"].every((key) => Number.isFinite(value[key]) && value[key] >= 0 && value[key] <= 100) ||
      !Number.isFinite(value.x) || !Number.isFinite(value.y) ||
      value.x < 90 || value.x > 934 || value.y < 480 || value.y > 730) {
    throw new Error("The prototype save is invalid or its breed/scene is no longer installed.");
  }
  return value;
}

function updateStats() {
  if (!state) return;
  for (const key of ["fullness", "happiness", "energy"]) {
    $(key).value = state[key];
    $(`${key}-text`).textContent = `${Math.round(state[key])}%`;
  }
}

function updateIdentity() {
  $("pet-name").textContent = state.name;
  $("breed-name").textContent = model.breed;
  $("name").value = state.name;
  $("breed").value = state.breedId;
  $("scene").value = state.sceneId;
  $("room-name").textContent = catalog.scenes.find((scene) => scene.id === state.sceneId).name;
  $("animation").value = model.animation;
  $("animation").max = model.animationCount - 1;
  $("source").textContent = `${model.baseBallCount} base + ${model.balls.length - model.baseBallCount} added balls · ${model.lines.length} lines · ${model.frames.length} frames · ${model.animationCount} animations. Source: ${model.source.breed}, LNZ/${model.source.lnz}, ${model.source.skeleton}.`;
  $("fidelity").replaceChildren(...model.limitations.map((text) => {
    const item = document.createElement("li");
    item.textContent = text;
    return item;
  }));
  updateStats();
}

function say(text, symbol = "") {
  $("message").textContent = text;
  interaction = symbol;
  interactionUntil = elapsed + 2.5;
}

function act(action) {
  if (busy || !state) return;
  if (action === "pet") {
    state.happiness = clamp(state.happiness + 12, 0, 100);
    say(`${state.name} enjoys a little attention.`, "♡");
  } else if (action === "feed") {
    state.fullness = clamp(state.fullness + 22, 0, 100);
    state.energy = clamp(state.energy + 5, 0, 100);
    say(`Snack time for ${state.name}!`, "Snack!");
  } else if (action === "play") {
    toy = { x: clamp(state.x + 210, 130, 890), y: 540, floor: 650, velocity: -230 };
    target = { x: toy.x - 25, y: toy.floor };
    say(`${state.name} is chasing the ball.`, "!");
  } else if (action === "call") {
    target = { x: 512, y: 675 };
    say(`Come here, ${state.name}!`);
  }
  updateStats();
  save();
}
["pet", "feed", "play", "call"].forEach((action) => $(action).addEventListener("click", () => act(action)));

function position(event) {
  const rect = canvas.getBoundingClientRect();
  return { x: (event.clientX - rect.left) * 1024 / rect.width, y: (event.clientY - rect.top) * 768 / rect.height };
}
function overPet(point) {
  return Math.abs(point.x - bounds.x) < bounds.width / 2 + 15 &&
    point.y > bounds.y - bounds.height && point.y < bounds.y + 15;
}
canvas.addEventListener("contextmenu", (event) => event.preventDefault());
canvas.addEventListener("pointerdown", (event) => {
  if (busy || !state) return;
  const point = position(event);
  if (event.button === 2 && overPet(point)) {
    carrying = true;
    target = null;
    canvas.setPointerCapture(event.pointerId);
    say(`Gently carrying ${state.name}.`);
  } else if (event.button === 0) {
    if (overPet(point)) act("pet");
    else {
      target = { x: clamp(point.x, 90, 934), y: clamp(point.y, 480, 730) };
      toy = null;
      say(`${state.name} is on the way.`);
    }
  }
});
canvas.addEventListener("pointermove", (event) => {
  if (!carrying || !state) return;
  const point = position(event);
  state.x = clamp(point.x, 90, 934);
  state.y = clamp(point.y + bounds.height / 2, 480, 730);
});
function release() {
  if (carrying) {
    carrying = false;
    say(`There you go, ${state.name}.`);
    save();
  }
}
canvas.addEventListener("pointerup", release);
canvas.addEventListener("pointercancel", release);
canvas.addEventListener("lostpointercapture", release);
canvas.addEventListener("keydown", (event) => {
  if (busy || !state) return;
  const keys = { p: "pet", f: "feed", b: "play" };
  if (keys[event.key.toLowerCase()]) act(keys[event.key.toLowerCase()]);
  const movement = { ArrowLeft: [-65, 0], ArrowRight: [65, 0], ArrowUp: [0, -45], ArrowDown: [0, 45] }[event.key];
  if (movement) {
    event.preventDefault();
    toy = null;
    target = { x: clamp(state.x + movement[0], 90, 934), y: clamp(state.y + movement[1], 480, 730) };
  }
});

async function transact(work) {
  if (busy) return;
  setBusy(true);
  if (!storageFailed) $("error").hidden = true;
  try {
    await work();
    updateIdentity();
    save();
  } catch (cause) {
    error(cause.message);
    if (state && model) updateIdentity();
  } finally {
    setBusy(false);
  }
}

$("scene").addEventListener("change", () => {
  const id = $("scene").value;
  void transact(async () => {
    const image = await sceneImage(id);
    background = image;
    state.sceneId = id;
    say(`A change of scenery for ${state.name}.`);
  });
});
$("adopt-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const name = $("name").value.trim();
  const breedId = $("breed").value;
  if (!name) { error("Please give your pet a name."); return; }
  if (!confirm("Replace this browser's prototype pet? Original Petz saves will not be changed.")) return;
  void transact(async () => {
    const nextModel = await json(`/api/breeds/${breedId}`);
    model = nextModel;
    state = { ...state, breedId, name, x: 512, y: 660, fullness: 80, happiness: 85, energy: 90 };
    target = null;
    toy = null;
    elapsed = 0;
    say(`Welcome home, ${name}. Click the floor to explore!`, "♡");
  });
});
$("preview-animation").addEventListener("click", () => {
  const input = $("animation");
  if (!input.reportValidity() || input.value === "") return;
  const index = Number(input.value);
  void transact(async () => {
    model = await json(`/api/breeds/${state.breedId}?animation=${index}`);
    elapsed = 0;
    say(`Previewing original animation ${index}. Its original behavior mapping is not implemented.`);
  });
});

function drawPet() {
  const scale = 0.64 + (state.y - 480) * 0.0005;
  bounds = drawModel(ctx, model, {
    time: elapsed, angle: Number($("angle").value), scale, x: state.x, y: state.y,
  });
  if (elapsed < interactionUntil && interaction) {
    ctx.font = "bold 22px Segoe UI";
    ctx.textAlign = "center";
    const x = bounds.x, y = Math.max(45, state.y - bounds.height - 30);
    const width = ctx.measureText(interaction).width + 30;
    ctx.fillStyle = "#ffffffed";
    ctx.beginPath(); ctx.roundRect(x - width / 2, y - 25, width, 39, 15); ctx.fill();
    ctx.fillStyle = "#b47156"; ctx.fillText(interaction, x, y + 3);
  }
}

function render(time) {
  const dt = Math.min(0.05, lastTime ? (time - lastTime) / 1000 : 0);
  lastTime = time;
  if (state && model && background && !document.hidden) {
    if (!busy) {
      elapsed += dt;
      saveTimer += dt;
      state.fullness = clamp(state.fullness - dt * .035, 0, 100);
      state.happiness = clamp(state.happiness - dt * .012, 0, 100);
      state.energy = clamp(state.energy + dt * (target ? -.08 : .025), 0, 100);
      if (target && !carrying) {
        const dx = target.x - state.x, dy = target.y - state.y;
        const distance = Math.hypot(dx, dy);
        const step = Math.min(distance, dt * 125);
        if (distance > 1) {
          state.x += dx / distance * step; state.y += dy / distance * step;
        } else {
          target = null;
          if (toy) {
            state.happiness = clamp(state.happiness + 14, 0, 100);
            toy = null;
            say(`${state.name} caught the ball!`, "Good pet!");
            save();
          }
        }
      }
      if (toy) {
        toy.velocity += dt * 650;
        toy.y += toy.velocity * dt;
        if (toy.y > toy.floor) { toy.y = toy.floor; toy.velocity *= -.6; }
      }
      if (saveTimer > 5) { saveTimer = 0; save(); updateStats(); }
    }
    ctx.clearRect(0, 0, 1024, 768);
    ctx.drawImage(background, 0, 0, 1024, 768);
    drawPet();
    if (toy) {
      ctx.fillStyle = "#0002"; ctx.beginPath(); ctx.ellipse(toy.x, toy.floor + 12, 15, 5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#e28a5c"; ctx.beginPath(); ctx.arc(toy.x, toy.y, 15, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#ffe8be"; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(toy.x, toy.y, 9, -.9, 1.9); ctx.stroke();
    }
  }
  requestAnimationFrame(render);
}

async function start() {
  setBusy(true);
  try {
    catalog = await json("/api/catalog");
    for (const breed of catalog.breeds) $("breed").add(new Option(`${breed.name} · ${breed.species}`, breed.id));
    for (const scene of catalog.scenes) $("scene").add(new Option(scene.name, scene.id));
    let saved = null;
    try { saved = readSave(); }
    catch (cause) {
      storageFailed = true;
      error(`${cause.message} Your existing save will not be overwritten. Clear the "${SAVE_KEY}" localStorage entry to enable saving again.`);
      $("save-status").textContent = "Existing save unavailable; not overwriting";
    }
    state = saved || {
      version: 1, breedId: (catalog.breeds.find((breed) => breed.name === "B+W Shorthair") || catalog.breeds[0]).id,
      sceneId: (catalog.scenes.find((scene) => scene.name === "Family Room") || catalog.scenes[0]).id,
      name: "Mochi", x: 512, y: 660, fullness: 80, happiness: 85, energy: 90,
    };
    [model, background] = await Promise.all([json(`/api/breeds/${state.breedId}`), sceneImage(state.sceneId)]);
    updateIdentity();
    $("connection").textContent = `${catalog.breeds.length} breeds · ${catalog.scenes.length} scenes connected`;
    $("loading").hidden = true;
    setBusy(false);
    say(saved ? `Welcome back, ${state.name}.` : `Meet ${state.name}. Click the floor to explore!`);
    save();
    requestAnimationFrame(render);
  } catch (cause) {
    error(`Could not open the playroom: ${cause.message}. Check the server and installed game directory, then reload.`);
    $("connection").textContent = "Could not load local assets";
    $("loading").hidden = true;
    $("save-status").textContent = "Playroom not loaded";
  }
}
document.addEventListener("visibilitychange", () => {
  lastTime = 0;
  if (document.hidden) { release(); save(); }
});
window.addEventListener("pagehide", save);
void start();
