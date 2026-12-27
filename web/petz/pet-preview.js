import { individualRenderer, loadIndividualModel, resourceBreed } from "./individual-model.js";
import { previewDefinitions } from "./editor/saved-appearance.js";
import { eyelidExpressionTargets } from "./eyelids.js";

const canvas = document.getElementById("pet-preview-canvas");
const context = canvas.getContext("2d");
const load = document.getElementById("pet-preview-load");
const animation = document.getElementById("pet-preview-animation");
const age = document.getElementById("pet-preview-age");
const fatness = document.getElementById("pet-preview-fatness");
const frame = document.getElementById("pet-preview-frame");
const play = document.getElementById("pet-preview-play");
const pause = document.getElementById("pet-preview-pause");
const textured = document.getElementById("pet-preview-textures");
const nativeEyes = document.getElementById("pet-preview-eyes");
const eyeExpression = document.getElementById("pet-preview-eye-expression");
const nativeOrder = document.getElementById("pet-preview-order");
const nativeShading = document.getElementById("pet-preview-shading");
const status = document.getElementById("pet-preview-status");
const error = document.getElementById("pet-preview-error");
const limitations = document.getElementById("pet-preview-limitations");
let pet = null, base = null, pixels = null, textureSources = null, preview = null;
let generation = 0, controller = null, playback = null;

function stop() {
  if (playback !== null) cancelAnimationFrame(playback);
  playback = null;
  play.disabled = !preview;
  pause.disabled = true;
}

function clearModel() {
  stop();
  preview?.dispose();
  base = pixels = textureSources = preview = null;
  frame.disabled = play.disabled = textured.disabled = true;
  frame.value = frame.max = "0";
  context?.clearRect(0, 0, canvas.width, canvas.height);
  limitations.replaceChildren();
}

export function clearPetPreview() {
  generation++;
  controller?.abort();
  controller = null;
  clearModel();
  pet = null;
  load.disabled = animation.disabled = age.disabled = fatness.disabled = true;
  nativeEyes.disabled = eyeExpression.disabled = nativeOrder.disabled = nativeShading.disabled = true;
  nativeEyes.checked = nativeOrder.checked = nativeShading.checked = false;
  eyeExpression.value = "normal";
  error.hidden = true;
  error.textContent = "";
  status.textContent = "Inspect an individual LNZ first to enable the optional preview.";
}

export function setPreviewPet(inspection) {
  clearPetPreview();
  if (!inspection.appearance || !inspection.payloadChecksumVerified) return;
  pet = inspection;
  animation.value = "1";
  age.value = String(pet.biorhythms[8].value);
  fatness.value = String(pet.bodyFatness);
  load.disabled = animation.disabled = age.disabled = fatness.disabled = false;
  nativeEyes.disabled = nativeOrder.disabled = nativeShading.disabled = eyeExpression.disabled = false;
  nativeEyes.checked = nativeOrder.checked = nativeShading.checked = true;
  status.textContent = `${pet.name}: ready to preview using saved age ${age.value} and body size ${fatness.value}. Nothing sent yet.`;
}

function parameter(input, label) {
  if (input.value === "" || !input.checkValidity()) throw new Error(`${label} is outside the displayed integer range.`);
  return Number(input.value);
}

function draw() {
  if (!preview) return;
  if (!context) throw new Error("Canvas 2D is required for individual previews.");
  preview.draw(context, Number(frame.value), textured.checked);
  status.textContent = `${pet.name}: individual saved appearance, animation ${preview.model.animation}, ` +
    `frame ${Number(frame.value) + 1}/${preview.model.frames.length}. Age ${age.value}, fatness ${fatness.value}. ` +
    `${preview.model.balls.length} balls, ${preview.model.whiskers.length} whisker connections. ` +
    `${textured.checked ? "Saved coat textures" : "Flat-color comparison"}; ` +
    `${nativeEyes.checked ? `native eyes: ${eyeExpression.value}` : "native eye pass off"}; ` +
    `${nativeOrder.checked ? "native draw order: reset-once" : "native draw order off"}; ` +
    `${nativeShading.checked ? `native shading: contrast ${preview.model.nativeShading.contrast}` : "native shading off"}; experimental anatomy, not gameplay import.`;
}

