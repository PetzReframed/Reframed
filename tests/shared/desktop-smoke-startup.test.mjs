import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {runInNewContext} from 'node:vm';

const smoke = readFileSync(new URL('../../desktop/src/smoke.js', import.meta.url), 'utf8');

async function runStartup(bootstrapError, {wide = false, viewport = [1024, 742],
  bounds = {left: 0, top: 0, width: 1024, height: 742}, loadingUntil = 0, clientSize = null, menus = null,
  contextMenuAllowed = false,
  alert = function alert() {}, confirm = function confirm() { return true; }} = {}) {
  let start, failure, polls = 0, measured = false;
  const window = {isSecureContext: true, alert, confirm, addEventListener(_, callback) { start = callback; }};
  window.top = window;
  const location = {pathname: '/petz/', replace(href) { failure = new URL(href, 'http://localhost').searchParams.get('error'); }};
  const document = {body: {dispatchEvent: () => contextMenuAllowed}, querySelector(selector) {
    if (selector.startsWith('script')) return {src: 'http://localhost/releases/app.js'};
    if (selector.startsWith('#bootstrap-status')) return bootstrapError ? {textContent: bootstrapError} : null;
    if (selector === '[data-petz-main-window] [data-desktop-client]' && clientSize) return {clientWidth:clientSize[0],clientHeight:clientSize[1],parentElement:{querySelector:()=>({offsetHeight:22})}};
    if (selector === '[data-wide-room="true"]') return wide ? {querySelector: () => ({offsetHeight: 22})} : null;
    if (selector === '[data-wide-room-loading="true"]') return polls < loadingUntil ? {} : null;
    if (selector === '[data-game-view]' && polls >= 2) return {getBoundingClientRect() {
      measured = true;
      return bounds;
    }};
    return menus?.querySelector(selector) ?? null;
  }, querySelectorAll: menus?.querySelectorAll};
  const fixtureGame = {get applicationSession() {
    return polls ? {snapshot: () => ({phase: 'playing', application: {tick: polls}})} : null;
  }};
  async function fetch(path, options) {
    if (path === '/api/runtime-config') return {ok: true, json: () => ({rehoming: {enabled: true}})};
    if (path.endsWith('/manifest.json')) return {json: () => ({bytes: {files: [{file: 'asset.bin', size: 16}]}})};
    if (path.endsWith('/asset.bin')) return {status: 206, headers: {get: () => 'bytes 0-15/16'}, arrayBuffer: () => new ArrayBuffer(16)};
    if (menus) return menus.fetch(path, options);
    throw Error('Reached desktop resources check');
  }
  runInNewContext(smoke.replace('await import(script.src)', 'fixtureGame'), {
    window, document, location, fixtureGame, URL, fetch, crypto, TextEncoder, performance,
    MouseEvent: class MouseEvent { constructor(type, init) { this.type = type; Object.assign(this, init); } },
    innerWidth: viewport[0], innerHeight: viewport[1],
    setTimeout(resolve) { if (++polls > 6) throw Error('Unexpected wait'); resolve(); },
  });
  await start();
  return {failure, measured, polls};
}

test('installed Petz checks the frame after delayed mount and advancing gameplay', async () => {
  assert.deepEqual(await runStartup(), {failure: 'Error: Reached desktop resources check', measured: true, polls: 2});
});

