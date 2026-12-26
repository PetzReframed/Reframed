import { PET_INSPECTION_MAX_BYTES } from "../pet-save.js";
import { suppressBrowserContextMenu } from "../../shared/browser-game-page.js";
import { playerPackage } from "./package.js";
suppressBrowserContextMenu(window);
import { play } from "./player.js";
import { createPlayerFrame, frameHeight, playerDesign, websiteLink } from "./frame.js";

const byId = id => document.getElementById(id);
const windowBox = document.querySelector("main");
const drop = byId("drop"), status = byId("status"), result = byId("result");
const copy = byId("copy"), download = byId("download"), code = document.querySelector("textarea");
const details = byId("embed");
const size = () => Number(document.querySelector('input[name="size"]:checked').value);
const petting = byId("petting"), pickup = byId("pickup");
const toyOptions = [...byId("toys").querySelectorAll("input")];
const stage = byId("stage"), frame = createPlayerFrame(stage);
frame.pen.append(status, byId("player"));
const background = byId("background"), tiles = byId("wallpaper"), note = byId("photo-status");
const linkMode = byId("linkMode"), linkUrl = byId("linkUrl");
const automaticColors = new Set(["right", "text", "outline"]);
const lettering = byId("lettering");
const designFields = document.querySelectorAll("#design input:not([type=file]), #design select:not(#wallpaper), #lettering input, #lettering select");
for (const select of [byId("nameSize"), byId("creditSize")]) {
  for (let px = 8; px <= 36; px++) select.add(new Option(px + " px", px));
  select.value = playerDesign()[select.id];
}
let pet, timer, task, rendered, player, photo, wallpapers, loading, output, exportTimer, revision = 0;

