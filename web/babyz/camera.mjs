// The camera of the house page's button bar and the photo dialog it opens
// (babyz/photos-and-baby-book.md#the-camera-on-the-house-page). The hosted house can download a bitmap even if
// browser storage is blocked. Its button on the bar is shown, and house-travel.mjs presses it. A press takes a
// photo of the room the player is in as the original takes one (camera-plan.mjs), plays the shutter
// (babyz-camera-shutter, the global sound list's camera.wav) and opens dialog 135 as a dialog of the page, or with
// Auto Save on keeps the photo at once. Save keeps it in the Picture Gallery
// (photos.mjs) as babyz<n>.jxl with the room it was taken in, and Put in Babybook keeps it there and adds it to the
// Baby Book (book.mjs).
// The page draws its rooms with pictures and drawings, not one screen, so a photo draws them again on a canvas at the
// room's own pixel size, in the page's order: each picture of the page and each picture of a drawing at its place,
// and a drawing's shapes as images of their own, made from a copy of what the drawing shows with the parts of the
// page it refers to, without style attributes or pictures, which the page's content policy keeps such an image from
// using. A photo without the background draws only the baby and what joined it, on white.
// The camera's choices are the shared photo options (../shared/browser-photo-options.js) under Babyz's names:
// babyz:petz-port.photo-background and babyz:petz-port.photo-auto-save.
import {classicFlowDialog} from "../shared/browser-classic-dialog-layout.js";
import {browserCaptionMove, installClassicDialogStyle} from "../shared/browser-classic-dialog-style.js";
import {AUTO_SAVE_HINT, autoSaveFull, clipShapes, covered, dialogPixels, drawingText, framePlace, keepPlace, keptKind, multiply,
  NO_BABY, paintItems, paintRuns, PHOTO_DIALOG, PHOTO_FILL, PHOTO_KINDS, photoLayers, photoMatrix, photoNote, photoRect,
  photoSubjects, previewPlace, referencedIds, RESOURCES, rgbOf, roomBox, saveFull, snapped,
  takeButtons} from "./camera-plan.mjs";
import {photoName, PHOTO_NAME_LIMIT} from "./local-files-plan.mjs";
import {BABYZ_PHOTO_LIMIT, BABYZ_PHOTO_PREFIX, cameraBitmap, createBabyzPhotoGallery, galleryBitmap, loadShared}
  from "./photos.mjs";
import {BABYZ_STORAGE_PREFIX, babyzGalleryExists} from "./storage.mjs";

const SVG = "http://www.w3.org/2000/svg", XLINK = "http://www.w3.org/1999/xlink";
const IDENTITY = [1, 0, 0, 1, 0, 0];

// The game's names for the shared options: Babyz keeps every choice under its own prefix.
const babyzNames = storage => ({getItem: key => storage.getItem(BABYZ_STORAGE_PREFIX + key),
  setItem: (key, value) => storage.setItem(BABYZ_STORAGE_PREFIX + key, value)});

function visibleIn(view) {
  return node => {
    if (node.hidden) return false;
    const style = view.getComputedStyle(node);
    return style.display !== "none" && style.visibility !== "hidden";
  };
}
// An element referred to, such as the baby's pose in the page's hidden pose view, shows wherever it is used unless it
// or a part of it is left out of the drawing itself.
const displayedIn = view => node => !node.hidden && view.getComputedStyle(node).display !== "none";

// The copy of a drawing's children that shows what the page shows: without the parts the page hides, and with keep,
// only the parts that hold, or are held by, one of keep.
function prune(original, copy, visible, keep) {
  const copies = Array.from(copy.children);
  Array.from(original.children).forEach((node, index) => {
    const resource = RESOURCES.has(node.localName);
    const wanted = !keep || resource || keep.some(kept => kept === node || node.contains(kept) || kept.contains(node));
    if (!resource && (!visible(node) || !wanted)) copies[index].remove();
    else prune(node, copies[index], visible, resource ? null : keep);
  });
}

// The text of a run of a drawing's shapes as a document of its own, taken now: the room's size, the shapes as the page
// shows them, and copies of the elements elsewhere on the page that they refer to, such as the baby's pose. The
// drawing's rendering choices go in as presentation attributes.
function drawingRun(doc, svg, {vectors, uses = []}, {visible, size}) {
  const copy = svg.cloneNode(true);
  // In the mirror a single use can include shapes both behind and in front of a picture.
  // Keep only the path to this run in each referenced drawing, leaving the live scene untouched.
  const targets = uses.map(usedBy(doc));
  prune(svg, copy, visible, uses.length ? [uses[0]] : vectors);
  const style = doc.defaultView.getComputedStyle(svg);
  const defs = doc.createElementNS(SVG, "defs"), displayed = displayedIn(doc.defaultView);
  const present = new Set(Array.from(copy.querySelectorAll("[id]"), node => node.id));
  const pending = [copy];
  while (pending.length) {
    const node = pending.pop();
    for (const element of [node, ...node.querySelectorAll("*")]) {
      for (const id of referencedIds(Array.from(element.attributes))) {
        if (present.has(id)) continue;
        present.add(id);
        const source = doc.getElementById(id);
        if (!source) continue;
        const referred = source.cloneNode(true);
        const index = targets.indexOf(source);
        prune(source, referred, displayed, index < 0 ? null : uses[index + 1] ? [uses[index + 1]] : vectors);
        // A pose already contains its foreground group, used again above a held toy.
        for (const child of referred.querySelectorAll("[id]")) present.add(child.id);
        defs.append(referred);
        pending.push(referred);
      }
    }
  }
  copy.prepend(defs);
  return drawingText(copy, {xmlns: SVG, width: size[0], height: size[1], "image-rendering": style.imageRendering,
    "shape-rendering": style.shapeRendering});
}

