import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BABYZ_LOADING_TIPS,
  ODDBALLZ_LOADING_TIPS,
  PETZ_LOADING_TIPS,
} from '../../web/shared/browser-loading-tips.js';
import {
  BABYZ_LOADING_PICTURE_KEY,
  LOADING_PICTURE_CACHE,
  LOADING_SCREEN_DEFAULT_NAME,
  LOADING_SCREEN_FOLDER,
  ODDBALLZ_LOADING_PICTURE_NAME,
  PETZ_LOADING_PICTURE_KEY,
  cacheCustomLoadingScreen,
  clearCustomLoadingScreenCache,
  normalizeLoadingScreenBmp,
  prepareLoadingScreenUpload,
  readCachedCustomLoadingScreen,
  readSelectedLoadingScreen,
  rgbaToLoadingBmpBytes,
  writeSelectedLoadingScreen,
} from '../../web/shared/browser-loading-picture.js';
import {createBrowserGameFrame} from '../../web/shared/browser-game-page.js';
import {createBrowserMobileLayout} from '../../web/shared/browser-mobile-layout.js';
import {createBrowserI18n} from '../../web/shared/browser-i18n.js';
import {encodePhotoPng} from '../../web/shared/browser-photo-encoding.js';

const {t} = createBrowserI18n();

function makeStorage() {
  const map = new Map();
  return {
    getItem: key => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: key => map.delete(key),
  };
}

function makeCacheStorage() {
  const buckets = new Map();
  const bucketFor = name => {
    let bucket = buckets.get(name);
    if (!bucket) {
      bucket = new Map();
      buckets.set(name, bucket);
    }
    return {
      async match(url) {
        return bucket.get(String(url))?.clone() ?? undefined;
      },
      async put(url, response) {
        bucket.set(String(url), response.clone());
      },
      async delete(url) {
        return bucket.delete(String(url));
      },
    };
  };
  return {
    buckets,
    async has(name) {
      return buckets.has(name);
    },
    async keys() {
      return [...buckets.keys()];
    },
    async open(name) {
      return bucketFor(name);
    },
  };
}

function makeDocument({caches = null} = {}) {
  const timers = new Map();
  let nextTimerId = 1;
  const painted = [];
  const view = {
    caches,
    Blob,
    Response,
    URL: {
      createObjectURL: () => 'blob:https://reframed.test/custom-splash',
      revokeObjectURL() {},
    },
    Image: class Image {
      constructor() {
        this.naturalWidth = 2;
        this.naturalHeight = 2;
        this.onload = null;
        this.onerror = null;
      }
      set src(_value) {
        queueMicrotask(() => this.onload?.());
      }
    },
    ImageData: class ImageData {
      constructor(data, width, height) {
        this.data = data;
        this.width = width;
        this.height = height;
      }
    },
    innerWidth: 1440,
    innerHeight: 900,
    MutationObserver: class MutationObserver {
      observe() {}
      disconnect() {}
    },
    requestAnimationFrame: () => 1,
    matchMedia: () => ({matches: false, addEventListener() {}, removeEventListener() {}}),
    addEventListener() {},
    removeEventListener() {},
    setInterval(fn, ms) {
      const id = nextTimerId++;
      timers.set(id, {fn, ms});
      return id;
    },
    clearInterval(id) {
      timers.delete(id);
    },
  };
  const makeNode = tag => ({
    tagName: String(tag).toUpperCase(),
    ownerDocument: null,
    style: {
      setProperty(k, v) { this[k] = v; },
      removeProperty(k) { delete this[k]; },
    },
    dataset: {},
    attributes: {},
    children: [],
    hidden: false,
    textContent: '',
    className: '',
    type: '',
    setAttribute(name, value) {
      this.attributes[name] = String(value);
    },
    getAttribute(name) {
      return this.attributes[name] ?? null;
    },
    removeAttribute(name) {
      delete this.attributes[name];
    },
    append(...nodes) {
      this.children.push(...nodes);
    },
    addEventListener() {},
    removeEventListener() {},
    querySelector: () => null,
    querySelectorAll: () => [],
    getBoundingClientRect: () => ({left: 0, top: 0, right: 1024, bottom: 742, width: 1024, height: 742}),
    getContext(kind) {
      if (this.tagName !== 'CANVAS' || kind !== '2d') return null;
      return {
        fillStyle: '',
        fillRect() {},
        putImageData: image => painted.push({width: image.width, height: image.height, rgba: Uint8Array.from(image.data)}),
        drawImage: (_img, x, y, w, h) => painted.push({x, y, width: w, height: h}),
      };
    },
  });
  const doc = {
    defaultView: view,
    adoptedStyleSheets: [],
    body: {style: {}},
    documentElement: {clientWidth: 1440, clientHeight: 900, style: {}},
    addEventListener() {},
    removeEventListener() {},
    createElement(tag) {
      const node = makeNode(tag);
      node.ownerDocument = doc;
      return node;
    },
  };
  return {doc, view, timers, painted};
}