for (const delayed of ['menu.tools', 'menu.file']) test('installed Petz waits for worker commands in ' + delayed, async () => {
  const clicks = [], address = {value: ''};
  let wave, editor, confirmation, pending;
  const toggle = {click() { if (address.value) address.value = ''; else toggle.disabled = true; }};
  const start = {disabled: true, click() {
    if (this.disabled) return;
    address.value = 'http://127.0.0.1:12345/mcp';
    toggle.disabled = false;
  }};
  const root = {querySelector(selector) {
    if (selector === '[data-mcp-toggle]') return toggle;
    if (selector === 'dialog.terms[open]' && toggle.disabled) return {querySelector(control) {
      if (control === 'input[required]') return button('Agree', () => { start.disabled = false; });
      if (control === '.bar button') return start;
    }};
    if (selector === 'button[aria-label="Close"]') return button('Close', () => { editor.isConnected = false; });
    if (selector === '[role="status"]') return {textContent: 'MCP stopped.'};
    return address;
  }};
  const button = (name, action) => ({textContent: name, getClientRects: () => [{}],
    click() { clicks.push(name); action?.(); }});
  const menus = {
    async fetch(path, options) {
      if (options?.method === 'PUT') wave = options.body;
      return {ok: true, json: () => ({path, file: {id: 'wave'}}), arrayBuffer: () => wave.buffer};
    },
    querySelector(selector) {
      if (selector.includes('AI Asset Editor')) return editor;
      if (selector.includes('data-native-error-dialog')) return confirmation;
    },
    querySelectorAll(selector) {
      if (selector.includes('menu.tools') || selector.includes('menu.file')) {
        return [button(selector.includes('menu.tools') ? 'Tools' : 'File', () => { pending = selector.includes(delayed); })];
      }
      // The panel is absent on the first lookup. Reopening the heading
      // would discard the panel the worker is about to finish.
      if (pending) { pending = false; return []; }
      if (selector.includes('assetEditor')) return [button('Editor', () => {
        editor = {firstElementChild: {shadowRoot: root}, isConnected: true};
      })];
      if (selector.includes('20003')) return [button('Exit', () => { confirmation = {}; })];
      if (selector.includes('nd-msg-buttons')) return [button('Yes'), button('No')];
      return [];
    },
  };
  const {failure} = await runStartup(undefined, {menus});
  assert.equal(failure, undefined);
  assert.deepEqual(clicks, ['Tools', 'Editor', 'Agree', 'Close', 'File', 'Exit', 'Yes']);
});

test('a bootstrap failure before mount reports the game error', async () => {
  assert.deepEqual(await runStartup('Game configuration unavailable'), {
    failure: 'Error: Game configuration unavailable', measured: false, polls: 0,
  });
});

for (const [name, wide, viewport, values] of [
  ['upscaled Classic', false, [2048, 1484], [0, 0, 2048, 1484]],
  ['full widescreen', true, [1920, 1102], [0, 0, 1920, 1102]],
  ['cropped widescreen', true, [1280, 800], [0, 0, 1280, 800]],
  ['scaled widescreen', true, [800, 622], [0, 0, 800, 622]],
  ['centered widescreen', true, [2401, 1401], [240, 149, 1920, 1102]],
]) test('packaged frame accepts ' + name, async () => {
  const [left, top, width, height] = values;
  const result = await runStartup(undefined, {wide, viewport, bounds: {left, top, width, height}});
  assert.equal(result.failure, 'Error: Reached desktop resources check');
  assert.equal(result.measured, true);
});

test('packaged frame waits for the first complete wide backdrop after gameplay begins', async () => {
  assert.deepEqual(await runStartup(undefined, {wide: true, viewport: [1280, 800],
    bounds: {left: 0, top: 0, width: 1280, height: 800}, loadingUntil: 4}),
  {failure: 'Error: Reached desktop resources check', measured: true, polls: 5});
});

for (const [name, values] of [
  ['old Classic aspect ratio', [0, 37, 1280, 927.5]],
  ['off-center horizontally', [5, 0, 1280, 1002]],
  ['off-center vertically', [0, 5, 1280, 1002]],
  ['oversized frame', [0, 0, 1920, 1102]],
  ['empty frame', [0, 0, 0, 0]],
]) test('packaged wide frame still rejects ' + name, async () => {
  const [left, top, width, height] = values;
  const result = await runStartup(undefined, {wide: true, viewport: [1280, 1002], bounds: {left, top, width, height}});
  assert.match(result.failure, /Petz frame does not fit.*"layout":"wide"/);
  assert.match(result.failure, /"expected":\[1280,1002\]/);
});

for(const wide of [false,true])test(`packaged ${wide?'wide':'Classic'} room crops in a short window`,async()=>{
 const viewport=wide?[1600,500]:[800,522];
 const result=await runStartup(undefined,{wide,viewport,clientSize:wide?[1920,1080]:[1020,718],bounds:{left:0,top:0,width:viewport[0],height:viewport[1]}});
 assert.equal(result.failure,'Error: Reached desktop resources check');assert.equal(result.measured,true);
});

