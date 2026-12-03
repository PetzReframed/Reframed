// General Options > Use GPU drawing (web/petz/browser-frame-gpu.js): the parts that need no WebGL. The drawing
// order it hands to the context is executed here in JavaScript, with the shaders' comparisons, and must
// give composeBrowserFrameMotion / composeBrowserFramePoses byte for byte; a recording stand-in for the
// context covers start-up, the picture checks, every way the backend steps aside and what the presenter
// then draws. The shaders themselves run in tests/petz/check_browser_gpu_drawing.py (software renderer).
// Also the option's default: the GPU detection (web/petz/browser-gpu-detection.js) with stand-in contexts, and the
// setting's three stored states (never chosen, on, off).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createBrowserFrameGpu,browserFrameGpuShelves,browserFrameGpuMotionDraws,browserFrameGpuPoseDraws,browserFrameGpuSample,BROWSER_FRAME_GPU_CHECKS} from '../../web/petz/browser-frame-gpu.js';
import {composeBrowserFrameMotion,composeBrowserFramePoses} from '../../web/petz/browser-frame-motion.js';
import {createBrowserFramePresenter} from '../../web/petz/browser-frame-presenter.js';
import {createBrowserGeneralOptionsExtension,createBrowserGpuDrawingSetting,BROWSER_GPU_DRAWING_CONTROL,BROWSER_GPU_DRAWING_KEY} from '../../web/petz/browser-general-options-extension.js';
import {detectBrowserGpu,browserGpuSoftwareRenderer} from '../../web/petz/browser-gpu-detection.js';
import {createBrowserRateOverlay} from '../../web/shared/browser-rate-overlay.js';
import {resetBrowserGame} from '../../web/petz/browser-game-reset.js';
import {createBrowserI18n} from '../../web/shared/browser-i18n.js';
import {gpuFixtureFrames,gpuFixtureBytes} from './browser-frame-gpu-fixture.js';

const read=name=>readFileSync(new URL('../../'+name,import.meta.url),'utf8');

// The LAYER and POSE fragment shaders, one pixel at a time, over the draw lists.
function drawnMotion({patch,base},phase,commands=browserFrameGpuMotionDraws(patch,phase)){
 const {width,height,owner,layers}=patch,out=new Uint8ClampedArray(base),moving=new Set(layers.filter(l=>l.moving).map(l=>l.z)),top=Math.max(0,...moving);
 for(const [i,draw,x,y] of commands){
  const l=layers[i],from=draw?l.color:l.under;
  for(let py=Math.max(0,y);py<Math.min(height,y+l.height);py++)for(let px=Math.max(0,x);px<Math.min(width,x+l.width);px++){
   const k=(py-y)*l.width+px-x,front=owner[py*width+px];
   if(!l.mask[k]||(draw===0?front!==l.z:front>l.z&&(front>top||!moving.has(front))))continue;
   out.set([from[k*3+2],from[k*3+1],from[k*3],255],(py*width+px)*4);
  }
 }
 return out;
}
function drawnPoses(data,phase){
 const {width,height,base}=data,out=new Uint8ClampedArray(base),visible=[];
 const equal=(i,bgr,j)=>out[i]===bgr[j+2]&&out[i+1]===bgr[j+1]&&out[i+2]===bgr[j];
 const quad=(x,y,w,h,pixel)=>{for(let py=Math.max(0,y);py<Math.min(height,y+h);py++)for(let px=Math.max(0,x);px<Math.min(width,x+w);px++)pixel(px,py,(py-y)*w+px-x,(py*width+px)*4);};
 const draws=browserFrameGpuPoseDraws(data,phase);
 // Peel the actual visible pixels from front to rear. Record whether ink from
 // this actor could be seen at each point before removing its native pixels.
 for(let n=draws.length-1;n>=0;n--){
  const [i]=draws[n];
  const e=data.pets[i].erase,ex=e.x-data.x,ey=e.y-data.y;
  const allowed=visible[i]=new Uint8Array(e.width*e.height);
  quad(ex,ey,e.width,e.height,(px,py,j,at)=>{
   const native=equal(at,e.native,j*3);
   allowed[j]=native||equal(at,e.under,j*3);
   if(native)out.set([e.under[j*3+2],e.under[j*3+1],e.under[j*3],255],at);
  });
 }
 for(const [i,k] of draws){
  const {erase:e,poses}=data.pets[i],p=poses[k],ex=e.x-data.x,ey=e.y-data.y;
  quad(p.x-data.x,p.y-data.y,p.width,p.height,(px,py,j,at)=>{
   if(!p.mask[j])return;const x=px-ex,y=py-ey;
   if(x>=0&&y>=0&&x<e.width&&y<e.height&&!visible[i][y*e.width+x])return;
   out.set([p.pixels[j*3+2],p.pixels[j*3+1],p.pixels[j*3],255],at);});
 }
 return out;
}

test('GPU pose reference reveals rear ink at its native pixel when the front pet moves away',()=>{
 const bgr=v=>Uint8Array.of(v,v,v),rgba=values=>Uint8ClampedArray.from(values.flatMap(v=>[v,v,v,255]));
 const pet=(under,ink,x,phaseInk)=>({erase:{x:1,y:0,width:1,height:1,native:bgr(ink),under:bgr(under)},
  poses:[{x,y:0,width:1,height:1,t:1/2,pixels:bgr(phaseInk),mask:Uint8Array.of(1)}]});
 const rear=pet(10,40,1,45),front=pet(40,80,2,85);
 const frame={x:0,y:0,width:3,height:1,base:rgba([10,80,10]),pets:[rear,front]};
 assert.deepEqual(drawnPoses(frame,1/2),rgba([10,45,85]));
 assert.deepEqual(drawnPoses({...frame,base:rgba([10,99,10])},1/2),rgba([10,99,85]));
 assert.deepEqual(drawnPoses({...frame,pets:[rear,{...front,poses:[]}]},1/2),frame.base);
});

test('GPU startup sample exposes rear ink and restores the neighbouring background at its checked phase',()=>{
 const {poses}=browserFrameGpuSample(),start=(30*poses.width+40)*4;
 const rgba=(...values)=>values.flatMap(v=>[v,v,v,255]);
 assert.deepEqual([...poses.base.subarray(start,start+8)],rgba(80,80),'the front native pet covers both rear pixels');
 const expected=rgba(45,10,85);
 assert.deepEqual([...drawnPoses(poses,1/3).subarray(start,start+12)],expected,'GPU reference at x=40..42, y=30');
 assert.deepEqual([...composeBrowserFramePoses(poses,1/3).subarray(start,start+12)],expected,'CPU compositor at the same checked phase');
});

test('shelves place rectangles left to right in rows within the limit',()=>{
 assert.deepEqual(browserFrameGpuShelves([],8),{at:[],width:0,height:0});
 assert.deepEqual(browserFrameGpuShelves([[3,2],[4,5],[2,1],[8,1],[1,1]],8),{at:[[0,0],[3,0],[0,5],[0,6],[0,7]],width:8,height:8});
 assert.equal(browserFrameGpuShelves([[9,1]],8),null,'wider than the limit');assert.equal(browserFrameGpuShelves([[1,9]],8),null);
 assert.equal(browserFrameGpuShelves([[8,5],[8,4]],8),null,'rows taller than the limit');
 const sizes=Array.from({length:40},(_,i)=>[1+i*7%13,1+i*5%11]),packed=browserFrameGpuShelves(sizes,64);
 for(const [i,[x,y]] of packed.at.entries()){
  const [w,h]=sizes[i];assert.ok(x>=0&&y>=0&&x+w<=packed.width&&y+h<=packed.height&&packed.width<=64&&packed.height<=64);
  for(const [j,[u,v]] of packed.at.entries())if(j<i)assert.ok(u+sizes[j][0]<=x||x+w<=u||v+sizes[j][1]<=y||y+h<=v,`rectangles ${j} and ${i} overlap`);
 }
});

test('the draw lists are the canvas compositions: every generated frame and the sample, at every phase',()=>{
 const frames=[...gpuFixtureFrames(20261111,180,640,480),...gpuFixtureFrames(7,60,96,64),browserFrameGpuSample()];let motions=0,poses=0,changed=0;
 for(const frame of frames)for(const phase of [0,1/3,1/2,2/3,1,1.5]){
  if(frame.motion){const want=composeBrowserFrameMotion(frame.motion.patch,frame.motion.base,phase);assert.deepEqual(drawnMotion(frame.motion,phase),want);motions++;if(phase<1&&want.some((v,i)=>v!==frame.motion.base[i]))changed++;}
  if(frame.poses){const want=composeBrowserFramePoses(frame.poses,phase);assert.deepEqual(drawnPoses(frame.poses,phase),want);poses++;if(phase<1&&want.some((v,i)=>v!==frame.poses.base[i]))changed++;}
 }
 assert.ok(motions>1000&&poses>800&&changed>700,`${motions} motion and ${poses} pose compositions, ${changed} of them changing pixels`);
 // Phase 1 is the published frame: no draws after the base. Static layers and pets without a pose draw nothing.
 const {motion,poses:posed}=browserFrameGpuSample();
 assert.deepEqual(browserFrameGpuMotionDraws(motion.patch,1),[]);assert.deepEqual(browserFrameGpuPoseDraws(posed,1),[]);
 assert.deepEqual(browserFrameGpuMotionDraws(motion.patch,1/3).map(([i,draw])=>[i,draw]),[[2,0],[0,0],[1,0],[1,1],[0,1],[2,1]],'underlays back to front, then layers front to back; the static layer is left out');
 assert.deepEqual(browserFrameGpuPoseDraws(posed,2/3),[[0,1]],'the second pet has no pose at 2/3');
 assert.ok(gpuFixtureBytes(frames[0])>0);
});

test('GPU motion traverses native paint order without sorting on each intermediate frame',()=>{
 const {motion}=browserFrameGpuSample();
 // The native capture appends visible layers in increasing z. Exercise the
 // same art in that order, and a separate equal-depth legacy packet below.
 const layers=[...motion.patch.layers].sort((a,b)=>a.z-b.z);
 const patch={...motion.patch,layers},sort=Array.prototype.sort;
 let sorts=0;
 Array.prototype.sort=function(...args){
  if(this.length&&layers.includes(this[0]?.[0]))sorts++;
  return sort.apply(this,args);
 };
 try{
  for(const phase of [1/3,2/3,1]){
   assert.deepEqual(drawnMotion({...motion,patch},phase),composeBrowserFrameMotion(patch,motion.base,phase));
  }
 }finally{Array.prototype.sort=sort;}
 assert.equal(sorts,0);
 const pair=layers.filter(l=>l.moving).slice(0,2).map(l=>({...l,z:1}));
 assert.deepEqual(browserFrameGpuMotionDraws({layers:pair},0.5).map(d=>d.slice(0,2)),[[0,0],[1,0],[0,1],[1,1]]);
});
// A WebGL2 context that records calls. readPixels and the 2D canvases' getImageData answer from state.
function fakeView(state={}){
 Object.assign(state,{gl:state.gl,error:0,lost:false,canvases:[],calls:[],readbacks:[],images:[],...state});
 const constants=new Map(),constant=name=>{if(!constants.has(name))constants.set(name,0x9000+constants.size);return constants.get(name);};
 const context=canvas=>new Proxy({},{get(_,key){
  if(key==='drawingBufferWidth')return canvas.width;if(key==='drawingBufferHeight')return canvas.height;
  if(typeof key!=='string')return undefined;
  if(/^[A-Z][A-Z0-9_]*$/.test(key))return key==='NO_ERROR'?0:constant(key);
  if(key==='getParameter')return p=>p===constant('MAX_VIEWPORT_DIMS')?[4096,4096]:p===constant('RENDERER')?state.renderer??'Test renderer':4096;
  if(key==='getExtension')return name=>name==='WEBGL_lose_context'?{loseContext(){state.lost=true;}}:null;
  if(key==='getProgramParameter')return (_,p)=>p===constant('LINK_STATUS')?state.link!==false:p===constant('ACTIVE_UNIFORMS')?(state.uniformNames?.length??0):0;
  if(key==='getActiveUniform')return (_,i)=>({name:state.uniformNames[i]});
  if(key==='getUniformLocation')return (_,name)=>name;
  if(key==='getError')return ()=>state.error;
  if(key==='isContextLost')return ()=>state.lost;
  if(key==='readPixels')return (x,y,w,h,f,t,out)=>{state.calls.push('readPixels');state.readTargets?.push(out);const pixels=state.readbacks.length?state.readbacks.shift():state.render?.(w,h);if(pixels)out.set(pixels);};
  if(['createProgram','createShader','createTexture'].includes(key))return ()=>({});
  return (...args)=>{state.calls.push(key);if(state.throwing===key)throw Error('injected '+key);
   if(state.arguments)state.arguments.push(key==='uniform4iv'?[key,args[0],Array.from(args[1])]:[key,...args]);
  };
 }});
 const createElement=()=>{
  const listeners={},canvas={width:300,height:150,listeners,addEventListener:(type,fn)=>{listeners[type]=fn;},removeEventListener:(type,fn)=>{if(listeners[type]===fn)delete listeners[type];},
   getContext(kind){if(kind==='webgl2'){if(state.gl===null)return null;if(state.gl==='throw')throw Error('no context');return canvas.gl??=context(canvas);}
    return canvas.context??={canvas,clearRect(){},drawImage(){},getImageData:()=>({data:state.images.shift()})};}};
  state.canvases.push(canvas);return canvas;
 };
 return {document:{createElement}};
}
const flipped=(pixels,width,height)=>{const out=new Uint8Array(pixels.length);for(let y=0;y<height;y++)out.set(pixels.subarray((height-1-y)*width*4,(height-y)*width*4),y*width*4);return out;};
// What a correct context shows for the start-up check: the sample at three compositions.
function startup(state){
 const {motion,poses}=browserFrameGpuSample(),{width,height}=motion.patch,wants=[composeBrowserFrameMotion(motion.patch,motion.base,1/3),composeBrowserFramePoses(poses,1/3),composeBrowserFrameMotion(motion.patch,motion.base,1)];
 state.readbacks=wants.map(want=>flipped(want,width,height));state.images=wants.slice();return state;
}
const visible=()=>{const calls=[];return {calls,context:{clearRect:(...a)=>calls.push(['clearRect',...a]),drawImage:(...a)=>calls.push(['drawImage',...a]),putImageData:(image,x,y)=>calls.push(['putImageData',image,x,y])}};};
const frame=gpuFixtureFrames(5,12,320,240).find(f=>f.motion?.patch.layers.filter(l=>l.moving).length>1&&f.poses?.pets.some(p=>p.poses.length));