function message(text, error = false) {
  status.textContent = text;
  status.classList.toggle("error", error);
}
function selectedMedia() {
  const toys = toyOptions.map(input => input.checked ? rendered.toys[input.value] : null);
  return { ...rendered, petting: petting.checked, pickup: pickup.checked, toys,
    chew: toys[3] || toys[8] ? rendered.chew : null };
}
function updateFrame() {
  const fields = Object.fromEntries(Array.from(designFields, field => [field.id,
    field.type === "checkbox" ? field.checked : field.hasAttribute("data-number") ? Number(field.value) : field.value]));
  const custom = linkMode.value === "custom";
  const address = linkUrl.value.trim();
  const link = custom ? websiteLink(address) : linkMode.value;
  const invalid = custom && !link;
  linkUrl.hidden = !custom;
  linkUrl.required = custom;
  linkUrl.setAttribute("aria-invalid", String(invalid));
  const hint = byId("linkHint");
  hint.hidden = byId("exportLinkError").hidden = !invalid;
  if (invalid) {
    const error = address ? "Enter a valid address starting with https:// or http://." :
      "Enter a website address to use Custom site.";
    if (hint.textContent !== error) hint.textContent = error;
  }
  const design = playerDesign({ ...fields, link });
  const pixels = size();
  const height = frameHeight(design.frame, pixels);
  byId("dimensions").textContent = pixels + " × " + height;
  windowBox.style.setProperty("--window-width", Math.max(840, pixels + 436) + "px");
  stage.style.maxWidth = pixels + "px";
  stage.classList.toggle("transparent", design.background === "clear");
  byId("bar-colors").hidden = !["95", "98"].includes(design.frame);
  byId("caption-colors").hidden = !design.caption && height === pixels;
  byId("caption").placeholder = height === pixels ? "Optional" : "Petz Player";
  byId("labelOutline").disabled = design.stroke === 0;
  byId("picture").hidden = design.background !== "photo";
  byId("color").hidden = design.background !== "solid";
  if (["tile", "daily"].includes(design.background) && !wallpapers) {
    note.textContent = "Loading wallpapers…";
    if (!loading) loadWallpapers();
  }
  tiles.hidden = design.background !== "tile" || !wallpapers;
  const wallpaper = design.background === "photo" ? photo : design.background === "tile" ? wallpapers?.[tiles.selectedIndex] :
    design.background === "daily" ? wallpapers : null;
  frame.update(design, wallpaper, pixels);
  player?.setPauseVisible(design.showPause);
  return { design, wallpaper, pixels, ready: !invalid && !background.disabled && wallpaper !== undefined };
}
function updateExport() {
  clearTimeout(exportTimer);
  exportTimer = null;
  const { design, wallpaper, pixels, ready } = updateFrame();
  output = player && ready ? playerPackage(selectedMedia(), wallpaper, pixels, design) : null;
  copy.disabled = download.disabled = details.hidden = !output;
  byId("hint").hidden = !player;
  result.textContent = output ? Math.ceil(output.block.length / 1024) + " KB" : "";
  if (!output) details.open = false;
  code.value = details.open ? output.block : "";
}
function resetPreview() {
  revision++;
  player?.dispose();
  player = null;
  byId("player").replaceChildren();
  byId("notice").hidden = true;
  updateExport();
  status.hidden = false;
}
async function preview() {
  if (!rendered) return;
  resetPreview();
  message("Opening preview…");
  const id = revision;
  const host = document.createElement("div");
  const previewPlayer = await play(host, selectedMedia(), frame);
  if (id !== revision) return previewPlayer.dispose();
  status.hidden = true;
  byId("player").replaceChildren(host);
  player = previewPlayer;
  if (rendered.notices.length) {
    byId("notice").textContent = rendered.notices.join(" ");
    byId("notice").hidden = false;
  }
  updateExport();
}
function refreshPreview() {
  preview().catch(() => message("The preview didn’t load. Try reloading the page.", true));
}
function rebuild() {
  if (!pet) return;
  clearTimeout(timer);
  task?.terminate();
  task = null;
  rendered = null;
  resetPreview();
  if (!/\.pet$/i.test(pet.name)) return message("Choose a file ending in .pet.", true);
  if (!pet.size) return message("This file is empty. Choose another .pet file.", true);
  if (pet.size > PET_INSPECTION_MAX_BYTES) return message("Choose a .pet file no larger than 16 MB.", true);
  message("Loading your pet…");
  timer = setTimeout(draw, 300);
}
function draw() {
  const worker = new Worker(new URL("./draw-worker.js", import.meta.url), { type: "module" });
  task = worker;
  worker.onerror = () => {
    if (worker !== task) return;
    worker.terminate();
    message("The preview didn’t start. Try reloading the page.", true);
  };
  const selection = { file: pet, options: {
    breed: byId("breed").files[0], palette: byId("palette").files[0], textures: [...byId("textures").files],
    texturedIrises: byId("irises").checked, enableTransparency: byId("transparent").checked,
  } };
  worker.onmessage = ({ data: { request, drawing, media, error } }) => {
    if (worker !== task) return request?.close();
    if (request) {
      request.postMessage(selection);
      request.close();
      return;
    }
    if (drawing) return message("Loading animations…");
    worker.terminate();
    task = null;
    if (error) return message(error, true);
    rendered = media;
    refreshPreview();
  };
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
byId("size").onchange = updateExport;
function updateHints() {
  byId("petting-hint").hidden = !petting.checked;
  byId("pickup-hint").hidden = !pickup.checked;
  byId("toy-hint").hidden = !toyOptions.some(input => input.checked);
  byId("milk-hint").hidden = !toyOptions[2].checked;
  byId("disk-hint").hidden = !toyOptions[6].checked;
}
byId("interactions").onchange = byId("toys").onchange = () => {
  updateHints();
  refreshPreview();
};

const hex = byId("hex"), resetHex = byId("reset-hex");
const hexRows = [...hex.querySelectorAll(".file")].map(row => {
  const input = row.querySelector("input"), label = row.querySelector("span"), remove = row.querySelector("button");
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

// Decode the Playpen tiles off the animation thread, only on first use.
function loadWallpapers() {
  const worker = new Worker(new URL("./wallpapers.js", import.meta.url), { type: "module" });
  loading = true;
  function finish(rows) {
    worker.terminate();
    loading = false;
    const active = ["tile", "daily"].includes(background.value);
    if (rows.length) {
      tiles.replaceChildren(...rows.map(row => new Option(row.name, row.name)));
      tiles.value = "Paw Print";
      if (tiles.selectedIndex < 0) tiles.selectedIndex = 0;
      wallpapers = rows.map(row => row.image);
      if (active) note.textContent = "";
    } else if (active) {
      note.textContent = "Couldn’t load the wallpapers. Choose another background or try again.";
      background.value = "sky";
    }
    if (active) updateExport();
  }
  worker.onmessage = event => finish(event.data);
  worker.onerror = () => finish([]);
}
lettering.oninput = byId("design").oninput = event => {
  if (!["color", "text", "url"].includes(event.target.type)) return;
  if (event.target === linkUrl && !websiteLink(linkUrl.value.trim())) return updateExport();
  updateFrame();
  // Rebuilding a large HTML block on every keystroke can stall the animation.
  clearTimeout(exportTimer);
  exportTimer = setTimeout(updateExport, 150);
};
lettering.onchange = byId("design").onchange = event => {
  if (event.target === background) note.textContent = "";
  if (event.target.type === "color") automaticColors.delete(event.target.id);
  if (event.target.id === "frame") {
    const defaults = playerDesign({ frame: event.target.value });
    for (const id of automaticColors) byId(id).value = defaults[id];
  }
  updateExport();
};

// Bake a square copy so the export never includes the source file's metadata.
byId("photo").onchange = async event => {
  const file = event.target.files[0];
  if (!file) return;
  event.target.value = "";
  if (!["image/png", "image/jpeg", "image/webp"].includes(file.type) || file.size > 16 * 1024 * 1024) {
    note.textContent = "Choose a JPEG, PNG or WebP picture no larger than 16 MB.";
    return;
  }
  event.target.disabled = byId("clear").disabled = background.disabled = true;
  try {
    const bitmap = await createImageBitmap(file);
    const side = Math.min(bitmap.width, bitmap.height);
    const canvas = Object.assign(document.createElement("canvas"), { width: 800, height: 800 });
    canvas.getContext("2d").drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2,
      side, side, 0, 0, 800, 800);
    const cropped = bitmap.width !== bitmap.height;
    bitmap.close();
    photo = canvas.toDataURL(file.type === "image/png" ? "image/png" : "image/jpeg", 0.9);
    byId("clear").hidden = false;
    note.textContent = cropped ? "Cropped to a square." : "";
  } catch {
    note.textContent = "Couldn’t open that picture. Try another one.";
  } finally {
    event.target.disabled = byId("clear").disabled = background.disabled = false;
    updateExport();
  }
};
byId("clear").onclick = () => {
  photo = undefined;
  background.value = "sky";
  byId("clear").hidden = true;
  note.textContent = "";
  updateExport();
};
details.ontoggle = () => {
  if (exportTimer) updateExport();
  else code.value = details.open && output ? output.block : "";
};
copy.onclick = async () => {
  if (exportTimer) updateExport();
  const current = output;
  try {
    await navigator.clipboard.writeText(current.block);
    if (output === current) result.textContent = "HTML copied";
  } catch {
    if (output !== current) return;
    details.open = true;
    code.value = output.block;
    code.select();
    result.textContent = "Copy the highlighted code below.";
  }
};
download.onclick = () => {
  if (exportTimer) updateExport();
  const link = document.createElement("a");
  link.download = "petz-player.html";
  link.href = URL.createObjectURL(new Blob([output.html], { type: "text/html;charset=utf-8" }));
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
};
updateHints();
updateExport();
