// Shared Carrying Case button color picker (Text & Icons, Background, Divider Lines)
// and single-color toy paint picker, styled with the classic Windows dialog chrome.

import {classicFlowDialog} from "./browser-classic-dialog-layout.js";
import {
  caseButtonOverrides,
  caseCameraPreview,
  caseControlColors,
  caseTextRgb,
  caseToolbarGlyph,
  hsvToRgb,
  rgbToHsv,
} from "./browser-case-colors.js";

const swatches = [
  "FFFFFF", "C0C0C0", "808080", "202020", "000000", "9A502A", "FF4040", "FF9900",
  "FFDD33", "87D941", "189650", "19C9BC", "62C4FF", "2466CA", "7840BF", "E654AA",
];
const hexOf = rgb => "#" + rgb.map(n => n.toString(16).padStart(2, "0")).join("").toUpperCase();

const CASE_COLOR_PICKER_CSS = `
.case-color-parts { display:flex; gap:3px; margin-bottom:8px; }
dialog.case-color-dialog.nd-window[data-classic-flow] button.nd-push { margin:0; min-width:0; padding:0 4px; }
.case-color-dialog form { margin:0; }
.case-color-parts button { display:flex; flex:1 1 0; align-items:center; justify-content:center; gap:5px; }
dialog.case-color-dialog.nd-window .case-color-parts .nd-push[aria-pressed=true] { font-weight:bold; }
.case-color-parts span { width:14px; height:14px; flex:none; }
.case-color-controls { display:flex; flex-wrap:wrap; justify-content:center; gap:12px; }
.case-color-visual,.case-color-fields { flex:1 1 120px; min-width:0; }
@media (max-width:1055px) {
 dialog.case-color-dialog.nd-window .case-color-parts button.nd-push { flex-direction:column; gap:2px; height:auto; padding:4px 2px; white-space:normal; }
 .case-color-fields label:has(input[type=range]) { flex-direction:column; align-items:stretch; gap:0; }
 .case-color-fields label input[type=range] { width:100%; }
}
@media (max-width:360px) {
 dialog.case-color-dialog.nd-window .case-color-parts button.nd-push { font-size:13px; line-height:18px; }
}
.case-color-wheel {
 position:relative; width:min(100%,140px); aspect-ratio:1; margin:4px auto 12px; border-radius:50%;
 cursor:crosshair; touch-action:none;
 background:linear-gradient(rgb(0 0 0 / var(--case-shade)),rgb(0 0 0 / var(--case-shade))),
 radial-gradient(circle closest-side,white,transparent),conic-gradient(red,yellow,lime,cyan,blue,magenta,red);
}
.case-color-wheel span { position:absolute; width:8px; height:8px; border:1px solid white; border-radius:50%; box-shadow:0 0 0 1px black; transform:translate(-50%,-50%); pointer-events:none; }
.case-color-palette { display:grid; grid-template-columns:repeat(8,1fr); gap:2px; }
.case-color-palette button { min-width:0; padding:0; height:18px; border:1px solid #666; }
.case-color-preview { box-sizing:border-box; width:85px; margin:6px auto 0; background:#0b609e; border:1px solid var(--case-divider); text-align:center; font:bold 10px/20px Tahoma,sans-serif; }
.case-color-preview[data-transparent=true] { background:repeating-conic-gradient(#d8d8d8 0 25%,#fff 0 50%) 0 0/12px 12px!important; }
.case-color-comparison { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:6px; margin-top:6px; text-align:center; }
.case-color-comparison span { display:block; overflow-wrap:anywhere; }
.case-color-comparison .case-color-preview { width:100%; margin:2px 0; border:1px solid #666; }
.case-color-comparison code { font-size:11px; }
.case-color-preview-toolbar { display:grid; grid-template-columns:minmax(0,1fr) 22px 12px 12px; height:23px; border-bottom:1px solid var(--case-divider); }
.case-color-preview-toolbar span { display:grid; place-items:center; }
.case-color-preview-toolbar span + span { border-left:1px solid var(--case-divider); }
.case-color-preview-toolbar canvas { display:block; width:auto; height:auto; border:0; border-radius:0; background:transparent; image-rendering:pixelated; }
.case-color-fields label { display:flex; align-items:center; justify-content:space-between; gap:5px; margin:0 0 3px; }
.case-color-fields input { width:72px; height:23px; border:0; border-radius:0; }
.case-color-fields label.case-color-transparent { justify-content:flex-start; margin:4px 0 0; }
.case-color-fields label.case-color-transparent input { width:auto; height:auto; margin:0; }
.case-color-actions { display:flex; flex-wrap:wrap; justify-content:flex-end; gap:6px; margin-top:10px; }
.case-color-actions button { width:75px; }
dialog.case-color-dialog.nd-window .case-color-actions button.nd-push:first-child { margin-right:auto; }
`;

