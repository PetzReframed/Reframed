// Page controller for Petz Image Maker (/tools/petz-image/).
// Coordinates local multi-pet .pet + Hex file selection, dedicated per-pet
// rendering workers, custom background image upload with interactive drag/move
// placement, live playback, and local GIF, PNG, and JPEG XL (.jxl) downloads.

import { PET_INSPECTION_MAX_BYTES } from "../pet-save.js";
import { encodePhotoRgbaPng } from "../../shared/browser-photo-encoding.js";
import { browserPictureJxlFile } from "../../shared/browser-picture-jxl.js";
import { browserPictureKeeper } from "../../shared/browser-picture-keep.js";
import { IMAGE_LIMITS, VIEW_PRESETS, degreesToTurn, turnToDegrees } from "./presets.js";
import {
  compositeSceneFrame,
  computeAutoSceneBounds,
  computeSceneFrameCount,
  fitBackgroundSize,
  hitTestPet,
  suggestPetScale,
} from "./scene.js";

const byId = id => document.getElementById(id);
const windowBox = document.querySelector("main");
const drop = byId("drop");
const petInput = byId("pet");
const filenameLabel = byId("filename");
const dropHint = byId("drop-hint");
const petList = byId("pet-list");
const status = byId("status");
const notice = byId("notice");
const result = byId("result");
const exportHint = byId("export-hint");
const exportStatus = byId("export-status");
const dimensions = byId("dimensions");
const stage = byId("stage");
const canvas = byId("canvas");
const ctx = canvas.getContext("2d");
const playback = byId("playback");
const togglePlay = byId("toggle-play");
const prevFrame = byId("prev-frame");
const nextFrame = byId("next-frame");
const frameCounter = byId("frame-counter");
const download = byId("download");

const animationFieldset = byId("animation");
const cameraFieldset = byId("camera");
const presetPicker = byId("preset-picker");
const allClipsPicker = byId("all-clips-picker");
const presetSelect = byId("preset");
const clipSearch = byId("clip-search");
const standingOnly = byId("standing-only");
const clipList = byId("clip-list");
const inPlace = byId("in-place");

const viewSelect = byId("view");
const motionSelect = byId("motion");
const yawInput = byId("yaw");
const pitchInput = byId("pitch");
const rollInput = byId("roll");
const yawValue = byId("yaw-value");
const pitchValue = byId("pitch-value");
const rollValue = byId("roll-value");
const resetAngles = byId("reset-angles");
const expressionSelect = byId("expression");
const blinkCheck = byId("blink");

const backgroundSelect = byId("background");
const bgColor = byId("bg-color");
const bgImageControls = byId("bg-image-controls");
const bgImageInput = byId("bg-image");
const bgImageName = byId("bg-image-name");
const removeBgImage = byId("remove-bg-image");
const bgImageStatus = byId("bg-image-status");

const placementBox = byId("placement");
const petScaleInput = byId("pet-scale");
const petScaleValue = byId("pet-scale-value");
const petXInput = byId("pet-x");
const petXValue = byId("pet-x-value");
const petYInput = byId("pet-y");
const petYValue = byId("pet-y-value");
const centerPetButton = byId("center-pet");

const scaleRow = byId("scale-row");
const speedPreset = byId("speed-preset");
const delayInput = byId("delay");
const delayValue = byId("delay-value");
const shadowCheck = byId("shadow");

const hex = byId("hex");
const hexScope = byId("hex-scope");
const breedInput = byId("breed");
const paletteInput = byId("palette");
const texturesInput = byId("textures");
const irisesCheck = byId("irises");
const transparentCheck = byId("transparent");
const resetHex = byId("reset-hex");

const pets = [];
let nextPetId = 1;
let activePetId = null;
let bgImage = null; // { name, width, height, rgba, hasAlpha, scaled }
let encodeId = 0;
let encoding = false;
let encodeWorker = null;
let sceneMetrics = null; // { width, height, originX, originY, frameCount, outputScale }
let lastHitBoxes = [];
let frameIndex = 0;
let playing = true;
let rafId = null;
let lastFrameTime = 0;
let dragState = null;

const selectedScale = () => Number(document.querySelector('input[name="scale"]:checked').value);
const selectedFormat = () => document.querySelector('input[name="format"]:checked').value;
const delayCs = () => Math.max(IMAGE_LIMITS.minDelay, Math.min(IMAGE_LIMITS.maxDelay, Number(delayInput.value) || IMAGE_LIMITS.defaultDelay));
const activePet = () => pets.find(entry => entry.id === activePetId) ?? null;
const readyPets = () => pets.filter(entry => entry.render && !entry.error);
const usingBgImage = () => backgroundSelect.value === "image" && bgImage !== null;
const canMovePets = () => readyPets().length > 0 && (usingBgImage() || readyPets().length > 1);

function showMessage(text, isError = false) {
  status.textContent = text;
  status.classList.toggle("error", isError);
  status.hidden = false;
}

function showNotices(items) {
  const seen = new Set();
  const list = [];
  for (const item of items) {
    if (!item || seen.has(item)) continue;
    seen.add(item);
    list.push(item);
  }
  notice.textContent = list.join(" ");
  notice.hidden = !list.length;
}

function formatBytes(size) {
  if (size >= 1024 * 1024) return (size / (1024 * 1024)).toFixed(2) + " MB";
  return Math.max(1, Math.ceil(size / 1024)) + " KB";
}

function sanitizeStem(name) {
  return String(name || "pet")
    .replace(/\.pet$/i, "")
    .replace(/[^a-z0-9_-]+/gi, "-")
    .replace(/^-+|-+$/g, "") || "pet";
}

function formatScale(value) {
  const n = Math.round(Number(value) * 100) / 100;
  return `${n}×`;
}

function stopPlayback() {
  if (rafId !== null) {
    cancelAnimationFrame(rafId);
    rafId = null;
  }
}

function sceneLayers() {
  return readyPets().map(entry => ({
    id: entry.id,
    shots: entry.render.shots,
    bounds: entry.render.bounds,
    x: entry.placement.x,
    y: entry.placement.y,
    scale: usingBgImage() || readyPets().length > 1 ? entry.placement.scale : 1,
  }));
}

function computeSceneMetrics() {
  const layers = sceneLayers();
  if (usingBgImage()) {
    const frameCount = layers.length ? computeSceneFrameCount(layers.map(l => l.shots.length)) : 1;
    return {
      width: bgImage.width,
      height: bgImage.height,
      originX: 0,
      originY: 0,
      frameCount,
      outputScale: 1,
      exportScale: 1,
      hasPets: layers.length > 0,
    };
  }
  if (!layers.length) return null;
  const bounds = computeAutoSceneBounds(layers, { shadow: shadowCheck.checked });
  const scale = selectedScale();
  return {
    width: bounds.width,
    height: bounds.height,
    originX: bounds.left,
    originY: bounds.top,
    frameCount: computeSceneFrameCount(layers.map(l => l.shots.length)),
    outputScale: 1,
    exportScale: scale,
    hasPets: true,
  };
}

