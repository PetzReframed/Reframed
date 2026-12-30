// Welcome window for Babyz Reframed, sharing the changelog reader, resized startup page layout and button row of
// Petz Reframed and Oddballz Reframed (shared/browser-intro-welcome.js and shared/browser-classic-dialog-layout.js).
// Modules that import browser-i18n.js load dynamically from /shared/ so prepared and desktop WebViews never depend on
// static JSON import attributes inside bundled Babyz modules.
import {classicDialogUnits, layoutClassicDialog} from "../shared/browser-classic-dialog-layout.js";
import {BABYZ_SKIP_INTRO_KEY} from "./storage.mjs";

export const BABYZ_CHANGELOG_ADDRESS = "/content/changelog.json";
export const BABYZ_WELCOME_CONTROLS = Object.freeze({
  help: 9,
  picture: 6000,
  next: 10001,
  previous: 10000,
  done: 10002,
  order: 2000,
});
export const BABYZ_WELCOME_PICTURE = Object.freeze({width: 64, height: 59});
export const BABYZ_WELCOME_EXTRA_WIDTH = 134;
export const BABYZ_WELCOME_EXTRA_HEIGHT = 111;
export const BABYZ_WELCOME_PLAN = Object.freeze({
  id: "welcome",
  dialog: "babyz-welcome-dialog",
  heading: "#babyz-welcome-title",
  controls: Object.freeze({
    6000: "#babyz-welcome-logo",
    10002: "#babyz-welcome-play",
  }),
});

const BASE_WIDTH = 338;
const BASE_HEIGHT = 253;
const WS_VISIBLE = 0x10000000;
const WS_DISABLED = 0x08000000;
const DS_CENTER = 0x800;
const BASE_FONT = Object.freeze({face: "MS Sans Serif", size: 8, weight: 400, italic: 0});
const CLASSIC_DIALOG = Object.freeze({
  background: "#d4d0c8",
  color: "#000",
  border: "0",
  borderRadius: "0",
  padding: "0",
  maxWidth: "none",
  maxHeight: "none",
  overflow: "hidden",
  colorScheme: "light",
});

function baseWelcomeTemplate() {
  const ids = BABYZ_WELCOME_CONTROLS;
  const box = BABYZ_WELCOME_PICTURE;
  return {
    title: "Welcome to Babyz",
    x: 9,
    y: 22,
    width: BASE_WIDTH,
    height: BASE_HEIGHT,
    style: (0x90C000C0 | DS_CENTER) >>> 0,
    exStyle: 0,
    menu: "",
    className: "",
    font: BASE_FONT,
    controls: [
      {id: ids.picture, className: {ordinal: 130}, title: "", x: Math.round((BASE_WIDTH - box.width) / 2), y: 8,
        width: box.width, height: box.height, style: 0x4002000B, exStyle: 0},
      {id: ids.done, className: {ordinal: 128}, title: "Play", x: 114, y: 230, width: 50, height: 14,
        style: 0x50010001, exStyle: 0},
      {id: ids.help, className: {ordinal: 128}, title: "Help", x: 173, y: 230, width: 50, height: 14,
        style: 0x50010000, exStyle: 0},
      {id: ids.order, className: {ordinal: 128}, title: "How to Order", x: 233, y: 230, width: 50, height: 14,
        style: 0x40010000, exStyle: 0},
    ],
  };
}

function fallbackHelpLayout(template, helpId) {
  return {
    ...template,
    controls: template.controls.map(c =>
      c.id === helpId && c.className?.ordinal === 128
        ? {...c, style: ((c.style & ~WS_VISIBLE) | WS_DISABLED) >>> 0}
        : c),
  };
}

function fallbackSizeLayout(template, extraWidth, extraHeight) {
  if (!extraWidth && !extraHeight) return template;
  const shift = Math.round(extraWidth / 2);
  return {
    ...template,
    width: template.width + extraWidth,
    height: template.height + extraHeight,
    controls: template.controls.map(c => ({
      ...c,
      x: c.x + shift,
      y: c.className?.ordinal === 128 ? c.y + extraHeight : c.y,
    })),
  };
}

