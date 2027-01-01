import assert from "node:assert/strict";
import test from "node:test";

import {AUTO_START_KEY, mountBabyzStartPage} from "../../web/babyz/start-page.mjs";

class ElementStub {
  constructor(tag, doc) {
    this.tagName = tag.toUpperCase();
    this.ownerDocument = doc;
    this.id = "";
    this.className = "";
    this.type = "";
    this.title = "";
    this.hidden = false;
    this.disabled = false;
    this.open = false;
    this.dataset = {};
    this.attributes = new Map();
    this.listeners = new Map();
    this.children = [];
    this.parentElement = null;
    this.style = {
      setProperty(k, v) { this[k] = v; },
      removeProperty(k) { delete this[k]; },
    };
    this._text = "";
    this._html = "";
    this.files = [];
    this.value = "";
    this.href = "";
    this.src = "";
    this.rel = "";
    this.offsetWidth = 180;
  }

  get textContent() {
    if (this.children.length) return this._text + this.children.map(c => c.textContent).join("");
    return this._text;
  }

  set textContent(value) {
    this._text = String(value);
    this.children = [];
  }

  get innerHTML() { return this._html; }
  set innerHTML(value) {
    this._html = String(value);
    if (this.tagName === "TEMPLATE") {
      this.content = this.ownerDocument._parseFragment(this._html);
    }
  }

  setAttribute(name, value) {
    const text = String(value);
    this.attributes.set(name, text);
    if (name === "id") this.id = text;
    if (name === "class") this.className = text;
    if (name === "href") this.href = text;
    if (name === "src") this.src = text;
    if (name === "rel") this.rel = text;
    if (name === "hidden") this.hidden = true;
    if (name.startsWith("data-")) {
      const camel = name.slice(5).replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
      this.dataset[camel] = text;
    }
  }

  getAttribute(name) {
    if (name === "id" && this.id) return this.id;
    if (name === "href" && this.href) return this.href;
    if (name === "src" && this.src) return this.src;
    if (name === "rel" && this.rel) return this.rel;
    return this.attributes.has(name) ? this.attributes.get(name) : null;
  }

  removeAttribute(name) {
    this.attributes.delete(name);
    if (name === "hidden") this.hidden = false;
  }

  append(...nodes) {
    for (const node of nodes) {
      if (node == null) continue;
      if (node._isFragment) {
        this.append(...node.children);
        continue;
      }
      if (typeof node === "string") {
        this._text += node;
        continue;
      }
      if (node.parentElement) node.remove();
      node.parentElement = this;
      this.children.push(node);
      this.ownerDocument._onInsert?.(this, node);
    }
  }

  insertBefore(node, ref) {
    if (node.parentElement) node.remove();
    node.parentElement = this;
    const at = ref ? this.children.indexOf(ref) : -1;
    if (at >= 0) this.children.splice(at, 0, node);
    else this.children.push(node);
    this.ownerDocument._onInsert?.(this, node);
  }

  replaceChildren(...nodes) {
    for (const child of this.children) child.parentElement = null;
    this.children = [];
    this._text = "";
    this.append(...nodes);
  }

  remove() {
    if (!this.parentElement) return;
    const list = this.parentElement.children;
    const at = list.indexOf(this);
    if (at >= 0) list.splice(at, 1);
    this.parentElement = null;
  }

  contains(target) {
    if (target === this) return true;
    return this.children.some(child => child.contains(target));
  }

  addEventListener(type, fn, opts) {
    const list = this.listeners.get(type) ?? [];
    list.push({fn, once: Boolean(opts?.once)});
    this.listeners.set(type, list);
  }

  removeEventListener(type, fn) {
    const list = this.listeners.get(type);
    if (!list) return;
    this.listeners.set(type, list.filter(item => item.fn !== fn));
  }

  dispatchEvent(event) {
    event.target ??= this;
    const list = [...(this.listeners.get(event.type) ?? [])];
    for (const item of list) {
      if (item.once) this.removeEventListener(event.type, item.fn);
      item.fn(event);
    }
    return !event.defaultPrevented;
  }

  click() {
    if (this.disabled) return;
    this.dispatchEvent({type: "click", target: this, preventDefault() {}});
  }

  focus() { this.ownerDocument.activeElement = this; }

