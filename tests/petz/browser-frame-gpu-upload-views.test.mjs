//Actual GPU backend/helpers with a 2x2 check sample and recording GL boundary.
//No device GPU, asset inputs, global intrinsic patches or timing claim.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {composeBrowserFrameMotion,composeBrowserFramePoses} from '../../web/petz/browser-frame-motion.js';
import {browserGpuSoftwareRenderer} from '../../web/petz/browser-gpu-detection.js';
const source=readFileSync(new URL('../../web/petz/browser-frame-gpu.js',import.meta.url),'utf8');
assert.equal(source.split('return Object.freeze({').length,2);
const body=source.replace(/^import .*;\r?$/gm,'').replace(/^export /gm,'').replace('return Object.freeze({','inspectLoaded(()=>loaded);return Object.freeze({');
function factory(inspectLoaded=()=>{},ByteArray=Uint8Array){
 return new Function('composeBrowserFrameMotion','composeBrowserFramePoses','browserGpuSoftwareRenderer','inspectLoaded','sample','Uint8Array',`${body}\nbrowserFrameGpuSample=sample;return {create:createBrowserFrameGpu,bytes};`)(composeBrowserFrameMotion,composeBrowserFramePoses,browserGpuSoftwareRenderer,inspectLoaded,sample,ByteArray);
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
 let unit;
 const context=canvas=>new Proxy({},{get(_,key){
  if(key==='drawingBufferWidth')return canvas.width;if(key==='drawingBufferHeight')return canvas.height;if(typeof key!=='string')return undefined;
  if(/^[A-Z][A-Z0-9_]*$/.test(key))return key==='NO_ERROR'?0:constant(key);
  if(key==='getParameter')return p=>p===constant('MAX_VIEWPORT_DIMS')?[4096,4096]:p===constant('RENDERER')?'Test renderer':4096;
  if(key==='getExtension')return name=>name==='WEBGL_lose_context'?{loseContext(){state.lost=true;}}:null;
  if(key==='activeTexture')return value=>{unit=value-constant('TEXTURE0');};
  if(key==='texImage2D')return(_target,_level,_format,width,height)=>{if(unit===2)(state.depthAllocations??=[]).push([width,height]);};
  if(key==='getProgramParameter')return (_,p)=>p===constant('LINK_STATUS')?true:0;
  if(key==='getError')return()=>{state.errorChecks=(state.errorChecks??0)+1;return state.error;};if(key==='isContextLost')return()=>state.lost;
  if(key==='readPixels')return(_x,_y,_w,_h,_f,_t,out)=>{const pixels=state.readbacks.shift();assert.ok(pixels);out.set(pixels);};
  if(key==='texSubImage2D')return(...args)=>{const data=args.at(-1);if(state.rejectUpload?.(data)){state.error=0x0505;return;}state.uploads.push({data,offset:data.byteOffset,length:data.byteLength,bytes:[...new Uint8Array(data.buffer,data.byteOffset,data.byteLength)]});};
  if(['createProgram','createShader','createTexture'].includes(key))return()=>({});
  return()=>{};
 }});
 return{document:{createElement(){const listeners={},canvas={width:300,height:150,listeners,
  addEventListener:(type,fn)=>{listeners[type]=fn;},removeEventListener:(type,fn)=>{if(listeners[type]===fn)delete listeners[type];},
  getContext(kind){return kind==='webgl2'?(canvas.gl??=context(canvas)):{clearRect(){},drawImage(){},getImageData:()=>({data:state.images.shift()})};}};state.canvases.push(canvas);return canvas;}}};
}
function fixture(ByteArray){
 let cache;const state=startup({}),gpu=factory(get=>{cache=get;},ByteArray).create(fakeView(state),{checks:0});
 assert.equal(gpu.state().backend,'gpu');assert.equal(state.readbacks.length,0);state.uploads.length=0;
 return{state,gpu,cache:()=>cache(),context:{clearRect(){},drawImage(){}},canvas:state.canvases[0]};
}
function offsetView(values){const buffer=new Uint8Array(values.length+4).fill(233);buffer.set(values,2);return new Uint8Array(buffer.buffer,2,values.length);}
function exactUpload(upload,input){assert.equal(upload.offset,input.byteOffset);assert.equal(upload.length,input.byteLength);assert.deepEqual(upload.bytes,[...input]);}