for (const [name, overrides] of [
  ['async confirm override', {confirm: async function confirm() { return true; }}],
  ['plugin:dialog alert override', {alert(message) { return ['plugin:dialog|message', message]; }}],
]) test('packaged smoke rejects ' + name, async () => {
  const result = await runStartup(undefined, overrides);
  assert.equal(result.failure, 'Error: Desktop alert/confirm dialogs must stay synchronous');
  assert.equal(result.measured, false);
});

test('packaged smoke rejects unsuppressed browser context menu', async () => {
  const result = await runStartup(undefined, {contextMenuAllowed: true});
  assert.equal(result.failure, 'Error: Desktop browser context menu was not suppressed');
  assert.equal(result.measured, false);
});

async function runBabyzStartup({
  resourcesFlag = false,
  voiceAvailable = true,
  gamesHidden = true,
  desktopMarker = true,
  viewport = [1024, 790],
  houseBounds = {left: 0, top: 0, width: 1024, height: 790},
  barHeight = 22,
} = {}) {
  let start, failure, polls = 0, readyArmed = false;
  const clicks = [];
  let optionsOpen = false, helpOpen = false, filesOpen = false;
  const window = {
    isSecureContext: true,
    __REFRAMED_DESKTOP__: true,
    __REFRAMED_DESKTOP_RESOURCES__: resourcesFlag,
    alert() {},
    confirm() { return true; },
    addEventListener(_, callback) { start = callback; },
  };
  window.top = window;
  const location = {origin: 'http://127.0.0.1:47553', pathname: '/babyz/', replace(href) { failure = new URL(href, 'http://localhost').searchParams.get('error'); }};
  const button = (name, visible, action) => ({
    disabled: false,
    getClientRects: () => visible() ? [{}] : [],
    click() { clicks.push(name); action?.(); },
  });
  const byId = {
    'babyz-house': houseBounds ? {getBoundingClientRect: () => houseBounds} : null,
    'house-toolbar': {getBoundingClientRect: () => ({height: barHeight})},
    'room-entry-pose': {},
    'babyz-back-up': {disabled: false},
    'babyz-local-files-open': {},
    'house-web-games': {hidden: gamesHidden},
    'babyz-desktop-online': button('Online', () => optionsOpen),
    'babyz-desktop-updates': button('Updates', () => helpOpen),
    'babyz-desktop-exit': button('Exit', () => filesOpen),
  };
  const document = {
    documentElement: {dataset: desktopMarker ? {reframedDesktop: 'true'} : {}},
    body: {dispatchEvent: () => false},
    getElementById: id => byId[id] ?? null,
    querySelector(selector) {
      if (selector === 'script[type="application/json"][data-page-modules]') {
        return {textContent: JSON.stringify(['./assets/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.mjs'])};
      }
      if (selector === 'section.house-room:not([hidden]) .scene') {
        return {getBoundingClientRect: () => ({width: 1024, height: 768})};
      }
      if (selector === '#house-toolbar button[popovertarget="house-settings"]') {
        return button('Options', () => true, () => { optionsOpen = true; helpOpen = false; filesOpen = false; });
      }
      if (selector === '#house-toolbar button[popovertarget="house-help-menu"]') {
        return button('Help', () => true, () => { helpOpen = true; optionsOpen = false; filesOpen = false; });
      }
      if (selector === '#house-toolbar button[popovertarget="house-files"]') {
        return button('File', () => true, () => { filesOpen = true; optionsOpen = false; helpOpen = false; });
      }
      return null;
    },
    querySelectorAll(selector) {
      if (selector === 'script[type="module"][src]') {
        return [{src: 'http://127.0.0.1:47553/babyz/assets/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.mjs'}];
      }
      return [];
    },
  };
  const fixtureI18n = {createBrowserI18n: () => ({t: key => key === 'online.title' ? 'Online Options' : ''})};
  async function fetch(path, options) {
    if (path === '/api/runtime-config') return {ok: true, json: async () => ({desktopStorage: true})};
    if (path === '/api/voice-engine') return {ok: true, json: async () => ({engines: {vosk: {available: voiceAvailable}}})};
    if (path.startsWith('/babyz/assets/')) return {status: 206, arrayBuffer: async () => new ArrayBuffer(16)};
    if (path === '/__desktop_smoke/ready' && options?.method === 'POST') {
      readyArmed = true;
      return {ok: true, text: async () => ''};
    }
    throw Error('Unexpected fetch: ' + path);
  }
  runInNewContext(smoke.replace("await import(location.origin + '/shared/browser-i18n.js')", 'fixtureI18n'), {
    window, document, location, fixtureI18n, URL, fetch, performance,
    innerWidth: viewport[0], innerHeight: viewport[1],
    MouseEvent: class MouseEvent { constructor(type, init) { this.type = type; Object.assign(this, init); } },
    setTimeout(resolve) { if (++polls > 6) throw Error('Unexpected wait'); resolve(); },
  });
  await start();
  return {failure, clicks, readyArmed};
}