export function babyzWelcomeTemplate(
  extraWidth = BABYZ_WELCOME_EXTRA_WIDTH,
  extraHeight = BABYZ_WELCOME_EXTRA_HEIGHT,
  {introHelpLayout = null, introWelcomeSizeLayout = null} = {},
) {
  const kept = baseWelcomeTemplate();
  const plain = (introHelpLayout ? introHelpLayout(kept, BABYZ_WELCOME_CONTROLS.help) : null)
    ?? fallbackHelpLayout(kept, BABYZ_WELCOME_CONTROLS.help);
  return (introWelcomeSizeLayout ? introWelcomeSizeLayout(plain, extraWidth, extraHeight) : null)
    ?? fallbackSizeLayout(plain, extraWidth, extraHeight);
}

export function babyzHouseArea(doc) {
  const house = doc?.getElementById?.("babyz-house");
  return house?.querySelector?.("section.house-room:not([hidden]) .room-viewport") ?? house ?? null;
}

export function babyzWelcomeRoom(doc, view, area = () => babyzHouseArea(doc)) {
  const u = classicDialogUnits(doc, BASE_FONT);
  const g = area?.()?.getBoundingClientRect?.();
  const hasArea = g?.width > 0 && g?.height > 0;
  const availW = hasArea ? Math.min(view.innerWidth, Math.max(0, Math.min(view.innerWidth, g.right) - Math.max(0, g.left))) : view.innerWidth;
  const areaH = hasArea ? Math.max(0, Math.min(view.innerHeight, g.bottom) - Math.max(0, g.top)) : 0;
  const availH = hasArea && areaH >= u.y(BASE_HEIGHT) + 41 ? Math.min(view.innerHeight, areaH) : view.innerHeight;
  const extra = (room, unit, own, most) => Math.max(0, Math.min(most, Math.floor(room / unit) - own));
  return {
    width: extra(availW - 22, u.x(4) / 4, BASE_WIDTH, BABYZ_WELCOME_EXTRA_WIDTH),
    height: extra(availH - 41, u.y(8) / 8, BASE_HEIGHT, BABYZ_WELCOME_EXTRA_HEIGHT),
  };
}

function hasOverlayAboveWelcome(doc) {
  if (typeof doc?.querySelector !== "function") return false;
  for (const selector of [
    "dialog:modal",
    ".house-menu:is(:popover-open, [data-menu-open=true])",
    "#babyz-local-files [role=dialog]",
    "#babyz-photos[open]",
    "#babyz-book[open]",
    "#babyz-camera[open]",
  ]) {
    try {
      if (doc.querySelector(selector)) return true;
    } catch {
      // Minimal DOM doubles need not implement CSS pseudo-classes.
    }
  }
  return false;
}

