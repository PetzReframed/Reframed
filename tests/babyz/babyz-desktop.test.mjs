import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {runInNewContext} from 'node:vm';
import {bindBabyzDesktop} from '../../web/shared/browser-babyz-desktop.js';
import {DESKTOP_UPDATE_RESTART_COMMAND} from '../../web/shared/browser-desktop-update.js';
import {bindBabyzStorage} from '../../web/babyz/storage-page.mjs';
import {ADOPTION_PREFIX} from '../../web/babyz/storage.mjs';
import {memoryStorage} from './kept-baby-fixture.mjs';

const prepareUpdateScript = readFileSync(new URL('../../desktop/src/prepare-update.js', import.meta.url), 'utf8');

class Element extends EventTarget {
  constructor(tag, id = '') {
    super();
    this.tagName = tag.toUpperCase();
    this.id = id;
    this.children = [];
    this.parentElement = null;
    this.dataset = {};
    this.attributes = new Map();
    this.hidden = false;
    this.disabled = false;
    this.textContent = '';
    this.title = '';
    this.href = '';
    this.value = '';
    this.popoverOpen = false;
  }
  appendChild(child) {
    child.remove();
    child.parentElement = this;
    this.children.push(child);
    return child;
  }
  append(...nodes) { for (const node of nodes) this.appendChild(node); }
  insertBefore(child, reference) {
    child.remove();
    child.parentElement = this;
    const index = this.children.indexOf(reference);
    if (index >= 0) this.children.splice(index, 0, child);
    else this.children.push(child);
    return child;
  }
  remove() {
    if (!this.parentElement) return;
    const index = this.parentElement.children.indexOf(this);
    if (index >= 0) this.parentElement.children.splice(index, 1);
    this.parentElement = null;
  }
  setAttribute(name, value) {
    this.attributes.set(name, String(value));
    if (name === 'id') this.id = String(value);
  }
  getAttribute(name) { return this.attributes.get(name) ?? null; }
  removeAttribute(name) { this.attributes.delete(name); }
  matches(selector) {
    if (selector === ':popover-open') return this.popoverOpen;
    if (selector === 'a[href^="https://"]') return this.tagName === 'A' && this.href.startsWith('https://');
    return false;
  }
  closest(selector) {
    for (let current = this; current; current = current.parentElement) {
      if (current.matches(selector)) return current;
    }
    return null;
  }
  hidePopover() { this.popoverOpen = false; }
  click() { this.dispatchEvent(new Event('click', {bubbles: true, cancelable: true})); }
  querySelectorAll(selector) {
    const found = [];
    const visit = node => {
      for (const child of node.children) {
        if ((selector === 'p' && child.tagName === 'P')
            || (selector === 'a[href^="https://"]' && child.tagName === 'A' && child.href.startsWith('https://'))) {
          found.push(child);
        }
        visit(child);
      }
    };
    visit(this);
    return found;
  }
}

function makeHouseFixture({desktop = true, updateReady = false} = {}) {
  const navigations = [];
  const doc = new EventTarget();
  const body = new Element('body');
  const toolbar = new Element('header', 'house-toolbar');
  const nav = new Element('nav');
  const roomHeading = new Element('h1', 'house-room');
  toolbar.append(nav, roomHeading);

  const files = new Element('span', 'house-files');
  const backUp = new Element('button', 'babyz-back-up');
  files.append(backUp);
  const status = new Element('output', 'babyz-storage-status');

  const settings = new Element('div', 'house-settings');
  const web = new Element('dialog', 'house-web');
  const games = new Element('p', 'house-web-games');
  const externalNote = new Element('p');
  externalNote.textContent = 'External links open in a new tab.';
  const guideLink = new Element('a');
  guideLink.href = 'https://github.com/PetzReframed/Reframed/tree/main/docs/babyz';
  guideLink.setAttribute('target', '_blank');
  const guideP = new Element('p');
  guideP.append(guideLink);
  web.append(games, externalNote, guideP);
  body.append(toolbar, files, settings, status, web);

  const byId = node => {
    if (node.id) return new Map([[node.id, node]]);
    return new Map();
  };
  function findById(root, id) {
    if (root.id === id) return root;
    for (const child of root.children) {
      const hit = findById(child, id);
      if (hit) return hit;
    }
    return null;
  }

  class FakeSheet {
    replaceSync(text) { this.cssText = text; }
  }
  const win = Object.assign(new EventTarget(), {
    __REFRAMED_DESKTOP__: desktop,
    __REFRAMED_DESKTOP_UPDATE_READY__: updateReady,
    CSSStyleSheet: FakeSheet,
    Event,
    CustomEvent,
    location: {pathname: '/babyz/', assign: href => navigations.push(href)},
    fetch: async () => ({ok: true, json: async () => ({autoUpdate: true, server: 'https://example.invalid'})}),
  });
  Object.assign(doc, {
    documentElement: {dataset: {}},
    body,
    defaultView: win,
    adoptedStyleSheets: [],
    location: win.location,
    createElement: tag => new Element(tag),
    getElementById: id => findById(body, id),
    querySelectorAll: selector => selector === 'button[popovertarget="house-settings"]'
      ? nav.children.filter(node => node.getAttribute('popovertarget') === 'house-settings')
      : [],
  });
  void byId;
  return {doc, win, body, toolbar, nav, roomHeading, files, backUp, status, settings, web, games, externalNote, guideLink, navigations};
}

