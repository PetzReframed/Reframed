import { sampleTexture } from "./texture-placement.js";
import { rawOrientationTrace } from "./texture-orientation.js";
import { BaseTexturePreview, bodyTextureRequests, prepareBodyModel } from "./texture-body.js";

const breed = document.getElementById("breed");
const reload = document.getElementById("reload");
const status = document.getElementById("status");
const error = document.getElementById("error");
const gallery = document.getElementById("textures");
const limitations = document.getElementById("limitations");
const placementCanvas = document.getElementById("placement-canvas");
const placementContext = placementCanvas.getContext("2d");
const placementSelection = document.getElementById("placement-selection");
const placementStatus = document.getElementById("placement-status");
const diameter = document.getElementById("placement-diameter");
const horizontal = document.getElementById("placement-horizontal");
const vertical = document.getElementById("placement-vertical");
const placementReset = document.getElementById("placement-reset");
const placementControls = [diameter, horizontal, vertical, placementReset];
const orientationBall = document.getElementById("orientation-ball");
const orientationAnimation = document.getElementById("orientation-animation");
const orientationLoad = document.getElementById("orientation-load");
const orientationFrame = document.getElementById("orientation-frame");
const orientationStatus = document.getElementById("orientation-status");
let orientationGeneration = 0;
let orientationTrace = null;
let selectedPixels = null;
let catalogLoaded = false;
let generation = 0;
const bodyCanvas = document.getElementById("body-canvas");
const bodyContext = bodyCanvas.getContext("2d");
const bodyAnimation = document.getElementById("body-animation");
const bodyLoad = document.getElementById("body-load");
const bodyFrame = document.getElementById("body-frame");
const bodyPlay = document.getElementById("body-play");
const bodyStop = document.getElementById("body-stop");
const bodyTextures = document.getElementById("body-textures");
const bodyAttachments = document.getElementById("body-attachments");
const bodyProjections = document.getElementById("body-projections");
const bodyMoves = document.getElementById("body-moves");
const bodyHead = document.getElementById("body-head");
const bodyExtensions = document.getElementById("body-extensions");
const bodyLegs = document.getElementById("body-legs");
const bodyEars = document.getElementById("body-ears");
const bodyFeet = document.getElementById("body-feet");
const bodySizes = document.getElementById("body-sizes");
const bodyScale = document.getElementById("body-scale");
const bodyFatness = document.getElementById("body-fatness");
const bodyAge = document.getElementById("body-age");
const bodyStatus = document.getElementById("body-status");
const bodyLimitations = document.getElementById("body-limitations");
let bodyGeneration = 0;
let bodyPreview = null;
let breedTextures = null;
let bodyRequest = null;
let bodyStart = 0;
let bodyStartFrame = 0;

function pauseBody() {
  if (bodyRequest !== null) cancelAnimationFrame(bodyRequest);
  bodyRequest = null;
  bodyStop.disabled = true;
  bodyPlay.disabled = !bodyPreview;
}

function clearBody() {
  bodyGeneration++;
  pauseBody();
  bodyPreview = null;
  bodyFrame.disabled = bodyPlay.disabled = bodyStop.disabled = bodyTextures.disabled = true;
  bodyFrame.value = "0";
  bodyFrame.max = "0";
  bodyContext?.clearRect(0, 0, bodyCanvas.width, bodyCanvas.height);
  bodyLimitations.replaceChildren();
  bodyStatus.textContent = "No skeleton preview loaded.";
  bodyLoad.disabled = !breedTextures;
}

