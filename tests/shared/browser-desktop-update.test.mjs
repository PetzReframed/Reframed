import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {bindDesktopUpdate} from '../../web/shared/browser-desktop-update.js';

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