function indexedBmp8({width = 4, height = 3} = {}) {
  const stride = (width + 3) & ~3;
  const offset = 54 + 256 * 4;
  const bytes = new Uint8Array(offset + stride * height);
  const dv = new DataView(bytes.buffer);
  dv.setUint16(0, 0x4d42, true);
  dv.setUint32(2, bytes.length, true);
  dv.setUint32(10, offset, true);
  dv.setUint32(14, 40, true);
  dv.setInt32(18, width, true);
  dv.setInt32(22, height, true);
  dv.setUint16(26, 1, true);
  dv.setUint16(28, 8, true);
  dv.setUint32(34, stride * height, true);
  for (let i = 0; i < 256; i++) {
    bytes[54 + i * 4] = (i * 3) & 255;
    bytes[54 + i * 4 + 1] = (i * 5) & 255;
    bytes[54 + i * 4 + 2] = (i * 7) & 255;
  }
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) bytes[offset + y * stride + x] = (y * width + x + 1) & 255;
  }
  return bytes;
}

test('modernized starting tips are populated, deduplicated, concise, and free of obsolete references across all three games', () => {
  const games = [
    ['Petz Reframed', PETZ_LOADING_TIPS, 'Welcome to Petz Reframed!', 75],
    ['Oddballz Reframed', ODDBALLZ_LOADING_TIPS, 'Welcome to Oddballz Reframed!', 68],
    ['Babyz Reframed', BABYZ_LOADING_TIPS, 'Welcome to Babyz Reframed!', 68],
  ];
  const obsoletePatterns = [
    /\bpetz\.com\b/i,
    /\bbabyz\.net\b/i,
    /\bworld wide web\b/i,
    /\bstarter kit\b/i,
    /\bscreen saver\b/i,
    /\bonline help\b/i,
    /\bemail\b/i,
    /\broam your whole desktop\b/i,
    /\bwelcome to petz 5\b/i,
    /\bpetz 5 has\b/i,
    /\bpaint program\b/i,
    /\bnow you can\b/i,
    /\bvoice recognition practice mode menu\b/i,
  ];
  for (const [name, list, welcome, maxLength] of games) {
    assert.ok(Object.isFrozen(list), `${name} tips should be frozen`);
    assert.ok(list.length >= 40, `${name} should provide a rich set of starting tips`);
    assert.equal(list[0], welcome, `${name} should open with its Reframed welcome line`);
    const seen = new Set();
    for (const tip of list) {
      assert.equal(typeof tip, 'string', name);
      assert.equal(tip, tip.trim(), `${name} tip should have no leading or trailing whitespace: ${tip}`);
      assert.ok(tip.length > 0 && tip.length <= maxLength, `${name} tip length ${tip.length} exceeds ${maxLength}: ${tip}`);
      assert.doesNotMatch(tip, /^Loading (game engine|breeds|Babyz)/, `${name} tip must not be technical progress`);
      assert.doesNotMatch(tip, / {2,}/, `${name} tip should not contain double spaces: ${tip}`);
      assert.doesNotMatch(tip, /--|\*[^*]+\*/, `${name} tip should not contain ASCII double-hyphens or raw asterisks: ${tip}`);
      for (const pattern of obsoletePatterns) {
        assert.doesNotMatch(tip, pattern, `${name} tip retains obsolete reference (${pattern}): ${tip}`);
      }
      const key = tip.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
      assert.ok(!seen.has(key), `${name} duplicate tip: ${tip}`);
      seen.add(key);
    }
  }
});