test('bindBabyzDesktop ignores non-desktop windows and is idempotent', () => {
  const browser = makeHouseFixture({desktop: false});
  assert.equal(bindBabyzDesktop(browser.doc, {win: browser.win}), null);
  assert.equal(browser.doc.getElementById('babyz-desktop-exit'), null);
  assert.equal(browser.doc.documentElement.dataset.reframedDesktop, undefined);
  assert.equal(browser.games.hidden, false);

  const desktop = makeHouseFixture({desktop: true});
  const optionsHeading = new Element('button');
  optionsHeading.setAttribute('popovertarget', 'house-settings');
  optionsHeading.hidden = true;
  desktop.nav.append(optionsHeading);
  assert.ok(bindBabyzDesktop(desktop.doc, {win: desktop.win}));
  assert.equal(desktop.doc.documentElement.dataset.reframedDesktop, 'true');
  assert.equal(optionsHeading.hidden, false);
  assert.equal(bindBabyzDesktop(desktop.doc, {win: desktop.win}), null);
  assert.equal(desktop.files.children.filter(node => node.id === 'babyz-desktop-exit').length, 1);
});

test('desktop File > Exit flushes before closing and blocks close on a save error', () => {
  const f = makeHouseFixture();
  bindBabyzDesktop(f.doc, {win: f.win});
  let flushes = 0, fail = false;
  f.doc.addEventListener('babyz-desktop-flush', event => {
    event.detail.handled = true;
    flushes++;
    if (fail) event.detail.error = new Error('Storage full');
  });

  const exit = f.doc.getElementById('babyz-desktop-exit');
  assert.ok(exit);
  fail = true;
  exit.click();
  assert.equal(flushes, 1);
  assert.deepEqual(f.navigations, []);
  assert.equal(f.status.textContent, 'Storage full');

  fail = false;
  f.status.textContent = '';
  exit.click();
  assert.equal(flushes, 2);
  assert.deepEqual(f.navigations, ['/__desktop/close']);
});

test('desktop Options adds Online Options and places Check for Updates in Help when present', async () => {
  const f = makeHouseFixture();
  const helpMenu = new Element('div', 'house-help-menu');
  f.body.append(helpMenu);
  let loads = 0, opened = [];
  const load = async name => {
    loads++;
    if (loads <= 2) throw new Error('network hiccup');
    if (name === 'browser-online-options.js') {
      return {
        createBrowserOnlineOptions({container, desktopFetch}) {
          assert.equal(container, f.body);
          assert.equal(typeof desktopFetch, 'function');
          return {open(kind) { opened.push(kind); }};
        },
      };
    }
    return {createBrowserI18n: () => ({t: key => key})};
  };
  bindBabyzDesktop(f.doc, {win: f.win, load});

  const online = f.doc.getElementById('babyz-desktop-online');
  const updates = f.doc.getElementById('babyz-desktop-updates');
  assert.ok(online && updates);
  assert.equal(online.parentElement, f.settings);
  assert.equal(updates.parentElement, helpMenu);

  f.settings.popoverOpen = true;
  online.click();
  assert.equal(f.settings.popoverOpen, false);
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(f.status.textContent, 'network hiccup');
  assert.deepEqual(opened, []);

  // Retry succeeds and reuses the created panel on subsequent clicks.
  online.click();
  await new Promise(resolve => setTimeout(resolve, 0));
  online.click();
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.deepEqual(opened, ['online', 'online']);

  helpMenu.popoverOpen = true;
  updates.click();
  assert.equal(helpMenu.popoverOpen, false);
  assert.deepEqual(f.navigations, ['/__desktop/check-for-updates']);
});