// A run of shapes as an image.
async function drawingImage(view, text) {
  const url = view.URL.createObjectURL(new view.Blob([text], {type: "image/svg+xml"}));
  try {
    const image = new view.Image();
    image.src = url;
    await image.decode();
    return image;
  } finally {
    view.URL.revokeObjectURL(url);
  }
}

// A picture of a drawing, loaded as a picture of the page: the page's files are its own (img-src 'self').
function pictureOf(view, image, pictures) {
  const href = image.getAttribute("href") ?? image.getAttributeNS(XLINK, "href") ?? "";
  const url = new view.URL(href, image.baseURI).href;
  if (!pictures.has(url)) {
    const picture = new view.Image();
    picture.src = url;
    pictures.set(url, picture.decode().then(() => picture));
  }
  return pictures.get(url);
}

const matrixOf = matrix => [matrix.a, matrix.b, matrix.c, matrix.d, matrix.e, matrix.f];
// An element's own transform attribute.
function ownMatrix(node) {
  const own = node.transform?.baseVal.consolidate();
  return own ? matrixOf(own.matrix) : IDENTITY;
}
// The element a <use> draws.
const usedBy = doc => node => {
  const [id] = referencedIds([{name: "href", value: node.getAttribute("href") ?? node.getAttributeNS(XLINK, "href") ??
    ""}]);
  return id ? doc.getElementById(id) : null;
};
// The matrix from a picture's own units to the page's: the page's own for a picture of the drawing; for one drawn
// through <use> elements, each use's place, its x and y, and the transforms from the element it uses down to the next.
function imageMatrix(image, uses, resolve) {
  if (!uses.length) return matrixOf(image.getScreenCTM());
  let matrix = matrixOf(uses[0].getScreenCTM());
  uses.forEach((use, index) => {
    const end = uses[index + 1] ?? image, target = resolve(use), path = [end];
    matrix = multiply(matrix, [1, 0, 0, 1, use.x.baseVal.value, use.y.baseVal.value]);
    while (path[0] !== target) path.unshift(path[0].parentNode);
    for (const node of path) matrix = multiply(matrix, ownMatrix(node));
  });
  return matrix;
}
// The clips around a picture of the drawing, or around the use that draws it (the containers' contents and the mirror's
// glass): each clip's shapes and the matrix of the element that refers to it.
function clipsOf(doc, image, layer) {
  const clips = [];
  for (let node = image; node && node !== layer; node = node.parentNode) {
    const [id] = referencedIds([{name: "clip-path", value: node.getAttribute("clip-path") ?? ""}]);
    const clip = id && doc.getElementById(id);
    if (clip) clips.push({shapes: clipShapes(clip), matrix: matrixOf(node.getScreenCTM())});
  }
  return clips;
}

// DoPhotoDialog retains the last visible baby (0x505342). A visiting baby has
// a different pose in each room. Another group may reuse the same drawing slot.
const subjectKey = pose => pose?.getAttribute?.("data-adoption-id") ?? pose;

