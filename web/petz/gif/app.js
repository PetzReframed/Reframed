// Page controller for Petz GIF Maker (/tools/petz-gif/).
// Coordinates local .pet + Hex file selection, worker rendering, live pixel-art
// playback, and off-thread animated GIF download.

import { PET_INSPECTION_MAX_BYTES } from "../pet-save.js";
import { GIF_LIMITS, VIEW_PRESETS, degreesToTurn, turnToDegrees } from "./presets.js";

const byId = id => document.getElementById(id);
const windowBox = document.querySelector("main");
const drop = byId("drop");
const status = byId("status");
const notice = byId("notice");
const result = byId("result");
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
const speedPreset = byId("speed-preset");
const delayInput = byId("delay");
const delayValue = byId("delay-value");
const shadowCheck = byId("shadow");

const hex = byId("hex");
const resetHex = byId("reset-hex");

let pet = null;
let worker = null;
let loadTimer = null;
let renderTimer = null;
let sessionInfo = null;
let standingSet = null;
let requestId = 0;
let encodeId = 0;
let encoding = false;
let currentRender = null;
let frameImages = [];
let frameIndex = 0;
let playing = true;
let rafId = null;
let lastFrameTime = 0;
let customAngles = false;

const selectedScale = () => Number(document.querySelector('input[name="scale"]:checked').value);
const clipMode = () => document.querySelector('input[name="clipMode"]:checked').value;
const delayCs = () => Math.max(GIF_LIMITS.minDelay, Math.min(GIF_LIMITS.maxDelay, Number(delayInput.value) || GIF_LIMITS.defaultDelay));

function showMessage(text, isError = false) {
  status.textContent = text;
  status.classList.toggle("error", isError);
  status.hidden = false;
}

