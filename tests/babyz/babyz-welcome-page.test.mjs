// Babyz Reframed Welcome window (web/babyz/welcome-page.mjs): reuses shared/browser-intro-welcome.js and
// shared/browser-classic-dialog-layout.js, opens non-modally inside the loaded house unless skipped by deployment
// configuration or an in-session household reload, and reopens anytime from Help > Welcome....
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";
import {
  BABYZ_CHANGELOG_ADDRESS,
  BABYZ_WELCOME_CONTROLS,
  BABYZ_WELCOME_EXTRA_HEIGHT,
  BABYZ_WELCOME_EXTRA_WIDTH,
  BABYZ_WELCOME_PICTURE,
  BABYZ_WELCOME_PLAN,
  babyzWelcomeRoom,
  babyzWelcomeTemplate,
  bindBabyzWelcome,
} from "../../web/babyz/welcome-page.mjs";
import * as introShared from "../../web/shared/browser-intro-welcome.js";
import * as availabilityShared from "../../web/shared/ui-availability.js";
import * as i18nShared from "../../web/shared/browser-i18n.js";

const root = new URL("../../", import.meta.url);
const read = name => readFileSync(new URL(name, root), "utf8");
const english = JSON.parse(read("web/content/ui-en.json"));

const sharedLoader = async name => {
  if (name === "browser-intro-welcome.js") return introShared;
  if (name === "ui-availability.js") return availabilityShared;
  if (name === "browser-i18n.js") return i18nShared;
  throw new Error("Unexpected shared import: " + name);
};

function makePage({
  width = 1280,
  height = 900,
  sheets = true,
  desktop = false,
  continuing = false,
  hasFiles = true,
  protocol = "https:",
  overlayOpen = false,
} = {}) {
  const doc = {
    location: {protocol, pathname: "/babyz/"},
    adoptedStyleSheets: sheets ? [] : undefined,
    activeElement: null,
    ids: new Map(),
    listeners: new Map(),
    createElement: tag => element(tag),
    getElementById: id => doc.ids.get(id) ?? null,
    addEventListener(type, fn) {
      if (!doc.listeners.has(type)) doc.listeners.set(type, []);
      doc.listeners.get(type).push(fn);
    },
    dispatchEvent(event) {
      event.target ??= doc;
      for (const fn of doc.listeners.get(event.type) ?? []) fn(event);
      return !event.defaultPrevented;
    },
    querySelector: selector => (overlayOpen && selector === "dialog:modal" ? {} : null),
  };

  function element(tag) {
    const names = new Set();
    const listeners = new Map();
    const found = new Map();
    const node = {
      tagName: tag.toUpperCase(),
      ownerDocument: doc,
      parent: null,
      children: [],
      style: {},
      dataset: {},
      attributes: {},
      hidden: false,
      disabled: false,
      textContent: "",
      open: false,
      shown: 0,
      clicks: 0,
      classList: {
        add: (...list) => list.forEach(name => names.add(name)),
        remove: (...list) => list.forEach(name => names.delete(name)),
        contains: name => names.has(name),
      },
      get className() { return [...names].join(" "); },
      set className(value) {
        names.clear();
        for (const name of String(value).split(" ").filter(Boolean)) names.add(name);
      },
      get childNodes() { return [...node.children]; },
      get firstChild() { return node.children[0] ?? null; },
      get parentElement() { return node.parent; },
      append(...nodes) { for (const child of nodes) node.appendChild(child); },
      appendChild(child) {
        child.remove?.();
        child.parent = node;
        node.children.push(child);
        return child;
      },
      insertBefore(child, before) {
        child.remove?.();
        child.parent = node;
        const at = node.children.indexOf(before);
        node.children.splice(at < 0 ? node.children.length : at, 0, child);
        return child;
      },
      remove() {
        const list = node.parent?.children;
        if (list) list.splice(list.indexOf(node), 1);
        node.parent = null;
      },
      contains(other) {
        for (let n = other; n; n = n.parent) if (n === node) return true;
        return false;
      },
      closest() {
        for (let n = node; n; n = n.parent) if (n.hidden) return n;
        return null;
      },
      setAttribute(name, value) { node.attributes[name] = String(value); },
      getAttribute(name) { return node.attributes[name] ?? null; },
      addEventListener(type, listener) {
        if (!listeners.has(type)) listeners.set(type, []);
        listeners.get(type).push(listener);
      },
      dispatchEvent(event) {
        event.target ??= node;
        for (const listener of listeners.get(event.type) ?? []) listener(event);
        return !event.defaultPrevented;
      },
      querySelector(selector) {
        if (selector === "#babyz-welcome-title") return title;
        if (selector === "#babyz-welcome-logo") return logo;
        if (selector === "#babyz-welcome-play") return play;
        if (!found.has(selector)) found.set(selector, element("div"));
        return found.get(selector);
      },
      querySelectorAll() { return []; },
      focus() { doc.activeElement = node; },
      click() {
        node.clicks++;
        node.dispatchEvent({type: "click", target: node, preventDefault() {}});
      },
      show() {
        node.open = true;
        node.shown++;
      },
      showModal() { assert.fail("Babyz Welcome must open non-modally with dialog.show()."); },
      close() {
        node.open = false;
        node.dispatchEvent({type: "close"});
      },
    };
    return node;
  }

  class EventCtor {
    constructor(type, {cancelable = false} = {}) {
      this.type = type;
      this.cancelable = cancelable;
      this.defaultPrevented = false;
    }
    preventDefault() {
      if (this.cancelable) this.defaultPrevented = true;
    }
  }

  doc.defaultView = {
    CSSStyleSheet: sheets ? class { replaceSync(text) { this.text = text; } } : undefined,
    Event: EventCtor,
    innerWidth: width,
    innerHeight: height,
    __REFRAMED_DESKTOP__: desktop,
    addEventListener() {},
  };
  doc.documentElement = element("html");
  if (continuing) doc.documentElement.dataset.babyzContinuing = "true";

  const house = element("main");
  const dialog = element("dialog");
  const title = element("h2");
  const logo = element("img");
  const play = element("button");
  const menuOpen = element("button");
  menuOpen.hidden = true;
  dialog.append(title, logo, play);
  doc.ids.set("babyz-house", house);
  doc.ids.set(BABYZ_WELCOME_PLAN.dialog, dialog);
  doc.ids.set("babyz-welcome-play", play);
  doc.ids.set("house-welcome-open", menuOpen);

  let localFiles = null;
  if (hasFiles) {
    localFiles = element("button");
    doc.ids.set("babyz-local-files-open", localFiles);
  }
  return {doc, house, dialog, title, logo, play, menuOpen, localFiles};
}