test('splash progress bar displays rotating starting tips while recording raw status, resetting timer on fresh loads, and preserving compact travel lines', () => {
  const storage = makeStorage();
  storage.setItem('test.tip-index', '0');
  const tips = Object.freeze([
    'Short original tip.',
    'A much longer original loading screen tip that scales its font size down cleanly so every word fits inside the classic splash load bar without clipping.',
  ]);
  const {doc, timers} = makeDocument();
  const frame = createBrowserGameFrame(doc, {
    t,
    loadingPicture: '/petz/loading.jxl',
    loadingTips: tips,
    loadingTipStorage: storage,
    loadingTipKey: 'test.tip-index',
  });

  frame.setLoading('Loading game engine and files…', {splash: true});
  assert.equal(frame.progress.hidden, false);
  assert.equal(frame.progress.dataset.loadingMode, 'splash');
  assert.equal(frame.progress.dataset.loadingStatus, 'Loading game engine and files…');
  assert.equal(frame.label.textContent, tips[0]);
  assert.equal(frame.label.style.fontSize ?? '', '');
  assert.equal(storage.getItem('test.tip-index'), '1');

  // Rapid byte-progress updates keep the active splash tip readable while updating the raw status attribute.
  frame.setLoading('Loading breeds (file 2/25) · 1.2 of 4.0 MB (30%)', {splash: true, fraction: 0.3});
  assert.equal(frame.progress.dataset.loadingStatus, 'Loading breeds (file 2/25) · 1.2 of 4.0 MB (30%)');
  assert.equal(frame.label.textContent, tips[0]);

  // Timer rotation advances to the long tip and fits its font size inside the load bar.
  assert.equal(timers.size, 1);
  const [[firstTimerId, rotation]] = timers.entries();
  rotation.fn();
  assert.equal(frame.label.textContent, tips[1]);
  assert.equal(frame.label.style.fontSize, '8.5px');

  // Hiding the splash and starting a fresh splash load resets the rotation timer so the new tip gets a full interval.
  frame.progress.hidden = true;
  frame.setLoading('Loading game engine and files…', {splash: true});
  assert.equal(frame.label.textContent, tips[0]);
  assert.equal(timers.size, 1);
  const [[restartedTimerId]] = timers.entries();
  assert.notEqual(restartedTimerId, firstTimerId);

  // Switching to in-game compact scene travel restores caller text and clears the splash timer.
  frame.setLoading('Building Family Room…', {splash: false, bottom: true});
  assert.equal(timers.size, 0);
  assert.equal(frame.progress.dataset.loadingMode, 'compact');
  assert.equal(frame.progress.dataset.loadingStatus, undefined);
  assert.equal(frame.label.textContent, 'Building Family Room…');
  assert.equal(frame.label.style.fontSize, '');

  frame.progress.hidden = true;
  delete frame.progress.dataset.loadingStatus;
  assert.equal(frame.progress.hidden, true);
});