function renderBody() {
  if (!bodyPreview) return;
  try {
    if (!bodyContext) throw new Error("Canvas 2D is required for the body preview.");
    const frame = Number(bodyFrame.value);
    bodyPreview.draw(bodyContext, frame, bodyTextures.checked);
    const model = bodyPreview.model;
    const added = model.balls.slice(model.baseBallCount).filter((ball, index) => ball.visible &&
      (model.frameRadii ? model.frameRadii[frame][model.baseBallCount + index] : ball.radius) > 0).length;
    const projection = model.projectionStats;
    bodyStatus.textContent = `${bodyPreview.model.breed}, animation ${bodyPreview.model.animation}: ` +
      `frame ${frame + 1}/${model.frames.length}, ${bodyPreview.traces.size} ${model.frameRadii ? "texture-tracked" : "textured"} balls. ` +
      `${bodyTextures.checked ? "Textures enabled." : "Flat-color comparison."} ` +
      (model.attachmentMode ? `${added} visible added balls with raw parent rotation.` : "Added balls excluded.") +
      (projection ? ` Project Ball: ${projection.base} base + ${projection.added} added-ball rules applied; ` +
        `${projection.excluded} excluded.` : " Project Ball off.") +
      (model.moveStats ? ` Native Move: ${model.moveStats.rules} rows using raw reference rotations.` : " Move offsets use fixed XYZ shifts.") +
      (model.headStats ? ` Head: ${model.headStats.balls} base balls; ` +
        `spacing ${model.headStats.positions ? `${model.headStats.pointPercent}%` : "unchanged (native caller guard)"}, ` +
        `BHD sizes ${model.headStats.sizePercent}%.` : " Head enlargement off.") +
      (model.extensionStats ? ` Extensions: body ${model.extensionStats.body}, face ${model.extensionStats.face} coordinate units.` :
        " Body/face extensions off.") +
      (model.legStats ? ` Static legs: front ${model.legStats.front}, hind ${model.legStats.hind} coordinate units.` :
        " Static leg extension off.") +
      (model.earStats ? ` Ears: ${model.earStats.balls} base points; ` +
        `${model.earStats.positions ? `${model.earStats.percent}%` : "unchanged (native caller guard)"}.` : " Ear extension off.") +
      (model.feetStats ? ` Feet: ${model.feetStats.balls} sized base balls; ` +
        `toe spacing ${model.feetStats.positions ? `${model.feetStats.pointPercent}%` : "unchanged (native caller guard)"}, ` +
        `BHD sizes ${model.feetStats.sizePercent}%.` : " Feet enlargement off.") +
      (model.sizeStats ? ` Native frame sizes: ${model.sizing.changes[frame].length} changes this frame; ` +
        `${model.sizeStats.references} added size references; ${model.ageStats ? "age-dependent" : model.scaleStats ? "breed" : "neutral"} ball scale ` +
        `${model.sizeStats.scale}/256, fatness ${model.sizeStats.fatness}/100, radii 0..64.` : " Native frame sizing off.") +
      (model.scaleStats ? ` ${model.ageStats ? "Age-dependent" : "Breed"} point scale: ${model.scaleStats.points}/256.` : "") +
      (model.ageStats ? ` Age scales only: age ${model.ageStats.age}/100, juvenile weight ${model.ageStats.juvenileWeight}%, ` +
        `early offset ${model.ageStats.earlyOffset}; adult anatomy retained.` : "");
  } catch (cause) {
    clearBody();
    error.textContent = `Could not draw skeleton: ${cause.message}`;
    error.hidden = false;
  }
}

function animateBody(timestamp) {
  if (!bodyPreview || document.hidden) {
    pauseBody();
    return;
  }
  if (bodyStart === 0) bodyStart = timestamp;
  const frame = Math.min(bodyPreview.model.frames.length - 1,
    bodyStartFrame + Math.floor((timestamp - bodyStart) * 15 / 1000));
  if (Number(bodyFrame.value) !== frame) {
    bodyFrame.value = frame;
    renderBody();
  }
  if (!bodyPreview || frame === bodyPreview.model.frames.length - 1) {
    pauseBody();
    return;
  }
  bodyRequest = requestAnimationFrame(animateBody);
}

