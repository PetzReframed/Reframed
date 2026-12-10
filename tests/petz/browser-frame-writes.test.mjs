import test from 'node:test';
import assert from 'node:assert/strict';

// A frame of the worker runtime travels to the page as the pixels the game wrote since the frame before, and the
// page repeats those writes on its own copy of the canvas (web/petz/browser-frame-writes.js). The canvas below does
// what putImageData does: the image's dirty rectangle, cut to the image and to the canvas, replaces the pixels.
// Its methods answer Function.prototype.toString as the browser's own do (a callable Proxy), which is what the
// display platform requires before it takes a context's writes as putImageData's.
const own=method=>new Proxy(method,{});
class Context{
 constructor(canvas){this.canvas=canvas;}
 fillRect(){this.canvas.pixels.fill(7);}
}
Object.assign(Context.prototype,{
 createImageData:own(function(width,height){return {width,height,data:new Uint8ClampedArray(width*height*4)};}),
 putImageData:own(function(image,x,y,sx=0,sy=0,sw=image.width,sh=image.height){
  const {canvas}=this;
  if(sw<0){sx+=sw;sw=-sw;}if(sh<0){sy+=sh;sh=-sh;}
  if(sx<0){sw+=sx;sx=0;}if(sy<0){sh+=sy;sy=0;}
  if(sx+sw>image.width)sw=image.width-sx;if(sy+sh>image.height)sh=image.height-sy;
  for(let row=sy;row<sy+sh;row++)for(let column=sx;column<sx+sw;column++){
   const cx=x+column,cy=y+row;if(cx<0||cy<0||cx>=canvas.width||cy>=canvas.height)continue;
   canvas.pixels.set(image.data.subarray((row*image.width+column)*4,(row*image.width+column)*4+4),(cy*canvas.width+cx)*4);
  }
 }),
 getImageData:own(function(x,y,width,height){const image=this.createImageData(width,height);for(let row=0;row<height;row++)image.data.set(this.canvas.pixels.subarray(((y+row)*this.canvas.width+x)*4,((y+row)*this.canvas.width+x+width)*4),row*width*4);return image;}),
});
class Canvas{
 #width;#height;
 constructor(width,height){this.#width=width;this.#height=height;this.pixels=new Uint8ClampedArray(width*height*4);this.context=new Context(this);}
 get width(){return this.#width;}set width(value){this.#width=value;this.pixels=new Uint8ClampedArray(value*this.#height*4);}
 get height(){return this.#height;}set height(value){this.#height=value;this.pixels=new Uint8ClampedArray(this.#width*value*4);}
 getContext(){return this.context;}
}
globalThis.OffscreenCanvas=Canvas;globalThis.OffscreenCanvasRenderingContext2D=Context;
const {copyBrowserFrameWrite,createBrowserFrameWriteRecord,browserFrameWriteTransfers,applyBrowserFrameWrites}=await import('../../web/petz/browser-frame-writes.js');
const {createBrowserWorkerCanvases,WORKER_CANVAS}=await import('../../web/petz/browser-worker-canvas.js');
const {browserFrameTransfers}=await import('../../web/petz/browser-worker-bridge.js');

const image=(width,height,seed=1)=>({width,height,data:Uint8ClampedArray.from({length:width*height*4},(_,i)=>(i*31+seed*17)&255)});
const Image=function(data,width,height){return {data,width,height};};
// A fixed sequence of pseudo-random numbers, so a failure repeats.
function numbers(seed){let state=seed>>>0;return max=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state%max;};}

test('a write is copied as putImageData cuts it',()=>{
 const source=image(4,3),whole=copyBrowserFrameWrite(source,5,6);
 assert.deepEqual({...whole,pixels:[...whole.pixels]},{x:5,y:6,width:4,height:3,pixels:[...source.data]});
 assert.notEqual(whole.pixels.buffer,source.data.buffer,'the image may be written again after the call');
 const part=copyBrowserFrameWrite(source,5,6,1,1,2,2);
 assert.deepEqual([part.x,part.y,part.width,part.height],[6,7,2,2]);
 assert.deepEqual([...part.pixels],[...source.data.subarray(20,28),...source.data.subarray(36,44)]);
 const turned=copyBrowserFrameWrite(source,0,0,3,3,-2,-2),same=copyBrowserFrameWrite(source,0,0,1,1,2,2);
 assert.deepEqual([...turned.pixels],[...same.pixels],'a negative size turns the rectangle around');
 const cut=copyBrowserFrameWrite(source,0,0,-1,2,9,9);
 assert.deepEqual([cut.x,cut.y,cut.width,cut.height],[0,2,4,1],'cut to the image');
 assert.equal(copyBrowserFrameWrite(source,0,0,4,0,2,2),undefined,'nothing of the image is written');
});

test('an image this transport does not carry is refused',()=>{
 const source=image(2,2);
 assert.equal(copyBrowserFrameWrite(source,0.5,0),null);
 assert.equal(copyBrowserFrameWrite({...source,colorSpace:'display-p3'},0,0),null);
 assert.equal(copyBrowserFrameWrite({...source,data:new Float32Array(16)},0,0),null);
 assert.equal(copyBrowserFrameWrite({...source,data:new Uint8ClampedArray(12)},0,0),null);
 assert.notEqual(copyBrowserFrameWrite({...source,colorSpace:'srgb'},0,0),null);
});

test('a record gives a frame its writes only while every change of the canvas is one of them',()=>{
 const canvas={width:8,height:8},record=createBrowserFrameWriteRecord(canvas);
 record.wrote(image(2,2),0,0);assert.equal(record.take(),null,'the page has nothing of the canvas yet');
 record.snapshot();record.wrote(image(2,2),1,1);
 assert.equal(record.take(),null,'a frame does not overtake the snapshot it follows');
 record.settled();
 assert.deepEqual(record.take().map(write=>[write.x,write.y]),[[1,1]],'the writes since the snapshot was made');
 assert.deepEqual(record.take(),[],'a frame without a write');
 record.wrote(image(2,2),2,2);record.wrote(image(2,2,2),3,3,0,0,1,1);
 assert.deepEqual(record.take().map(write=>[write.x,write.y,write.width]),[[2,2,2],[3,3,1]],'in the order written');
 record.wrote(image(2,2),0,0);record.drew();record.wrote(image(2,2),0,0);
 assert.equal(record.take(),null,'another kind of drawing');
 record.snapshot();record.settled();record.wrote(image(2,2),0.5,0);
 assert.equal(record.take(),null,'a write that cannot be repeated as it is');
 record.snapshot();record.snapshot();record.settled();record.wrote(image(1,1),0,0);
 assert.equal(record.take(),null,'one of two snapshots is still on its way');
 record.settled();assert.equal(record.take().length,1);
 record.snapshot();record.settled(true);assert.equal(record.take(),null,'a snapshot that failed');
 record.snapshot();record.settled();
 for(let i=0;i<4;i++)record.wrote(image(4,4),0,0);
 assert.equal(record.take().length,4,'as many bytes as the canvas holds');
 for(let i=0;i<5;i++)record.wrote(image(4,4),0,0);
 assert.equal(record.take(),null,'more written bytes than the canvas holds: a snapshot is the smaller frame');
});

test('the page has the worker canvas exactly after any sequence of writes',()=>{
 const next=numbers(20),worker=new Canvas(40,30),page=new Canvas(40,30),record=createBrowserFrameWriteRecord(worker);
 worker.pixels.fill(90);page.pixels.set(worker.pixels);record.snapshot();record.settled();
 for(let frame=0;frame<60;frame++){
  for(let count=next(6);count>0;count--){
   const source=image(1+next(24),1+next(24),frame*7+count),x=next(60)-12,y=next(50)-12;
   const dirty=next(3)?[]:[next(30)-4,next(30)-4,next(40)-12,next(40)-12];
   worker.context.putImageData(source,x,y,...dirty);record.wrote(source,x,y,...dirty);
   source.data.fill(0);
  }
  const writes=record.take();assert.notEqual(writes,null);
  assert.equal(browserFrameWriteTransfers(writes).length,writes.length);
  applyBrowserFrameWrites(page.context,structuredClone(writes),Image);
  assert.deepEqual(page.pixels,worker.pixels,'frame '+frame);
 }
});

test('a frame of writes transfers their pixels and no bitmap',()=>{
 const writes=[copyBrowserFrameWrite(image(2,2),0,0),copyBrowserFrameWrite(image(1,1),3,3)],base=new Uint8ClampedArray(4);
 assert.deepEqual(browserFrameTransfers(null,{base,patch:{layers:[]}},writes),[writes[0].pixels.buffer,writes[1].pixels.buffer,base.buffer]);
 assert.deepEqual(browserFrameTransfers(null,null,[]),[]);
 const bitmap={};assert.deepEqual(browserFrameTransfers(bitmap,null,true),[bitmap],'a snapshot the page keeps');
});

// The worker's presenter with a display canvas whose writes are the browser's own putImageData.
function fixture(){
 const snapshots=[],sent=[],original=globalThis.createImageBitmap;
 globalThis.createImageBitmap=source=>new Promise(resolve=>{const bitmap={pixels:source.pixels.slice(),width:source.width,height:source.height,closed:false,close(){this.closed=true;}};snapshots.push({bitmap,resolve:()=>resolve(bitmap)});});
 const canvases=createBrowserWorkerCanvases({send:(visible,bitmap,_motion,frame,_overlays,_expectsPoses,writes)=>sent.push({visible,bitmap,frame,writes})});
 const backing=canvases.wrap({style:{}}),visible=canvases.wrap({style:{}}),presenter=canvases.presenter();
 backing.width=16;backing.height=8;const context=backing.getContext('2d');
 presenter.setFrameRate(20);presenter.bind(backing,visible);
 const page=new Canvas(16,8);
 // What the page host does with a frame (browser-native-application-host.js).
 function receive({bitmap,writes}){if(bitmap){page.width=bitmap.width;page.height=bitmap.height;page.pixels.set(bitmap.pixels);}else applyBrowserFrameWrites(page.context,writes,Image);}
 async function frame(draw){draw?.();presenter.invalidate(backing);await Promise.resolve();}
 return {snapshots,sent,backing,visible,context,presenter,page,receive,frame,offscreen:backing[WORKER_CANVAS].offscreen,
  dispose(){presenter.unbind(backing);globalThis.createImageBitmap=original;}};
}
const settle=async item=>{item.resolve();await Promise.resolve();};

test('the worker sends a snapshot first and then each frame as its writes',async()=>{
 const f=fixture();
 try{
  await Promise.resolve();assert.equal(f.snapshots.length,1,'the frame of the bind');
  await f.frame(()=>f.context.putImageData(image(3,2),1,1));
  assert.equal(f.snapshots.length,2,'a snapshot is on its way: this frame is one too');
  await settle(f.snapshots[0]);await settle(f.snapshots[1]);
  assert.deepEqual(f.sent.map(s=>[Boolean(s.bitmap),s.writes]),[[true,true],[true,true]],'snapshots the page keeps');
  f.sent.forEach(f.receive);assert.deepEqual(f.page.pixels,f.offscreen.pixels);
  await f.frame(()=>{f.context.putImageData(image(4,4,3),10,2);f.context.putImageData(image(2,2,5),-1,-1,1,1,1,1);});
  assert.equal(f.snapshots.length,2,'no snapshot of the canvas');
  assert.equal(f.sent.length,3,'sent within the publication');
  assert.equal(f.sent[2].bitmap,null);assert.deepEqual(f.sent[2].writes.map(w=>[w.x,w.y,w.width,w.height]),[[10,2,4,4],[0,0,1,1]]);
  f.receive(f.sent[2]);assert.deepEqual(f.page.pixels,f.offscreen.pixels);
  await f.frame();assert.deepEqual(f.sent[3].writes,[],'a frame that wrote nothing');
  assert.deepEqual(f.sent.map(s=>s.frame),[1,2,3,4]);
 }finally{f.dispose();}
});

test('other drawing and a new size make the next frame a snapshot',async()=>{
 const f=fixture();
 try{
  await Promise.resolve();await settle(f.snapshots[0]);
  await f.frame(()=>f.context.fillRect(0,0,16,8));assert.equal(f.snapshots.length,2,'fillRect is not a recorded write');
  await settle(f.snapshots[1]);f.sent.forEach(f.receive);assert.deepEqual(f.page.pixels,f.offscreen.pixels);
  await f.frame(()=>f.context.putImageData(image(2,2),0,0));assert.equal(f.sent.at(-1).bitmap,null);
  await f.frame(()=>{f.backing.width=20;f.context.putImageData(image(2,2),18,0);});
  assert.equal(f.snapshots.length,3,'a new size clears the canvas');
  await settle(f.snapshots[2]);for(const sent of f.sent.slice(2))f.receive(sent);
  assert.equal(f.page.width,20);assert.deepEqual(f.page.pixels,f.offscreen.pixels);
 }finally{f.dispose();}
});

test('a canvas that is bound again starts with a snapshot',async()=>{
 const f=fixture();
 try{
  await Promise.resolve();await settle(f.snapshots[0]);
  await f.frame(()=>f.context.putImageData(image(2,2),0,0));assert.equal(f.sent.at(-1).bitmap,null);
  f.presenter.unbind(f.backing);f.context.putImageData(image(2,2,9),4,4);
  f.presenter.bind(f.backing,f.visible);await Promise.resolve();
  assert.equal(f.snapshots.length,2,'the page element of the new binding has no copy');
 }finally{f.dispose();}
});