test('installed Babyz smoke checks modules, voice, shared i18n, desktop frame, menus and File > Exit', async () => {
  const result = await runBabyzStartup();
  assert.deepEqual(result, {failure: undefined, clicks: ['Options', 'Help', 'File', 'Exit'], readyArmed: true});
});

for (const [name, viewport, values] of [
  ['native 1024x790', [1024, 790], [0, 0, 1024, 790]],
  ['wide 1280x800', [1280, 800], [121.33, 0, 1037.33, 800]],
  ['maximized 1920x1080', [1920, 1080], [254.67, 0, 1410.67, 1080]],
  ['narrow 800x700', [800, 700], [0, 39, 800, 622]],
]) test('installed Babyz smoke accepts ' + name + ' desktop frame', async () => {
  const [left, top, width, height] = values;
  const result = await runBabyzStartup({viewport, houseBounds: {left, top, width, height}});
  assert.equal(result.failure, undefined);
});

for (const [name, overrides, pattern] of [
  ['missing desktop document marker', {desktopMarker: false}, /Missing Babyz desktop document marker/],
  ['web-padded 1024x768 box inside 1280x800 window', {
    viewport: [1280, 800],
    houseBounds: {left: 128, top: 16, width: 1024, height: 768},
  }, /Babyz frame does not fit the packaged desktop window/],
  ['off-center frame', {
    viewport: [1024, 790],
    houseBounds: {left: 8, top: 0, width: 1024, height: 790},
  }, /Babyz frame does not fit the packaged desktop window/],
]) test('installed Babyz smoke rejects ' + name, async () => {
  const result = await runBabyzStartup(overrides);
  assert.match(result.failure, pattern);
});

test('installed Babyz smoke rejects desktop resources flag, missing voice engine or visible game chooser link', async () => {
  assert.match((await runBabyzStartup({resourcesFlag: true})).failure, /desktop flags/);
  assert.match((await runBabyzStartup({voiceAvailable: false})).failure, /voice engine unavailable/);
  assert.match((await runBabyzStartup({gamesHidden: false})).failure, /Choose another game/);
});