const DAYS = [
  {date: "2026-12-20", changes: [{type: "add", message: "First Babyz note."}, {type: "fix", message: "Second note."}]},
  {date: "2026-12-18", changes: [{type: "tweak", message: "Earlier note."}]},
];

function makeServer({config = {hidden: [], disabled: [], gameChooser: true}, entries = DAYS, changelogStatus = 200} = {}) {
  const seen = [];
  const fetch = async (url, options) => {
    seen.push([url, options?.cache]);
    if (url === "/api/runtime-config") {
      return config ? {ok: true, status: 200, json: async () => config} : {ok: false, status: 500};
    }
    if (url === BABYZ_CHANGELOG_ADDRESS) {
      return {ok: changelogStatus === 200, status: changelogStatus, text: async () => JSON.stringify({entries})};
    }
    throw new Error("Unexpected fetch: " + url);
  };
  return {fetch, seen};
}

const key = (name, more = {}) => ({
  type: "keydown",
  key: name,
  defaultPrevented: false,
  preventDefault() { this.defaultPrevented = true; },
  ...more,
});

test("Babyz Welcome template and viewport sizing match the shared Petz and Oddballz Welcome geometry", () => {
  assert.equal(english["babyz.welcome.title"], "Welcome to Babyz Reframed");
  assert.deepEqual(BABYZ_WELCOME_CONTROLS, introShared.INTRO_WELCOME_CONTROLS);
  assert.equal(BABYZ_WELCOME_EXTRA_WIDTH, introShared.INTRO_WELCOME_EXTRA_WIDTH);
  assert.equal(BABYZ_WELCOME_EXTRA_HEIGHT, introShared.INTRO_WELCOME_EXTRA_HEIGHT);

  const fallback = babyzWelcomeTemplate();
  const shared = babyzWelcomeTemplate(BABYZ_WELCOME_EXTRA_WIDTH, BABYZ_WELCOME_EXTRA_HEIGHT, introShared);
  assert.deepEqual(fallback, shared);
  assert.deepEqual([shared.width, shared.height], [338 + 134, 253 + 111]);
  assert.equal(shared.style & 0x80000, 0, "no close box on the startup Welcome template");
  const [picture, play, help, order] = shared.controls;
  assert.equal(picture.x + picture.width / 2, shared.width / 2);
  assert.deepEqual([picture.width, picture.height], [BABYZ_WELCOME_PICTURE.width, BABYZ_WELCOME_PICTURE.height]);
  assert.equal(play.style, 0x50010001);
  assert.equal(help.style, 0x48010000);
  assert.equal(order.style & 0x10000000, 0);

  const {doc} = makePage();
  assert.deepEqual(babyzWelcomeRoom(doc, {innerWidth: 1280, innerHeight: 900}), {width: 134, height: 111});
  assert.deepEqual(babyzWelcomeRoom(doc, {innerWidth: 390, innerHeight: 844}), {width: 0, height: 111});
  assert.deepEqual(babyzWelcomeRoom(doc, {innerWidth: 844, innerHeight: 390}), {width: 134, height: 0});
  assert.deepEqual(babyzWelcomeRoom(doc, {innerWidth: 200, innerHeight: 200}), {width: 0, height: 0});
});

