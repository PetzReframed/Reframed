//Actual GPU backend/helpers with a 2x2 check sample and recording GL boundary.
//No device GPU, asset inputs, global intrinsic patches or timing claim.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {composeBrowserFrameMotion,composeBrowserFramePoses} from '../../web/petz/browser-frame-motion.js';
import {browserGpuSoftwareRenderer} from '../../web/petz/browser-gpu-detection.js';
const source=readFileSync(process.env.PETZ_GPU_SOURCE ?? new URL('../../web/petz/browser-frame-gpu.js',import.meta.url),'utf8');
assert.equal(source.split('return Object.freeze({').length,2);
assert.equal(source.split('sizes=layers.map(l=>[l.width,l.height]);').length,2);
const body=source.replace('sizes=layers.map(l=>[l.width,l.height]);','sizes=layers.map(l=>[l.width,l.height]);observeSizes(sizes);').replace(/^import .*;\r?$/gm,'').replace(/^export /gm,'').replace('return Object.freeze({','inspectLoaded(()=>loaded);return Object.freeze({');
function factory(inspectLoaded=()=>{},observeSizes=()=>{},observePoseSizes=()=>{}){
 const poseLayout='const empty=maskSizes.length===0';
 assert.ok(body.includes(poseLayout));
 const observed=body.replace(poseLayout,'observePoseSizes(rgbSizes,maskSizes);'+poseLayout);
 return new Function('composeBrowserFrameMotion','composeBrowserFramePoses','browserGpuSoftwareRenderer','inspectLoaded','sample','observeSizes','observePoseSizes',`${observed}\nbrowserFrameGpuSample=sample;return {create:createBrowserFrameGpu,bytes};`)(composeBrowserFrameMotion,composeBrowserFramePoses,browserGpuSoftwareRenderer,inspectLoaded,sample,observeSizes,observePoseSizes);
}
function sample(){
 const base=Uint8ClampedArray.from([1,2,3,255,4,5,6,255,7,8,9,255,10,11,12,255]);
 const motion={patch:{x:0,y:0,width:2,height:2,owner:Uint16Array.of(1,0,0,0),layers:[{z:1,left:0,top:0,width:1,height:1,dx:1,dy:0,moving:true,mask:Uint8Array.of(1),color:Uint8Array.of(3,2,1),under:Uint8Array.of(6,5,4)}]},base};
 const poses={frame:1,x:0,y:0,width:2,height:2,base:base.slice(),pets:[{erase:{x:0,y:0,width:1,height:1,native:Uint8Array.of(3,2,1),under:Uint8Array.of(6,5,4)},poses:[{t:1/3,x:1,y:0,width:1,height:1,pixels:Uint8Array.of(30,20,10),mask:Uint8Array.of(1)}]}]};
 return{motion,poses};
}
const flipped=pixels=>Uint8Array.from([...pixels.slice(8),...pixels.slice(0,8)]);
function startup(state){
 const {motion,poses}=sample(),wants=[composeBrowserFrameMotion(motion.patch,motion.base,1/3),composeBrowserFramePoses(poses,1/3),composeBrowserFrameMotion(motion.patch,motion.base,1)];
 state.readbacks=wants.map(flipped);state.images=wants;return state;
}
function fakeView(state){
 Object.assign(state,{error:0,lost:false,canvases:[],uploads:[],...state});
 const constants=new Map(),constant=name=>{if(!constants.has(name))constants.set(name,0x9000+constants.size);return constants.get(name);};
 const context=canvas=>new Proxy({},{get(_,key){
  if(key==='drawingBufferWidth')return canvas.width;if(key==='drawingBufferHeight')return canvas.height;if(typeof key!=='string')return undefined;
  if(/^[A-Z][A-Z0-9_]*$/.test(key))return key==='NO_ERROR'?0:constant(key);
  if(key==='getParameter')return p=>p===constant('MAX_VIEWPORT_DIMS')?[4096,4096]:p===constant('RENDERER')?'Test renderer':4096;
  if(key==='getExtension')return name=>name==='WEBGL_lose_context'?{loseContext(){state.lost=true;}}:null;
  if(key==='getProgramParameter')return (_,p)=>p===constant('LINK_STATUS')?true:0;
  if(key==='getError')return()=>state.error;if(key==='isContextLost')return()=>state.lost;
  if(key==='readPixels')return(_x,_y,_w,_h,_f,_t,out)=>{const pixels=state.readbacks.shift();assert.ok(pixels);out.set(pixels);};
  if(key==='activeTexture')return unit=>{state.activeUnit=unit;};
  if(key==='texSubImage2D')return(...args)=>{const data=args.at(-1);state.uploads.push({x:args[2],y:args[3],width:args[4],height:args[5],unit:state.activeUnit,data,offset:data.byteOffset,length:data.byteLength,bytes:[...new Uint8Array(data.buffer,data.byteOffset,data.byteLength)]});};
  if(['createProgram','createShader','createTexture'].includes(key))return()=>({});
  return()=>{};
 }});
 return{document:{createElement(){const listeners={},canvas={width:300,height:150,listeners,
  addEventListener:(type,fn)=>{listeners[type]=fn;},removeEventListener:(type,fn)=>{if(listeners[type]===fn)delete listeners[type];},
  getContext(kind){return kind==='webgl2'?(canvas.gl??=context(canvas)):{clearRect(){},drawImage(){},getImageData:()=>({data:state.images.shift()})};}};state.canvases.push(canvas);return canvas;}}};
}
function fixture(observeSizes=()=>{},observePoseSizes=()=>{}){
 let cache;const state=startup({}),gpu=factory(get=>{cache=get;},observeSizes,observePoseSizes).create(fakeView(state),{checks:0});
 assert.equal(gpu.state().backend,'gpu');assert.equal(state.readbacks.length,0);state.uploads.length=0;
 return{state,gpu,cache:()=>cache(),context:{clearRect(){},drawImage(){}},canvas:state.canvases[0]};
}