async function runImageMakerStartup({
  resourcesFlag = true,
  imageMakerFlag = true,
  gameChooser = true,
  desktopMarker = true,
  barsHidden = true,
  backHidden = true,
  batchVisible = true,
} = {}) {
  let start, failure, polls = 0, readyArmed = false;
  const commands = [];
  const storedResources = new Map();
  const window = {
    isSecureContext: true,
    __REFRAMED_DESKTOP__: true,
    __REFRAMED_DESKTOP_RESOURCES__: resourcesFlag,
    __REFRAMED_DESKTOP_IMAGE_MAKER__: imageMakerFlag,
    __REFRAMED_IMAGE_MAKER_DESKTOP__: {
      runCommand(cmd) { commands.push(cmd); },
    },
    alert() {},
    confirm() { return true; },
    addEventListener(_, callback) { start = callback; },
  };
  window.top = window;
  const location = {
    origin: 'http://127.0.0.1:47554',
    pathname: '/tools/image-maker/',
    replace(href) { failure = new URL(href, 'http://localhost').searchParams.get('error'); },
  };
  const byId = {
    'saved-setups': {},
    'open-setups-manager': {},
    'open-batch-pose': {hidden: !batchVisible},
  };
  const document = {
    documentElement: {dataset: desktopMarker ? {reframedDesktop: 'true'} : {}},
    body: {dispatchEvent: () => false},
    getElementById: id => byId[id] ?? null,
    querySelectorAll(selector) {
      if (selector === 'script[type="module"][src]') {
        return [{src: 'http://127.0.0.1:47554/petz/image/app.js'}];
      }
      if (selector === 'main > header, main > footer') {
        const bar = () => ({
          hidden: barsHidden,
          getClientRects: () => barsHidden ? [] : [{}],
        });
        return [bar(), bar()];
      }
      if (selector === 'main > header > a[href="/"], main > footer > a[href="/"]') {
        return [{hidden: backHidden}, {hidden: backHidden}];
      }
      return [];
    },
  };
  const fixtureI18n = {createBrowserI18n: () => ({t: key => key === 'localFiles.folder.setups' ? 'Animations' : ''})};
  async function fetch(path, options) {
    if (path === '/api/runtime-config') return {ok: true, json: async () => ({desktopStorage: true, ...(gameChooser ? {gameChooser: true} : {})})};
    if (path === '/api/native-application/manifest.json') {
      return {json: async () => ({bytes: {files: [{file: 'petz.bin', size: 32}]}})};
    }
    if (path === '/api/native-application/petz.bin') {
      return {status: 206, arrayBuffer: async () => new ArrayBuffer(16)};
    }
    if (path === '/api/oddballz/bundle/manifest.json') {
      return {json: async () => ({packets: {core: {file: 'odd.bin', size: 32}}})};
    }
    if (path === '/api/oddballz/bundle/odd.bin') {
      return {status: 206, arrayBuffer: async () => new ArrayBuffer(16)};
    }
    if (path === '/api/babyz/bundle/manifest.json') {
      return {json: async () => ({packets: {core: {file: 'babyz.bin', size: 32}}})};
    }
    if (path === '/api/babyz/bundle/babyz.bin') {
      return {status: 206, arrayBuffer: async () => new ArrayBuffer(16)};
    }
    if (path === '/__desktop/resources') {
      return {ok: true, json: async () => ({path: 'resources/image-maker', files: []})};
    }
    if (path.startsWith('/__desktop/resources/setups/')) {
      if (options?.method === 'PUT') {
        const bytes = new Uint8Array(options.body);
        storedResources.set(path, bytes);
        return {ok: true, status: 200, json: async () => ({file: {id: 'setup-digest'}})};
      }
      if (options?.method === 'DELETE') {
        storedResources.delete(path);
        return {ok: true, status: 204};
      }
      const bytes = storedResources.get(path);
      return {ok: Boolean(bytes), status: bytes ? 200 : 404, arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)};
    }
    if (path === '/__desktop_smoke/ready' && options?.method === 'POST') {
      readyArmed = true;
      return {ok: true, text: async () => ''};
    }
    throw Error('Unexpected fetch: ' + path);
  }
  runInNewContext(smoke.replaceAll("await import(location.origin + '/shared/browser-i18n.js')", 'fixtureI18n'), {
    window, document, location, fixtureI18n, URL, fetch, crypto, TextEncoder, performance,
    MouseEvent: class MouseEvent { constructor(type, init) { this.type = type; Object.assign(this, init); } },
    setTimeout(resolve) { if (++polls > 6) throw Error('Unexpected wait'); resolve(); },
  });
  await start();
  return {failure, commands, readyArmed, remainingResources: storedResources.size};
}

test('installed Image Maker smoke checks cross-game bundles, hidden web chrome, batch pose control, desktop setups resource store and Exit', async () => {
  const result = await runImageMakerStartup();
  assert.deepEqual(result, {failure: undefined, commands: ['exit'], readyArmed: true, remainingResources: 0});
});

test('installed Image Maker smoke rejects missing flags, desktop marker, duplicated in-page bars or visible Back to Reframed links', async () => {
  assert.match((await runImageMakerStartup({resourcesFlag: false})).failure, /Image Maker desktop flags/);
  assert.match((await runImageMakerStartup({imageMakerFlag: false})).failure, /Image Maker desktop flags/);
  assert.match((await runImageMakerStartup({desktopMarker: false})).failure, /Missing Image Maker desktop document marker/);
  assert.match((await runImageMakerStartup({barsHidden: false})).failure, /duplicated in-page header and footer/);
  assert.match((await runImageMakerStartup({backHidden: false})).failure, /Back to Reframed/);
});
