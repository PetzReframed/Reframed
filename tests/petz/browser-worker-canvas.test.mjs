import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createBrowserSurfacePlatform} from '../../web/petz/browser-surface-platform.js';

// A worker canvas answers width, height and getContext locally; every other
// read, write, `in`, key listing, descriptor and delete still reaches the page
// mirror. Reading the size must not make a page call (it used to, through the
// proxy invariant check on the mirror target, once per display blit).
globalThis.OffscreenCanvas??=class{constructor(w,h){this.width=w;this.height=h;}getContext(){return {fillRect(){},getImageData(){return {data:new Uint8ClampedArray(4)};}};}};
const {createBrowserWorkerCanvases,WORKER_CANVAS}=await import('../../web/petz/browser-worker-canvas.js');
const {REMOTE_ATTACH}=await import('../../web/petz/browser-remote-objects.js');

function remoteMirror(){
 const calls=[],page={style:{},title:'mirror',id:'game'};
 const mirror=new Proxy({},{
  get(_t,k){if(typeof k==='symbol')return undefined;calls.push(['get',k]);return page[k];},
  set(_t,k,v){calls.push(['set',k]);page[k]=v;return true;},
  has(_t,k){calls.push(['has',k]);return k in page;},
  deleteProperty(_t,k){calls.push(['delete',k]);delete page[k];return true;},
  ownKeys(){calls.push(['keys']);return Reflect.ownKeys(page);},
  getOwnPropertyDescriptor(_t,k){if(typeof k==='symbol')return undefined;calls.push(['descriptor',k]);return {configurable:true,enumerable:true,writable:true,value:page[k]};},
 });
 return {mirror,calls,page};
}
test('worker canvas size and context reads make no page call',()=>{
 const {mirror,calls}=remoteMirror(),canvas=createBrowserWorkerCanvases({send(){}}).wrap(mirror);
 for(let i=0;i<50;i++){assert.equal(canvas.width,300);assert.equal(canvas.height,150);}
 const context=canvas.getContext('2d');assert.equal(context.canvas,canvas);assert.equal(canvas.getContext('2d'),context);
 canvas.width=640;canvas.height=480;assert.equal(canvas.width,640);assert.equal(canvas[WORKER_CANVAS].offscreen.height,480);
 assert.deepEqual(calls,[]);
});
// The canvas is read back after every publication, so its context asks the browser to keep it readable
// (willReadFrequently) whatever options the first caller passes.
test('worker canvas context is created for frequent readback and keeps the caller options',t=>{
 const seen=[];t.mock.method(OffscreenCanvas.prototype,'getContext',(kind,options)=>{seen.push([kind,options]);return {fillRect(){}};});
 const canvases=createBrowserWorkerCanvases({send(){}});
 canvases.wrap(remoteMirror().mirror).getContext('2d');
 canvases.wrap(remoteMirror().mirror).getContext('2d',{alpha:false});
 assert.deepEqual(seen,[['2d',{willReadFrequently:true}],['2d',{alpha:false,willReadFrequently:true}]]);
});
test('worker screen photo reads only the requested offscreen rectangle into the native DIB',t=>{
 const reads=[];
 class WorkerContext{
  constructor(canvas){this.canvas=canvas;}
  createImageData(width,height){return{width,height,data:new Uint8ClampedArray(width*height*4)};}
  putImageData(){}
  getImageData(x,y,width,height){
   reads.push([x,y,width,height]);
   const image=this.createImageData(width,height);
   for(let row=0;row<height;row++)for(let col=0;col<width;col++)
    image.data.set([x+col,y+row,91,255],4*(row*width+col));
   return image;
  }
 }
 class WorkerCanvas{
  constructor(width,height){this.width=width;this.height=height;this.context=new WorkerContext(this);}
  getContext(){return this.context;}
 }
 for(const [key,value] of [['OffscreenCanvas',WorkerCanvas],['OffscreenCanvasRenderingContext2D',WorkerContext]]){
  const original=Object.getOwnPropertyDescriptor(globalThis,key);
  Object.defineProperty(globalThis,key,{value,configurable:true});
  t.after(()=>{if(original)Object.defineProperty(globalThis,key,original);else delete globalThis[key];});
 }
 const canvas=createBrowserWorkerCanvases({send:assert.fail}).wrap(remoteMirror().mirror);
 canvas.width=64;canvas.height=48;
 const heap=createNativeRuntimeMemory({allocateBytes:size=>new Uint8Array(size)}),platform=createBrowserSurfacePlatform(heap);
 const hwnd={},host=platform.hostServices,alloc=heap.hostServices.allocateNativePetConstruction;
 platform.bindWindow(hwnd,canvas.getContext('2d'));platform.setDesktopWindow(hwnd);
 const info=alloc(1064),header=new DataView(info.buffer,info.byteOffset,40);
 header.setUint32(0,40,true);header.setInt32(4,2,true);header.setInt32(8,-2,true);
 header.setUint16(12,1,true);header.setUint16(14,24,true);
 const bitmap=host.createDIBSection(null,info,0,alloc(4),null,0),dc=platform.createMemoryContext();
 host.selectObject(dc,bitmap);const desktop=host.getDC(null);
 try{host.stretchBlt(dc,0,0,2,2,desktop,50,7,2,2,0xcc0020);}finally{host.releaseDC(null,desktop);}
 assert.deepEqual(reads,[[50,7,2,2]]);
 assert.deepEqual([...platform.bitmapPixels(bitmap)],[91,7,50,91,7,51,0,0,91,8,50,91,8,51,0,0]);
});
test('other canvas operations still reach the page mirror in order',()=>{
 const {mirror,calls,page}=remoteMirror(),canvas=createBrowserWorkerCanvases({send(){}}).wrap(mirror);
 assert.equal(canvas.title,'mirror');canvas.title='next';assert.equal(page.title,'next');
 assert.equal('id' in canvas,true);assert.equal('missing' in canvas,false);
 assert.deepEqual(Object.keys(canvas),['style','title','id']);
 assert.equal(Object.getOwnPropertyDescriptor(canvas,'id').value,'game');
 delete canvas.id;assert.equal('id' in page,false);
 assert.equal(Object.getPrototypeOf(canvas),Object.prototype);
 assert.deepEqual(calls,[['get','title'],['set','title'],['has','id'],['has','missing'],['keys'],['descriptor','style'],['descriptor','title'],['descriptor','id'],['descriptor','id'],['delete','id']]);
});