test('WebGL compositor grows only the drawing-buffer dimension required by a publication',()=>{
 const state=startup({}),gpu=createBrowserFrameGpu(fakeView(state),{checks:0}),canvas=state.canvases[0],v=visible(),resizes=[];
 try{
  for(const key of ['width','height']){
   let value=canvas[key];
   Object.defineProperty(canvas,key,{get:()=>value,set(next){resizes.push([key,next]);value=next;}});
  }
  for(const axis of ['width','height']){
   const width=canvas.width+(axis==='width'?1:0),height=canvas.height+(axis==='height'?1:0);
   const motion={base:new Uint8ClampedArray(width*height*4),patch:{...frame.motion.patch,x:4,y:7,width,height,owner:new Uint16Array(width*height)}};
   resizes.length=0;assert.equal(gpu.motion(v.context,motion,1),true);
   assert.deepEqual(resizes,[[axis,Math.ceil((axis==='width'?width:height)/64)*64]]);
   assert.deepEqual(v.calls.at(-1),['drawImage',canvas,0,canvas.height-height,width,height,4,7,width,height]);
  }
 }finally{gpu.dispose();}
});

test('start-up composes the sample, compares it twice and reports the GPU backend with clean counters',()=>{
 const state=startup({}),gpu=createBrowserFrameGpu(fakeView(state));
 assert.deepEqual(gpu.state(),{backend:'gpu',reason:null,renderer:'Test renderer',software:false,motion:0,poses:0,fallbacks:0,checked:0,draws:0,uploads:0,uploadBytes:0,copiedPixels:0});
 assert.equal(state.calls.filter(c=>c==='readPixels').length,3);assert.deepEqual([state.readbacks.length,state.images.length],[0,0],'the context and three 2D canvases were read');
 assert.equal(state.canvases.length,4);assert.ok(state.canvases[0].listeners.webglcontextlost&&state.canvases[0].listeners.webglcontextrestored);
 assert.ok(state.calls.includes('disable')&&state.calls.includes('texSubImage2D')&&state.calls.includes('drawArrays'));
 for(const renderer of ['ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)','Mesa llvmpipe (LLVM 15)','Microsoft Basic Render Driver'])assert.equal(createBrowserFrameGpu(fakeView(startup({renderer}))).state().software,true,renderer);
 assert.equal(BROWSER_FRAME_GPU_CHECKS,32);
});

test('a frame is uploaded once and each phase is drawn and copied over the same rectangle of the visible canvas',()=>{
 const state=startup({}),gpu=createBrowserFrameGpu(fakeView(state),{checks:0}),v=visible(),{patch}=frame.motion,canvas=state.canvases[0],moving=patch.layers.filter(l=>l.moving).length;
 state.calls.length=0;assert.equal(gpu.motion(v.context,frame.motion,1/3),true);
 assert.deepEqual(v.calls,[['clearRect',patch.x,patch.y,patch.width,patch.height],['drawImage',canvas,0,canvas.height-patch.height,patch.width,patch.height,patch.x,patch.y,patch.width,patch.height]]);
 assert.ok(canvas.width>=patch.width&&canvas.height>=patch.height);
 const depthBytes=1+Math.max(...patch.layers.filter(l=>l.moving).map(l=>l.z));
 const bytes=patch.width*patch.height*6+depthBytes+patch.layers.reduce((n,l)=>n+l.width*l.height*7,0);
 assert.deepEqual(gpu.state(),{...gpu.state(),motion:1,poses:0,checked:0,draws:1+2*moving,uploads:3+3*patch.layers.length,uploadBytes:bytes,copiedPixels:patch.width*patch.height});
 assert.equal(state.calls.filter(c=>c==='readPixels').length,0,'no comparison beyond the configured number');
 assert.equal(gpu.motion(v.context,frame.motion,2/3),true);assert.equal(gpu.motion(v.context,frame.motion,1),true);
 assert.deepEqual(gpu.state(),{...gpu.state(),motion:3,draws:2*(1+2*moving)+1,uploads:3+3*patch.layers.length,uploadBytes:bytes},'later phases upload nothing; phase 1 is the base alone');
 const data=frame.poses,before=gpu.state(),drawn=browserFrameGpuPoseDraws(data,1/3).length;assert.equal(gpu.poses(v.context,data,1/3),true);
 assert.deepEqual(v.calls.at(-1),['drawImage',canvas,0,canvas.height-data.height,data.width,data.height,data.x,data.y,data.width,data.height]);
 const after=gpu.state();assert.deepEqual([after.poses,after.draws-before.draws,after.uploads-before.uploads],[1,1+2*drawn,1+data.pets.reduce((n,pet)=>n+2+2*pet.poses.length,0)]);
 assert.equal(after.uploadBytes-before.uploadBytes,data.width*data.height*4+data.pets.reduce((n,pet)=>n+pet.erase.width*pet.erase.height*6+pet.poses.reduce((m,p)=>m+p.width*p.height*4,0),0));
 // Another frame replaces the uploaded one.
 const other=gpuFixtureFrames(9,3,320,240).find(f=>f.motion);assert.equal(gpu.motion(v.context,other.motion,1),true);assert.ok(gpu.state().uploads>after.uploads);
});

test('GPU motion writes the mode once per erase and ink pass for four moving actors',()=>{
 const state=startup({arguments:[],uniformNames:['uDraw','uZ','uRect']});
 const gpu=createBrowserFrameGpu(fakeView(state),{checks:0}),context=visible().context;
 const layers=[0,1,2,3].map(i=>({left:i,top:0,width:1,height:1,z:i+1,moving:true,dx:2,dy:0,mask:Uint8Array.of(1),
  color:new Uint8Array(3).fill(20+i),under:new Uint8Array(3).fill(10)}));
 const rgba=values=>Uint8ClampedArray.from(values.flatMap(v=>[v,v,v,255]));
 for(const order of [layers,[layers[2],layers[0],layers[3],layers[1]]]){
  const base=rgba([20,21,22,23,10]),patch={x:0,y:0,width:5,height:1,owner:Uint16Array.of(1,2,3,4,0),layers:order};
  const motion={patch,base};
  for(const t of [1/3,2/3,1]){
   state.arguments.length=0;assert.ok(gpu.motion(context,motion,t));
   let mode,z,rect;const writes=[],draws=[];
   for(const [name,key,...args] of state.arguments){
    if(name==='uniform1i'&&key==='uDraw'){mode=args[0];writes.push(mode);}
    if(name==='uniform1ui'&&key==='uZ')z=args[0];
    if(name==='uniform4i'&&key==='uRect')rect=args;
    if(name==='drawArrays')draws.push([mode,z,rect]);
   }
   const expected=t===1?[]:[...[3,2,1,0].map(i=>[0,i+1,[i,0,1,1]]),...[0,1,2,3].map(i=>[1,i+1,[i+1,0,1,1]])];
   assert.deepEqual(draws.slice(1),expected);
   const pixels=t===1?base:rgba([10,20,21,22,23]);
   assert.deepEqual(drawnMotion(motion,t),pixels);assert.deepEqual(composeBrowserFrameMotion(patch,base,t),pixels);
   assert.deepEqual(writes,t===1?[]:[0,1]);
  }
 }
 gpu.dispose();
});

test('GPU motion skips underlay quads fully covered by the same phase ink',()=>{
 const state=startup({arguments:[],uniformNames:['uDraw','uZ','uRect']});
 const gpu=createBrowserFrameGpu(fakeView(state),{checks:0}),context=visible().context;
 const rgba=values=>Uint8ClampedArray.from(values.flatMap(v=>[v,v,v,255]));
 const layers=[1,-1,3].map((dx,i)=>({z:i+1,left:i,top:0,width:1,height:1,dx,dy:0,moving:true,
  mask:Uint8Array.of(1),color:new Uint8Array(3).fill(20+i),under:new Uint8Array(3).fill(10)}));
 const patch={x:0,y:0,width:4,height:1,owner:Uint16Array.of(1,2,3,0),layers},motion={patch,base:rgba([20,21,22,10])};
 try{
  const draws=(t,packet=motion)=>{
   state.arguments.length=0;assert.ok(gpu.motion(context,packet,t));
   let mode,z,rect;const result=[];
   for(const [op,key,...args] of state.arguments){
    if(op==='uniform1i'&&key==='uDraw')mode=args[0];
    if(op==='uniform1ui'&&key==='uZ')z=args[0];
    if(op==='uniform4i'&&key==='uRect')rect=args;
    if(op==='drawArrays')result.push([mode,z,rect]);
   }
   return result.slice(1);
  };
  assert.equal(draws(1/3).length,6);
  assert.deepEqual(drawnMotion(motion,2/3),rgba([20,21,10,22]));
  assert.deepEqual(composeBrowserFrameMotion(patch,motion.base,2/3),rgba([20,21,10,22]));
  assert.deepEqual(draws(2/3),[[0,3,[2,0,1,1]],[1,1,[0,0,1,1]],[1,2,[1,0,1,1]],[1,3,[3,0,1,1]]]);
  // A custom width can vary between shader passes. It must still be read
  // once at each draw and neither of those draws can be discarded.
  let reads=0;Object.defineProperty(layers[0],'width',{get(){return ++reads===1?2:1;}});
  const custom=draws(2/3);
  assert.equal(reads,2);assert.deepEqual(custom.filter(d=>d[1]===1),[[0,1,[0,0,2,1]],[1,1,[0,0,1,1]]]);
  const overlap={base:rgba([20,21,10,10]),patch:{...patch,owner:Uint16Array.of(1,2,0,0),layers:[
   {...layers[0],left:0,width:3,mask:Uint8Array.of(1,1,0),color:new Uint8Array(9).fill(20),under:new Uint8Array(9).fill(10)},
   {...layers[1],left:1,dx:3,under:new Uint8Array(3).fill(20)}]}};
  const actual=draws(2/3,overlap).map(([mode,z,[x,y]])=>[z-1,mode,x,y]);
  assert.deepEqual(actual,[[1,0,1,0],[0,1,0,0],[1,1,2,0]]);
  assert.deepEqual(drawnMotion(overlap,2/3,actual),rgba([20,20,21,10]));
  assert.deepEqual(drawnMotion(overlap,2/3,actual),composeBrowserFrameMotion(overlap.patch,overlap.base,2/3));
 }finally{gpu.dispose();}
});
test('endpoint-only motion replaces the previous base and defers its own layer planes until interpolation',()=>{
 const state=startup({arguments:[]}),gpu=createBrowserFrameGpu(fakeView(state),{checks:0}),ctx=visible().context;
 const first=frame.motion,second={base:first.base.slice(),patch:{...first.patch,owner:first.patch.owner.slice(),
  layers:first.patch.layers.map(l=>({...l,color:l.color.slice(),under:l.under.slice(),mask:l.mask.slice()}))}};
 second.base[0]^=255;
 function uploads(motion,phase){
  state.arguments.length=0;assert.equal(gpu.motion(ctx,motion,phase),true);
  return state.arguments.filter(a=>a[0]==='texSubImage2D').map(a=>a.at(-1).buffer);
 }
 assert.ok(uploads(first,1/3).includes(first.patch.owner.buffer));
 assert.deepEqual(uploads(second,1),[second.base.buffer]);
 assert.deepEqual(uploads(second,1),[]);
 const deferred=uploads(second,2/3),layers=second.patch.layers;
 // The endpoint changed the base. Both frames use the same resident moving-depth lookup.
 const layerPlanes=[second.patch.owner.buffer,...layers.flatMap(l=>[l.color.buffer,l.under.buffer]),...layers.map(l=>l.mask.buffer)];
 assert.deepEqual(deferred,layerPlanes);
 assert.deepEqual(uploads(second,1/3),[]);
 assert.deepEqual(uploads(first,1),[first.base.buffer]);
 const restored=uploads(second,1/3);
 assert.deepEqual(restored,[second.base.buffer,...layerPlanes]);
 gpu.dispose();
});

