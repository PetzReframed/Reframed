function pictureHeaderError(header) {
  const unreadable = "This picture could not be read as a Windows BMP.";
  if (header.byteLength < 54) return unreadable;
  const view = new DataView(header);
  if (view.getUint16(0) !== 0x424d || view.getUint32(14, true) < 40 ||
      view.getInt32(18, true) <= 0 || view.getInt32(22, true) === 0) return unreadable;
  if (view.getUint32(30, true) !== 0) return "Choose an uncompressed BMP for this frame.";
  if (view.getUint16(26, true) !== 1 || view.getUint16(28, true) !== 8)
    return "Choose an indexed 8-bit BMP for this frame.";
  // The picture preflight checks compression and depth before the DIB reader
  // dispatches on biSize. Extended Windows headers reach its failure branch.
  if (view.getUint32(14, true) !== 40) return "Choose a BMP with a 40-byte Windows bitmap header.";
  return "";
}

export function indexedPictureHeader(header) {
  return !pictureHeaderError(header);
}

export function pictureRect(width, height, sourceWidth, sourceHeight) {
  let w = sourceWidth;
  let h = sourceHeight;
  if (w > width || h > height) {
    const innerWidth = Math.max(0, width - 12);
    const innerHeight = Math.max(0, height - 12);
    if (innerHeight * w > innerWidth * h) {
      h = Math.floor(h * innerWidth / w);
      w = innerWidth;
    } else {
      w = Math.floor(w * innerHeight / h);
      h = innerHeight;
    }
  }
  return [Math.floor(width / 2) - Math.floor(w / 2),
    Math.floor(height / 2) - Math.floor(h / 2), w, h];
}