function previewShadowMode() {
  if (backgroundSelect.value !== "transparent") return "blend";
  return selectedFormat() === "gif" ? "stipple" : "alpha";
}

function drawSelectionOutline(box) {
  if (!box) return;
  const x = Math.max(0.5, box.left + 0.5);
  const y = Math.max(0.5, box.top + 0.5);
  const w = Math.max(1, box.width - 1);
  const h = Math.max(1, box.height - 1);
  ctx.save();
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 3]);
  ctx.strokeStyle = "rgba(255, 255, 255, 0.9)";
  ctx.strokeRect(x, y, w, h);
  ctx.lineDashOffset = 3.5;
  ctx.strokeStyle = "rgba(0, 60, 145, 0.95)";
  ctx.strokeRect(x, y, w, h);
  ctx.restore();
}

function drawSceneFrame(index) {
  sceneMetrics = computeSceneMetrics();
  if (!sceneMetrics) {
    lastHitBoxes = [];
    canvas.hidden = true;
    playback.hidden = true;
    return;
  }
  const total = Math.max(1, sceneMetrics.frameCount);
  frameIndex = ((index % total) + total) % total;
  const layers = sceneLayers();
  const comp = compositeSceneFrame({
    width: sceneMetrics.width,
    height: sceneMetrics.height,
    originX: sceneMetrics.originX,
    originY: sceneMetrics.originY,
    background: usingBgImage() ? "image" : backgroundSelect.value === "image" ? "transparent" : backgroundSelect.value,
    color: bgColor.value,
    bgImage,
    layers,
    frameIndex,
    shadow: shadowCheck.checked,
    shadowMode: previewShadowMode(),
    outputScale: 1,
  });
  lastHitBoxes = comp.hitBoxes;
  if (canvas.width !== comp.width || canvas.height !== comp.height) {
    canvas.width = comp.width;
    canvas.height = comp.height;
  }
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.putImageData(new ImageData(comp.rgba, comp.width, comp.height), 0, 0);
  if (canMovePets() && activePetId !== null) {
    const activeBox = comp.hitBoxes.find(item => item.id === activePetId);
    drawSelectionOutline(activeBox);
  }
  canvas.hidden = false;
  canvas.classList.toggle("draggable", canMovePets());
  status.hidden = true;
  playback.hidden = !sceneMetrics.hasPets;
  frameCounter.textContent = `Frame ${frameIndex + 1} / ${total}`;
  prevFrame.disabled = nextFrame.disabled = togglePlay.disabled = total <= 1;
}

function tick(now) {
  if (!playing || !sceneMetrics || sceneMetrics.frameCount <= 1) {
    rafId = null;
    return;
  }
  const interval = delayCs() * 10;
  if (!lastFrameTime) lastFrameTime = now;
  if (now - lastFrameTime >= interval) {
    const steps = Math.max(1, Math.floor((now - lastFrameTime) / interval));
    lastFrameTime += steps * interval;
    drawSceneFrame(frameIndex + steps);
  }
  rafId = requestAnimationFrame(tick);
}

function startPlayback() {
  stopPlayback();
  lastFrameTime = 0;
  togglePlay.textContent = playing ? "Pause" : "Play";
  if (playing && sceneMetrics && sceneMetrics.frameCount > 1) rafId = requestAnimationFrame(tick);
}

function updateDelayLabel() {
  const cs = delayCs();
  const fps = Math.round((100 / cs) * 10) / 10;
  delayValue.textContent = `${fps} fps (${cs * 10} ms)`;
  const matching = [...speedPreset.options].some(opt => Number(opt.value) === cs);
  if (matching) speedPreset.value = String(cs);
}

function updateFormatUi() {
  const fmt = selectedFormat();
  if (fmt === "png") {
    download.textContent = "Download PNG";
    exportHint.textContent = "Save the current preview frame as a lossless PNG. Use Pause or ◀ ▶ to pick a frame.";
  } else if (fmt === "jxl") {
    download.textContent = "Download JXL";
    exportHint.textContent = "Save the current preview frame as a lossless JPEG XL (.jxl). Use Pause or ◀ ▶ to pick a frame.";
  } else {
    download.textContent = "Download GIF";
    exportHint.textContent = "Save the animation as an animated GIF. Nothing leaves your device.";
  }
}

function updateDimensionsAndScale() {
  updateFormatUi();
  scaleRow.hidden = usingBgImage();
  sceneMetrics = computeSceneMetrics();
  if (!sceneMetrics || !sceneMetrics.hasPets) {
    dimensions.textContent = usingBgImage() ? `${bgImage.width} × ${bgImage.height} px` : "";
    download.disabled = true;
    if (!usingBgImage()) {
      windowBox.style.removeProperty("--window-width");
      canvas.style.removeProperty("width");
      canvas.style.removeProperty("height");
    } else {
      windowBox.style.setProperty("--window-width", Math.max(840, bgImage.width + 470) + "px");
      canvas.style.width = bgImage.width + "px";
      canvas.style.removeProperty("height");
    }
    return;
  }
  const scale = sceneMetrics.exportScale;
  const outW = sceneMetrics.width * scale;
  const outH = sceneMetrics.height * scale;
  const fmt = selectedFormat();
  if (fmt === "gif") {
    const duration = ((sceneMetrics.frameCount * delayCs()) / 100).toFixed(2);
    dimensions.textContent = `${outW} × ${outH} px · ${sceneMetrics.frameCount} frames · ${duration}s`;
  } else {
    dimensions.textContent = `${outW} × ${outH} px · Frame ${frameIndex + 1} / ${sceneMetrics.frameCount}`;
  }
  // Expand the window box for wide previews, and keep height auto so narrower
  // viewports scale the canvas proportionally instead of stretching it vertically.
  windowBox.style.setProperty("--window-width", Math.max(840, outW + 470) + "px");
  canvas.style.width = outW + "px";
  canvas.style.removeProperty("height");

  const anyLoading = pets.some(entry => entry.loading);
  const tooLargeSide = outW > IMAGE_LIMITS.maxScaledSide || outH > IMAGE_LIMITS.maxScaledSide;
  const tooLargeJxl = fmt === "jxl" && outW * outH > IMAGE_LIMITS.maxJxlPixels;
  const missingBg = backgroundSelect.value === "image" && !bgImage;
  download.disabled = encoding || anyLoading || tooLargeSide || tooLargeJxl || missingBg;
  if (tooLargeJxl) {
    exportStatus.textContent = `At ${scale}×, JPEG XL is limited to 1 MP (1024 × 1024). Choose a smaller scale or PNG.`;
    exportStatus.classList.add("error");
  } else if (tooLargeSide) {
    exportStatus.textContent = `At ${scale}×, this image exceeds ${IMAGE_LIMITS.maxScaledSide} px. Choose a smaller scale.`;
    exportStatus.classList.add("error");
  } else if (missingBg) {
    exportStatus.textContent = "Choose a background image or switch Background to Transparent or Solid color.";
    exportStatus.classList.remove("error");
  } else if (!encoding) {
    exportStatus.classList.remove("error");
    if (exportStatus.textContent.startsWith("At ") || exportStatus.textContent.startsWith("Choose a background")) {
      exportStatus.textContent = "";
    }
  }
}

