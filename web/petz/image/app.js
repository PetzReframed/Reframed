import { PET_INSPECTION_MAX_BYTES } from "../pet-save.js";
import { encodePhotoRgbaPng } from "../../shared/browser-photo-encoding.js";
import { browserPictureJxlFile } from "../../shared/browser-picture-jxl.js";
import { browserPictureKeeper } from "../../shared/browser-picture-keep.js";
import {
  PROVENANCE_FLAGS,
  PROVENANCE_FORMAT,
  PROVENANCE_TOOL,
  attachJxlProvenance,
  attachPngProvenance,
  embedPixelWatermarkRgba,
} from "../../shared/image-provenance.js";
import { toggleWornGarment } from "./clothes.js";
import {
  IMAGE_LIMITS,
  PETZ4_PLAYSCENES,
  PETZ5_PLAYSCENES,
  VIEW_PRESETS,
  degreesToTurn,
  turnToDegrees,
} from "./presets.js";
import {
  compositeSceneFrame,
  computeAutoSceneBounds,
  computeSceneFrameCount,
  fitBackgroundSize,
  hitTestPet,
  suggestPetScale,
} from "./scene.js";

const byId = id => document.getElementById(id);
const drop = byId("drop");
const petInput = byId("pet");
const filenameLabel = byId("filename");
const dropHint = byId("drop-hint");
const petCountEl = byId("pet-count");
const petBar = byId("pet-bar");
const petList = byId("pet-list");
const petBarMeta = byId("pet-bar-meta");
const activePetLabel = byId("active-pet-label");
const moveBackBtn = byId("move-back");
const moveFrontBtn = byId("move-front");
const clearPetsBtn = byId("clear-pets");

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
const playbackPet = byId("playback-pet");
const togglePlay = byId("toggle-play");
const prevFrame = byId("prev-frame");
const nextFrame = byId("next-frame");
const frameCounter = byId("frame-counter");
const togglePlayAll = byId("toggle-play-all");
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
const wallpaperRow = byId("wallpaper-row");
const wallpaperSelect = byId("wallpaper");
const playsceneRow = byId("playscene-row");
const playsceneSelect = byId("playscene");
const playsceneVariantRow = byId("playscene-variant-row");
const playsceneVariantSelect = byId("playscene-variant");
const playsceneFixtureRow = byId("playscene-fixture-row");
const playsceneFixtureSelect = byId("playscene-fixture");
const bgImageControls = byId("bg-image-controls");
const bgImageInput = byId("bg-image");
const bgImageName = byId("bg-image-name");
const removeBgImage = byId("remove-bg-image");
const bgImageStatus = byId("bg-image-status");
const bgStatus = byId("bg-status");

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

const clothesPanel = byId("clothes");
const clothesScope = byId("clothes-scope");
const wornClothesBar = byId("worn-clothes-bar");
const wornClothesEl = byId("worn-clothes");
const clearClothesBtn = byId("clear-clothes");
const clothUploadInput = byId("cloth-upload");
const clothStatus = byId("cloth-status");
const clothCategorySelect = byId("cloth-category");
const clothSearchInput = byId("cloth-search");
const clothesCatalogStatus = byId("clothes-catalog-status");
const clothListEl = byId("cloth-list");

const VARIANT_LABELS = { day: "Day", night: "Night", rain: "Rain" };

const pets = [];
let worker = null;
let requestSeq = 0;
let nextPetId = 1;
let activePetId = null;
const pendingPortPayloads = new Map();
const pendingClothPayloads = new Map();

let workerRenderBusy = false;
let inFlightRenderId = 0;

let stockClothes = null;
let loadingClothesCatalog = false;
const customClothes = [];
const clothesById = new Map();

let bgImage = null;
let wallpapers = null;
let loadingWallpapers = false;
let activePlayscene = null;
let loadingPlaysceneKey = null;
let playsceneRequestId = 0;
const loadedPlayscenes = new Map();

let encodeId = 0;
let encoding = false;
let sceneMetrics = null;
let lastHitBoxes = [];
let previewBuffer = null;
let previewImageData = null;
let frameIndex = 0;
let rafId = null;
let lastFrameTime = 0;
let dragState = null;

const selectedScale = () => Number(document.querySelector('input[name="scale"]:checked').value);
const selectedFormat = () => document.querySelector('input[name="format"]:checked').value;
const delayCs = () => Math.max(IMAGE_LIMITS.minDelay, Math.min(IMAGE_LIMITS.maxDelay, Number(delayInput.value) || IMAGE_LIMITS.defaultDelay));
const activePet = () => pets.find(entry => entry.id === activePetId) ?? null;
const readyPets = () => pets.filter(entry => entry.render && !entry.error);

function activeWallpaper() {
  if (backgroundSelect.value !== "tile" || !wallpapers?.length) return null;
  return wallpapers.find(item => item.name === wallpaperSelect.value) ?? wallpapers[0];
}

function activeBackdrop() {
  if (backgroundSelect.value === "playscene") return activePlayscene;
  if (backgroundSelect.value === "image") return bgImage;
  return null;
}

function activeForeground() {
  if (backgroundSelect.value !== "playscene" || !activePlayscene?.foregroundRgba) return null;
  return {
    width: activePlayscene.width,
    height: activePlayscene.height,
    rgba: activePlayscene.foregroundRgba,
  };
}

const usingFixedBackdrop = () => activeBackdrop() !== null;
const canMovePets = () => readyPets().length > 0 && (usingFixedBackdrop() || readyPets().length > 1);

function setBgStatus(text, isError = false) {
  bgStatus.textContent = text;
  bgStatus.classList.toggle("error", isError);
}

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

function petCurrentFrame(entry) {
  const count = entry?.render?.shots?.length ?? 0;
  if (!count) return 0;
  const offset = (((Math.trunc(entry.anim.frameOffset) || 0) % count) + count) % count;
  return entry.anim.paused ? offset : (offset + frameIndex) % count;
}

function anyPetPlaying() {
  return readyPets().some(entry => !entry.anim.paused && entry.render.shots.length > 1);
}

function playbackTargetPet() {
  const current = activePet();
  if (current?.render && !current.error) return current;
  return readyPets()[0] ?? null;
}

