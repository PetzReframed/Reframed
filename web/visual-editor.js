import { inspectLnzFields, changeLnzNumber } from "./lnz-fields.js";
import { loadIndividualModel, individualRenderer } from "./individual-model.js";
import { projectModel } from "./renderer.js";

const $ = id => document.getElementById(`visual-${id}`);
const shapes = [
  ["head", "Head size", "head enlargement", 0, 25, 200],
  ["ears", "Ear length", "ear extension", 0, 25, 200],
  ["feet", "Paw size", "feet enlargement", 0, 25, 200],
  ["front-legs", "Front leg extension", "leg extension", 0, -50, 100],
  ["hind-legs", "Hind leg extension", "leg extension", 1, -50, 100],
  ["body-scale", "Body spacing", "default scales", 0, 25, 200],
  ["ball-scale", "Overall ball scale", "default scales", 1, 25, 200],
];

export class VisualPetEditor {
  constructor(commit) {
    this.commit = commit;
    this.selection = null;
    this.preview = null;
    this.fields = null;
    this.catalog = null;
    this.generation = 0;
    this.part = 0;
    this.enabled = false;
    this.pending = false;
    this.context = $("canvas").getContext("2d");
    if (!this.context) throw new Error("Canvas 2D is required for the visual editor.");
    $("load").addEventListener("click", () => this.load());
    $("consent").addEventListener("change", () => {
      if (!$("consent").checked) this.cancel(true);
      this.controls();
    });
    $("breed").addEventListener("change", () => { this.cancel(true); this.controls(); });
    $("parts").addEventListener("change", () => { this.part = Number($("parts").value); this.showPart(); this.draw(); });
    for (const id of ["angle", "zoom", "frame", "textures"]) $(id).addEventListener("input", () => this.draw());
    $("canvas").addEventListener("click", event => this.pick(event));
    $("color").addEventListener("change", () => this.editPart("color", Number($("color").value || NaN)));
    $("size").addEventListener("change", () => this.editPart("size", Number($("size").value || NaN)));
    $("texture").addEventListener("change", () => this.editPart("texture", Number($("texture").value)));
    for (const [id, label, section, row, min, max] of shapes) {
      const wrapper = document.createElement("label");
      wrapper.textContent = label;
      const input = document.createElement("input");
      input.id = `visual-${id}`; input.type = "range"; input.min = String(min); input.max = String(max);
      input.step = "1"; input.disabled = true;
      const output = document.createElement("output");
      output.id = `visual-${id}-value`; output.htmlFor = input.id;
      input.addEventListener("input", () => { output.value = input.value; });
      input.addEventListener("change", () => this.edit(this.fields.token(section, row, 0), Number(input.value), label));
      wrapper.append(input, output);
      $("shapes").append(wrapper);
    }
    this.draw(); this.controls();
  }

  cancel(clear = false) {
    this.generation++;
    this.controller?.abort();
    this.pending = false;
    if (clear) { this.preview = null; this.points = []; this.draw(); }
  }

  setSelection(selection) {
    const changedDocument = selection?.document !== this.selection?.document;
    this.cancel(true);
    this.selection = selection;
    this.fields = null;
    $("error").hidden = true;
    if (changedDocument) {
      $("consent").checked = false;
      $("breed").value = "";
      this.part = 0;
      this.prepared = null;
    }
    $("title").textContent = selection ? selection.name.replace(/\.(pet|dog|cat)$/i, "") : "Your pet, your design.";
    $("resource").textContent = selection ? `Editing ${selection.label}` : "Open a pet file above to get started.";
    try {
      if (selection) {
        this.fields = inspectLnzFields(selection.bytes);
        if (!this.fields.balls.length) throw new Error("Select a complete LNZ definition with [Ballz Info] to use visual editing.");
      }
      if (selection && this.prepared?.key === selection.key &&
          this.prepared.bytes.length === selection.bytes.length &&
          this.prepared.bytes.every((value, index) => value === selection.bytes[index])) {
        this.accept(this.prepared.result);
        this.prepared = null;
      } else if (selection && $("consent").checked && this.enabled) {
        void this.load();
      } else $("status").textContent = "Enable server preview to see and edit the selected definition. File editing itself remains local.";
    } catch (cause) { this.fail(cause); }
    this.controls();
  }

  setEnabled(enabled) {
    const resumed = enabled && !this.enabled;
    if (!enabled && this.enabled) this.cancel(true);
    this.enabled = enabled;
    this.controls();
    if (resumed && this.fields && $("consent").checked && !this.preview && !this.pending) void this.load();
  }

  controls() {
    const ready = Boolean(this.enabled && this.fields && this.preview && !this.pending && $("consent").checked);
    $("load").disabled = !this.enabled || !this.fields || !$("consent").checked || this.pending;
    $("consent").disabled = !this.selection || this.pending;
    $("breed").disabled = this.pending || !this.selection;
    for (const id of ["parts", "color", "size", "texture", "angle", "zoom", "frame", "textures"]) $(id).disabled = !ready;
    for (const [id, , section, row] of shapes) {
      $(id).disabled = !ready || !this.fields?.sections.get(section)?.[row]?.tokens[0];
    }
    $("palette").querySelectorAll("button").forEach(button => { button.disabled = !ready; });
    if (ready) {
      const part = this.fields.balls[this.part];
      $("texture").disabled = !part || !this.fields.sections.get(part.section)?.[part.row]?.tokens[part.texture];
    }
  }