test('native motion endpoints admit atlas planes without allocating coordinate pairs',()=>{
 const state=startup({arguments:[]}),gpu=createBrowserFrameGpu(fakeView(state),{checks:0}),ctx=visible().context;
 const motion={...frame.motion},layers=motion.patch.layers;
 function present(phase){
  let pairs=0,flatCoordinates=0;const push=Array.prototype.push;state.arguments.length=0;
  try{
   Array.prototype.push=function(...items){
    const slot=items[0];
    if(items.length===1&&Array.isArray(slot)&&slot.length===2&&Number.isInteger(slot[0])&&Number.isInteger(slot[1]))pairs++;
    if(items.length===2&&Number.isInteger(items[0])&&Number.isInteger(items[1]))flatCoordinates+=2;
    return Reflect.apply(push,this,items);
   };
   assert.equal(gpu.motion(ctx,motion,phase),true);
  }finally{Array.prototype.push=push;}
  return {pairs,flatCoordinates};
 }
 try{
  assert.deepEqual(present(1),{pairs:0,flatCoordinates:0});
  const uploads=()=>state.arguments.filter(a=>a[0]==='texSubImage2D').map(a=>a.at(-1).buffer);
  assert.deepEqual(uploads(),[motion.base.buffer]);
  assert.deepEqual(present(1/3),{pairs:3*layers.length,flatCoordinates:0});
  for(const l of layers)for(const bytes of [l.color,l.under,l.mask])assert.ok(uploads().includes(bytes.buffer));
 }finally{gpu.dispose();}
});

test('GPU restores both native pet rectangles before issuing either intermediate draw',()=>{
 const state=startup({arguments:[],uniformNames:['uPeelCount']}),gpu=createBrowserFrameGpu(fakeView(state),{checks:0});
 const pets=[0,2].map(x=>({erase:{x,y:0,width:1,height:1,native:Uint8Array.of(40,40,40),under:Uint8Array.of(10,10,10)},
  poses:[{x:1,y:0,width:1,height:1,t:1/2,pixels:Uint8Array.of(40,40,40),mask:Uint8Array.of(1)}]}));
 state.arguments.length=0;
 assert.equal(gpu.poses(visible().context,{x:0,y:0,width:3,height:1,base:new Uint8ClampedArray(12),pets},1/2),true);
 const rectangles=[];let rect;
 for(const [name,,...args] of state.arguments){
  if(name==='uniform4i')rect=args;
  if(name==='drawArrays')rectangles.push(rect);
 }
 assert.deepEqual(rectangles,[[0,0,3,1],[2,0,1,1],[0,0,1,1],[1,0,1,1],[1,0,1,1]]);
 assert.ok(!state.arguments.some(([name])=>name==='uniform4iv'),'disjoint native rectangles need no peel array uploads');
 assert.deepEqual(state.arguments.filter(([name,location])=>name==='uniform1i'&&location==='uPeelCount').map(call=>call[2]),[0],
  'the same zero count covers both pets in both passes');
});

test('overlapping GPU pet pairs reuse the rear stack without a map insertion',t=>{
 const state=startup({arguments:[],uniformNames:['uPeelCount','uPeelRect[0]']});
 const gpu=createBrowserFrameGpu(fakeView(state),{checks:0});
 const pets=[0,1,2].map(i=>({
  erase:{x:0,y:0,width:1,height:1,native:Uint8Array.of(i,0,0),under:Uint8Array.of(0,0,0)},
  poses:[{x:0,y:0,width:1,height:1,t:1/2,pixels:Uint8Array.of(i,0,0),mask:Uint8Array.of(1)}]
 }));
 const set=Map.prototype.set;
 let insertions=0;
 t.mock.method(Map.prototype,'set',function(key,value){
  if(Array.isArray(value?.rects)&&Array.isArray(value?.offsets))insertions++;
  return set.call(this,key,value);
 });
 try{
  for(const count of [2,3]){
   state.arguments.length=0;insertions=0;
   const data={x:0,y:0,width:1,height:1,base:new Uint8ClampedArray(4),pets:pets.slice(0,count)};
   assert.equal(gpu.poses(visible().context,data,1/2),true);
   const uniforms=state.arguments.filter(([op,location])=>op==='uniform1i'&&location==='uPeelCount');
   assert.deepEqual(uniforms.map(call=>call[2]),count===2?[0,1,0]:[0,1,2,1,0]);
   assert.equal(insertions,count===2?0:1);
  }
 }finally{gpu.dispose();}
});

test('nested GPU pet erasures replay higher native rectangles from front to rear',()=>{
 const uniformNames=['uRect','uDraw','uEraseAt','uPeelCount','uPeelRect[0]','uPeelAt[0]'];
 const state=startup({arguments:[],uniformNames}),gpu=createBrowserFrameGpu(fakeView(state),{checks:0});
 const x=5,y=3;
 const pets=[[1,3],[1,2],[2,1]].map(([left,width],i)=>({
  erase:{x:x+left,y,width,height:1,native:new Uint8Array(width*3).fill(20+i),under:new Uint8Array(width*3).fill(10+i)},
  poses:[{x:x+2,y,width:1,height:1,t:1/2,pixels:new Uint8Array(3).fill(30+i),mask:Uint8Array.of(1)}]
 }));
 state.arguments.length=0;
 assert.equal(gpu.poses(visible().context,{x,y,width:4,height:1,base:new Uint8ClampedArray(16),pets},1/2),true);
 const uniforms=new Map(),operations=[];
 for(const [name,location,...args] of state.arguments){
  if(name==='uniform1i')uniforms.set(location,args[0]);
  if(name==='uniform4i')uniforms.set(location,args);
  if(name==='uniform4iv')uniforms.set(location,args[0]);
  if(name==='drawArrays'){
   const count=uniforms.get('uPeelCount')??0;
   operations.push([uniforms.get('uDraw'),uniforms.get('uRect'),count,
    (uniforms.get('uPeelRect[0]')??[]).slice(0,4*count),(uniforms.get('uPeelAt[0]')??[]).slice(0,4*count)]);
  }
 }
 const front=[2,0,1,1],middle=[1,0,2,1],rear=[1,0,3,1],ink=[2,0,1,1];
 // The erase pairs occupy 6, 4 and 2 texels before the single-pixel poses.
 // Check which source bytes the uniforms address, including both planes.
 const uploads=state.arguments.filter(a=>a[0]==='texSubImage2D');
 function eraseSlots(pet){
  return [pet.erase.native,pet.erase.under].flatMap(bytes=>{
   const upload=uploads.find(a=>a.at(-1).buffer===bytes.buffer);
   assert.ok(upload);return upload.slice(3,5);
  });
 }
 const frontAt=eraseSlots(pets[2]),middleAt=eraseSlots(pets[1]),rearAt=eraseSlots(pets[0]);
 assert.deepEqual([rearAt,middleAt,frontAt],[[0,0,3,0],[6,0,8,0],[10,0,11,0]]);
 assert.deepEqual(state.arguments.filter(([op,id])=>op==='uniform4i'&&id==='uEraseAt').map(call=>call.slice(2)),
  [frontAt,middleAt,rearAt,rearAt,middleAt,frontAt],'each draw receives both atlas coordinates in one uniform');
 assert.deepEqual(state.arguments.filter(([name,location])=>name==='uniform1i'&&location==='uPeelCount').map(call=>call[2]),[0,1,2,1,0]);
 for(const [location,one,two] of [['uPeelRect[0]',front,[...front,...middle]],['uPeelAt[0]',frontAt,[...frontAt,...middleAt]]]){
  assert.deepEqual(state.arguments.filter(([name,id])=>name==='uniform4iv'&&id===location).map(call=>call[2]),[one,two,one],
   'the rear pet reuses its erase uniforms for the first ink draw');
 }
 assert.deepEqual(operations.slice(1),[
  [0,front,0,[],[]],[0,middle,1,front,frontAt],[0,rear,2,[...front,...middle],[...frontAt,...middleAt]],
  [1,ink,2,[...front,...middle],[...frontAt,...middleAt]],[1,ink,1,front,frontAt],[1,ink,0,[],[]]
 ]);
});

test('overlapping GPU pets resolve each phase once including an inactive pet',()=>{
 const state=startup({arguments:[],uniformNames:['uPeelCount']}),gpu=createBrowserFrameGpu(fakeView(state),{checks:0});
 const scans=[0,0,0,0],pets=scans.map((_,index)=>({
  erase:{x:0,y:0,width:1,height:1,native:Uint8Array.of(index,0,0),under:Uint8Array.of(0,0,0)},
  poses:[{x:0,y:0,width:1,height:1,get t(){scans[index]++;return index===2?2/3:1/3;},
   pixels:Uint8Array.of(index,0,0),mask:Uint8Array.of(1)}]
 }));
 try{
  state.arguments.length=0;
  assert.equal(gpu.poses(visible().context,{x:0,y:0,width:1,height:1,base:new Uint8ClampedArray(4),pets},1/3),true);
  assert.deepEqual(scans,[1,1,1,1]);
  const counts=state.arguments.filter(([name,location])=>name==='uniform1i'&&location==='uPeelCount');
  assert.deepEqual(counts.map(call=>call[2]),[0,1,2,1,0]);
 }finally{gpu.dispose();}
});

test('nine higher pet erasures fall back for one phase and eight still draw on the GPU',()=>{
 const state=startup({}),gpu=createBrowserFrameGpu(fakeView(state),{checks:0}),v=visible();
 const rgb=v=>Uint8Array.of(v,v,v);
 const pets=Array.from({length:10},(_,i)=>{
  const pose={x:0,y:0,width:1,height:1,pixels:rgb(41+i),mask:Uint8Array.of(1)};
  return {erase:{x:0,y:0,width:1,height:1,native:rgb(11+i),under:rgb(10+i)},
   poses:(i===9?[1/3]:[1/3,2/3]).map(t=>({...pose,t}))};
 });
 const frame={x:0,y:0,width:1,height:1,base:Uint8ClampedArray.of(20,20,20,255),pets};
 assert.equal(gpu.poses(v.context,frame,1/3),false);
 assert.equal(gpu.state().backend,'gpu');assert.equal(gpu.state().fallbacks,1);
 assert.deepEqual(v.calls,[],'a rejected phase never copies a partial result to the visible canvas');
 assert.equal(gpu.poses(v.context,frame,2/3),true);
 assert.equal(gpu.state().backend,'gpu');assert.equal(gpu.state().fallbacks,1);assert.equal(gpu.state().poses,1);
 assert.equal(v.calls.filter(([name])=>name==='drawImage').length,1);
});

test('GPU verification reuses equal-sized readback storage and detects an unwritten repeat',()=>{
 const state=startup({readTargets:[]}),gpu=createBrowserFrameGpu(fakeView(state),{checks:3}),v=visible();
 assert.equal(new Set(state.readTargets).size,1);
 const {patch,base}=frame.motion;
 state.render=(w,h)=>flipped(composeBrowserFrameMotion(patch,base,1/3),w,h);
 assert.equal(gpu.motion(v.context,frame.motion,1/3),true);
 state.render=()=>null;
 assert.equal(gpu.motion(v.context,frame.motion,1/3),false);
 assert.equal(state.readTargets.length,5);
 assert.strictEqual(state.readTargets[3],state.readTargets[4]);
 assert.equal(gpu.state().reason,'check');
 assert.equal(v.calls.filter(([name])=>name==='drawImage').length,1);
});

