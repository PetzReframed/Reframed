// Keybind Options for Babyz Reframed: remappable physical keys for Camera photo shortcut,
// Menu Bar visibility toggle, and Red Toy Car driving controls, stored under "babyz:keybinds".
import {BABYZ_KEYBINDS_KEY} from "./storage.mjs";

export const BABYZ_KEYBIND_ACTIONS = Object.freeze([
  Object.freeze({id: "photo", code: "Space", defaultKey: " "}),
  Object.freeze({id: "menu", code: "KeyM", defaultKey: "m"}),
  Object.freeze({id: "up", code: "ArrowUp", defaultKey: "ArrowUp"}),
  Object.freeze({id: "down", code: "ArrowDown", defaultKey: "ArrowDown"}),
  Object.freeze({id: "left", code: "ArrowLeft", defaultKey: "ArrowLeft"}),
  Object.freeze({id: "right", code: "ArrowRight", defaultKey: "ArrowRight"}),
]);

export const BABYZ_KEYBIND_DEFAULTS = Object.freeze(
  Object.fromEntries(BABYZ_KEYBIND_ACTIONS.map(action => [action.id, action.code])),
);

export const BABYZ_KEYBIND_CODES = Object.freeze([
  "Space",
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  ...Array.from("ABCDEFGHIJKLMNOPQRSTUVWXYZ", ch => "Key" + ch),
  ...Array.from("0123456789", ch => "Digit" + ch),
]);

export function codeFromKeyboardEvent(event) {
  if (!event) return null;
  if (typeof event.code === "string" && event.code) return event.code;
  const key = event.key;
  if (typeof key !== "string" || !key) return null;
  if (key === " ") return "Space";
  if (key === "ArrowUp" || key === "ArrowDown" || key === "ArrowLeft" || key === "ArrowRight") return key;
  if (/^[A-Za-z]$/.test(key)) return "Key" + key.toUpperCase();
  if (/^[0-9]$/.test(key)) return "Digit" + key;
  return null;
}

export function validateBabyzKeybinds(value) {
  if (!value || typeof value !== "object" || Array.isArray(value) ||
      Object.keys(value).length !== BABYZ_KEYBIND_ACTIONS.length ||
      BABYZ_KEYBIND_ACTIONS.some(action => !Object.hasOwn(value, action.id))) {
    throw new TypeError("Invalid key bindings.");
  }
  const seen = new Set();
  for (const code of Object.values(value)) {
    if (code === null) continue;
    if (!BABYZ_KEYBIND_CODES.includes(code)) throw new TypeError("Unsupported game key.");
    if (seen.has(code)) throw new TypeError("Each key can be assigned to only one control.");
    seen.add(code);
  }
  return {...value};
}

