// General Options > Use GPU drawing (web/browser-frame-gpu.js): the parts that need no WebGL. The drawing
// order it hands to the context is executed here in JavaScript, with the shaders' comparisons, and must
// give composeBrowserFrameMotion / composeBrowserFramePoses byte for byte; a recording stand-in for the
// context covers start-up, the picture checks, every way the backend steps aside and what the presenter
// then draws. The shaders themselves run in tests/check_browser_gpu_drawing.py (software renderer).
// Also the option's default: the GPU detection (web/browser-gpu-detection.js) with stand-in contexts, and the
// setting's three stored states (never chosen, on, off).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createBrowserFrameGpu,browserFrameGpuShelves,browserFrameGpuMotionDraws,browserFrameGpuPoseDraws,browserFrameGpuSample,BROWSER_FRAME_GPU_CHECKS} from '../web/browser-frame-gpu.js';
import {composeBrowserFrameMotion,composeBrowserFramePoses} from '../web/browser-frame-motion.js';
import {createBrowserFramePresenter} from '../web/browser-frame-presenter.js';
import {createBrowserGeneralOptionsExtension,createBrowserGpuDrawingSetting,BROWSER_GPU_DRAWING_CONTROL,BROWSER_GPU_DRAWING_KEY} from '../web/browser-general-options-extension.js';
import {detectBrowserGpu,browserGpuSoftwareRenderer} from '../web/browser-gpu-detection.js';
import {createBrowserRateOverlay} from '../web/browser-rate-overlay.js';
import {resetBrowserGame} from '../web/browser-game-reset.js';
import {createBrowserI18n} from '../web/browser-i18n.js';
import {gpuFixtureFrames,gpuFixtureBytes} from './browser-frame-gpu-fixture.js';

const read=name=>readFileSync(new URL('../'+name,import.meta.url),'utf8');