async function readInset(url) {
  const image = new Image();
  const bytes = Uint8Array.from(atob(url.slice("data:image/png;base64,".length)), c => c.charCodeAt(0));
  const objectUrl = URL.createObjectURL(new Blob([bytes], {type: "image/png"}));
  try {
    image.src = objectUrl;
    await image.decode();
    return image;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function pictureWithRoomPalette(file, header, palette) {
  const view = new DataView(header);
  if (view.getUint32(14, true) !== 40 || palette.length !== 256) return file;
  const count = view.getUint32(46, true) || 256;
  const end = 54 + count * 4;
  if (count > 256 || end > view.getUint32(10, true) || end > file.size) throw new Error("Invalid BMP palette");
  const entries = new Uint8Array(await file.slice(54, end).arrayBuffer());
  const room = palette.map(color => Number.parseInt(color.slice(1), 16));
  const bucket = rgb => rgb & 0xf0f0f0;
  const overrides = new Map();
  // CreateITable gives these system colors the last word for their 12-bit buckets.
  for (let i = 0; i < 20; i++) {
    const index = i < 10 ? i : 238 + i - 10;
    overrides.set(bucket(room[index]), index);
  }
  for (let index = 0; index < count; index++) {
    const at = index * 4;
    const rgb = entries[at + 2] * 65536 + entries[at + 1] * 256 + entries[at];
    if (index > 0 && index < 255 && rgb === room[index]) continue;
    const key = bucket(rgb);
    let nearest = overrides.get(key);
    if (nearest === undefined) {
      const center = key | (key >>> 4);
      let best = Infinity;
      for (let i = 1; i < 255; i++) {
        const distance = ((room[i] >>> 16) - (center >>> 16)) ** 2 +
          (((room[i] >>> 8) & 255) - ((center >>> 8) & 255)) ** 2 +
          ((room[i] & 255) - (center & 255)) ** 2;
        if (distance < best) {
          best = distance;
          nearest = i;
        }
      }
    }
    const color = room[nearest];
    entries[at] = color & 255;
    entries[at + 1] = (color >>> 8) & 255;
    entries[at + 2] = color >>> 16;
  }
  return new Blob([file.slice(0, 54), entries, file.slice(end)], {type: "image/bmp"});
}

export function bindPictureFrame(document, decode = createImageBitmap, getStorage = () => window.localStorage,
                                 decodeInset = readInset, suffix = "") {
  const choose = document.getElementById("choose-picture" + suffix);
  const input = document.getElementById("picture-file" + suffix);
  const canvas = document.getElementById("chosen-picture" + suffix);
  const status = document.getElementById("picture-status" + suffix);
  const key = canvas.dataset.storageKey;
  const frame = document.getElementById("red-picture-frame" + suffix);
  const image = frame?.querySelector("[data-picture-inset]");
  function display(restored) {
    const url = image || (key && !restored) ? canvas.toDataURL("image/png") : null;
    if (image) {
      // The moving frame holds the picture in its own coordinates. The canvas still encodes the saved PNG.
      image.setAttribute("href", url);
      image.removeAttribute("display");
    } else canvas.hidden = false;
    if (key && !restored) {
      try {
        getStorage().setItem(key, url);
      } catch {
        // A storage quota or file-origin restriction preserves the current visit's picture.
        return false;
      }
    }
  }
  const read = key && (() => getStorage().getItem(key));
  return bindPicker({document, frame, choose, input, canvas, status, display, read}, decode, decodeInset);
}

// Each closet or camera copy has its own file selection and keeps the inset in its movable toy record.
// The controls stay with the frame even if the travelling chest carries it to another room.
export function bindPictureCopy(document, {frame, width, height, picture, show},
                                decode = createImageBitmap, decodeInset = readInset) {
  const tools = document.importNode(document.getElementById("picture-tools").content, true);
  const input = tools.querySelector("input"), canvas = tools.querySelector("canvas");
  const palette = canvas.dataset.palette.split(",");
  canvas.width = width;
  canvas.height = height;
  canvas.dataset.mat = palette[40];
  canvas.dataset.border = palette[96];
  const read = picture && (() => picture);
  const display = restored => show(canvas.toDataURL("image/png"), restored);
  return bindPicker({document, frame, input, canvas, status: document.getElementById("baby-touch"), display, read},
                    decode, decodeInset);
}

function bindPicker({document, frame, choose, input, canvas, status, display, read}, decode, decodeInset) {
  let selection = 0, shown = false, fileScene;
  // A copy's hidden input belongs in the document only while its file dialog is open.
  const temporary = input.isConnected === false;
  if (temporary) input.addEventListener("cancel", () => input.remove());
  function available(scene) {
    return frame?.isConnected !== false && frame?.closest(".scene") === scene &&
      !scene?.closest?.("section.house-room")?.hidden && !scene?.dataset.heldToy &&
      !scene?.querySelector('[data-held="true"]') && frame?.dataset?.chestSlot === undefined &&
      frame?.ownerSVGElement?.getAttribute("display") !== "none";
  }
  function choosePicture() {
    const scene = frame?.closest(".scene");
    if (!available(scene)) return;
    // Select a Picture starts in BabyPix (0x522319). The hosted house can
    // offer the gallery here. Standalone rooms retain the direct file picker.
    const detail = {available: () => available(scene)};
    document.dispatchEvent?.(new CustomEvent("babyz-select-picture", {detail}));
    if ("choice" in detail) return detail.choice && select(detail.choice, scene);
    fileScene = scene;
    if (temporary) input.ownerDocument.body.append(input);
    input.click();
  }
  // Right tap is still a primary press to the movable toy. Catch it before a drag
  // starts, then wait for release so cancellation never opens the file picker.
  let rightTap;
  frame?.addEventListener("pointerdown", event => {
    if (!event.isPrimary) return;
    rightTap = null;
    if (!event.babyzRightTap) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    const scene = frame.closest(".scene");
    rightTap = {id: event.pointerId, scene: available(scene) ? scene : null};
    if (rightTap.scene) frame.setPointerCapture(event.pointerId);
  }, true);
  function finishTap(event) {
    if (!rightTap?.scene || event.pointerId !== rightTap.id) return;
    const {scene} = rightTap;
    rightTap.scene = null;
    if (event.type === "pointerup" && frame.closest(".scene") === scene) return choosePicture();
  }
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) frame?.addEventListener(type, finishTap);
  // Sprite_Pict::RunClicksClicked opens the chooser on a right press (VA 0x64053f, 0x6a2de2).
  frame?.addEventListener("contextmenu", event => {
    event.preventDefault();
    // A long touch can also send this event before or after its release.
    if (!rightTap || event.pointerType === "mouse" || event.pointerId === -1) return choosePicture();
  });
  choose?.addEventListener("click", choosePicture);
  input.addEventListener("change", () => {
    const file = input.files[0];
    if (temporary) input.remove();
    if (!file) return;
    input.value = "";
    return select({file}, fileScene ?? frame?.closest(".scene"));
  });
  function report(text) {
    if (status) status.textContent = text;
    if (text && status?.closest?.("[hidden]")) {
      document.dispatchEvent?.(new CustomEvent("babyz-picture-error", {detail: text}));
    }
  }
  async function select(choice, scene) {
    const request = ++selection;
    let bitmap;
    try {
      const picked = await choice;
      if (!picked) return;
      const {file} = picked;
      if (file) {
        const header = await file.slice(0, 54).arrayBuffer();
        const reason = pictureHeaderError(header);
        if (reason) {
          if (request === selection) report(reason);
          return;
        }
        const palette = canvas.dataset.palette;
        bitmap = await decode(palette ? await pictureWithRoomPalette(file, header, palette.split(",")) : file);
      } else {
        bitmap = picked.bitmap;
      }
      if (request !== selection) return;
      if (!available(scene)) {
        report("The frame is no longer available here. Choose the picture again.");
        return;
      }
      const [x, y, w, h] = pictureRect(canvas.width, canvas.height, bitmap.width, bitmap.height);
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = canvas.dataset.mat;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = canvas.dataset.border;
      ctx.fillRect(x - 3, y - 3, w + 6, h + 6);
      ctx.imageSmoothingEnabled = false;
      if (w && h) ctx.drawImage(bitmap, x, y, w, h);
      const saved = display(false);
      shown = true;
      report(saved === false ? "The picture is showing, but could not be saved. Try again before leaving." : "");
    } catch {
      if (request === selection) report("The picture could not be read. Choose another BMP.");
    } finally {
      bitmap?.close?.();
    }
  }
  if (read) return restore();

  async function restore() {
    try {
      const url = read();
      if (!url?.startsWith("data:image/png;base64,")) return;
      const inset = await decodeInset(url);
      if (shown || inset.width !== canvas.width || inset.height !== canvas.height) return;
      canvas.getContext("2d").drawImage(inset, 0, 0);
      display(true);
    } catch {
      // A missing or unreadable override leaves the original stock picture visible.
    }
  }
}

if (typeof document !== "undefined") {
  document.addEventListener("babyz-picture-frame", event => bindPictureCopy(document, event.detail));
  for (const button of document.querySelectorAll("button[data-picture-frame], #choose-picture")) {
    bindPictureFrame(document, undefined, undefined, undefined, button.dataset.pictureFrame ?? "");
  }
}
