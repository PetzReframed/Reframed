import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {bindDesktopUpdate,DESKTOP_UPDATE_RESTART_COMMAND} from '../../web/shared/browser-desktop-update.js';
import {menuElement} from '../oddballz/oddballz-menubar-fixture.mjs';

const script = readFileSync(new URL('../../desktop/src/prepare-update.js',import.meta.url),'utf8');
function fixture() {
  const win = Object.assign(new EventTarget(),{__REFRAMED_DESKTOP__:true});
  function dispatch() {
    return new Promise(resolve => runInNewContext(script,{
      window:win,location:{assign:resolve},CustomEvent,
    }));
  }
  return {win,dispatch};
}
test('a downloaded desktop update waits for startup and transfers before saving once', async () => {
  const {win,dispatch} = fixture();
  const deferred = '/__desktop/update-deferred', ready = '/__desktop/update-ready';
  assert.equal(await dispatch(),deferred);
  let phase = 'loading', busy = false, closes = 0, release;
  const binding = bindDesktopUpdate(win,{phase:()=>phase,busy:()=>busy,
    finish(){closes++;return new Promise(resolve=>{release=resolve;});},onError:assert.fail});
  for (phase of ['loading','awaiting-audio','initializing','closing']) {
    assert.equal(await dispatch(),deferred);
    assert.equal(binding.pending,false);
  }
  phase = 'playing';busy = true;
  assert.equal(await dispatch(),deferred);
  assert.equal(binding.pending,false);
  assert.equal(closes,0);
  busy = false;
  const first = dispatch(), second = dispatch();
  await Promise.resolve();
  assert.equal(closes,1);
  assert.equal(binding.pending,true);
  release(true);
  assert.deepEqual(await Promise.all([first,second]),[ready,ready]);
  assert.equal(await dispatch(),ready);
  assert.equal(closes,1);
});
test('a failed game or save cancels installation and leaves a later attempt possible', async () => {
  const {win,dispatch} = fixture();
  let phase = 'failed';
  const issues = [], binding = bindDesktopUpdate(win,{phase:()=>phase,busy:()=>false,
    finish(){throw Error('Save failed');},onError:error=>issues.push(error.message)});
  assert.equal(await dispatch(),'/__desktop/update-cancelled');
  assert.deepEqual(issues,[]);
  phase = 'playing';
  assert.equal(await dispatch(),'/__desktop/update-cancelled');
  assert.deepEqual(issues,['Save failed']);
  assert.equal(binding.pending,false);
  phase = 'closed';
  assert.equal(await dispatch(),'/__desktop/update-ready');
});
test('the desktop bridge waits for the pending save and preserves a negative or rejected answer',async()=>{
  for(const answer of [true,false,new Error('write rejected')]){
    const {win,dispatch} = fixture();
    let signal,settle;
    const started=new Promise(resolve=>{signal=resolve;});
    win.addEventListener('reframed-prepare-update',e=>{
      e.detail.waitUntil(new Promise((resolve,reject)=>{settle=()=>answer instanceof Error?reject(answer):resolve(answer);}));
      signal();
    });
    let navigated=false;
    const ack=dispatch().then(path=>{navigated=true;return path;});
    await started;
    assert.equal(navigated,false);
    settle();
    assert.equal(await ack,answer===true?'/__desktop/update-ready':'/__desktop/update-cancelled');
  }
});

test('a downloaded desktop update shows a Restart menu bar button that triggers restart once and hides when cleared', () => {
  const urls = [];
  const win = Object.assign(new EventTarget(), {
    __REFRAMED_DESKTOP__: true,
    location: {assign: path => urls.push(path)},
  });
  const doc = {defaultView: win, createElement: tag => menuElement(doc, tag.toUpperCase())};
  const bar = menuElement(doc, 'NAV');
  bar.setAttribute('role', 'menubar');
  const fileHeading = menuElement(doc, 'BUTTON', {textContent: 'File'});
  const fullScreen = menuElement(doc, 'BUTTON');
  fullScreen.dataset.portCommand = 'full-screen';
  bar.appendChild(fileHeading);
  bar.appendChild(fullScreen);

  let activeBar = null;
  const binding = bindDesktopUpdate(win, {
    phase: () => 'playing',
    busy: () => false,
    finish: async () => true,
    onError: assert.fail,
    menuBar: () => activeBar,
    t: key => ({'desktopUpdate.restart': 'Restart', 'desktopUpdate.restartTitle': 'Restart now'}[key] ?? key),
  });
  assert.equal(binding.ready, false);
  assert.deepEqual(bar.children.map(node => node.dataset.portCommand ?? node.textContent), ['File', 'full-screen']);

  // Becoming ready before the menu bar exists attaches Restart once the bar mounts.
  win.__REFRAMED_DESKTOP_UPDATE_READY__ = true;
  win.dispatchEvent(new CustomEvent('reframed-update-ready', {detail: {ready: true}}));
  assert.equal(binding.ready, true);
  activeBar = bar;
  binding.sync();
  assert.deepEqual(
    bar.children.map(node => node.dataset.portCommand ?? node.textContent),
    ['File', DESKTOP_UPDATE_RESTART_COMMAND, 'full-screen'],
  );
  const restart = bar.children[1];
  assert.equal(restart.textContent, 'Restart');
  assert.equal(restart.title, 'Restart now');
  assert.equal(restart.getAttribute('aria-label'), 'Restart now');
  assert.equal(restart.getAttribute('role'), 'menuitem');

  // Clicking Restart requests installation once and disables duplicate presses until re-enabled.
  restart.click();
  restart.click();
  assert.equal(restart.disabled, true);
  assert.deepEqual(urls, ['/__desktop/restart-for-update']);

  // A failed save re-announces ready so the player can retry Restart.
  win.dispatchEvent(new CustomEvent('reframed-update-ready', {detail: {ready: true}}));
  assert.equal(restart.disabled, false);

  // Clearing ready removes the button from the menu bar.
  win.__REFRAMED_DESKTOP_UPDATE_READY__ = false;
  win.dispatchEvent(new CustomEvent('reframed-update-ready', {detail: {ready: false}}));
  assert.equal(binding.ready, false);
  assert.deepEqual(bar.children.map(node => node.dataset.portCommand ?? node.textContent), ['File', 'full-screen']);
});

test('non-desktop windows never mount a Restart button on update-ready events', () => {
  const win = Object.assign(new EventTarget(), {
    __REFRAMED_DESKTOP__: false,
    __REFRAMED_DESKTOP_UPDATE_READY__: true,
    location: {assign: assert.fail},
  });
  const doc = {defaultView: win, createElement: tag => menuElement(doc, tag.toUpperCase())};
  const bar = menuElement(doc, 'NAV');
  bar.setAttribute('role', 'menubar');
  const binding = bindDesktopUpdate(win, {
    phase: () => 'playing',
    busy: () => false,
    finish: async () => true,
    onError: assert.fail,
    menuBar: () => bar,
  });
  binding.sync();
  assert.equal(binding.ready, false);
  assert.equal(bar.children.length, 0);
});