// The LAYER and POSE fragment shaders, one pixel at a time, over the draw lists.
function drawnMotion({patch,base},phase){
 const {width,height,owner,layers}=patch,out=new Uint8ClampedArray(base),moving=new Set(layers.filter(l=>l.moving).map(l=>l.z)),top=Math.max(0,...moving);
 for(const [i,draw,x,y] of browserFrameGpuMotionDraws(patch,phase)){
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
 const {width,height,base}=data,out=new Uint8ClampedArray(base);
 const equal=(i,bgr,j)=>base[i]===bgr[j+2]&&base[i+1]===bgr[j+1]&&base[i+2]===bgr[j];
 const quad=(x,y,w,h,pixel)=>{for(let py=Math.max(0,y);py<Math.min(height,y+h);py++)for(let px=Math.max(0,x);px<Math.min(width,x+w);px++)pixel(px,py,(py-y)*w+px-x,(py*width+px)*4);};
 for(const [i,k] of browserFrameGpuPoseDraws(data,phase)){
  const {erase:e,poses}=data.pets[i],p=poses[k],ex=e.x-data.x,ey=e.y-data.y;
  quad(ex,ey,e.width,e.height,(px,py,j,at)=>{if(equal(at,e.native,j*3))out.set([e.under[j*3+2],e.under[j*3+1],e.under[j*3],255],at);});
  quad(p.x-data.x,p.y-data.y,p.width,p.height,(px,py,j,at)=>{
   if(!p.mask[j])return;const x=px-ex,y=py-ey;
   if(x>=0&&y>=0&&x<e.width&&y<e.height&&!equal(at,e.native,(y*e.width+x)*3)&&!equal(at,e.under,(y*e.width+x)*3))return;
   out.set([p.pixels[j*3+2],p.pixels[j*3+1],p.pixels[j*3],255],at);});
 }
 return out;
}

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
  if(key==='getProgramParameter')return (_,p)=>p===constant('LINK_STATUS')?state.link!==false:0;
  if(key==='getError')return ()=>state.error;
  if(key==='isContextLost')return ()=>state.lost;
  if(key==='readPixels')return (x,y,w,h,f,t,out)=>{state.calls.push('readPixels');const pixels=state.readbacks.length?state.readbacks.shift():state.render?.(w,h);if(pixels)out.set(pixels);};
  if(['createProgram','createShader','createTexture'].includes(key))return ()=>({});
  return (...args)=>{state.calls.push(key);if(state.throwing===key)throw Error('injected '+key);state.arguments?.push([key,...args]);};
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
 const bytes=patch.width*patch.height*6+256+patch.layers.reduce((n,l)=>n+l.width*l.height*7,0);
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

// The presenter with the option: what reaches the visible canvas.
function presenting(state,setting){
 const frames=[];let next=1,now=1000;const view={...fakeView(state),performance:{now:()=>now},ImageData:class{constructor(data,width,height){Object.assign(this,{data,width,height});}},
  requestAnimationFrame:callback=>{frames.push({id:next,callback});return next++;},cancelAnimationFrame:id=>{const i=frames.findIndex(f=>f.id===id);if(i>=0)frames.splice(i,1);}};
 const presenter=createBrowserFramePresenter(view,setting===undefined?undefined:{gpuDrawing:setting}),calls=[],context={globalCompositeOperation:'source-over',clearRect:(...a)=>calls.push(['clearRect',...a]),drawImage:(source,...a)=>calls.push(['drawImage',source,...a]),putImageData:(image,x,y)=>calls.push(['putImageData',image.data,x,y])};
 const canvas={width:320,height:240,getContext:()=>context},bitmap={width:320,height:240,close(){}};
 return {presenter,calls,canvas,bitmap,run:time=>{for(const f of frames.splice(0))f.callback(time);},submit(id,motion,poses){now+=1000;presenter.submit(canvas,bitmap,motion,id);if(poses)presenter.submitPoses(canvas,{...poses,frame:id});return now;}};
}
const setting=enabled=>{const listeners=new Set();return {enabled,subscribe:f=>{listeners.add(f);return()=>listeners.delete(f);},set(value){this.enabled=value;for(const f of listeners)f(value);}};};
const memory=(entries=[])=>{const values=new Map(entries);return {values,getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};};
const phases=(p,start)=>{const seen=[];for(const offset of [0,17,34,51]){p.calls.length=0;p.run(start+offset);seen.push(p.calls.filter(c=>c[0]!=='drawImage'||c[1]!==p.bitmap).map(c=>c[0]));}return seen;};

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
 assert.deepEqual([row(node,'Show FPS / TPS overlay').style.top,row(node,'Use GPU drawing').style.top,row(node,'Use GPU drawing').dataset.optionsGroup],['31px','45px','display']);
 const group=node.children.find(c=>c.dataset.optionsGroup==='display'&&c.getAttribute('role')==='group');assert.deepEqual([group.style.top,group.style.height],['4px','56px'],'the rows fit the unchanged Display group');
 box.checked=true;box.fire('change');assert.equal(option.enabled,true);node.finish(2);assert.equal(option.enabled,false,'Cancel restores the choice');
 const kept=build({},option),keptBox=find(kept,'Use GPU drawing');keptBox.checked=true;keptBox.fire('change');kept.finish(0,null,{commandId:1});assert.equal(option.enabled,true,'OK keeps it');
 assert.equal(row(build({},null),'Show FPS / TPS overlay').style.top,'37px','without the option the overlay row stays where it was');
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
  assert.deepEqual([row(shown,'Use GPU drawing').style.top,row(shown,'Use GPU drawing').style.height],['45px','14px'],'on its one row in the unchanged Display group');grey.checked=true;grey.fire('change');assert.deepEqual([grey.checked,absent.enabled,[...held.values]],[false,false,entries]);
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
 const page=read('web/native-application-page.js'),host=read('web/browser-native-application-host.js'),worker=read('web/browser-native-application-worker.js'),application=readFileSync(new URL('../web/browser-native-application.js',import.meta.url),'latin1');
 assert.ok(page.includes("availability.hidden(BROWSER_GPU_DRAWING_CONTROL)?null:createBrowserGpuDrawingSetting({storage:optionStorage,detect:()=>detectBrowserGpu(view)})")&&page.includes('gpuDrawing:gpuDrawingSetting,'),'hidden: the setting is never created and nothing is detected');
 assert.ok(host.includes('createBrowserFramePresenter(view,{gpuDrawing})')&&host.includes("case 'gpuDrawing':gpuDrawing?.choose(data.v);break;")&&host.includes('gpuDrawing:gpuDrawing?{available:gpuDrawing.available===true,chosen:gpuDrawing.chosen??null}:null,')&&host.includes('drawing:bridge.presenter.drawing()'));
 assert.ok(worker.includes("createBrowserGpuDrawingSetting({detect:()=>gpu?.available===true,storage:{getItem:()=>typeof gpu?.chosen==='boolean'?String(gpu.chosen):null,setItem:(_key,value)=>post({k:'gpuDrawing',v:value==='true'}),removeItem:()=>post({k:'gpuDrawing',v:null})}})")&&worker.includes('frameRate,rateOverlay,gpuDrawing,voiceFeedback,'));
 assert.ok(application.includes('{interpolation:uiConfiguration.frameInterpolation,gpuDrawing}')&&application.includes('drawing:presenter.drawing?.()??null')&&application.includes('{uiConfiguration,frameRate,rateOverlay,gpuDrawing,'));
 assert.ok(read('petz/server.py').includes('"/browser-frame-gpu.js": ("browser-frame-gpu.js", "text/javascript; charset=utf-8"),')&&read('petz/server.py').includes('"/browser-gpu-detection.js": ("browser-gpu-detection.js", "text/javascript; charset=utf-8"),'),'the modules are served');
});