function collectNotices() {
  const notices = [];
  for (const entry of pets) {
    for (const item of entry.render?.notices ?? entry.sessionInfo?.notices ?? []) notices.push(item);
    if (entry.render?.truncated) notices.push(`${entry.name}: clipped to ${IMAGE_LIMITS.maxFrames} frames.`);
  }
  if (bgImage?.scaled) {
    notices.push(`Background image was scaled to ${bgImage.width} × ${bgImage.height} px.`);
  }
  showNotices(notices);
}

function refreshScene() {
  syncPlacementControls();
  collectNotices();
  if (!readyPets().length && !usingBgImage()) {
    stopPlayback();
    sceneMetrics = null;
    lastHitBoxes = [];
    canvas.hidden = true;
    playback.hidden = true;
    const current = activePet();
    if (current?.error) showMessage(current.error, true);
    else if (current?.loading) showMessage(current.statusText || "Loading your pet…");
    else showMessage("No pet selected");
    updateDimensionsAndScale();
    return;
  }
  drawSceneFrame(frameIndex);
  startPlayback();
  updateDimensionsAndScale();
}

function updateDropText() {
  if (!pets.length) {
    filenameLabel.textContent = "Choose a .pet file…";
    dropHint.textContent = "or drag one or more here";
  } else if (pets.length >= IMAGE_LIMITS.maxPets) {
    filenameLabel.textContent = `Maximum ${IMAGE_LIMITS.maxPets} pets loaded`;
    dropHint.textContent = "Remove a pet below to add another.";
  } else {
    filenameLabel.textContent = "+ Add another .pet file…";
    dropHint.textContent = `${pets.length} of ${IMAGE_LIMITS.maxPets} pets loaded · drag more here`;
  }
  petInput.disabled = pets.length >= IMAGE_LIMITS.maxPets;
}

function renderPetList() {
  updateDropText();
  petList.hidden = pets.length === 0;
  petList.replaceChildren(...pets.map((entry, index) => {
    const li = document.createElement("li");
    li.dataset.petId = String(entry.id);
    if (entry.id === activePetId) li.classList.add("selected");

    const selectBtn = document.createElement("button");
    selectBtn.type = "button";
    selectBtn.className = "pet-select";
    const badge = entry.error ? " (error)" : entry.loading ? " (loading…)" : "";
    selectBtn.textContent = entry.name + badge;
    selectBtn.title = entry.file.name;
    selectBtn.onclick = () => selectActivePet(entry.id);

    const actions = document.createElement("span");
    actions.className = "pet-actions";
    if (pets.length > 1) {
      const backBtn = document.createElement("button");
      backBtn.type = "button";
      backBtn.textContent = "↓";
      backBtn.title = "Send backward";
      backBtn.setAttribute("aria-label", `Send ${entry.name} backward`);
      backBtn.disabled = index === 0;
      backBtn.onclick = () => movePetLayer(entry.id, -1);

      const fwdBtn = document.createElement("button");
      fwdBtn.type = "button";
      fwdBtn.textContent = "↑";
      fwdBtn.title = "Bring forward";
      fwdBtn.setAttribute("aria-label", `Bring ${entry.name} forward`);
      fwdBtn.disabled = index === pets.length - 1;
      fwdBtn.onclick = () => movePetLayer(entry.id, 1);

      actions.append(backBtn, fwdBtn);
    }

    const removeBtn = document.createElement("button");
    removeBtn.type = "button";
    removeBtn.textContent = "×";
    removeBtn.title = `Remove ${entry.name}`;
    removeBtn.setAttribute("aria-label", `Remove ${entry.name}`);
    removeBtn.onclick = () => removePet(entry.id);
    actions.append(removeBtn);

    li.append(selectBtn, actions);
    return li;
  }));
}

function movePetLayer(id, delta) {
  const index = pets.findIndex(entry => entry.id === id);
  const target = index + delta;
  if (index < 0 || target < 0 || target >= pets.length) return;
  const [moved] = pets.splice(index, 1);
  pets.splice(target, 0, moved);
  renderPetList();
  refreshScene();
}

function removePet(id) {
  const index = pets.findIndex(entry => entry.id === id);
  if (index < 0) return;
  const [removed] = pets.splice(index, 1);
  clearTimeout(removed.loadTimer);
  clearTimeout(removed.renderTimer);
  if (removed.worker && removed.worker === encodeWorker) {
    encoding = false;
    encodeWorker = null;
  }
  removed.worker?.terminate();
  if (activePetId === id) {
    activePetId = pets[Math.min(index, pets.length - 1)]?.id ?? null;
  }
  renderPetList();
  syncControlsFromActivePet();
  refreshScene();
}

function syncAngleOutputs() {
  yawValue.textContent = yawInput.value + "°";
  pitchValue.textContent = pitchInput.value + "°";
  rollValue.textContent = rollInput.value + "°";
}

function applyViewPresetAngles(entry) {
  if (!entry) return;
  const view = entry.anim.view;
  let yaw = 0, pitch = 0, roll = 0;
  if (view === "portrait" && entry.sessionInfo?.headShot) {
    yaw = turnToDegrees(entry.sessionInfo.headShot.actorRotation.yaw);
    pitch = turnToDegrees(entry.sessionInfo.headShot.actorRotation.pitch);
    roll = turnToDegrees(entry.sessionInfo.headShot.actorRotation.roll);
  } else if (VIEW_PRESETS[view]) {
    yaw = turnToDegrees(VIEW_PRESETS[view].yaw);
    pitch = turnToDegrees(VIEW_PRESETS[view].pitch);
    roll = turnToDegrees(VIEW_PRESETS[view].roll);
  }
  entry.anim.yaw = Math.max(-180, Math.min(180, yaw));
  entry.anim.pitch = Math.max(-90, Math.min(90, pitch));
  entry.anim.roll = Math.max(-90, Math.min(90, roll));
  entry.anim.customAngles = false;
  if (entry.id === activePetId) {
    yawInput.value = String(entry.anim.yaw);
    pitchInput.value = String(entry.anim.pitch);
    rollInput.value = String(entry.anim.roll);
    syncAngleOutputs();
  }
}