test('the first compositions are compared with the canvas path; a difference stops GPU drawing for good',()=>{
 const changes=[],state=startup({}),gpu=createBrowserFrameGpu(fakeView(state),{checks:2,onChange:()=>changes.push(gpu.state().reason)}),v=visible(),{patch,base}=frame.motion;
 state.render=(w,h)=>flipped(composeBrowserFrameMotion(patch,base,state.phase),w,h);
 for(const phase of [1/3,2/3,1]){state.phase=phase;assert.equal(gpu.motion(v.context,frame.motion,phase),true);}
 assert.equal(gpu.state().checked,2);assert.equal(state.calls.filter(c=>c==='readPixels').length,5,'three at start-up, then two');
 const wrong=startup({}),second=createBrowserFrameGpu(fakeView(wrong),{onChange:()=>changes.push(second.state().reason)}),shown=visible();
 wrong.render=(w,h)=>{const pixels=flipped(composeBrowserFrameMotion(patch,base,1/3),w,h);pixels[pixels.length>>1]^=1;return pixels;};
 assert.equal(second.motion(shown.context,frame.motion,1/3),false);assert.deepEqual(shown.calls,[],'nothing reached the visible canvas');
 assert.deepEqual(second.state(),{...second.state(),backend:'canvas',reason:'check',motion:0});assert.equal(wrong.lost,true,'the context is released');assert.deepEqual(changes,['check']);
 assert.equal(second.motion(shown.context,frame.motion,1/3),false);assert.deepEqual(changes,['check']);
 // A wrong start-up picture, in the context or after the copy to a 2D canvas.
 for(const spoil of [s=>{s.readbacks[1][5]^=1;},s=>{s.images[2]=s.images[2].slice();s.images[2][9]^=1;}]){const s=startup({});spoil(s);const spoiled=createBrowserFrameGpu(fakeView(s)).state();assert.deepEqual([spoiled.backend,spoiled.reason,s.lost],['canvas','check',true]);}
});

test('without a context, after an error or a throw, the phase is left to the canvas path',()=>{
 for(const gl of [null,'throw']){const gpu=createBrowserFrameGpu(fakeView({gl}));assert.deepEqual([gpu.state().backend,gpu.state().reason,gpu.state().renderer],['canvas','unavailable',null]);assert.equal(gpu.motion(visible().context,frame.motion,1/3),false);assert.equal(gpu.poses(visible().context,frame.poses,1/3),false);}
 assert.deepEqual(createBrowserFrameGpu(fakeView(startup({link:false}))).state().reason,'error','a program that does not link');
 assert.equal(createBrowserFrameGpu(fakeView(startup({error:0x502}))).state().reason,'error','a WebGL error at start-up');
 const state=startup({}),changes=[],gpu=createBrowserFrameGpu(fakeView(state),{checks:0,onChange:()=>changes.push(gpu.state().reason)}),v=visible();
 assert.equal(gpu.motion(v.context,frame.motion,1/3),true);
 // Errors are read after an allocation: the next larger frame finds this one.
 state.error=0x505;assert.equal(gpu.motion(v.context,frame.motion,2/3),true,'no allocation, no error read');
 const large={patch:{x:0,y:0,width:900,height:700,owner:new Uint16Array(630000),layers:[]},base:new Uint8ClampedArray(2520000)},calls=v.calls.length;
 assert.equal(gpu.motion(v.context,large,1/3),false);assert.equal(v.calls.length,calls);assert.deepEqual([gpu.state().backend,gpu.state().reason,state.lost],['canvas','error',true]);assert.deepEqual(changes,['error']);
 const thrown=startup({}),third=createBrowserFrameGpu(fakeView(thrown),{checks:0});thrown.throwing='drawArrays';
 assert.doesNotThrow(()=>assert.equal(third.poses(visible().context,frame.poses,1/3),false));assert.equal(third.state().reason,'error');
});

test('a lost context steps aside until it is restored; frames beyond the limits and malformed frames fall back one at a time',()=>{
 const state=startup({}),changes=[],gpu=createBrowserFrameGpu(fakeView(state),{checks:0,onChange:()=>changes.push(gpu.state().backend)}),v=visible(),canvas=state.canvases[0];
 assert.equal(gpu.motion(v.context,frame.motion,1/3),true);
 let prevented=0;state.lost=true;assert.equal(gpu.motion(v.context,frame.motion,2/3),false,'noticed before the event');assert.deepEqual([gpu.state().backend,gpu.state().reason],['canvas','lost']);
 canvas.listeners.webglcontextlost({preventDefault:()=>prevented++});assert.equal(prevented,1,'so that the browser may restore it');assert.deepEqual(changes,['canvas']);
 state.lost=false;startup(state);canvas.listeners.webglcontextrestored();assert.deepEqual([gpu.state().backend,gpu.state().reason,changes],['gpu',null,['canvas','gpu']]);
 const uploads=gpu.state().uploads;assert.equal(gpu.motion(v.context,frame.motion,2/3),true);assert.ok(gpu.state().uploads>uploads,'the frame is uploaded again to the new context');
 // Lost during the copy: reported as not drawn, so the canvas path draws the phase.
 const during=visible();during.context.drawImage=()=>{state.lost=true;};assert.equal(gpu.motion(during.context,frame.motion,1),false);assert.equal(gpu.state().reason,'lost');
 state.lost=false;startup(state);state.readbacks[0][0]^=1;canvas.listeners.webglcontextrestored();assert.deepEqual([gpu.state().backend,gpu.state().reason],['canvas','check'],'a restored context is checked again');
 canvas.listeners.webglcontextrestored?.();assert.equal(gpu.state().backend,'canvas');
 const limits=startup({}),second=createBrowserFrameGpu(fakeView(limits),{checks:0}),wide={patch:{x:0,y:0,width:4097,height:1,owner:new Uint16Array(4097),layers:[]},base:new Uint8ClampedArray(4097*4)};
 assert.equal(second.motion(visible().context,wide,1/3),false);
 const tall={z:1,left:0,top:0,width:1,height:4097,dx:1,dy:0,moving:true,mask:new Uint8Array(4097),color:new Uint8Array(4097*3),under:new Uint8Array(4097*3)};
 assert.equal(second.motion(visible().context,{patch:{x:0,y:0,width:4,height:4,owner:new Uint16Array(16),layers:[tall]},base:new Uint8ClampedArray(64)},1/3),false,'a layer taller than a texture');
 assert.equal(second.motion(visible().context,{patch:{...frame.motion.patch,owner:frame.motion.patch.owner.subarray(1)},base:frame.motion.base},1/3),false,'an owner map of the wrong size');
 assert.equal(second.poses(visible().context,{...frame.poses,base:frame.poses.base.subarray(4)},1/3),false);
 assert.deepEqual([second.state().backend,second.state().fallbacks],['gpu',4]);assert.equal(second.motion(visible().context,frame.motion,1/3),true);
 second.dispose();assert.deepEqual([second.state().backend,second.state().reason,limits.lost],['canvas','unavailable',true]);assert.equal(second.motion(visible().context,frame.motion,1/3),false);
 assert.deepEqual(limits.canvases[0].listeners,{},'no listener is left on the context canvas');
});

function latePoseHeader(){
 const pet=(key,x,ink)=>({key,dx:0,dy:0,erase:{x,y:0,width:1,height:1,
  native:Uint8Array.of(ink,ink,ink),under:Uint8Array.of(ink-1,ink-1,ink-1)},poses:[]});
 return {x:0,y:0,width:2,height:1,base:Uint8ClampedArray.of(20,20,20,255,40,40,40,255),pets:[pet('rear',0,20),pet('front',1,40)]};
}
const latePose=(x,ink)=>({x,y:0,width:1,height:1,t:1/3,pixels:Uint8Array.of(ink,ink,ink),mask:Uint8Array.of(1)});

test('waiting two-pet GPU publications admit the atlas without allocating unused texture coordinates',()=>{
 const state=startup({arguments:[]}),gpu=createBrowserFrameGpu(fakeView(state),{checks:0}),context=visible().context;
 let coordinates=0;
 try{
  for(const ink of [44,55,66]){
   const header=latePoseHeader();header.base[0]=ink;
   state.arguments.length=0;
   const push=Array.prototype.push;
   try{
    Array.prototype.push=function(...items){
     // Each unit-wide erase plane occupies one slot at (0..3, 0).
     const slot=items[0];
     if(items.length===1&&Array.isArray(slot)&&slot.length===2&&Number.isInteger(slot[0])&&slot[1]===0)coordinates++;
     return Reflect.apply(push,this,items);
    };
    assert.equal(gpu.poses(context,header,1/3,header,true),true);
   }finally{Array.prototype.push=push;}
   assert.deepEqual(state.arguments.filter(a=>a[0]==='texSubImage2D').map(a=>a.at(-1).buffer),[header.base.buffer]);
   assert.equal(state.arguments.filter(a=>a[0]==='drawArrays').length,1);
  }
  assert.equal(coordinates,0);
 }finally{gpu.dispose();}
});

test('GPU worker headers superseded without any poses upload only their native base',()=>{
 const state=startup({arguments:[]}),gpu=createBrowserFrameGpu(fakeView(state),{checks:0}),context=visible().context;
 try{
  const header=latePoseHeader();
  for(const ink of [90,120]){
   const publication={...header,base:header.base.slice()};publication.base[0]=ink;
   state.arguments.length=0;
   for(const phase of [1/3,2/3,1]){
    assert.deepEqual(composeBrowserFramePoses(publication,phase),publication.base);
    assert.equal(gpu.poses(context,publication,phase,publication,true),true);
   }
   const calls=state.arguments.filter(a=>a[0]==='texSubImage2D');
   assert.deepEqual(calls.map(a=>[...a.at(-1)]),[[...publication.base]]);
   assert.equal(state.arguments.filter(a=>a[0]==='drawArrays').length,3,'one base quad each phase');
   if(ink===120){
    const pose=latePose(1,41);publication.pets[1].poses.push(pose);
    state.arguments.length=0;
    assert.equal(gpu.poses(context,publication,1/3,publication),true);
    const transfers=state.arguments.filter(a=>a[0]==='texSubImage2D').map(a=>a.at(-1).buffer);
    assert.equal(transfers.length,6);assert.ok(transfers.includes(pose.pixels.buffer)&&transfers.includes(pose.mask.buffer));
    assert.equal(state.arguments.filter(a=>a[0]==='drawArrays').length,3,'base, erase and new pose');
   }
  }
 }finally{gpu.dispose();}
});

for(const firstPhase of [1/3,1])test('borrowed GPU pet planes retain their first upload across mutation at phase '+firstPhase,()=>{
 const state=startup({arguments:[]}),gpu=createBrowserFrameGpu(fakeView(state),{checks:0}),context=visible().context;
 try{
  const header=latePoseHeader(),front=header.pets[1],ordinary=front.erase.native;
  state.arguments.length=0;assert.equal(gpu.poses(context,header,firstPhase,header),true);
  const uploads=()=>state.arguments.filter(a=>a[0]==='texSubImage2D').map(a=>a.at(-1));
  assert.ok(uploads().includes(ordinary),'borrowed ordinary bytes must reach GL on first presentation');
  assert.deepEqual([...ordinary],[40,40,40]);
  ordinary.fill(99);
  const pose=latePose(1,41),joined={...header,pets:[header.pets[0],{...front,poses:[pose]}]};
  state.arguments.length=0;assert.equal(gpu.poses(context,joined,1/3,header),true);
  assert.deepEqual(uploads(),[pose.pixels,pose.mask],'the late pose uses the originally uploaded erase colour');
 }finally{gpu.dispose();}
});

test('GPU empty headers upload shared erase bytes before another owner can change them',()=>{
 const state=startup({arguments:[]}),gpu=createBrowserFrameGpu(fakeView(state),{checks:0}),context=visible().context;
 try{
  const header=latePoseHeader(),front=header.pets[1],shared=new Uint8Array(new SharedArrayBuffer(3));
  shared.set(front.erase.native);front.erase.native=shared;
  state.arguments.length=0;assert.equal(gpu.poses(context,header,1/3,header,true),true);
  const first=state.arguments.filter(a=>a[0]==='texSubImage2D').map(a=>a.at(-1));
  assert.ok(first.includes(shared));assert.deepEqual([...shared],[40,40,40]);
  shared.fill(99);
  const pose=latePose(1,41),joined={...header,pets:[header.pets[0],{...front,poses:[pose]}]};
  state.arguments.length=0;assert.equal(gpu.poses(context,joined,1/3,header),true);
  const later=state.arguments.filter(a=>a[0]==='texSubImage2D').map(a=>a.at(-1));
  assert.deepEqual(later,[pose.pixels,pose.mask],'resident erase slot still contains the first upload');
 }finally{gpu.dispose();}
});

test('owned foreground headers with poses for a different phase upload only the visible base',()=>{
 const state=startup({arguments:[]}),gpu=createBrowserFrameGpu(fakeView(state),{checks:0}),context=visible().context;
 const data=latePoseHeader();
 for(const [i,pet] of data.pets.entries())pet.poses.push(latePose(i,25+i*20));
 function calls(phase){
  state.arguments.length=0;assert.equal(gpu.poses(context,data,phase,data,true),true);
  return [state.arguments.filter(a=>a[0]==='texSubImage2D').map(a=>a.at(-1)),state.arguments.filter(a=>a[0]==='drawArrays').length];
 }
 try{
  const [first,baseDraws]=calls(2/3);
  assert.deepEqual(first.map(p=>p.buffer),[data.base.buffer]);assert.equal(baseDraws,1);
  const [planes,draws]=calls(1/3);
  assert.equal(planes.length,8);assert.equal(draws,5);
  for(const {erase,poses:[pose]} of data.pets)for(const p of [erase.native,erase.under,pose.pixels,pose.mask])assert.ok(planes.includes(p));
  assert.deepEqual(calls(1/3),[[],5]);
 }finally{gpu.dispose();}
});