  matches(selector) {
    if (selector === ":popover-open") return this.dataset.menuOpen === "true";
    if (selector === "button" || selector === "p") return this.tagName === selector.toUpperCase();
    if (selector === "button[popovertarget]") return this.tagName === "BUTTON" && this.attributes.has("popovertarget");
    if (selector === 'link[rel="stylesheet"]') return this.tagName === "LINK" && this.rel === "stylesheet";
    if (selector === 'link[rel="apple-touch-icon"]') return this.tagName === "LINK" && this.rel === "apple-touch-icon";
    return false;
  }

  closest(selector) {
    for (let node = this; node; node = node.parentElement) {
      if (node.matches(selector)) return node;
    }
    return null;
  }

  querySelectorAll(selector) {
    const found = [];
    const walk = node => {
      for (const child of node.children) {
        if (child.matches(selector)) found.push(child);
        walk(child);
      }
    };
    walk(this);
    return found;
  }

  querySelector(selector) { return this.querySelectorAll(selector)[0] ?? null; }
  getBoundingClientRect() { return {left: 0, top: 0, right: 1024, bottom: 768, width: 1024, height: 768}; }
}

function makeStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    get length() { return map.size; },
    key: i => Array.from(map.keys())[i] ?? null,
    getItem: k => map.has(k) ? map.get(k) : null,
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: k => map.delete(k),
  };
}

function createHarness({
  desktop = false,
  storage = makeStorage(),
  session = makeStorage(),
  payload = {
    format: "babyz-house-payload-v1",
    styles: ["./assets/house.css"],
    html: '<main id="babyz-house"></main>',
    scripts: [
      {type: "classic", src: "./assets/foley.js"},
      {type: "module", src: "./assets/travel.mjs"},
      {type: "module", src: "./assets/classic.mjs"},
    ],
  },
  streamChunks = null,
  fetchError = null,
} = {}) {
  const events = [];
  const loadedStyles = [];
  const loadedClassic = [];
  const loadedModules = [];
  const openedUrls = [];
  const navigated = [];

  const view = {
    __REFRAMED_DESKTOP__: desktop,
    innerWidth: 1280,
    innerHeight: 1080,
    localStorage: storage,
    sessionStorage: session,
    Event,
    CustomEvent,
    location: {
      href: "https://example.test/babyz/",
      pathname: "/babyz/",
      protocol: "https:",
      assign: url => navigated.push(url),
      reload: () => events.push("reload"),
    },
    open: url => openedUrls.push(url),
    addEventListener() {},
    removeEventListener() {},
    setTimeout: fn => { void fn; return 1; },
    clearTimeout() {},
    confirm: () => true,
    console: {error: () => {}},
  };

  const doc = {
    defaultView: view,
    baseURI: "https://example.test/babyz/",
    location: view.location,
    adoptedStyleSheets: [],
    listeners: new Map(),
    createElement(tag) { return new ElementStub(tag, doc); },
    getElementById(id) {
      const find = node => {
        if (node.id === id) return node;
        for (const child of node.children) {
          const hit = find(child);
          if (hit) return hit;
        }
        return null;
      };
      return find(doc.body) ?? find(doc.head);
    },
    querySelectorAll(sel) {
      return [...doc.head.querySelectorAll(sel), ...doc.body.querySelectorAll(sel)];
    },
    querySelector(sel) { return doc.querySelectorAll(sel)[0] ?? null; },
    addEventListener(type, fn, opts) {
      const list = doc.listeners.get(type) ?? [];
      list.push({fn, once: Boolean(opts?.once)});
      doc.listeners.set(type, list);
    },
    removeEventListener(type, fn) {
      const list = doc.listeners.get(type);
      if (!list) return;
      doc.listeners.set(type, list.filter(item => item.fn !== fn));
    },
    dispatchEvent(event) {
      events.push(event.type);
      const list = [...(doc.listeners.get(event.type) ?? [])];
      for (const item of list) {
        if (item.once) doc.removeEventListener(event.type, item.fn);
        item.fn(event);
      }
      return true;
    },
    _parseFragment() {
      const house = new ElementStub("main", doc);
      house.id = "babyz-house";
      const toolbar = new ElementStub("header", doc);
      toolbar.id = "house-toolbar";
      const room = new ElementStub("h1", doc);
      room.id = "house-room";
      room.textContent = "Playroom";
      toolbar.append(room);
      const files = new ElementStub("div", doc);
      files.id = "house-files";
      const settings = new ElementStub("div", doc);
      settings.id = "house-settings";
      house.append(toolbar, files, settings);
      return {_isFragment: true, children: [house]};
    },
    _onInsert(parent, node) {
      if (parent === doc.head && node.tagName === "LINK" && node.rel === "stylesheet") {
        loadedStyles.push(node.href);
        queueMicrotask(() => node.dispatchEvent({type: "load"}));
      } else if (parent === doc.body && node.tagName === "SCRIPT" && node.src) {
        loadedClassic.push(node.src);
        events.push("classic:" + node.src);
        queueMicrotask(() => node.dispatchEvent({type: "load"}));
      }
    },
  };
  doc.head = new ElementStub("head", doc);
  doc.body = new ElementStub("body", doc);
  doc.documentElement = new ElementStub("html", doc);

  const startMarker = doc.createElement("div");
  startMarker.id = "babyz-start";
  startMarker.dataset.payload = "./assets/house-payload.json";
  startMarker.dataset.payloadBytes = "200";
  startMarker.dataset.icon = "./assets/icon.png";
  startMarker.dataset.roomSize = "1024,768";
  doc.body.append(startMarker);

  const fetches = [];
  const fetchImpl = async url => {
    fetches.push(url);
    if (fetchError) throw fetchError;
    const text = JSON.stringify(payload);
    if (streamChunks) {
      const encoded = new TextEncoder().encode(text);
      const mid = Math.floor(encoded.length / 2);
      const parts = [encoded.slice(0, mid), encoded.slice(mid)];
      let i = 0;
      return {
        ok: true,
        status: 200,
        body: {
          getReader: () => ({
            read: async () => i < parts.length ? {done: false, value: parts[i++]} : {done: true, value: undefined},
          }),
        },
      };
    }
    return {ok: true, status: 200, text: async () => text};
  };

  const importModule = async url => {
    loadedModules.push(url);
    events.push("module:" + url);
  };

  return {doc, view, fetches, loadedStyles, loadedClassic, loadedModules, events, openedUrls, navigated, fetchImpl, importModule};
}