export function bindBabyzWelcome(doc, {
  view = doc?.defaultView ?? null,
  storage = null,
  fetch: fetchImpl = view?.fetch ? (...args) => view.fetch(...args) : globalThis.fetch,
  warn = (...args) => (view?.console ?? globalThis.console)?.warn?.(...args),
  load = null,
} = {}) {
  const node = id => doc?.getElementById?.(id) ?? null;
  const dialog = node(BABYZ_WELCOME_PLAN.dialog);
  const play = node("babyz-welcome-play");
  const house = node("babyz-house");
  const menuOpen = node("house-welcome-open");
  if (!dialog || !play || typeof dialog.show !== "function" || !view?.CSSStyleSheet || !Array.isArray(doc.adoptedStyleSheets)) {
    return null;
  }
  const protocol = doc?.location?.protocol ?? "";
  const hosted = protocol === "http:" || protocol === "https:" || view.__REFRAMED_DESKTOP__ === true;
  if (!hosted && !load) return null;

  const loadShared = load ?? (name => import("/shared/" + name));
  const mark = state => { if (house?.dataset) house.dataset.welcome = state; };
  let prepared = null;
  let panel = null;
  let keys = false;

  function prepare() {
    return prepared ??= Promise.all([
      loadShared("browser-intro-welcome.js"),
      loadShared("ui-availability.js"),
      loadShared("browser-i18n.js"),
    ]).then(async ([intro, {loadUiConfiguration}, {createBrowserI18n}]) => {
      const [config, entries] = await Promise.all([
        loadUiConfiguration(fetchImpl).catch(() => null),
        intro.loadIntroChangelog(fetchImpl, warn, BABYZ_CHANGELOG_ADDRESS),
      ]);
      return {intro, config, entries, i18n: createBrowserI18n()};
    });
  }

  if (doc?.documentElement?.dataset?.babyzContinuing !== "true") {
    void prepare().catch(() => {});
  }

  function lay({intro, config, entries, i18n}) {
    const {t} = i18n;
    const title = dialog.querySelector(BABYZ_WELCOME_PLAN.heading);
    const logo = dialog.querySelector("#babyz-welcome-logo");
    const welcomeTitle = t("babyz.welcome.title");
    if (title && welcomeTitle && welcomeTitle !== "babyz.welcome.title") title.textContent = welcomeTitle;
    const playLabel = t("intro.play");
    if (playLabel && playLabel !== "intro.play") play.textContent = playLabel;
    if (logo?.style) Object.assign(logo.style, {imageRendering: "pixelated", objectFit: "contain"});

    const area = () => babyzHouseArea(doc);
    const room = babyzWelcomeRoom(doc, view, area);
    const template = babyzWelcomeTemplate(room.width, room.height, intro);
    const closeText = t("dialog.closeWindow");
    const layout = layoutClassicDialog(dialog, template, {
      id: BABYZ_WELCOME_PLAN.id,
      heading: title,
      adopt: item => {
        const selector = BABYZ_WELCOME_PLAN.controls[item.id];
        if (!selector) return null;
        const found = dialog.querySelector(selector);
        return found ? {node: found} : false;
      },
      closeLabel: closeText && closeText !== "dialog.closeWindow" ? closeText : "Close window",
      area,
      resizable: true,
    });
    Object.assign(dialog.style, CLASSIC_DIALOG);

    panel?.remove();
    const localFiles = node("babyz-local-files-open");
    const files = localFiles && !localFiles.hidden
      ? {open: () => localFiles.click(), hidden: false, allowed: () => !localFiles.disabled}
      : null;
    const games = view.__REFRAMED_DESKTOP__ === true ? null : intro.introGamesAddress(config);
    panel = intro.createIntroWelcomeExtension(doc, {
      page: {paragraphs: [], pictures: [], changelog: entries},
      files,
      games,
      i18n: {t},
      controls: BABYZ_WELCOME_CONTROLS,
    });
    layout.client.appendChild(panel);
    panel.mount({
      control: id => layout.controls.find(c => c.id === id)?.node ?? null,
      width: layout.units.x(template.width),
    });

    if (!keys) {
      keys = true;
      layout.client.addEventListener("keydown", event => {
        if (event.key !== "Tab" || event.defaultPrevented || !panel) return;
        const stops = [...panel.focusable(), play];
        const at = stops.indexOf(doc.activeElement);
        stops[(at + (event.shiftKey ? -1 : 1) + stops.length) % stops.length].focus();
        event.preventDefault();
      });
    }
  }

  play.addEventListener("click", () => dialog.close());
  dialog.addEventListener("close", () => {
    if (!dialog.open) mark("closed");
  });
  doc.addEventListener?.("keydown", event => {
    if (event.key !== "Escape" || event.defaultPrevented || !dialog.open) return;
    if (hasOverlayAboveWelcome(doc)) return;
    event.preventDefault();
    dialog.close();
  });

  async function open({manual = false} = {}) {
    if (dialog.open) {
      play.focus();
      return true;
    }
    if (!manual && doc?.documentElement?.dataset?.babyzContinuing === "true") {
      mark("skipped");
      return false;
    }
    if (!manual) {
      let skipStored = null;
      try {
        const store = storage ?? view?.localStorage;
        skipStored = store?.getItem?.(BABYZ_SKIP_INTRO_KEY) ?? null;
      } catch {
        skipStored = null;
      }
      if (skipStored === "true" || (skipStored === null && view?.__REFRAMED_DESKTOP__ === true)) {
        mark("skipped");
        return false;
      }
    }
    try {
      const state = await prepare();
      if (!manual && state.config?.skipPregame === true) {
        mark("skipped");
        return false;
      }
      lay(state);
      dialog.show();
      play.focus();
      mark("open");
      return true;
    } catch (error) {
      prepared = null;
      warn("Babyz: the Welcome page could not be shown.", error);
      if (!manual) mark("skipped");
      return false;
    }
  }

  if (menuOpen) {
    menuOpen.hidden = false;
    menuOpen.addEventListener("click", () => { void open({manual: true}); });
  }

  return Object.freeze({open});
}