async function loadBody() {
  clearBody();
  const current = bodyGeneration;
  bodyLoad.disabled = true;
  bodyStatus.textContent = "Loading geometry, raw rotations and required textures...";
  error.hidden = true;
  try {
    if (!bodyAnimation.checkValidity() || bodyAnimation.value === "") {
      throw new Error("Animation must be an integer from 0 through 4095.");
    }
    if (bodySizes.checked && !["neutral", "breed", "growth"].includes(bodyScale.value)) {
      throw new Error("Choose a valid native sizing scale profile.");
    }
    if (bodySizes.checked && (!bodyFatness.checkValidity() || bodyFatness.value === "")) {
      throw new Error("Native fatness must be an integer from 0 through 100.");
    }
    const useAge = bodySizes.checked && bodyScale.value === "growth";
    if (useAge && (!bodyAge.checkValidity() || bodyAge.value === "")) {
      throw new Error("Native age must be an integer from 0 through 100.");
    }
    const [base, ageScales] = await Promise.all([
      json(`/api/texture-model/${encodeURIComponent(breed.value)}?animation=${bodyAnimation.value}`),
      useAge ? json(`/api/age-scales/${encodeURIComponent(breed.value)}`) : Promise.resolve(null),
    ]);
    if (current !== bodyGeneration) return;
    const model = prepareBodyModel(useAge ? { ...base, ageScales } : base, {
      attachments: bodyAttachments.checked, projections: bodyProjections.checked, moves: bodyMoves.checked, head: bodyHead.checked,
      extensions: bodyExtensions.checked,
      legs: bodyLegs.checked,
      ears: bodyEars.checked, feet: bodyFeet.checked,
      sizes: bodySizes.checked,
      scales: bodySizes.checked && bodyScale.value !== "neutral",
      fatness: bodySizes.checked ? Number(bodyFatness.value) : 50,
      age: useAge ? Number(bodyAge.value) : null,
    });
    const requests = bodyTextureRequests(model);
    const pixels = new Map(await Promise.all([...requests].map(async ([key, request]) => {
      const texture = breedTextures.textures.find(item => item.index === request.index);
      if (!texture?.available) throw new Error(texture?.error || `Missing texture ${request.index}`);
      const metadata = texture.swatches.find(item => item.color === request.color);
      if (!metadata) throw new Error(`Missing color ${request.color} for texture ${request.index}`);
      const image = await textureImage(metadata);
      const source = new OffscreenCanvas(image.naturalWidth, image.naturalHeight);
      const context = source.getContext("2d");
      if (!context) throw new Error("Canvas 2D is required for body texture decoding.");
      context.drawImage(image, 0, 0);
      return [key, context.getImageData(0, 0, source.width, source.height)];
    })));
    if (current !== bodyGeneration) return;
    bodyPreview = new BaseTexturePreview(model, pixels);
    bodyFrame.max = model.frames.length - 1;
    bodyFrame.value = "0";
    bodyFrame.disabled = bodyPlay.disabled = bodyTextures.disabled = false;
    bodyLimitations.replaceChildren(...model.limitations.map(text => element("li", text)));
    renderBody();
  } catch (cause) {
    if (current !== bodyGeneration) return;
    clearBody();
    error.textContent = `Could not load textured skeleton: ${cause.message}`;
    error.hidden = false;
  } finally {
    if (current === bodyGeneration) bodyLoad.disabled = false;
  }
}

function clearOrientation() {
  orientationGeneration++;
  orientationTrace = null;
  orientationFrame.disabled = true;
  orientationFrame.value = "0";
  orientationFrame.max = "0";
  orientationLoad.disabled = !selectedPixels || orientationBall.options.length === 0;
  orientationStatus.textContent = "No raw rotation trace loaded.";
}

function clearPlacement() {
  selectedPixels = null;
  clearOrientation();
  orientationBall.replaceChildren();
  orientationBall.disabled = orientationAnimation.disabled = orientationLoad.disabled = true;
  placementContext?.clearRect(0, 0, placementCanvas.width, placementCanvas.height);
  placementSelection.textContent = "No swatch selected.";
  placementStatus.textContent = "Choose a loaded swatch to inspect placement.";
  placementControls.forEach(control => { control.disabled = true; });
}