test("start page stays idle until Run is clicked, then streams payload and mounts house in order", async () => {
  const h = createHarness({streamChunks: true});
  const session = mountBabyzStartPage(h.doc, {fetch: h.fetchImpl, importModule: h.importModule});

  assert.equal(session.snapshot().phase, "idle");
  assert.equal(h.fetches.length, 0);
  const host = h.doc.getElementById("babyz-start-host");
  assert.ok(host);
  const runButton = host.querySelectorAll("button").find(b => b.className.includes("run-button"));
  assert.ok(runButton);
  assert.equal(runButton.textContent, "Run");
  assert.equal(runButton.style["--run-icon"], "url(./assets/icon.png)");
  const idleBar = h.doc.getElementById("house-toolbar");
  assert.ok(idleBar);
  assert.equal(idleBar.style.background, "ButtonFace");
  assert.equal(idleBar.style.height, "22px");
  assert.equal(idleBar.style.font, "12px Tahoma, sans-serif");
  assert.equal(h.doc.getElementById("house-backup-now"), null);
  assert.equal(h.doc.getElementById("house-fullscreen"), null);
  assert.ok(h.doc.getElementById("house-files"));
  const headings = h.doc.getElementById("house-toolbar").querySelectorAll("button")
    .filter(b => b.getAttribute("popovertarget") && !b.hidden).map(b => b.textContent);
  assert.deepEqual(headings, ["File", "Options", "Web"]);
  const settingsItems = h.doc.getElementById("house-settings").querySelectorAll("button")
    .filter(b => !b.hidden).map(b => b.textContent);
  assert.deepEqual(settingsItems, ["Online Options..."]);
  const webItems = h.doc.getElementById("house-web-menu").querySelectorAll("button")
    .filter(b => !b.hidden).map(b => b.textContent);
  assert.deepEqual(webItems, ["Reframed", "GitHub", "Discord"]);

  const ok = await session.start({automatic: false});
  assert.equal(ok, true);
  assert.equal(session.snapshot().phase, "playing");
  assert.deepEqual(h.fetches, ["./assets/house-payload.json"]);
  assert.deepEqual(h.loadedStyles, ["./assets/house.css"]);
  assert.deepEqual(h.loadedClassic, ["./assets/foley.js"]);
  assert.deepEqual(h.loadedModules, [
    "https://example.test/babyz/assets/travel.mjs",
    "https://example.test/babyz/assets/classic.mjs",
  ]);
  assert.deepEqual(h.events, [
    "classic:./assets/foley.js",
    "module:https://example.test/babyz/assets/travel.mjs",
    "module:https://example.test/babyz/assets/classic.mjs",
    "DOMContentLoaded",
    "babyz-house-ready",
  ]);
  assert.equal(h.doc.getElementById("babyz-start-host"), null);
  assert.equal(h.doc.documentElement.dataset.babyzHouseReady, "true");
  assert.ok(h.doc.getElementById("babyz-house"));
});

