import test from 'node:test';
import {registerHooks} from 'node:module';
import assert from 'node:assert/strict';
import {createBrowserFrameRateSetting,BROWSER_FRAME_RATE_KEY} from '../../web/petz/browser-frame-rate-setting.js';

// The presented frame rate (port setting, chosen in General Options' browser
// settings panel): live, kept per browser, PETZ_FPS until a player chooses.
const store=(stored=null)=>{const map=new Map(stored===null?[]:[[BROWSER_FRAME_RATE_KEY,String(stored)]]);return{map,getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,String(v))};};

test('a choice switches at once, notifies once and is kept per browser',()=>{
 assert.equal(BROWSER_FRAME_RATE_KEY,'petz-port.frame-rate');
 const storage=store(),setting=createBrowserFrameRateSetting({storage,defaultFps:60}),seen=[];setting.subscribe(fps=>seen.push(fps));
 setting.set(20);setting.set(20);assert.equal(setting.fps,20);assert.deepEqual(seen,[20]);assert.equal(storage.map.get(BROWSER_FRAME_RATE_KEY),'20');
 assert.throws(()=>setting.set(30),RangeError);assert.equal(setting.fps,20);
});

test('a new page starts from the stored choice, else PETZ_FPS; an invalid stored value is ignored',()=>{
 assert.equal(createBrowserFrameRateSetting({storage:store(20),defaultFps:60}).fps,20);
 assert.equal(createBrowserFrameRateSetting({storage:store(),defaultFps:40}).fps,40,'PETZ_FPS is the default without a choice');
 assert.equal(createBrowserFrameRateSetting({storage:store(30),defaultFps:40}).fps,40);
 assert.throws(()=>createBrowserFrameRateSetting({defaultFps:30}),RangeError);
});

test('reading the frame rate preference works before the renderer is available', async () => {
  const hooks = registerHooks({
    resolve(name, context, next) {
      if (name.endsWith('/browser-frame-motion.js')) throw Error('Renderer loaded while reading frame rate');
      return next(name, context);
    },
  });
  try {
    const { createBrowserFrameRateSetting } = await import('../../web/petz/browser-frame-rate-setting.js?bootstrap');
    assert.equal(createBrowserFrameRateSetting({storage: store(40)}).fps, 40);
  } finally {
    hooks.deregister();
  }
});
