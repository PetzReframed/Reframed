import test from 'node:test';
import assert from 'node:assert/strict';

// A worker canvas answers width, height and getContext locally; every other
// read, write, `in`, key listing, descriptor and delete still reaches the page
// mirror. Reading the size must not make a page call (it used to, through the
// proxy invariant check on the mirror target, once per display blit).
globalThis.OffscreenCanvas??=class{constructor(w,h){this.width=w;this.height=h;}getContext(){return {fillRect(){},getImageData(){return {data:new Uint8ClampedArray(4)};}};}};
const {createBrowserWorkerCanvases,WORKER_CANVAS}=await import('../web/browser-worker-canvas.js');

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
 try{
  presenter.setFrameRate(20);presenter.bind(backing,visible);await Promise.resolve();assert.equal(snapshots.length,1);
  presenter.unbind(backing);presenter.bind(backing,visible);await Promise.resolve();snapshots[0].resolve();await Promise.resolve();assert.equal(snapshots[0].image.closed,true);assert.deepEqual(sent,[]);
  snapshots[1].resolve();await Promise.resolve();assert.equal(sent.length,1);assert.equal(sent[0][0],visible);assert.equal(sent[0][1],snapshots[1].image);assert.equal(sent[0][2],null);
 }finally{presenter.unbind(backing);globalThis.createImageBitmap=original;}
});