test("auto-starts on desktop builds and preserves desktop-injected toolbar and menu buttons", async () => {
  const h = createHarness({desktop: true});
  let resolveFetch;
  const delayedFetch = () => new Promise(resolve => { resolveFetch = resolve; });
  const session = mountBabyzStartPage(h.doc, {fetch: delayedFetch, importModule: h.importModule});

  assert.equal(session.snapshot().phase, "loading");
  const desktopHeadings = h.doc.getElementById("house-toolbar").querySelectorAll("button")
    .filter(b => b.getAttribute("popovertarget") && !b.hidden).map(b => b.textContent);
  assert.deepEqual(desktopHeadings, ["File", "Options", "Web"]);
  const status = h.doc.getElementById("babyz-start-host").querySelectorAll("p")
    .find(p => p.getAttribute("role") === "status" && !p.dataset.gameStatus);
  assert.ok(status);
  assert.equal(status.dataset.loadingMode, "splash");
  const picture = status.children.find(child => child.className === "petz-loading-picture");
  assert.ok(picture);
  assert.equal(picture.tagName, "CANVAS");
  assert.equal(picture.dataset.loadingSrc, "/babyz/loading.jxl");
  const exit = h.doc.createElement("button");
  exit.id = "babyz-desktop-exit";
  h.doc.getElementById("house-files").append(exit);
  const online = h.doc.createElement("button");
  online.id = "babyz-desktop-online";
  h.doc.getElementById("house-settings").append(online);
  const restart = h.doc.createElement("button");
  restart.id = "babyz-desktop-restart";
  h.doc.getElementById("house-toolbar").append(restart);

  resolveFetch({
    ok: true,
    status: 200,
    text: async () => JSON.stringify({
      format: "babyz-house-payload-v1",
      styles: ["./assets/house.css"],
      html: '<main id="babyz-house"></main>',
      scripts: [],
    }),
  });
  for (let i = 0; i < 10 && session.snapshot().phase !== "playing"; i++) await new Promise(r => setImmediate(r));

  assert.equal(session.snapshot().phase, "playing");
  assert.equal(h.doc.getElementById("house-files").contains(exit), true);
  assert.equal(h.doc.getElementById("house-settings").contains(online), true);
  assert.equal(h.doc.getElementById("house-toolbar").contains(restart), true);
});

test("auto-starts once on in-session reload flag and leaves restore notice for the house", async () => {
  const sessionStore = makeStorage({
    [AUTO_START_KEY]: "1",
    "babyz:restore-notice": "Restored 1 baby.",
  });
  const h = createHarness({session: sessionStore});
  const session = mountBabyzStartPage(h.doc, {fetch: h.fetchImpl, importModule: h.importModule});
  for (let i = 0; i < 10 && session.snapshot().phase !== "playing"; i++) await new Promise(r => setImmediate(r));

  assert.equal(session.snapshot().phase, "playing");
  assert.equal(sessionStore.getItem(AUTO_START_KEY), null);
  assert.equal(sessionStore.getItem("babyz:restore-notice"), "Restored 1 baby.");
});

test("network error restores the Run button and shows an alert notice", async () => {
  const h = createHarness({fetchError: new Error("offline")});
  const session = mountBabyzStartPage(h.doc, {fetch: h.fetchImpl, importModule: h.importModule});

  const ok = await session.start({automatic: false});
  assert.equal(ok, false);
  assert.equal(session.snapshot().phase, "idle");
  const status = h.doc.getElementById("babyz-start-host").querySelectorAll("p")
    .find(p => p.dataset.gameStatus === "true");
  assert.ok(status);
  assert.equal(status.hidden, false);
  assert.equal(status.getAttribute("role"), "alert");
  assert.match(status.textContent, /offline/);
});