test("opens non-modally inside the house with Play, Files, Discord, Games and the combined changelog", async () => {
  const p = makePage();
  const s = makeServer();
  const warnings = [];
  const welcome = bindBabyzWelcome(p.doc, {fetch: s.fetch, warn: (...a) => warnings.push(a), load: sharedLoader});
  assert.ok(welcome);
  assert.equal(p.menuOpen.hidden, false, "Help > Welcome... becomes visible when Welcome is bound");

  assert.equal(await welcome.open(), true);
  assert.deepEqual(warnings, []);
  assert.deepEqual([p.dialog.open, p.dialog.shown, p.house.dataset.welcome, p.doc.activeElement === p.play],
                   [true, 1, "open", true]);
  assert.equal(p.title.textContent, "Welcome to Babyz Reframed");
  assert.equal(p.play.textContent, "Play");
  assert.deepEqual([p.dialog.style.width, p.dialog.style.height, p.dialog.dataset.nativeDialogId],
                   ["714px", "617px", "welcome"]);
  assert.equal(p.logo.style.imageRendering, "pixelated");
  assert.deepEqual([p.logo.style.left, p.logo.style.top, p.logo.style.width, p.logo.style.height],
                   ["306px", "13px", "96px", "96px"]);

  const client = p.play.parent;
  const panel = client.children.find(c => c.dataset.introWelcome === "true");
  assert.ok(panel);
  const [filesBtn, discord, games, notes] = panel.children;
  assert.equal(filesBtn.dataset.introFiles, "true");
  assert.equal(filesBtn.textContent, "Files");
  filesBtn.click();
  assert.equal(p.localFiles.clicks, 1, "Files opens Babyz File Manager");
  assert.equal(discord.href, introShared.INTRO_DISCORD_URL);
  assert.equal(games.href, "/games/");
  assert.deepEqual(notes.children.map(g => g.dataset.introEntry), ["2026-12-20", "2026-12-18"]);

  // Tab walks changelog, Files, Discord, Games, Play; Shift+Tab reverses.
  client.dispatchEvent(key("Tab"));
  assert.equal(p.doc.activeElement, notes);
  client.dispatchEvent(key("Tab"));
  assert.equal(p.doc.activeElement, filesBtn);
  client.dispatchEvent(key("Tab"));
  assert.equal(p.doc.activeElement, discord);
  client.dispatchEvent(key("Tab"));
  assert.equal(p.doc.activeElement, games);
  client.dispatchEvent(key("Tab"));
  assert.equal(p.doc.activeElement, p.play);
  client.dispatchEvent(key("Tab", {shiftKey: true}));
  assert.equal(p.doc.activeElement, games);

  // Escape closes Welcome when no modal or menu overlay sits above it.
  const esc = key("Escape");
  p.doc.dispatchEvent(esc);
  assert.equal(esc.defaultPrevented, true);
  assert.equal(p.dialog.open, false);
  assert.equal(p.house.dataset.welcome, "closed");
});