function syncExpressionControls() {
  const portraitOption = expressionSelect.querySelector('option[value="portrait"]');
  const isPortrait = viewSelect.value === "portrait";
  portraitOption.disabled = !isPortrait;
  if (!isPortrait && expressionSelect.value === "portrait") {
    expressionSelect.value = "normal";
    const entry = activePet();
    if (entry) entry.anim.expression = "normal";
  }
  blinkCheck.disabled = expressionSelect.value === "closed";
}

function syncBackgroundControls() {
  const mode = backgroundSelect.value;
  bgColor.hidden = mode !== "solid";
  bgImageControls.hidden = mode !== "image";
  stage.classList.toggle("transparent", mode === "transparent" || (mode === "image" && (!bgImage || bgImage.hasAlpha)));
}

function syncPlacementControls() {
  const entry = activePet();
  const visible = canMovePets() && Boolean(entry?.render);
  placementBox.hidden = !visible;
  if (!visible) return;
  if (usingBgImage()) {
    petXInput.min = "0";
    petXInput.max = String(bgImage.width);
    petYInput.min = "0";
    petYInput.max = String(bgImage.height + Math.round((entry.render.height * entry.placement.scale) / 2));
  } else {
    const xBound = Math.max(400, Math.abs(Math.round(entry.placement.x)) + 100);
    const yBound = Math.max(250, Math.abs(Math.round(entry.placement.y)) + 100);
    petXInput.min = String(-xBound);
    petXInput.max = String(xBound);
    petYInput.min = String(-yBound);
    petYInput.max = String(yBound);
  }
  petScaleInput.value = String(entry.placement.scale);
  petScaleValue.textContent = formatScale(entry.placement.scale);
  petXInput.value = String(Math.round(entry.placement.x));
  petXValue.textContent = `${Math.round(entry.placement.x)} px`;
  petYInput.value = String(Math.round(entry.placement.y));
  petYValue.textContent = `${Math.round(entry.placement.y)} px`;
}

function populatePresets(entry) {
  if (!entry?.sessionInfo) return;
  presetSelect.replaceChildren(...entry.sessionInfo.presets.map(item => new Option(item.label, item.id)));
  if (!entry.anim.presetId || !entry.sessionInfo.presets.some(item => item.id === entry.anim.presetId)) {
    const first = entry.sessionInfo.presets[0];
    entry.anim.presetId = first.id;
    entry.anim.inPlace = Boolean(first?.inPlace);
  }
  presetSelect.value = entry.anim.presetId;
}

function populateClipList(entry, keepClip = null) {
  if (!entry?.sessionInfo) return;
  const query = entry.anim.clipSearch.trim();
  const filterStanding = entry.anim.standingOnly && entry.standingSet !== null;
  const filtered = entry.sessionInfo.clips.filter(row => {
    if (filterStanding && !entry.standingSet.has(row.clip)) return false;
    if (query && !String(row.clip).includes(query)) return false;
    return true;
  });
  const previous = keepClip ?? entry.anim.clip;
  clipList.replaceChildren(...filtered.map(row =>
    new Option(`Clip ${row.clip} (${row.frames} frames)`, String(row.clip))));
  if (!filtered.length) {
    clipList.add(new Option("No matching clips", ""));
    entry.anim.clip = null;
    return;
  }
  if (previous !== null && filtered.some(row => row.clip === previous)) {
    clipList.value = String(previous);
    entry.anim.clip = previous;
  } else {
    clipList.selectedIndex = 0;
    entry.anim.clip = filtered[0].clip;
  }
}

const hexRows = [...hex.querySelectorAll(".file")].map(row => {
  const input = row.querySelector("input");
  const label = row.querySelector("span");
  const remove = row.querySelector("button");
  const hint = label.textContent;
  return { input, label, remove, hint };
});

function syncHexControls(entry) {
  const state = entry?.hex ?? { breed: null, palette: null, textures: [], texturedIrises: false, enableTransparency: false };
  hexScope.textContent = entry ? `For ${entry.name}` : "Breed, palette & textures";
  const filesByInput = [
    state.breed ? [state.breed] : [],
    state.palette ? [state.palette] : [],
    state.textures ?? [],
  ];
  hexRows.forEach((row, index) => {
    const list = filesByInput[index];
    row.remove.hidden = !list.length;
    row.label.textContent = list.length ? list.map(file => file.name).join(", ") : row.hint;
  });
  irisesCheck.checked = Boolean(state.texturedIrises);
  transparentCheck.checked = Boolean(state.enableTransparency);
  const hasAny = Boolean(state.breed || state.palette || state.textures.length || state.texturedIrises || state.enableTransparency);
  resetHex.disabled = !entry || !hasAny;
}

function syncControlsFromActivePet() {
  const entry = activePet();
  syncHexControls(entry);
  if (!entry || !entry.sessionInfo) {
    animationFieldset.disabled = true;
    cameraFieldset.disabled = true;
    syncPlacementControls();
    return;
  }
  animationFieldset.disabled = false;
  cameraFieldset.disabled = false;

  const isPreset = entry.anim.clipMode !== "all";
  document.querySelector(`input[name="clipMode"][value="${isPreset ? "preset" : "all"}"]`).checked = true;
  presetPicker.hidden = !isPreset;
  allClipsPicker.hidden = isPreset;
  populatePresets(entry);
  clipSearch.value = entry.anim.clipSearch;
  standingOnly.checked = entry.anim.standingOnly;
  populateClipList(entry, entry.anim.clip);
  inPlace.checked = entry.anim.inPlace;

  viewSelect.value = entry.anim.view;
  motionSelect.value = entry.anim.motion;
  yawInput.value = String(entry.anim.yaw);
  pitchInput.value = String(entry.anim.pitch);
  rollInput.value = String(entry.anim.roll);
  syncAngleOutputs();
  expressionSelect.value = entry.anim.expression;
  blinkCheck.checked = entry.anim.blink;
  syncExpressionControls();
  syncPlacementControls();
}

function selectActivePet(id) {
  if (activePetId === id) return;
  activePetId = id;
  renderPetList();
  syncControlsFromActivePet();
  if (sceneMetrics) drawSceneFrame(frameIndex);
}

function activeClipConfig(entry) {
  if (!entry?.sessionInfo) return null;
  if (entry.anim.clipMode === "preset") {
    const preset = entry.sessionInfo.presets.find(item => item.id === entry.anim.presetId) ?? entry.sessionInfo.presets[0];
    return {
      clip: preset.clip,
      label: preset.id,
      start: preset.start ?? 0,
      end: preset.end,
    };
  }
  const clip = Number(entry.anim.clip);
  if (!Number.isInteger(clip)) return null;
  return { clip, label: "clip-" + clip, start: 0, end: undefined };
}