test('desktop toolbar shows Restart outside nav when an update is ready and clears when dismissed', () => {
  const f = makeHouseFixture({updateReady: true});
  bindBabyzDesktop(f.doc, {win: f.win});
  const restart = f.doc.getElementById('babyz-desktop-restart');
  assert.ok(restart);
  assert.equal(restart.getAttribute('role'), 'menuitem');
  assert.equal(restart.dataset.portCommand, DESKTOP_UPDATE_RESTART_COMMAND);
  assert.match(f.doc.adoptedStyleSheets[0].cssText, /\[role=menubar\]>button\[data-port-command="restart-update"\]/);
  assert.equal(restart.parentElement, f.toolbar);
  assert.equal(f.nav.children.length, 0);
  assert.equal(f.toolbar.children.indexOf(restart) < f.toolbar.children.indexOf(f.roomHeading), true);

  restart.click();
  restart.click();
  assert.equal(restart.disabled, true);
  assert.deepEqual(f.navigations, ['/__desktop/restart-for-update']);

  f.win.dispatchEvent(new CustomEvent('reframed-update-ready', {detail: {ready: false}}));
  assert.equal(f.doc.getElementById('babyz-desktop-restart'), null);

  f.win.dispatchEvent(new CustomEvent('reframed-update-ready', {detail: {ready: true}}));
  const reopened = f.doc.getElementById('babyz-desktop-restart');
  assert.ok(reopened);
  assert.equal(reopened.disabled, false);
});

test('reframed-prepare-update defers while busy, cancels on error and saves once when ready', async () => {
  const f = makeHouseFixture();
  const binding = bindBabyzDesktop(f.doc, {win: f.win});
  let state = 'busy', flushes = 0;
  f.doc.addEventListener('babyz-desktop-flush', event => {
    event.detail.handled = true;
    flushes++;
    if (state === 'busy') event.detail.busy = true;
    else if (state === 'error') event.detail.error = new Error('Quota exceeded');
  });

  const dispatchPrepare = () => new Promise(resolve => runInNewContext(prepareUpdateScript, {
    window: f.win, location: {assign: resolve}, CustomEvent,
  }));

  assert.equal(await dispatchPrepare(), '/__desktop/update-deferred');
  assert.equal(binding.updatePending, false);

  state = 'error';
  assert.equal(await dispatchPrepare(), '/__desktop/update-cancelled');
  assert.equal(binding.updatePending, false);
  assert.equal(f.status.textContent, 'Quota exceeded');

  state = 'ready';
  assert.equal(await dispatchPrepare(), '/__desktop/update-ready');
  assert.equal(binding.updatePending, true);
  const countAfterReady = flushes;
  assert.equal(await dispatchPrepare(), '/__desktop/update-ready');
  assert.equal(flushes, countAfterReady);
});

test('fallback flush uses pagehide and backUp disabled when the page has no desktop flush hook', async () => {
  const f = makeHouseFixture();
  bindBabyzDesktop(f.doc, {win: f.win});
  let hides = 0;
  f.win.addEventListener('pagehide', () => { hides++; });
  const dispatchPrepare = () => new Promise(resolve => runInNewContext(prepareUpdateScript, {
    window: f.win, location: {assign: resolve}, CustomEvent,
  }));

  f.backUp.disabled = true;
  assert.equal(await dispatchPrepare(), '/__desktop/update-deferred');
  assert.equal(hides, 0);

  f.backUp.disabled = false;
  assert.equal(await dispatchPrepare(), '/__desktop/update-ready');
  assert.equal(hides, 1);
});

test('window close request flushes progress and cancels only on a save error', () => {
  const f = makeHouseFixture();
  bindBabyzDesktop(f.doc, {win: f.win});
  let fail = false;
  f.doc.addEventListener('babyz-desktop-flush', event => {
    event.detail.handled = true;
    if (fail) event.detail.error = new Error('Write blocked');
  });

  assert.equal(f.win.dispatchEvent(new Event('reframed-close-request', {cancelable: true})), true);
  fail = true;
  assert.equal(f.win.dispatchEvent(new Event('reframed-close-request', {cancelable: true})), false);
  assert.equal(f.status.textContent, 'Write blocked');
});

test('Babyz on the Web hides Choose another game and routes external links through the desktop host', () => {
  const f = makeHouseFixture();
  bindBabyzDesktop(f.doc, {win: f.win});
  assert.equal(f.games.hidden, true);
  assert.equal(f.externalNote.textContent, 'External links open in your browser.');
  assert.equal(f.guideLink.getAttribute('target'), null);

  const click = new Event('click', {bubbles: true, cancelable: true});
  Object.defineProperty(click, 'target', {value: f.guideLink});
  f.web.dispatchEvent(click);
  assert.equal(click.defaultPrevented, true);
  assert.deepEqual(f.navigations, ['https://github.com/PetzReframed/Reframed/tree/main/docs/babyz']);
});