test('worker producer snapshots retain binding ownership across unbind and rebind',async()=>{
 const original=globalThis.createImageBitmap,snapshots=[],sent=[];
 globalThis.createImageBitmap=source=>new Promise(resolve=>{const image={source,closed:false,close(){this.closed=true;}};snapshots.push({image,resolve:()=>resolve(image)});});
 const canvases=createBrowserWorkerCanvases({send:(...args)=>sent.push(args)}),backing=canvases.wrap(remoteMirror().mirror),visible=canvases.wrap(remoteMirror().mirror),presenter=canvases.presenter();
 const retired={element:1,seq:1,styles:[]},live={element:2,seq:2,styles:[]};
 try{
  presenter.setFrameRate(20);presenter.bind(backing,visible);presenter.overlay(backing,retired);await Promise.resolve();assert.equal(snapshots.length,1);
  presenter.unbind(backing);presenter.bind(backing,visible);presenter.overlay(backing,live);await Promise.resolve();
  snapshots[0].resolve();await Promise.resolve();assert.equal(snapshots[0].image.closed,true);assert.deepEqual(sent,[]);
  presenter.invalidate(backing);await Promise.resolve();
  snapshots[1].resolve();await Promise.resolve();assert.equal(sent.length,1);assert.equal(sent[0][0],visible);assert.equal(sent[0][1],snapshots[1].image);assert.equal(sent[0][2],null);
  presenter.invalidate(backing);await Promise.resolve();
  snapshots[3].resolve();await Promise.resolve();snapshots[2].resolve();await Promise.resolve();
  assert.deepEqual(sent.map(args=>[args[3],args[4]]),[[2,[live]],[4,[live]]]);
  assert.equal(snapshots[2].image.closed,true);
 }finally{presenter.unbind(backing);globalThis.createImageBitmap=original;}
});