function renderOptionsFor(entry) {
  const clipCfg = activeClipConfig(entry);
  if (!clipCfg) return null;
  return {
    clip: clipCfg.clip,
    start: clipCfg.start,
    end: clipCfg.end,
    view: entry.anim.view,
    yaw: entry.anim.customAngles ? degreesToTurn(entry.anim.yaw) : null,
    pitch: entry.anim.customAngles ? degreesToTurn(entry.anim.pitch) : null,
    roll: entry.anim.customAngles ? degreesToTurn(entry.anim.roll) : null,
    motion: entry.anim.motion,
    expression: entry.anim.expression,
    blink: entry.anim.blink,
    inPlace: entry.anim.inPlace,
  };
}

function requestPetRender(entry, debounceMs = 0) {
  if (!entry?.worker || !entry.sessionInfo) return;
  clearTimeout(entry.renderTimer);
  const run = () => {
    const options = renderOptionsFor(entry);
    if (!options) return;
    entry.requestId++;
    entry.loading = true;
    entry.statusText = `Rendering ${entry.name}…`;
    exportStatus.textContent = "";
    exportStatus.classList.remove("error");
    download.disabled = true;
    renderPetList();
    if (!readyPets().length && !usingBgImage()) showMessage("Rendering frames…");
    entry.worker.postMessage({ type: "render", id: entry.requestId, options });
  };
  if (debounceMs > 0) entry.renderTimer = setTimeout(run, debounceMs);
  else run();
}

function placePetInitially(entry) {
  if (!entry.render) return;
  if (usingBgImage()) {
    const count = Math.max(1, pets.length);
    const index = Math.max(0, pets.findIndex(item => item.id === entry.id));
    entry.placement.scale = suggestPetScale(entry.render.height, bgImage.width, bgImage.height);
    entry.placement.x = Math.round(((index + 1) / (count + 1)) * bgImage.width);
    entry.placement.y = Math.round(bgImage.height * 0.82);
    entry.placement.placed = true;
    return;
  }
  const others = readyPets().filter(item => item.id !== entry.id);
  if (!others.length) {
    entry.placement.x = 0;
    entry.placement.y = 0;
    entry.placement.scale = 1;
    entry.placement.placed = true;
    return;
  }
  let rightEdge = -Infinity;
  for (const other of others) {
    const half = ((other.render.width * other.placement.scale) / 2);
    rightEdge = Math.max(rightEdge, other.placement.x + half);
  }
  entry.placement.scale = 1;
  entry.placement.x = Math.round(rightEdge + entry.render.width / 2 + 12);
  entry.placement.y = 0;
  entry.placement.placed = true;
}

function arrangePetsForBackground() {
  const ready = readyPets();
  if (!ready.length) return;
  if (usingBgImage()) {
    ready.forEach((entry, index) => {
      entry.placement.scale = suggestPetScale(entry.render.height, bgImage.width, bgImage.height);
      entry.placement.x = Math.round(((index + 1) / (ready.length + 1)) * bgImage.width);
      entry.placement.y = Math.round(bgImage.height * 0.82);
      entry.placement.placed = true;
    });
  } else {
    let cursor = 0;
    ready.forEach((entry, index) => {
      entry.placement.scale = 1;
      entry.placement.x = index === 0 ? 0 : Math.round(cursor + entry.render.width / 2 + 12);
      entry.placement.y = 0;
      cursor = entry.placement.x + entry.render.width / 2;
      entry.placement.placed = true;
    });
  }
}

function startPetWorker(entry) {
  const current = new Worker(new URL("./worker.js", import.meta.url), { type: "module" });
  entry.worker = current;
  current.onerror = () => {
    if (entry.worker !== current) return;
    current.terminate();
    entry.worker = null;
    entry.sessionInfo = null;
    entry.loading = false;
    entry.error = "Petz Image Maker didn’t start. Try reloading the page.";
    renderPetList();
    if (entry.id === activePetId) syncControlsFromActivePet();
    refreshScene();
  };
  const selection = {
    file: entry.file,
    options: {
      breed: entry.hex.breed ?? undefined,
      palette: entry.hex.palette ?? undefined,
      textures: entry.hex.textures,
      texturedIrises: entry.hex.texturedIrises,
      enableTransparency: entry.hex.enableTransparency,
    },
  };
  current.onmessage = ({ data }) => {
    if (entry.worker !== current) {
      data?.port?.close?.();
      return;
    }
    if (data.type === "request") {
      data.port.postMessage(selection);
      data.port.close();
      return;
    }
    if (data.type === "status") {
      entry.statusText = data.message;
      if (!readyPets().length && !usingBgImage()) showMessage(data.message);
      return;
    }
    if (data.type === "error") {
      current.terminate();
      entry.worker = null;
      entry.sessionInfo = null;
      entry.render = null;
      entry.loading = false;
      entry.error = data.message;
      renderPetList();
      if (entry.id === activePetId) syncControlsFromActivePet();
      refreshScene();
      return;
    }
    if (data.type === "ready") {
      entry.sessionInfo = data;
      entry.standingSet = null;
      entry.error = null;
      if (!entry.anim.presetId) {
        const first = data.presets[0];
        entry.anim.presetId = first.id;
        entry.anim.clip = first.clip;
        entry.anim.inPlace = Boolean(first?.inPlace);
        applyViewPresetAngles(entry);
      }
      if (entry.id === activePetId) syncControlsFromActivePet();
      requestPetRender(entry, 0);
      return;
    }
    if (data.type === "standingLoops") {
      entry.standingSet = new Set(data.clips);
      if (entry.id === activePetId) {
        populateClipList(entry, entry.anim.clip);
        if (entry.anim.clipMode === "all") requestPetRender(entry, 0);
      }
      return;
    }
    if (data.type === "rendered") {
      if (data.id !== entry.requestId) return;
      entry.loading = false;
      entry.error = null;
      entry.render = data;
      if (!entry.placement.placed) placePetInitially(entry);
      renderPetList();
      if (entry.id === activePetId) syncPlacementControls();
      frameIndex = 0;
      refreshScene();
      return;
    }
    if (data.type === "encoded") {
      if (data.id !== encodeId) return;
      encoding = false;
      encodeWorker = null;
      updateDimensionsAndScale();
      const filename = `${exportStem()}.gif`;
      triggerDownload(new Blob([data.bytes], { type: "image/gif" }), filename);
      const sizeText = formatBytes(data.bytes.length);
      exportStatus.textContent = data.quantized
        ? `Saved ${filename} (${sizeText}, reduced to ${data.colors} colors)`
        : `Saved ${filename} (${sizeText})`;
      result.textContent = sizeText;
      return;
    }
    if (data.type === "renderError") {
      if (data.id === encodeId && encoding) {
        encoding = false;
        encodeWorker = null;
        updateDimensionsAndScale();
        exportStatus.textContent = data.message;
        exportStatus.classList.add("error");
      } else if (data.id === entry.requestId) {
        entry.loading = false;
        entry.render = null;
        entry.error = data.message;
        renderPetList();
        refreshScene();
      }
    }
  };
}