test('consecutive moving sprite frames reuse the unpublished comparison table for the same depths',()=>{
 let arrays=0;
 const ByteArray=new Proxy(Uint8Array,{construct(target,args){if(args.length===1&&args[0]===6)arrays++;return Reflect.construct(target,args);}});
 const f=fixture(ByteArray);
 function draw(front,colour){
  const {motion}=sample(),layer=motion.patch.layers[0];
  layer.color[0]=colour;motion.patch.layers=[{...layer,z:front},{...layer,z:5}];
  f.state.uploads.length=0;assert.equal(f.gpu.motion(f.context,motion,1/3),true);
  assert.ok(f.state.uploads.some(u=>u.data===layer.color&&u.bytes[0]===colour));
  return f.state.uploads.find(u=>u.data.length===6)?.data;
 }
 try{
  const first=draw(2,21);assert.deepEqual([...first],[0,0,1,0,0,1]);
  assert.equal(draw(2,22),undefined);arrays=0;
  for(let i=0;i<4;i++)assert.equal(draw(2,30+i),undefined);
  const stableArrays=arrays,changed=draw(3,40);
  assert.deepEqual([...changed],[0,0,0,1,0,1]);assert.deepEqual([...first],[0,0,1,0,0,1]);
  assert.equal(draw(3,41),undefined);assert.deepEqual([...changed],[0,0,0,1,0,1]);
  assert.equal(stableArrays,0,'stable depth comparisons need no new byte array');
 }finally{f.gpu.dispose();}
});

test('GPU moving-depth storage starts with one row and grows for deeper native sprites',()=>{
 const f=fixture();
 try{
  for(const z of [17,255,256,511,65535,1]){
   const {motion}=sample();motion.patch.layers[0].z=z;motion.patch.owner[0]=z;
   f.state.uploads.length=0;assert.equal(f.gpu.motion(f.context,motion,1/3),true);
   const lut=f.state.uploads[2].bytes;
   assert.equal(lut[z],1);assert.equal(lut.reduce((sum,entry)=>sum+entry,0),1);
   assert.equal(lut.length,z<256?z+1:256*(1+(z>>8)));
  }
  assert.deepEqual(f.state.depthAllocations,[[256,1],[256,2],[256,256]]);
 }finally{f.gpu.dispose();}
});

test('steady-state motion checks a changed lookup before trusting it across publications',()=>{
 for(const reject of [true,false]){
  const f=fixture();
  function draw(z){
   const {motion}=sample();motion.patch.layers[0].z=z;motion.patch.owner[0]=z;
   return f.gpu.motion(f.context,motion,1/3);
  }
  try{
   assert.equal(draw(1),true);
   let attempts=0;
   f.state.rejectUpload=data=>{
    if(data instanceof Uint8Array&&data.length===5&&data[4]===1){attempts++;return reject;}
    return false;
   };
   const before=f.state.errorChecks;
   draw(4);const usable=draw(4);
   assert.equal(attempts,1);
   assert.equal(usable,!reject);
   assert.equal(f.state.errorChecks,before+1,'check the first changed lookup once');
   if(reject){assert.equal(f.gpu.state().reason,'error');continue;}
   assert.equal(draw(4),true);assert.equal(draw(4),true);
   assert.equal(f.state.errorChecks,before+1,'stable frames incur no further synchronous checks');
  }finally{f.gpu.dispose();}
 }
});

