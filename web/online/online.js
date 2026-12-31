import { drawHand, drawToy } from "./props.js";

const $ = id => document.getElementById(id);
const canvas = document.querySelector("canvas");
const ctx = canvas.getContext("2d");
const family = new Image();
const sprites = new Map();
let profile, snapshot, previous, received, rosterKey, generation = 0, ready = false;
let busy = false, lift = false, pointer, timer, pending = false, moved = false;
const cursor = { x: 510, y: 260 };
const events = [];

function message(text = "") {
  $("message").textContent = text;
  $("message").hidden = !text;
}

function cover(text) {
  $("notice").textContent = text;
  $("curtain").hidden = !text;
}

async function request(action, data) {
  const response = await fetch("/api/online/" + action, {
    ...(data && { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) }),
    cache: "no-store", signal: AbortSignal.timeout(action === "upload" ? 90000 : 12000),
  });
  const result = await response.json();
  if (!response.ok) throw Object.assign(new Error(result.error || "The room is unavailable."), { status: response.status });
  return result;
}

function updateControls() {
  const inside = !!snapshot;
  const pet = profile?.saved;
  const here = inside && snapshot.players.find(p => p.id === snapshot.you)?.pet;
  $("login").hidden = !profile?.enabled || !!profile.display;
  $("join").hidden = !profile?.display || !ready || inside;
  $("logout").hidden = !profile?.display;
  $("welcome").hidden = inside;
  $("my-pet").hidden = !inside && !pet;
  $("people").hidden = !inside;
  $("saved").hidden = !pet;
  $("choose").hidden = !!pet;
  $("pet-name").textContent = pet?.name ?? "";
  $("breed").textContent = pet?.breed ?? "";
  $("upload").textContent = pet ? "Replace…" : "Upload a pet";
  $("upload").classList.toggle("primary", !pet);
  $("upload").hidden = !inside;
  $("delete").hidden = !pet;
  $("bring").hidden = !inside || !pet || !!here;
  $("away").hidden = !here;
  for (const id of ["join", "upload", "delete", "leave", "logout", "bring", "away"]) $(id).disabled = busy;
  $("play").disabled = !inside;
  $("lift").disabled = !here;
  if (!here) setLift(false);
  $("count").textContent = snapshot?.players.length ?? profile?.count ?? "–";
  $("capacity").classList.toggle("open", !!profile?.enabled && Number($("count").textContent) < 8);
}

function setLift(value) {
  lift = value;
  $("lift").setAttribute("aria-pressed", String(lift));
  $("play").setAttribute("aria-pressed", String(!lift));
  $("hint").textContent = lift ? "Drag your pet to move them." : "Pet a friend or throw a ball.";
}

function accept(next) {
  previous = snapshot;
  snapshot = next;
  received = performance.now();
  const key = next.players.map(p => p.id + "/" + (p.pet?.avatar ?? "")).join(",");
  if (key === rosterKey) return;
  rosterKey = key;
  for (const token of sprites.keys()) {
    if (!next.players.some(p => p.pet?.avatar === token)) sprites.delete(token);
  }
  $("roster").replaceChildren(...next.players.map(player => {
    const row = document.createElement("li");
    const dot = document.createElement("b");
    dot.style.backgroundColor = player.color;
    const title = document.createElement("span");
    title.textContent = player.name + (player.id === next.you ? " (you)" : "");
    if (player.pet) {
      const pet = document.createElement("small");
      pet.textContent = " · " + player.pet.name;
      title.append(pet);
    }
    row.append(dot, title);
    return row;
  }));
  updateControls();
}

function sprite(token) {
  if (!sprites.has(token)) {
    const image = new Image();
    image.onerror = () => {
      if (sprites.get(token) !== image) return;
      message("One pet could not load. Retrying…");
      setTimeout(() => { if (sprites.get(token) === image) sprites.delete(token); }, 4000);
    };
    image.src = "/api/online/avatar/" + token;
    sprites.set(token, image);
  }
  return sprites.get(token);
}