function rebuildPet(entry) {
  if (!entry) return;
  clearTimeout(entry.loadTimer);
  clearTimeout(entry.renderTimer);
  entry.worker?.terminate();
  entry.worker = null;
  entry.sessionInfo = null;
  entry.render = null;
  entry.error = null;
  entry.loading = true;
  entry.statusText = `Loading ${entry.name}…`;
  if (!/\.pet$/i.test(entry.file.name)) {
    entry.loading = false;
    entry.error = "Choose a file ending in .pet.";
  } else if (!entry.file.size) {
    entry.loading = false;
    entry.error = "This file is empty. Choose another .pet file.";
  } else if (entry.file.size > PET_INSPECTION_MAX_BYTES) {
    entry.loading = false;
    entry.error = "Choose a .pet file no larger than 16 MB.";
  } else {
    entry.loadTimer = setTimeout(() => startPetWorker(entry), 120);
  }
  renderPetList();
  if (entry.id === activePetId) syncControlsFromActivePet();
  refreshScene();
}

function addPets(fileList) {
  const files = [...(fileList ?? [])].filter(Boolean);
  if (!files.length) return;
  let lastAdded = null;
  for (const file of files) {
    if (pets.length >= IMAGE_LIMITS.maxPets) break;
    const entry = {
      id: nextPetId++,
      file,
      name: file.name.replace(/\.pet$/i, "") || "Pet",
      worker: null,
      loadTimer: null,
      renderTimer: null,
      requestId: 0,
      sessionInfo: null,
      standingSet: null,
      loading: true,
      statusText: "Loading your pet…",
      error: null,
      render: null,
      hex: { breed: null, palette: null, textures: [], texturedIrises: false, enableTransparency: false },
      anim: {
        clipMode: "preset",
        presetId: null,
        clip: null,
        clipSearch: "",
        standingOnly: false,
        inPlace: false,
        view: "portrait",
        motion: "still",
        customAngles: false,
        yaw: 72,
        pitch: 0,
        roll: 0,
        expression: "portrait",
        blink: true,
      },
      placement: { x: 0, y: 0, scale: 1, placed: false },
    };
    pets.push(entry);
    lastAdded = entry;
    rebuildPet(entry);
  }
  if (lastAdded) {
    activePetId = lastAdded.id;
    renderPetList();
    syncControlsFromActivePet();
  }
}

