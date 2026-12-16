import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';

test('a pose worker can start and answer without loading the game scene dispatchers',async()=>{
 const previous=Object.getOwnPropertyDescriptor(globalThis,'self'),channel=globalThis.MessageChannel;
 const messages=[],scope={postMessage:message=>messages.push(message)};
 const hooks=registerHooks({resolve(specifier,context,next){
  const resolved=next(specifier,context);
  assert.doesNotMatch(resolved.url,/\/(?:native-editor-area-construction|native-world-frame-actor-drawing|native-texture-bitmap|browser-ballz-pose-frames)\.js$/);
  return resolved;
 }});
 try{
  globalThis.self=scope;
  globalThis.MessageChannel=class{port1={};port2={};};
  await import('../../web/petz/browser-ballz-pose-worker.js');
  assert.equal(messages[0].k,'ready');
  scope.onmessage({data:{k:'stats',i:7}});
  assert.equal(messages[1].k,'stats');
  assert.equal(messages[1].i,7);
  assert.equal(messages[1].v.pets,0);
  assert.equal(messages[1].v.queued,0);
 }finally{
  hooks.deregister();
  globalThis.MessageChannel=channel;
  if(previous)Object.defineProperty(globalThis,'self',previous);
  else delete globalThis.self;
 }
});