function label(text, x, y) {
  const size = Math.min(33, Math.max(17, Math.round(12 * canvas.width / canvas.clientWidth)));
  ctx.font = "bold " + size + "px Segoe UI, sans-serif";
  ctx.textAlign = "center";
  ctx.lineWidth = size / 4;
  ctx.lineJoin = "round";
  ctx.strokeStyle = "#192e39";
  ctx.fillStyle = "white";
  ctx.strokeText(text, x, y, 174);
  ctx.fillText(text, x, y, 174);
}

function drawPet(pet) {
  const image = sprite(pet.avatar);
  if (!image.naturalWidth) return;
  const frame = Math.floor(snapshot.tick / (pet.pose === 1 ? 3 : 5)) % 4;
  ctx.save();
  ctx.translate(pet.x, pet.y);
  if (pet.pose !== 3) {
    ctx.fillStyle = "#39200936";
    ctx.beginPath();
    ctx.ellipse(0, -4, 53, 10, 0, 0, 2 * Math.PI);
    ctx.fill();
  }
  ctx.save();
  if (pet.flip) ctx.scale(-1, 1);
  ctx.drawImage(image, frame * 224, pet.pose * 224, 224, 224, -90, -180, 180, 180);
  ctx.restore();
  label(pet.name, 0, 26);
  if (pet.heart) {
    ctx.font = "bold 36px sans-serif";
    ctx.fillStyle = "#ea365e";
    ctx.strokeStyle = "white";
    ctx.strokeText("♥", 0, pet.heart - 179);
    ctx.fillText("♥", 0, pet.heart - 179);
  }
  ctx.restore();
}

function position(old, now, t) {
  if (!old) return now;
  return { ...now, x: old.x + (now.x - old.x) * t, y: old.y + (now.y - old.y) * t };
}

function draw() {
  if (!family.naturalWidth) return;
  ctx.drawImage(family, 0, 0);
  if (!snapshot) return;
  const t = Math.min(1, (performance.now() - received) / 90);
  const players = snapshot.players.map(p => {
    const old = previous?.players.find(a => a.id === p.id);
    const pet = p.pet && position(old?.pet?.avatar === p.pet.avatar ? old.pet : null, p.pet, t);
    return { ...position(old, p, t), pet };
  });
  players.map(p => p.pet).filter(Boolean).sort((a, b) => a.y - b.y).forEach(drawPet);
  for (const [i, toy] of snapshot.toys.entries()) {
    const current = position(previous?.toys[i], toy, t);
    drawToy(ctx, toy.kind, current.x, current.y, toy.angle);
  }
  for (const p of players) {
    const local = p.id === snapshot.you;
    const { x, y } = local ? cursor : p;
    if (!local) label(p.name, Math.max(90, Math.min(934, x)), y < 35 ? y + 48 : y - 10);
    ctx.save();
    ctx.translate(x, y);
    const handScale = Math.min(1.9, Math.max(1, 630 / canvas.clientWidth));
    ctx.scale(handScale, handScale);
    drawHand(ctx, 0, 0, p.color, p.action);
    ctx.restore();
  }
  requestAnimationFrame(draw);
}

function reset(text) {
  generation++;
  clearTimeout(timer);
  pending = moved = false;
  events.length = 0;
  pointer = undefined;
  sprites.clear();
  snapshot = previous = rosterKey = null;
  canvas.classList.remove("active");
  cover(text);
  updateControls();
  draw();
}

async function connect(text) {
  ready = false;
  reset(text);
  try {
    profile = await request("session");
    updateControls();
    if (profile.backdrop && !family.naturalWidth) {
      family.src = "family.png";
      await family.decode();
      draw();
    }
    if (!profile.enabled) return cover("Discord sign-in is unavailable on this server.");
    if (!family.naturalWidth) return cover("The Family Room assets are unavailable.");
    ready = true;
    updateControls();
    cover(profile.display ? "Join the Family Room to play" : "Sign in to play");
  } catch {
    cover("Couldn’t load the room. Reload to reconnect.");
  }
}