export function createBabyzKeybindSettings({storage = null, doc = null} = {}) {
  let state = {...BABYZ_KEYBIND_DEFAULTS};
  const listeners = new Set();
  try {
    const saved = JSON.parse(storage?.getItem?.(BABYZ_KEYBINDS_KEY) ?? "null");
    if (saved?.version === 2 && saved.bindings) {
      state = validateBabyzKeybinds(saved.bindings);
    }
  } catch {
    state = {...BABYZ_KEYBIND_DEFAULTS};
  }

  function syncDocument() {
    const body = doc?.body;
    if (!body?.dataset) return;
    if (state.menu) body.dataset.menuShortcut = state.menu;
    else delete body.dataset.menuShortcut;
    if (state.photo) body.dataset.photoShortcut = state.photo;
    else delete body.dataset.photoShortcut;
  }
  syncDocument();

  const controller = Object.freeze({
    snapshot: () => ({...state}),
    codeFor: actionId => state[actionId] ?? null,
    matches(actionId, event) {
      const bound = state[actionId];
      if (!bound) return false;
      return codeFromKeyboardEvent(event) === bound;
    },
    carDirectionForEvent(event) {
      const code = codeFromKeyboardEvent(event);
      if (!code) return null;
      if (state.up === code) return "ArrowUp";
      if (state.down === code) return "ArrowDown";
      if (state.left === code) return "ArrowLeft";
      if (state.right === code) return "ArrowRight";
      return null;
    },
    apply(value) {
      const next = validateBabyzKeybinds(value);
      try {
        storage?.setItem?.(BABYZ_KEYBINDS_KEY, JSON.stringify({version: 2, bindings: next}));
      } catch {
        // Keep session keybindings when storage throws.
      }
      state = next;
      syncDocument();
      for (const listener of [...listeners]) listener({...state});
      return {...state};
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  });

  if (doc) doc.babyzKeybinds = controller;
  return controller;
}

export function buildBabyzKeybindPanel({keybinds, t, onError}) {
  let keybindWrites = Promise.resolve();
  const labelOf = code => /^Key[A-Z]$/.test(code)
    ? code.slice(3)
    : /^Digit[0-9]$/.test(code)
      ? code.slice(5)
      : t("keybinds.key." + code);

  return {
    title: () => t("keybinds.title"),
    async build(p, {node, button, run, enabled, footer, close, isActive}) {
      let initial = null;
      let values = null;
      let restoring = null;
      const fields = {};
      p.body.appendChild(node("p", t("keybinds.note")));
      const group = node("fieldset");
      group.appendChild(node("legend", t("keybinds.controls")));
      p.body.appendChild(group);

      const show = () => {
        if (!values) return;
        for (const {id} of BABYZ_KEYBIND_ACTIONS) fields[id].value = values[id] ?? "";
      };
      const apply = async next => {
        const task = keybindWrites.then(() => keybinds.apply(next));
        keybindWrites = task.catch(() => {});
        try {
          values = await task;
        } finally {
          if (isActive()) show();
        }
      };

      for (const {id} of BABYZ_KEYBIND_ACTIONS) {
        const line = node("label");
        const select = node("select");
        line.appendChild(node("span", t("keybinds.action." + id)));
        select.className = "nd-combo";
        select.setAttribute("aria-label", t("keybinds.action." + id));
        Object.assign(line.style, {
          display: "grid",
          gridTemplateColumns: "minmax(0, 1fr) minmax(100px, 1fr)",
          gap: "8px",
          alignItems: "center",
          margin: "6px 0",
        });
        select.style.width = "100%";
        for (const code of [null, ...BABYZ_KEYBIND_CODES]) {
          const option = node("option", code === null ? t("keybinds.unassigned") : labelOf(code));
          option.value = code ?? "";
          select.appendChild(option);
        }
        fields[id] = select;
        line.appendChild(select);
        group.appendChild(line);
        p.controls.push({element: select, allowed: () => initial !== null && !restoring});
        select.addEventListener("change", () => {
          if (select.disabled || !values) return;
          const code = select.value || null;
          if (code && BABYZ_KEYBIND_ACTIONS.some(action => action.id !== id && values[action.id] === code)) {
            p.error.textContent = t("keybinds.conflict", {key: labelOf(code)});
            show();
            return;
          }
          p.error.textContent = "";
          void run(p, () => apply({...values, [id]: code}));
        });
      }

      p.body.appendChild(
        button(p, t("keybinds.reset"), () => apply({...BABYZ_KEYBIND_DEFAULTS}), () => initial !== null && !restoring),
      );
      p.beforeClose = () => restoring ?? keybindWrites;
      p.dismiss = () => {
        if (!initial) return close();
        if (restoring) return restoring;
        restoring = apply(initial);
        p.busy = true;
        enabled(p);
        return restoring.then(
          () => close(),
          error => {
            restoring = null;
            if (isActive()) {
              p.busy = false;
              p.error.textContent = String(error?.message ?? error);
              enabled(p);
              try {
                onError?.(error);
              } catch {
                // Ignore error callback failures.
              }
            }
          },
        );
      };
      p.keep = () => {
        if (!p.busy && !restoring) void close();
      };
      footer(p, {cancel: true, cancelLabel: t("keybinds.cancel")});
      await run(p, async () => {
        await keybindWrites;
        const value = await keybinds.snapshot();
        if (!isActive()) return;
        initial = {...value};
        values = {...value};
        show();
      });
    },
  };
}
