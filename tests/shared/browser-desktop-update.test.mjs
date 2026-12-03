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
test('desktop preparation refuses an unbound page, a failed save, a busy transfer and loading', async () => {
  const {win,dispatch} = fixture(), cancelled = '/__desktop/update-cancelled';
  assert.equal(await dispatch(),cancelled);
  let phase = 'loading', busy = false, closes = 0;
  const issues = [], binding = bindDesktopUpdate(win,{phase:()=>phase,busy:()=>busy,
    finish(){closes++;throw Error('Save failed');},onError:error=>issues.push(error.message)});
  assert.equal(await dispatch(),cancelled);
  phase = 'idle';busy = true;
  assert.equal(await dispatch(),cancelled);
  assert.equal(closes,0);
  phase = 'playing';busy = false;
  assert.equal(await dispatch(),cancelled);
  assert.deepEqual(issues,['Save failed']);
  assert.equal(binding.pending,false);
  phase = 'closed';
  assert.equal(await dispatch(),'/__desktop/update-ready');
  assert.equal(binding.pending,true);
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