test('an overdue GPU pet publication uploads just the native pixels until a pose is drawn',()=>{
 const state=startup({arguments:[]}),gpu=createBrowserFrameGpu(fakeView(state),{checks:0}),context=visible().context;
 const data=latePoseHeader();
 data.pets.forEach((pet,i)=>pet.poses.push(latePose(i,21+i*20)));
 const owner={},next={};
 function uploads(phase,publication){
  state.arguments.length=0;assert.equal(gpu.poses(context,data,phase,publication,true),true);
  return state.arguments.filter(a=>a[0]==='texSubImage2D').map(a=>a.at(-1).buffer);
 }
 const [rear,front]=data.pets;
 const planes=[rear.erase.native,rear.erase.under,rear.poses[0].pixels,front.erase.native,front.erase.under,front.poses[0].pixels,rear.poses[0].mask,front.poses[0].mask].map(p=>p.buffer);
 assert.deepEqual(uploads(1/3,owner),[data.base.buffer,...planes]);
 data.base[0]=77;
 assert.deepEqual(drawnPoses(data,1),data.base);
 assert.deepEqual(uploads(1,next),[data.base.buffer],'new publication with recycled buffers reached its native endpoint first');
 assert.deepEqual(uploads(1,next),[]);
 assert.deepEqual(uploads(1/3,next),planes,'all eight newly published pet planes must still be uploaded');
 assert.deepEqual(uploads(1/3,next),[]);
 gpu.dispose();
});

test('incremental GPU replies reupload moved atlas slots and reset for a recycled native publication',()=>{
 const state=startup({arguments:[]}),gpu=createBrowserFrameGpu(fakeView(state),{checks:0}),context=visible().context;
 const publication=latePoseHeader(),[rear,front]=publication.pets,r=latePose(0,21),f=latePose(1,41);
 const frontOnly={...publication,pets:[rear,{...front,poses:[f]}]};
 const both={...publication,pets:[{...rear,poses:[r]},frontOnly.pets[1]]};
 function draw(data,owner){
  state.arguments.length=0;assert.equal(gpu.poses(context,data,1/3,owner,true),true);
  return state.arguments.filter(a=>a[0]==='texSubImage2D').map(a=>({x:a[3],y:a[4],buffer:a.at(-1).buffer}));
 }
 const expectSlots=(uploads,slots)=>{
  assert.equal(uploads.length,slots.length);
  for(const [bytes,x] of slots)assert.ok(uploads.some(u=>u.buffer===bytes.buffer&&u.x===x&&u.y===0),'expected plane at atlas x='+x);
 };
 expectSlots(draw(publication,publication),[[publication.base,0]]);
 expectSlots(draw(frontOnly,publication),[[rear.erase.native,0],[rear.erase.under,1],[front.erase.native,2],[front.erase.under,3],[f.pixels,4],[f.mask,0]]);
 const moved=[[r.pixels,4],[r.mask,0],[f.pixels,5],[f.mask,1]];
 expectSlots(draw(both,publication),moved);
 // A new native frame can overwrite every borrowed byte plane in place.
 const next={...publication,frame:2};
 publication.base[0]=90;rear.erase.native[0]=90;
 expectSlots(draw({...both,frame:2},next),[[publication.base,0],[rear.erase.native,0],[rear.erase.under,1],[front.erase.native,2],[front.erase.under,3],...moved]);
 gpu.dispose();
});

test('growing a pose atlas restores unchanged planes after the texture allocation clears them',()=>{
 const state=startup({arguments:[]}),gpu=createBrowserFrameGpu(fakeView(state),{checks:0}),context=visible().context;
 const header=latePoseHeader(),[rear,front]=header.pets,first=latePose(1,41);
 const before={...header,pets:[rear,{...front,poses:[first]}]};
 assert.equal(gpu.poses(context,before,1/3,header),true);
 const large={...first,t:2/3,width:2048,pixels:new Uint8Array(2048*3),mask:new Uint8Array(2048)};
 const next={...header,pets:[rear,{...front,poses:[first,large]}]};
 state.arguments.length=0;assert.equal(gpu.poses(context,next,2/3,header),true);
 assert.equal(state.arguments.filter(a=>a[0]==='texImage2D').length,2,'the RGB and mask textures both grew');
 const uploaded=state.arguments.filter(a=>a[0]==='texSubImage2D').map(a=>a.at(-1).buffer);
 assert.deepEqual(uploaded,[rear.erase.native,rear.erase.under,front.erase.native,front.erase.under,first.pixels,large.pixels,first.mask,large.mask].map(view=>view.buffer));
 gpu.dispose();
});

// The presenter with the option: what reaches the visible canvas.
function presenting(state,setting){
 const frames=[];let next=1,now=1000;const view={...fakeView(state),performance:{now:()=>now},ImageData:class{constructor(data,width,height){Object.assign(this,{data,width,height});}},
  requestAnimationFrame:callback=>{frames.push({id:next,callback});return next++;},cancelAnimationFrame:id=>{const i=frames.findIndex(f=>f.id===id);if(i>=0)frames.splice(i,1);}};
 const presenter=createBrowserFramePresenter(view,setting===undefined?undefined:{gpuDrawing:setting}),calls=[],context={globalCompositeOperation:'source-over',clearRect:(...a)=>calls.push(['clearRect',...a]),drawImage:(source,...a)=>calls.push(['drawImage',source,...a]),putImageData:(image,x,y)=>calls.push(['putImageData',image.data,x,y])};
 const canvas={width:320,height:240,getContext:()=>context},bitmap={width:320,height:240,close(){}};
 return {presenter,calls,canvas,bitmap,run:time=>{for(const f of frames.splice(0))f.callback(time);},submit(id,motion,poses){now+=1000;presenter.submit(canvas,bitmap,motion,id);if(poses)presenter.submitPoses(canvas,{...poses,frame:id},true);return now;}};
}
const setting=enabled=>{const listeners=new Set();return {enabled,subscribe:f=>{listeners.add(f);return()=>listeners.delete(f);},set(value){this.enabled=value;for(const f of listeners)f(value);}};};
const memory=(entries=[])=>{const values=new Map(entries);return {values,getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};};
const phases=(p,start)=>{const seen=[];for(const offset of [0,17,34,51]){p.calls.length=0;p.run(start+offset);seen.push(p.calls.filter(c=>c[0]!=='drawImage'||c[1]!==p.bitmap).map(c=>c[0]));}return seen;};

test('a waiting worker pose stays on the visible canvas through steady GPU phases',()=>{
 const state=startup({}),p=presenting(state,setting(true)),header=latePoseHeader();
 const listeners=new Map();
 p.canvas.addEventListener=(type,listener)=>listeners.set(type,listener);
 p.canvas.removeEventListener=(type,listener)=>{assert.equal(listeners.get(type),listener);listeners.delete(type);};
 try{
  p.presenter.setFrameRate(60);
  state.render=(w,h)=>flipped(header.base,w,h);
  // Every new publication has to paint its own base, including all initial comparisons.
  for(let id=1;id<=32;id++)p.run(p.submit(id,null,header));
  const start=p.submit(33,null,header);
  p.run(start);
  const before=p.presenter.drawing();
  assert.equal(before.backend,'gpu');
  // This fixture submits at 1 s intervals, which the presenter caps at 250 ms.
  const presented=p.presenter.frames();
  p.calls.length=0;p.run(start+84);p.run(start+168);
  assert.equal(p.presenter.frames()-presented,2,'visited both later phases');
  const after=p.presenter.drawing();
  assert.deepEqual([after.draws-before.draws,after.copiedPixels-before.copiedPixels,p.calls],[0,0,[]]);
  const next=p.submit(34,null,header);p.run(next);
  assert.equal(p.presenter.drawing().copiedPixels-after.copiedPixels,2,'a new native publication replaces the visible base');
  p.canvas.width++;
  p.run(next+84);
  assert.equal(p.presenter.drawing().copiedPixels-after.copiedPixels,4,'a resized destination must be repainted');
  const late={...latePose(1,41),t:2/3};
  p.presenter.submitPose({key:'front',...late,left:1,top:0});p.run(next+85);
  assert.equal(p.presenter.drawing().copiedPixels-after.copiedPixels,6,'a matching reply repaints the waiting rectangle');
  const motion={patch:{x:0,y:0,width:2,height:1,owner:new Uint16Array(2),layers:[]},base:header.base};
  const toy=p.submit(35,motion,header);p.run(toy);
  const copied=p.presenter.drawing().copiedPixels;
  p.run(toy+84);
  assert.equal(p.presenter.drawing().copiedPixels-copied,4,'both the toy and the waiting pet repaint their two overlapping pixels');
  const clean=p.submit(36,null,header);p.run(clean);
  const beforeRestore=p.presenter.drawing().copiedPixels;
  listeners.get('contextrestored')({currentTarget:p.canvas});
  p.run(clean+1);
  assert.equal(p.presenter.drawing().copiedPixels-beforeRestore,2,'the restored 2D target is blank even at the same size and phase');
  p.presenter.retire(p.canvas);assert.equal(listeners.size,0);
 }finally{p.presenter.dispose();}
});

test('a restored GPU repaints a waiting pose retained while its context was lost',()=>{
 const state=startup({}),p=presenting(state,setting(true)),header=latePoseHeader(),canvas=state.canvases[0];
 try{
  p.presenter.setFrameRate(60);
  state.lost=true;canvas.listeners.webglcontextlost({preventDefault(){}});
  const start=p.submit(1,null,header);p.calls.length=0;p.run(start);p.run(start+17);
  assert.equal(p.calls.filter(([op])=>op==='putImageData').length,1);
  state.lost=false;startup(state);canvas.listeners.webglcontextrestored();
  state.render=(w,h)=>flipped(composeBrowserFramePoses(header,2/3),w,h);
  p.calls.length=0;p.run(start+18);
  assert.deepEqual(p.calls.map(([op])=>op),['clearRect','drawImage']);
  assert.equal(p.calls[1][1],canvas);
 }finally{p.presenter.dispose();}
});

test('overlapping toy damage is repaired during GPU loss and the restored context repaints both layers',()=>{
 const state=startup({}),p=presenting(state,setting(true)),glCanvas=state.canvases[0];
 const header={...latePoseHeader(),x:1};
 const motion={base:Uint8ClampedArray.of(0,0,0,255,90,20,10,255),patch:{x:0,y:0,width:2,height:1,
  owner:Uint16Array.of(0,1),layers:[{z:1,left:1,top:0,width:1,height:1,dx:-1,dy:0,moving:true,
   mask:Uint8Array.of(1),color:Uint8Array.of(10,20,90),under:Uint8Array.of(0,0,0)}]}};
 const screen=new Uint8ClampedArray(12),writes=[];
 p.canvas.getContext().putImageData=(image,x,y,...dirty)=>{
  const [left,top,width,height]=dirty.length?dirty:[0,0,image.width,image.height];
  assert.deepEqual([y,top,height],[0,0,1]);writes.push([x,left,width]);
  screen.set(image.data.subarray(left*4,(left+width)*4),(x+left)*4);
 };
 const lost=()=>{state.lost=true;glCanvas.listeners.webglcontextlost({preventDefault(){}});};
 const assertScreen=t=>{
  const expected=new Uint8ClampedArray(12);
  expected.set(composeBrowserFrameMotion(motion.patch,motion.base,t));expected.set(header.base,4);
  assert.deepEqual(screen,expected);
 };
 try{
  p.presenter.setFrameRate(60);lost();
  const start=p.submit(1,motion,header);p.run(start);
  assert.deepEqual(writes,[[0,0,2],[1,0,2]]);assertScreen(1/3);
  writes.length=0;lost();p.run(start+1);assert.deepEqual(writes,[]);
  p.run(start+17);assert.deepEqual(writes,[[0,0,2],[1,0,1]]);assertScreen(2/3);
  state.lost=false;startup(state);glCanvas.listeners.webglcontextrestored();
  let read=0;
  state.render=(w,h)=>flipped(read++===0?composeBrowserFrameMotion(motion.patch,motion.base,2/3):header.base,w,h);
  p.calls.length=0;p.run(start+18);
  assert.deepEqual(p.calls.map(c=>c[0]),['clearRect','drawImage','clearRect','drawImage']);
  assert.deepEqual([p.calls[0].slice(1),p.calls[2].slice(1)],[[0,0,2,1],[1,0,2,1]]);
  writes.length=0;lost();p.run(start+19);
  assert.deepEqual(writes,[[0,0,2],[1,0,2]]);assertScreen(2/3);
 }finally{p.presenter.dispose();}
});