test('storage-page babyz-desktop-flush saves active baby progress and reports busy during backup', async () => {
  const storage = memoryStorage();
  const session = memoryStorage();
  const doc = new EventTarget();
  const section = new Element('p', 'babyz-storage');
  section.dataset.room = 'Playroom';
  section.dataset.adoptionId = '1111111111111111';
  section.dataset.adoptionName = 'Baby';
  section.dataset.initialFatness = '50';
  const backUp = new Element('button', 'babyz-back-up');
  const restore = new Element('button', 'babyz-restore');
  const chooser = new Element('input', 'babyz-restore-file');
  const status = new Element('output', 'babyz-storage-status');
  const map = new Map([
    ['babyz-storage', section],
    ['babyz-back-up', backUp],
    ['babyz-restore', restore],
    ['babyz-restore-file', chooser],
    ['babyz-storage-status', status],
  ]);
  const win = Object.assign(new EventTarget(), {__REFRAMED_DESKTOP__: true, location: {protocol: 'http:'}});
  Object.assign(doc, {
    defaultView: win,
    location: win.location,
    getElementById: id => map.get(id) ?? null,
    createElement: tag => new Element(tag),
  });

  let now = 1000;
  let releaseBackup;
  bindBabyzStorage(doc, {
    getStorage: () => storage,
    getSession: () => session,
    now: () => now,
    loadBackup: () => new Promise(resolve => { releaseBackup = resolve; }),
    download: () => {},
  });

  now = 1500;
  const flushDetail = {checkBusy: true, handled: false, busy: false, error: null};
  doc.dispatchEvent(new CustomEvent('babyz-desktop-flush', {detail: flushDetail}));
  assert.equal(flushDetail.handled, true);
  assert.equal(flushDetail.busy, false);
  assert.equal(flushDetail.error, null);
  const saved = JSON.parse(storage.getItem(ADOPTION_PREFIX + '1111111111111111'));
  assert.equal(saved.care.savedTime, 1500);

  // Trigger backup so activeTransfer becomes true, then verify busy deferral.
  backUp.click();
  const busyDetail = {checkBusy: true, handled: false, busy: false, error: null};
  doc.dispatchEvent(new CustomEvent('babyz-desktop-flush', {detail: busyDetail}));
  assert.equal(busyDetail.handled, true);
  assert.equal(busyDetail.busy, true);

  releaseBackup({exportBabyzBackup: async () => ({file: {name: 'backup.zip'}, leftOut: 0})});
  await new Promise(resolve => setTimeout(resolve, 0));
  const afterDetail = {checkBusy: true, handled: false, busy: false, error: null};
  doc.dispatchEvent(new CustomEvent('babyz-desktop-flush', {detail: afterDetail}));
  assert.equal(afterDetail.busy, false);
});

test('desktop controls and Babyz on the Web links bind when the lazy house mounts on babyz-house-ready', () => {
  const f = makeHouseFixture({updateReady: true});
  // Simulate the lightweight start shell before the house markup is mounted.
  f.web.remove();
  f.toolbar.remove();
  f.files.remove();
  f.settings.remove();
  bindBabyzDesktop(f.doc, {win: f.win});
  assert.equal(f.doc.getElementById('babyz-desktop-exit'), null);

  // Mount the house DOM and notify desktop bindings via babyz-house-ready.
  f.body.append(f.toolbar, f.files, f.settings, f.web);
  f.doc.dispatchEvent(new CustomEvent('babyz-house-ready'));
  assert.ok(f.doc.getElementById('babyz-desktop-exit'));
  assert.ok(f.doc.getElementById('babyz-desktop-online'));
  assert.ok(f.doc.getElementById('babyz-desktop-updates'));
  assert.ok(f.doc.getElementById('babyz-desktop-restart'));
  assert.equal(f.games.hidden, true);
  assert.equal(f.externalNote.textContent, 'External links open in your browser.');
  assert.equal(f.guideLink.getAttribute('target'), null);

  // Firing babyz-house-ready again stays idempotent and clicks navigate only once.
  f.doc.dispatchEvent(new CustomEvent('babyz-house-ready'));
  const click = new Event('click', {bubbles: true, cancelable: true});
  Object.defineProperty(click, 'target', {value: f.guideLink});
  f.web.dispatchEvent(click);
  assert.equal(click.defaultPrevented, true);
  assert.deepEqual(f.navigations, ['https://github.com/PetzReframed/Reframed/tree/main/docs/babyz']);
});