function sceneLayers() {
  return readyPets().map(entry => ({
    id: entry.id,
    shots: entry.render.shots,
    bounds: entry.render.bounds,
    x: entry.placement.x,
    y: entry.placement.y,
    scale: usingFixedBackdrop() || readyPets().length > 1 ? entry.placement.scale : 1,
    frameOffset: entry.anim.frameOffset,
    paused: entry.anim.paused,
  }));
}

function computeSceneMetrics() {
  const layers = sceneLayers();
  const playingCounts = layers.filter(l => !l.paused).map(l => l.shots.length);
  const frameCount = playingCounts.length ? computeSceneFrameCount(playingCounts) : 1;
  const backdrop = activeBackdrop();
  if (backdrop) {
    return {
      width: backdrop.width,
      height: backdrop.height,
      originX: 0,
      originY: 0,
      frameCount: layers.length ? frameCount : 1,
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
    frameCount,
    outputScale: 1,
    exportScale: scale,
    hasPets: true,
  };
}

function resolvedBackgroundMode() {
  const mode = backgroundSelect.value;
  if (mode === "playscene") return activePlayscene ? "playscene" : "transparent";
  if (mode === "image") return bgImage ? "image" : "transparent";
  if (mode === "tile") return activeWallpaper() ? "tile" : "transparent";
  return mode;
}

function previewShadowMode() {
  if (resolvedBackgroundMode() !== "transparent") return "blend";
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

function syncPlaybackUi() {
  const ready = readyPets();
  const target = playbackTargetPet();
  if (!target) {
    playback.hidden = true;
    return;
  }
  playback.hidden = false;
  const multi = ready.length > 1;
  playbackPet.hidden = !multi;
  if (multi) {
    playbackPet.textContent = `${target.name}:`;
    playbackPet.title = target.name;
  }
  const count = target.render.shots.length;
  const cur = petCurrentFrame(target);
  togglePlay.textContent = target.anim.paused ? "Play" : "Pause";
  frameCounter.textContent = `Frame ${cur + 1} / ${count}`;
  prevFrame.disabled = nextFrame.disabled = togglePlay.disabled = count <= 1;
  togglePlayAll.hidden = !multi;
  if (multi) {
    const anyMultiFrame = ready.some(entry => entry.render.shots.length > 1);
    togglePlayAll.disabled = !anyMultiFrame;
    togglePlayAll.textContent = anyPetPlaying() ? "Pause all" : "Play all";
  }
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
  if (!previewBuffer || previewBuffer.length !== sceneMetrics.width * sceneMetrics.height * 4) {
    previewBuffer = new Uint8ClampedArray(sceneMetrics.width * sceneMetrics.height * 4);
    previewImageData = new ImageData(previewBuffer, sceneMetrics.width, sceneMetrics.height);
  }
  const comp = compositeSceneFrame({
    width: sceneMetrics.width,
    height: sceneMetrics.height,
    originX: sceneMetrics.originX,
    originY: sceneMetrics.originY,
    background: resolvedBackgroundMode(),
    color: bgColor.value,
    wallpaper: activeWallpaper(),
    bgImage: activeBackdrop(),
    bgForeground: activeForeground(),
    layers,
    frameIndex,
    shadow: shadowCheck.checked,
    shadowMode: previewShadowMode(),
    outputScale: 1,
    out: previewBuffer,
  });
  lastHitBoxes = comp.hitBoxes;
  if (canvas.width !== comp.width || canvas.height !== comp.height) {
    canvas.width = comp.width;
    canvas.height = comp.height;
  }
  ctx.putImageData(previewImageData, 0, 0);
  if (canMovePets() && activePetId !== null) {
    const activeBox = comp.hitBoxes.find(item => item.id === activePetId);
    drawSelectionOutline(activeBox);
  }
  canvas.hidden = false;
  canvas.classList.toggle("draggable", canMovePets());
  status.hidden = true;
  syncPlaybackUi();
}

function tick(now) {
  if (!anyPetPlaying() || !sceneMetrics || sceneMetrics.frameCount <= 1) {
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
  syncPlaybackUi();
  if (anyPetPlaying() && sceneMetrics && sceneMetrics.frameCount > 1) rafId = requestAnimationFrame(tick);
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
    exportHint.textContent = "Use Pause or ◀ ▶ to pick a frame.";
    exportHint.hidden = false;
  } else if (fmt === "jxl") {
    download.textContent = "Download JPEG XL";
    exportHint.textContent = "Use Pause or ◀ ▶ to pick a frame.";
    exportHint.hidden = false;
  } else {
    download.textContent = "Download GIF";
    exportHint.textContent = "";
    exportHint.hidden = true;
  }
}

function updateDimensionsAndScale() {
  updateFormatUi();
  const backdrop = activeBackdrop();
  scaleRow.hidden = Boolean(backdrop);
  sceneMetrics = computeSceneMetrics();
  const anyUpdating = pets.some(entry => entry.loading || entry.renderPending || entry.renderDirty);
  if (!sceneMetrics || !sceneMetrics.hasPets) {
    dimensions.textContent = backdrop ? `${backdrop.width} × ${backdrop.height} px` : "";
    download.disabled = true;
    if (!backdrop) {
      canvas.style.removeProperty("width");
      canvas.style.removeProperty("height");
    } else {
      canvas.style.width = backdrop.width + "px";
      canvas.style.removeProperty("height");
    }
    return;
  }
  const scale = sceneMetrics.exportScale;
  const outW = sceneMetrics.width * scale;
  const outH = sceneMetrics.height * scale;
  const fmt = selectedFormat();
  const updatingSuffix = anyUpdating ? " · Updating…" : "";
  if (fmt === "gif") {
    const duration = ((sceneMetrics.frameCount * delayCs()) / 100).toFixed(2);
    dimensions.textContent = `${outW} × ${outH} px · ${sceneMetrics.frameCount} frames · ${duration}s${updatingSuffix}`;
  } else {
    const target = playbackTargetPet();
    const framePart = readyPets().length === 1 && target
      ? ` · Frame ${petCurrentFrame(target) + 1} / ${target.render.shots.length}`
      : "";
    dimensions.textContent = `${outW} × ${outH} px${framePart}${updatingSuffix}`;
  }
  canvas.style.width = outW + "px";
  canvas.style.removeProperty("height");

  const tooLargeSide = outW > IMAGE_LIMITS.maxScaledSide || outH > IMAGE_LIMITS.maxScaledSide;
  const tooLargeJxl = fmt === "jxl" && outW * outH > IMAGE_LIMITS.maxJxlPixels;
  const mode = backgroundSelect.value;
  const bgMissing = (mode === "image" && !bgImage) ||
    (mode === "tile" && !activeWallpaper()) ||
    (mode === "playscene" && !activePlayscene);
  download.disabled = encoding || anyUpdating || tooLargeSide || tooLargeJxl || bgMissing;
  if (tooLargeJxl) {
    exportStatus.textContent = `At ${scale}×, JPEG XL is limited to 1 MP (1024 × 1024). Choose a smaller scale or PNG.`;
    exportStatus.classList.add("error");
  } else if (tooLargeSide) {
    exportStatus.textContent = `At ${scale}×, this image exceeds ${IMAGE_LIMITS.maxScaledSide} px. Choose a smaller scale.`;
    exportStatus.classList.add("error");
  } else if (mode === "image" && !bgImage) {
    exportStatus.textContent = "Choose a picture or switch Background to another option.";
    exportStatus.classList.remove("error");
  } else if (!encoding) {
    exportStatus.classList.remove("error");
    if (exportStatus.textContent.startsWith("At ") || exportStatus.textContent.startsWith("Choose a picture")) {
      exportStatus.textContent = "";
    }
  }
}

function collectNotices() {
  const notices = [];
  for (const entry of pets) {
    for (const item of entry.render?.notices ?? entry.sessionInfo?.notices ?? []) {
      notices.push(pets.length > 1 ? `${entry.name}: ${item}` : item);
    }
    if (entry.render?.truncated) notices.push(`${entry.name}: clipped to ${IMAGE_LIMITS.maxFrames} frames.`);
  }
  if (backgroundSelect.value === "image" && bgImage?.scaled) {
    notices.push(`Background picture was scaled to ${bgImage.width} × ${bgImage.height} px.`);
  }
  showNotices(notices);
}

function refreshScene() {
  syncPlacementControls();
  collectNotices();
  if (!readyPets().length && !usingFixedBackdrop()) {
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
  const count = pets.length;
  petCountEl.textContent = count ? `${count} / ${IMAGE_LIMITS.maxPets}` : "Petz 4, Petz 5 or Reframed";
  drop.classList.toggle("compact", count > 0);
  const full = count >= IMAGE_LIMITS.maxPets;
  drop.classList.toggle("full", full);
  petInput.disabled = full;
  if (!count) {
    filenameLabel.textContent = "Choose .pet file(s)…";
    dropHint.textContent = `or drag up to ${IMAGE_LIMITS.maxPets} files here`;
  } else if (full) {
    filenameLabel.textContent = `Maximum ${IMAGE_LIMITS.maxPets} pets reached`;
    dropHint.textContent = "Remove a tab to add another pet.";
  } else {
    filenameLabel.textContent = "+ Add pet(s)…";
    dropHint.textContent = `Drop .pet files (${IMAGE_LIMITS.maxPets - count} left)`;
  }
}

function renderPetList() {
  updateDropText();
  petBar.hidden = pets.length === 0;
  petBarMeta.hidden = pets.length < 2;
  petList.replaceChildren(...pets.map((entry, index) => {
    const isSelected = entry.id === activePetId;
    const li = document.createElement("li");
    li.dataset.petId = String(entry.id);
    if (isSelected) li.classList.add("selected");

    const selectBtn = document.createElement("button");
    selectBtn.type = "button";
    selectBtn.className = "pet-select";
    selectBtn.setAttribute("role", "tab");
    selectBtn.setAttribute("aria-selected", String(isSelected));
    const badge = entry.error ? " (!)" : (entry.loading || entry.renderDirty) ? "…" : "";
    selectBtn.title = entry.sessionInfo
      ? `${entry.file.name} (${entry.sessionInfo.species})`
      : entry.file.name;
    const num = document.createElement("span");
    num.className = "pet-tab-num";
    num.textContent = String(index + 1);
    const label = document.createElement("span");
    label.className = "pet-tab-name";
    label.textContent = entry.name + badge;
    selectBtn.append(num, label);
    selectBtn.onclick = () => selectActivePet(entry.id);

    const removeBtn = document.createElement("button");
    removeBtn.type = "button";
    removeBtn.className = "pet-remove";
    removeBtn.textContent = "×";
    removeBtn.title = `Remove ${entry.name}`;
    removeBtn.setAttribute("aria-label", `Remove ${entry.name}`);
    removeBtn.onclick = () => removePet(entry.id);

    li.append(selectBtn, removeBtn);
    return li;
  }));

  const currentIndex = pets.findIndex(entry => entry.id === activePetId);
  const current = currentIndex >= 0 ? pets[currentIndex] : null;
  if (current) {
    activePetLabel.textContent = `Editing: ${current.name}`;
    moveBackBtn.disabled = currentIndex <= 0;
    moveFrontBtn.disabled = currentIndex < 0 || currentIndex >= pets.length - 1;
  }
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
  removed.renderDirty = false;
  removed.renderPending = false;
  worker?.postMessage({ type: "removePet", petId: removed.id });
  if (activePetId === id) {
    activePetId = pets[Math.min(index, pets.length - 1)]?.id ?? null;
  }
  renderPetList();
  syncControlsFromActivePet();
  refreshScene();
}

function clearAllPets() {
  for (const entry of pets) {
    clearTimeout(entry.loadTimer);
    clearTimeout(entry.renderTimer);
    entry.renderDirty = false;
    entry.renderPending = false;
    worker?.postMessage({ type: "removePet", petId: entry.id });
  }
  pets.length = 0;
  activePetId = null;
  renderPetList();
  syncControlsFromActivePet();
  refreshScene();
}

function allClothesItems() {
  return [...customClothes, ...(stockClothes ?? [])];
}

function ensureClothesCatalog() {
  if (stockClothes || loadingClothesCatalog) return;
  loadingClothesCatalog = true;
  clothesCatalogStatus.textContent = "Loading clothes…";
  clothesCatalogStatus.classList.remove("error");
  clothesCatalogStatus.hidden = false;
  ensureWorker().postMessage({ type: "loadClothesCatalog", id: ++requestSeq });
}

function togglePetCloth(entry, itemId) {
  if (!entry?.sessionInfo) return;
  entry.clothes = toggleWornGarment(entry.clothes, itemId, id => clothesById.get(id)?.slots ?? []);
  syncClothesUi();
  requestPetRender(entry, 0);
}

function syncClothesUi() {
  const entry = activePet();
  const worn = entry?.clothes ?? [];
  if (!entry) {
    clothesScope.textContent = "None worn";
  } else if (!worn.length) {
    clothesScope.textContent = pets.length > 1 ? `For ${entry.name}` : "None worn";
  } else {
    clothesScope.textContent = `${worn.length} worn`;
  }

  wornClothesBar.hidden = !entry || !worn.length;
  if (entry && worn.length) {
    wornClothesEl.replaceChildren(...worn.map(id => {
      const item = clothesById.get(id);
      const chip = document.createElement("span");
      chip.className = "worn-chip";
      const label = document.createElement("span");
      label.textContent = item?.name ?? id;
      const remove = document.createElement("button");
      remove.type = "button";
      remove.textContent = "×";
      remove.setAttribute("aria-label", `Take off ${label.textContent}`);
      remove.onclick = () => togglePetCloth(entry, id);
      chip.append(label, remove);
      return chip;
    }));
  }

  const category = clothCategorySelect.value;
  const query = clothSearchInput.value.trim().toLowerCase();
  const items = allClothesItems().filter(item => {
    if (category === "uploaded") {
      if (!item.custom) return false;
    } else if (category !== "all" && item.category !== category) {
      return false;
    }
    if (query && !item.name.toLowerCase().includes(query)) return false;
    return true;
  });

  if (!stockClothes && loadingClothesCatalog && !customClothes.length) {
    clothListEl.replaceChildren();
    return;
  }
  if (!items.length) {
    const empty = document.createElement("div");
    empty.className = "cloth-empty";
    empty.textContent = category === "uploaded"
      ? "No uploaded .clo files yet."
      : stockClothes ? "No matching clothes." : "Open to load game clothes.";
    clothListEl.replaceChildren(empty);
    return;
  }
  const canWear = Boolean(entry?.sessionInfo);
  const wornSet = new Set(worn);
  clothListEl.replaceChildren(...items.map(item => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "cloth-item" + (wornSet.has(item.id) ? " worn" : "");
    btn.setAttribute("role", "option");
    btn.setAttribute("aria-selected", String(wornSet.has(item.id)));
    btn.dataset.clothId = item.id;
    btn.disabled = !canWear;
    const nameSpan = document.createElement("span");
    nameSpan.className = "cloth-item-name";
    nameSpan.textContent = (wornSet.has(item.id) ? "✓ " : "") + item.name;
    btn.append(nameSpan);
    if (item.custom) {
      const tag = document.createElement("span");
      tag.className = "cloth-item-tag";
      tag.textContent = "Uploaded";
      btn.append(tag);
    }
    btn.onclick = () => togglePetCloth(activePet(), item.id);
    return btn;
  }));
}

function uploadClothFiles(fileList) {
  const files = [...(fileList ?? [])].filter(Boolean);
  if (!files.length) return;
  for (const file of files) {
    if (!/\.clo$/i.test(file.name)) {
      clothStatus.textContent = "Choose a file ending in .clo.";
      clothStatus.classList.add("error");
      continue;
    }
    clothStatus.textContent = `Loading ${file.name}…`;
    clothStatus.classList.remove("error");
    const id = ++requestSeq;
    pendingClothPayloads.set(id, { file });
    ensureWorker().postMessage({ type: "addCustomCloth", id });
  }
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

function populatePlayscenes() {
  const p5Group = document.createElement("optgroup");
  p5Group.label = "Petz 5";
  for (const room of PETZ5_PLAYSCENES) {
    p5Group.append(new Option(room.label, `petz5:${room.id}`));
  }
  const p4Group = document.createElement("optgroup");
  p4Group.label = "Petz 4";
  for (const room of PETZ4_PLAYSCENES) {
    p4Group.append(new Option(room.label, `petz4:${room.id}`));
  }
  playsceneSelect.replaceChildren(p5Group, p4Group);
  playsceneSelect.value = "petz5:family";
}

function selectedPlaysceneSpec() {
  const raw = playsceneSelect.value || "petz5:family";
  const sep = raw.indexOf(":");
  const set = raw.slice(0, sep);
  const id = raw.slice(sep + 1);
  if (set === "petz5") {
    const entry = PETZ5_PLAYSCENES.find(item => item.id === id) ?? PETZ5_PLAYSCENES[0];
    const variants = Object.keys(entry.variants);
    const variant = variants.includes(playsceneVariantSelect.value) ? playsceneVariantSelect.value : "day";
    const hasFixtures = Boolean(entry.fixtures);
    const fixture = hasFixtures ? (playsceneFixtureSelect.value || "band") : "";
    return { set: "petz5", id: entry.id, variant, variants, hasFixtures, fixture };
  }
  const entry = PETZ4_PLAYSCENES.find(item => item.id === id) ?? PETZ4_PLAYSCENES[0];
  const hasFixtures = Boolean(entry.fixtures);
  const fixture = hasFixtures ? (playsceneFixtureSelect.value || "band") : "";
  return { set: "petz4", id: entry.id, variant: "day", variants: ["day"], hasFixtures, fixture };
}

function syncPlaysceneVariants() {
  const { variants, variant, hasFixtures } = selectedPlaysceneSpec();
  playsceneVariantRow.hidden = variants.length <= 1;
  playsceneVariantSelect.replaceChildren(...variants.map(key => new Option(VARIANT_LABELS[key] ?? key, key)));
  playsceneVariantSelect.value = variant;
  playsceneFixtureRow.hidden = !hasFixtures;
}

function ensureSelectedPlayscene() {
  const { set, id, variant, fixture } = selectedPlaysceneSpec();
  const key = `${set}:${id}:${variant}:${fixture}`;
  if (loadedPlayscenes.has(key)) {
    const previous = activePlayscene;
    activePlayscene = loadedPlayscenes.get(key);
    setBgStatus("");
    if (!previous || previous.width !== activePlayscene.width || previous.height !== activePlayscene.height) {
      arrangePetsForBackground("playscene");
    }
    refreshScene();
    return;
  }
  if (loadingPlaysceneKey === key) return;
  loadingPlaysceneKey = key;
  setBgStatus("Loading playscene…");
  playsceneRequestId = ++requestSeq;
  ensureWorker().postMessage({
    type: "loadPlayscene",
    id: playsceneRequestId,
    set,
    sceneId: id,
    variant,
    fixture: fixture || "band",
  });
  updateDimensionsAndScale();
}

function syncBackgroundControls() {
  const mode = backgroundSelect.value;
  bgColor.hidden = mode !== "solid";
  wallpaperRow.hidden = mode !== "tile" || !wallpapers?.length;
  playsceneRow.hidden = mode !== "playscene";
  bgImageControls.hidden = mode !== "image";
  stage.classList.toggle("transparent", mode === "transparent" || (mode === "image" && (!bgImage || bgImage.hasAlpha)));
  if (mode === "tile" && !wallpapers) {
    setBgStatus("Loading wallpapers…");
    if (!loadingWallpapers) {
      loadingWallpapers = true;
      ensureWorker().postMessage({ type: "loadWallpapers", id: ++requestSeq });
    }
  } else if (mode === "playscene") {
    syncPlaysceneVariants();
    ensureSelectedPlayscene();
  } else {
    setBgStatus("");
  }
}

function syncPlacementControls() {
  const entry = activePet();
  const visible = canMovePets() && Boolean(entry?.render);
  placementBox.hidden = !visible;
  if (!visible) return;
  const backdrop = activeBackdrop();
  if (backdrop) {
    petXInput.min = "0";
    petXInput.max = String(backdrop.width);
    petYInput.min = "0";
    petYInput.max = String(backdrop.height + Math.round((entry.render.height * entry.placement.scale) / 2));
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
  syncClothesUi();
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
  syncPlaybackUi();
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
    clothes: [...entry.clothes],
  };
}

// Coalesce render requests so the single worker never builds a backlog of stale poses.
function pumpRenderQueue() {
  if (workerRenderBusy) return;
  const current = activePet();
  const next = (current?.renderDirty && current.sessionInfo ? current : null) ??
    pets.find(entry => entry.renderDirty && entry.sessionInfo);
  if (!next) return;
  next.renderDirty = false;
  const options = renderOptionsFor(next);
  if (!options) {
    next.renderPending = false;
    pumpRenderQueue();
    return;
  }
  const id = ++requestSeq;
  workerRenderBusy = true;
  inFlightRenderId = id;
  next.renderId = id;
  next.loading = true;
  next.statusText = `Rendering ${next.name}…`;
  exportStatus.textContent = "";
  exportStatus.classList.remove("error");
  renderPetList();
  updateDimensionsAndScale();
  if (!readyPets().length && !usingFixedBackdrop()) showMessage("Rendering frames…");
  ensureWorker().postMessage({ type: "renderPet", id, petId: next.id, options });
}

function requestPetRender(entry, debounceMs = 0) {
  if (!entry?.sessionInfo) return;
  clearTimeout(entry.renderTimer);
  entry.renderPending = true;
  updateDimensionsAndScale();
  const enqueue = () => {
    entry.renderDirty = true;
    renderPetList();
    pumpRenderQueue();
  };
  if (debounceMs > 0) entry.renderTimer = setTimeout(enqueue, debounceMs);
  else enqueue();
}

function placePetInitially(entry) {
  if (!entry.render) return;
  const backdrop = activeBackdrop();
  if (backdrop) {
    const count = Math.max(1, pets.length);
    const index = Math.max(0, pets.findIndex(item => item.id === entry.id));
    entry.placement.scale = backgroundSelect.value === "playscene"
      ? 1
      : suggestPetScale(entry.render.height, backdrop.width, backdrop.height);
    entry.placement.x = Math.round(((index + 1) / (count + 1)) * backdrop.width);
    entry.placement.y = Math.round(backdrop.height * 0.82);
    entry.placement.mode = backgroundSelect.value;
    entry.placement.placed = true;
    return;
  }
  const others = readyPets().filter(item => item.id !== entry.id);
  if (!others.length) {
    entry.placement.x = 0;
    entry.placement.y = 0;
    entry.placement.scale = 1;
    entry.placement.mode = "auto";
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
  entry.placement.mode = "auto";
  entry.placement.placed = true;
}

function arrangePetsForBackground(targetMode = backgroundSelect.value) {
  const ready = readyPets();
  if (!ready.length) return;
  const backdrop = activeBackdrop();
  if (backdrop) {
    ready.forEach((entry, index) => {
      entry.placement.scale = targetMode === "playscene"
        ? 1
        : suggestPetScale(entry.render.height, backdrop.width, backdrop.height);
      entry.placement.x = Math.round(((index + 1) / (ready.length + 1)) * backdrop.width);
      entry.placement.y = Math.round(backdrop.height * 0.82);
      entry.placement.mode = targetMode;
      entry.placement.placed = true;
    });
  } else {
    let cursor = 0;
    ready.forEach((entry, index) => {
      entry.placement.scale = 1;
      entry.placement.x = index === 0 ? 0 : Math.round(cursor + entry.render.width / 2 + 12);
      entry.placement.y = 0;
      entry.placement.mode = "auto";
      cursor = entry.placement.x + entry.render.width / 2;
      entry.placement.placed = true;
    });
  }
}

function ensureWorker() {
  if (worker) return worker;
  const instance = new Worker(new URL("./worker.js", import.meta.url), { type: "module" });
  worker = instance;
  instance.onerror = () => {
    if (worker !== instance) return;
    instance.terminate();
    worker = null;
    pendingPortPayloads.clear();
    pendingClothPayloads.clear();
    workerRenderBusy = false;
    inFlightRenderId = 0;
    loadingWallpapers = false;
    loadingPlaysceneKey = null;
    loadingClothesCatalog = false;
    encoding = false;
    for (const entry of pets) {
      entry.loading = false;
      entry.renderDirty = false;
      entry.renderPending = false;
      entry.sessionInfo = null;
      entry.error = "Petz Image Maker didn’t start. Try reloading the page.";
    }
    renderPetList();
    syncControlsFromActivePet();
    refreshScene();
  };
  instance.onmessage = ({ data }) => {
    if (worker !== instance) {
      data?.port?.close?.();
      return;
    }
    if (data.type === "petRequest") {
      const payload = pendingPortPayloads.get(data.id);
      pendingPortPayloads.delete(data.id);
      if (payload) data.port.postMessage(payload);
      data.port.close();
      return;
    }
    if (data.type === "clothRequest") {
      const payload = pendingClothPayloads.get(data.id);
      pendingClothPayloads.delete(data.id);
      if (payload) data.port.postMessage(payload);
      data.port.close();
      return;
    }
    if (data.type === "petStatus") {
      const entry = pets.find(item => item.id === data.petId);
      if (entry) entry.statusText = data.message;
      if (!readyPets().length && !usingFixedBackdrop()) showMessage(data.message);
      return;
    }
    if (data.type === "petError") {
      const entry = pets.find(item => item.id === data.petId);
      if (!entry || entry.loadId !== data.id) return;
      entry.sessionInfo = null;
      entry.render = null;
      entry.loading = false;
      entry.renderDirty = false;
      entry.renderPending = false;
      entry.error = data.message;
      renderPetList();
      if (entry.id === activePetId) syncControlsFromActivePet();
      refreshScene();
      return;
    }
    if (data.type === "petReady") {
      const entry = pets.find(item => item.id === data.petId);
      if (!entry || entry.loadId !== data.id) return;
      entry.sessionInfo = data;
      entry.standingSet = null;
      entry.error = null;
      if (data.name?.trim()) entry.name = data.name.trim();
      if (!entry.anim.presetId) {
        const first = data.presets[0];
        entry.anim.presetId = first.id;
        entry.anim.clip = first.clip;
        entry.anim.inPlace = Boolean(first?.inPlace);
        applyViewPresetAngles(entry);
      }
      renderPetList();
      if (entry.id === activePetId) syncControlsFromActivePet();
      requestPetRender(entry, 0);
      return;
    }
    if (data.type === "standingLoops") {
      const entry = pets.find(item => item.id === data.petId);
      if (!entry) return;
      entry.standingSet = new Set(data.clips);
      if (entry.id === activePetId) {
        populateClipList(entry, entry.anim.clip);
        if (entry.anim.clipMode === "all") requestPetRender(entry, 0);
      }
      return;
    }
    if (data.type === "petRenderSkipped") {
      if (data.id === inFlightRenderId) {
        workerRenderBusy = false;
        inFlightRenderId = 0;
        pumpRenderQueue();
      }
      return;
    }
    if (data.type === "petRendered") {
      if (data.id === inFlightRenderId) {
        workerRenderBusy = false;
        inFlightRenderId = 0;
      }
      const entry = pets.find(item => item.id === data.petId);
      if (entry && entry.renderId === data.id) {
        entry.loading = entry.renderDirty;
        entry.renderPending = entry.renderDirty;
        entry.error = null;
        entry.render = data;
        if (data.shots.length > 0) {
          entry.anim.frameOffset = ((entry.anim.frameOffset % data.shots.length) + data.shots.length) % data.shots.length;
        } else {
          entry.anim.frameOffset = 0;
        }
        if (!entry.placement.placed) placePetInitially(entry);
        renderPetList();
        if (entry.id === activePetId) syncPlacementControls();
        if (readyPets().length === 1 && !entry.anim.paused) frameIndex = 0;
        refreshScene();
      }
      pumpRenderQueue();
      return;
    }
    if (data.type === "clothesCatalog") {
      loadingClothesCatalog = false;
      stockClothes = data.items;
      for (const item of data.items) clothesById.set(item.id, item);
      clothesCatalogStatus.hidden = true;
      syncClothesUi();
      return;
    }
    if (data.type === "clothesCatalogError") {
      loadingClothesCatalog = false;
      clothesCatalogStatus.textContent = data.message;
      clothesCatalogStatus.classList.add("error");
      clothesCatalogStatus.hidden = false;
      return;
    }
    if (data.type === "customClothAdded") {
      const item = data.item;
      customClothes.unshift(item);
      clothesById.set(item.id, item);
      clothStatus.textContent = `Added ${item.name}`;
      clothStatus.classList.remove("error");
      const entry = activePet();
      if (entry?.sessionInfo) {
        togglePetCloth(entry, item.id);
      } else {
        syncClothesUi();
      }
      return;
    }
    if (data.type === "customClothError") {
      clothStatus.textContent = data.message;
      clothStatus.classList.add("error");
      return;
    }
    if (data.type === "wallpapers") {
      loadingWallpapers = false;
      wallpapers = data.wallpapers;
      wallpaperSelect.replaceChildren(...wallpapers.map(row => new Option(row.name, row.name)));
      wallpaperSelect.value = "Paw Print";
      if (wallpaperSelect.selectedIndex < 0 && wallpapers.length) wallpaperSelect.selectedIndex = 0;
      if (backgroundSelect.value === "tile") {
        setBgStatus("");
        wallpaperRow.hidden = false;
        refreshScene();
      }
      return;
    }
    if (data.type === "wallpapersError") {
      loadingWallpapers = false;
      if (backgroundSelect.value === "tile") {
        setBgStatus(data.message, true);
        backgroundSelect.value = "transparent";
        syncBackgroundControls();
        refreshScene();
      }
      return;
    }
    if (data.type === "playscene") {
      const decoded = {
        key: data.key,
        width: data.width,
        height: data.height,
        rgba: data.rgba,
        foregroundRgba: data.foregroundRgba ?? null,
      };
      loadedPlayscenes.set(data.key, decoded);
      while (loadedPlayscenes.size > 4) {
        loadedPlayscenes.delete(loadedPlayscenes.keys().next().value);
      }
      if (data.id !== playsceneRequestId) return;
      const previous = activePlayscene;
      loadingPlaysceneKey = null;
      activePlayscene = decoded;
      if (backgroundSelect.value === "playscene") {
        setBgStatus("");
        const needArrange = !previous ||
          previous.width !== decoded.width ||
          previous.height !== decoded.height ||
          readyPets().some(p => p.placement.mode !== "playscene");
        if (needArrange) arrangePetsForBackground("playscene");
        refreshScene();
      }
      return;
    }
    if (data.type === "playsceneError") {
      if (data.id !== playsceneRequestId) return;
      loadingPlaysceneKey = null;
      if (backgroundSelect.value === "playscene") {
        setBgStatus(data.message, true);
        updateDimensionsAndScale();
      }
      return;
    }
    if (data.type === "encoded") {
      if (data.id !== encodeId) return;
      encoding = false;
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
      if (data.id === inFlightRenderId) {
        workerRenderBusy = false;
        inFlightRenderId = 0;
      }
      if (data.id === encodeId && encoding) {
        encoding = false;
        updateDimensionsAndScale();
        exportStatus.textContent = data.message;
        exportStatus.classList.add("error");
        return;
      }
      const entry = pets.find(item => item.id === data.petId);
      if (entry && entry.renderId === data.id) {
        entry.loading = false;
        entry.renderPending = entry.renderDirty;
        entry.render = null;
        entry.error = data.message;
        renderPetList();
        refreshScene();
      }
      pumpRenderQueue();
    }
  };
  return instance;
}

function sendPetToWorker(entry) {
  const id = ++requestSeq;
  entry.loadId = id;
  pendingPortPayloads.set(id, {
    file: entry.file,
    options: {
      breed: entry.hex.breed ?? undefined,
      palette: entry.hex.palette ?? undefined,
      textures: [...entry.hex.textures],
      texturedIrises: entry.hex.texturedIrises,
      enableTransparency: entry.hex.enableTransparency,
    },
  });
  ensureWorker().postMessage({ type: "addPet", id, petId: entry.id });
}

function rebuildPet(entry) {
  if (!entry) return;
  clearTimeout(entry.loadTimer);
  clearTimeout(entry.renderTimer);
  entry.sessionInfo = null;
  entry.render = null;
  entry.error = null;
  entry.loading = true;
  entry.renderDirty = false;
  entry.renderPending = false;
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
    entry.loadTimer = setTimeout(() => sendPetToWorker(entry), 60);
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
      loadTimer: null,
      renderTimer: null,
      loadId: 0,
      renderId: 0,
      renderDirty: false,
      renderPending: false,
      sessionInfo: null,
      standingSet: null,
      loading: true,
      statusText: "Loading your pet…",
      error: null,
      render: null,
      clothes: [],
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
        paused: false,
        frameOffset: 0,
      },
      placement: { x: 0, y: 0, scale: 1, mode: "auto", placed: false },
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
  bgImageStatus.textContent = "Loading background picture…";
  bgImageStatus.classList.remove("error");
  bgImageStatus.hidden = false;
  try {
    bgImage = await decodeUploadedImage(file);
    bgImageName.textContent = `${bgImage.name} (${bgImage.width} × ${bgImage.height})`;
    removeBgImage.hidden = false;
    bgImageStatus.hidden = true;
    backgroundSelect.value = "image";
    syncBackgroundControls();
    arrangePetsForBackground("image");
    refreshScene();
  } catch (error) {
    bgImageStatus.textContent = error?.message || "Couldn’t open that picture. Try a PNG, JPEG, WebP, BMP or JPEG XL file.";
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
  const backdrop = activeBackdrop();
  if (backdrop) {
    nx = Math.max(0, Math.min(backdrop.width, nx));
    ny = Math.max(0, Math.min(backdrop.height + Math.round((entry.render.height * entry.placement.scale) / 2), ny));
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
drop.ondragover = event => {
  if (pets.length >= IMAGE_LIMITS.maxPets) return;
  event.preventDefault();
  drop.classList.add("over");
};
drop.ondragleave = () => drop.classList.remove("over");
drop.ondrop = event => {
  event.preventDefault();
  drop.classList.remove("over");
  addPets(event.dataTransfer.files);
};

moveBackBtn.onclick = () => { if (activePetId !== null) movePetLayer(activePetId, -1); };
moveFrontBtn.onclick = () => { if (activePetId !== null) movePetLayer(activePetId, 1); };
clearPetsBtn.onclick = clearAllPets;

clothesPanel.addEventListener("toggle", () => {
  if (clothesPanel.open) ensureClothesCatalog();
});
clearClothesBtn.onclick = () => {
  const entry = activePet();
  if (!entry || !entry.clothes.length) return;
  entry.clothes = [];
  syncClothesUi();
  requestPetRender(entry, 0);
};
clothUploadInput.onchange = event => {
  uploadClothFiles(event.target.files);
  event.target.value = "";
};
clothCategorySelect.onchange = () => syncClothesUi();
clothSearchInput.oninput = () => syncClothesUi();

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
  if (entry.anim.standingOnly && !entry.standingSet && entry.sessionInfo) {
    ensureWorker().postMessage({ type: "standingLoops", id: ++requestSeq, petId: entry.id });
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
    requestPetRender(entry, 150);
  };
  slider.onchange = () => {
    const entry = activePet();
    if (!entry) return;
    entry.anim.customAngles = true;
    entry.anim[key] = Number(slider.value);
    syncAngleOutputs();
    requestPetRender(entry, 0);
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
  const mode = backgroundSelect.value;
  syncBackgroundControls();
  if (mode === "playscene" && activePlayscene) {
    arrangePetsForBackground("playscene");
  } else if (mode === "image" && bgImage) {
    arrangePetsForBackground("image");
  } else if (mode !== "playscene" && mode !== "image") {
    if (readyPets().some(p => p.placement.mode !== "auto")) arrangePetsForBackground("auto");
  }
  refreshScene();
};
bgColor.oninput = () => {
  if (sceneMetrics) drawSceneFrame(frameIndex);
};
wallpaperSelect.onchange = () => {
  if (sceneMetrics) drawSceneFrame(frameIndex);
};
playsceneSelect.onchange = () => {
  syncPlaysceneVariants();
  ensureSelectedPlayscene();
};
playsceneVariantSelect.onchange = () => ensureSelectedPlayscene();
playsceneFixtureSelect.onchange = () => ensureSelectedPlayscene();

bgImageInput.onchange = event => {
  void selectBackgroundImage(event.target.files[0]);
  event.target.value = "";
};
removeBgImage.onclick = () => {
  bgImage = null;
  bgImageName.textContent = "PNG, JPEG, WebP, BMP or JPEG XL";
  removeBgImage.hidden = true;
  bgImageStatus.hidden = true;
  if (backgroundSelect.value === "image") backgroundSelect.value = "transparent";
  syncBackgroundControls();
  arrangePetsForBackground("auto");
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
  const backdrop = activeBackdrop();
  if (backdrop) {
    entry.placement.x = Math.round(backdrop.width / 2);
    entry.placement.y = Math.round(backdrop.height * 0.82);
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

function stepActivePetFrame(delta) {
  const target = playbackTargetPet();
  if (!target) return;
  const count = target.render.shots.length;
  if (count <= 1) return;
  const current = petCurrentFrame(target);
  target.anim.frameOffset = (((current + delta) % count) + count) % count;
  target.anim.paused = true;
  drawSceneFrame(frameIndex);
  startPlayback();
  updateDimensionsAndScale();
}

togglePlay.onclick = () => {
  const target = playbackTargetPet();
  if (!target) return;
  const count = target.render.shots.length;
  if (count <= 1) return;
  if (target.anim.paused) {
    target.anim.frameOffset = (((target.anim.frameOffset - frameIndex) % count) + count) % count;
    target.anim.paused = false;
  } else {
    target.anim.frameOffset = petCurrentFrame(target);
    target.anim.paused = true;
  }
  drawSceneFrame(frameIndex);
  startPlayback();
  updateDimensionsAndScale();
};
prevFrame.onclick = () => stepActivePetFrame(-1);
nextFrame.onclick = () => stepActivePetFrame(1);
togglePlayAll.onclick = () => {
  const ready = readyPets();
  if (!ready.length) return;
  const pauseAll = anyPetPlaying();
  for (const entry of ready) {
    const count = entry.render.shots.length;
    if (count <= 1) continue;
    if (pauseAll) {
      entry.anim.frameOffset = petCurrentFrame(entry);
      entry.anim.paused = true;
    } else if (entry.anim.paused) {
      entry.anim.frameOffset = (((entry.anim.frameOffset - frameIndex) % count) + count) % count;
      entry.anim.paused = false;
    }
  }
  drawSceneFrame(frameIndex);
  startPlayback();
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
  const bgMode = resolvedBackgroundMode();
  const backdrop = activeBackdrop();
  const bgForeground = activeForeground();
  const wallpaper = activeWallpaper();
  const transparent = bgMode === "transparent" || Boolean(bgMode === "image" && bgImage?.hasAlpha);
  const provenanceFlags =
    (transparent ? PROVENANCE_FLAGS.transparent : 0) |
    (bgMode === "playscene" ? PROVENANCE_FLAGS.playscene : 0) |
    (bgMode === "tile" ? PROVENANCE_FLAGS.wallpaper : 0) |
    (bgMode === "image" ? PROVENANCE_FLAGS.customImage : 0) |
    (shadowCheck.checked ? PROVENANCE_FLAGS.shadow : 0) |
    (loaded.some(entry => entry.clothes?.length > 0) ? PROVENANCE_FLAGS.clothes : 0);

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
        wallpaper,
        bgImage: backdrop,
        bgForeground,
        layers,
        frameIndex,
        shadow: shadowCheck.checked,
        shadowMode: bgMode === "transparent" ? "alpha" : "blend",
        outputScale: sceneMetrics.exportScale,
      });
      embedPixelWatermarkRgba(comp.rgba, comp.width, comp.height);
      const rawPng = encodePhotoRgbaPng(comp.width, comp.height, comp.rgba, { preserveAlpha: true });
      const meta = {
        width: comp.width,
        height: comp.height,
        frameCount: 1,
        scale: sceneMetrics.exportScale,
        layerCount: loaded.length,
        flags: provenanceFlags | PROVENANCE_FLAGS.watermarked,
        toolId: PROVENANCE_TOOL.petzImage,
      };
      if (fmt === "png") {
        const pngBytes = attachPngProvenance(rawPng, { ...meta, format: PROVENANCE_FORMAT.png });
        const filename = `${exportStem()}.png`;
        triggerDownload(new Blob([pngBytes], { type: "image/png" }), filename);
        const sizeText = formatBytes(pngBytes.length);
        exportStatus.textContent = `Saved ${filename} (${sizeText})`;
        result.textContent = sizeText;
      } else {
        const made = await browserPictureKeeper().photo(rawPng);
        if (currentEncode !== encodeId) return;
        if (!made?.file) {
          throw Error(made?.reason === "dimensions"
            ? "Image exceeds the 1 MP JPEG XL limit. Choose a smaller scale or PNG."
            : "Couldn’t encode JPEG XL. Try again or download PNG.");
        }
        const jxlBytes = attachJxlProvenance(made.file, { ...meta, format: PROVENANCE_FORMAT.jxl });
        const filename = `${exportStem()}.jxl`;
        triggerDownload(new Blob([jxlBytes], { type: "image/jxl" }), filename);
        const sizeText = formatBytes(jxlBytes.length);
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

  exportStatus.textContent = "Encoding GIF…";
  const playSpec = bgMode === "playscene" ? selectedPlaysceneSpec() : null;
  const photoCopy = bgMode === "image" && bgImage
    ? { width: bgImage.width, height: bgImage.height, rgba: bgImage.rgba.slice() }
    : null;
  const transfers = photoCopy ? [photoCopy.rgba.buffer] : [];
  ensureWorker().postMessage({
    type: "encodeGif",
    id: currentEncode,
    options: {
      width: sceneMetrics.width,
      height: sceneMetrics.height,
      originX: sceneMetrics.originX,
      originY: sceneMetrics.originY,
      background: bgMode,
      color: bgColor.value,
      wallpaperName: bgMode === "tile" ? wallpaper?.name ?? null : null,
      playsceneKey: playSpec ? `${playSpec.set}:${playSpec.id}:${playSpec.variant}:${playSpec.fixture}` : null,
      playsceneSet: playSpec?.set ?? null,
      playsceneId: playSpec?.id ?? null,
      playsceneVariant: playSpec?.variant ?? null,
      playsceneFixture: playSpec?.fixture || "band",
      bgImage: photoCopy,
      layers: loaded.map(entry => ({
        id: entry.id,
        x: entry.placement.x,
        y: entry.placement.y,
        scale: usingFixedBackdrop() || loaded.length > 1 ? entry.placement.scale : 1,
        frameOffset: petCurrentFrame(entry),
        paused: entry.anim.paused,
      })),
      frameCount: sceneMetrics.frameCount,
      shadow: shadowCheck.checked,
      shadowMode: bgMode === "transparent" ? "stipple" : "blend",
      delay: delayCs(),
      scale: sceneMetrics.exportScale,
      transparent,
      provenance: {
        layerCount: loaded.length,
        flags: provenanceFlags,
        toolId: PROVENANCE_TOOL.petzImage,
      },
    },
  }, transfers);
};

populatePlayscenes();
syncAngleOutputs();
syncBackgroundControls();
syncExpressionControls();
syncClothesUi();
updateDelayLabel();
updateFormatUi();
renderPetList();
