// Real GPU backend with a recording context and a 2x2 startup-check sample.
// Observe private cache roots, not GC; no browser, assets or actual GPU work.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {composeBrowserFrameMotion,composeBrowserFramePoses} from '../../web/petz/browser-frame-motion.js';
import {browserGpuSoftwareRenderer} from '../../web/petz/browser-gpu-detection.js';

const source=readFileSync(new URL('../../web/petz/browser-frame-gpu.js',import.meta.url),'utf8');
assert.equal(source.split('return Object.freeze({').length,2);
// Keep actual backend/helper bodies and shader constants. Only supply a small
// check sample and expose the existing closure variable to the test harness.
const body=source.replace(/^import .*;\r?$/gm,'').replace(/^export /gm,'').replace('return Object.freeze({','inspectLoaded(()=>loaded);return Object.freeze({');
const factory=(inspectLoaded,motion=composeBrowserFrameMotion,poses=composeBrowserFramePoses)=>new Function('composeBrowserFrameMotion','composeBrowserFramePoses','browserGpuSoftwareRenderer','inspectLoaded','sample',`${body}\nbrowserFrameGpuSample=sample;return createBrowserFrameGpu;`)(motion,poses,browserGpuSoftwareRenderer,inspectLoaded,sample);
function sample(){
 const base=Uint8ClampedArray.from([1,2,3,255,4,5,6,255,7,8,9,255,10,11,12,255]);
 const motion={patch:{x:0,y:0,width:2,height:2,owner:Uint16Array.of(1,0,0,0),layers:[{z:1,left:0,top:0,width:1,height:1,dx:1,dy:0,moving:true,mask:Uint8Array.of(1),color:Uint8Array.of(3,2,1),under:Uint8Array.of(6,5,4)}]},base};
 const poses={frame:1,x:0,y:0,width:2,height:2,base:base.slice(),pets:[{erase:{x:0,y:0,width:1,height:1,native:Uint8Array.of(3,2,1),under:Uint8Array.of(6,5,4)},poses:[{t:1/3,x:1,y:0,width:1,height:1,pixels:Uint8Array.of(30,20,10),mask:Uint8Array.of(1)}]}]};
 return{motion,poses};
}
const flipped=(pixels,width,height)=>{const out=new Uint8Array(pixels.length);for(let y=0;y<height;y++)out.set(pixels.subarray((height-1-y)*width*4,(height-y)*width*4),y*width*4);return out;};
function startup(state){
 const {motion,poses}=sample(),wants=[composeBrowserFrameMotion(motion.patch,motion.base,1/3),composeBrowserFramePoses(poses,1/3),composeBrowserFrameMotion(motion.patch,motion.base,1)];
 state.readbacks=wants.map(p=>flipped(p,2,2));state.images=wants;return state;
}
function fakeView(state){
 Object.assign(state,{error:0,lost:false,canvases:[],calls:[],...state});
 const constants=new Map(),constant=name=>{if(!constants.has(name))constants.set(name,0x9000+constants.size);return constants.get(name);};
 const context=canvas=>new Proxy({},{get(_,key){
  if(key==='drawingBufferWidth')return canvas.width;if(key==='drawingBufferHeight')return canvas.height;if(typeof key!=='string')return undefined;
  if(/^[A-Z][A-Z0-9_]*$/.test(key))return key==='NO_ERROR'?0:constant(key);
  if(key==='getParameter')return p=>p===constant('MAX_VIEWPORT_DIMS')?[4096,4096]:p===constant('RENDERER')?'Test renderer':4096;
  if(key==='getExtension')return name=>name==='WEBGL_lose_context'?{loseContext(){state.lost=true;}}:null;
  if(key==='getProgramParameter')return (_,p)=>p===constant('LINK_STATUS')?true:0;
  if(key==='getError')return()=>state.error;if(key==='isContextLost')return()=>state.lost;
  if(key==='readPixels')return(_x,_y,_w,_h,_f,_t,out)=>{const pixels=state.readbacks.shift();assert.ok(pixels,'every verification has an explicit pixel oracle');out.set(pixels);};
  if(['createProgram','createShader','createTexture'].includes(key))return()=>({});
  return()=>{state.calls.push(key);if(state.throwing===key)throw Error('injected');};
 }});
 return{document:{createElement(){const listeners={},canvas={width:300,height:150,listeners,
  addEventListener:(type,fn)=>{listeners[type]=fn;},removeEventListener:(type,fn)=>{if(listeners[type]===fn)delete listeners[type];},
  getContext(kind){return kind==='webgl2'?(canvas.gl??=context(canvas)):{clearRect(){},drawImage(){},getImageData:()=>({data:state.images.shift()})};}};state.canvases.push(canvas);return canvas;}}};
}
function fixture(checks=0){
 let cache;const state=startup({}),changes=[],gpu=factory(get=>{cache=get;})(fakeView(state),{checks,onChange:()=>changes.push(gpu.state().reason)}),data=sample();
 assert.equal(gpu.state().backend,'gpu');assert.deepEqual([state.readbacks.length,state.images.length],[0,0]);
 const context={clearRect(){},drawImage(){}},before=structuredClone(data);
 return{gpu,state,data,before,context,changes,cache:()=>cache(),canvas:state.canvases[0],
  load(){if(checks){state.readbacks.push(flipped(composeBrowserFrameMotion(data.motion.patch,data.motion.base,1/3),2,2),flipped(composeBrowserFramePoses(data.poses,1/3),2,2));}
   assert.equal(gpu.motion(context,data.motion,1/3),true);assert.equal(gpu.poses(context,data.poses,1/3),true);
   assert.equal(cache().motion,data.motion);assert.equal(cache().poses,data.poses);assert.ok(cache().at);assert.ok(cache().poseAt);
  }};
}
function released(f){assert.deepEqual(f.cache(),{motion:null,poses:null,at:null,poseAt:null},'terminal backend retains no frame payload or coordinate-table roots');assert.deepEqual(f.data,f.before,'caller arrays and metadata remain unchanged');}