const styledDocuments = new WeakSet();

export function installCaseColorPickerStyle(doc) {
  if (!doc || styledDocuments.has(doc)) return;
  const Sheet = doc.defaultView?.CSSStyleSheet;
  if (typeof Sheet !== "function" || !Array.isArray(doc.adoptedStyleSheets)) return;
  const sheet = new Sheet();
  sheet.replaceSync(CASE_COLOR_PICKER_CSS);
  doc.adoptedStyleSheets = [...doc.adoptedStyleSheets, sheet];
  styledDocuments.add(doc);
}

// The toy keeps its current color until the player confirms the choice.
export function openToyPaintColorPicker(container, initialRgb, classicRgb, done, t) {
  const background = hexOf(initialRgb);
  let accepted = null;
  return openCaseTextColorPicker(container, {
    value: {background},
    set: draft => { accepted = caseTextRgb(draft.background); },
  }, t, {container, defaultColor: background, classicRgb, closed: () => done(accepted)});
}

export function openCaseTextColorPicker(opener, setting, t, singleBackground = null) {
  const doc = opener.ownerDocument;
  installCaseColorPickerStyle(doc);
  const el = (tag, text) => {
    const node = doc.createElement(tag);
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const classicRgb = singleBackground?.classicRgb;
  const dialog = el("dialog"), title = t(classicRgb ? "toyPaint.title" : "caseText.color.title");
  dialog.className = "case-color-dialog";
  dialog.setAttribute("aria-label", title);
  const button = (name, fn) => {
    const b = el("button", name);
    b.type = "button";
    b.addEventListener("click", fn);
    return b;
  };
  const fields = el("div"), controls = el("div"), visual = el("div"), wheel = el("div"), marker = el("span"), palette = el("div");
  fields.className = "case-color-fields";
  controls.className = "case-color-controls";
  visual.className = "case-color-visual";
  wheel.className = "case-color-wheel";
  wheel.setAttribute("aria-hidden", "true");
  wheel.append(marker);
  palette.className = "case-color-palette";
  palette.setAttribute("role", "group");
  palette.setAttribute("aria-label", t("caseText.color.swatches"));
  const preview = el("div"), toolbar = el("div");
  preview.className = "case-color-preview";
  toolbar.className = "case-color-preview-toolbar";
  if (!singleBackground) toolbar.append(el("span", t("caseText.color.goTo")));
  const icons = singleBackground ? [] : [[2, 0], [6, 2], [5, 2]].map(([index, offset]) => {
    const cell = el("span"), glyph = index === 2 ? caseCameraPreview : caseToolbarGlyph(index, offset), canvas = el("canvas");
    canvas.width = glyph[0].length;
    canvas.height = glyph.length;
    canvas.setAttribute("aria-hidden", "true");
    cell.append(canvas);
    toolbar.append(cell);
    return {ctx: canvas.getContext("2d"), glyph, index};
  });
  if (singleBackground) preview.style.height = "26px";
  else preview.append(toolbar, el("span", t("caseText.color.preview")));
  let sample = preview, classic, selectedCode, classicCode;
  if (classicRgb) {
    sample = el("div");
    sample.className = "case-color-comparison";
    classic = el("div");
    classic.className = "case-color-preview";
    classic.style.height = "26px";
    selectedCode = el("code");
    classicCode = el("code");
    for (const [key, chip, code] of [["toyPaint.selected", preview, selectedCode], ["toyPaint.classic", classic, classicCode]]) {
      const column = el("div");
      column.append(el("span", t(key)), chip, code);
      sample.append(column);
    }
  }
  const draft = {...setting.value}, parts = el("div");
  parts.className = "case-color-parts";
  parts.setAttribute("role", "group");
  parts.setAttribute("aria-label", title);
  const allowTransparent = singleBackground?.allowTransparent === true;
  const fallbackRgb = caseTextRgb(singleBackground?.fallbackColor) ?? [11, 96, 158];
  const theme = () => caseControlColors(caseButtonOverrides(draft), {fill: fallbackRgb, glyph: [255, 255, 255], edge: [88, 194, 243]});
  const channels = {text: "glyph", background: "fill", divider: "edge"};
  const isTransparent = () => allowTransparent && draft[active] === "transparent";
  let active = singleBackground ? "background" : "text";
  let rgb = isTransparent() ? fallbackRgb.slice() : theme()[channels[active]];
  let hsv = rgbToHsv(rgb);
  const choices = singleBackground ? [] : Object.keys(channels).map(part => {
    const chip = el("span"), b = button(t("caseText.color." + part), () => {
      if (!form.reportValidity()) return;
      active = part;
      selectColor();
    });
    chip.className = "nd-sunken";
    b.prepend(chip);
    parts.append(b);
    return {part, b, chip};
  });
  function selectColor() {
    rgb = isTransparent() ? fallbackRgb.slice() : theme()[channels[active]];
    hsv = rgbToHsv(rgb);
    update();
  }
  const field = (name, type, max) => {
    const label = el("label", name), input = el("input");
    input.type = type;
    if (type === "number" || type === "range") {
      input.min = "0";
      input.max = String(max);
      input.step = "1";
    }
    label.append(input);
    fields.append(label);
    return input;
  };
  const hex = field("Hex", "text");
  hex.maxLength = 7;
  hex.spellcheck = false;
  const rgbInputs = ["R", "G", "B"].map(name => field(name, "number", 255));
  const hsvInputs = [["H°", 360], ["S %", 100], ["V %", 100]].map(([name, max]) => field(name, "number", max));
  const brightness = field(t("caseText.color.brightness"), "range", 100);
  let transparentBox = null;
  if (allowTransparent) {
    const label = el("label");
    label.className = "nd-check case-color-transparent";
    transparentBox = el("input");
    transparentBox.type = "checkbox";
    label.append(transparentBox, el("span", t("caseText.color.transparent")));
    fields.append(label);
    transparentBox.addEventListener("change", () => {
      draft[active] = transparentBox.checked ? "transparent" : hexOf(rgb);
      update();
    });
  }
  function update(source = null) {
    const transparent = isTransparent(), color = hexOf(rgb), angle = hsv.h * Math.PI / 180;
    if (transparentBox) transparentBox.checked = transparent;
    if (source !== hex) hex.value = color.slice(1);
    hex.setCustomValidity("");
    rgbInputs.forEach((input, i) => {
      if (input !== source) input.value = String(rgb[i]);
    });
    const values = [hsv.h, hsv.s * 100, hsv.v * 100].map(Math.round);
    hsvInputs.forEach((input, i) => {
      if (input !== source) input.value = String(values[i]);
    });
    brightness.value = String(values[2]);
    marker.hidden = transparent;
    marker.style.left = (50 + 50 * hsv.s * Math.sin(angle)) + "%";
    marker.style.top = (50 - 50 * hsv.s * Math.cos(angle)) + "%";
    wheel.style.setProperty("--case-shade", String(1 - hsv.v));
    const colors = theme();
    for (const {part, b, chip} of choices) {
      b.setAttribute("aria-pressed", String(active === part));
      chip.style.backgroundColor = hexOf(colors[channels[part]]);
    }
    preview.dataset.transparent = String(transparent);
    preview.style.color = hexOf(colors.glyph);
    preview.style.backgroundColor = transparent ? "transparent" : hexOf(colors.fill);
    preview.style.setProperty("--case-divider", hexOf(colors.edge));
    if (classicRgb) {
      selectedCode.textContent = color;
      const closest = hexOf(classicRgb(rgb));
      classicCode.textContent = closest;
      classic.style.backgroundColor = closest;
    }
    for (const {ctx, glyph, index} of icons) {
      if (!ctx) continue;
      ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
      ctx.fillStyle = preview.style.color;
      glyph.forEach((row, y) => {
        for (let x = 0; x < row.length; x++) {
          ctx.globalAlpha = index === 2 ? Number(row[x]) / 3 : Number(row[x] === "#");
          if (ctx.globalAlpha) ctx.fillRect(x, y, 1, 1);
        }
      });
    }
  }
  function setRgb(next, source) {
    rgb = next;
    hsv = rgbToHsv(rgb, hsv.h);
    draft[active] = hexOf(rgb);
    update(source);
  }
  function setHsv(next, source) {
    hsv = next;
    rgb = hsvToRgb(hsv);
    draft[active] = hexOf(rgb);
    update(source);
  }
  hex.addEventListener("input", () => {
    const color = caseTextRgb("#" + hex.value.replace(/^#/, ""));
    if (color) setRgb(color, hex);
    else hex.setCustomValidity(t("caseText.color.invalidHex"));
  });
  rgbInputs.forEach((input, i) => input.addEventListener("input", () => {
    if (input.value !== "" && input.validity.valid) {
      const next = [...rgb];
      next[i] = input.valueAsNumber;
      setRgb(next, input);
    }
  }));
  hsvInputs.forEach((input, i) => input.addEventListener("input", () => {
    if (input.value !== "" && input.validity.valid) {
      setHsv({...hsv, [["h", "s", "v"][i]]: input.valueAsNumber / (i ? 100 : 1)}, input);
    }
  }));
  brightness.addEventListener("input", () => setHsv({...hsv, v: brightness.valueAsNumber / 100}, brightness));
  const pick = event => {
    const rect = wheel.getBoundingClientRect();
    const x = 2 * (event.clientX - rect.left) / rect.width - 1;
    const y = 2 * (event.clientY - rect.top) / rect.height - 1;
    setHsv({...hsv, h: (Math.atan2(x, -y) * 180 / Math.PI + 360) % 360, s: Math.min(1, Math.hypot(x, y))});
  };
  wheel.addEventListener("pointerdown", event => {
    if (event.button !== 0 || !event.isPrimary) return;
    try {
      wheel.setPointerCapture(event.pointerId);
    } catch (error) {
      if (error.name !== "NotFoundError" && error.name !== "InvalidStateError") throw error;
    }
    pick(event);
  });
  wheel.addEventListener("pointermove", event => {
    if (wheel.hasPointerCapture(event.pointerId)) pick(event);
  });
  for (const code of swatches) {
    const b = button("", () => setRgb(caseTextRgb("#" + code)));
    b.style.backgroundColor = "#" + code;
    b.setAttribute("aria-label", "#" + code);
    b.title = "#" + code;
    palette.append(b);
  }
  const form = el("form"), actions = el("div"), error = el("div");
  error.setAttribute("role", "alert");
  const reset = button(t(classicRgb ? "toyPaint.reset" : "caseText.color.default"), () => {
    draft[active] = singleBackground?.defaultColor ?? null;
    selectColor();
  });
  const cancel = button(t("localFiles.action.cancel"), () => dialog.close());
  const ok = el("button", t("caseText.color.ok"));
  const note = el("p", t(classicRgb ? "toyPaint.help" : "caseText.color.help"));
  note.hidden = true;
  const help = button(t("dialog.help"), () => {
    note.hidden = !note.hidden;
    help.setAttribute("aria-expanded", String(!note.hidden));
  });
  help.setAttribute("aria-expanded", "false");
  ok.type = "submit";
  ok.className = "nd-default";
  actions.className = "case-color-actions";
  actions.append(reset, ok, cancel, help);
  for (const input of [...rgbInputs, ...hsvInputs, hex]) input.required = true;
  async function save() {
    try {
      await setting.set(draft);
      dialog.close();
    } catch {
      error.textContent = t(classicRgb ? "toyPaint.error" : "caseText.color.saveError");
      ok.disabled = false;
    }
  }
  form.addEventListener("submit", event => {
    event.preventDefault();
    if (ok.disabled) return;
    ok.disabled = true;
    void save();
  });
  visual.append(wheel, palette, sample);
  controls.append(visual, fields);
  if (!singleBackground) form.append(parts);
  form.append(controls, error, note, actions);
  dialog.append(form);
  classicFlowDialog(dialog, {
    title,
    closeLabel: t("dialog.closeWindow"),
    width: 372,
    onClose: classicRgb ? () => dialog.close() : () => form.requestSubmit(),
    buttons: [...parts.children, reset, ok, cancel, help],
    edits: [hex, ...rgbInputs, ...hsvInputs],
    ...(singleBackground?.area ? {area: singleBackground.area} : {}),
  });
  dialog.addEventListener("keydown", event => event.stopPropagation());
  dialog.addEventListener("close", () => {
    dialog.remove();
    if (singleBackground?.closed) singleBackground.closed();
    else if (opener.isConnected) opener.focus();
  }, {once: true});
  (singleBackground?.container ?? opener.parentElement).append(dialog);
  update();
  dialog.showModal();
  hex.focus();
  hex.select();
  return dialog;
}