test("skips automatic startup on PETZ_SKIP_PREGAME or in-session reloads, while Help > Welcome... still opens it", async () => {
  const skipped = makePage();
  const s1 = makeServer({config: {hidden: [], disabled: [], skipPregame: true, gameChooser: true}});
  const w1 = bindBabyzWelcome(skipped.doc, {fetch: s1.fetch, warn() {}, load: sharedLoader});
  assert.equal(await w1.open(), false);
  assert.deepEqual([skipped.dialog.open, skipped.house.dataset.welcome], [false, "skipped"]);

  // Manual Help > Welcome... opens even when skipPregame is enabled.
  skipped.menuOpen.click();
  for (let i = 0; i < 5 && !skipped.dialog.open; i++) await Promise.resolve();
  assert.equal(skipped.dialog.open, true);
  assert.equal(skipped.house.dataset.welcome, "open");

  // In-session household reloads (Play Together, Switch Baby, Restore) skip automatic Welcome without fetching.
  const continuing = makePage({continuing: true, desktop: true, hasFiles: false});
  const s2 = makeServer({config: {hidden: [], disabled: [], skipPregame: false}});
  const w2 = bindBabyzWelcome(continuing.doc, {fetch: s2.fetch, warn() {}, load: sharedLoader});
  assert.deepEqual(s2.seen, [], "continuing reload does not prefetch changelog");
  assert.equal(await w2.open(), false);
  assert.equal(continuing.house.dataset.welcome, "skipped");
  assert.equal(await w2.open({manual: true}), true);
  const panel = continuing.play.parent.children.find(c => c.dataset.introWelcome === "true");
  assert.equal(panel.children.some(c => c.dataset.introGames), false, "desktop omits Games");
  assert.equal(panel.children.some(c => c.dataset.introFiles), false, "omits Files when File Manager is absent");
});

test("Escape leaves Welcome open while a modal dialog sits above it, and offline file: previews skip binding", async () => {
  const p = makePage({overlayOpen: true});
  const welcome = bindBabyzWelcome(p.doc, {fetch: makeServer().fetch, warn() {}, load: sharedLoader});
  assert.equal(await welcome.open(), true);
  const esc = key("Escape");
  p.doc.dispatchEvent(esc);
  assert.equal(esc.defaultPrevented, false);
  assert.equal(p.dialog.open, true);

  const filePreview = makePage({protocol: "file:"});
  assert.equal(bindBabyzWelcome(filePreview.doc, {fetch: makeServer().fetch, warn() {}}), null);
  assert.equal(filePreview.menuOpen.hidden, true);
});

test("welcome-page.mjs has no static JSON-attribute imports so packaged WebViews can bundle Babyz modules", () => {
  const source = read("web/babyz/welcome-page.mjs");
  assert.doesNotMatch(source, /from\s+["'][^"']*browser-i18n\.js["']/);
  assert.doesNotMatch(source, /from\s+["'][^"']*browser-intro-welcome\.js["']/);
  assert.doesNotMatch(source, /from\s+["'][^"']*ui-availability\.js["']/);
});

test("centers and fits Welcome inside the visible Babyz room area rather than overflowing below the house", async () => {
  // Tall desktop browser window (1047 x 1277) where the 1024 x 768 room ends at y = 790.
  const tall = makePage({width: 1047, height: 1277});
  const roomBox = {left: 11, top: 22, right: 1035, bottom: 790, width: 1024, height: 768};
  tall.house.querySelector = sel => sel.includes(".room-viewport") ? {getBoundingClientRect: () => roomBox} : null;
  const welcomeTall = bindBabyzWelcome(tall.doc, {fetch: makeServer().fetch, warn() {}, load: sharedLoader});
  assert.equal(await welcomeTall.open(), true);
  const top = Number.parseFloat(tall.dialog.style.top);
  const left = Number.parseFloat(tall.dialog.style.left);
  const width = Number.parseFloat(tall.dialog.style.width);
  const height = Number.parseFloat(tall.dialog.style.height);
  assert.ok(top >= 22, `expected Welcome top (${top}) below toolbar (22)`);
  assert.ok(top + height <= 790, `expected Welcome bottom (${top + height}) inside room bottom (790)`);
  assert.ok(left >= 11 && left + width <= 1035, `expected Welcome horizontal bounds inside room`);

  // Scaled-down room (696 x 522 at top 22..544 inside a 700 x 1100 browser window).
  const compact = makePage({width: 700, height: 1100});
  const compactBox = {left: 2, top: 22, right: 698, bottom: 544, width: 696, height: 522};
  compact.house.querySelector = sel => sel.includes(".room-viewport") ? {getBoundingClientRect: () => compactBox} : null;
  const welcomeCompact = bindBabyzWelcome(compact.doc, {fetch: makeServer().fetch, warn() {}, load: sharedLoader});
  assert.equal(await welcomeCompact.open(), true);
  const cTop = Number.parseFloat(compact.dialog.style.top);
  const cHeight = Number.parseFloat(compact.dialog.style.height);
  assert.ok(cTop >= 22 && cTop + cHeight <= 544, `expected compact Welcome (${cTop}..${cTop + cHeight}) inside 22..544`);
});