test('fresh motion frames reuse identical moving-depth tables and replace changed occluders',()=>{
 const f=fixture();
 function submit(middleMoving,highMoving,red,{high=3,reverse=false}={}){
  const {motion}=sample(),layer=motion.patch.layers[0];
  motion.patch.layers=[layer,{...layer,z:2,moving:middleMoving},{...layer,z:high,moving:highMoving}];
  if(reverse)motion.patch.layers.reverse();
  motion.patch.owner.set([1,2,3,0]);layer.color[0]=red;
  f.state.uploads.length=0;assert.equal(f.gpu.motion(f.context,motion,1/3),true);
  assert.ok(f.state.uploads.some(({data,bytes})=>data===layer.color&&bytes[0]===red),'fresh actor pixels reached the GPU');
  // Each frame has a base and owner followed by three RGB pairs and three masks.
  const ordinaryPlanes=2+3*3;
  return f.state.uploads.length===ordinaryPlanes?null:f.state.uploads[2].bytes;
 }
 try{
  assert.deepEqual(submit(false,true,11),[0,1,0,1]);
  assert.equal(submit(false,true,22),null);
  assert.deepEqual(submit(true,true,33),[0,1,1,1]);
  assert.deepEqual(submit(false,false,44),[0,1]);
  assert.deepEqual(submit(false,true,55),[0,1,0,1]);
  assert.equal(submit(false,true,66,{reverse:true}),null);
  assert.deepEqual(submit(false,true,77,{high:1}),[0,1]);
  const wide=new Array(512).fill(0);wide[1]=wide[256]=1;
  assert.deepEqual(submit(false,true,88,{high:256}),wide);
  assert.deepEqual(submit(false,true,99,{high:1}),[0,1]);
 }finally{f.gpu.dispose();}
});

test('motion uploads reuse all three canonical layer views with their exact offsets and bytes',()=>{
 const f=fixture(),{motion}=sample(),layer=motion.patch.layers[0];
 for(const key of ['color','under','mask'])layer[key]=offsetView(layer[key]);
 try{
  assert.equal(f.gpu.motion(f.context,motion,1/3),true);assert.equal(f.state.uploads.length,6);
  for(const [upload,input] of f.state.uploads.slice(3).map((upload,i)=>[upload,layer[['color','under','mask'][i]]])){exactUpload(upload,input);assert.equal(upload.data,input,'no replacement Uint8Array view per layer plane');}
  assert.equal(f.gpu.state().uploads,6);assert.equal(f.gpu.state().uploadBytes,33);
  for(const input of [layer.color,layer.under,layer.mask])assert.equal(new Uint8Array(input.buffer)[0],233);
 }finally{f.gpu.dispose();}
});

test('pose uploads reuse erase and pose views while keeping RGBA conversion separate',()=>{
 const f=fixture(),{poses}=sample(),pet=poses.pets[0],pose=pet.poses[0];
 pet.erase.native=offsetView(pet.erase.native);pet.erase.under=offsetView(pet.erase.under);pose.pixels=offsetView(pose.pixels);pose.mask=offsetView(pose.mask);
 try{
  assert.equal(f.gpu.poses(f.context,poses,1/3),true);assert.equal(f.state.uploads.length,5);
  for(const [i,input] of [pet.erase.native,pet.erase.under,pose.pixels,pose.mask].entries()){const upload=f.state.uploads[i+1];exactUpload(upload,input);assert.equal(upload.data,input,'no replacement Uint8Array view per pet plane');}
  assert.notEqual(f.state.uploads[0].data,poses.base);assert.deepEqual(f.state.uploads[0].bytes,[...poses.base]);assert.equal(f.gpu.state().uploadBytes,26);
 }finally{f.gpu.dispose();}
});

test('clamped, wider and subclass views retain canonical byte-wrapper conversion',()=>{
 const {bytes}=factory();class CustomBytes extends Uint8Array{}
 const buffer=Uint8Array.from([99,98,1,2,3,4,5,6,97,96]).buffer;
 for(const input of [new Uint8ClampedArray(buffer,2,4),new Uint16Array(buffer,2,2),new CustomBytes(buffer,2,4)]){
  const output=bytes(input);assert.notEqual(output,input);assert.equal(Object.getPrototypeOf(output),Uint8Array.prototype);
  assert.equal(output.buffer,buffer);assert.equal(output.byteOffset,2);assert.equal(output.byteLength,4);assert.deepEqual([...output],[1,2,3,4]);
 }
});