test("closes the start-page picture keeper when the house mounts and skips cold codec startup on in-session reloads", async () => {
  const enableSplashFetch = harness => {
    const origCreate = harness.doc.createElement.bind(harness.doc);
    harness.doc.createElement = tag => {
      const el = origCreate(tag);
      if (String(tag).toLowerCase() === "canvas") el.getContext = () => ({putImageData() {}, drawImage() {}});
      return el;
    };
    harness.view.fetch = async url => ({
      ok: true,
      status: 200,
      headers: {get: () => '"test-etag"'},
      arrayBuffer: async () => new Uint8Array([1, 2, 3, 4]).buffer,
      url,
    });
  };

  let created = 0, closed = 0;
  const loadShared = async name => {
    assert.equal(name, "browser-picture-keep.js");
    return {
      createBrowserPictureKeeper() {
        created++;
        let rejectPending = null;
        return {
          chosen: () => new Promise((_, reject) => { rejectPending = reject; }),
          close() {
            closed++;
            rejectPending?.(new DOMException("Closed", "AbortError"));
          },
        };
      },
    };
  };

  const h1 = createHarness();
  enableSplashFetch(h1);
  const session1 = mountBabyzStartPage(h1.doc, {fetch: h1.fetchImpl, importModule: h1.importModule, loadShared});
  for (let i = 0; i < 5 && created === 0; i++) await new Promise(r => setImmediate(r));
  assert.equal(created, 1);
  assert.equal(closed, 0);

  const ok = await session1.start({automatic: false});
  assert.equal(ok, true);
  assert.equal(closed, 1);
  assert.equal(h1.doc.documentElement.dataset.babyzContinuing, undefined);

  let reloadKeeperCalls = 0;
  const h2 = createHarness({session: makeStorage({[AUTO_START_KEY]: "1"})});
  enableSplashFetch(h2);
  const session2 = mountBabyzStartPage(h2.doc, {
    fetch: h2.fetchImpl,
    importModule: h2.importModule,
    loadShared: async () => {
      reloadKeeperCalls++;
      return {};
    },
  });
  for (let i = 0; i < 10 && session2.snapshot().phase !== "playing"; i++) await new Promise(r => setImmediate(r));
  assert.equal(session2.snapshot().phase, "playing");
  assert.equal(h2.doc.documentElement.dataset.babyzContinuing, "true");
  assert.equal(reloadKeeperCalls, 0);
});

test("marks the document for desktop framing and exposes numeric room dimensions on the start host", () => {
  const web = createHarness({desktop: false});
  mountBabyzStartPage(web.doc, {fetch: web.fetchImpl, importModule: web.importModule});
  assert.equal(web.doc.documentElement.dataset.reframedDesktop, undefined);
  const webHost = web.doc.getElementById("babyz-start-host");
  assert.equal(webHost.style["--room-w"], "1024");
  assert.equal(webHost.style["--room-h"], "768");

  const desktop = createHarness({desktop: true});
  mountBabyzStartPage(desktop.doc, {fetch: desktop.fetchImpl, importModule: desktop.importModule});
  assert.equal(desktop.doc.documentElement.dataset.reframedDesktop, "true");
});

test("autoStart option launches web builds immediately and shows an original Babyz loading tip on the splash bar", async () => {
  const h = createHarness({desktop: false});
  let resolveFetch;
  const delayedFetch = () => new Promise(resolve => { resolveFetch = resolve; });
  const session = mountBabyzStartPage(h.doc, {fetch: delayedFetch, importModule: h.importModule, autoStart: true});

  assert.equal(session.snapshot().phase, "loading");
  const status = h.doc.getElementById("babyz-start-host").querySelectorAll("p")
    .find(p => p.getAttribute("role") === "status" && !p.dataset.gameStatus);
  assert.ok(status);
  assert.equal(status.dataset.loadingMode, "splash");
  assert.equal(status.dataset.loadingStatus, "Loading game engine and files…");
  const label = status.children.find(child => child.className === "petz-loading-label");
  assert.ok(label);
  assert.notEqual(label.textContent, "Loading game engine and files…");
  assert.ok(label.textContent.length > 10);

  resolveFetch({
    ok: true,
    status: 200,
    text: async () => JSON.stringify({
      format: "babyz-house-payload-v1",
      styles: ["./assets/house.css"],
      html: '<main id="babyz-house"></main>',
      scripts: [],
    }),
  });
  for (let i = 0; i < 10 && session.snapshot().phase !== "playing"; i++) await new Promise(r => setImmediate(r));
  assert.equal(session.snapshot().phase, "playing");
});
