import { inspectLnzFields, changeLnzNumbers, overrideColorIndex, lnzRecordAt } from "./lnz-fields.js";
import { individualRenderer } from "../individual-model.js";
import { projectModel, lineVertices, ballVisibleAtFrame } from "../renderer.js";
import { eyelidExpressionTargets } from "../eyelids.js";
import { actorBasis, viewRounding } from "./view-basis.js";
import { createPreviewModels } from "./preview-model.js";
import { appendBall, positionBall, omitBalls, ballManipulation, screenMovement,
  connectBalls, editLine, removeLine, groupManipulation, groupMovement, groupLayout, groupPivot } from "./ball-editor.js";

// Tools > Editor (port addition): the visual editor of one LNZ definition of the pet that is open (pet-editor.js).
// The preview is the repository's individual preview (individual-model.js individualRenderer over texture-body.js and
// renderer.js), made in this browser from the game's own resources (preview-model.js): the game lists the breeds it
// holds and gives copies of the skeleton, animation, master definition, breed module and coat textures it loads its
// pets from (application.petEditor.preview). Nothing is sent to a server, so the editor works on every server. Every
// edit is drawn from its own model before it is committed, so a failed check changes no byte.
// The view turns the pet as the game turns an actor: its turn (yaw), pitch and roll, rounded to 1/256 of a turn, are
// the actor rotation the renderer is built with (individualRenderer actorRotation, tilt 0), so every view is a renderer
// of its own, built as a drag step's is, whose frames are already turned: the editor draws, frames and hit tests them
// at camera angle 0, and native eyes are drawn at every view. What the repository renderer decides here: every frame is
// centred on its own bounds, so the editor moves the draw origin to keep one framing for the whole clip. A ball hidden
// in the view only is drawn from a copy of the model in which it is not visible; the model the editing logic reads is
// never changed.
// Every renderer is built from a copy of the loaded model, so none gets the native added-pose metadata and live geometry
// cache that individualRenderer attaches to the model it loaded: a gesture's step has a new model and can only be built
// that way, and one path for all keeps the drawing, the hit test and the gesture measurements in agreement. Added balls
// then follow their parents with fixed offsets, as the editor always drew them.
// One editor window is open at a time: the element lookups below use the root of the window that is open.
let scope = null, tr = null;
const $ = id => scope.querySelector(`#visual-${id}`);
const editorElement = id => scope.querySelector(`#editor-${id}`);
const shapes = [
  ["head", "head enlargement", 0, 25, 200],
  ["ears", "ear extension", 0, 25, 200],
  ["feet", "feet enlargement", 0, 25, 200],
  ["front-legs", "leg extension", 0, -50, 100],
  ["hind-legs", "leg extension", 1, -50, 100],
  ["body-scale", "default scales", 0, 25, 200],
  ["ball-scale", "default scales", 1, 25, 200],
];
const lineFields = ["start", "end", "fuzz", "color", "left", "right", "start-width", "end-width"];
const toolKeys = { v: "select", g: "move", s: "resize", c: "line", r: "group-rotate", l: "group-scale", o: "rotate" };
// The view's sliders (degrees, -180 to 180) and the actor rotation's fields they set, in 1/256 of a turn.
const viewSliders = [["angle", "yaw"], ["pitch", "pitch"], ["roll", "roll"]];
const turn = (yaw, pitch = 0, roll = 0) => ({ yaw, pitch, roll, tilt: 0 });
const viewPresets = { front: turn(0), back: turn(128), left: turn(-64), right: turn(64), "three-quarter": turn(32) };
const sameView = (a, b) => a?.yaw === b?.yaw && a?.pitch === b?.pitch && a?.roll === b?.roll && a?.tilt === b?.tilt;
const NEUTRAL_EYES = { leftClosure: 20, rightClosure: 20, leftSlant: 10, rightSlant: 10 };
// The actor rotation each renderer was built with.
const views = new WeakMap();

// The model with the view-only hidden balls marked as not visible: the copy the drawing renderer is built from.
function withHiddenBalls(base, hidden) {
  const count = base.baseBallCount;
  return { ...base,
    balls: base.balls.map((ball, id) => hidden.has(id) ? { ...ball, visible: false } : ball),
    attachments: { ...base.attachments, balls: base.attachments.balls.map((ball, index) =>
      hidden.has(count + index) ? { ...ball, visible: false } : ball) } };
}

// The visible bounds of one frame at scale 1, as renderer.js drawModel measures them before it centres the frame.
function frameBounds(model, frame) {
  const radii = model.frameRadii?.[frame];
  let left = Infinity, right = -Infinity, bottom = -Infinity;
  for (const point of projectModel(model, 0, 0, 1, frame)) {
    if (!ballVisibleAtFrame(model, point.index, frame)) continue;
    const radius = radii?.[point.index] ?? model.balls[point.index].radius;
    left = Math.min(left, point.x - radius); right = Math.max(right, point.x + radius);
    bottom = Math.max(bottom, point.y + radius);
  }
  return { left, right, bottom };
}