test('own metadata overrides retain original getter order and byte-range semantics',()=>{
 const {bytes}=factory(),input=Uint8Array.of(1,2,3),other=Uint8Array.of(90,20,30,40,91),reads=[];
 for(const [key,value] of [['buffer',other.buffer],['byteOffset',1],['byteLength',3]])Object.defineProperty(input,key,{get(){reads.push(key);return value;}});
 const output=bytes(input);assert.notEqual(output,input);assert.deepEqual(reads,['buffer','byteOffset','byteLength']);assert.deepEqual([...output],[20,30,40]);assert.equal(output.buffer,other.buffer);
 for(const [key,value,want] of [['buffer',other.buffer,[30,40,91]],['byteOffset',1,[233,1,2]],['byteLength',2,[1,2]]]){
  const one=offsetView([1,2,3]);let calls=0;Object.defineProperty(one,key,{get(){calls++;return value;}});
  const converted=bytes(one);assert.notEqual(converted,one);assert.equal(calls,1);assert.deepEqual([...converted],want,`independent ${key} override`);
 }
});

test('proxy metadata and throwing metadata remain on the original conversion boundary',()=>{
 const {bytes}=factory(),raw=offsetView([7,8,9]),reads=[];
 const proxy=new Proxy(raw,{get(target,key){reads.push(key);return Reflect.get(target,key,target);}});
 const output=bytes(proxy);assert.notEqual(output,proxy);assert.deepEqual([...output],[7,8,9]);assert.deepEqual(reads,['buffer','byteOffset','byteLength']);
 const failure=Error('metadata failed');Object.defineProperty(raw,'byteOffset',{get(){throw failure;}});
 assert.throws(()=>bytes(raw),error=>error===failure);
});

test('later phases keep upload-once caching and terminal disposal releases only backend roots',()=>{
 const f=fixture(),data=sample(),before=structuredClone(data);
 try{
  assert.equal(f.gpu.motion(f.context,data.motion,1/3),true);assert.equal(f.gpu.poses(f.context,data.poses,1/3),true);
  const count=f.state.uploads.length,counters=f.gpu.state();
  assert.equal(f.gpu.motion(f.context,data.motion,2/3),true);assert.equal(f.gpu.poses(f.context,data.poses,1),true);
  assert.equal(f.state.uploads.length,count);assert.equal(f.gpu.state().uploadBytes,counters.uploadBytes);
  assert.equal(f.cache().motion,data.motion);assert.equal(f.cache().poses,data.poses);
  const next=sample().motion;assert.equal(f.gpu.motion(f.context,next,1/3),true);assert.equal(f.cache().motion,next);assert.equal(f.state.uploads.length,count+5);
  f.gpu.dispose();assert.deepEqual(f.cache(),{motion:null,poses:null,at:null,poseAt:null});assert.deepEqual(data,before);
 }finally{f.gpu.dispose();}
});

test('transient context restoration uploads the same caller bytes again without mutating them',()=>{
 const f=fixture(),{motion}=sample(),before=structuredClone(motion);
 try{
  assert.equal(f.gpu.motion(f.context,motion,1/3),true);const first=f.state.uploads.map(upload=>upload.bytes);
  f.state.lost=true;assert.equal(f.gpu.motion(f.context,motion,2/3),false);assert.equal(f.cache().motion,motion);
  f.state.lost=false;startup(f.state);f.canvas.listeners.webglcontextrestored();assert.equal(f.gpu.state().backend,'gpu');f.state.uploads.length=0;
  assert.equal(f.gpu.motion(f.context,motion,1/3),true);assert.deepEqual(f.state.uploads.map(upload=>upload.bytes),first);assert.deepEqual(motion,before);
 }finally{f.gpu.dispose();}
});
