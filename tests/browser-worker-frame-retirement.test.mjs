import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createBrowserFramePresenter} from '../web/browser-frame-presenter.js';
import {createBrowserWorkerCanvases} from '../web/browser-worker-canvas.js';
import {createBrowserRemotePageObjects} from '../web/browser-remote-objects.js';
const read=name=>readFileSync(new URL('../web/'+name,import.meta.url),'utf8');
const hostSource=read('browser-native-application-host.js'),connectBody=hostSource.slice(hostSource.indexOf('export function connectBrowserPageWorker'),hostSource.indexOf('export async function createBrowserNativeApplicationWorker')).replace('export function','function');

// Actual page presenter/object table and connector, with an inert transport.
// drainNext models a remote handle release being served before a queued event.
function pageFixture(){
 const frames=new Map(),forwarded=[],lookups=[];let next=1,objects,drainNext=null;
 const view={performance:{now:()=>0},requestAnimationFrame:fn=>{const id=next++;frames.set(id,fn);return id;},cancelAnimationFrame:id=>frames.delete(id)};
 const canvas=()=>{const draws=[],context={drawImage:image=>draws.push(image)};return{width:1,height:1,draws,getContext:()=>context};};
 const worker={postMessage(){}};
 const names=['createBrowserRemoteChannelBuffer','createBrowserFramePresenter','createBrowserBallzPoseWorker','createBrowserRemotePageObjects','createBrowserRemotePageChannel','createBrowserPageSound','mirrorBrowserAudioState','createBrowserRemoteSharedWord'];
 const connect=new Function(...names,connectBody+';return connectBrowserPageWorker;')(
  ()=>({}),createBrowserFramePresenter,()=>assert.fail('no pose worker in fixture'),options=>{objects=createBrowserRemotePageObjects(options);return{...objects,object(id){lookups.push(id);return objects.object(id);}};},
  ()=>({drain(){const work=drainNext;drainNext=null;work?.();}}),()=>assert.fail('no audio'),()=>assert.fail('no audio'),()=>assert.fail('no audio'));
 const bridge=connect({view,worker,roots:{},onMessage:message=>forwarded.push(message)});
 const send=data=>worker.onmessage({data}),register=visible=>objects.register(visible);
 const release=id=>objects.handle({o:[{d:id,n:0}]},true);
 return{bridge,canvas,send,register,release,frames,forwarded,lookups,objects:()=>objects,drainNext:fn=>{drainNext=fn;},run(){const work=[...frames.values()];frames.clear();for(const fn of work)fn(0);}};
}
const header=frame=>({frame,x:0,y:0,width:1,height:1,base:Uint8ClampedArray.of(4,5,6,255),pets:[{key:'pet:'+frame,dx:0,dy:0,erase:{x:0,y:0,width:1,height:1,under:new Uint8Array(3),native:new Uint8Array(3)},poses:[]}]});
const bitmap=()=>({width:1,height:1,closed:0,close(){this.closed++;}});

test('worker retirement releases an early header after remote handle release without resolving the retired handle',{concurrency:false},()=>{
 const f=pageFixture(),visible=f.canvas(),other=f.canvas(),id=f.register(visible),otherId=f.register(other),old=header(1),live=header(2),set=Map.prototype.set;let early;
 Map.prototype.set=function(key,value){if(key===visible&&value===old)early=this;return set.call(this,key,value);};
 try{
  f.send({k:'poses',i:id,p:old});f.send({k:'poses',i:otherId,p:live});assert.equal(early.get(visible),old);assert.equal(early.get(other),live);
  f.drainNext(()=>f.release(id));const reads=f.lookups.length;f.send({k:'frameRetired',i:id});
  assert.throws(()=>f.objects().object(id),/Released or unknown/);assert.equal(f.lookups.length,reads,'retirement uses the received-publication owner');
  assert.equal(early.has(visible),false,'retirement releases the early header and its pixel arrays');assert.equal(early.get(other),live,'unrelated early header remains');
  f.send({k:'frameRetired',i:id});f.send({k:'frameRetired',i:99999});assert.equal(f.lookups.length,reads);assert.deepEqual(f.forwarded,[],'retirement events are consumed by the bridge');
 }finally{Map.prototype.set=set;f.bridge.dispose();}
});