function motion(){
 const layers=[[2,1],[1,2],[1,1]].map(([width,height],i)=>({z:i+1,left:i,top:0,width,height,dx:1,dy:0,moving:true,
  mask:new Uint8Array(width*height).fill(1),color:Uint8Array.from({length:width*height*3},(_,n)=>20+i*30+n),under:new Uint8Array(width*height*3).fill(10+i)}));
 return{patch:{x:0,y:0,width:4,height:2,owner:Uint16Array.of(1,1,2,3,0,0,2,0),layers},base:new Uint8ClampedArray(32).fill(255)};
}
function allocations(){
 const counts={calls:0,tuples:0};
 const observe=sizes=>{
  counts.calls++;
  //Only this private array is observed. Delegate the original operation and
  //count the callback's actual discarded results; do not patch any intrinsic.
  Object.defineProperty(sizes,'flatMap',{value:function(callback,thisArg){
   return Array.prototype.flatMap.call(this,(...args)=>{const result=callback.apply(thisArg,args);if(Array.isArray(result))counts.tuples++;return result;});
  }});
 };
 return{counts,observe,clear(){counts.calls=counts.tuples=0;}};
}

for(const count of [1,3])test(`motion atlas duplicates ${count} layer sizes without discarded pair arrays`,()=>{
 const a=allocations(),f=fixture(a.observe),data=motion();data.patch.layers.length=count;a.clear();
 try{
  assert.equal(f.gpu.motion(f.context,data,1/3),true);assert.equal(a.counts.calls,1);
  assert.equal(a.counts.tuples,0,'no discarded [size,size] callback result per layer');
  assert.equal(f.state.uploads.length,3+count*3);
 }finally{f.gpu.dispose();}
});

test('pose atlas shares matching size pairs while retaining independent slots and pixel planes',()=>{
 let sizes;
 const f=fixture(undefined,(rgb,mask)=>{sizes=[...rgb,...mask];}),data=sample().poses;
 const {erase,poses:[pose]}=data.pets[0],before=structuredClone(data);
 try{
  assert.equal(f.gpu.poses(f.context,data,1/3),true);
  assert.equal(sizes.length,4);
  assert.equal(new Set(sizes).size,2,'one size for the erase and one for the interpolated pose');
  const slots=f.cache().poseAt.pets[0];
  assert.deepEqual([slots.native,slots.under,slots.poses[0].pixels,slots.poses[0].mask],[[0,0],[1,0],[2,0],[0,0]]);
  assert.notEqual(slots.native,slots.poses[0].mask);
  assert.deepEqual(f.state.uploads.slice(1).map(u=>u.bytes),[erase.native,erase.under,pose.pixels,pose.mask].map(p=>[...p]));
  assert.deepEqual(data,before);
 }finally{f.gpu.dispose();}
});

test('pose atlas preserves separate dimensions when the second plane reads a different width',()=>{
 let sizes;
 const f=fixture(undefined,(rgb,mask)=>{sizes=[...rgb,...mask];}),data=sample().poses;
 const {erase,poses:[pose]}=data.pets[0];
 // Validation reads the erase width once and the pose width twice before their atlas entries.
 for(const [part,second] of [[erase,3],[pose,4]]){
  let reads=0;
  Object.defineProperty(part,'width',{get(){return ++reads===second?2:1;}});
 }
 try{
  assert.equal(f.gpu.poses(f.context,data,1/3),true);
  assert.deepEqual(sizes,[[1,1],[2,1],[1,1],[2,1]]);
  assert.equal(new Set(sizes).size,4);
 }finally{f.gpu.dispose();}
});