async function decodeUploadedImage(file) {
  if (!file.size || file.size > IMAGE_LIMITS.maxBackgroundBytes) {
    throw RangeError("Choose an image no larger than 16 MB.");
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  let sourceWidth, sourceHeight, sourceRgba = null, bitmap = null;
  if (browserPictureJxlFile(bytes)) {
    const decoded = await browserPictureKeeper().chosen(bytes);
    if (!decoded?.rgba) throw Error("Couldn’t decode that JPEG XL image.");
    sourceWidth = decoded.width;
    sourceHeight = decoded.height;
    sourceRgba = decoded.rgba;
  } else {
    bitmap = await createImageBitmap(file);
    sourceWidth = bitmap.width;
    sourceHeight = bitmap.height;
  }
  try {
    const fitted = fitBackgroundSize(sourceWidth, sourceHeight, IMAGE_LIMITS.maxBackgroundSide);
    let rgba;
    if (sourceRgba && !fitted.scaled) {
      rgba = new Uint8ClampedArray(sourceRgba.buffer, sourceRgba.byteOffset, sourceRgba.byteLength).slice();
    } else {
      const tmp = document.createElement("canvas");
      tmp.width = fitted.width;
      tmp.height = fitted.height;
      const tctx = tmp.getContext("2d");
      if (sourceRgba) {
        const srcCanvas = document.createElement("canvas");
        srcCanvas.width = sourceWidth;
        srcCanvas.height = sourceHeight;
        srcCanvas.getContext("2d").putImageData(
          new ImageData(new Uint8ClampedArray(sourceRgba.buffer, sourceRgba.byteOffset, sourceRgba.byteLength), sourceWidth, sourceHeight),
          0,
          0,
        );
        tctx.drawImage(srcCanvas, 0, 0, fitted.width, fitted.height);
      } else {
        tctx.drawImage(bitmap, 0, 0, fitted.width, fitted.height);
      }
      rgba = new Uint8ClampedArray(tctx.getImageData(0, 0, fitted.width, fitted.height).data);
    }
    let hasAlpha = false;
    for (let i = 3; i < rgba.length; i += 4) {
      if (rgba[i] < 255) { hasAlpha = true; break; }
    }
    return { name: file.name, width: fitted.width, height: fitted.height, rgba, hasAlpha, scaled: fitted.scaled };
  } finally {
    bitmap?.close();
  }
}

async function selectBackgroundImage(file) {
  if (!file) return;
  bgImageStatus.textContent = "Loading background image…";
  bgImageStatus.classList.remove("error");
  bgImageStatus.hidden = false;
  try {
    bgImage = await decodeUploadedImage(file);
    bgImageName.textContent = `${bgImage.name} (${bgImage.width} × ${bgImage.height})`;
    removeBgImage.hidden = false;
    bgImageStatus.hidden = true;
    backgroundSelect.value = "image";
    syncBackgroundControls();
    arrangePetsForBackground();
    refreshScene();
  } catch (error) {
    bgImageStatus.textContent = error?.message || "Couldn’t open that image. Try a PNG, JPEG, BMP or JPEG XL file.";
    bgImageStatus.classList.add("error");
    bgImageStatus.hidden = false;
  }
}

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.download = filename;
  link.href = url;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

function exportStem() {
  const loaded = readyPets();
  if (loaded.length === 1) {
    const clipCfg = activeClipConfig(loaded[0]);
    return `${sanitizeStem(loaded[0].file.name)}-${clipCfg?.label ?? "image"}`;
  }
  return loaded.slice(0, 3).map(entry => sanitizeStem(entry.file.name)).join("-") || "petz-image";
}

function canvasPointerCoords(event) {
  const rect = canvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return { x: 0, y: 0 };
  return {
    x: ((event.clientX - rect.left) * canvas.width) / rect.width,
    y: ((event.clientY - rect.top) * canvas.height) / rect.height,
  };
}

canvas.addEventListener("pointerdown", event => {
  if (!canMovePets() || event.button > 0) return;
  const rect = canvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  const pt = canvasPointerCoords(event);
  const hitId = hitTestPet(lastHitBoxes, pt.x, pt.y);
  if (hitId === null) return;
  event.preventDefault();
  selectActivePet(hitId);
  const entry = activePet();
  if (!entry) return;
  dragState = {
    pointerId: event.pointerId,
    petId: hitId,
    startClientX: event.clientX,
    startClientY: event.clientY,
    scaleX: canvas.width / rect.width,
    scaleY: canvas.height / rect.height,
    startX: entry.placement.x,
    startY: entry.placement.y,
  };
  canvas.classList.add("dragging");
  canvas.setPointerCapture?.(event.pointerId);
});

canvas.addEventListener("pointermove", event => {
  if (!dragState || event.pointerId !== dragState.pointerId) return;
  const entry = pets.find(item => item.id === dragState.petId);
  if (!entry) return;
  let nx = Math.round(dragState.startX + (event.clientX - dragState.startClientX) * dragState.scaleX);
  let ny = Math.round(dragState.startY + (event.clientY - dragState.startClientY) * dragState.scaleY);
  if (usingBgImage()) {
    nx = Math.max(0, Math.min(bgImage.width, nx));
    ny = Math.max(0, Math.min(bgImage.height + Math.round((entry.render.height * entry.placement.scale) / 2), ny));
  }
  entry.placement.x = nx;
  entry.placement.y = ny;
  syncPlacementControls();
  drawSceneFrame(frameIndex);
  updateDimensionsAndScale();
});

function endDrag(event) {
  if (!dragState || (event && event.pointerId !== dragState.pointerId)) return;
  canvas.releasePointerCapture?.(dragState.pointerId);
  canvas.classList.remove("dragging");
  dragState = null;
}
canvas.addEventListener("pointerup", endDrag);
canvas.addEventListener("pointercancel", endDrag);

petInput.onchange = event => {
  addPets(event.target.files);
  event.target.value = "";
};
drop.ondragover = event => { event.preventDefault(); drop.classList.add("over"); };
drop.ondragleave = () => drop.classList.remove("over");
drop.ondrop = event => {
  event.preventDefault();
  drop.classList.remove("over");
  addPets(event.dataTransfer.files);
};

hexRows[0].remove.onclick = () => {
  const entry = activePet();
  if (!entry) return;
  entry.hex.breed = null;
  breedInput.value = "";
  syncHexControls(entry);
  rebuildPet(entry);
};
hexRows[1].remove.onclick = () => {
  const entry = activePet();
  if (!entry) return;
  entry.hex.palette = null;
  paletteInput.value = "";
  syncHexControls(entry);
  rebuildPet(entry);
};
hexRows[2].remove.onclick = () => {
  const entry = activePet();
  if (!entry) return;
  entry.hex.textures = [];
  texturesInput.value = "";
  syncHexControls(entry);
  rebuildPet(entry);
};

breedInput.onchange = () => {
  const entry = activePet();
  if (!entry) return;
  entry.hex.breed = breedInput.files[0] ?? null;
  breedInput.value = "";
  syncHexControls(entry);
  rebuildPet(entry);
};
paletteInput.onchange = () => {
  const entry = activePet();
  if (!entry) return;
  entry.hex.palette = paletteInput.files[0] ?? null;
  paletteInput.value = "";
  syncHexControls(entry);
  rebuildPet(entry);
};
texturesInput.onchange = () => {
  const entry = activePet();
  if (!entry) return;
  entry.hex.textures = [...texturesInput.files];
  texturesInput.value = "";
  syncHexControls(entry);
  rebuildPet(entry);
};
irisesCheck.onchange = () => {
  const entry = activePet();
  if (!entry) return;
  entry.hex.texturedIrises = irisesCheck.checked;
  syncHexControls(entry);
  rebuildPet(entry);
};
transparentCheck.onchange = () => {
  const entry = activePet();
  if (!entry) return;
  entry.hex.enableTransparency = transparentCheck.checked;
  syncHexControls(entry);
  rebuildPet(entry);
};
resetHex.onclick = () => {
  const entry = activePet();
  if (!entry) return;
  entry.hex = { breed: null, palette: null, textures: [], texturedIrises: false, enableTransparency: false };
  breedInput.value = paletteInput.value = texturesInput.value = "";
  syncHexControls(entry);
  rebuildPet(entry);
};

for (const radio of document.querySelectorAll('input[name="clipMode"]')) {
  radio.onchange = () => {
    const entry = activePet();
    if (!entry) return;
    entry.anim.clipMode = radio.value;
    const isPreset = entry.anim.clipMode === "preset";
    presetPicker.hidden = !isPreset;
    allClipsPicker.hidden = isPreset;
    requestPetRender(entry, 0);
  };
}
presetSelect.onchange = () => {
  const entry = activePet();
  if (!entry) return;
  entry.anim.presetId = presetSelect.value;
  const preset = entry.sessionInfo?.presets.find(item => item.id === presetSelect.value);
  if (preset) {
    entry.anim.inPlace = Boolean(preset.inPlace);
    inPlace.checked = entry.anim.inPlace;
  }
  requestPetRender(entry, 0);
};
clipSearch.oninput = () => {
  const entry = activePet();
  if (!entry) return;
  entry.anim.clipSearch = clipSearch.value;
  populateClipList(entry);
};
standingOnly.onchange = () => {
  const entry = activePet();
  if (!entry) return;
  entry.anim.standingOnly = standingOnly.checked;
  if (entry.anim.standingOnly && !entry.standingSet && entry.worker && entry.sessionInfo) {
    entry.worker.postMessage({ type: "standingLoops", id: ++entry.requestId });
    return;
  }
  populateClipList(entry);
  requestPetRender(entry, 0);
};
clipList.onchange = () => {
  const entry = activePet();
  if (!entry) return;
  entry.anim.clip = clipList.value ? Number(clipList.value) : null;
  requestPetRender(entry, 0);
};
inPlace.onchange = () => {
  const entry = activePet();
  if (!entry) return;
  entry.anim.inPlace = inPlace.checked;
  requestPetRender(entry, 0);
};

viewSelect.onchange = () => {
  const entry = activePet();
  if (!entry) return;
  entry.anim.view = viewSelect.value;
  applyViewPresetAngles(entry);
  syncExpressionControls();
  requestPetRender(entry, 0);
};
motionSelect.onchange = () => {
  const entry = activePet();
  if (!entry) return;
  entry.anim.motion = motionSelect.value;
  requestPetRender(entry, 0);
};
for (const [slider, key] of [[yawInput, "yaw"], [pitchInput, "pitch"], [rollInput, "roll"]]) {
  slider.oninput = () => {
    const entry = activePet();
    if (!entry) return;
    entry.anim.customAngles = true;
    entry.anim[key] = Number(slider.value);
    syncAngleOutputs();
    requestPetRender(entry, 120);
  };
}
resetAngles.onclick = () => {
  const entry = activePet();
  if (!entry) return;
  applyViewPresetAngles(entry);
  requestPetRender(entry, 0);
};
expressionSelect.onchange = () => {
  const entry = activePet();
  if (!entry) return;
  entry.anim.expression = expressionSelect.value;
  syncExpressionControls();
  requestPetRender(entry, 0);
};
blinkCheck.onchange = () => {
  const entry = activePet();
  if (!entry) return;
  entry.anim.blink = blinkCheck.checked;
  requestPetRender(entry, 0);
};

backgroundSelect.onchange = () => {
  syncBackgroundControls();
  if (backgroundSelect.value === "image" && bgImage) arrangePetsForBackground();
  else if (backgroundSelect.value !== "image") arrangePetsForBackground();
  refreshScene();
};
bgColor.oninput = () => {
  if (sceneMetrics) drawSceneFrame(frameIndex);
};
bgImageInput.onchange = event => {
  void selectBackgroundImage(event.target.files[0]);
  event.target.value = "";
};
removeBgImage.onclick = () => {
  bgImage = null;
  bgImageName.textContent = "PNG, JPEG, BMP or JPEG XL";
  removeBgImage.hidden = true;
  bgImageStatus.hidden = true;
  if (backgroundSelect.value === "image") backgroundSelect.value = "transparent";
  syncBackgroundControls();
  arrangePetsForBackground();
  refreshScene();
};

petScaleInput.oninput = () => {
  const entry = activePet();
  if (!entry) return;
  entry.placement.scale = Number(petScaleInput.value) || 1;
  syncPlacementControls();
  refreshScene();
};
petXInput.oninput = () => {
  const entry = activePet();
  if (!entry) return;
  entry.placement.x = Number(petXInput.value) || 0;
  syncPlacementControls();
  drawSceneFrame(frameIndex);
  updateDimensionsAndScale();
};
petYInput.oninput = () => {
  const entry = activePet();
  if (!entry) return;
  entry.placement.y = Number(petYInput.value) || 0;
  syncPlacementControls();
  drawSceneFrame(frameIndex);
  updateDimensionsAndScale();
};
centerPetButton.onclick = () => {
  const entry = activePet();
  if (!entry) return;
  if (usingBgImage()) {
    entry.placement.x = Math.round(bgImage.width / 2);
    entry.placement.y = Math.round(bgImage.height * 0.82);
  } else {
    entry.placement.x = 0;
    entry.placement.y = 0;
  }
  syncPlacementControls();
  refreshScene();
};

shadowCheck.onchange = () => refreshScene();

for (const radio of document.querySelectorAll('input[name="scale"]')) {
  radio.onchange = () => updateDimensionsAndScale();
}
for (const radio of document.querySelectorAll('input[name="format"]')) {
  radio.onchange = () => {
    updateDimensionsAndScale();
    if (sceneMetrics) drawSceneFrame(frameIndex);
  };
}
speedPreset.onchange = () => {
  delayInput.value = speedPreset.value;
  updateDelayLabel();
  updateDimensionsAndScale();
};
delayInput.oninput = () => {
  updateDelayLabel();
  updateDimensionsAndScale();
};

togglePlay.onclick = () => {
  playing = !playing;
  startPlayback();
};
prevFrame.onclick = () => {
  playing = false;
  startPlayback();
  drawSceneFrame(frameIndex - 1);
  updateDimensionsAndScale();
};
nextFrame.onclick = () => {
  playing = false;
  startPlayback();
  drawSceneFrame(frameIndex + 1);
  updateDimensionsAndScale();
};

download.onclick = async () => {
  const loaded = readyPets();
  if (!loaded.length || !sceneMetrics || encoding) return;
  const fmt = selectedFormat();
  encoding = true;
  encodeId++;
  const currentEncode = encodeId;
  download.disabled = true;
  exportStatus.classList.remove("error");

  const layers = sceneLayers();
  const bgMode = usingBgImage() ? "image" : backgroundSelect.value;

  if (fmt === "png" || fmt === "jxl") {
    exportStatus.textContent = fmt === "jxl" ? "Encoding JPEG XL…" : "Encoding PNG…";
    try {
      const comp = compositeSceneFrame({
        width: sceneMetrics.width,
        height: sceneMetrics.height,
        originX: sceneMetrics.originX,
        originY: sceneMetrics.originY,
        background: bgMode,
        color: bgColor.value,
        bgImage,
        layers,
        frameIndex,
        shadow: shadowCheck.checked,
        shadowMode: bgMode === "transparent" ? "alpha" : "blend",
        outputScale: sceneMetrics.exportScale,
      });
      const pngBytes = encodePhotoRgbaPng(comp.width, comp.height, comp.rgba, { preserveAlpha: true });
      if (fmt === "png") {
        const filename = `${exportStem()}.png`;
        triggerDownload(new Blob([pngBytes], { type: "image/png" }), filename);
        const sizeText = formatBytes(pngBytes.length);
        exportStatus.textContent = `Saved ${filename} (${sizeText})`;
        result.textContent = sizeText;
      } else {
        const made = await browserPictureKeeper().photo(pngBytes);
        if (currentEncode !== encodeId) return;
        if (!made?.file) {
          throw Error(made?.reason === "dimensions"
            ? "Image exceeds the 1 MP JPEG XL limit. Choose a smaller scale or PNG."
            : "Couldn’t encode JPEG XL. Try again or download PNG.");
        }
        const filename = `${exportStem()}.jxl`;
        triggerDownload(new Blob([made.file], { type: "image/jxl" }), filename);
        const sizeText = formatBytes(made.file.length);
        exportStatus.textContent = `Saved ${filename} (${sizeText})`;
        result.textContent = sizeText;
      }
    } catch (error) {
      exportStatus.textContent = error?.message || "Couldn’t encode this image.";
      exportStatus.classList.add("error");
    } finally {
      if (currentEncode === encodeId) {
        encoding = false;
        updateDimensionsAndScale();
      }
    }
    return;
  }

  const encoderWorker = (activePet()?.worker) ?? loaded[0].worker;
  if (!encoderWorker) {
    encoding = false;
    updateDimensionsAndScale();
    return;
  }
  encodeWorker = encoderWorker;
  exportStatus.textContent = "Encoding GIF…";
  const transparent = bgMode === "transparent" || Boolean(bgMode === "image" && bgImage?.hasAlpha);
  const frames = [];
  for (let i = 0; i < sceneMetrics.frameCount; i++) {
    const comp = compositeSceneFrame({
      width: sceneMetrics.width,
      height: sceneMetrics.height,
      originX: sceneMetrics.originX,
      originY: sceneMetrics.originY,
      background: bgMode,
      color: bgColor.value,
      bgImage,
      layers,
      frameIndex: i,
      shadow: shadowCheck.checked,
      shadowMode: bgMode === "transparent" ? "stipple" : "blend",
      outputScale: 1,
    });
    frames.push(comp.rgba);
  }
  const transfers = frames.map(frame => frame.buffer);
  encoderWorker.postMessage({
    type: "encodeGif",
    id: currentEncode,
    options: {
      width: sceneMetrics.width,
      height: sceneMetrics.height,
      frames,
      delay: delayCs(),
      scale: sceneMetrics.exportScale,
      transparent,
    },
  }, transfers);
};

syncAngleOutputs();
syncBackgroundControls();
syncExpressionControls();
updateDelayLabel();
updateFormatUi();
updateDropText();