test('worker retirement closes only its queued bitmap and permits a new publication using the same live handle',()=>{
 const f=pageFixture(),visible=f.canvas(),other=f.canvas(),id=f.register(visible),otherId=f.register(other),old=bitmap(),live=bitmap(),next=bitmap();
 try{
  f.send({k:'frame',i:id,b:old,f:1});f.send({k:'frame',i:otherId,b:live,f:2});f.send({k:'frameRetired',i:id});
  assert.equal(old.closed,1);assert.equal(live.closed,0);assert.equal(f.frames.size,1,'other visible keeps its presentation request');
  f.run();assert.deepEqual(visible.draws,[]);assert.deepEqual(other.draws,[live]);assert.equal(live.closed,1);
  f.send({k:'frame',i:id,b:next,f:3});f.send({k:'frameRetired',i:id});f.send({k:'frameRetired',i:id});assert.equal(next.closed,1);assert.deepEqual(visible.draws,[]);
 }finally{f.bridge.dispose();}
});

test('normal publications keep strict unknown-handle errors and page handles are not recycled',()=>{
 const f=pageFixture(),visible=f.canvas(),id=f.register(visible);
 try{
  f.release(id);const newId=f.register(visible);assert.ok(newId>id);assert.equal(f.objects().object(newId),visible);
  assert.throws(()=>f.send({k:'poses',i:id,p:header(1)}),/Released or unknown/);
  const image=bitmap();try{assert.throws(()=>f.send({k:'frame',i:id,b:image,f:1}),/Released or unknown/);}finally{image.close();}
 }finally{f.bridge.dispose();}
});

test('worker canvas retirement follows sent frames once and invalidates old pending bitmaps across rebind',{concurrency:false},async()=>{
 const originalCanvas=globalThis.OffscreenCanvas,originalBitmap=globalThis.createImageBitmap,pending=[],events=[];let producer,backing;
 globalThis.OffscreenCanvas=class{constructor(w,h){this.width=w;this.height=h;}getContext(){return{};}};
 globalThis.createImageBitmap=()=>new Promise(resolve=>{const image=bitmap();pending.push({image,resolve:()=>resolve(image)});});
 try{
  const canvases=createBrowserWorkerCanvases({send:(visible,image,_motion,frame)=>events.push({kind:'frame',visible,image,frame}),sendRetire:visible=>events.push({kind:'retire',visible})});
  backing=canvases.wrap({});const visible=canvases.wrap({});producer=canvases.presenter();producer.setFrameRate(20);
  producer.bind(backing,visible);await Promise.resolve();pending[0].resolve();await Promise.resolve();assert.equal(events[0].kind,'frame');
  producer.invalidate(backing);await Promise.resolve();assert.equal(pending.length,2);producer.unbind(backing);producer.unbind(backing);
  assert.deepEqual(events.map(e=>e.kind),['frame','retire']);assert.equal(events[1].visible,visible);
  producer.bind(backing,visible);await Promise.resolve();pending[1].resolve();pending[2].resolve();await Promise.resolve();
  assert.equal(pending[1].image.closed,1);assert.deepEqual(events.map(e=>e.kind),['frame','retire','frame']);assert.equal(events[2].visible,visible);assert.ok(events[2].frame>events[0].frame);
  producer.unbind(backing);assert.deepEqual(events.map(e=>e.kind),['frame','retire','frame','retire']);
 }finally{producer?.unbind(backing);for(const item of pending)item.resolve();await Promise.resolve();globalThis.OffscreenCanvas=originalCanvas;globalThis.createImageBitmap=originalBitmap;for(const event of events)if(event.kind==='frame')event.image.close();}
});

test('worker bridge serializes frame retirement on the same post path with the original canvas handle',()=>{
 const source=read('browser-worker-bridge.js'),body=source.slice(source.indexOf('export function connectBrowserWorkerPage')).replace('export function','function');
 let callbacks;const messages=[],canvas={},ids=new WeakMap([[canvas,17]]);
 const create=new Function('createBrowserRemoteWorkerChannel','createBrowserWorkerCanvases','createBrowserRemoteWorkerObjects','browserFrameTransfers',body+';return connectBrowserWorkerPage;')(
  ()=>({}),options=>{callbacks=options;return{wrap:value=>value,presenter:()=>({})};},()=>({handleOf:value=>ids.get(value)}),()=>[]);
 create({buffer:{},roots:{},post:message=>messages.push(message)});
 assert.equal(typeof callbacks.sendRetire,'function');
 const image=bitmap();callbacks.send(canvas,image,null,1,null);callbacks.sendPoses(canvas,header(2));callbacks.sendRetire(canvas);callbacks.send(canvas,image,null,3,null);
 assert.deepEqual(messages.map(m=>m.k),['frame','poses','frameRetired','frame']);assert.deepEqual(messages.map(m=>m.i),[17,17,17,17]);
});