test('public submitPose routes late worker replies to the same GPU publication',()=>{
 const state=startup({arguments:[]}),p=presenting(state,setting(true)),header=latePoseHeader(),pose=latePose(1,41);
 const joined={...header,pets:[header.pets[0],{...header.pets[1],poses:[pose]}]};
 p.presenter.setFrameRate(60);
 try{
  state.render=(w,h)=>flipped(composeBrowserFramePoses(header,1/3),w,h);
  const start=p.submit(1,null,header);p.run(start);
  assert.equal(p.presenter.drawing().poses,1);
  state.arguments.length=0;state.render=(w,h)=>flipped(composeBrowserFramePoses(joined,1/3),w,h);
  p.presenter.submitPose({key:'front',...pose,left:1,top:0});p.run(start+1);
  assert.equal(p.presenter.drawing().poses,2);
  const uploads=state.arguments.filter(a=>a[0]==='texSubImage2D').map(a=>a.at(-1).buffer);
  const required=header.pets.flatMap(p=>[p.erase.native.buffer,p.erase.under.buffer]).concat(pose.pixels.buffer,pose.mask.buffer);
  assert.equal(uploads.length,required.length);for(const buffer of required)assert.ok(uploads.includes(buffer));
 }finally{p.presenter.dispose();}
});

test('a rear pet pose reply preserves the uploaded erase planes of the front pet',()=>{
 const state=startup({arguments:[]}),p=presenting(state,setting(true)),header=latePoseHeader();
 const rear=latePose(0,21),front=latePose(1,41),[a,b]=header.pets;
 try{
  p.presenter.setFrameRate(60);
  state.render=(w,h)=>flipped(composeBrowserFramePoses(header,1/3),w,h);
  const start=p.submit(1,null,header);p.run(start);
  const first={...header,pets:[a,{...b,poses:[front]}]};
  state.render=(w,h)=>flipped(composeBrowserFramePoses(first,1/3),w,h);
  p.presenter.submitPose({key:b.key,...front,left:1,top:0});p.run(start+1);
  const both={...first,pets:[{...a,poses:[rear]},first.pets[1]]};
  state.arguments.length=0;state.render=(w,h)=>flipped(composeBrowserFramePoses(both,1/3),w,h);
  p.presenter.submitPose({key:a.key,...rear,left:0,top:0});p.run(start+2);
  assert.equal(p.presenter.drawing().poses,3);
  const uploads=state.arguments.filter(a=>a[0]==='texSubImage2D').map(a=>a.at(-1).buffer);
  assert.ok(uploads.includes(rear.pixels.buffer)&&uploads.includes(rear.mask.buffer));
  assert.equal(uploads.filter(buf=>buf===b.erase.native.buffer||buf===b.erase.under.buffer).length,0);
 }finally{p.presenter.dispose();}
});

test('two pets arriving in worker phase order keep all four erase planes resident',()=>{
 const state=startup({arguments:[]}),p=presenting(state,setting(true)),header=latePoseHeader();
 const [rear,front]=header.pets,placed=[[],[]],eraseBuffers=new Set(header.pets.flatMap(pet=>[pet.erase.native.buffer,pet.erase.under.buffer]));
 try{
  p.presenter.setFrameRate(60);
  state.render=(w,h)=>flipped(composeBrowserFramePoses(header,1/3),w,h);
  const start=p.submit(1,null,header);p.run(start);
  for(const [pet,index,t,time] of [[rear,0,1/3,1],[front,1,1/3,2],[rear,0,2/3,18],[front,1,2/3,19]]){
   const pose={...latePose(index,30+time),t};placed[index].push(pose);
   const expected={...header,pets:header.pets.map((pet,i)=>({...pet,poses:placed[i]}))};
   state.render=(w,h)=>flipped(composeBrowserFramePoses(expected,t),w,h);
   state.arguments.length=0;p.presenter.submitPose({key:pet.key,...pose,left:index,top:0});p.run(start+time);
   const uploads=state.arguments.filter(a=>a[0]==='texSubImage2D').map(a=>a.at(-1).buffer);
   assert.ok(uploads.includes(pose.pixels.buffer)&&uploads.includes(pose.mask.buffer));
   assert.equal(uploads.filter(buf=>eraseBuffers.has(buf)).length,time===1?eraseBuffers.size:0);
  }
  assert.equal(p.presenter.drawing().poses,5);
 }finally{p.presenter.dispose();}
});

test('a late first presentation uploads only the motion base when the native frame is already due',()=>{
 const state=startup({}),p=presenting(state,setting(true)),{patch,base}=frame.motion;
 try{
  p.presenter.setFrameRate(60);
  const before=p.presenter.drawing(),start=p.submit(1,frame.motion,null);
  state.render=(w,h)=>flipped(base,w,h);
  p.run(start+60);
  const after=p.presenter.drawing();
  assert.equal(after.motion-before.motion,1);
  assert.equal(after.draws-before.draws,1,'only the base quad draws at the native endpoint');
  assert.deepEqual(composeBrowserFrameMotion(patch,base,1),base);
  assert.equal(after.uploads-before.uploads,1);
  assert.equal(after.uploadBytes-before.uploadBytes,base.byteLength);
 }finally{p.presenter.dispose();}
});

test('the presenter draws exactly as before while the option is off, absent or unable to draw',()=>{
 const {patch,base}=frame.motion,poses={...frame.poses,frame:1};
 for(const [label,p] of [['absent',presenting({gl:'throw'})],['off',presenting({gl:'throw'},setting(false))],['no context',presenting({gl:null},setting(true))]]){
  p.presenter.setFrameRate(60);const start=p.submit(1,frame.motion,poses);p.calls.length=0;p.run(start);
  assert.deepEqual(p.calls.map(c=>c[0]),['drawImage','putImageData','putImageData'],label);
  assert.deepEqual([p.calls[1].slice(1),p.calls[2].slice(1)],[[composeBrowserFrameMotion(patch,base,1/3),patch.x,patch.y],[composeBrowserFramePoses(poses,1/3),poses.x,poses.y]],label);
  assert.deepEqual(phases(p,start+17),[['putImageData','putImageData'],['putImageData','putImageData'],[],[]],label);
  assert.deepEqual(p.presenter.drawing()===null?null:[p.presenter.drawing().backend,p.presenter.drawing().reason],label==='no context'?['canvas','unavailable']:null,label);
 }
 assert.equal(presenting({gl:'throw'},setting(false)).presenter.drawing(),null);
});

test('on by default with a detected GPU, the presenter leaves the phases to the GPU backend, and takes them back when it stops',()=>{
 const state=startup({}),kept=memory(),option=createBrowserGpuDrawingSetting({storage:kept,detect:()=>true}),p=presenting(state,option),{patch,base}=frame.motion,poses={...frame.poses,frame:1},glCanvas=state.canvases[0];p.presenter.setFrameRate(60);
 // The context's pixels for the backend's own comparisons: the motion, then the poses, of each animation frame.
 let reads=0;state.render=(w,h)=>flipped(reads++%2===0?composeBrowserFrameMotion(patch,base,state.phase):composeBrowserFramePoses(poses,state.phase),w,h);
 assert.equal(p.presenter.drawing().backend,'gpu');
 let start=p.submit(1,frame.motion,poses);state.phase=1/3;p.calls.length=0;p.run(start);
 assert.deepEqual(p.calls.map(c=>[c[0],c[1]===glCanvas?'gpu':c[1]===p.bitmap?'frame':null]),[['drawImage','frame'],['clearRect',null],['drawImage','gpu'],['clearRect',null],['drawImage','gpu']],'the frame, then both compositions from the context');
 assert.deepEqual([p.calls[1].slice(1),p.calls[3].slice(1)],[[patch.x,patch.y,patch.width,patch.height],[poses.x,poses.y,poses.width,poses.height]]);
 state.phase=2/3;p.calls.length=0;p.run(start+17);assert.deepEqual(p.calls.map(c=>c[0]),['clearRect','drawImage','clearRect','drawImage']);
 assert.deepEqual([p.presenter.drawing().motion,p.presenter.drawing().poses,p.presenter.drawing().checked],[2,2,4]);
 // The context is lost between two animation frames: the phase now showing is composed again by the canvas path.
 state.lost=true;glCanvas.listeners.webglcontextlost({preventDefault(){}});p.calls.length=0;p.run(start+20);
 assert.deepEqual(p.calls.map(c=>c[0]),['putImageData','putImageData']);assert.deepEqual(p.calls[0].slice(1),[composeBrowserFrameMotion(patch,base,2/3),patch.x,patch.y]);
 assert.deepEqual([p.presenter.drawing().backend,p.presenter.drawing().reason],['canvas','lost']);
 p.calls.length=0;p.run(start+34);assert.deepEqual(p.calls.map(c=>c[0]),['putImageData','putImageData'],'phase 1 by the canvas path');
 // Restored: the next frame is composed by the context again.
 state.lost=false;startup(state);reads=0;glCanvas.listeners.webglcontextrestored();start=p.submit(2,frame.motion,{...poses,frame:2});state.phase=1/3;p.calls.length=0;p.run(start);
 assert.deepEqual(p.calls.map(c=>c[0]),['drawImage','clearRect','drawImage','clearRect','drawImage']);
 // Switched off in General Options: the context is released and the canvas path draws; on again: a new context.
 assert.equal(kept.values.size,0,'the default, a lost context and its restoration store nothing');
 option.set(false);assert.equal(p.presenter.drawing(),null);assert.equal(state.lost,true);p.calls.length=0;p.run(start+100);assert.deepEqual(p.calls.map(c=>c[0]),['putImageData','putImageData']);
 state.lost=false;startup(state);const before=state.canvases.length;option.set(true);option.set(true);assert.equal(state.canvases.length,before+4,'one context canvas and the three check canvases');assert.equal(p.presenter.drawing().backend,'gpu');
 assert.deepEqual([...kept.values],[['petz-port.gpu-drawing','true']]);
});

test('on by default, a backend that cannot start or fails its start check leaves every phase to the canvas path',()=>{
 const {patch,base}=frame.motion,poses={...frame.poses,frame:1},lostAtStart=startup({});lostAtStart.lost=true;
 const spoiled=startup({});spoiled.readbacks[1][5]^=1;
 for(const [label,state,reason] of [['no WebGL2 context',{gl:null},'unavailable'],['a throwing context',{gl:'throw'},'unavailable'],['a program that does not link',startup({link:false}),'error'],['a WebGL error at start',startup({error:0x502}),'error'],['a wrong start picture',spoiled,'check'],['a context lost at start',lostAtStart,'lost']]){
  const kept=memory(),option=createBrowserGpuDrawingSetting({storage:kept,detect:()=>true});let p=null;
  assert.doesNotThrow(()=>{p=presenting(state,option);},label);p.presenter.setFrameRate(60);
  assert.deepEqual([option.enabled,p.presenter.drawing().backend,p.presenter.drawing().reason],[true,'canvas',reason],label);
  const start=p.submit(1,frame.motion,poses);p.calls.length=0;p.run(start);
  assert.deepEqual(p.calls.map(c=>c[0]),['drawImage','putImageData','putImageData'],label);
  assert.deepEqual([p.calls[1].slice(1),p.calls[2].slice(1)],[[composeBrowserFrameMotion(patch,base,1/3),patch.x,patch.y],[composeBrowserFramePoses(poses,1/3),poses.x,poses.y]],label);
  assert.deepEqual(phases(p,start+17),[['putImageData','putImageData'],['putImageData','putImageData'],[],[]],label);
  assert.equal(kept.values.size,0,label+': nothing is stored');
 }
 // No GPU detected: the backend is never created, whatever is stored.
 for(const entries of [[],[['petz-port.gpu-drawing','true']]]){const state={gl:'throw'},p=presenting(state,createBrowserGpuDrawingSetting({storage:memory(entries),detect:()=>false}));assert.equal(p.presenter.drawing(),null);assert.equal(state.canvases.length,0);}
});