  fail(cause) {
    $("error").textContent = cause instanceof Error ? cause.message : String(cause);
    $("error").hidden = false;
    $("status").textContent = "Preview/edit not applied. Your file bytes and undo history are unchanged by this request.";
  }

  async getCatalog(signal) {
    if (this.catalog) return;
    const response = await fetch("/api/catalog", { signal });
    const catalog = await response.json();
    if (!response.ok || !Array.isArray(catalog.breeds)) throw new Error(catalog.error || "Could not load installed preview breeds.");
    signal.throwIfAborted();
    this.catalog = catalog.breeds;
    for (const breed of this.catalog) {
      const option = document.createElement("option");
      option.value = breed.id; option.textContent = `${breed.name} (${breed.species})`;
      $("breed").append(option);
    }
  }

  async request(bytes, signal) {
    await this.getCatalog(signal);
    if (!$("breed").value) {
      const hint = this.selection.breedName;
      const matches = this.catalog.filter(breed => breed.name.toLowerCase() === hint?.toLowerCase() &&
        (!this.selection.species || breed.species === this.selection.species));
      if (matches.length !== 1) throw new Error("Choose the matching installed breed for its skeleton, palette and textures. No substitute was selected.");
      $("breed").value = matches[0].id;
    }
    const fields = inspectLnzFields(bytes);
    // Render this complete definition on its own, not a simulated age transition.
    const result = await loadIndividualModel($("breed").value, fields.text, fields.text, 0, signal);
    signal.throwIfAborted();
    if (!Array.isArray(result.base.palette) || result.base.palette.length !== 256 ||
        result.base.palette.some(color => !/^#[0-9a-f]{6}$/i.test(color))) {
      throw new Error("The preview requires the installed breed's 256-color palette.");
    }
    result.renderer = individualRenderer(result.base, result.pixels, 100, 50);
    return result;
  }

  async load() {
    if (!this.enabled || !this.fields || !$("consent").checked || this.pending) return;
    this.cancel(true);
    const ticket = this.generation;
    this.controller = new AbortController();
    this.pending = true; this.controls();
    $("error").hidden = true;
    $("status").textContent = "Building the selected definition with your server's Petz assets...";
    try {
      const result = await this.request(this.selection.bytes, this.controller.signal);
      if (ticket !== this.generation) return;
      this.accept(result);
    } catch (cause) {
      if (ticket === this.generation) this.fail(cause);
    } finally {
      if (ticket === this.generation) { this.pending = false; this.controls(); }
    }
  }

  accept(result) {
    this.preview = result.renderer;
    this.base = result.base;
    this.part = Math.min(this.part, this.fields.balls.length - 1);
    const parts = this.fields.balls.map(ball => {
      const option = document.createElement("option");
      option.value = String(ball.id); option.textContent = this.partName(ball.id);
      return option;
    });
    $("parts").replaceChildren(...parts);
    const swatches = result.base.palette.map((color, index) => {
      const button = document.createElement("button");
      button.type = "button"; button.style.backgroundColor = color;
      button.title = `Palette ${index}: ${color}`; button.dataset.color = String(index);
      button.setAttribute("aria-label", `Use palette color ${index}, ${color}`);
      button.addEventListener("click", () => this.editPart("color", index));
      return button;
    });
    $("palette").replaceChildren(...swatches);
    const noTexture = document.createElement("option");
    noTexture.value = "-1"; noTexture.textContent = "No texture (solid color)";
    const textures = (this.fields.sections.get("texture list") ?? []).map((row, index) => {
      const option = document.createElement("option");
      option.value = String(index); option.textContent = `${index}: ${row.text.split(/\s+/)[0].split("\\").at(-1)}`;
      return option;
    });
    $("texture").replaceChildren(noTexture, ...textures);
    $("frame").max = String(this.preview.model.frames.length - 1);
    $("frame").value = String(Math.min(Number($("frame").value), this.preview.model.frames.length - 1));
    for (const [id, , section, row, min, max] of shapes) {
      const token = this.fields.sections.get(section)?.[row]?.tokens[0];
      const input = $(id);
      input.min = String(Math.min(min, token?.value ?? min));
      input.max = String(Math.max(max, token?.value ?? max));
      if (token) input.value = String(token.value);
      $(`${id}-value`).value = token ? String(token.value) : "Not in this definition";
    }
    $("limitations").textContent = this.preview.model.limitations.join("\n");
    this.showPart(); this.draw();
    $("status").textContent = `${this.fields.balls.length} parts. Click the pet or choose a part, then change its appearance. Each completed control change is one undo step.`;
  }

  partName(id) {
    const eyes = this.base.eyes;
    for (const side of ["left", "right"]) {
      if (eyes?.[side]?.ball === id) return `${side === "left" ? "Left" : "Right"} eye - part ${id}`;
      if (eyes?.[side]?.iris === id) return `${side === "left" ? "Left" : "Right"} iris - part ${id}`;
    }
    const group = id >= this.base.baseBallCount ? "Added detail"
      : this.base.head.balls.includes(id) ? "Head / face"
        : this.base.feet.balls.includes(id) ? "Paw / foot" : "Body";
    return `${group} - part ${id}`;
  }

  showPart() {
    if (!this.fields || !this.preview) return;
    $("parts").value = String(this.part);
    $("part-name").textContent = this.partName(this.part);
    $("color").value = String(this.fields.ballToken(this.part, "color").value);
    $("size").value = String(this.fields.ballToken(this.part, "size").value);
    const row = this.fields.balls[this.part];
    $("texture").value = String(this.fields.sections.get(row.section)?.[row.row]?.tokens[row.texture]?.value ?? -1);
    $("palette").querySelectorAll("button").forEach(button =>
      button.setAttribute("aria-pressed", String(button.dataset.color === $("color").value)));
    this.controls();
  }

  editPart(field, value) {
    try {
      if (field === "color" && (value < 0 || value > 255)) throw new Error("Choose a native palette index from 0 to 255.");
      if (field === "texture" && (value < -1 || value >= (this.fields.sections.get("texture list")?.length ?? 0))) {
        throw new Error("Choose an existing texture or no texture.");
      }
      void this.edit(this.fields.ballToken(this.part, field), value, `${this.partName(this.part)}: ${field}`);
    } catch (cause) { this.fail(cause); this.showPart(); }
  }

  async edit(token, value, label) {
    if (!this.enabled || !this.preview || this.pending || !$("consent").checked) return;
    if (token.value === value) return;
    const selection = this.selection;
    this.cancel();
    const ticket = this.generation;
    this.controller = new AbortController();
    this.pending = true; this.controls();
    $("error").hidden = true;
    $("status").textContent = `Checking ${label} before applying...`;
    try {
      const bytes = changeLnzNumber(selection.bytes, token, value);
      const result = await this.request(bytes, this.controller.signal);
      if (ticket !== this.generation) return;
      this.prepared = { key: selection.key, bytes, result };
      this.commit(selection, bytes, label);
    } catch (cause) {
      if (ticket === this.generation) { this.prepared = null; this.fail(cause); this.showPart(); }
    } finally {
      if (ticket === this.generation) { this.pending = false; this.controls(); }
    }
  }

  draw() {
    const context = this.context, canvas = context.canvas;
    context.clearRect(0, 0, canvas.width, canvas.height);
    if (!this.preview) {
      context.fillStyle = "#5b6a61"; context.textAlign = "center"; context.font = "22px Georgia";
      context.fillText("Your pet belongs here.", canvas.width / 2, 245);
      context.font = "15px sans-serif";
      context.fillText("Open a file, then enable its visual preview.", canvas.width / 2, 282);
      this.points = [];
      return;
    }
    const model = this.preview.model, frame = Number($("frame").value), angle = Number($("angle").value);
    const raw = projectModel(model, 0, angle, 1, frame);
    const visible = raw.filter(point => model.balls[point.index].visible);
    const radius = index => model.frameRadii?.[frame][index] ?? model.balls[index].radius;
    const left = Math.min(...visible.map(point => point.x - radius(point.index)));
    const right = Math.max(...visible.map(point => point.x + radius(point.index)));
    const top = Math.min(...visible.map(point => point.y - radius(point.index)));
    const bottom = Math.max(...visible.map(point => point.y + radius(point.index)));
    const scale = Math.min(4, Math.min(640 / Math.max(1, right - left), 390 / Math.max(1, bottom - top)) * Number($("zoom").value));
    const x = canvas.width / 2, y = canvas.height - 60;
    this.preview.draw(context, frame, $("textures").checked, { x, y, angle, viewScale: scale });
    this.points = raw.map(point => ({
      id: point.index, depth: point.depth, x: x + (point.x - (left + right) / 2) * scale,
      y: y + (point.y - bottom) * scale, radius: radius(point.index) * scale,
      visible: model.balls[point.index].visible && !model.balls[point.index].whiskerTip,
    }));
    const selected = this.points[this.part];
    if (selected?.visible && selected.radius) {
      context.strokeStyle = "#e96b36"; context.lineWidth = 3;
      context.beginPath(); context.arc(selected.x, selected.y, selected.radius + 4, 0, Math.PI * 2); context.stroke();
    }
  }

  pick(event) {
    if (!this.preview || !this.enabled || this.pending) return;
    const canvas = $("canvas"), rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) * canvas.width / rect.width;
    const y = (event.clientY - rect.top) * canvas.height / rect.height;
    const hit = this.points.filter(point => point.visible && point.radius > 0 &&
      Math.hypot(point.x - x, point.y - y) <= point.radius).sort((a, b) => a.depth - b.depth)[0];
    if (hit) { this.part = hit.id; this.showPart(); this.draw(); }
  }
}