// What a photo of the scene draws, taken now: answers null without a baby to photograph.
function photoShot(doc, scene, size, {background, kind, last}) {
  const view = doc.defaultView, visible = visibleIn(view);
  const box = scene.getBoundingClientRect();
  if (!box.width || !box.height) return null;
  const toRoom = node => roomBox(node.getBoundingClientRect(), box, size);
  const drawn = node => visible(node) && node.getBoundingClientRect().width > 0;
  const imagePlace = node => ["x", "y", "width", "height"].map(name => node[name].baseVal.value);
  const babies = Array.from(scene.querySelectorAll("use[data-house-baby]")).filter(drawn);
  const key = subjectKey(last);
  const previous = babies.find(pose => subjectKey(pose) === key);
  const chosen = photoSubjects(babies, previous, kind);
  if (!chosen) return null;
  // GetPhotoRectAndList (0x504e17) widens the shot by the control sprite. Each baby draws
  // its own held toy, the tray of its high chair and the foreground of its pose
  // together in one SVG (entry-playback.mjs). Only the toy widens the baby's bounds.
  const parts = chosen.babies.flatMap(pose => Array.from(pose.ownerSVGElement
    .querySelectorAll("use[data-baby-toy], use[data-baby-over-toy], use[data-baby-tray], use[data-baby-over-tray]"))
    .filter(drawn));
  const bounds = node => covered(toRoom(node));
  const held = parts.filter(node => node.hasAttribute("data-baby-toy")).map(bounds);
  // While a baby holds a toy its own drawing stays transparent to take pointer input.
  const sprites = Array.from(scene.querySelectorAll("svg.movable-toy > g[id], svg.nursery-prop > g[id], g[data-butterfly]"))
    .filter(node => node.ownerSVGElement.getAttribute("opacity") !== "0" && visible(node.ownerSVGElement) && drawn(node))
    .map(node => ({node, rect: bounds(node)}));
  // The camera checks direct room sprites. The player draws both attachments in its own turn (0x63a510).
  for (const node of scene.querySelectorAll("svg[data-record-layer]")) {
    if (visible(node) && drawn(node.firstElementChild)) sprites.push({node, rect: node.babyzRecordRect()});
  }
  const rabbit = scene.querySelector("[data-yard-rabbit]");
  if (rabbit && !rabbit.hidden && visible(rabbit) && rabbit.dataset.hitRect) {
    const [l, t, r, b] = rabbit.dataset.hitRect.split(",").map(Number);
    const clamped = [Math.max(0, l), Math.max(0, t), Math.min(size[0], r), Math.min(size[1], b)];
    if (clamped[2] > clamped[0] && clamped[3] > clamped[1]) sprites.push({node: rabbit, rect: clamped});
  }
  // A door can stop a stain drawing (+0x4510) without clearing its photo flag (+0x3dde). The frame's
  // room coordinates remain available while the open door hides the image (0x659309, 0x628b72).
  for (const node of scene.querySelectorAll("svg.food-stains > image[data-food-stain]")) {
    const [x, y, w, h] = imagePlace(node);
    sprites.push({node, rect: [x, y, x + w, y + h]});
  }
  // Type 19 joins only a background shot (0x50500f). InitCrib takes the Front bounds at 0x670da8.
  const crib = background && scene.querySelector("img[data-crib-front]");
  if (crib && drawn(crib)) sprites.push({node: crib, rect: bounds(crib)});
  const {rect, joined} = photoRect(chosen.babies.map(bounds), sprites, held);
  const keep = background ? null : [...chosen.babies, ...parts, ...joined.map(sprite => sprite.node)];
  const layers = photoLayers(scene, visible).filter(node => !keep || keep.includes(node) ||
    (node.localName === "svg" && keep.some(kept => node.contains(kept))));
  const resolve = usedBy(doc), place = keepPlace(keep), shown = displayedIn(view);
  const toPhoto = matrix => photoMatrix(matrix, box, size, rect);
  const steps = layers.flatMap(node => node.localName !== "svg" ? [{source: node, rect: snapped(toRoom(node))}] :
    paintRuns(paintItems(node, {visible, shown, place, resolve})).map(run => run.vectors ?
      {drawing: drawingRun(doc, node, run, {visible, size})} :
      {image: run.image, matrix: toPhoto(imageMatrix(run.image, run.uses, resolve)),
        place: imagePlace(run.image),
        clips: clipsOf(doc, run.uses[0] ?? run.image, node)
          .map(clip => ({shapes: clip.shapes, matrix: toPhoto(clip.matrix)}))}));
  // A different room or a new choice of playmates may follow this shot. Keep the
  // pictured adoptions with the preview. A solo house can also be a prepared save.
  const adoptions = chosen.babies.some(pose => pose.hasAttribute("data-playmate")) ?
    chosen.babies.map(pose => pose.hasAttribute("data-playmate") ? pose.getAttribute("data-adoption-id") :
      doc.getElementById("babyz-storage")?.dataset.adoptionId) : null;
  return {subject: chosen.subject, count: babies.length, adoptions, rect, steps};
}

// A photo of the scene: null without a baby, otherwise the baby it is of, the number of babies in the room and the
// photo's canvas, drawn from what the page shows at the call.
export function capturePhoto(doc, scene, size, options) {
  const shot = photoShot(doc, scene, size, options);
  return shot && {subject: shot.subject, count: shot.count, adoptions: shot.adoptions, canvas: drawShot(doc, shot, size)};
}

async function drawShot(doc, {rect, steps}, size) {
  const view = doc.defaultView, pictures = new Map();
  const sources = await Promise.all(steps.map(step => step.drawing ? drawingImage(view, step.drawing) :
    step.image ? pictureOf(view, step.image, pictures) : step.source));
  const canvas = doc.createElement("canvas");
  canvas.width = rect[2] - rect[0];
  canvas.height = rect[3] - rect[1];
  const context = canvas.getContext("2d");
  context.imageSmoothingEnabled = false;
  context.fillStyle = PHOTO_FILL;
  context.fillRect(0, 0, canvas.width, canvas.height);
  steps.forEach((step, index) => {
    const source = sources[index];
    if (step.drawing) context.drawImage(source, -rect[0], -rect[1], size[0], size[1]);
    else if (step.image) {
      context.save();
      for (const clip of step.clips) {
        const path = new view.Path2D();
        for (const shape of clip.shapes) {
          if (shape.rect) path.rect(...shape.rect);
          else path.addPath(new view.Path2D(shape.path));
        }
        context.setTransform(...clip.matrix);
        context.clip(path);
      }
      context.setTransform(...step.matrix);
      context.drawImage(source, ...step.place);
      context.restore();
    } else context.drawImage(source, step.rect[0] - rect[0], step.rect[1] - rect[1], step.rect[2] - step.rect[0],
      step.rect[3] - step.rect[1]);
  });
  return canvas;
}