// The probe's window: getContext answers from state. Any call the probe has no business making throws.
function probeView(state){
 Object.assign(state,{canvases:[],requests:[],released:0,...state});
 const gl={RENDERER:0x1f01,
  getExtension(name){if(state.throwing==='getExtension')throw Error('injected');return name==='WEBGL_debug_renderer_info'?(state.masked===undefined?{UNMASKED_RENDERER_WEBGL:0x9246}:null):name==='WEBGL_lose_context'&&!state.noRelease?{loseContext(){state.released++;if(state.throwing==='loseContext')throw Error('injected');}}:null;},
  getParameter(p){if(state.throwing==='getParameter')throw Error('injected');return p===0x9246?state.renderer:p===0x1f01?state.masked:null;},
  isContextLost:()=>state.lost===true};
 return {document:{createElement(tag){const canvas={tag,width:300,height:150,getContext(kind,attributes){state.requests.push([kind,attributes,canvas.width,canvas.height]);
  if(state.context==='throw')throw Error('no context');return kind!=='webgl2'||state.context===null||state.caveat&&attributes?.failIfMajorPerformanceCaveat?null:gl;}};state.canvases.push(canvas);return canvas;}}};
}
const HARDWARE=['ANGLE (NVIDIA, NVIDIA RTX A5000 (0x000022B1) Direct3D11 vs_5_0 ps_5_0, D3D11)','ANGLE (Intel, Intel(R) UHD Graphics 630 (0x00003E9B) Direct3D11 vs_5_0 ps_5_0, D3D11)','ANGLE (AMD, AMD Radeon RX 6800 XT (0x000073BF) Direct3D11 vs_5_0 ps_5_0, D3D11)','ANGLE (Apple, ANGLE Metal Renderer: Apple M2, Unspecified Version)','Apple GPU','Adreno (TM) 740','Mali-G78','Mesa Intel(R) Xe Graphics (TGL GT2)','NVIDIA GeForce GTX 980, or similar','VMware SVGA3D'];
const SOFTWARE=['ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)','Google SwiftShader','Mesa llvmpipe (LLVM 15.0.7, 256 bits)','llvmpipe (LLVM 12.0.0, 256 bits)','Mesa lavapipe','Gallium 0.4 on softpipe','Mesa swrast','ANGLE (Microsoft, Microsoft Basic Render Driver (0x0000008C) Direct3D11 vs_5_0 ps_5_0, D3D11)','Microsoft Basic Render Driver','Microsoft Basic Display Adapter','Direct3D11 WARP','Apple Software Renderer','Software Rasterizer','GDI Generic'];

test('a GPU is detected only on a WebGL2 context without a major performance caveat whose renderer is not a software one',()=>{
 for(const renderer of HARDWARE){
  const state={renderer};assert.equal(detectBrowserGpu(probeView(state)),true,renderer);assert.equal(browserGpuSoftwareRenderer(renderer),false,renderer);
  assert.deepEqual([state.canvases.length,state.requests,state.released],[1,[['webgl2',{failIfMajorPerformanceCaveat:true,alpha:false,antialias:false,depth:false,stencil:false},1,1]],1],'one 1 x 1 context, asked for without a caveat, released');
 }
 for(const renderer of SOFTWARE){
  const state={renderer};assert.equal(detectBrowserGpu(probeView(state)),false,renderer);assert.equal(browserGpuSoftwareRenderer(renderer),true,renderer);assert.equal(state.released,1,renderer);
  assert.equal(createBrowserFrameGpu(fakeView(startup({renderer}))).state().software,true,'the backend names it with the same list: '+renderer);
 }
 // A context that exists only with a major performance caveat, no WebGL2 at all, a throwing or lost context.
 const caveat={renderer:HARDWARE[0],caveat:true};assert.equal(detectBrowserGpu(probeView(caveat)),false);assert.deepEqual([caveat.requests.length,caveat.released],[1,0],'it is not asked for again without the caveat test');
 assert.equal(detectBrowserGpu(probeView({renderer:HARDWARE[0],context:null})),false);
 assert.doesNotThrow(()=>assert.equal(detectBrowserGpu(probeView({renderer:HARDWARE[0],context:'throw'})),false));
 const lost={renderer:HARDWARE[0],lost:true};assert.equal(detectBrowserGpu(probeView(lost)),false);assert.equal(lost.released,1);
 for(const throwing of ['getExtension','getParameter']){const state={renderer:HARDWARE[0],throwing};assert.doesNotThrow(()=>assert.equal(detectBrowserGpu(probeView(state)),false,throwing));}
 const parameter={renderer:HARDWARE[0],throwing:'getParameter'};detectBrowserGpu(probeView(parameter));assert.equal(parameter.released,1,'released after a throw');
 // The answer stands when the context cannot be released.
 assert.doesNotThrow(()=>assert.equal(detectBrowserGpu(probeView({renderer:HARDWARE[0],throwing:'loseContext'})),true));assert.equal(detectBrowserGpu(probeView({renderer:HARDWARE[0],noRelease:true})),true);
 // A browser that hides the name (no WEBGL_debug_renderer_info): RENDERER is read; a nameless context is not a GPU.
 assert.equal(detectBrowserGpu(probeView({masked:'WebKit WebGL'})),true);assert.equal(detectBrowserGpu(probeView({masked:'Mozilla'})),true);assert.equal(detectBrowserGpu(probeView({masked:'Mesa llvmpipe'})),false);
 for(const renderer of ['','  ',null,undefined,42])assert.equal(detectBrowserGpu(probeView({renderer})),false,String(renderer));
 for(const view of [null,undefined,{},{document:{}},{document:{createElement:()=>({})}}])assert.doesNotThrow(()=>assert.equal(detectBrowserGpu(view),false));
});

test('three stored states: never chosen follows the detection, a choice is kept, and the default is never written',()=>{
 // Never chosen.
 let detections=0;const fresh=memory(),first=createBrowserGpuDrawingSetting({storage:fresh,detect:()=>{detections++;return true;}}),seen=[];first.subscribe(v=>seen.push(v));
 assert.equal(detections,0,'not at creation');assert.deepEqual([first.enabled,first.available,first.chosen,first.enabled,first.available],[true,true,null,true,true]);assert.equal(detections,1,'once');
 first.set(true);assert.deepEqual([fresh.values.size,seen],[0,[]],'ticking what is on by default is not a choice');
 const none=memory(),without=createBrowserGpuDrawingSetting({storage:none,detect:()=>false}),unseen=[];without.subscribe(v=>unseen.push(v));
 assert.deepEqual([without.enabled,without.available,without.chosen],[false,false,null]);without.set(true);without.set(false);assert.deepEqual([without.enabled,without.chosen,none.values.size,unseen],[false,null,0,[]],'without a GPU nothing can be chosen');
 // Chosen off, then on.
 first.set(false);first.set(false);assert.deepEqual([first.enabled,first.chosen,[...fresh.values],seen],[false,false,[['petz-port.gpu-drawing','false']],[false]]);
 let later=0;const off=createBrowserGpuDrawingSetting({storage:fresh,detect:()=>{later++;return true;}});assert.deepEqual([off.enabled,off.chosen,later],[false,false,0],'a stored off needs no detection');assert.deepEqual([off.available,later],[true,1]);
 first.set(true);assert.deepEqual([first.enabled,first.chosen,[...fresh.values],seen],[true,true,[['petz-port.gpu-drawing','true']],[false,true]]);
 assert.deepEqual([createBrowserGpuDrawingSetting({storage:fresh,detect:()=>true}).enabled,createBrowserGpuDrawingSetting({storage:fresh,detect:()=>true}).chosen],[true,true]);
 // A machine that loses and regains its GPU: a stored on is not used without one, and is kept.
 const gone=createBrowserGpuDrawingSetting({storage:fresh,detect:()=>false});assert.deepEqual([gone.enabled,gone.available,gone.chosen],[false,false,true]);gone.set(false);gone.set(true);assert.deepEqual([...fresh.values],[['petz-port.gpu-drawing','true']]);
 assert.equal(createBrowserGpuDrawingSetting({storage:fresh,detect:()=>true}).enabled,true);
 for(const [detected,expected] of [[false,false],[true,true],[false,false]])assert.equal(createBrowserGpuDrawingSetting({storage:memory(),detect:()=>detected}).enabled,expected,'never chosen follows the detection at each visit');
 // choose(): a stored state put back, null for never chosen.
 first.choose(null);assert.deepEqual([first.enabled,first.chosen,fresh.values.size,seen],[true,null,0,[false,true]],'on to the default on: nothing to apply');
 first.set(false);first.choose(null);assert.deepEqual([first.enabled,first.chosen,fresh.values.size,seen],[true,null,0,[false,true,false,true]]);
 first.choose('junk');assert.deepEqual([first.chosen,fresh.values.size],[null,0]);
 // No detection given, a detection that throws or answers anything but true, a stored value that is no choice, storage that throws.
 assert.deepEqual([createBrowserGpuDrawingSetting().enabled,createBrowserGpuDrawingSetting().available,createBrowserGpuDrawingSetting({storage:memory([['petz-port.gpu-drawing','true']])}).enabled],[false,false,false]);
 for(const detect of [()=>{throw Error('injected');},()=>1,()=>'yes',()=>null])assert.doesNotThrow(()=>assert.deepEqual([createBrowserGpuDrawingSetting({detect}).enabled,createBrowserGpuDrawingSetting({detect}).available],[false,false]));
 const junk=createBrowserGpuDrawingSetting({storage:{getItem:()=>'yes'},detect:()=>true});assert.deepEqual([junk.enabled,junk.chosen],[true,null]);
 const broken=createBrowserGpuDrawingSetting({storage:{getItem(){throw Error('denied');},setItem(){throw Error('denied');},removeItem(){throw Error('denied');}},detect:()=>true});
 assert.doesNotThrow(()=>{assert.equal(broken.enabled,true);broken.set(false);assert.equal(broken.enabled,false);broken.choose(null);assert.equal(broken.enabled,true);});
});