test('attached worker canvases transfer each current repaint and close an older bitmap that finishes late',async t=>{
 const tasks=[],enqueue=globalThis.queueMicrotask;
 t.mock.method(globalThis,'queueMicrotask',callback=>{tasks.push(callback);enqueue(callback);});
 const original=globalThis.createImageBitmap,pending=[],sent=[];
 globalThis.createImageBitmap=()=>new Promise(resolve=>{
  const image={id:pending.length,closes:0,close(){this.closes++;}};
  pending.push({image,finish:()=>resolve(image)});
 });
 const canvases=createBrowserWorkerCanvases({send:(canvas,image,_motion,_frame,_records,expectsPoses)=>sent.push([canvas,image.id,expectsPoses])});
 const a=canvases.wrap(remoteMirror().mirror),b=canvases.wrap(remoteMirror().mirror);
 const paint=async canvas=>{canvas.getContext('2d').fillRect(0,0,1,1);await Promise.resolve();};
 const finish=async i=>{pending[i].finish();await Promise.resolve();};
 try{
  a[REMOTE_ATTACH]();b[REMOTE_ATTACH]();
  await paint(a);await paint(a);await paint(a);await paint(b);
  assert.equal(tasks.length,4);assert.equal(tasks[0],tasks[1]);assert.equal(tasks[1],tasks[2]);assert.notEqual(tasks[2],tasks[3]);
  await finish(0);await finish(2);await finish(3);await finish(1);
  assert.deepEqual(sent,[[a,0,false],[a,2,false],[b,3,false]]);
  assert.deepEqual(pending.map(p=>p.image.closes),[0,1,0,0]);
 }finally{globalThis.createImageBitmap=original;}
});

test('native-rate worker repaints without overlays retain no pending overlay records',async()=>{
 const original=globalThis.createImageBitmap,complete=[],sent=[],closed=[];
 globalThis.createImageBitmap=()=>new Promise(resolve=>{
  const id=complete.length;
  complete.push(()=>resolve({id,close(){closed.push(id);}}));
 });
 const canvases=createBrowserWorkerCanvases({send:(_visible,image,_motion,_frame,records)=>sent.push([image.id,records])});
 const backing=canvases.wrap({}),visible=canvases.wrap({}),presenter=canvases.presenter();
 const set=WeakMap.prototype.set;
 let objectWrites=0;
 try{
  presenter.setFrameRate(20);presenter.bind(backing,visible);
  WeakMap.prototype.set=function(key,value){
   if(key===backing&&value!==null&&typeof value==='object')objectWrites++;
   return set.call(this,key,value);
  };
  await Promise.resolve();
  presenter.invalidate(backing);await Promise.resolve();
  presenter.invalidate(backing);await Promise.resolve();
  for(const i of [0,2,1]){complete[i]();await Promise.resolve();}
  assert.deepEqual(sent,[[0,null],[2,null]]);
  assert.deepEqual(closed,[1]);
  assert.equal(objectWrites,0);
 }finally{
  WeakMap.prototype.set=set;presenter.unbind(backing);globalThis.createImageBitmap=original;
 }
});

test('20 FPS worker background repaints retain one unobserved display mapping across matching native blits',async()=>{
 const original=globalThis.createImageBitmap,visibleFrames=[];
 globalThis.createImageBitmap=async()=>({close(){}});
 const canvases=createBrowserWorkerCanvases({send:(_visible,_image,motion,frame,_records,expectsPoses)=>visibleFrames.push([frame,motion,expectsPoses])});
 const backing=canvases.wrap({}),visible=canvases.wrap({}),presenter=canvases.presenter();
 const source={},blit={source,x:6,y:4,sourceX:3,sourceY:2},set=Map.prototype.set;
 let mappings=0;
 try{
  presenter.setFrameRate(20);const capture=presenter.motion({});
  presenter.bind(backing,visible);
  Map.prototype.set=function(key,value){
   if(key===backing&&value?.source===source)mappings++;
   return set.call(this,key,value);
  };
  for(let i=0;i<3;i++){presenter.invalidate(backing,blit);await Promise.resolve();}
  await Promise.resolve();
  assert.deepEqual(visibleFrames,[[1,null,false],[2,null,false],[3,null,false]]);
  assert.equal(mappings,1);
  const held=capture.offset(backing);
  presenter.invalidate(backing,blit);
  const replacement=capture.offset(backing);
  assert.notEqual(held,replacement);
  held.dx=100;assert.deepEqual(replacement,{source,dx:3,dy:2});
  presenter.invalidate(backing,{...blit,x:16});
  assert.deepEqual(capture.offset(backing),{source,dx:13,dy:2});
  assert.equal(replacement.dx,3);
  presenter.unbind(backing);presenter.bind(backing,visible);
  const nextSource={};presenter.invalidate(backing,{...blit,source:nextSource});
  assert.equal(capture.offset(backing).source,nextSource);assert.equal(replacement.source,source);
 }finally{Map.prototype.set=set;presenter.unbind(backing);globalThis.createImageBitmap=original;}
});

function controllableBitmapRequests(requests){
 return ()=>{
  const request={};
  const bitmap=new Promise((resolve,reject)=>Object.assign(request,{resolve,reject}));
  requests.push(request);
  return {then(...handlers){
   request.result=bitmap.then(...handlers);
   return request.result;
  }};
 };
}