function renderPlacement() {
  if (!selectedPixels) return;
  try {
    if (!placementContext) throw new Error("Canvas 2D is required for the placement preview.");
    const frame = orientationTrace?.[Number(orientationFrame.value)];
    const requestedX = frame ? frame.horizontal : Number(horizontal.value);
    const requestedY = frame ? frame.vertical : Number(vertical.value);
    const result = sampleTexture(selectedPixels, Number(diameter.value), requestedX, requestedY);
    const tile = new OffscreenCanvas(result.width, result.height);
    const context = tile.getContext("2d");
    if (!context) throw new Error("Canvas 2D is required for texture sampling.");
    context.putImageData(new ImageData(result.data, result.width, result.height), 0, 0);
    placementContext.clearRect(0, 0, 512, 256);
    placementContext.save();
    try {
      placementContext.imageSmoothingEnabled = false;
      placementContext.drawImage(tile, 16, 16, 224, 224);
      placementContext.beginPath();
      placementContext.arc(384, 128, 112, 0, Math.PI * 2);
      placementContext.clip();
      placementContext.drawImage(tile, 272, 16, 224, 224);
    } finally {
      placementContext.restore();
    }
    const p = result.placement;
    placementStatus.textContent = `${p.diameter}px window at (${p.x}, ${p.y}) in the 256px tile. ` +
      `Requested angles (${requestedX}, ${requestedY}); returned angles (${p.horizontal}, ${p.vertical}). ` +
      `Wrap periods (${p.periodX}, ${p.periodY})px. ${p.rebased ? "Native angle state rebased." : "No wrap."}`;
    if (frame) {
      orientationStatus.textContent = `Frame ${Number(orientationFrame.value) + 1}/${orientationTrace.length}: ` +
        `rotation bytes (${frame.rotation.join(", ")}), angle deltas (${frame.deltaX}, ${frame.deltaY}). ` +
        "Raw rotations only; neutral actor/head transforms, fixed sampling diameter.";
    }
  } catch (cause) {
    clearPlacement();
    error.textContent = `Could not preview texture placement: ${cause.message}`;
    error.hidden = false;
  }
}

function selectSwatch(image, metadata, caption) {
  try {
    const source = new OffscreenCanvas(image.naturalWidth, image.naturalHeight);
    const context = source.getContext("2d");
    if (!context) throw new Error("Canvas 2D is required for texture sampling.");
    context.drawImage(image, 0, 0);
    selectedPixels = context.getImageData(0, 0, source.width, source.height);
    clearOrientation();
    const balls = metadata.baseBalls.filter(ball => ball.color >= 10 && ball.color < 150 &&
      (metadata.color === null || ball.color === metadata.color));
    orientationBall.replaceChildren(...balls.map(ball => {
      const option = element("option", `Ball ${ball.id}, color ${ball.color}`);
      option.value = ball.id;
      return option;
    }));
    orientationBall.disabled = orientationAnimation.disabled = orientationLoad.disabled = balls.length === 0;
    orientationStatus.textContent = balls.length ? "Load an original rotation trace, or continue using manual angles."
      : "This swatch has no texture-eligible base ball. Use the skeleton experiment for raw added-ball attachments.";
    placementSelection.textContent = `${metadata.name}: ${caption}`;
    placementControls.forEach(control => { control.disabled = false; });
    error.hidden = true;
    renderPlacement();
  } catch (cause) {
    clearPlacement();
    error.textContent = `Could not select texture swatch: ${cause.message}`;
    error.hidden = false;
  }
}

async function json(url) {
  const response = await fetch(url);
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || `Request failed (${response.status})`);
  return result;
}

function element(tag, text, className = "") {
  const node = document.createElement(tag);
  node.textContent = text;
  node.className = className;
  return node;
}