test('GPU startup and restoration each reuse a private CPU reference image for all three comparisons',()=>{
 const outputs=[];
 const observe=compositor=>(...args)=>{const output=compositor(...args);outputs.push(output);return output;};
 const state=startup({}),gpu=factory(()=>{},observe(composeBrowserFrameMotion),observe(composeBrowserFramePoses))(fakeView(state));
 try{
  assert.equal(gpu.ready,true);
  const canvas=state.canvases[0];
  state.lost=true;canvas.listeners.webglcontextlost();
  state.lost=false;startup(state);canvas.listeners.webglcontextrestored();
  assert.equal(gpu.ready,true);
  assert.equal(outputs.length,6);
  assert.equal(new Set(outputs.slice(0,3)).size,1);
  assert.equal(new Set(outputs.slice(3)).size,1);
  assert.notEqual(outputs[0],outputs[3]);
  assert.deepEqual([state.images.length,state.readbacks.length],[0,0]);
 }finally{gpu.dispose();}
});

for(const failure of ['error','check'])test(`permanent ${failure} fallback releases all four loaded-cache roots`,()=>{
 const f=fixture(failure==='check'?3:0);f.load();const before=f.gpu.state();
 if(failure==='error')f.state.throwing='drawArrays';else f.state.readbacks.push(new Uint8Array(16));
 assert.equal(f.gpu.motion(f.context,f.data.motion,1/3),false);assert.equal(f.gpu.state().reason,failure);assert.deepEqual(f.changes,[failure]);
 assert.deepEqual([f.gpu.state().motion,f.gpu.state().poses,f.gpu.state().checked,f.gpu.state().fallbacks],[before.motion,before.poses,before.checked,before.fallbacks]);
 const terminal=f.gpu.state();assert.equal(f.gpu.poses(f.context,f.data.poses,1/3),false);assert.deepEqual(f.gpu.state(),terminal);assert.deepEqual(f.canvas.listeners,{});
 released(f);f.gpu.dispose();f.gpu.dispose();released(f);assert.equal(f.gpu.state().reason,'unavailable');
});

test('explicit and repeated dispose release cached payloads without changing counters or caller data',()=>{
 const f=fixture();f.load();const before=f.gpu.state();f.gpu.dispose();f.gpu.dispose();
 assert.deepEqual(f.gpu.state(),{...before,backend:'canvas',reason:'unavailable'});assert.deepEqual(f.changes,[]);assert.deepEqual(f.canvas.listeners,{});
 assert.equal(f.gpu.motion(f.context,f.data.motion,1/3),false);assert.equal(f.gpu.poses(f.context,f.data.poses,1/3),false);released(f);
});

test('live backend keeps exact cache identities and uploads each payload once across phases',()=>{
 const f=fixture();try{f.load();const cache=f.cache(),before=f.gpu.state();
  assert.equal(f.gpu.motion(f.context,f.data.motion,2/3),true);assert.equal(f.gpu.poses(f.context,f.data.poses,1),true);
  assert.equal(f.cache(),cache);assert.equal(cache.motion,f.data.motion);assert.equal(cache.poses,f.data.poses);assert.equal(f.gpu.state().uploads,before.uploads);assert.equal(f.gpu.state().uploadBytes,before.uploadBytes);
  assert.deepEqual(f.data,f.before);assert.deepEqual(f.changes,[]);
 }finally{f.gpu.dispose();}
});

test('transient context loss keeps recovery listeners and restoration can upload the same payload again',()=>{
 const f=fixture();try{f.load();const cached=f.cache();f.state.lost=true;
  assert.equal(f.gpu.motion(f.context,f.data.motion,2/3),false);assert.equal(f.gpu.state().reason,'lost');assert.equal(f.cache(),cached);assert.equal(cached.motion,f.data.motion);
  assert.equal(typeof f.canvas.listeners.webglcontextrestored,'function');f.state.lost=false;startup(f.state);f.canvas.listeners.webglcontextrestored();
  assert.equal(f.gpu.state().backend,'gpu');assert.deepEqual(f.changes,['lost',null]);const before=f.gpu.state().uploads;
  assert.equal(f.gpu.motion(f.context,f.data.motion,2/3),true);assert.ok(f.gpu.state().uploads>before);assert.equal(f.cache().motion,f.data.motion);assert.deepEqual(f.data,f.before);
 }finally{f.gpu.dispose();}
});
