import { PET_INSPECTION_MAX_BYTES } from "../pet-save.js";
import { playerPackage } from "./package.js";
import { play } from "./player.js";

const byId = id => document.getElementById(id);
const drop = byId("drop"), status = byId("status"), result = byId("result");
const copy = byId("copy"), download = byId("download"), code = document.querySelector("textarea");
const details = document.querySelector("details");
const size = () => Number(document.querySelector('input[name="size"]:checked').value);
const progress = { idle: "Standing", walk: "Walking", pet: "Petting", play: "Playing", drink: "Drinking" };
let task, rendered, dispose, wallpaper, output, revision = 0;

function message(text, error = false) {
  status.textContent = text;
  status.classList.toggle("error", error);
}
function updateExport() {
  byId("dimensions").textContent = size() + " × " + size();
  output = dispose ? playerPackage(rendered, wallpaper, size()) : null;
  copy.disabled = download.disabled = details.hidden = !output;
  result.textContent = output ? Math.ceil(output.block.length / 1024) + " KB" : "";
  if (!output) details.open = false;
  code.value = details.open ? output.block : "";
}
function resetPreview() {
  revision++;
  dispose?.();
  dispose = null;
  byId("notice").hidden = true;
  updateExport();
  byId("empty").hidden = false;
}
async function preview() {
  if (!rendered) return;
  resetPreview();
  const id = revision;
  const host = document.createElement("div");
  const stop = await play(host, { ...rendered, wallpaper });
  if (id !== revision) return stop();
  byId("empty").hidden = true;
  byId("player").replaceChildren(host);
  dispose = () => { stop(); host.remove(); };
  if (rendered.approximate) {
    byId("notice").textContent = "A custom breed or texture was unavailable. Check the substitute colors and markings in the preview.";
    byId("notice").hidden = false;
  }
  updateExport();
}
function selectPet(file) {
  if (!file) return;
  task?.terminate();
  task = null;
  rendered = null;
  resetPreview();
  byId("filename").textContent = file.name;
  if (!/\.pet$/i.test(file.name) || !file.size || file.size > PET_INSPECTION_MAX_BYTES) {
    return message("Choose a .pet file up to 16 MB.", true);
  }
  message("Loading game resources…");
  const worker = new Worker(new URL("./draw-worker.js", import.meta.url), { type: "module" });
  task = worker;
  worker.onerror = () => {
    if (worker !== task) return;
    worker.terminate();
    message("Couldn’t start the renderer. Reload this page and try again.", true);
  };
  worker.onmessage = ({ data: { action, media, error } }) => {
    if (worker !== task) return;
    if (action) return message("Drawing your pet · " + progress[action]);
    worker.terminate();
    if (error) return message(error, true);
    rendered = media;
    preview().catch(() => message("Couldn’t open the preview in this browser.", true));
  };
  worker.postMessage(file);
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
document.querySelector("fieldset").onchange = updateExport;

// Bake a square copy so the export never includes the source file's metadata.
byId("photo").onchange = async event => {
  const file = event.target.files[0];
  if (!file) return;
  const note = byId("photo-status");
  event.target.value = "";
  if (!["image/png", "image/jpeg", "image/webp"].includes(file.type) || file.size > 16 * 1024 * 1024) {
    note.textContent = "Choose a JPEG, PNG or WebP up to 16 MB.";
    return;
  }
  event.target.disabled = byId("clear").disabled = true;
  try {
    const bitmap = await createImageBitmap(file);
    const side = Math.min(bitmap.width, bitmap.height);
    const canvas = Object.assign(document.createElement("canvas"), { width: 800, height: 800 });
    canvas.getContext("2d").drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2,
      side, side, 0, 0, 800, 800);
    bitmap.close();
    wallpaper = canvas.toDataURL(file.type === "image/png" ? "image/png" : "image/jpeg", 0.9);
    byId("clear").hidden = false;
    note.textContent = "Photo cropped to a square. It will be included in your player.";
    await preview();
  } catch {
    note.textContent = "Couldn’t open that picture. Try another photo.";
  } finally {
    event.target.disabled = byId("clear").disabled = false;
  }
};
byId("clear").onclick = async () => {
  wallpaper = null;
  byId("clear").hidden = true;
  byId("photo-status").textContent = "";
  await preview();
};
details.ontoggle = () => { code.value = details.open && output ? output.block : ""; };
copy.onclick = async () => {
  const current = output;
  try {
    await navigator.clipboard.writeText(current.block);
    if (output === current) result.textContent = "HTML copied";
  } catch {
    if (output !== current) return;
    details.open = true;
    code.value = output.block;
    code.select();
    result.textContent = "Copy the selected HTML below.";
  }
};
download.onclick = () => {
  const link = document.createElement("a");
  link.download = "petz-player.html";
  link.href = URL.createObjectURL(new Blob([output.html], { type: "text/html;charset=utf-8" }));
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
};
updateExport();