async function textureImage(metadata) {
  const response = await fetch(metadata.url);
  if (!response.ok) {
    const result = await response.json();
    throw new Error(result.error || `Texture request failed (${response.status})`);
  }
  const url = URL.createObjectURL(await response.blob());
  try {
    const image = new Image();
    // Image.decode() can wait for a render cycle in a hidden browser tab.
    await new Promise((resolve, reject) => {
      image.onload = resolve;
      image.onerror = () => reject(new Error(`Could not decode texture: ${metadata.name}`));
      image.src = url;
    });
    if (image.naturalWidth !== metadata.width || image.naturalHeight !== metadata.height) {
      throw new Error(`Texture dimensions do not match metadata: ${metadata.name}`);
    }
    return image;
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function swatch(metadata, caption) {
  const image = await textureImage(metadata);
  image.alt = `${metadata.name}: ${caption}`;
  const figure = document.createElement("figure");
  figure.append(image, element("figcaption", caption));
  const button = element("button", "Inspect placement");
  button.type = "button";
  button.setAttribute("aria-label", `Inspect ${metadata.name}, ${caption}`);
  button.addEventListener("click", () => selectSwatch(image, metadata, caption));
  figure.append(button);
  return figure;
}

async function textureCard(texture) {
  const card = element("article", "", "card texture-card");
  card.append(element("h2", `#${texture.index} ${texture.name}`));
  const mode = texture.mode === 1 ? "Recolor the coat using the ball's palette family"
    : texture.mode === 0 ? "Preserve palette families; adjust shading"
      : `Recolor palette family ${Math.floor((texture.mode - 10) / 10)}; preserve other markings`;
  card.append(element("p", `Mode ${texture.mode}: ${mode}.`));
  card.append(element("p", texture.balls.length ? `Referenced by balls: ${texture.balls.join(", ")}`
    : "Declared in the adult Texture List, but not referenced by its current balls.", "small-note"));
  if (!texture.available) {
    const warning = element("p", `Unavailable original resource: ${texture.error}`, "texture-warning");
    warning.setAttribute("role", "status");
    card.append(warning);
    return card;
  }
  card.append(element("p", `${texture.width} x ${texture.height} pixels. Nearest-neighbor display.`));
  const figures = element("div", "", "texture-swatches");
  figures.append(...await Promise.all([
    swatch(texture, "Original bitmap palette"),
    ...texture.swatches.map(item => swatch({ ...item, baseBalls: texture.baseBalls }, `Ball color ${item.color}`)),
  ]));
  card.append(figures);
  return card;
}

async function load() {
  const current = ++generation;
  breed.disabled = reload.disabled = true;
  gallery.replaceChildren();
  limitations.replaceChildren();
  breedTextures = null;
  clearBody();
  bodyAnimation.disabled = bodyAttachments.disabled = bodyProjections.disabled = bodyMoves.disabled = bodyHead.disabled =
    bodyExtensions.disabled = bodyLegs.disabled = bodyEars.disabled = bodyFeet.disabled = bodySizes.disabled =
    bodyScale.disabled = bodyFatness.disabled = bodyAge.disabled = true;
  clearPlacement();
  error.hidden = true;
  status.textContent = "Loading original textures and remapped swatches...";
  try {
    if (!catalogLoaded) {
      const catalog = await json("/api/catalog");
      if (current !== generation) return;
      breed.replaceChildren(...catalog.breeds.map(item => {
        const option = element("option", `${item.name} (${item.species})`);
        option.value = item.id;
        return option;
      }));
      const tabby = catalog.breeds.find(item => item.name === "Tabby");
      if (tabby) breed.value = tabby.id;
      catalogLoaded = true;
    }
    const result = await json(`/api/textures/${encodeURIComponent(breed.value)}`);
    const count = result.textures.reduce((total, item) => total + (item.available ? 1 + item.swatches.length : 0), 0);
    if (count > 64) throw new Error("Texture inspector is limited to 64 swatches per breed.");
    const cards = await Promise.all(result.textures.map(textureCard));
    if (current !== generation) return;
    gallery.replaceChildren(...cards);
    breedTextures = result;
    bodyAnimation.disabled = bodyAttachments.disabled = bodyProjections.disabled = bodyMoves.disabled = bodyHead.disabled =
      bodyExtensions.disabled = bodyLegs.disabled = bodyEars.disabled = bodyFeet.disabled = bodySizes.disabled = bodyLoad.disabled = false;
    bodyScale.disabled = bodyFatness.disabled = !bodySizes.checked;
    bodyAge.disabled = !bodySizes.checked || bodyScale.value !== "growth";
    limitations.replaceChildren(...result.limitations.map(text => element("li", text)));
    const missing = result.textures.filter(item => !item.available).length;
    status.textContent = `${result.breed}: ${result.textures.length} texture entries, ${count} PNG swatches, ${missing} unavailable resources.`;
    gallery.querySelector("figure button")?.click();
  } catch (cause) {
    if (current !== generation) return;
    gallery.replaceChildren();
    error.textContent = `Could not load coat textures: ${cause.message}`;
    error.hidden = false;
    status.textContent = "No texture preview loaded. Reload or choose another breed to retry.";
  } finally {
    if (current === generation) {
      breed.disabled = !catalogLoaded;
      reload.disabled = false;
    }
  }
}

breed.addEventListener("change", load);
reload.addEventListener("click", load);
[diameter, horizontal, vertical].forEach(control => control.addEventListener("input", () => {
  clearOrientation();
  renderPlacement();
}));
placementReset.addEventListener("click", () => {
  clearOrientation();
  diameter.value = "64";
  horizontal.value = vertical.value = "0";
  renderPlacement();
});
async function loadOrientation() {
  clearOrientation();
  const current = orientationGeneration;
  orientationLoad.disabled = true;
  error.hidden = true;
  // Clear the previous sampled pose before loading a new trace.
  placementContext?.clearRect(0, 0, 512, 256);
  placementStatus.textContent = "Loading raw orientation...";
  orientationStatus.textContent = "Loading original base-ball rotation bytes...";
  try {
    if (!orientationAnimation.checkValidity() || orientationAnimation.value === "") {
      throw new Error("Animation must be an integer from 0 through 4095.");
    }
    const result = await json(`/api/orientation/${encodeURIComponent(breed.value)}?animation=${orientationAnimation.value}&ball=${orientationBall.value}`);
    if (current !== orientationGeneration) return;
    if (!selectedPixels) throw new Error("No texture selected.");
    const trace = rawOrientationTrace(result.rotations, selectedPixels.width, selectedPixels.height, Number(diameter.value));
    orientationTrace = trace;
    orientationFrame.max = trace.length - 1;
    orientationFrame.value = "0";
    orientationFrame.disabled = false;
    renderPlacement();
  } catch (cause) {
    if (current !== orientationGeneration) return;
    clearOrientation();
    placementContext?.clearRect(0, 0, 512, 256);
    placementStatus.textContent = "No raw animation preview loaded.";
    error.textContent = `Could not load raw orientation: ${cause.message}`;
    error.hidden = false;
  } finally {
    if (current === orientationGeneration) orientationLoad.disabled = false;
  }
}
orientationLoad.addEventListener("click", loadOrientation);
orientationFrame.addEventListener("input", renderPlacement);
[orientationBall, orientationAnimation].forEach(control => control.addEventListener("change", () => {
  clearOrientation();
  renderPlacement();
}));
bodyLoad.addEventListener("click", loadBody);
bodyAnimation.addEventListener("input", clearBody);
bodyAttachments.addEventListener("change", clearBody);
bodyProjections.addEventListener("change", clearBody);
bodyMoves.addEventListener("change", clearBody);
bodyHead.addEventListener("change", clearBody);
bodyExtensions.addEventListener("change", clearBody);
bodyLegs.addEventListener("change", clearBody);
bodyEars.addEventListener("change", clearBody);
bodyFeet.addEventListener("change", clearBody);
bodySizes.addEventListener("change", () => {
  bodyScale.disabled = bodyFatness.disabled = !breedTextures || !bodySizes.checked;
  bodyAge.disabled = bodyScale.disabled || bodyScale.value !== "growth";
  clearBody();
});
bodyScale.addEventListener("change", () => {
  bodyAge.disabled = !breedTextures || !bodySizes.checked || bodyScale.value !== "growth";
  clearBody();
});
bodyFatness.addEventListener("input", clearBody);
bodyAge.addEventListener("input", clearBody);
bodyFrame.addEventListener("input", () => { pauseBody(); renderBody(); });
bodyTextures.addEventListener("change", renderBody);
bodyStop.addEventListener("click", pauseBody);
bodyPlay.addEventListener("click", () => {
  if (!bodyPreview || document.hidden) return;
  pauseBody();
  if (Number(bodyFrame.value) === bodyPreview.model.frames.length - 1) {
    bodyFrame.value = "0";
    renderBody();
  }
  if (!bodyPreview) return;
  bodyStartFrame = Number(bodyFrame.value);
  bodyStart = 0;
  bodyPlay.disabled = true;
  bodyStop.disabled = false;
  bodyRequest = requestAnimationFrame(animateBody);
});
document.addEventListener("visibilitychange", () => { if (document.hidden) pauseBody(); });
load();