test('motion atlas keeps adjacent colour/underlay positions, exact upload bytes and independent caller storage',()=>{
 const f=fixture(),data=motion(),before=structuredClone(data);
 try{
  assert.equal(f.gpu.motion(f.context,data,1/3),true);
  assert.deepEqual(f.cache().at,{rgb:[[0,0],[2,0],[4,0],[5,0],[6,0],[7,0]],mask:[[0,0],[2,0],[3,0]],top:3});
  const expected=data.patch.layers.flatMap(l=>[l.color,l.under]).concat(data.patch.layers.map(l=>l.mask));
  assert.equal(f.state.uploads.length,12);
  for(let i=0;i<expected.length;i++){
   const upload=f.state.uploads[i+3],input=expected[i];
   assert.equal(upload.data,input,'retain canonical upload-view reuse');assert.deepEqual(upload.bytes,[...input]);
   assert.equal(upload.offset,input.byteOffset);assert.equal(upload.length,input.byteLength);
  }
  assert.deepEqual(f.state.uploads.slice(3).map(u=>[u.x,u.y,u.width,u.height]),[
   [0,0,2,1],[2,0,2,1],[4,0,1,2],[5,0,1,2],[6,0,1,1],[7,0,1,1],
   [0,0,2,1],[2,0,1,2],[3,0,1,1],
  ]);
  assert.deepEqual(data,before);f.gpu.dispose();assert.deepEqual(data,before);
 }finally{f.gpu.dispose();}
});

test('a motion endpoint with custom plane storage eagerly uploads the same atlas slots and bytes',()=>{
 const endpoint=fixture(),reference=fixture(),data=motion();
 data.patch.layers[1].color=new Uint8ClampedArray(data.patch.layers[1].color);
 try{
  assert.equal(reference.gpu.motion(reference.context,data,1/3),true);
  assert.equal(endpoint.gpu.motion(endpoint.context,data,1),true);
  assert.deepEqual(endpoint.cache().at,reference.cache().at);
  const uploads=f=>f.state.uploads.map(({x,y,width,height,bytes})=>({x,y,width,height,bytes}));
  assert.deepEqual(uploads(endpoint),uploads(reference));
 }finally{endpoint.gpu.dispose();reference.gpu.dispose();}
});

test('an endpoint rejects an oversized atlas before uploading even its base',()=>{
 const f=fixture(),data=motion(),layer=data.patch.layers[0];
 layer.width=4097;layer.height=1;
 layer.mask=new Uint8Array(layer.width);
 layer.color=new Uint8Array(layer.width*3);layer.under=layer.color.slice();
 try{
  assert.equal(f.gpu.motion(f.context,data,1),false);
  assert.equal(f.state.uploads.length,0);
  assert.notEqual(f.cache().motion,data);
 }finally{f.gpu.dispose();}
});

test('all public size reads still precede atlas duplication and a throwing getter prevents upload',()=>{
 const events=[],f=fixture(sizes=>events.push(['sizes',sizes.map(size=>[...size])])),data=motion();events.length=0;
 for(const [i,l]of data.patch.layers.entries())for(const key of ['width','height']){
  const value=l[key];Object.defineProperty(l,key,{get(){events.push(`${i}:${key}`);return value;}});
 }
 try{
  assert.equal(f.gpu.motion(f.context,data,1/3),true);
  assert.deepEqual(events.slice(0,7),['0:width','0:height','1:width','1:height','2:width','2:height',['sizes',[[2,1],[1,2],[1,1]]]]);
 }finally{f.gpu.dispose();}
 let observed=0;const g=fixture(()=>observed++),bad=motion();observed=0;const reads=[];
 Object.defineProperty(bad.patch.layers[1],'height',{get(){reads.push('failure');throw Error('height failed');}});
 Object.defineProperty(bad.patch.layers[2],'width',{get(){reads.push('later');return 1;}});
 try{
  assert.equal(g.gpu.motion(g.context,bad,1/3),false);assert.deepEqual(reads,['failure']);assert.equal(observed,0);
  assert.equal(g.state.uploads.length,0);assert.equal(g.gpu.state().reason,'error');assert.deepEqual(g.cache(),{motion:null,poses:null,at:null,poseAt:null});
 }finally{g.gpu.dispose();}
});

test('motion sizes are built once per publication and rebuilt after context restoration without new retained owners',()=>{
 const a=allocations(),f=fixture(a.observe),data=motion(),before=structuredClone(data);a.clear();
 try{
  assert.equal(f.gpu.motion(f.context,data,1/3),true);const uploads=f.state.uploads.map(u=>u.bytes);
  assert.equal(f.gpu.motion(f.context,data,2/3),true);assert.equal(a.counts.calls,1);assert.equal(f.state.uploads.length,12);
  f.state.lost=true;assert.equal(f.gpu.motion(f.context,data,2/3),false);assert.equal(a.counts.calls,1);
  f.state.lost=false;startup(f.state);f.canvas.listeners.webglcontextrestored();a.clear();f.state.uploads.length=0;
  assert.equal(f.gpu.motion(f.context,data,1/3),true);assert.equal(a.counts.calls,1);assert.deepEqual(f.state.uploads.map(u=>u.bytes),uploads);
  assert.equal(f.cache().motion,data);f.gpu.dispose();assert.deepEqual(f.cache(),{motion:null,poses:null,at:null,poseAt:null});assert.deepEqual(data,before);
 }finally{f.gpu.dispose();}
});