function showNotices(items) {
  const list = items.filter(Boolean);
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

function stopPlayback() {
  if (rafId !== null) {
    cancelAnimationFrame(rafId);
    rafId = null;
  }
}

function drawFrame(index) {
  if (!frameImages.length) return;
  frameIndex = ((index % frameImages.length) + frameImages.length) % frameImages.length;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.putImageData(frameImages[frameIndex], 0, 0);
  frameCounter.textContent = `Frame ${frameIndex + 1} / ${frameImages.length}`;
}

function tick(now) {
  if (!playing || frameImages.length <= 1) {
    rafId = null;
    return;
  }
  const interval = delayCs() * 10;
  if (!lastFrameTime) lastFrameTime = now;
  if (now - lastFrameTime >= interval) {
    const steps = Math.max(1, Math.floor((now - lastFrameTime) / interval));
    lastFrameTime += steps * interval;
    drawFrame(frameIndex + steps);
  }
  rafId = requestAnimationFrame(tick);
}

function startPlayback() {
  stopPlayback();
  lastFrameTime = 0;
  togglePlay.textContent = playing ? "Pause" : "Play";
  if (playing && frameImages.length > 1) rafId = requestAnimationFrame(tick);
}

function updateDelayLabel() {
  const cs = delayCs();
  const fps = Math.round((100 / cs) * 10) / 10;
  delayValue.textContent = `${fps} fps (${cs * 10} ms)`;
  const matching = [...speedPreset.options].some(opt => Number(opt.value) === cs);
  if (matching) speedPreset.value = String(cs);
}

function updateDimensionsAndScale() {
  const scale = selectedScale();
  if (!currentRender) {
    dimensions.textContent = "";
    download.disabled = true;
    windowBox.style.removeProperty("--window-width");
    canvas.style.removeProperty("width");
    canvas.style.removeProperty("height");
    return;
  }
  const outW = currentRender.width * scale;
  const outH = currentRender.height * scale;
  const duration = ((currentRender.frameCount * delayCs()) / 100).toFixed(2);
  dimensions.textContent = `${outW} × ${outH} px · ${currentRender.frameCount} frames · ${duration}s`;
  // Expand the window box for wide previews, and keep height auto so narrower
  // viewports scale the canvas proportionally instead of stretching it vertically.
  windowBox.style.setProperty("--window-width", Math.max(840, outW + 470) + "px");
  canvas.style.width = outW + "px";
  canvas.style.removeProperty("height");
  const tooLarge = outW > GIF_LIMITS.maxScaledSide || outH > GIF_LIMITS.maxScaledSide;
  download.disabled = encoding || tooLarge;
  if (tooLarge) {
    exportStatus.textContent = `At ${scale}×, this GIF exceeds ${GIF_LIMITS.maxScaledSide} px. Choose a smaller scale.`;
    exportStatus.classList.add("error");
  } else if (!encoding) {
    exportStatus.classList.remove("error");
    if (exportStatus.textContent.startsWith("At ")) exportStatus.textContent = "";
  }
}

function syncAngleOutputs() {
  yawValue.textContent = yawInput.value + "°";
  pitchValue.textContent = pitchInput.value + "°";
  rollValue.textContent = rollInput.value + "°";
}

function applyViewPresetAngles() {
  const view = viewSelect.value;
  let yaw = 0, pitch = 0, roll = 0;
  if (view === "portrait" && sessionInfo?.headShot) {
    yaw = turnToDegrees(sessionInfo.headShot.actorRotation.yaw);
    pitch = turnToDegrees(sessionInfo.headShot.actorRotation.pitch);
    roll = turnToDegrees(sessionInfo.headShot.actorRotation.roll);
  } else if (VIEW_PRESETS[view]) {
    yaw = turnToDegrees(VIEW_PRESETS[view].yaw);
    pitch = turnToDegrees(VIEW_PRESETS[view].pitch);
    roll = turnToDegrees(VIEW_PRESETS[view].roll);
  }
  yawInput.value = String(Math.max(-180, Math.min(180, yaw)));
  pitchInput.value = String(Math.max(-90, Math.min(90, pitch)));
  rollInput.value = String(Math.max(-90, Math.min(90, roll)));
  customAngles = false;
  syncAngleOutputs();
}

function syncExpressionControls() {
  const portraitOption = expressionSelect.querySelector('option[value="portrait"]');
  const isPortrait = viewSelect.value === "portrait";
  portraitOption.disabled = !isPortrait;
  if (!isPortrait && expressionSelect.value === "portrait") expressionSelect.value = "normal";
  blinkCheck.disabled = expressionSelect.value === "closed";
}

function syncBackgroundControls() {
  const isSolid = backgroundSelect.value === "solid";
  bgColor.hidden = !isSolid;
  stage.classList.toggle("transparent", !isSolid);
}

function populatePresets() {
  if (!sessionInfo) return;
  presetSelect.replaceChildren(...sessionInfo.presets.map(item => new Option(item.label, item.id)));
  const first = sessionInfo.presets[0];
  inPlace.checked = Boolean(first?.inPlace);
}

function populateClipList(keepClip = null) {
  if (!sessionInfo) return;
  const query = clipSearch.value.trim();
  const filterStanding = standingOnly.checked && standingSet !== null;
  const filtered = sessionInfo.clips.filter(row => {
    if (filterStanding && !standingSet.has(row.clip)) return false;
    if (query && !String(row.clip).includes(query)) return false;
    return true;
  });
  const previous = keepClip ?? (clipList.value ? Number(clipList.value) : null);
  clipList.replaceChildren(...filtered.map(row =>
    new Option(`Clip ${row.clip} (${row.frames} frames)`, String(row.clip))));
  if (!filtered.length) {
    clipList.add(new Option("No matching clips", ""));
    return;
  }
  if (previous !== null && filtered.some(row => row.clip === previous)) {
    clipList.value = String(previous);
  } else {
    clipList.selectedIndex = 0;
  }
}

function activeClipConfig() {
  if (!sessionInfo) return null;
  if (clipMode() === "preset") {
    const preset = sessionInfo.presets.find(item => item.id === presetSelect.value) ?? sessionInfo.presets[0];
    return {
      clip: preset.clip,
      label: preset.id,
      start: preset.start ?? 0,
      end: preset.end,
    };
  }
  const clip = Number(clipList.value);
  if (!Number.isInteger(clip)) return null;
  return { clip, label: "clip-" + clip, start: 0, end: undefined };
}

function currentRenderOptions() {
  const clipCfg = activeClipConfig();
  if (!clipCfg) return null;
  return {
    clip: clipCfg.clip,
    start: clipCfg.start,
    end: clipCfg.end,
    view: viewSelect.value,
    yaw: customAngles ? degreesToTurn(yawInput.value) : null,
    pitch: customAngles ? degreesToTurn(pitchInput.value) : null,
    roll: customAngles ? degreesToTurn(rollInput.value) : null,
    motion: motionSelect.value,
    expression: expressionSelect.value,
    blink: blinkCheck.checked,
    inPlace: inPlace.checked,
    background: backgroundSelect.value,
    color: bgColor.value,
    shadow: shadowCheck.checked,
  };
}

function requestRender(debounceMs = 0) {
  if (!worker || !sessionInfo) return;
  clearTimeout(renderTimer);
  const run = () => {
    const options = currentRenderOptions();
    if (!options) return;
    requestId++;
    exportStatus.textContent = "";
    exportStatus.classList.remove("error");
    download.disabled = true;
    showMessage("Rendering frames…");
    worker.postMessage({ type: "render", id: requestId, options });
  };
  if (debounceMs > 0) renderTimer = setTimeout(run, debounceMs);
  else run();
}

function resetPreview() {
  stopPlayback();
  clearTimeout(renderTimer);
  currentRender = null;
  frameImages = [];
  frameIndex = 0;
  encoding = false;
  canvas.hidden = true;
  playback.hidden = true;
  showNotices([]);
  exportStatus.textContent = "";
  exportStatus.classList.remove("error");
  result.textContent = "";
  updateDimensionsAndScale();
}

function startWorker() {
  const current = new Worker(new URL("./worker.js", import.meta.url), { type: "module" });
  worker = current;
  current.onerror = () => {
    if (worker !== current) return;
    current.terminate();
    worker = null;
    sessionInfo = null;
    animationFieldset.disabled = true;
    cameraFieldset.disabled = true;
    showMessage("Petz GIF Maker didn’t start. Try reloading the page.", true);
  };
  const selection = {
    file: pet,
    options: {
      breed: byId("breed").files[0],
      palette: byId("palette").files[0],
      textures: [...byId("textures").files],
      texturedIrises: byId("irises").checked,
      enableTransparency: byId("transparent").checked,
    },
  };
  current.onmessage = ({ data }) => {
    if (worker !== current) {
      data?.port?.close?.();
      return;
    }
    if (data.type === "request") {
      data.port.postMessage(selection);
      data.port.close();
      return;
    }
    if (data.type === "status") {
      showMessage(data.message);
      return;
    }
    if (data.type === "error") {
      current.terminate();
      worker = null;
      sessionInfo = null;
      animationFieldset.disabled = true;
      cameraFieldset.disabled = true;
      showMessage(data.message, true);
      return;
    }
    if (data.type === "ready") {
      sessionInfo = data;
      standingSet = null;
      standingOnly.checked = false;
      clipSearch.value = "";
      animationFieldset.disabled = false;
      cameraFieldset.disabled = false;
      populatePresets();
      populateClipList(data.presets[0].clip);
      applyViewPresetAngles();
      syncExpressionControls();
      showNotices(data.notices);
      requestRender(0);
      return;
    }
    if (data.type === "standingLoops") {
      standingSet = new Set(data.clips);
      populateClipList();
      if (clipMode() === "all") requestRender(0);
      return;
    }
    if (data.type === "rendered") {
      if (data.id !== requestId) return;
      currentRender = data;
      canvas.width = data.width;
      canvas.height = data.height;
      frameImages = data.frames.map(rgba => new ImageData(rgba, data.width, data.height));
      status.hidden = true;
      canvas.hidden = false;
      playback.hidden = false;
      prevFrame.disabled = nextFrame.disabled = togglePlay.disabled = frameImages.length <= 1;
      const notices = [...(data.notices ?? [])];
      if (data.truncated) {
        notices.push(`This clip was trimmed to ${GIF_LIMITS.maxFrames} frames.`);
      }
      showNotices(notices);
      drawFrame(0);
      startPlayback();
      updateDimensionsAndScale();
      return;
    }
    if (data.type === "encoded") {
      if (data.id !== encodeId) return;
      encoding = false;
      updateDimensionsAndScale();
      const clipCfg = activeClipConfig();
      const stem = sanitizeStem(pet?.name);
      const filename = `${stem}-${clipCfg?.label ?? "animation"}.gif`;
      const blob = new Blob([data.bytes], { type: "image/gif" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.download = filename;
      link.href = url;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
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
        updateDimensionsAndScale();
        exportStatus.textContent = data.message;
        exportStatus.classList.add("error");
      } else if (data.id === requestId) {
        stopPlayback();
        currentRender = null;
        frameImages = [];
        canvas.hidden = true;
        playback.hidden = true;
        updateDimensionsAndScale();
        showMessage(data.message, true);
      }
    }
  };
}

function rebuild() {
  if (!pet) return;
  clearTimeout(loadTimer);
  worker?.terminate();
  worker = null;
  sessionInfo = null;
  animationFieldset.disabled = true;
  cameraFieldset.disabled = true;
  resetPreview();
  if (!/\.pet$/i.test(pet.name)) return showMessage("Choose a file ending in .pet.", true);
  if (!pet.size) return showMessage("This file is empty. Choose another .pet file.", true);
  if (pet.size > PET_INSPECTION_MAX_BYTES) return showMessage("Choose a .pet file no larger than 16 MB.", true);
  showMessage("Loading your pet…");
  loadTimer = setTimeout(startWorker, 200);
}

function selectPet(file) {
  if (!file) return;
  pet = file;
  byId("filename").textContent = file.name;
  byId("drop-hint").textContent = "Choose another pet or drop a file here.";
  rebuild();
}

byId("pet").onchange = event => {
  selectPet(event.target.files[0]);
  event.target.value = "";
};
drop.ondragover = event => { event.preventDefault(); drop.classList.add("over"); };
drop.ondragleave = () => drop.classList.remove("over");
drop.ondrop = event => {
  event.preventDefault();
  drop.classList.remove("over");
  selectPet(event.dataTransfer.files[0]);
};

const hexRows = [...hex.querySelectorAll(".file")].map(row => {
  const input = row.querySelector("input");
  const label = row.querySelector("span");
  const remove = row.querySelector("button");
  const hint = label.textContent;
  remove.onclick = () => { input.value = ""; refreshHex(); };
  return () => {
    remove.hidden = !input.files.length;
    label.textContent = remove.hidden ? hint : [...input.files].map(file => file.name).join(", ");
  };
});
function refreshHex() {
  for (const update of hexRows) update();
  resetHex.disabled = !hex.querySelector("input:checked, .file button:not([hidden])");
  rebuild();
}
hex.onchange = refreshHex;
resetHex.onclick = () => {
  for (const input of hex.querySelectorAll("input")) {
    if (input.type === "file") input.value = "";
    else input.checked = false;
  }
  refreshHex();
};

for (const radio of document.querySelectorAll('input[name="clipMode"]')) {
  radio.onchange = () => {
    const isPreset = clipMode() === "preset";
    presetPicker.hidden = !isPreset;
    allClipsPicker.hidden = isPreset;
    requestRender(0);
  };
}
presetSelect.onchange = () => {
  const preset = sessionInfo?.presets.find(item => item.id === presetSelect.value);
  if (preset) inPlace.checked = Boolean(preset.inPlace);
  requestRender(0);
};
clipSearch.oninput = () => populateClipList();
standingOnly.onchange = () => {
  if (standingOnly.checked && !standingSet && worker && sessionInfo) {
    worker.postMessage({ type: "standingLoops", id: ++requestId });
    return;
  }
  populateClipList();
  requestRender(0);
};
clipList.onchange = () => requestRender(0);
inPlace.onchange = () => requestRender(0);

viewSelect.onchange = () => {
  applyViewPresetAngles();
  syncExpressionControls();
  requestRender(0);
};
motionSelect.onchange = () => requestRender(0);
for (const slider of [yawInput, pitchInput, rollInput]) {
  slider.oninput = () => {
    customAngles = true;
    syncAngleOutputs();
    requestRender(120);
  };
}
resetAngles.onclick = () => {
  applyViewPresetAngles();
  requestRender(0);
};
expressionSelect.onchange = () => {
  syncExpressionControls();
  requestRender(0);
};
blinkCheck.onchange = () => requestRender(0);

backgroundSelect.onchange = () => {
  syncBackgroundControls();
  requestRender(0);
};
bgColor.oninput = () => requestRender(120);
shadowCheck.onchange = () => requestRender(0);

for (const radio of document.querySelectorAll('input[name="scale"]')) {
  radio.onchange = () => updateDimensionsAndScale();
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
  drawFrame(frameIndex - 1);
};
nextFrame.onclick = () => {
  playing = false;
  startPlayback();
  drawFrame(frameIndex + 1);
};

download.onclick = () => {
  if (!worker || !currentRender || encoding) return;
  encoding = true;
  encodeId++;
  download.disabled = true;
  exportStatus.classList.remove("error");
  exportStatus.textContent = "Encoding GIF…";
  worker.postMessage({
    type: "encode",
    id: encodeId,
    options: { scale: selectedScale(), delay: delayCs() },
  });
};

syncAngleOutputs();
syncBackgroundControls();
syncExpressionControls();
updateDelayLabel();