// One request in flight keeps presses and releases ordered. Coalesce pointer
// movement between polls, but always deliver the final position on release.
async function poll() {
  if (pending || !snapshot) return;
  const current = generation;
  pending = true;
  try {
    const event = events.shift();
    const input = event ?? (moved ? { action: "move", ...cursor } : { action: "watch" });
    if (!event) moved = false;
    const next = await request("input", input);
    if (current === generation) accept(next);
  } catch (error) {
    if (current !== generation) return;
    message(error.message);
    await connect("Reconnecting…");
    return;
  }
  if (current !== generation) return;
  pending = false;
  timer = setTimeout(poll, events.length ? 0 : 90);
}

function send(action) {
  if (!snapshot) return;
  events.push({ action, ...cursor });
  clearTimeout(timer);
  poll();
}

function move(event) {
  if (pointer !== undefined && event.pointerId !== pointer) return;
  moved = true;
  const box = canvas.getBoundingClientRect();
  cursor.x = Math.round(Math.max(0, Math.min(1024, (event.clientX - box.left) * 1024 / box.width)));
  cursor.y = Math.round(Math.max(0, Math.min(768, (event.clientY - box.top) * 768 / box.height)));
}

canvas.addEventListener("contextmenu", event => event.preventDefault());
canvas.addEventListener("pointermove", move);
canvas.addEventListener("pointerdown", event => {
  if (!snapshot || pointer !== undefined || events.length >= 8) return;
  event.preventDefault();
  pointer = event.pointerId;
  canvas.setPointerCapture(pointer);
  move(event);
  send(event.button === 2 || lift ? "lift" : "press");
});
function release(event) {
  if (pointer === undefined || (event && event.pointerId !== pointer)) return;
  if (event?.type === "pointerup") move(event);
  pointer = undefined;
  send("release");
}
for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) canvas.addEventListener(type, release);
window.addEventListener("blur", () => release());
window.addEventListener("pagehide", () => {
  if (!snapshot) return;
  reset("Leaving…");
  navigator.sendBeacon("/api/online/leave", new Blob(["{}"], { type: "application/json" }));
});
window.addEventListener("pageshow", event => { if (event.persisted) connect("Reconnecting…"); });

async function action(name, body = {}) {
  if (busy) return;
  busy = true;
  message();
  updateControls();
  try {
    if (name === "upload") {
      message("Checking files and preparing your pet…");
      const { prepareUpload } = await import("./upload.js");
      body = await prepareUpload(body);
    }
    // Stop polling before leaving so the old session cannot start a
    // reconnect while the server is freeing its seat.
    if (name === "leave" || name === "logout") reset("Leaving…");
    const result = await request(name, body);
    message();
    if (name === "join") {
      generation++;
      const own = result.players.find(p => p.id === result.you);
      cursor.x = own.x;
      cursor.y = own.y;
      moved = false;
      accept(result);
      canvas.classList.add("active");
      cover("");
      draw();
      poll();
    } else if (name === "leave" || name === "logout") {
      await connect("Leaving…");
    } else if ("saved" in result) {
      profile.saved = result.saved;
    }
  } catch (error) {
    message(error.message);
    if (error.status === 401 || name === "leave" || name === "logout") await connect("Reconnecting…");
  } finally {
    busy = false;
    updateControls();
  }
}

$("join").onclick = () => action("join");
$("leave").onclick = () => action("leave");
$("logout").onclick = () => action("logout");
$("bring").onclick = () => action("bring");
$("away").onclick = () => action("put-away");
$("delete").onclick = () => {
  if (confirm("Delete the saved online pet and its custom files? Your local files will stay as they are.")) action("delete");
};
$("upload").onclick = () => $("files").click();
$("files").onchange = () => {
  const files = Array.from($("files").files);
  $("files").value = "";
  if (!files.length || (profile.saved && !confirm("Replace your saved online pet and all its custom files?"))) return;
  action("upload", files);
};
$("play").onclick = () => setLift(false);
$("lift").onclick = () => setLift(true);
if (new URLSearchParams(location.search).get("login") === "failed") message("Sign-in did not finish. Please try again.");
connect("Opening the room…");