test('room readiness follows the transferred new bitmap when the previous room resolves late',async()=>{
 const old=globalThis.createImageBitmap,requests=[],events=[];
 globalThis.createImageBitmap=controllableBitmapRequests(requests);
 const canvases=createBrowserWorkerCanvases({send:(_visible,image)=>events.push(image)});
 const backing=canvases.wrap({}),visible=canvases.wrap({}),presenter=canvases.presenter();
 try{
  presenter.setFrameRate(20);presenter.bind(backing,visible);await Promise.resolve();
  presenter.invalidate(backing);presenter.afterRoomFrame(backing,()=>events.push('ready'));
  await Promise.resolve();
  requests[0].resolve('old');await requests[0].result;
  assert.deepEqual(events,['old']);
  requests[1].resolve('new');await requests[1].result;
  assert.deepEqual(events,['old','new','ready']);
 }finally{presenter.unbind(backing);globalThis.createImageBitmap=old;}
});

test('a failed worker bitmap only reports an error while its frame is still eligible for display',async()=>{
 const original=globalThis.createImageBitmap,requests=[],sent=[];
 globalThis.createImageBitmap=controllableBitmapRequests(requests);

 const canvases=createBrowserWorkerCanvases({send:(_visible,image)=>sent.push(image)});
 const backing=canvases.wrap({}),visible=canvases.wrap({}),presenter=canvases.presenter();
 const error=new Error('bitmap unavailable');
 try{
  presenter.setFrameRate(20);presenter.bind(backing,visible);await Promise.resolve();
  presenter.invalidate(backing);await Promise.resolve();
  requests[1].resolve('newer bitmap');await requests[1].result;
  requests[0].reject(error);await requests[0].result;
  presenter.invalidate(backing);await Promise.resolve();
  presenter.unbind(backing);presenter.bind(backing,visible);await Promise.resolve();
  requests[2].reject(error);await requests[2].result;
  requests[3].reject(error);
  await assert.rejects(requests[3].result,value=>value===error);
  assert.deepEqual(sent,['newer bitmap']);
 }finally{presenter.unbind(backing);globalThis.createImageBitmap=original;}
});

test('an attached canvas ignores late bitmap failures only after a newer paint is delivered on that canvas',async()=>{
 const original=globalThis.createImageBitmap,requests=[],sent=[];
 globalThis.createImageBitmap=controllableBitmapRequests(requests);
 const canvases=createBrowserWorkerCanvases({send:(_canvas,image)=>sent.push(image)});
 const a=canvases.wrap({}),b=canvases.wrap({});
 const paint=async canvas=>{canvas.getContext('2d').fillRect(0,0,1,1);await Promise.resolve();};
 const error=new Error('attached canvas bitmap failed');
 try{
  a[REMOTE_ATTACH]();b[REMOTE_ATTACH]();
  await paint(a);await paint(b);await paint(a);
  requests[2].resolve('newest');await requests[2].result;
  requests[0].reject(error);await requests[0].result;
  requests[1].reject(error);await assert.rejects(requests[1].result,value=>value===error);
  assert.deepEqual(sent,['newest']);
 }finally{globalThis.createImageBitmap=original;}
});

test('worker context forwards readback arguments and publishes only after a draw',async t=>{
 const called=[],sent=[];
 const native={
  getImageData(...args){assert.equal(this,native);called.push(args);return {pixel:7};},
  save(){assert.equal(this,native);},
  stroke(){assert.equal(this,native);}
 };
 t.mock.method(OffscreenCanvas.prototype,'getContext',()=>native);
 const old=Object.getOwnPropertyDescriptor(globalThis,'createImageBitmap');
 Object.defineProperty(globalThis,'createImageBitmap',{configurable:true,value:async()=>({close(){}})});
 t.after(()=>{if(old)Object.defineProperty(globalThis,'createImageBitmap',old);else delete globalThis.createImageBitmap;});
 const canvas=createBrowserWorkerCanvases({send:(...args)=>sent.push(args)}).wrap(remoteMirror().mirror);
 canvas[REMOTE_ATTACH]();
 const context=canvas.getContext('2d'),read=context.getImageData;
 assert.equal(read,context.getImageData);
 assert.deepEqual(read(1,2,3,4),{pixel:7});
 context.save();
 await new Promise(resolve=>setImmediate(resolve));
 assert.deepEqual(called,[[1,2,3,4]]);assert.equal(sent.length,0);
 context.stroke();context.stroke();
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(sent.length,1);
});