function showFailure(cause) {
  stop();
  preview?.dispose();
  preview = null;
  frame.disabled = play.disabled = textured.disabled = true;
  context?.clearRect(0, 0, canvas.width, canvas.height);
  limitations.replaceChildren();
  status.textContent = "Individual preview failed; the save inspection remains available.";
  error.textContent = `Could not preview this pet: ${cause.message}`;
  error.hidden = false;
}

function rebuild() {
  if (!base) return;
  stop();
  error.hidden = true;
  const eyelids = nativeEyes.checked ? eyelidExpressionTargets({
    leftClosure: 20, rightClosure: 20, leftSlant: 10, rightSlant: 10,
  }, eyeExpression.value) : null;
  const next = individualRenderer(base, pixels, parameter(age, "Native age"), parameter(fatness, "Native fatness"), null,
    { eyelids, depthOrder: nativeOrder.checked, shading: nativeShading.checked, textureSources, furSeed: pet.lnzVariationSeed });
  preview?.dispose();
  preview = next;
  const model = preview.model;
  frame.max = String(model.frames.length - 1);
  frame.value = "0";
  frame.disabled = play.disabled = textured.disabled = false;
  limitations.replaceChildren(...model.limitations.map(text => {
    const item = document.createElement("li");
    item.textContent = text;
    return item;
  }));
  draw();
}

window.addEventListener("pagehide", event => {
  if (!event.persisted) clearPetPreview();
});

async function json(url, options) {
  const response = await fetch(url, options);
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || `Preview request failed (${response.status}).`);
  return data;
}

load.addEventListener("click", async () => {
  if (!pet) return;
  controller?.abort();
  controller = new AbortController();
  const signal = controller.signal, current = ++generation, selected = pet;
  clearModel();
  load.disabled = true;
  error.hidden = true;
  status.textContent = "Sending the two LNZ definitions to this server for an in-memory preview...";
  try {
    const index = parameter(animation, "Animation");
    parameter(age, "Native age");
    parameter(fatness, "Native fatness");
    const catalog = await json("/api/catalog", { signal });
    const breed = resourceBreed(catalog, selected.species, selected.breedName);
    const { adult, juvenile } = previewDefinitions(selected);
    const result = await loadIndividualModel(breed.id, adult, juvenile, index, signal);
    if (current !== generation) return;
    base = result.base;
    pixels = result.pixels;
    textureSources = result.textureSources;
    rebuild();
  } catch (cause) {
    if (current !== generation || signal.aborted) return;
    showFailure(cause);
  } finally {
    if (current === generation) load.disabled = false;
  }
});

for (const input of [age, fatness, nativeEyes, eyeExpression, nativeOrder, nativeShading]) {
  input.addEventListener("change", () => {
    eyeExpression.disabled = nativeOrder.disabled = !pet || !nativeEyes.checked;
    if (nativeOrder.disabled) nativeOrder.checked = false;
    try { rebuild(); } catch (cause) { showFailure(cause); }
  });
}
animation.addEventListener("change", () => {
  generation++;
  controller?.abort();
  clearModel();
  load.disabled = !pet;
  error.hidden = true;
  status.textContent = "Load the preview to apply the selected animation.";
});
for (const input of [frame, textured]) {
  input.addEventListener("input", () => {
    stop();
    try { draw(); } catch (cause) { showFailure(cause); }
  });
}
pause.addEventListener("click", stop);
play.addEventListener("click", () => {
  if (!preview) return;
  stop();
  if (Number(frame.value) === preview.model.frames.length - 1) frame.value = "0";
  const first = Number(frame.value), start = performance.now();
  play.disabled = true;
  pause.disabled = false;
  function tick(now) {
    if (!preview || document.hidden) { stop(); return; }
    frame.value = String(Math.min(preview.model.frames.length - 1, first + Math.floor((now - start) * 15 / 1000)));
    try { draw(); } catch (cause) { showFailure(cause); return; }
    if (Number(frame.value) === preview.model.frames.length - 1) stop();
    else playback = requestAnimationFrame(tick);
  }
  playback = requestAnimationFrame(tick);
});
document.addEventListener("visibilitychange", () => { if (document.hidden) stop(); });