// Dialog 135 as a dialog of the page, laid out from the original's resource in pixels of its font. Put in Babybook
// works where the page has the Baby Book.
function photoDialog(doc, book, download, canSave) {
  const classic = Boolean(doc.defaultView?.CSSStyleSheet && Array.isArray(doc.adoptedStyleSheets));
  if (classic) installClassicDialogStyle(doc);
  const dialog = doc.createElement("dialog");
  dialog.id = "babyz-camera";
  dialog.setAttribute("aria-label", PHOTO_DIALOG.caption);
  if (classic) dialog.className = "nd-window nd-frame3";
  Object.assign(dialog.style, classic ?
    {position: "fixed", top: "1rem", left: "0", right: "0", margin: "0 auto", padding: "3px",
      zIndex: "3", maxWidth: "calc(100vw - 1rem)", maxHeight: "calc(100dvh - 2rem)", overflow: "hidden",
      font: "400 11px 'MS Sans Serif','Microsoft Sans Serif',Tahoma,Arial,sans-serif", letterSpacing: "-0.25px",
      color: "#000", background: "#d4d0c8", border: "0"} :
    {position: "fixed", top: "1rem", left: "0", right: "0", margin: "0 auto", padding: "0",
      zIndex: "3", maxWidth: "calc(100vw - 1rem)", maxHeight: "calc(100dvh - 2rem)", overflow: "auto",
      font: "8pt 'MS Sans Serif', Tahoma, sans-serif", color: "#000", background: "#c0c0c0", border: "2px outset #fff"});
  const title = doc.createElement("p");
  title.textContent = PHOTO_DIALOG.caption;
  let closeButton = null;
  if (classic) {
    title.className = "nd-caption nd-has-close";
    Object.assign(title.style, {position: "relative", marginBottom: "1px"});
    closeButton = doc.createElement("button");
    closeButton.type = "button";
    closeButton.className = "nd-close";
    closeButton.tabIndex = -1;
    closeButton.setAttribute("aria-label", "Close window");
    title.append(closeButton);
    browserCaptionMove(title, dialog, {area: () => doc.documentElement, buttons: [closeButton]});
  } else {
    Object.assign(title.style, {margin: "0", padding: "2px 4px", background: "#000080", color: "#fff",
      fontWeight: "bold"});
  }
  const client = doc.createElement("div");
  const [, , width, height] = dialogPixels([0, 0, PHOTO_DIALOG.width, PHOTO_DIALOG.height]);
  dialog.style.width = `${width + (classic ? 6 : 0)}px`;
  Object.assign(client.style, {position: "relative", width: `${width}px`, height: `${height}px`});
  // Fit the original layout on a phone without shrinking the captured pixels.
  const fit = () => {
    if (dialog.clientWidth) client.style.zoom = String(Math.min(1, (dialog.clientWidth - (classic ? 6 : 0)) / width));
  };
  doc.defaultView?.addEventListener?.("resize", fit);
  dialog.append(title, client);
  const parts = {};
  if (closeButton) parts.closeBox = closeButton;
  if (download) {
    const button = parts.bitmap = doc.createElement("button");
    button.type = "button";
    button.textContent = "Save Bitmap...";
    if (classic) {
      button.className = "nd-push";
      Object.assign(button.style, {height: "23px", minWidth: "90px", padding: "0 8px"});
      const bar = doc.createElement("div");
      Object.assign(bar.style, {display: "flex", justifyContent: "flex-end", padding: "4px 8px 6px",
        borderTop: "1px solid #808080", boxShadow: "inset 0 1px #fff"});
      bar.append(button);
      dialog.append(bar);
    } else {
      Object.assign(title.style, {display: "flex", alignItems: "center", justifyContent: "space-between"});
      Object.assign(button.style, {font: "inherit", minHeight: "1.75rem"});
      title.append(button);
    }
  }
  const general = doc.getElementById("house-options-form");
  for (const {name, text, rect} of PHOTO_DIALOG.controls) {
    const [x, y, w, h] = dialogPixels(rect);
    let node;
    if (name === "note") {
      node = doc.createElement("p");
      node.setAttribute("role", "status");
      Object.assign(node.style, {margin: "0", textAlign: "center", whiteSpace: "pre-line"});
    } else if (name === "photo") {
      node = doc.createElement("canvas");
      node.width = Math.round(w);
      node.height = Math.round(h);
      node.setAttribute("role", "img");
      node.setAttribute("aria-label", "The photo");
      if (classic) node.className = "nd-sunken";
    } else if (name === "background" || name === "autoSave") {
      node = doc.createElement("label");
      const box = doc.createElement("input");
      box.type = "checkbox";
      node.append(box, " " + text);
      if (name === "autoSave") node.title = general ? "Turn this off in General Options." : AUTO_SAVE_HINT;
      Object.assign(box.style, {margin: "0"});
      Object.assign(node.style, {display: "flex", alignItems: "center", gap: "4px", whiteSpace: "nowrap"});
      parts[name + "Box"] = box;
    } else {
      node = doc.createElement("button");
      node.type = "button";
      node.textContent = text;
      if (classic) node.className = name === "another" ? "nd-push nd-default" : "nd-push";
      if (name === "another") node.autofocus = true;
      Object.assign(node.style, {font: "inherit", padding: "0", whiteSpace: name === "frame" ? "normal" : "nowrap"});
      if (name === "book") node.disabled = !book;
      if (name === "frame" && !doc.getElementById("babyz-photo-frame")) {
        node.disabled = true;
        node.title = "This page has no Red Picture Frame.";
      }
    }
    Object.assign(node.style, {position: "absolute", left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px`,
      boxSizing: "border-box"});
    client.append(node);
    parts[name] = node;
  }
  if (!canSave) {
    parts.save.disabled = parts.frame.disabled = parts.autoSaveBox.disabled = true;
    parts.save.title = parts.frame.title = parts.autoSave.title = "The Picture Gallery needs browser storage.";
  }
  // The original opens the Camera Button topic (0x504d11). Keep the pending
  // photo and keyboard focus in the same page while the player reads it.
  const help = doc.createElement("dialog"), heading = doc.createElement("h2");
  help.id = "babyz-camera-help";
  help.className = "house-panel";
  heading.id = "babyz-camera-help-title";
  heading.textContent = "Camera Button";
  help.setAttribute("aria-labelledby", heading.id);
  help.append(heading);
  for (const text of [
    "Take Another Photo keeps the same baby. With playmates in the room, Take Other Babyz Photos switches babies and Take All Babyz Photos takes a group picture.",
    "Tick Include background before taking the next photo to show the room.",
    canSave && "Save keeps this picture in the Picture Gallery.",
    download && "Save Bitmap... downloads this picture as a Windows bitmap, even when the gallery is full.",
    "Cancel drops this picture.",
    book && "Put in Babybook adds the photo to a baby’s book. For a group picture, choose which books get a copy.",
    !parts.frame.disabled && "Put in new picture frame puts the photo in a frame you can move around the room.",
    canSave && "Tick Auto Save Photos and choose Save to skip this window next time. Switch it off " +
      (general ? "in General Options." : "beside Picture Gallery."),
  ]) {
    if (!text) continue;
    const line = doc.createElement("p");
    line.textContent = text;
    help.append(line);
  }
  const back = doc.createElement("button");
  back.type = "button";
  back.textContent = "Back to photo";
  back.addEventListener("click", () => help.close());
  if (classic) {
    const footer = doc.createElement("div");
    footer.className = "house-dialog-footer";
    footer.append(back);
    help.append(footer);
    classicFlowDialog(help, {heading, closeLabel: "Close window", buttons: [back], width: 400});
    back.classList.add("nd-default");
  } else {
    help.append(back);
  }
  doc.body.append(dialog, help);
  return {dialog, ...parts, topic: help, fit};
}

// Both the camera and Baby Book ask for a name. The browser chooses the folder.
// Keep the filename usable by File Manager and start the download on submit.
export function saveBitmapAs(doc, bytes, download, {caption, suggested, updated}) {
  if (doc.getElementById("babyz-save-bitmap")) throw new Error("Finish naming the other photo first.");
  const classic = Boolean(doc.defaultView?.CSSStyleSheet && Array.isArray(doc.adoptedStyleSheets));
  const dialog = doc.createElement("dialog"), title = doc.createElement("h2"), form = doc.createElement("form");
  dialog.id = "babyz-save-bitmap";
  dialog.className = "house-panel";
  title.textContent = caption;
  dialog.setAttribute("aria-label", title.textContent);
  const label = doc.createElement("label"), input = doc.createElement("input");
  label.className = "house-field";
  const labelText = doc.createElement("span");
  labelText.textContent = "File name";
  label.append(labelText, input);
  input.autofocus = true;
  input.maxLength = PHOTO_NAME_LIMIT;
  let edited = false;
  function suggest(name) {
    input.value = name;
    if (doc.activeElement === input) input.select();
  }
  const note = doc.createElement("p"), status = doc.createElement("p");
  note.textContent = "Download a Windows bitmap without changing the Picture Gallery.";
  status.setAttribute("role", "alert");
  const save = doc.createElement("button"), cancel = doc.createElement("button");
  save.type = "submit";
  save.textContent = "Download";
  cancel.type = "button";
  cancel.textContent = "Cancel";
  if (classic) {
    const footer = doc.createElement("div");
    footer.className = "house-dialog-footer";
    footer.append(save, cancel);
    form.append(label, note, status, footer);
    dialog.append(title, form);
    classicFlowDialog(dialog, {heading: title, closeLabel: "Close window", buttons: [save, cancel], edits: [input], width: 360});
    save.classList.add("nd-default");
  } else {
    form.append(label, note, status, save, cancel);
    dialog.append(title, form);
  }
  doc.body.append(dialog);
  const File = doc.defaultView?.File ?? globalThis.File;
  return new Promise(resolve => {
    let requested = null;
    input.addEventListener("input", () => {
      edited = true;
      status.textContent = "";
    });
    form.addEventListener("submit", event => {
      event.preventDefault();
      const stem = input.value.trim().replace(/\.bmp$/i, "");
      let name;
      try {
        name = photoName(stem + ".bmp");
        if (/[. ]$/.test(stem) || /^(?:CON|PRN|AUX|NUL|CONIN\$|CONOUT\$|(?:COM|LPT)[1-9¹²³]) *(?:\.|$)/i.test(stem)) {
          throw new Error();
        }
      } catch {
        status.textContent = "Choose a valid Windows bitmap name without a folder, up to " + PHOTO_NAME_LIMIT +
          " characters including .bmp.";
        input.focus();
        return;
      }
      try {
        download(new File([bytes], name, {type: "image/bmp"}));
        requested = name;
        dialog.close();
      } catch (error) {
        status.textContent = "The download could not start. " + error.message;
      }
    });
    cancel.addEventListener("click", () => dialog.close());
    dialog.addEventListener("close", () => {
      dialog.remove();
      resolve(requested);
    });
    dialog.showModal();
    suggest(suggested);
    // A busy gallery must not delay the download or replace a name the player typed.
    updated?.then(name => {
      if (dialog.open && !edited) suggest(name);
    });
  });
}

// Both the camera and File Manager give the frame a reference to one saved photo.
export const frameScene = doc => doc.querySelector("section.house-room:not([hidden])")?.querySelector(".scene");
export const canFramePhoto = item => !item?.damaged && ["bmp", "jxl", "png"].includes(item?.format);

export function frameGalleryPhoto(doc, scene, {key, id}) {
  const detail = {scene, photo: {key, id}, placed: false};
  doc.dispatchEvent(new CustomEvent("babyz-frame-photo", {detail}));
  if (!detail.placed) return "The photo is in the Picture Gallery, but a frame could not be placed.";
  if (!detail.saved) return "The frame can show this photo for this visit only. The photo stays in the Picture Gallery.";
  return "";
}

// options: storage, the page's localStorage; indexedDB; say(text), the page's status line; load(name), a module of the
// game's server's /shared/ (photos.mjs); capture, capturePhoto by default; book, the page's Baby Book (book.mjs) or
// null. download(file) starts the house download. Answers null where the page has no camera button.
export function bindBabyzCamera(doc, {storage, indexedDB, say, load = loadShared, capture = capturePhoto,
  book = null, download}) {
  const button = doc.getElementById("house-camera-button"), controls = doc.getElementById("house-controls");
  if (!button || !controls) return null;
  const size = controls.dataset.size.split(",").map(Number);
  const canSave = Boolean(storage && indexedDB), downloads = new Set();
  // The shared modules, loaded once; a load that fails is tried again at the next press.
  let modules = null;
  const ready = () => modules ??= Promise.all([load("browser-photo-options.js"), load("browser-photo-encoding.js")])
    .then(([{createBrowserPhotoFormatSettings}, {encodePhotoRgbPng}]) =>
      ({settings: createBrowserPhotoFormatSettings({storage: babyzNames(storage)}), encodePhotoRgbPng}))
    .catch(error => {
      modules = null;
      throw error;
    });
  let gallery = null;
  const getGallery = () => gallery ??= createBabyzPhotoGallery({indexedDB, load}).catch(error => {
    gallery = null;
    throw error;
  });
  // Restored and newly made frames use the same saved image. A file subsequently put under a deleted
  // photo's name must not appear in its place. Keep the stock picture when the photo is missing.
  const framed = new WeakMap();
  let watching = false;
  function watchFrames(shelf) {
    if (watching) return;
    watching = true;
    shelf.watch(async () => {
      // Snapshot the open frames before listing. A newly taken photo may arrive during the read.
      const images = Array.from(doc.querySelectorAll("image[data-framed-photo]"));
      if (!images.length) return;
      try {
        const items = await shelf.items();
        for (const image of images) {
          const photo = framed.get(image);
          if (!photo || items.some(row => row.key === photo.key && row.id === photo.id)) continue;
          framed.delete(image);
          const url = image.getAttribute("href");
          image.setAttribute("display", "none");
          image.removeAttribute("href");
          image.removeAttribute("data-framed-photo");
          if (url) doc.defaultView.URL.revokeObjectURL(url);
        }
      } catch (error) {
        say("The framed photos could not be checked: " + error.message);
      }
    });
  }
  doc.addEventListener("babyz-frame-inset", async ({detail: {image, photo, width, height}}) => {
    framed.set(image, photo);
    let bitmap;
    try {
      const shelf = await getGallery();
      watchFrames(shelf);
      image.setAttribute("data-framed-photo", "");
      const item = (await shelf.items()).find(row => row.key === photo.key && row.id === photo.id);
      if (!canFramePhoto(item) || !framed.has(image)) return;
      if (item.format === "bmp") bitmap = await galleryBitmap(doc, shelf, item);
      const pixels = bitmap ?? await shelf.pixels(item);
      const canvas = doc.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d"), data = ctx.createImageData(width, height);
      const colors = doc.getElementById("babyz-photo-palette").dataset.palette.split(",");
      const matte = [40, 96].map(index => {
        const rgb = parseInt(colors[index].slice(1), 16);
        return [rgb >> 16, rgb >> 8 & 255, rgb & 255, 255];
      });
      const [x, y, w, h] = framePlace(pixels.width, pixels.height, width, height);
      for (let row = 0; row < height; row++) {
        for (let col = 0; col < width; col++) {
          const u = col - x, v = row - y, at = (row * width + col) * 4;
          if (u >= 0 && u < w && v >= 0 && v < h) {
            if (bitmap) continue;
            const src = (Math.floor(v * pixels.height / h) * pixels.width + Math.floor(u * pixels.width / w)) * 4;
            data.data.set(pixels.rgba.subarray(src, src + 4), at);
          } else {
            data.data.set(matte[u >= -3 && u < w + 3 && v >= -3 && v < h + 3 ? 1 : 0], at);
          }
        }
      }
      ctx.putImageData(data, 0, 0);
      if (bitmap) {
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(bitmap, x, y, w, h);
      }
      // Hosted pages permit blob: pictures. Keep the URL live so another photo of the room
      // can draw this one too, until the frame leaves the room or the document closes.
      const blob = await new Promise(resolve => canvas.toBlob(resolve));
      if (!image.isConnected || !framed.has(image)) return;
      if (!blob) throw new Error("Unable to draw the picture.");
      const url = doc.defaultView.URL.createObjectURL(blob);
      image.setAttribute("href", url);
      image.removeAttribute("display");
    } catch (error) {
      if (image.isConnected && framed.has(image)) {
        say("The framed photo could not be shown: " + error.message);
      }
    } finally {
      bitmap?.close?.();
    }
  });
  // The kind the camera button takes, the kind of the dialog's default button, the baby photographed last, and the
  // photo the dialog shows.
  let kept = PHOTO_KINDS.another, chosen = PHOTO_KINDS.another, last = null, photo = null, busy = false;
  let parts = null;

  // MyGetSaveFileName (0x503da9) suggests a BabyPix name and still asks when
  // all the automatic names are taken.
  function nextBitmapName(items = []) {
    const names = new Set(downloads);
    for (const item of items) names.add(String(item.name).toLowerCase().replace(/\.[^.]*$/, ""));
    let number = 0;
    while (names.has(BABYZ_PHOTO_PREFIX + number)) number++;
    return BABYZ_PHOTO_PREFIX + number + ".bmp";
  }
  async function galleryItems() {
    try {
      if (canSave && await babyzGalleryExists(indexedDB)) return await (await getGallery()).items();
    } catch {
      // The gallery only helps suggest a filename. The preview already has every pixel.
    }
    return [];
  }

  async function save() {
    const {encodePhotoRgbPng} = await ready();
    const {canvas, room} = photo;
    const {width, height} = canvas;
    const rgb = rgbOf(canvas.getContext("2d").getImageData(0, 0, width, height).data);
    return (await getGallery()).save(encodePhotoRgbPng({width, height, rgb}), {room});
  }
  function close() {
    parts?.dialog.close();
    photo = null;
  }
  function show(count, settings) {
    parts ??= dialogParts(settings);
    const {width, height} = photo.canvas;
    parts.note.textContent = photoNote(width, height);
    const preview = parts.photo.getContext("2d");
    preview.clearRect(0, 0, parts.photo.width, parts.photo.height);
    preview.imageSmoothingEnabled = false;
    preview.drawImage(photo.canvas, ...previewPlace(width, height, parts.photo.width, parts.photo.height));
    const enabled = takeButtons(count);
    for (const name of ["another", "other", "all"]) parts[name].disabled = !enabled[name];
    parts.backgroundBox.checked = settings.background;
    // Retaking a photo keeps the pending Auto Save choice until the player saves or cancels.
    if (!parts.dialog.open) {
      parts.autoSaveBox.checked = canSave && settings.autoSave;
      parts.dialog.show();
    }
    parts.fit();
  }
  function dialogParts(settings) {
    const made = photoDialog(doc, book, download, canSave);
    const takes = {another: PHOTO_KINDS.another, other: PHOTO_KINDS.other, all: PHOTO_KINDS.all};
    for (const [name, kind] of Object.entries(takes)) {
      made[name].addEventListener("click", () => {
        if (busy) return;
        // A take button becomes the default button and keeps its kind for the camera button (VA 0x504189).
        chosen = kind;
        kept = keptKind(kind);
        return take(kind);
      });
    }
    // The background box applies to the next photo at once (control 0x41f).
    made.backgroundBox.addEventListener("change", () => settings.setBackground(made.backgroundBox.checked));
    async function keepPhoto(framed) {
      if (!photo || busy) return;
      // Both Save and Put in new picture frame keep the two checkboxes (0x504189, 0x503f44).
      settings.setBackground(made.backgroundBox.checked);
      settings.setAutoSave(made.autoSaveBox.checked);
      busy = true;
      try {
        const scene = framed && frameScene(doc);
        const saved = await save();
        if (!saved) return say(saveFull(BABYZ_PHOTO_LIMIT));
        close();
        if (framed) {
          // Saving is asynchronous. The player chose a room when pressing the frame button.
          if (!scene || scene !== frameScene(doc)) {
            return say("The room changed. No frame was placed. The Picture Gallery kept " + saved.name + ".");
          }
          const warning = frameGalleryPhoto(doc, scene, saved);
          if (warning) return say(warning);
        }
        say(`The photo is kept in the Picture Gallery as ${saved.name}.`);
      } catch (error) {
        say("The photo could not be kept: " + error.message);
      } finally {
        busy = false;
      }
    }
    made.help.addEventListener("click", () => { if (!busy) made.topic.showModal(); });
    made.bitmap?.addEventListener("click", async () => {
      if (!photo || busy) return;
      busy = true;
      try {
        const {canvas} = photo, {width, height} = canvas;
        const rgba = canvas.getContext("2d").getImageData(0, 0, width, height).data;
        const colors = doc.getElementById("babyz-photo-palette")?.dataset.palette;
        const bytes = await cameraBitmap({width, height, rgba}, colors, load);
        const name = await saveBitmapAs(doc, bytes, download, {caption: "Select Photo Destination",
          suggested: nextBitmapName(), updated: galleryItems().then(nextBitmapName)});
        if (!name) return;
        downloads.add(name.slice(0, -4).toLowerCase());
        settings.setBackground(made.backgroundBox.checked);
        if (canSave) settings.setAutoSave(made.autoSaveBox.checked);
        close();
        say("Requested a download of " + name + ".");
      } catch (error) {
        say("The bitmap could not be prepared. " + error.message);
      } finally {
        busy = false;
      }
    });
    made.save.addEventListener("click", () => keepPhoto(false));
    made.frame.addEventListener("click", () => keepPhoto(true));
    // Keep the preview in place while the player chooses books. Cancel in the
    // chooser returns to the same snapshot. A camera press cannot replace it.
    made.book.addEventListener("click", async () => {
      if (!photo || busy || !book) return;
      busy = true;
      try {
        await book.putPhoto(async () => {
          const saved = await save();
          if (!saved) say(saveFull(BABYZ_PHOTO_LIMIT));
          else close();
          return saved;
        }, photo.adoptions);
      } catch (error) {
        say("The photo could not be kept: " + error.message);
      } finally {
        busy = false;
      }
    });
    made.cancel.addEventListener("click", () => { if (!busy) close(); });
    made.closeBox?.addEventListener("click", () => { if (!busy) close(); });
    made.dialog.addEventListener("keydown", event => {
      if (!busy && event.key === "Escape") close();
    });
    return made;
  }
  async function take(kind) {
    if (busy || parts?.topic.open) return;
    busy = true;
    try {
      const {settings} = await ready();
      const section = doc.querySelector("section.house-room:not([hidden])");
      const scene = section?.querySelector(".scene");
      const shot = scene && capture(doc, scene, size, {background: settings.background, kind, last});
      if (!shot) return say(NO_BABY);
      last = subjectKey(shot.subject);
      doc.dispatchEvent(new CustomEvent("babyz-camera-shutter"));
      photo = {canvas: await shot.canvas, room: section.dataset.room, adoptions: shot.adoptions};
      if (canSave && settings.autoSave) {
        // Auto Save keeps the photo under the next free name and opens no dialog; with every name taken it warns and
        // opens the dialog (VA 0x505de2).
        try {
          if (await save()) return close();
          say(autoSaveFull(BABYZ_PHOTO_LIMIT));
        } catch (error) {
          say("Auto Save could not keep this photo. " + error.message);
        }
      }
      show(shot.count, settings);
    } catch (error) {
      say("The photo could not be taken: " + error.message);
    } finally {
      busy = false;
    }
  }

  // A camera press while the dialog is open presses its default button (PetzApp::HandleShlRequest_Photo,
  // VA 0x50e390), otherwise it takes the kind the take buttons kept.
  const press = () => take(parts?.dialog.open ? chosen : kept);
  doc.addEventListener("babyz-house-camera-press", press);
  // PetzApp::DoWM_KEYDOWN (VA 0x50dbf8) lets Space take a photo without a free hand. Leave focused
  // controls and keyboard toys their own Space, and don't fill the gallery with key repeats under Auto Save.
  doc.addEventListener("keydown", event => {
    const matched = doc.babyzKeybinds ? doc.babyzKeybinds.matches("photo", event) : event.key === " ";
    if (!matched || event.defaultPrevented || event.isComposing || event.ctrlKey || event.altKey ||
        event.metaKey || event.shiftKey || event.target !== doc.body || doc.body.isContentEditable ||
        controls.hidden || button.hidden ||
        doc.querySelector("dialog[open]:not(#babyz-camera), [aria-modal='true'], :popover-open, #house-nav:not([hidden])")) return;
    event.preventDefault();
    if (!event.repeat) return press();
  });
  // With Auto Save on, the camera opens no dialog. General Options or the
  // standalone gallery control can turn it off again.
  const opener = doc.getElementById("babyz-photos-open");
  if (opener && canSave) {
    const label = doc.createElement("label"), box = doc.createElement("input");
    box.type = "checkbox";
    box.id = "babyz-auto-save";
    box.disabled = true;
    label.append(box, " Auto Save Photos");
    const form = doc.getElementById("house-options-form");
    if (form) doc.getElementById("house-options-camera").append(label);
    else (doc.getElementById("babyz-book-open") ?? opener).after(label);
    ready().then(({settings}) => {
      box.checked = settings.autoSave;
      box.disabled = false;
      let openingAutoSave = settings.autoSave;
      const refresh = () => { box.checked = settings.autoSave; };
      const save = () => settings.setAutoSave(box.checked);
      settings.subscribe(refresh);
      box.addEventListener("change", save);
      if (form) {
        form.addEventListener("babyz-options-open", () => {
          openingAutoSave = settings.autoSave;
          refresh();
        });
        form.addEventListener("babyz-options-cancel", () => {
          if (settings.autoSave !== openingAutoSave) settings.setAutoSave(openingAutoSave);
          refresh();
        });
        form.addEventListener("submit", save);
      }
    }, () => {});
  }
  button.hidden = false;
  return {take};
}