test('custom loading screen pictures normalize BMP and PNG uploads, cache per game, and paint onto the splash frame', async () => {
  assert.equal(LOADING_SCREEN_FOLDER, 'splash');
  assert.equal(LOADING_SCREEN_DEFAULT_NAME, 'Default.bmp');

  const rgba = new Uint8Array([
    255, 16, 32, 255, 0, 128, 255, 255,
    40, 200, 80, 255, 250, 240, 10, 0,
  ]);
  const bmp24 = rgbaToLoadingBmpBytes({width: 2, height: 2, rgba});
  const direct = normalizeLoadingScreenBmp(bmp24);
  assert.equal(direct.converted, false);
  assert.deepEqual([direct.width, direct.height], [2, 2]);

  const fromIndexed = normalizeLoadingScreenBmp(indexedBmp8({width: 5, height: 4}));
  assert.equal(fromIndexed.converted, true);
  assert.deepEqual([fromIndexed.width, fromIndexed.height], [5, 4]);
  assert.equal(fromIndexed.bytes[0], 0x42);
  assert.equal(fromIndexed.bytes[1], 0x4d);

  const pngBytes = encodePhotoPng(bmp24.subarray(14));
  const fromPng = await prepareLoadingScreenUpload('Logo.png', pngBytes);
  assert.equal(fromPng.converted, true);
  assert.deepEqual([fromPng.width, fromPng.height], [2, 2]);

  assert.throws(() => normalizeLoadingScreenBmp(new Uint8Array([1, 2, 3, 4])), {code: 'splash-format'});

  const storage = makeStorage();
  assert.equal(readSelectedLoadingScreen(storage, PETZ_LOADING_PICTURE_KEY), null);
  writeSelectedLoadingScreen(storage, PETZ_LOADING_PICTURE_KEY, 'CustomLogo.bmp');
  writeSelectedLoadingScreen(storage, BABYZ_LOADING_PICTURE_KEY, 'custom:baby-logo.bmp');
  writeSelectedLoadingScreen(storage, ODDBALLZ_LOADING_PICTURE_NAME, 'Default.bmp');
  assert.equal(readSelectedLoadingScreen(storage, PETZ_LOADING_PICTURE_KEY), 'CustomLogo.bmp');
  assert.equal(readSelectedLoadingScreen(storage, BABYZ_LOADING_PICTURE_KEY), 'baby-logo.bmp');
  assert.equal(readSelectedLoadingScreen(storage, ODDBALLZ_LOADING_PICTURE_NAME), null);

  const caches = makeCacheStorage();
  const cacheView = {caches, Response, Blob};
  await cacheCustomLoadingScreen(cacheView, 'petz', 'CustomLogo.bmp', bmp24);
  const cachedBlob = await readCachedCustomLoadingScreen(cacheView, 'petz', 'CustomLogo.bmp');
  assert.ok(cachedBlob);
  assert.deepEqual(new Uint8Array(await cachedBlob.arrayBuffer()), bmp24);
  assert.equal(await readCachedCustomLoadingScreen(cacheView, 'petz', 'Other.bmp'), null);
  assert.equal(await readCachedCustomLoadingScreen(cacheView, 'oddballz', 'CustomLogo.bmp'), null);

  const {doc, painted} = makeDocument({caches});
  const frame = createBrowserGameFrame(doc, {
    t,
    loadingPicture: '/petz/loading.jxl',
    customLoading: {
      game: 'petz',
      name: 'CustomLogo.bmp',
      loadBytes: async () => { throw new Error('Cache hit should avoid IndexedDB loadBytes'); },
    },
  });
  for (let i = 0; i < 10 && painted.length === 0; i++) await new Promise(resolve => setImmediate(resolve));
  assert.equal(painted.length, 1);
  const picture = frame.progress.children.find(node => node.className === 'petz-loading-picture');
  assert.equal(picture.dataset.customLoading, 'CustomLogo.bmp');
  assert.equal(picture.dataset.loaded, 'true');

  await clearCustomLoadingScreenCache(cacheView, 'petz');
  assert.equal(await readCachedCustomLoadingScreen(cacheView, 'petz', 'CustomLogo.bmp'), null);
  assert.equal(caches.buckets.has(LOADING_PICTURE_CACHE), true);
});

test('pregameFill expands Petz pre-start to full window below the 22 px menu bar and restores 1024x768 once play begins', () => {
  const {doc, view} = makeDocument();
  let pregame = true;
  const page = doc.createElement('main');
  const viewport = doc.createElement('div');
  const workspace = doc.createElement('div');
  const overlay = doc.createElement('div');
  const touchBar = doc.createElement('div');
  touchBar.hidden = true;
  const layout = createBrowserMobileLayout({
    page,
    viewport,
    workspace,
    overlay,
    touchBar: {element: touchBar, capable: () => false},
    pregameFill: () => pregame,
  });

  assert.equal(layout.snapshot().pregameFill, true);
  assert.equal(page.style.height, '100dvh');
  assert.equal(viewport.style.height, '100%');
  assert.equal(workspace.style.width, '100%');
  assert.equal(overlay.style.top, '22px');

  pregame = false;
  layout.refresh();
  assert.equal(layout.snapshot().pregameFill, undefined);
  assert.equal(overlay.style.top ?? '', '');
  layout.dispose();
});