test('the check box is ticked by default with a GPU and unticked and disabled without one; Cancel puts the stored state back; Reset clears it',async()=>{
 assert.equal(BROWSER_GPU_DRAWING_KEY,'petz-port.gpu-drawing');assert.equal(BROWSER_GPU_DRAWING_CONTROL,'menu.options.general_options.gpu_drawing');
 const doc={createElement:tag=>({tag,style:{},dataset:{},attributes:{},children:[],listeners:{},disabled:false,checked:false,value:'',textContent:'',setAttribute(k,v){this.attributes[k]=v;},getAttribute(k){return this.attributes[k];},appendChild(c){this.children.push(c);return c;},addEventListener(k,f){this.listeners[k]=f;},fire(k){this.listeners[k]();}})};
 const all=node=>node.children.flatMap(c=>[c,...all(c)]),find=(node,label)=>all(node).find(c=>c.getAttribute?.('aria-label')===label),row=(node,label)=>node.children.find(c=>c.children.includes(find(node,label)));
 const i18n=createBrowserI18n({messages:JSON.parse(read('web/content/ui-en.json'))}),rateOverlay={enabled:false,set(v){this.enabled=v;}},units={x:n=>n,y:n=>n};
 const build=(uiConfiguration,gpuDrawing)=>createBrowserGeneralOptionsExtension({uiConfiguration,rateOverlay,gpuDrawing,i18n})(doc,{units});
 const option=setting(false),node=build({},option),box=find(node,'Use GPU drawing');
 assert.equal(box.type,'checkbox');assert.equal(box.checked,false);assert.equal(box.disabled,false);
 assert.deepEqual([row(node,'Show FPS / TPS overlay').style.top,row(node,'Use GPU drawing').style.top,row(node,'Use GPU drawing').dataset.optionsGroup],['27px','40px','display']);
 const group=node.children.find(c=>c.dataset.optionsGroup==='display'&&c.getAttribute('role')==='group');assert.deepEqual([group.style.top,group.style.height],['4px','52px'],'three rows in the Display group');
 box.checked=true;box.fire('change');assert.equal(option.enabled,true);node.finish(2);assert.equal(option.enabled,false,'Cancel restores the choice');
 const kept=build({},option),keptBox=find(kept,'Use GPU drawing');keptBox.checked=true;keptBox.fire('change');kept.finish(0,null,{commandId:1});assert.equal(option.enabled,true,'OK keeps it');
 assert.equal(row(build({},null),'Show FPS / TPS overlay').style.top,'27px','without the service the overlay row keeps its place');
 assert.equal(find(build({hidden:[BROWSER_GPU_DRAWING_CONTROL]},option),'Use GPU drawing'),undefined);
 assert.equal(build({hidden:[BROWSER_GPU_DRAWING_CONTROL,'menu.options.general_options.fps_overlay']},option),null);assert.ok(createBrowserGeneralOptionsExtension({gpuDrawing:option,i18n})(doc,{units}),'the option alone shows the Display group');
 const disabled=setting(false),lockedDialog=build({disabled:[BROWSER_GPU_DRAWING_CONTROL]},disabled),locked=find(lockedDialog,'Use GPU drawing');assert.equal(locked.disabled,true);assert.equal(row(lockedDialog,'Use GPU drawing').children[1].children.length,0,'a deployment that disables the option gives no graphics-card reason');locked.checked=true;locked.fire('change');assert.equal(disabled.enabled,false);assert.equal(locked.checked,false);
 // The real setting. A GPU, never chosen: ticked; unticking applies at once, Cancel returns to never chosen, OK keeps the choice.
 const store=memory(),real=createBrowserGpuDrawingSetting({storage:store,detect:()=>true}),applied=[];real.subscribe(v=>applied.push(v));
 let dialog=build({},real),tick=find(dialog,'Use GPU drawing');assert.deepEqual([tick.checked,tick.disabled,row(dialog,'Use GPU drawing').children[1].className],[true,false,undefined]);assert.deepEqual([row(dialog,'Use GPU drawing').children[1].children.length,tick.getAttribute('aria-describedby'),tick.title],[0,undefined,undefined],'with a GPU: no reason');assert.ok(dialog.focusable().includes(tick));
 tick.checked=false;tick.fire('change');assert.deepEqual([real.enabled,[...store.values],applied],[false,[['petz-port.gpu-drawing','false']],[false]]);
 dialog.finish(2);assert.deepEqual([real.enabled,real.chosen,store.values.size,applied],[true,null,0,[false,true]],'Cancel: never chosen again, nothing stored');
 dialog=build({},real);dialog.finish(0,null,{commandId:1});assert.equal(store.values.size,0,'OK without a change stores nothing');
 dialog=build({},real);tick=find(dialog,'Use GPU drawing');tick.checked=false;tick.fire('change');dialog.finish(0,null,{commandId:1});assert.deepEqual([real.enabled,[...store.values]],[false,[['petz-port.gpu-drawing','false']]]);
 dialog=build({},real);tick=find(dialog,'Use GPU drawing');assert.equal(tick.checked,false);tick.checked=true;tick.fire('change');dialog.finish(2);assert.deepEqual([real.enabled,[...store.values]],[false,[['petz-port.gpu-drawing','false']]],'Cancel returns to the stored off');
 // No GPU: unticked and disabled, also with a stored on, which stays stored.
 for(const entries of [[],[['petz-port.gpu-drawing','true']],[['petz-port.gpu-drawing','false']]]){
  const held=memory(entries),absent=createBrowserGpuDrawingSetting({storage:held,detect:()=>false}),shown=build({},absent),grey=find(shown,'Use GPU drawing');
  assert.deepEqual([grey.checked,grey.disabled,shown.focusable().includes(grey),row(shown,'Use GPU drawing').children[1].className],[false,true,false,'nd-disabled'],'greyed like a native disabled control');
  const text=row(shown,'Use GPU drawing').children[1],why=text.children[0];assert.equal(text.textContent,'Use GPU drawing');assert.equal(why.textContent,'(no GPU detected)','the reason is shown beside the name');assert.equal(why.style.whiteSpace,'nowrap');
  assert.ok(why.id);assert.deepEqual([grey.getAttribute('aria-describedby'),grey.getAttribute('aria-label'),text.title,grey.title],[why.id,'Use GPU drawing','No graphics card (GPU) was detected, so GPU drawing cannot be used.','No graphics card (GPU) was detected, so GPU drawing cannot be used.'],'the name stays the name; the reason is its description, the longer text its tooltip');
  assert.deepEqual([row(shown,'Use GPU drawing').style.top,row(shown,'Use GPU drawing').style.height],['40px','12px'],'on its row of the Display group, under the overlay switch');grey.checked=true;grey.fire('change');assert.deepEqual([grey.checked,absent.enabled,[...held.values]],[false,false,entries]);
  shown.finish(2);assert.deepEqual([...held.values],entries);
 }
 // The deployment's keys with the real setting: disabled shows the default or the stored choice and cannot change it.
 const lockedOn=createBrowserGpuDrawingSetting({storage:memory(),detect:()=>true}),lockedBox=find(build({disabled:[BROWSER_GPU_DRAWING_CONTROL]},lockedOn),'Use GPU drawing');
 assert.deepEqual([lockedBox.checked,lockedBox.disabled],[true,true]);lockedBox.checked=false;lockedBox.fire('change');assert.deepEqual([lockedOn.enabled,lockedBox.checked],[true,true]);
 assert.equal(find(build({disabled:[BROWSER_GPU_DRAWING_CONTROL]},createBrowserGpuDrawingSetting({storage:memory([['petz-port.gpu-drawing','false']]),detect:()=>true})),'Use GPU drawing').checked,false);
 assert.equal(find(build({hidden:[BROWSER_GPU_DRAWING_CONTROL]},real),'Use GPU drawing'),undefined);
 // The worker runtime: General Options runs on a copy made from what the page sends; each new stored state goes back to the page's setting.
 const pageStore=memory(),pageSetting=createBrowserGpuDrawingSetting({storage:pageStore,detect:()=>true}),presented=[];pageSetting.subscribe(v=>presented.push(v));
 const sent={available:pageSetting.available===true,chosen:pageSetting.chosen??null},posted=[],post=message=>{posted.push(message);pageSetting.choose(message.v);};
 const copy=createBrowserGpuDrawingSetting({detect:()=>sent?.available===true,storage:{getItem:()=>typeof sent?.chosen==='boolean'?String(sent.chosen):null,setItem:(_key,value)=>post({k:'gpuDrawing',v:value==='true'}),removeItem:()=>post({k:'gpuDrawing',v:null})}});
 dialog=build({},copy);tick=find(dialog,'Use GPU drawing');assert.deepEqual([tick.checked,tick.disabled,posted.length],[true,false,0]);
 tick.checked=false;tick.fire('change');assert.deepEqual([posted,pageSetting.enabled,[...pageStore.values],presented],[[{k:'gpuDrawing',v:false}],false,[['petz-port.gpu-drawing','false']],[false]]);
 dialog.finish(2);assert.deepEqual([posted.at(-1),pageSetting.enabled,pageSetting.chosen,pageStore.values.size,presented],[{k:'gpuDrawing',v:null},true,null,0,[false,true]]);
 const kept2=new Map([['petz-port.gpu-drawing','true'],['unrelated','keep']]);
 assert.equal(await resetBrowserGame({storage:{get length(){return kept2.size;},key:i=>[...kept2.keys()][i],getItem:k=>kept2.get(k)??null,removeItem:k=>kept2.delete(k)},close:async()=>true,reload(){}}),true);assert.deepEqual([...kept2],[['unrelated','keep']]);
});

test('the overlay names the backend only when the counters carry a note; both runtimes pass the option and the drawing state',()=>{
 let now=0;const timers=[],view={performance:{now:()=>now},setInterval:fn=>timers.push(fn),clearInterval(){}};
 const doc={defaultView:view,createTextNode:nodeValue=>({nodeValue}),createElement:()=>({style:{},dataset:{},children:[],setAttribute(){},appendChild(c){this.children.push(c);},remove(){}})},container=doc.createElement();container.ownerDocument=doc;
 let counters={frames:0,ticks:0};const overlay=createBrowserRateOverlay({container,counters:()=>counters});overlay.start();const text=()=>container.children[0].children[0].nodeValue;
 counters={frames:30,ticks:10};now=500;timers[0]();assert.equal(text(),'FPS 60  TPS 20');
 counters={frames:60,ticks:20,note:'GPU on'};now=1000;timers[0]();assert.equal(text(),'FPS 60  TPS 20  GPU on');
 const messages=JSON.parse(read('web/content/ui-en.json'));
 assert.deepEqual(['general.gpuDrawing','overlay.gpuOn','overlay.gpuSoftware','overlay.gpuOff',...['unavailable','lost','check','error'].map(r=>'overlay.gpuReason.'+r)].map(k=>messages[k]),['Use GPU drawing','GPU on','GPU on (software renderer)','GPU off: {reason}','no WebGL2','context lost','picture check failed','WebGL error']);
 const page=read('web/petz/native-application-page.js'),host=read('web/petz/browser-native-application-host.js'),worker=read('web/petz/browser-native-application-worker.js'),application=readFileSync(new URL('../../web/petz/browser-native-application.js',import.meta.url),'latin1');
 assert.ok(page.includes("availability.hidden(BROWSER_GPU_DRAWING_CONTROL)?null:createBrowserGpuDrawingSetting({storage:optionStorage,detect:()=>detectBrowserGpu(view)})")&&page.includes('gpuDrawing:gpuDrawingSetting,'),'hidden: the setting is never created and nothing is detected');
 assert.ok(host.includes('createBrowserFrameDisplay(view,{gpuDrawing})')&&host.includes("case 'gpuDrawing':gpuDrawing?.choose(data.v);break;")&&host.includes('gpuDrawing:gpuDrawing?{available:gpuDrawing.available===true,chosen:gpuDrawing.chosen??null}:null,')&&host.includes('drawing:bridge.presenter.drawing()'));
 assert.ok(worker.includes("createBrowserGpuDrawingSetting({detect:()=>gpu?.available===true,storage:{getItem:()=>typeof gpu?.chosen==='boolean'?String(gpu.chosen):null,setItem:(_key,value)=>post({k:'gpuDrawing',v:value==='true'}),removeItem:()=>post({k:'gpuDrawing',v:null})}})")&&worker.includes('frameRate,rateOverlay,gpuDrawing,voiceFeedback,'));
 assert.ok(application.includes('{interpolation:uiConfiguration.frameInterpolation,gpuDrawing,onRecoveredError}')&&application.includes('drawing:presenter.drawing?.()??null'));
 const options=application.match(/createBrowserGeneralOptionsExtension\(\{([^}]+)\}\)/)?.[1].split(',')??[];
 for(const name of ['uiConfiguration','frameRate','rateOverlay','gpuDrawing'])assert.ok(options.includes(name),'General Options receives '+name);
 assert.ok(read('server/shared/server.py').includes('"/petz/browser-frame-gpu.js": ("petz/browser-frame-gpu.js", "text/javascript; charset=utf-8"),')&&read('server/shared/server.py').includes('"/petz/browser-gpu-detection.js": ("petz/browser-gpu-detection.js", "text/javascript; charset=utf-8"),'),'the modules are served');
});

test('GPU pose verification reuses the CPU reference plane for successive owned frames',()=>{
 const width=160,height=120,base=new Uint8ClampedArray(width*height*4).fill(255);
 const white=new Uint8Array([255,255,255]),erase={x:0,y:0,width:1,height:1,native:white,under:white};
 const pose={t:1/3,x:2,y:0,width:1,height:1,pixels:new Uint8Array([17,31,49]),mask:new Uint8Array([1])};
 const data={x:0,y:0,width,height,base,pets:[{erase,poses:[pose]}]};
 const state=startup({}),gpu=createBrowserFrameGpu(fakeView(state),{checks:3}),context=visible().context;
 const Native=Uint8ClampedArray;let referenceCopies=0;
 globalThis.Uint8ClampedArray=new Proxy(Native,{
  construct(target,args){if(args[0]===base)referenceCopies++;return Reflect.construct(target,args);}
 });
 try{
  for(const blue of [25,75]){
   base[6]=blue;const header={...data},pixels=new Native(base);
   pixels.set([49,31,17,255],8);const rendered=flipped(pixels,width,height);
   state.render=()=>rendered;
   assert.equal(gpu.poses(context,header,1/3,header,true),true);
  }
  assert.equal(referenceCopies,1);
  base[6]=111;const header={...data};
  assert.equal(gpu.poses(context,header,1/3,header,true),false);
  assert.equal(gpu.state().reason,'check');
 }finally{globalThis.Uint8ClampedArray=Native;gpu.dispose();}
});

test('GPU motion verification reuses the CPU reference plane and compares each new base',()=>{
 const width=160,height=120,base=new Uint8ClampedArray(width*height*4).fill(255);
 const patch={x:0,y:0,width,height,layers:[],owner:new Uint16Array(width*height)};
 const state=startup({}),gpu=createBrowserFrameGpu(fakeView(state),{checks:3}),context=visible().context;
 const Native=Uint8ClampedArray;let referenceCopies=0;
 globalThis.Uint8ClampedArray=new Proxy(Native,{
  construct(target,args){if(args[0]===base)referenceCopies++;return Reflect.construct(target,args);}
 });
 try{
  for(const blue of [25,75]){
   base[2]=blue;const rendered=flipped(base,width,height);
   state.render=()=>rendered;
   assert.equal(gpu.motion(context,{patch,base},1),true);
  }
  assert.equal(referenceCopies,1,'two 76,800-byte checks allocate one CPU plane');
  base[2]=111;
  assert.equal(gpu.motion(context,{patch,base},1),false,'old GPU bytes fail against the latest base');
  assert.equal(gpu.state().reason,'check');
 }finally{globalThis.Uint8ClampedArray=Native;gpu.dispose();}
});

test('GPU gameplay verification compares opaque RGB directly and rounds translucent pixels',()=>{
 const width=160,height=120,base=new Uint8ClampedArray(width*height*4).fill(255);
 const offset=(width+7)*4;base.set([61,83,171,128],offset);
 const premultiplied=new Uint8ClampedArray(base);premultiplied.set([31,42,86,128],offset);
 const rendered=flipped(premultiplied,width,height);
 const patch={x:0,y:0,width,height,layers:[],owner:new Uint16Array(width*height)};
 const state=startup({}),gpu=createBrowserFrameGpu(fakeView(state),{checks:2}),context=visible().context;
 const round=Math.round;let rounds=0;
 state.render=()=>{Math.round=value=>{rounds++;return round(value);};return rendered;};
 try{
  assert.equal(gpu.motion(context,{patch,base},1),true);
  assert.equal(rounds,3);
  rendered[0]--; // One opaque component differs on the last scanline.
  assert.equal(gpu.motion(context,{patch,base},1),false);
  assert.equal(gpu.state().reason,'check');
 }finally{Math.round=round;gpu.dispose();}
});
