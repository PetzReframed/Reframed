import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import test from 'node:test';

test('the worker page host loads without the native renderer or simulation',async()=>{
 const guard=registerHooks({resolve(name,context,next){
  if(/\/(?:browser-frame-producer|browser-ballz-pose-frames|native-world-update)\.js$/.test(name)){
   throw Error('Worker-side module imported on the page: '+name);
  }
  return next(name,context);
 }});
 try{
  const host=await import('../../web/petz/browser-native-application-host.js');
  assert.equal(typeof host.createBrowserNativeApplicationWorker,'function');
 }finally{guard.deregister();}
});