export class VisualPetEditor {
  // preview(request): the game's preview resources (browser-pet-editor-options.js preview).
  constructor(commit, { root, t, preview }) {
    scope = root; tr = t;
    this.commit = commit;
    this.source = preview;
    this.models = createPreviewModels(preview);
    this.selection = null;
    this.preview = null;
    this.fields = null;
    this.catalog = null;
    this.generation = 0;
    this.part = 0;
    this.parts = new Set([0]);
    this.enabled = false;
    this.pending = false;
    this.autoPreview = true;
    this.animation = 0;
    this.pan = { x: 0, y: 0 };
    this.lineIndex = null;
    this.lineStart = null;
    this.hover = null;
    this.viewStates = new Map();
    this.viewState = { hidden: new Set(), locked: new Set() };
    this.hiddenDrawer = null;
    this.browsedAsset = null;
    this.lifetime = new AbortController();
    const doc = root.ownerDocument, view = doc.defaultView, signal = this.lifetime.signal;
    this.context = $("canvas").getContext("2d");
    if (!this.context) throw new Error("Canvas 2D is required for the visual editor.");
    $("load").addEventListener("click", () => this.load());
    for (const id of ["part-search", "part-filter"]) $(id).addEventListener("input", () => this.showInventory());
    for (const [id, action] of [["view-hide", "hide"], ["isolate", "isolate"], ["lock", "lock"],
      ["show-all", "show"], ["unlock-all", "unlock"]]) {
      $(id).addEventListener("click", () => this.changeViewState(action));
    }
    $("source").addEventListener("click", () => {
      try { this.revealSource(this.activeRecord()); } catch (cause) { this.fail(cause); }
    });
    $("source-record").addEventListener("change", () => this.controls());
    for (const id of ["asset-kind", "asset-search"]) $(id).addEventListener("input", () => {
      this.browsedAsset = null; this.showAssets(); this.controls();
    });
    $("asset-apply").addEventListener("click", () => {
      if (this.browsedAsset) this.editPart(this.browsedAsset.kind, this.browsedAsset.index);
    });
    $("add-ball").addEventListener("click", () => this.addBall());
    $("add-ball-line").addEventListener("click", () => this.addBall(true));
    $("lines").addEventListener("change", () => this.selectLine($("lines").value === "" ? -1 : Number($("lines").value)));
    $("connect-line").addEventListener("click", () => this.connectLine(
      $("line-start").value.trim() === "" ? NaN : Number($("line-start").value),
      $("line-end").value.trim() === "" ? NaN : Number($("line-end").value)));
    $("connect-selection").addEventListener("click", () => this.connectLine(...this.parts));
    $("update-line").addEventListener("click", () => this.updateLine());
    $("remove-line").addEventListener("click", () => this.updateLine(true));
    $("pivot").addEventListener("change", () => { this.controls(); this.draw(); });
    $("rotate-layout").addEventListener("click", () =>
      this.applyLayout("rotate", $("rotation-degrees").value.trim() === "" ? NaN : Number($("rotation-degrees").value), $("axis").value));
    $("scale-layout").addEventListener("click", () =>
      this.applyLayout("scale", Number($("layout-percent").value) / 100, "screen"));
    for (const axis of ["x", "y", "z"]) $(`mirror-${axis}`).addEventListener("click", () => this.applyLayout("mirror", 1, axis));
    $("tool").addEventListener("change", () => {
      this.cancelGesture();
      this.lineStart = null;
      if ($("tool").value === "line") {
        this.stopPlayback();
        this.revealPanel("line-tools");
      }
      if ($("tool").value.startsWith("group-")) {
        this.stopPlayback(); this.revealPanel("layout-tools");
      }
      this.controls(); this.draw();
    });
    $("quick-tools").querySelectorAll("button").forEach(button =>
      button.addEventListener("click", () => this.chooseTool(button.dataset.tool)));
    root.querySelectorAll(".visual-property-nav button[data-panel]").forEach(button =>
      button.addEventListener("click", () => this.revealPanel(button.dataset.panel, true)));
    doc.addEventListener("pointerdown", event => {
      if (!$("context-menu").contains(event.target)) this.closeContextMenu();
    }, { capture: true, signal });
    $("context-menu").addEventListener("keydown", event => this.menuKey(event));
    view.addEventListener("resize", () => this.closeContextMenu(), { signal });
    view.addEventListener("scroll", event => {
      if (!$("context-menu").contains(event.target)) this.closeContextMenu();
    }, { capture: true, signal });
    $("hide-balls").addEventListener("click", () => this.hideBalls(true));
    $("restore-balls").addEventListener("click", () => this.hideBalls(false));
    $("position-ball").addEventListener("click", () => this.positionBall());
    for (const [axis, name] of ["x", "y", "z"].entries()) {
      for (const delta of [-5, 5]) {
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = `${name.toUpperCase()} ${delta > 0 ? "+" : ""}${delta}`;
        button.dataset.axis = String(axis); button.dataset.delta = String(delta);
        button.disabled = true;
        button.addEventListener("click", () => this.positionBall(axis, delta));
        $("nudges").append(button);
      }
    }
    $("consent").addEventListener("change", () => {
      this.autoPreview = $("consent").checked;
      if (!$("consent").checked) {
        this.cancel(true);
        $("status").textContent = tr("petEditor.status.previewOff");
      }
      this.controls();
      if (this.autoPreview) void this.load();
    });
    $("breed").addEventListener("change", () => {
      this.assetWarning = "";
      this.animation = 0;
      void this.load();
    });
    $("animation").addEventListener("change", () => {
      this.animation = Number($("animation").value);
      $("frame").value = "0";
      void this.load();
    });
    $("age-mode").addEventListener("change", () => { void this.load(); });
    $("play").addEventListener("click", () => this.playing ? this.stopPlayback() : this.play());
    $("speed").addEventListener("change", () => { if (this.playing) { this.stopPlayback(); this.play(); } });
    $("expression").addEventListener("change", () => {
      if (!this.result) return;
      try { this.setPreview(this.makeRenderer(this.result)); this.draw(); }
      catch (cause) { this.fail(cause); }
    });
    doc.addEventListener("visibilitychange", () => {
      if (doc.hidden) { this.stopPlayback(); this.cancelGesture(); this.closeContextMenu(); }
    }, { signal });
    $("parts").addEventListener("change", () => this.selectPart(Number($("parts").value), $("add-selection").checked));
    for (const group of ["head", "paws", "visible", "clear"]) {
      $(`select-${group}`).addEventListener("click", () => this.selectGroup(group));
    }
    $("resize-selection").addEventListener("click", () => {
      try {
        const delta = Number($("size-delta").value || NaN);
        if (!Number.isSafeInteger(delta)) throw new Error("Resize selection requires a whole-number adjustment.");
        const changes = [...this.parts].map(id => {
          const token = this.fields.ballToken(id, "size");
          return { token, value: token.value + delta };
        });
        void this.editBatch(changes, tr("petEditor.edit.resize", { count: this.parts.size, delta }));
      } catch (cause) { this.fail(cause); }
    });
    for (const id of ["angle", "pitch", "roll", "zoom", "textures"]) $(id).addEventListener("input", () => this.draw());
    $("view").addEventListener("change", () => {
      this.cancelGesture();
      const preset = viewPresets[$("view").value];
      for (const [id, field] of viewSliders) $(id).value = String(preset[field] * 360 / 256);
      this.pan = { x: 0, y: 0 }; this.fit = null; this.draw();
    });
    $("frame").addEventListener("input", () => { this.stopPlayback(); this.draw(); });
    const canvas = $("canvas");
    canvas.addEventListener("pointerdown", event => this.pointerDown(event));
    canvas.addEventListener("pointermove", event => this.pointerMove(event));
    canvas.addEventListener("pointerup", event => this.pointerUp(event));
    canvas.addEventListener("pointercancel", () => this.cancelGesture());
    canvas.addEventListener("lostpointercapture", () => this.cancelGesture());
    canvas.addEventListener("blur", () => this.cancelGesture());
    canvas.addEventListener("contextmenu", event => this.openContextMenu(event));
    canvas.addEventListener("keydown", event => {
      const key = event.key.toLowerCase();
      if (event.key === "ContextMenu" || (event.shiftKey && event.key === "F10")) {
        this.openContextMenu(event, true);
      } else if ((event.ctrlKey || event.metaKey) && !event.altKey && ["z", "y"].includes(key)) {
        event.preventDefault(); this.cancelGesture();
        editorElement(key === "y" || event.shiftKey ? "redo" : "undo").click();
      } else if (event.key === "Escape") {
        event.preventDefault(); this.cancelGesture(); this.lineStart = null; this.controls(); this.draw();
      } else if (key === "n" && !event.ctrlKey && !event.altKey && !event.metaKey) {
        event.preventDefault(); this.cycleOverlap();
      } else if (!event.ctrlKey && !event.altKey && !event.metaKey && !event.shiftKey &&
          ["h", "i", "k"].includes(key) && !$("tool").disabled) {
        event.preventDefault(); this.changeViewState({ h: "hide", i: "isolate", k: "lock" }[key]);
      } else if (toolKeys[key] && !event.ctrlKey && !event.altKey && !event.metaKey && !$("tool").disabled) {
        event.preventDefault(); this.chooseTool(toolKeys[key]);
      }
    });
    view.addEventListener("blur", () => { this.cancelGesture(); this.closeContextMenu(); }, { signal });
    canvas.addEventListener("wheel", event => {
      if (!this.preview || this.pending || this.pointer) return;
      event.preventDefault();
      $("zoom").value = String(Math.max(.5, Math.min(1.5, Number($("zoom").value) + (event.deltaY < 0 ? .05 : -.05))));
      this.draw();
    }, { passive: false });
    $("fit").addEventListener("click", () => {
      this.pan = { x: 0, y: 0 }; this.fit = null;
      for (const [id] of viewSliders) $(id).value = "0";
      $("zoom").value = "1"; this.draw();
    });
    $("color").addEventListener("change", () => this.editPart("color", Number($("color").value || NaN)));
    $("size").addEventListener("change", () => this.editPart("size", Number($("size").value || NaN)));
    $("texture").addEventListener("change", () => this.editPart("texture", Number($("texture").value)));
    for (const [id, section, row, min, max] of shapes) {
      const wrapper = document.createElement("label"), label = tr(`petEditor.shape.${id}`);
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
    this.resizeObserver = new ResizeObserver(entries => {
      const { width, height } = entries[0].contentRect;
      if (width < 1 || height < 1) return;
      this.cancelGesture();
      $("canvas").width = Math.round(width); $("canvas").height = Math.round(height);
      this.draw();
    });
    this.resizeObserver.observe($("canvas").parentElement);
  }

  // The window closes: requests, playback, listeners and the renderers' caches end with it.
  dispose() {
    this.cancel(true);
    this.dropPrepared();
    this.lifetime.abort();
    this.resizeObserver.disconnect();
  }

  // The renderer the editing logic reads. A replaced one releases its cache, as pet-preview.js does.
  setPreview(renderer) {
    if (this.preview && this.preview !== renderer) this.preview.dispose();
    this.preview = renderer;
    this.dropHiddenDrawer();
  }

  dropHiddenDrawer() {
    this.hiddenDrawer?.renderer.dispose();
    this.hiddenDrawer = null;
  }

  dropPrepared() {
    const renderer = this.prepared?.result.renderer;
    if (renderer && renderer !== this.preview) renderer.dispose();
    this.prepared = null;
  }

  // The renderer that draws: the preview, or a copy without the balls hidden in the view.
  drawer() {
    const hidden = this.viewState.hidden;
    if (!hidden.size) return this.preview;
    const key = [...hidden].sort((a, b) => a - b).join(",");
    if (this.hiddenDrawer?.source !== this.preview || this.hiddenDrawer.key !== key) {
      this.dropHiddenDrawer();
      this.hiddenDrawer = { source: this.preview, key, renderer: this.makeRenderer(this.result, hidden, views.get(this.preview)) };
    }
    return this.hiddenDrawer.renderer;
  }

  cancel(clear = false) {
    this.closeContextMenu();
    this.cancelGesture();
    this.lineStart = null; this.hover = null;
    $("hover").textContent = "";
    this.stopPlayback();
    this.generation++;
    this.controller?.abort();
    this.pending = false;
    if (clear) {
      this.lineIndex = null;
      $("lines").replaceChildren(new Option(tr("petEditor.line.choose"), ""));
      this.pan = { x: 0, y: 0 };
      this.setPreview(null); this.result = null; this.base = null; this.fit = null; this.points = [];
      for (const id of ["parts", "palette", "texture", "part-list", "asset-list", "source-record"]) $(id).replaceChildren();
      this.browsedAsset = null;
      $("part-count").textContent = "";
      $("asset-info").textContent = tr("petEditor.asset.load");
      for (const id of ["color", "size"]) $(id).value = "";
      $("part-name").textContent = tr("petEditor.part.choose");
      $("selection-info").textContent = tr("petEditor.part.load");
      this.draw();
    }
  }

  setSelection(selection) {
    const changedDocument = selection?.document !== this.selection?.document;
    const changedResource = changedDocument || selection?.key !== this.selection?.key;
    this.cancel(changedResource);
    this.selection = selection;
    this.fields = null;
    $("error").hidden = true;
    if (changedDocument) {
      this.viewStates.clear();
      $("consent").checked = this.autoPreview;
      $("breed").value = "";
      this.assetWarning = "";
      this.animation = 0;
      $("frame").value = "0";
      this.part = 0;
      this.dropPrepared();
      $("age-mode").value = "saved";
    }
    if (!selection) $("age-note").textContent = tr("petEditor.age.none");
    else if (changedResource) $("age-note").textContent = tr("petEditor.age.saved",
      { age: selection.petAppearance.age, definition: selection.label });
    if (changedResource) {
      if (!this.viewStates.has(selection?.key)) {
        this.viewStates.set(selection?.key, { hidden: new Set(), locked: new Set() });
      }
      this.viewState = this.viewStates.get(selection?.key);
      $("part-search").value = ""; $("part-filter").value = "all";
      this.browsedAsset = null;
      this.part = 0;
      this.parts = new Set([0]);
      $("add-selection").checked = false;
    }
    $("title").textContent = selection ? selection.name.replace(/\.pet$/i, "") : "";
    $("resource").textContent = selection ? tr("petEditor.view.editing", { definition: selection.label }) : "";
    try {
      if (selection) {
        this.fields = inspectLnzFields(selection.bytes);
        if (!this.fields.balls.length) throw new Error("Select a complete LNZ definition with [Ballz Info] to use visual editing.");
      }
      if (selection && this.prepared?.key === selection.key &&
          this.prepared.bytes.length === selection.bytes.length &&
          this.prepared.bytes.every((value, index) => value === selection.bytes[index])) {
        const prepared = this.prepared.result;
        this.prepared = null;
        this.accept(prepared);
      } else {
        this.dropPrepared();
        if (selection && $("consent").checked && this.enabled) void this.load();
        else $("status").textContent = tr($("consent").checked ? "petEditor.status.preparing" : "petEditor.status.consentOff");
      }
    } catch (cause) { this.fail(cause); }
    this.controls();
  }

  setEnabled(enabled) {
    const resumed = enabled && !this.enabled;
    if (!enabled && this.enabled) {
      this.cancel();
      if (this.preview) $("status").textContent = tr("petEditor.status.lastPreview");
    }
    this.enabled = enabled;
    this.controls();
    if (resumed && this.fields && $("consent").checked && !this.preview && !this.pending) void this.load();
  }

  controls() {
    this.closeContextMenu();
    const ready = Boolean(this.enabled && this.fields && this.preview && !this.pending && !this.gesture && $("consent").checked);
    editorElement("show-viewport").disabled = !ready;
    $("load").disabled = !this.enabled || !this.fields || !$("consent").checked || this.pending;
    $("consent").disabled = !this.selection || this.pending;
    $("breed").disabled = this.pending || !this.selection;
    $("age-mode").disabled = !this.enabled || !this.fields || this.pending || !$("consent").checked;
    for (const id of ["parts", "color", "size", "texture", "angle", "pitch", "roll", "view", "zoom", "frame", "textures",
      "add-selection", "select-head", "select-paws", "select-visible", "select-clear", "size-delta", "resize-selection",
      "animation", "play", "speed", "expression", "tool", "axis", "fit"]) {
      $(id).disabled = !ready;
    }
    $("quick-tools").querySelectorAll("button").forEach(button => {
      button.disabled = !ready;
      button.setAttribute("aria-pressed", String(button.dataset.tool === $("tool").value));
    });
    $("gesture-hint").textContent = tr(`petEditor.hint.${$("tool").value}`);
    for (const id of ["part-search", "part-filter", "asset-kind", "asset-search"]) $(id).disabled = !ready;
    for (const id of ["view-hide", "isolate", "lock"]) $(id).disabled = !ready || !this.parts.size;
    $("show-all").disabled = !ready || !this.viewState.hidden.size;
    $("unlock-all").disabled = !ready || !this.viewState.locked.size;
    $("source").disabled = !ready || !this.parts.size || !this.activeRecord();
    $("source-record").disabled = $("source").disabled;
    $("view-state").textContent = tr("petEditor.view.state", { hidden: this.viewState.hidden.size, locked: this.viewState.locked.size });
    $("part-list").querySelectorAll("button").forEach(button => {
      button.disabled = !ready || (button.dataset.select !== undefined && !this.targetAllowed(Number(button.dataset.select)));
    });
    $("asset-list").querySelectorAll("button").forEach(button => { button.disabled = !ready; });
    for (const [id, section, row] of shapes) {
      $(id).disabled = !ready || !this.fields?.sections.get(section)?.[row]?.tokens[0];
    }
    const ownParts = this.fields && this.parts.size > 0 && [...this.parts].every(id => this.fields.balls[id]);
    const colors = ready && this.parts.size > 0 && [...this.parts].every(id => this.partToken(id, "color"));
    const aliased = colors && [...this.parts].some(id => this.fields.overrideToken(id, "color"));
    $("palette").querySelectorAll("button").forEach(button => {
      const index = Number(button.dataset.color), effective = overrideColorIndex(index);
      button.disabled = !ready || !colors || (aliased && effective !== index);
      button.title = aliased && effective !== index
        ? tr("petEditor.palette.alias", { code: index, palette: effective })
        : tr("petEditor.palette.entry", { index, color: this.base.palette[index] });
    });
    if (ready) {
      $("color").disabled = !colors;
      for (const id of ["size-delta", "resize-selection"]) $(id).disabled = !ownParts;
      $("size").disabled = !ownParts || this.parts.size !== 1;
      $("texture").disabled = !this.parts.size || [...this.parts].some(id => !this.partToken(id, "texture"));
    }
    const complete = ready && this.fields.balls.length === this.preview.model.balls.length &&
      this.fields.sections.get("ballz info")?.length === this.base.baseBallCount;
    const topology = complete && this.result.previewState.mode === "definition";
    const single = topology && this.parts.size === 1;
    const layoutReady = topology && this.parts.size >= 2;
    for (const id of ["pivot", "rotation-degrees", "layout-percent", "rotate-layout", "scale-layout",
      "mirror-x", "mirror-y", "mirror-z"]) $(id).disabled = !layoutReady;
    $("pivot-note").textContent = !layoutReady ? tr("petEditor.pivot.none")
      : tr("petEditor.pivot.note", { ball: this.part, pivot: $("pivot").selectedOptions[0].textContent });
    const added = single && this.part >= this.base.baseBallCount;
    $("add-ball").disabled = !single || this.preview.model.balls.length >= 512;
    const lineReady = topology && (this.fields.sections.get("linez")?.length ?? 0) === this.preview.model.lines.length &&
      (this.fields.sections.has("linez") || !this.fields.sections.has("default linez file"));
    const selectedLine = lineReady && this.lineIndex !== null &&
      Boolean(this.fields.sections.get("linez")?.[this.lineIndex]) &&
      this.fields.sections.get("linez")[this.lineIndex].tokens.slice(0, 2).every(token => this.targetAllowed(token.value));
    $("add-ball-line").disabled = $("add-ball").disabled || !lineReady;
    $("lines").disabled = !lineReady;
    $("connect-line").disabled = !lineReady;
    $("connect-selection").disabled = !lineReady || this.parts.size !== 2;
    for (const id of ["update-line", "remove-line"]) $(id).disabled = !selectedLine;
    for (const field of lineFields) $(`line-${field}`).disabled =
      ["start", "end"].includes(field) ? !lineReady : !selectedLine;
    $("line-note").textContent = !ready ? tr("petEditor.line.note.load")
      : !topology ? tr("petEditor.line.note.topology")
        : !lineReady ? tr("petEditor.line.note.inherited")
          : this.lineStart !== null ? tr("petEditor.line.note.start", { ball: this.lineStart })
            : tr("petEditor.line.note.ready");
    $("hide-balls").disabled = !topology || !this.parts.size;
    $("restore-balls").disabled = !topology || !this.parts.size;
    for (const id of ["parent", "offset-x", "offset-y", "offset-z", "position-ball"]) $(id).disabled = !added;
    $("nudges").querySelectorAll("button").forEach(button => { button.disabled = !added; });
    $("ball-note").textContent = !ready ? tr("petEditor.ball.note.load")
      : !complete ? tr("petEditor.ball.note.complete")
        : !topology ? tr("petEditor.ball.note.definition")
          : tr("petEditor.ball.note.ready");
    $("asset-apply").disabled = !ready || !this.browsedAsset ||
      (this.browsedAsset.kind === "texture" ? $("texture").disabled
        : $("color").disabled || (aliased && overrideColorIndex(this.browsedAsset.index) !== this.browsedAsset.index));
    if (this.browsedAsset?.inherited) $("asset-apply").disabled = true;
    if (this.browsedAsset) {
      const { kind, description, inherited } = this.browsedAsset;
      $("asset-info").textContent = [
        tr("petEditor.asset.current", { description, value: $(kind === "color" ? "color" : "texture").value || tr("petEditor.asset.mixed") }),
        tr(inherited ? "petEditor.asset.inspectOnly" : $("asset-apply").disabled ? "petEditor.asset.unavailable" : "petEditor.asset.click"),
      ].join(" ");
    }
  }

  partToken(id, field) {
    return this.fields.findBallToken(id, field);
  }

  fail(cause) {
    $("error").textContent = cause instanceof Error ? cause.message : String(cause);
    $("error").hidden = false;
    $("status").textContent = tr(this.preview ? "petEditor.fail.withPreview" : "petEditor.fail.noPreview");
  }

  // The breeds whose resources the game holds: the shipped breeds, the pig and the bunny, and the player's breed files.
  async getCatalog(signal) {
    if (this.catalog) return;
    const answer = await this.source();
    signal.throwIfAborted();
    if (!answer?.ready || !Array.isArray(answer.breeds)) throw new Error("The game did not list its breeds for the preview.");
    this.catalog = answer.breeds;
    for (const breed of this.catalog) {
      const option = document.createElement("option");
      option.value = breed.id; option.textContent = tr("petEditor.breedOption", { name: breed.name, species: breed.species });
      $("breed").append(option);
    }
  }

  async request(bytes, signal) {
    await this.getCatalog(signal);
    if (!$("breed").value) {
      const hint = this.selection.breedName;
      const matches = this.catalog.filter(breed => breed.name.toLowerCase() === hint?.toLowerCase() &&
        (!this.selection.species || breed.species === this.selection.species));
      if (matches.length === 1) $("breed").value = matches[0].id;
      else {
        const compatible = this.catalog.find(breed => breed.species === this.selection.species);
        if (!compatible) throw new Error("Choose installed preview assets for this definition in Preview settings.");
        $("breed").value = compatible.id;
        this.assetWarning = tr("petEditor.warning.assets", { breed: compatible.name });
      }
    }
    const fields = inspectLnzFields(bytes);
    const savedAge = $("age-mode").value === "saved";
    const appearance = savedAge ? { ...this.selection.petAppearance, [this.selection.key]: fields.text } : null;
    const breed = this.catalog.find(row => row.id === $("breed").value);
    const result = await this.models.load({ breed, adult: appearance?.adult ?? fields.text,
      juvenile: appearance?.juvenile ?? fields.text, animation: this.animation, signal });
    signal.throwIfAborted();
    result.warnings = [];
    result.previewState = {
      mode: savedAge ? "saved" : "definition",
      age: savedAge ? appearance.age : 100, fatness: savedAge ? appearance.fatness : 50,
    };
    if (!Array.isArray(result.base.palette) || result.base.palette.length < 1 || result.base.palette.length > 256 ||
        result.base.palette.some(color => !/^#[0-9a-f]{6}$/i.test(color))) {
      throw new Error("The preview requires a valid breed palette (1-256 entries).");
    }
    if (this.assetWarning) result.warnings.push(this.assetWarning);
    result.renderer = this.makeRenderer(result);
    return result;
  }

  // A renderer turned to the view (by default the sliders' view), with the eye pass: its frames carry the turn.
  makeRenderer(result, hidden = null, rotation = this.view()) {
    const eyelids = eyelidExpressionTargets(NEUTRAL_EYES, $("expression").value);
    const base = hidden?.size ? withHiddenBalls(result.base, hidden) : { ...result.base };
    const renderer = individualRenderer(base, result.pixels, result.previewState.age, result.previewState.fatness, null,
      { eyelids, actorRotation: rotation });
    views.set(renderer, rotation);
    return renderer;
  }

  async load() {
    if (!this.enabled || !this.fields || !$("consent").checked || this.pending) return;
    this.cancel();
    const ticket = this.generation;
    this.controller = new AbortController();
    this.pending = true; this.controls();
    $("error").hidden = true;
    $("status").textContent = tr(this.preview ? "petEditor.status.loadingKeep" : "petEditor.status.loading");
    try {
      const result = await this.request(this.selection.bytes, this.controller.signal);
      if (ticket !== this.generation) { result.renderer.dispose(); return; }
      this.accept(result);
    } catch (cause) {
      if (ticket === this.generation) this.fail(cause);
    } finally {
      if (ticket === this.generation) { this.pending = false; this.controls(); }
    }
  }

  accept(result) {
    this.result = result;
    this.setPreview(result.renderer);
    if (result.viewFit) this.fit = { ...result.viewFit, model: this.preview.model };
    this.base = result.base;
    const state = result.previewState, legs = this.preview.model.legStats;
    $("resource").textContent = state.mode === "saved"
      ? tr("petEditor.resource.saved", { definition: this.selection.label, age: state.age })
      : tr("petEditor.resource.definition", { definition: this.selection.label });
    $("age-note").textContent = state.mode === "saved"
      ? [tr("petEditor.age.savedState", { age: state.age, fatness: state.fatness, front: legs.front, hind: legs.hind }),
        tr(this.selection.key === "adult" && this.preview.model.ageAnatomyStats.juvenileWeight === 100
          ? "petEditor.age.adultOnly" : "petEditor.age.blend"),
        tr("petEditor.age.partial"),
        ...(!this.preview.model.ageAnatomyStats.added.compatible ? [tr("petEditor.age.addedMismatch")] : [])].join(" ")
      : tr("petEditor.age.definitionOnly", { age: this.selection.petAppearance.age });
    const clips = Number.isInteger(result.base.animationCount) ? result.base.animationCount : 0;
    $("animation").replaceChildren(...Array.from({ length: clips }, (_, clip) =>
      new Option(tr("petEditor.animation.clip", { clip }), String(clip))));
    $("animation").value = String(result.base.animation ?? this.animation);
    if (!$("animation").value) {
      $("animation").append(new Option(tr("petEditor.animation.clip", { clip: this.animation }), String(this.animation), true, true));
    }
    this.parts = new Set([...this.parts].filter(id => id < this.preview.model.balls.length));
    for (const set of [this.viewState.hidden, this.viewState.locked]) {
      for (const id of set) if (id >= this.preview.model.balls.length) set.delete(id);
    }
    this.parts = new Set([...this.parts].filter(id => this.targetAllowed(id)));
    if (!this.parts.has(this.part)) this.part = this.parts.values().next().value ?? 0;
    const parts = this.preview.model.balls.map((ball, id) => {
      const option = document.createElement("option");
      option.value = String(id); option.textContent = this.partName(id);
      return option;
    });
    $("parts").replaceChildren(...parts);
    const swatches = result.base.palette.map((color, index) => {
      const button = document.createElement("button");
      button.type = "button"; button.style.backgroundColor = color;
      button.title = tr("petEditor.palette.entry", { index, color }); button.dataset.color = String(index);
      button.setAttribute("aria-label", tr("petEditor.palette.use", { index, color }));
      button.addEventListener("click", () => this.editPart("color", index));
      return button;
    });
    $("palette").replaceChildren(...swatches);
    $("color").max = String(result.base.palette.length - 1);
    const noTexture = document.createElement("option");
    noTexture.value = "-1"; noTexture.textContent = tr("petEditor.texture.none");
    const textures = (this.fields.sections.get("texture list") ?? []).map((row, index) => {
      const option = document.createElement("option");
      option.value = String(index); option.textContent = `${index}: ${row.text.split(/\s+/)[0].split("\\").at(-1)}`;
      return option;
    });
    const mixed = document.createElement("option");
    mixed.value = ""; mixed.textContent = tr("petEditor.texture.mixed"); mixed.disabled = true; mixed.hidden = true;
    $("texture").replaceChildren(mixed, noTexture, ...textures);
    this.browsedAsset = null; this.showAssets();
    $("frame").max = String(this.preview.model.frames.length - 1);
    $("frame").value = String(Math.min(Number($("frame").value), this.preview.model.frames.length - 1));
    const lineRows = this.fields.sections.get("linez") ?? [];
    $("lines").replaceChildren(new Option(tr("petEditor.line.choose"), ""), ...lineRows.map((row, index) =>
      new Option(tr("petEditor.line.entry", { line: index + 1, start: row.tokens[0]?.value, end: row.tokens[1]?.value }), String(index))));
    if (this.lineIndex === null || !lineRows[this.lineIndex]) this.lineIndex = null;
    this.showLine();
    this.showShapes();
    $("limitations").textContent = [...this.preview.model.limitations, tr("petEditor.view.turnLimit")].join("\n");
    this.showPart(); this.draw();
    $("status").textContent = result.warnings.length ? result.warnings.join(" ")
      : tr("petEditor.status.parts", { count: this.preview.model.balls.length });
  }

  stopPlayback() {
    this.playing = false;
    if (this.playHandle) cancelAnimationFrame(this.playHandle);
    this.playHandle = null;
    $("play").textContent = tr("petEditor.view.play");
    $("play").setAttribute("aria-pressed", "false");
  }

  play() {
    if (!this.preview || this.pending || !this.enabled) return;
    this.playing = true;
    $("play").textContent = tr("petEditor.view.pause");
    $("play").setAttribute("aria-pressed", "true");
    const started = performance.now(), first = Number($("frame").value), speed = Number($("speed").value);
    const tick = now => {
      if (!this.playing) return;
      const frame = (first + Math.floor((now - started) * 15 * speed / 1000)) % this.preview.model.frames.length;
      if (frame !== Number($("frame").value)) { $("frame").value = String(frame); this.draw(); }
      this.playHandle = requestAnimationFrame(tick);
    };
    this.playHandle = requestAnimationFrame(tick);
  }

  showShapes() {
    for (const [id, section, row, min, max] of shapes) {
      const token = this.fields.sections.get(section)?.[row]?.tokens[0];
      const input = $(id);
      input.min = String(Math.min(min, token?.value ?? min));
      input.max = String(Math.max(max, token?.value ?? max));
      if (token) input.value = String(token.value);
      $(`${id}-value`).value = token ? String(token.value) : tr("petEditor.shape.missing");
    }
  }

  partName(id) {
    const eyes = this.base.eyes;
    for (const side of ["left", "right"]) {
      if (eyes?.[side]?.ball === id) return tr(`petEditor.part.eye.${side}`, { id });
      if (eyes?.[side]?.iris === id) return tr(`petEditor.part.iris.${side}`, { id });
    }
    return tr(id >= this.base.baseBallCount ? "petEditor.part.added"
      : this.base.head.balls.includes(id) ? "petEditor.part.head"
        : this.base.feet.balls.includes(id) ? "petEditor.part.paw" : "petEditor.part.body", { id });
  }

  // The marks after a part's name: omitted in the file, hidden or locked in the view, and selected.
  partFlags(id, selected) {
    return [...(!this.preview.model.balls[id].visible ? [tr("petEditor.flag.omitted")] : []),
      ...(this.viewState.hidden.has(id) ? [tr("petEditor.flag.hidden")] : []),
      ...(this.viewState.locked.has(id) ? [tr("petEditor.flag.locked")] : []),
      ...(selected ? [selected] : [])];
  }

  showPart() {
    if (!this.fields || !this.preview) return;
    const ids = [...this.parts].sort((a, b) => a - b);
    $("parts").value = ids.length ? String(this.part) : "";
    for (const option of $("parts").options) {
      const id = Number(option.value);
      option.textContent = [this.partName(id), ...this.partFlags(id, this.parts.has(id) ? tr("petEditor.flag.selected") : null)].join(" ");
      option.disabled = !this.targetAllowed(id);
    }
    $("part-name").textContent = ids.length === 1 ? this.partName(ids[0]) : tr("petEditor.part.count", { count: ids.length });
    const notes = [ids.length
      ? tr("petEditor.selection.some", { count: ids.length, ids: ids.slice(0, 12).join(", ") + (ids.length > 12 ? ", ..." : "") })
      : tr("petEditor.selection.none")];
    for (const field of ["color", "size", "texture"]) {
      const values = ids.map(id => {
        const token = this.partToken(id, field);
        if (!token) return undefined;
        return field === "color" && this.fields.overrideToken(id, field) ? overrideColorIndex(token.value) : token.value;
      });
      const common = values.length && values[0] !== undefined && values.every(value => value === values[0]);
      $(field).value = common ? String(values[0]) : "";
      if (field !== "texture") $(field).placeholder = tr(ids.length ? "petEditor.placeholder.mixed" : "petEditor.placeholder.none");
    }
    if (ids.some(id => !this.fields.balls[id])) notes.push(tr("petEditor.selection.inherited"));
    if (ids.some(id => !this.partToken(id, "color") || !this.partToken(id, "texture"))) notes.push(tr("petEditor.selection.coat"));
    if (ids.some(id => this.fields.overrideToken(id, "color"))) notes.push(tr("petEditor.selection.override"));
    $("selection-info").textContent = notes.join(" ");
    if (ids.length > 1) $("size").placeholder = tr("petEditor.placeholder.resize");
    $("palette").querySelectorAll("button").forEach(button =>
      button.setAttribute("aria-pressed", String(button.dataset.color === $("color").value)));
    const added = ids.length === 1 && this.fields.balls[ids[0]]?.section === "add ball";
    for (const [column, name] of ["parent", "offset-x", "offset-y", "offset-z"].entries()) {
      $(name).value = added ? String(this.fields.token("add ball", ids[0] - this.base.baseBallCount, column).value) : "";
    }
    $("parent").max = String(Math.max(0, this.part - 1));
    const sourceKey = $("source-record").value, records = this.partRecords();
    $("source-record").replaceChildren(...records.map(({ section, index }) =>
      new Option(tr("petEditor.record.entry", { section, record: index + 1 }), `${section}:${index}`)));
    if (records.some(({ section, index }) => `${section}:${index}` === sourceKey)) $("source-record").value = sourceKey;
    if (!records.length) $("source-record").append(new Option(
      tr(this.parts.size ? "petEditor.record.inherited" : "petEditor.record.none"), ""));
    this.showInventory();
    this.controls();
  }

  targetAllowed(id) {
    return Number.isInteger(id) && id >= 0 && id < (this.preview?.model.balls.length ?? 0) &&
      !this.viewState.hidden.has(id) && !this.viewState.locked.has(id);
  }

  requireTargets(ids) {
    if (ids.some(id => !this.targetAllowed(id))) {
      throw new Error("This action targets a hidden, locked or unavailable part. Use Show all / Unlock all or recover it in Parts first.");
    }
  }

  changeViewState(action, ids = [...this.parts]) {
    if (!$("tool").disabled) {
      this.cancelGesture(); this.stopPlayback();
      const { hidden, locked } = this.viewState;
      if (action === "show") hidden.clear();
      else if (action === "unlock") locked.clear();
      else if (action === "show-one") ids.forEach(id => hidden.delete(id));
      else if (action === "unlock-one") ids.forEach(id => locked.delete(id));
      else if (action === "hide") ids.forEach(id => hidden.add(id));
      else if (action === "lock") ids.forEach(id => locked.add(id));
      else if (action === "isolate" && ids.length) {
        hidden.clear();
        this.preview.model.balls.forEach((_, id) => { if (!ids.includes(id)) hidden.add(id); });
      }
      this.parts = new Set([...this.parts].filter(id => this.targetAllowed(id)));
      if (!this.parts.has(this.part)) this.part = this.parts.values().next().value ?? 0;
      this.lineStart = null; this.lineIndex = null; this.hover = null;
      try { this.showLine(); this.showPart(); this.draw(); } catch (cause) { this.fail(cause); }
      $("status").textContent = tr("petEditor.status.viewState");
      if (scope.ownerDocument.activeElement?.disabled) {
        const recovery = $(action === "lock" ? "unlock-all" : "show-all");
        (recovery.disabled ? $("canvas") : recovery).focus({ preventScroll: true });
      }
    }
  }

  showInventory() {
    const list = $("part-list"), nodes = [];
    const query = $("part-search").value.trim().toLowerCase(), filter = $("part-filter").value;
    this.preview?.model.balls.forEach((ball, id) => {
      const name = this.partName(id), hidden = this.viewState.hidden.has(id), locked = this.viewState.locked.has(id);
      if (query && !(String(id) === query || (!/^\d+$/.test(query) && name.toLowerCase().includes(query)))) return;
      if ((filter === "base" && id >= this.base.baseBallCount) || (filter === "added" && id < this.base.baseBallCount) ||
          (filter === "selected" && !this.parts.has(id)) || (filter === "omitted" && ball.visible) ||
          (filter === "hidden" && !hidden) || (filter === "locked" && !locked)) return;
      const row = document.createElement("div"); row.className = "visual-part-row"; row.dataset.ball = String(id);
      const button = document.createElement("button");
      button.type = "button"; button.dataset.select = String(id);
      button.textContent = [name, ...this.partFlags(id, this.parts.has(id)
        ? tr(id === this.part ? "petEditor.flag.active" : "petEditor.flag.chosen") : null)].join(" ");
      button.title = id >= this.base.baseBallCount
        ? tr("petEditor.inventory.parent", { parent: this.base.attachments.balls[id - this.base.baseBallCount].parent })
        : tr(this.fields?.balls[id] ? "petEditor.inventory.localBase" : "petEditor.inventory.inheritedBase");
      const detail = document.createElement("small"); detail.textContent = button.title;
      button.append(document.createElement("br"), detail);
      button.setAttribute("aria-pressed", String(this.parts.has(id)));
      button.disabled = $("tool").disabled || !this.targetAllowed(id);
      button.addEventListener("click", event => {
        this.selectPart(id, event.ctrlKey || event.metaKey || event.shiftKey || $("add-selection").checked);
        $("part-list").querySelector(`[data-select="${id}"]`)?.focus({ preventScroll: true });
      });
      row.append(button);
      for (const [needed, kind, action] of [[hidden, "show", "show-one"], [locked, "unlock", "unlock-one"]]) {
        if (!needed) continue;
        const recover = document.createElement("button"); recover.type = "button";
        recover.textContent = tr(`petEditor.inventory.${kind}`);
        recover.setAttribute("aria-label", tr(`petEditor.inventory.${kind}Ball`, { id }));
        recover.disabled = $("tool").disabled;
        recover.addEventListener("click", () => {
          this.changeViewState(action, [id]);
          ($("part-list").querySelector(`[data-ball="${id}"] button:not(:disabled)`) ?? $("part-filter")).focus({ preventScroll: true });
        });
        row.append(recover);
      }
      nodes.push(row);
    });
    list.replaceChildren(...nodes);
    $("part-count").textContent = tr("petEditor.inventory.count", { count: nodes.length, total: this.preview?.model.balls.length ?? 0 });
  }

  topologyAllowed() {
    if (!this.enabled || !this.preview || this.pending || !$("consent").checked) throw new Error("Load an editable preview first.");
    if (this.result.previewState.mode !== "definition") {
      throw new Error("Use Selected definition preview to edit ball records in one life stage.");
    }
  }

  addBall(withLine = false) {
    try {
      this.topologyAllowed();
      if (this.parts.size !== 1) throw new Error("Select one attachment parent.");
      const id = this.preview.model.balls.length;
      if (this.preview.model.balls[this.part].addGroup > 0) throw new Error("Select a parent outside an inactive utility add group.");
      const color = this.preview.model.balls[this.part].colorIndex;
      let bytes = appendBall(this.selection.bytes, this.base.baseBallCount, id, this.part, color), line = null;
      if (withLine) {
        const connection = connectBalls(bytes, this.base.baseBallCount, id + 1, this.preview.model.lines.length, this.part, id);
        bytes = connection.bytes; line = connection.index;
      }
      void this.editBytes(bytes, tr(withLine ? "petEditor.edit.addBallLine" : "petEditor.edit.addBall", { id }), id, null, line);
    } catch (cause) { this.fail(cause); }
  }

  hideBalls(hide) {
    try {
      this.topologyAllowed();
      const model = this.preview.model;
      const hidden = model.balls.flatMap((ball, id) => !ball.visible ? [id] : []);
      const bytes = omitBalls(this.selection.bytes, this.base.baseBallCount, model.balls.length,
        [...this.parts], hide, hidden);
      void this.editBytes(bytes, tr(hide ? "petEditor.edit.omit" : "petEditor.edit.restore", { count: this.parts.size }));
    } catch (cause) { this.fail(cause); }
  }

  positionBall(axis = null, delta = 0) {
    try {
      this.topologyAllowed();
      if (this.parts.size !== 1) throw new Error("Select one added ball.");
      const offsets = ["x", "y", "z"].map(name => $("offset-" + name).value.trim() === ""
        ? NaN : Number($("offset-" + name).value));
      if (axis !== null) offsets[axis] += delta;
      const parent = $("parent").value.trim() === "" ? NaN : Number($("parent").value);
      if (parent !== this.base.attachments.balls[this.part - this.base.baseBallCount]?.parent) this.requireTargets([parent]);
      const bytes = positionBall(this.selection.bytes, this.base.baseBallCount, this.preview.model.balls.length,
        this.part, parent, offsets);
      void this.editBytes(bytes, tr("petEditor.edit.position", { id: this.part }));
    } catch (cause) { this.fail(cause); this.showPart(); }
  }

  showLine() {
    const row = this.fields?.sections.get("linez")?.[this.lineIndex];
    $("lines").value = row ? String(this.lineIndex) : "";
    const defaults = ["", "", 0, -1, -1, -1, 100, 100];
    lineFields.forEach((field, column) => {
      $(`line-${field}`).value = String(row?.tokens[column]?.value ?? defaults[column]);
    });
    this.controls();
  }

  selectLine(index) {
    const row = this.fields?.sections.get("linez")?.[index];
    if (row && row.tokens.slice(0, 2).some(token => !this.targetAllowed(token.value))) {
      $("status").textContent = tr("petEditor.status.lineBlocked");
      this.showLine(); return;
    }
    this.lineIndex = Number.isInteger(index) && index >= 0 &&
      this.fields?.sections.get("linez")?.[index] ? index : null;
    $("line-tools").open = true;
    this.showLine(); this.draw();
  }

  connectLine(start, end) {
    try {
      this.topologyAllowed();
      this.requireTargets([start, end]);
      const connection = connectBalls(this.selection.bytes, this.base.baseBallCount,
        this.preview.model.balls.length, this.preview.model.lines.length, start, end);
      this.lineStart = null;
      if (connection.bytes === this.selection.bytes) {
        this.selectLine(connection.index);
        $("status").textContent = tr("petEditor.status.lineExists", { line: connection.index + 1 });
      } else void this.editBytes(connection.bytes, tr("petEditor.edit.connect", { start, end }), null, this.fit, connection.index);
    } catch (cause) { this.lineStart = null; this.controls(); this.draw(); this.fail(cause); }
  }

  updateLine(remove = false) {
    try {
      this.topologyAllowed();
      if (this.lineIndex === null) throw new Error("Choose a common line row first.");
      this.requireTargets(this.fields.sections.get("linez")[this.lineIndex].tokens.slice(0, 2).map(token => token.value));
      const args = [this.selection.bytes, this.base.baseBallCount, this.preview.model.balls.length,
        this.preview.model.lines.length, this.lineIndex];
      const values = lineFields.map(field => $(`line-${field}`).value.trim() === ""
        ? NaN : Number($(`line-${field}`).value));
      if (!remove) this.requireTargets(values.slice(0, 2));
      const bytes = remove ? removeLine(...args) : editLine(...args, values);
      void this.editBytes(bytes, tr(remove ? "petEditor.edit.removeLine" : "petEditor.edit.editLine", { line: this.lineIndex + 1 }),
        null, this.fit, remove ? -1 : this.lineIndex);
    } catch (cause) { this.fail(cause); }
  }

  editPart(field, value) {
    try {
      if (!this.parts.size) throw new Error("Select at least one part to edit.");
      if (field === "color" && (value < 0 || value >= this.base.palette.length)) {
        throw new Error(`Choose a native palette index from 0 to ${this.base.palette.length - 1}.`);
      }
      if (field === "texture" && (value < -1 || value >= (this.fields.sections.get("texture list")?.length ?? 0))) {
        throw new Error("Choose an existing texture or no texture.");
      }
      const changes = [...this.parts].map(id => {
        const token = this.partToken(id, field);
        if (!token) throw new Error("This field is inherited or unavailable; select its defining LNZ resource.");
        if (field === "color" && this.fields.overrideToken(id, field)) {
          if (overrideColorIndex(value) !== value) {
            throw new Error(`Native override code ${value} means palette ${overrideColorIndex(value)}; choose the effective palette index.`);
          }
          return { token, value: overrideColorIndex(token.value) === value ? token.value : value };
        }
        return { token, value };
      });
      const fieldName = tr(`petEditor.field.${field}`);
      void this.editBatch(changes, this.parts.size === 1
        ? tr("petEditor.edit.partField", { part: this.partName(this.part), field: fieldName })
        : tr("petEditor.edit.partsField", { field: fieldName, count: this.parts.size }));
    } catch (cause) { this.fail(cause); this.showPart(); }
  }

  edit(token, value, label) {
    return this.editBatch([{ token, value }], label);
  }

  async editBatch(changes, label) {
    try { await this.editBytes(changeLnzNumbers(this.selection.bytes, changes), label); }
    catch (cause) { this.fail(cause); this.showPart(); }
  }

  async editBytes(bytes, label, selectAfter = null, viewFit = null, lineAfter = null) {
    if (!this.enabled || !this.preview || this.pending || !$("consent").checked) return;
    $("error").hidden = true;
    if (bytes.length === this.selection.bytes.length && bytes.every((value, index) => value === this.selection.bytes[index])) {
      $("status").textContent = tr("petEditor.status.noChange");
      return;
    }
    const selection = this.selection;
    this.cancel();
    const ticket = this.generation;
    this.controller = new AbortController();
    this.pending = true; this.controls();
    $("status").textContent = tr("petEditor.status.checking", { label });
    try {
      const result = await this.request(bytes, this.controller.signal);
      if (ticket !== this.generation) { result.renderer.dispose(); return; }
      if (viewFit) result.viewFit = viewFit;
      this.dropPrepared();
      this.prepared = { key: selection.key, bytes, result };
      this.commit(selection, bytes, label);
      if (selectAfter !== null) this.selectPart(selectAfter);
      if (lineAfter !== null) this.selectLine(lineAfter);
    } catch (cause) {
      if (ticket === this.generation) {
        this.dropPrepared(); this.fail(cause); this.showPart(); this.showShapes();
      }
    } finally {
      if (ticket === this.generation) { this.pending = false; this.controls(); }
    }
  }

  // The sliders' view: degrees rounded to the game's 1/256 of a turn.
  view() {
    const rotation = turn(0);
    for (const [id, field] of viewSliders) rotation[field] = Math.round(Number($(id).value) * 256 / 360);
    return rotation;
  }

  draw() {
    const context = this.context, canvas = context.canvas;
    context.clearRect(0, 0, canvas.width, canvas.height);
    if (!this.preview) {
      context.fillStyle = "#5b6a61"; context.textAlign = "center"; context.font = "22px Georgia";
      context.fillText(tr(!this.selection ? "petEditor.canvas.none" : "petEditor.canvas.preparing"),
        canvas.width / 2, canvas.height / 2);
      context.font = "15px sans-serif";
      context.fillText(tr("petEditor.canvas.errors"), canvas.width / 2, canvas.height / 2 + 30);
      this.points = [];
      return;
    }
    // A view change builds a renderer turned to the new view, as a drag step builds one; its new model is framed anew.
    const rotation = this.view();
    if (!this.gesture && !sameView(views.get(this.preview), rotation)) {
      try { this.setPreview(this.makeRenderer(this.result)); } catch (cause) { this.fail(cause); }
    }
    const geometry = (this.gesture?.renderer ?? this.preview).model;
    const shown = this.gesture?.renderer ?? this.drawer(), frame = Number($("frame").value);
    $("view").value = Object.keys(viewPresets).find(key => sameView(viewPresets[key], rotation)) ?? "custom";
    for (const [id] of viewSliders) $(id).title = tr("petEditor.view.degrees", { angle: Number($(id).value) });
    const radius = index => geometry.frameRadii?.[frame][index] ?? geometry.balls[index].radius;
    if (!this.gesture && this.fit?.model !== geometry) {
      let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
      geometry.frames.forEach((_, index) => {
        for (const point of projectModel(geometry, 0, 0, 1, index)) {
          if (!geometry.balls[point.index].visible) continue;
          const radius = geometry.frameRadii?.[index][point.index] ?? geometry.balls[point.index].radius;
          left = Math.min(left, point.x - radius); right = Math.max(right, point.x + radius);
          top = Math.min(top, point.y - radius); bottom = Math.max(bottom, point.y + radius);
        }
      });
      this.fit = { model: geometry, left, right, top, bottom };
    }
    const { left, right, top, bottom } = this.fit;
    const scale = Math.min(4, Math.min(Math.max(1, canvas.width - 70) / Math.max(1, right - left),
      Math.max(1, canvas.height - 55) / Math.max(1, bottom - top)) * Number($("zoom").value));
    this.viewScale = scale;
    const x = canvas.width / 2 + this.pan.x, y = canvas.height - 28 + this.pan.y;
    // drawModel centres the frame on its own visible bounds; moving the origin by the difference keeps the clip's
    // framing, so a ball is drawn where this.points places it.
    const drawn = frameBounds(shown.model, frame);
    const origin = Number.isFinite(drawn.left + drawn.right + drawn.bottom)
      ? { x: x + ((drawn.left + drawn.right) / 2 - (left + right) / 2) * scale, y: y + (drawn.bottom - bottom) * scale }
      : { x, y };
    shown.draw(context, frame, $("textures").checked, { x: origin.x, y: origin.y, angle: 0, viewScale: scale });
    const basis = actorBasis(views.get(shown));
    context.save(); context.lineWidth = 2; context.font = "11px sans-serif"; context.textAlign = "center";
    ["#b5453d", "#33764d", "#416eb6"].forEach((color, axis) => {
      const x = canvas.width - 40, y = 38, dx = basis[0][axis] * 22, dy = basis[1][axis] * 22;
      context.strokeStyle = color; context.fillStyle = color;
      context.beginPath(); context.moveTo(x, y); context.lineTo(x + dx, y + dy); context.stroke();
      context.fillText("XYZ"[axis], x + dx * 1.35, y + dy * 1.35 + 4);
    });
    context.restore();
    $("frame-label").textContent = `${frame + 1} / ${geometry.frames.length}`;
    this.points = projectModel(geometry, 0, 0, 1, frame).map(point => ({
      id: point.index, depth: point.depth, x: x + (point.x - (left + right) / 2) * scale,
      y: y + (point.y - bottom) * scale, radius: radius(point.index) * scale,
      visible: geometry.balls[point.index].visible && !geometry.balls[point.index].whiskerTip && !this.viewState.hidden.has(point.index),
    }));
    for (const id of this.parts) {
      const selected = this.points[id];
      if (selected?.visible && selected.radius) {
        context.strokeStyle = "#e96b36"; context.lineWidth = 3;
        context.beginPath(); context.arc(selected.x, selected.y, selected.radius + 4, 0, Math.PI * 2); context.stroke();
      }
    }
    const row = this.fields?.sections.get("linez")?.[this.lineIndex];
    const a = this.points[this.lineStart ?? row?.tokens[0]?.value];
    const b = this.lineStart !== null ? this.hover : this.points[row?.tokens[1]?.value];
    if (a?.visible && b && (this.lineStart !== null || b.visible)) {
      context.save(); context.strokeStyle = "#7653a6"; context.lineWidth = 2; context.setLineDash([5, 4]);
      context.beginPath(); context.moveTo(a.x, a.y); context.lineTo(b.x, b.y); context.stroke(); context.restore();
    }
    if (this.pointer?.mode === "select" && this.pointer.moved && this.pointer.end) {
      context.save(); context.strokeStyle = "#286553"; context.fillStyle = "#28655322"; context.lineWidth = 1;
      const { x, y, end } = this.pointer;
      context.fillRect(x, y, end.x - x, end.y - y); context.strokeRect(x, y, end.x - x, end.y - y);
      context.restore();
    }
    if (this.parts.size >= 2 && ($("tool").value.startsWith("group-") || this.gesture?.pivotScreen)) {
      const pivot = this.gesture?.pivotScreen ?? this.pivotScreen(groupPivot(geometry, [...this.parts], frame, this.part, $("pivot").value));
      context.save(); context.strokeStyle = "#a34089"; context.lineWidth = 2;
      context.beginPath(); context.moveTo(pivot.x - 8, pivot.y); context.lineTo(pivot.x + 8, pivot.y);
      context.moveTo(pivot.x, pivot.y - 8); context.lineTo(pivot.x, pivot.y + 8); context.stroke(); context.restore();
    }
  }

  selectPart(id, toggle = false) {
    if (!this.enabled || !this.preview || this.pending) return;
    if (!this.targetAllowed(id)) {
      $("status").textContent = tr("petEditor.status.partBlocked");
      this.showPart(); return;
    }
    if (toggle) {
      if (this.parts.has(id)) this.parts.delete(id);
      else this.parts.add(id);
    } else this.parts = new Set([id]);
    this.part = this.parts.has(id) ? id : this.parts.values().next().value ?? 0;
    this.showPart(); this.draw();
  }

  selectGroup(group) {
    if (!this.enabled || !this.preview || this.pending) return;
    const members = group === "head" ? new Set(this.base.head.balls)
      : group === "paws" ? new Set(this.base.feet.balls) : null;
    this.parts = new Set(this.points.filter(point => group !== "clear" && point.visible && point.radius > 0 && this.targetAllowed(point.id) &&
      (!members || members.has(point.id))).map(point => point.id));
    this.part = this.parts.values().next().value ?? 0;
    this.showPart(); this.draw();
  }

  chooseTool(tool) {
    $("tool").value = tool;
    $("tool").dispatchEvent(new Event("change"));
    $("canvas").focus({ preventScroll: true });
  }

  revealPanel(id, focus = false) {
    const panel = $(id), sidebar = panel.closest(".visual-properties");
    panel.open = true;
    sidebar.scrollTop += panel.getBoundingClientRect().top - sidebar.getBoundingClientRect().top -
      sidebar.querySelector(".visual-property-nav").getBoundingClientRect().height - 16;
    if (focus) panel.querySelector("summary").focus({ preventScroll: true });
  }

  partRecords() {
    const ball = this.fields?.balls[this.part];
    if (!this.parts.size || !this.fields || !this.preview) return [];
    const records = [];
    if (ball && this.fields.sections.get("ballz info")?.length === this.base.baseBallCount &&
        !this.fields.conditionalSections.has(ball.section)) {
      records.push({ section: ball.section, index: ball.row, row: this.fields.sections.get(ball.section)[ball.row] });
    }
    for (const section of ["move", "color info override", "ball size override", "outline color override"]) {
      this.fields.sections.get(section)?.forEach((row, index) => {
        if (row.tokens[0]?.value === this.part) records.push({ section, index, row });
      });
    }
    return records;
  }

  activeRecord() {
    const records = this.partRecords();
    return (records.find(({ section, index }) => `${section}:${index}` === $("source-record").value) ?? records[0])?.row ?? null;
  }

  revealSource(record) {
    if (!record || !this.enabled || this.pending) throw new Error("No committed local record is available for this selection.");
    const text = editorElement("text");
    const start = this.fields.text.slice(0, record.start).replace(/\r\n|\r/g, "\n");
    editorElement("advanced").open = true;
    text.focus({ preventScroll: true });
    text.setSelectionRange(start.length, start.length + record.sourceText.length);
    text.scrollTop = Math.max(0, start.split("\n").length - 3) * parseFloat(getComputedStyle(text).lineHeight);
  }

  showSourceRecord(offset) {
    if (!this.enabled || this.pending || !this.fields || !this.preview) {
      throw new Error("Finish preview validation and apply or discard the text draft before navigating.");
    }
    const { section, index, row } = lnzRecordAt(this.fields, offset);
    if (["ballz info", "add ball", "linez"].includes(section) && this.fields.conditionalSections.has(section)) {
      throw new Error("Resolve the random branches before mapping this section's record IDs.");
    }
    let ids;
    if (section === "ballz info") {
      if (this.fields.sections.get(section).length !== this.base.baseBallCount) {
        throw new Error("Inherited/incomplete Ballz Info cannot be mapped safely in this resource.");
      }
      ids = [index];
    } else if (section === "add ball") {
      if (this.fields.balls.length !== this.preview.model.balls.length) throw new Error("Inherited added-ball IDs cannot be mapped safely here.");
      ids = [this.base.baseBallCount + index];
    } else if (["move", "color info override", "ball size override", "outline color override"].includes(section)) {
      ids = [row.tokens[0]?.value];
    } else if (section === "linez") {
      if (this.preview.model.lines.length !== this.fields.sections.get(section).length) {
        throw new Error("Inherited Linez cannot be mapped safely in this resource.");
      }
      ids = row.tokens.slice(0, 2).map(token => token.value);
      if (ids.length !== 2) throw new Error("Choose a complete Linez record.");
    } else throw new Error("This record has no supported ball/line mapping. Source bytes are unchanged.");
    this.requireTargets(ids);
    this.cancelGesture(); this.stopPlayback();
    this.parts = new Set(ids); this.part = ids.at(-1); this.lineStart = null;
    this.lineIndex = section === "linez" ? index : null;
    this.showLine(); this.showPart(); this.draw();
    $("canvas").focus({ preventScroll: true });
    $("status").textContent = tr(ids.some(id => !this.preview.model.balls[id].visible) ? "petEditor.status.recordOmitted"
      : "petEditor.status.record", { section, record: index + 1 });
  }

  showAssets() {
    const nodes = [], kind = $("asset-kind").value, query = $("asset-search").value.trim().toLowerCase();
    const localTextures = this.fields?.sections.get("texture list") ?? [];
    const entries = kind === "color" ? (this.base?.palette ?? []).map((color, index) => ({ index, name: color }))
      : [{ index: -1, name: tr("petEditor.asset.noTexture") }, ...localTextures.map((row, index) => ({ index, name: row.text })),
        ...[...new Set([...(this.result?.pixels.keys() ?? [])].map(key => Number(key.split(":")[0])))]
          .filter(index => index >= localTextures.length).map(index => ({ index, name: tr("petEditor.asset.inherited"), inherited: true }))];
    for (const { index, name, inherited = false } of entries) {
      if (query && !(String(index) === query || name.toLowerCase().includes(query))) continue;
      const button = document.createElement("button"); button.type = "button";
      button.dataset.asset = String(index); button.dataset.kind = kind;
      const canvas = document.createElement("canvas"); canvas.width = 44; canvas.height = 44;
      const target = canvas.getContext("2d");
      if (!target) throw new Error("Canvas 2D is required for asset thumbnails.");
      let description;
      if (kind === "color") {
        target.fillStyle = name; target.fillRect(0, 0, 44, 44);
        description = tr("petEditor.asset.paletteInfo", { index, color: name });
      } else {
        const match = [...(this.result?.pixels ?? [])].find(([key]) => key.startsWith(`${index}:`));
        if (match) {
          const [key, source] = match, image = new OffscreenCanvas(source.width, source.height);
          const ctx = image.getContext("2d");
          if (!ctx) throw new Error("Canvas 2D is required for asset thumbnails.");
          ctx.putImageData(new ImageData(source.data, source.width, source.height), 0, 0);
          target.imageSmoothingEnabled = false; target.drawImage(image, 0, 0, 44, 44);
          description = tr("petEditor.asset.textureInfo", { name, width: source.width, height: source.height, palette: key.split(":")[1] });
        } else {
          target.fillStyle = "#edece5"; target.fillRect(0, 0, 44, 44);
          target.fillStyle = "#596b5e"; target.font = "10px sans-serif";
          target.fillText(tr(index < 0 ? "petEditor.asset.solid" : "petEditor.asset.noImage"), 2, 25);
          description = index < 0 ? tr("petEditor.asset.solidInfo") : tr("petEditor.asset.missingInfo", { name });
        }
      }
      const label = document.createElement("span"); label.textContent = `${index}: ${name}`;
      button.append(canvas, label); button.title = description;
      button.setAttribute("aria-pressed", String(this.browsedAsset?.kind === kind && this.browsedAsset.index === index));
      button.addEventListener("click", () => {
        this.browsedAsset = { kind, index, inherited, description };
        $("asset-list").querySelectorAll("button").forEach(item =>
          item.setAttribute("aria-pressed", String(item === button)));
        this.controls();
      });
      nodes.push(button);
    }
    $("asset-list").replaceChildren(...nodes);
    if (!this.browsedAsset) $("asset-info").textContent = tr("petEditor.asset.entries", { count: nodes.length });
  }

  lineHit(event) {
    const rows = this.fields?.sections.get("linez") ?? [];
    if (!this.preview || rows.length !== this.preview.model.lines.length) return null;
    const point = this.canvasPoint(event), hits = [];
    this.preview.model.lines.forEach((line, index) => {
      const a = this.points[line.start], b = this.points[line.end];
      if (this.viewState && (!this.targetAllowed(line.start) || !this.targetAllowed(line.end))) return;
      if (!a?.visible || !b?.visible || (line.startWidth <= 0 && line.endWidth <= 0)) return;
      const vertices = lineVertices(a, b, a.radius * line.startWidth, b.radius * line.endWidth);
      if (!vertices) return;
      const sides = vertices.map((p, i) => {
        const next = vertices[(i + 1) % vertices.length];
        return (next.x - p.x) * (point.y - p.y) - (next.y - p.y) * (point.x - p.x);
      });
      if (sides.every(value => value >= 0) || sides.every(value => value <= 0)) {
        hits.push({ index, depth: (a.depth + b.depth) / 2 });
      }
    });
    return hits.sort((a, b) => a.depth - b.depth || a.index - b.index)[0]?.index ?? null;
  }

  closeContextMenu(focus = false) {
    const menu = $("context-menu");
    if (menu.hidden) return;
    const restoreFocus = focus || menu.contains(scope.ownerDocument.activeElement);
    menu.hidden = true;
    $("canvas").setAttribute("aria-expanded", "false");
    if (restoreFocus) $("canvas").focus({ preventScroll: true });
  }

  menuKey(event) {
    if (["Escape", "Tab"].includes(event.key)) {
      event.preventDefault(); this.closeContextMenu(true); return;
    }
    const buttons = [...$("context-menu").querySelectorAll("button:not(:disabled)")];
    const index = buttons.indexOf(scope.ownerDocument.activeElement);
    let next;
    if (event.key === "ArrowDown") next = (index + 1) % buttons.length;
    else if (event.key === "ArrowUp") next = (index - 1 + buttons.length) % buttons.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = buttons.length - 1;
    if (next !== undefined) {
      event.preventDefault(); buttons[next]?.focus();
    }
  }

  openContextMenu(event, keyboard = false) {
    event.preventDefault();
    this.cancelGesture(); this.stopPlayback(); this.closeContextMenu();
    const ready = !$("tool").disabled;
    const hit = ready ? keyboard ? this.parts.size ? this.points[this.part] : null : this.hit(event) : null;
    const line = ready ? keyboard
      ? $("tool").value === "line" && this.lineStart === null ? this.lineIndex : null
      : hit ? null : this.lineHit(event) : null;
    if (line !== null) this.selectLine(line);
    else if (hit) {
      if (!this.parts.has(hit.id)) this.selectPart(hit.id);
      else { this.part = hit.id; this.showPart(); this.draw(); }
    }
    const menu = $("context-menu"), title = document.createElement("div"), note = document.createElement("div");
    title.className = "visual-context-title"; note.className = "visual-context-note";
    title.textContent = line !== null ? tr("petEditor.menu.line", { line: line + 1 })
      : tr(hit ? "petEditor.menu.ball" : "petEditor.menu.canvas", { id: hit?.id ?? 0, count: this.parts.size });
    const saved = this.result?.previewState.mode !== "definition";
    const reason = tr(!ready ? "petEditor.menu.reason.ready" : saved ? "petEditor.menu.reason.saved" : "petEditor.menu.reason.tables");
    note.textContent = !ready || saved ? reason : tr("petEditor.menu.note");
    menu.replaceChildren(title, note);
    const action = (id, label, run, disabled = false, why = reason) => {
      const button = document.createElement("button");
      button.type = "button"; button.role = "menuitem"; button.tabIndex = -1;
      button.dataset.action = id; button.textContent = label; button.disabled = disabled;
      if (disabled) { button.title = why; const hint = document.createElement("small"); hint.textContent = why; button.append(hint); }
      button.addEventListener("click", () => {
        this.closeContextMenu(true);
        try { run(); } catch (cause) { this.fail(cause); }
      });
      menu.append(button);
    };
    const visualAction = (id, key) => action(id, tr(key), () => $(id).click(), $(id).disabled);
    const separator = () => menu.append(document.createElement("hr"));
    if (saved && ready) action("definition", tr("petEditor.menu.definition"), () => {
      $("age-mode").value = "definition"; $("age-mode").dispatchEvent(new Event("change"));
    });
    let source;
    if (line !== null) {
      source = this.fields.sections.get("linez")[line];
      action("line-properties", tr("petEditor.menu.lineProperties"), () => this.revealPanel("line-tools", true));
      action("line-endpoints", tr("petEditor.menu.lineEndpoints"), () => {
        const row = this.fields.sections.get("linez")[line];
        this.selectPart(row.tokens[0].value); this.selectPart(row.tokens[1].value, true);
        this.chooseTool("select");
      });
      visualAction("remove-line", "petEditor.menu.removeLine");
    } else if (this.parts.size && ready) {
      source = this.activeRecord();
      if (hit && this.parts.size > 1) {
        action("select-only", tr("petEditor.menu.selectOnly", { id: hit.id }), () => this.selectPart(hit.id));
      }
      for (const [tool, key] of [["move", "petEditor.menu.move"], ["resize", "petEditor.menu.resize"],
        ...(this.parts.size > 1 ? [["group-rotate", "petEditor.menu.groupRotate"], ["group-scale", "petEditor.menu.groupScale"]] : [])]) {
        action(tool, tr(key), () => this.chooseTool(tool), $("hide-balls").disabled);
      }
      action("properties", tr("petEditor.menu.properties"), () => this.revealPanel("coat-tools", true));
      separator();
      if (this.parts.size === 2) visualAction("connect-selection", "petEditor.menu.connectSelection");
      if (hit) action("start-line", tr("petEditor.menu.startLine", { id: hit.id }), () => {
        this.chooseTool("line"); this.startLine(hit.id);
      }, $("connect-line").disabled);
      if (this.parts.size === 1) {
        visualAction("add-ball", "petEditor.menu.addBall");
        visualAction("add-ball-line", "petEditor.menu.addBallLine");
      }
      visualAction("hide-balls", "petEditor.menu.omit");
      visualAction("view-hide", "petEditor.menu.hide");
      visualAction("isolate", "petEditor.menu.isolate");
      visualAction("lock", "petEditor.menu.lock");
      if ([...this.parts].some(id => !this.preview.model.balls[id].visible)) {
        visualAction("restore-balls", "petEditor.menu.restore");
      }
    }
    if (source) action("source", tr("petEditor.menu.source"), () => this.revealSource(source), !ready);
    separator();
    visualAction("select-visible", "petEditor.menu.selectVisible");
    visualAction("select-clear", "petEditor.menu.selectClear");
    visualAction("show-all", "petEditor.menu.showAll");
    visualAction("unlock-all", "petEditor.menu.unlockAll");
    action("rotate", tr("petEditor.menu.orbit"), () => this.chooseTool("rotate"), !ready);
    visualAction("fit", "petEditor.menu.fit");
    separator();
    for (const id of ["undo", "redo"]) {
      const button = editorElement(id);
      action(id, button.disabled ? tr(`petEditor.menu.${id}`) : tr(`petEditor.menu.${id}Label`, { label: button.title }),
        () => button.click(), button.disabled, tr(ready ? `petEditor.menu.no.${id}` : "petEditor.menu.notReady"));
    }
    const rect = $("canvas").getBoundingClientRect(), doc = scope.ownerDocument;
    const point = keyboard && hit?.visible ? { x: rect.left + hit.x * rect.width / $("canvas").width,
      y: rect.top + hit.y * rect.height / $("canvas").height } : { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    menu.hidden = false; menu.style.left = "0px"; menu.style.top = "0px"; menu.scrollTop = 0;
    const bounds = menu.getBoundingClientRect();
    menu.style.left = `${Math.max(8, Math.min(keyboard ? point.x : event.clientX, doc.documentElement.clientWidth - bounds.width - 8))}px`;
    menu.style.top = `${Math.max(8, Math.min(keyboard ? point.y : event.clientY, doc.defaultView.innerHeight - bounds.height - 8))}px`;
    $("canvas").setAttribute("aria-expanded", "true");
    menu.tabIndex = -1;
    (menu.querySelector("button:not(:disabled)") ?? menu).focus({ preventScroll: true });
  }

  startLine(id) {
    this.topologyAllowed();
    this.requireTargets([id]);
    this.lineStart = id; this.selectPart(id);
    $("line-start").value = String(id); $("line-end").value = "";
    $("line-tools").open = true; this.controls(); this.draw();
  }

  pick(event) {
    if (!this.preview || !this.enabled || this.pending) return;
    const hit = this.hit(event);
    if ($("tool").value === "line" && !event.shiftKey && !event.ctrlKey && !event.metaKey) {
      if (!hit) return;
      try {
        this.topologyAllowed();
        if (this.lineStart === null) {
          this.startLine(hit.id);
        } else this.connectLine(this.lineStart, hit.id);
      } catch (cause) { this.fail(cause); }
      return;
    }
    if (hit) this.selectPart(hit.id, event.shiftKey || event.ctrlKey || event.metaKey || $("add-selection").checked);
    else if (!event.shiftKey && !event.ctrlKey && !event.metaKey && !$("add-selection").checked) this.selectGroup("clear");
  }

  canvasPoint(event) {
    const canvas = $("canvas"), rect = canvas.getBoundingClientRect();
    return { x: (event.clientX - rect.left) * canvas.width / rect.width,
      y: (event.clientY - rect.top) * canvas.height / rect.height };
  }

  hit(event) {
    const { x, y } = this.canvasPoint(event);
    const hits = this.hitsAt({ x, y });
    return this.hover && Math.hypot(x - this.hover.x, y - this.hover.y) <= 3
      ? hits.find(point => point.id === this.hover.choice) ?? hits[0] : hits[0];
  }

  hitsAt({ x, y }) {
    return this.points.filter(point => point.visible && point.radius > 0 && this.targetAllowed(point.id) &&
      Math.hypot(point.x - x, point.y - y) <= point.radius).sort((a, b) => a.depth - b.depth || a.id - b.id);
  }

  cycleOverlap() {
    if (!this.hover || this.pointer || !this.preview || !this.enabled || this.pending) return;
    const hits = this.hitsAt(this.hover);
    if (!hits.length) { $("hover").textContent = tr("petEditor.hover.none"); return; }
    const current = hits.findIndex(point => point.id === (this.hover.choice ?? hits[0].id));
    const next = hits[(current + 1) % hits.length];
    this.hover.choice = next.id;
    this.selectPart(next.id);
    $("hover").textContent = tr("petEditor.hover.overlaps", { id: next.id, count: hits.length });
  }

  pointerDown(event) {
    if (!this.preview || !this.enabled || this.pending || this.pointer || ![0, 1].includes(event.button)) return;
    const mode = event.button === 1 ? "pan" : event.ctrlKey || event.metaKey ? "select"
      : event.shiftKey ? (event.altKey ? "resize" : "move") : $("tool").value;
    this.pointer = { ...this.canvasPoint(event), id: event.pointerId, mode, hit: this.hit(event),
      pan: { ...this.pan }, angle: Number($("angle").value), moved: false,
      parts: new Set(this.parts), part: this.part, additive: event.ctrlKey || event.metaKey || $("add-selection").checked,
      subtract: event.altKey };
    $("canvas").focus({ preventScroll: true });
    $("canvas").setPointerCapture(event.pointerId);
    this.stopPlayback();
    event.preventDefault();
  }

  // A renderer of a gesture's step, turned to the drawn preview's view and drawn without the balls hidden in the view;
  // the measurements read only frames and radii, which hiding does not change.
  gestureRenderer(model) {
    return this.makeRenderer({ ...this.result, base: model }, this.viewState.hidden, views.get(this.preview));
  }

  groupGesture(ids, active, mode) {
    const edit = groupManipulation(this.selection.bytes, this.base, ids, mode);
    const render = values => this.gestureRenderer(edit.model(values));
    const frame = Number($("frame").value), rotation = views.get(this.preview), scale = this.viewScale;
    const label = tr(mode === "move" ? "petEditor.edit.moveBalls" : "petEditor.edit.resizeBalls", { count: ids.length });
    const gesture = { edit, render, values: edit.values, renderer: this.preview, label };
    if (mode === "move") {
      const movement = groupMovement(this.base, ids, frame, rotation,
        scale * this.preview.model.scaleStats.points / 256, active);
      const origin = projectModel(this.preview.model, 0, 0, scale, frame);
      const tolerance = Math.max(3, scale * 3) + viewRounding(rotation) * scale;
      gesture.advance = (dx, dy, axis) => {
        const delta = movement(dx, dy, axis);
        const values = edit.values.map((row, index) => row.map((value, axis) =>
          Math.round(value + delta.offsets[index][axis])));
        const renderer = render(values), projected = projectModel(renderer.model, 0, 0, scale, frame);
        if (ids.some(id => Math.hypot(projected[id].x - origin[id].x - delta.screen[0],
          projected[id].y - origin[id].y - delta.screen[1]) > tolerance)) {
          renderer.dispose();
          throw new Error("Native rounding or coordinate wrapping prevents this group translation. Use a smaller move or adjust its projections.");
        }
        return { values, renderer };
      };
    } else {
      const radius = renderer => renderer.model.frameRadii[frame][active] * scale;
      const up = Math.min(32, ...edit.values.map(row => 32767 - row[0]));
      const down = Math.min(32, ...edit.values.map(row => row[0] + 32768));
      const step = up > 0 ? up : -down;
      if (!step) throw new Error("No shared size adjustment fits the selected balls' native limits.");
      const probe = render(edit.values.map(row => [row[0] + step]));
      const factor = (radius(probe) - radius(this.preview)) / step;
      probe.dispose();
      if (Math.abs(factor) < .001) throw new Error("The grabbed ball's size is clamped; grab a different selected ball or use Resize selection.");
      gesture.advance = (dx, dy) => {
        const delta = Math.round((dx - dy) / factor);
        const values = edit.values.map(row => [row[0] + delta]);
        return { values, renderer: render(values) };
      };
    }
    return gesture;
  }

  // The pivot is a point of the drawn frames, which carry the view's turn.
  pivotScreen([x, y]) {
    const canvas = $("canvas");
    const { left, right, bottom } = this.fit;
    return { x: canvas.width / 2 + this.pan.x +
      (x - (left + right) / 2) * this.viewScale,
    y: canvas.height - 28 + this.pan.y + (y - bottom) * this.viewScale };
  }

  layoutEdit() {
    this.topologyAllowed();
    const ids = [...this.parts].sort((a, b) => a - b), frame = Number($("frame").value);
    const rotation = views.get(this.preview);
    const edit = groupManipulation(this.selection.bytes, this.base, ids, "move");
    const layout = groupLayout(this.base, this.preview.model, ids, frame, this.part, $("pivot").value, rotation);
    return {
      edit, pivotScreen: this.pivotScreen(layout.pivot),
      evaluate: (kind, amount, axis) => {
        const result = layout.transform(kind, amount, axis);
        const values = edit.values.map((row, index) => row.map((value, axis) => Math.round(value + result.offsets[index][axis])));
        const renderer = this.gestureRenderer(edit.model(values));
        const tolerance = Math.max(3, renderer.model.scaleStats.points / 256 * 3) + viewRounding(rotation);
        if (ids.some((id, index) => Math.hypot(...renderer.model.frames[frame][id]
          .map((value, axis) => value - result.targets[index][axis])) > tolerance)) {
          renderer.dispose();
          throw new Error("Native rounding or coordinate wrapping prevents this layout transform. Use a smaller transform or adjust the projections.");
        }
        return { values, renderer };
      },
    };
  }

  applyLayout(kind, amount, axis) {
    try {
      this.stopPlayback();
      const layout = this.layoutEdit(), result = layout.evaluate(kind, amount, axis);
      result.renderer.dispose();
      const label = tr(kind === "rotate" ? "petEditor.edit.rotate" : kind === "scale" ? "petEditor.edit.scale" : "petEditor.edit.mirror",
        { count: this.parts.size, axis: axis.toUpperCase() });
      void this.editBytes(layout.edit.bytes(result.values), label, null, this.fit);
    } catch (cause) { this.fail(cause); }
  }

  layoutGesture(mode) {
    const layout = this.layoutEdit(), axis = $("axis").value;
    const start = { x: this.pointer.x - layout.pivotScreen.x, y: this.pointer.y - layout.pivotScreen.y };
    if (mode === "group-rotate" && axis === "screen" && Math.hypot(start.x, start.y) < 8) {
      throw new Error("Grab a selected ball farther from the pivot, or use the rotation angle control.");
    }
    return {
      edit: layout.edit, values: layout.edit.values, renderer: this.preview, pivotScreen: layout.pivotScreen,
      label: tr(mode === "group-rotate" ? "petEditor.edit.rotate" : "petEditor.edit.scale", { count: this.parts.size, axis: "" }),
      advance(dx, dy) {
        const amount = mode === "group-scale" ? Math.exp((dx - dy) / 160)
          : axis === "screen" ? (Math.atan2(start.y + dy, start.x + dx) - Math.atan2(start.y, start.x)) * 180 / Math.PI
            : dx * .5;
        return layout.evaluate(mode === "group-scale" ? "scale" : "rotate", amount, axis);
      },
    };
  }

  singleGesture(id, mode) {
    const edit = ballManipulation(this.selection.bytes, this.base, id, mode);
    const render = values => this.gestureRenderer(edit.model(values));
    const measure = renderer => {
      const model = renderer.model, frame = Number($("frame").value);
      const point = projectModel(model, 0, 0, this.viewScale, frame)[id];
      return { x: point.x, y: point.y, radius: model.frameRadii[frame][id] * this.viewScale };
    };
    const origin = measure(this.preview), basis = edit.values.map((value, axis) => {
      const probe = [...edit.values], step = value > 32735 ? -32 : 32;
      probe[axis] += step;
      const renderer = render(probe), point = measure(renderer);
      renderer.dispose();
      return mode === "move" ? [(point.x - origin.x) / step, (point.y - origin.y) / step]
        : (point.radius - origin.radius) / step;
    });
    return {
      edit, values: edit.values, renderer: this.preview,
      label: tr(mode === "move" ? "petEditor.edit.moveBall" : "petEditor.edit.resizeBall", { id }),
      advance(dx, dy, axis) {
        let delta;
        if (mode === "move") delta = screenMovement(basis, dx, dy, axis);
        else {
          if (Math.abs(basis[0]) < .001) throw new Error("This size is clamped or has no visible effect; use the numeric size control.");
          delta = [(dx - dy) / basis[0]];
        }
        const values = edit.values.map((value, axis) => Math.round(value + delta[axis]));
        return { values, renderer: render(values) };
      },
    };
  }

  // A gesture's step renderer is its own; the preview is never released here.
  releaseGestureRenderer(gesture) {
    if (gesture?.renderer && gesture.renderer !== this.preview) gesture.renderer.dispose();
  }

  pointerMove(event) {
    const pointer = this.pointer;
    if (!pointer) {
      if (!this.preview || !this.enabled || this.pending) return;
      const point = this.canvasPoint(event);
      const choice = this.hover && Math.hypot(point.x - this.hover.x, point.y - this.hover.y) <= 3
        ? this.hover.choice : undefined;
      this.hover = { ...point, choice };
      const hits = this.hitsAt(point), hit = hits.find(hit => hit.id === choice) ?? hits[0];
      $("hover").textContent = !hit ? "" : hits.length > 1 ? tr("petEditor.hover.overlaps", { id: hit.id, count: hits.length })
        : tr("petEditor.hover.ball", { id: hit.id });
      if (this.lineStart !== null) this.draw();
      return;
    }
    if (pointer.id !== event.pointerId) return;
    const point = this.canvasPoint(event), dx = point.x - pointer.x, dy = point.y - pointer.y;
    if (!pointer.moved && Math.hypot(dx, dy) < 3) return;
    pointer.moved = true;
    if (pointer.mode === "pan") {
      this.pan = { x: pointer.pan.x + dx, y: pointer.pan.y + dy }; this.draw(); return;
    }
    if (pointer.mode === "rotate") {
      const wrap = value => String(((value + 180) % 360 + 360) % 360 - 180);
      $("angle").value = wrap(pointer.angle + dx * .5);
      this.draw(); return;
    }
    if (pointer.mode === "select") {
      pointer.end = point;
      const inside = this.points.filter(p => p.visible && p.radius > 0 && this.targetAllowed(p.id) &&
        p.x >= Math.min(pointer.x, point.x) && p.x <= Math.max(pointer.x, point.x) &&
        p.y >= Math.min(pointer.y, point.y) && p.y <= Math.max(pointer.y, point.y));
      this.parts = new Set(pointer.additive || pointer.subtract ? pointer.parts : []);
      for (const p of inside) {
        if (pointer.subtract) this.parts.delete(p.id); else this.parts.add(p.id);
      }
      this.part = this.parts.values().next().value ?? 0;
      this.showPart(); this.draw(); return;
    }
    if (pointer.mode === "line" || !pointer.hit) return;
    try {
      if (!this.gesture) {
        this.topologyAllowed();
        const id = pointer.hit.id;
        if (!this.parts.has(id)) this.selectPart(id);
        const ids = [...this.parts].sort((a, b) => a - b);
        this.gesture = pointer.mode.startsWith("group-") ? this.layoutGesture(pointer.mode)
          : ids.length > 1 ? this.groupGesture(ids, id, pointer.mode) : this.singleGesture(id, pointer.mode);
        $("error").hidden = true;
        this.controls();
      }
      const gesture = this.gesture;
      const { values, renderer } = gesture.advance(dx, dy, $("axis").value);
      this.releaseGestureRenderer(gesture);
      gesture.values = values; gesture.renderer = renderer;
      $("status").textContent = tr("petEditor.status.gesture", { label: gesture.label });
      this.draw();
    } catch (cause) { this.cancelGesture(); this.fail(cause); }
  }

  pointerUp(event) {
    const pointer = this.pointer;
    if (!pointer || pointer.id !== event.pointerId) return;
    this.pointerMove(event);
    if (!this.pointer) return;
    const gesture = this.gesture, fit = this.fit;
    this.pointer = null; this.gesture = null;
    this.releaseGestureRenderer(gesture);
    $("canvas").releasePointerCapture(event.pointerId);
    this.controls(); this.draw();
    if (gesture) {
      try {
        void this.editBytes(gesture.edit.bytes(gesture.values),
          gesture.label, null, fit);
      } catch (cause) { this.fail(cause); }
    } else if (!pointer.moved && event.button === 0) this.pick(event);
  }

  cancelGesture() {
    const pointer = this.pointer;
    if (!pointer) return;
    this.releaseGestureRenderer(this.gesture);
    this.pointer = null; this.gesture = null;
    if (pointer.mode === "select") {
      this.parts = pointer.parts; this.part = pointer.part; this.showPart();
    }
    this.pan = pointer.pan; $("angle").value = String(pointer.angle);
    if ($("canvas").hasPointerCapture(pointer.id)) $("canvas").releasePointerCapture(pointer.id);
    $("status").textContent = tr("petEditor.status.cancelled");
    this.controls(); this.draw();
  }
}
