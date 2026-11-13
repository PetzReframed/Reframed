// Port addition (not an original feature): General Options > Use GPU drawing, on by default where a GPU is
// detected (browser-gpu-detection.js) and never used elsewhere. Presentation only. The frame presenter composes the in-between phases of a frame (browser-frame-motion.js:
// composeBrowserFrameMotion, composeBrowserFramePoses) in JavaScript and puts the result on the visible
// canvas; with the option on, this module composes the same pixels in WebGL2 instead. Native drawing, the
// backing canvases, the published frame's full blit and the visible 2D canvases are unchanged.
//
// One private WebGL2 canvas (never in the page) serves every visible canvas. A frame's buffers are uploaded
// once, as integer textures: the motion patch's base (RGBA) and owner map, its moving layers' colour,
// underlay and mask packed in shelves, and a table of the moving layers' depths; for poses their base and
// each pet's native, underlay and pose pixels and masks. A phase is then drawn as the canvas path writes
// it, one quad per step in the same order, with texelFetch and integer comparisons only (no filtering,
// blending, dithering or antialiasing): the base, each moving layer's underlay where the layer is still
// topmost (back to front), each layer at its offset unless a static owner is in front (front to back); for
// poses the base, then per pet its underlay where the published pet shows and its pose where the pet or
// its underlay shows. The composed rectangle replaces the same rectangle of the visible canvas (clearRect,
// then drawImage of the WebGL canvas), as putImageData does. Pixels are exact for display pixels that are
// opaque or fully transparent, which is all native blits produce.
//
// The canvas path remains the reference and the fallback. motion() and poses() return false whenever the
// phase was not drawn here, and the presenter then composes it as before, so no phase is lost: without a
// WebGL2 context, while the context is lost (it resumes when the browser restores it), for a frame larger
// than the context's limits, and for good after a WebGL error or a failed check. Checks: at start (and
// after a restored context) a built-in sample frame is composed, read back from the context and from a 2D
// canvas it was copied to, and compared with the canvas path's bytes; the first BROWSER_FRAME_GPU_CHECKS
// real compositions are also read back and compared. WebGL errors are read while those checks run and after
// every allocation. state() reports the backend in use and counts of the work done (the FPS / TPS overlay
// shows the backend).
import {composeBrowserFrameMotion,composeBrowserFramePoses} from './browser-frame-motion.js';
import {browserGpuSoftwareRenderer} from './browser-gpu-detection.js';

export const BROWSER_FRAME_GPU_CHECKS=32;
// Rectangles [width,height] placed left to right in rows no wider than limit: {at:[[x,y],...],width,height},
// or null when they do not fit in limit x limit.
export function browserFrameGpuShelves(sizes,limit){
 const at=[];let x=0,y=0,row=0,width=0;
 for(const [w,h] of sizes){
  if(w>limit||h>limit)return null;
  if(x+w>limit){y+=row;x=0;row=0;}
  at.push([x,y]);x+=w;row=Math.max(row,h);width=Math.max(width,x);
 }
 return y+row>limit?null:{at,width,height:y+row};
}
// The steps of a motion phase after its base, in drawing order: [layer index, 0 underlay or 1 layer, x, y]
// (composeBrowserFrameMotion's two loops).
export function browserFrameGpuMotionDraws(patch,phase){
 const progress=Math.min(1,Math.max(0,phase)),draws=[];if(progress>=1)return draws;
 const moving=patch.layers.map((l,i)=>[l,i]).filter(([l])=>l.moving);
 for(const [l,i] of [...moving].sort((a,b)=>b[0].z-a[0].z))draws.push([i,0,l.left,l.top]);
 for(const [l,i] of [...moving].sort((a,b)=>a[0].z-b[0].z))draws.push([i,1,l.left+Math.round(l.dx*(1-progress)),l.top+Math.round(l.dy*(1-progress))]);
 return draws;
}
// The pets a poses phase draws: [pet index, pose index]. A pet without a pose for the phase stays as published.
export function browserFrameGpuPoseDraws(data,phase){
 return phase>=1?[]:data.pets.map((pet,i)=>[i,pet.poses.findIndex(p=>Math.abs(p.t-phase)<1e-9)]).filter(([,k])=>k>=0);
}
// A deterministic frame (a motion and its poses) for the start-up check and tests: every branch of both
// compositions occurs in it. Wider than 256 x 256 so the 2D canvas it is copied to is an accelerated one
// where the browser has such canvases.
export function browserFrameGpuSample(width=384,height=320){
 let seed=20261111;const next=n=>{seed=Math.imul(seed,1103515245)+12345>>>0;return (seed>>>16)%n;};
 const fill=(array,n,step=1)=>{for(let i=0;i<array.length;i+=step)array[i]=next(n);return array;};
 const rgba=n=>{const out=fill(new Uint8ClampedArray(n*4),256);for(let i=3;i<out.length;i+=4)out[i]=255;return out;};
 const layer=(z,left,top,w,h,dx,dy,moving=true)=>({z,left,top,width:w,height:h,dx,dy,moving,mask:fill(new Uint8Array(w*h),3),color:fill(new Uint8Array(w*h*3),256),under:fill(new Uint8Array(w*h*3),256)});
 const layers=[layer(5,width-150,40,180,150,-31,17),layer(2,-20,-10,200,170,23,-9),layer(300,90,150,160,140,7,40),layer(4,10,200,60,60,0,0,false)];
 const owner=new Uint16Array(width*height),depths=[0,2,4,5,7,300,301];for(let i=0;i<owner.length;i++)owner[i]=depths[next(depths.length)];
 const motion={patch:{x:0,y:0,width,height,owner,layers},base:rgba(width*height)};
 const base=rgba(width*height),erase={x:40,y:30,width:150,height:200,native:fill(new Uint8Array(150*200*3),256),under:fill(new Uint8Array(150*200*3),256)};
 // The published pet shows in a third of its rectangle and its underlay in another third.
 for(let y=0;y<erase.height;y++)for(let x=0;x<erase.width;x++){const from=next(3)===0?erase.native:next(2)===0?erase.under:null,j=(y*erase.width+x)*3,i=((erase.y+y)*width+erase.x+x)*4;if(from){base[i]=from[j+2];base[i+1]=from[j+1];base[i+2]=from[j];}}
 const pose=(t,x,y,w,h)=>({t,x,y,width:w,height:h,pixels:fill(new Uint8Array(w*h*3),256),mask:fill(new Uint8Array(w*h),2)});
 const outside={x:width-100,y:height-90,width:140,height:120,native:fill(new Uint8Array(140*120*3),256),under:fill(new Uint8Array(140*120*3),256)};
 const pets=[{erase,poses:[pose(1/3,20,10,190,230),pose(2/3,30,20,170,215)]},{erase:outside,poses:[pose(1/3,width-130,height-110,120,100)]}];
 return {motion,poses:{frame:1,x:0,y:0,width,height,base,pets}};
}

const VERTEX=`#version 300 es
uniform ivec4 uRect;uniform ivec2 uView;
void main(){vec2 p=vec2(uRect.xy)+vec2(gl_VertexID&1,gl_VertexID>>1)*vec2(uRect.zw);gl_Position=vec4(p.x/float(uView.x)*2.-1.,1.-p.y/float(uView.y)*2.,0,1);}`;
// at(): the fragment's pixel, y down, in the composed rectangle (drawn in the canvas's bottom-left corner).
// Colour textures hold the frame's BGR bytes; put() writes one as RGB.
const HEAD=`#version 300 es
precision highp float;precision highp int;precision highp usampler2D;
uniform ivec4 uRect;uniform ivec2 uView;out vec4 o;
ivec2 at(){return ivec2(int(gl_FragCoord.x),uView.y-1-int(gl_FragCoord.y));}
void put(uvec3 c){o=vec4(vec3(c.bgr)/255.,1);}
`;
const COPY=HEAD+`uniform usampler2D uBase;
void main(){uvec4 c=texelFetch(uBase,at(),0);float a=float(c.a)/255.;o=vec4(vec3(c.rgb)/255.*a,a);}`;
const LAYER=HEAD+`uniform usampler2D uOwner,uLut,uRgb,uMask;uniform ivec2 uMaskAt,uColorAt;uniform uint uZ,uTop;uniform int uDraw;
void main(){ivec2 p=at(),l=p-uRect.xy;if(texelFetch(uMask,uMaskAt+l,0).r==0u)discard;uint front=texelFetch(uOwner,p,0).r;
 if(uDraw==0?front!=uZ:front>uZ&&(front>uTop||texelFetch(uLut,ivec2(int(front&255u),int(front>>8u)),0).r==0u))discard;
 put(texelFetch(uRgb,uColorAt+l,0).rgb);}`;
const POSE=HEAD+`uniform usampler2D uBase,uRgb,uMask;uniform ivec2 uMaskAt,uColorAt,uNativeAt,uUnderAt;uniform ivec4 uErase;uniform int uDraw;
void main(){ivec2 p=at(),l=p-uRect.xy;uvec3 b=texelFetch(uBase,p,0).rgb;
 if(uDraw==0){if(b!=texelFetch(uRgb,uNativeAt+l,0).bgr)discard;put(texelFetch(uRgb,uUnderAt+l,0).rgb);return;}
 if(texelFetch(uMask,uMaskAt+l,0).r==0u)discard;ivec2 e=p-uErase.xy;
 if(e.x>=0&&e.y>=0&&e.x<uErase.z&&e.y<uErase.w&&b!=texelFetch(uRgb,uNativeAt+e,0).bgr&&b!=texelFetch(uRgb,uUnderAt+e,0).bgr)discard;
 put(texelFetch(uRgb,uColorAt+l,0).rgb);}`;
const bytes=array=>new Uint8Array(array.buffer,array.byteOffset,array.byteLength);

// view: the page's window. onChange() is called when the backend stops or resumes drawing by itself (a lost
// or restored context, an error, a failed check). Nothing here throws.
export function createBrowserFrameGpu(view,{checks=BROWSER_FRAME_GPU_CHECKS,onChange=()=>{}}={}){
 const counts={motion:0,poses:0,fallbacks:0,checked:0,draws:0,uploads:0,uploadBytes:0,copiedPixels:0};
 let canvas=null,gl=null,ready=false,stopped=false,reason='unavailable',renderer=null,limit=0,grew=false,P=null,T=null,loaded={motion:null,poses:null,at:null,poseAt:null};
 function program(fragment,samplers){
  const id=gl.createProgram(),uniforms={};
  for(const [type,source] of [[gl.VERTEX_SHADER,VERTEX],[gl.FRAGMENT_SHADER,fragment]]){const shader=gl.createShader(type);gl.shaderSource(shader,source);gl.compileShader(shader);gl.attachShader(id,shader);}
  gl.linkProgram(id);if(!gl.getProgramParameter(id,gl.LINK_STATUS))throw Error('WebGL program: '+gl.getProgramInfoLog(id));
  gl.useProgram(id);
  for(let i=0;i<gl.getProgramParameter(id,gl.ACTIVE_UNIFORMS);i++){const {name}=gl.getActiveUniform(id,i);uniforms[name]=gl.getUniformLocation(id,name);}
  for(const [name,texture] of Object.entries(samplers))gl.uniform1i(uniforms[name],texture.unit);
  return {id,uniforms};
 }
 // Each texture keeps its own unit and only grows.
 function texture(unit,internal,format,type,size){
  const t={unit,internal,format,type,size,width:0,height:0};gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
  for(const [key,value] of [[gl.TEXTURE_MIN_FILTER,gl.NEAREST],[gl.TEXTURE_MAG_FILTER,gl.NEAREST],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,key,value);
  return t;
 }
 const grown=(have,need)=>have>=need?have:Math.min(limit,need+63&~63);
 function fit(t,width,height){
  gl.activeTexture(gl.TEXTURE0+t.unit);if(width<=t.width&&height<=t.height)return;
  t.width=grown(t.width,width);t.height=grown(t.height,height);gl.texImage2D(gl.TEXTURE_2D,0,t.internal,t.width,t.height,0,t.format,t.type,null);grew=true;
 }
 // After fit(t): t's unit is the active one.
 function put(t,[x,y],width,height,data){gl.texSubImage2D(gl.TEXTURE_2D,0,x,y,width,height,t.format,t.type,data);counts.uploads++;counts.uploadBytes+=width*height*t.size;}
 function setup(){
  const info=gl.getExtension('WEBGL_debug_renderer_info');renderer=String(gl.getParameter(info?info.UNMASKED_RENDERER_WEBGL:gl.RENDERER));
  limit=Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE),gl.getParameter(gl.MAX_RENDERBUFFER_SIZE),...gl.getParameter(gl.MAX_VIEWPORT_DIMS));
  gl.disable(gl.DITHER);gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);gl.pixelStorei(gl.PACK_ALIGNMENT,1);
  const rgba=[gl.RGBA8UI,gl.RGBA_INTEGER,gl.UNSIGNED_BYTE,4],rgb=[gl.RGB8UI,gl.RGB_INTEGER,gl.UNSIGNED_BYTE,3],r8=[gl.R8UI,gl.RED_INTEGER,gl.UNSIGNED_BYTE,1];
  T={base:texture(0,...rgba),owner:texture(1,gl.R16UI,gl.RED_INTEGER,gl.UNSIGNED_SHORT,2),lut:texture(2,...r8),rgb:texture(3,...rgb),mask:texture(4,...r8),poseBase:texture(5,...rgba),poseRgb:texture(6,...rgb),poseMask:texture(7,...r8)};
  fit(T.lut,256,256);
  P={copy:program(COPY,{}),layer:program(LAYER,{uOwner:T.owner,uLut:T.lut,uRgb:T.rgb,uMask:T.mask}),pose:program(POSE,{uBase:T.poseBase,uRgb:T.poseRgb,uMask:T.poseMask})};
  loaded={motion:null,poses:null,at:null,poseAt:null};grew=true;
 }
 function quad(p,x,y,width,height){gl.uniform4i(p.uniforms.uRect,x,y,width,height);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);counts.draws++;}
 function use(p,width,height){gl.useProgram(p.id);gl.uniform2i(p.uniforms.uView,width,height);return p.uniforms;}
 function loadMotion(motion){
  const {patch,base}=motion,{width,height,owner,layers}=patch,sizes=layers.map(l=>[l.width,l.height]);
  const rgb=browserFrameGpuShelves(sizes.flatMap(size=>[size,size]),limit),mask=browserFrameGpuShelves(sizes,limit);
  if(!rgb||!mask||base.length!==width*height*4||owner.length!==width*height||owner.BYTES_PER_ELEMENT!==2||layers.some(l=>l.mask.length!==l.width*l.height||l.color.length!==l.mask.length*3||l.under.length!==l.color.length))return false;
  let top=0;for(const l of layers)if(l.moving&&l.z>top)top=l.z;
  const lut=new Uint8Array(((top>>8)+1)*256);for(const l of layers)if(l.moving)lut[l.z]=1;
  fit(T.base,width,height);put(T.base,[0,0],width,height,bytes(base));fit(T.owner,width,height);put(T.owner,[0,0],width,height,owner);fit(T.lut,256,256);put(T.lut,[0,0],256,lut.length>>8,lut);
  fit(T.rgb,rgb.width,rgb.height);layers.forEach((l,i)=>{put(T.rgb,rgb.at[2*i],l.width,l.height,bytes(l.color));put(T.rgb,rgb.at[2*i+1],l.width,l.height,bytes(l.under));});
  fit(T.mask,mask.width,mask.height);layers.forEach((l,i)=>put(T.mask,mask.at[i],l.width,l.height,bytes(l.mask)));
  loaded.motion=motion;loaded.at={rgb:rgb.at,mask:mask.at,top};return true;
 }
 function drawMotion(motion,phase){
  if(loaded.motion!==motion&&!loadMotion(motion))return false;
  const {patch}=motion,{width,height,layers}=patch,{rgb,mask,top}=loaded.at;
  gl.uniform1i(use(P.copy,width,height).uBase,T.base.unit);quad(P.copy,0,0,width,height);
  const draws=browserFrameGpuMotionDraws(patch,phase);if(!draws.length)return true;
  const u=use(P.layer,width,height);gl.uniform1ui(u.uTop,top);
  for(const [i,draw,x,y] of draws){const l=layers[i];gl.uniform1i(u.uDraw,draw);gl.uniform1ui(u.uZ,l.z);gl.uniform2i(u.uMaskAt,...mask[i]);gl.uniform2i(u.uColorAt,...rgb[2*i+1-draw]);quad(P.layer,x,y,l.width,l.height);}
  return true;
 }
 function loadPoses(data){
  const rgbSizes=[],maskSizes=[];
  if(data.base.length!==data.width*data.height*4)return false;
  for(const {erase:e,poses} of data.pets){
   if(e.native.length!==e.width*e.height*3||e.under.length!==e.native.length)return false;
   rgbSizes.push([e.width,e.height],[e.width,e.height]);
   for(const p of poses){if(p.pixels.length!==p.width*p.height*3||p.mask.length!==p.width*p.height)return false;rgbSizes.push([p.width,p.height]);maskSizes.push([p.width,p.height]);}
  }
  const rgb=browserFrameGpuShelves(rgbSizes,limit),mask=browserFrameGpuShelves(maskSizes,limit);if(!rgb||!mask)return false;
  fit(T.poseBase,data.width,data.height);put(T.poseBase,[0,0],data.width,data.height,bytes(data.base));
  const at=[];let r=0,m=0;
  fit(T.poseRgb,rgb.width,rgb.height);
  for(const {erase:e,poses} of data.pets){
   const pet={native:rgb.at[r++],under:rgb.at[r++],poses:[]};at.push(pet);put(T.poseRgb,pet.native,e.width,e.height,bytes(e.native));put(T.poseRgb,pet.under,e.width,e.height,bytes(e.under));
   for(const p of poses){pet.poses.push({pixels:rgb.at[r],mask:mask.at[m++]});put(T.poseRgb,rgb.at[r++],p.width,p.height,bytes(p.pixels));}
  }
  fit(T.poseMask,mask.width,mask.height);data.pets.forEach((pet,i)=>pet.poses.forEach((p,k)=>put(T.poseMask,at[i].poses[k].mask,p.width,p.height,bytes(p.mask))));
  loaded.poses=data;loaded.poseAt=at;return true;
 }
 function drawPoses(data,phase){
  if(loaded.poses!==data&&!loadPoses(data))return false;
  const {width,height}=data;
  gl.uniform1i(use(P.copy,width,height).uBase,T.poseBase.unit);quad(P.copy,0,0,width,height);
  const draws=browserFrameGpuPoseDraws(data,phase);if(!draws.length)return true;
  const u=use(P.pose,width,height);
  for(const [i,k] of draws){
   const {erase:e,poses}=data.pets[i],p=poses[k],at=loaded.poseAt[i],ex=e.x-data.x,ey=e.y-data.y;
   gl.uniform2i(u.uNativeAt,...at.native);gl.uniform2i(u.uUnderAt,...at.under);
   gl.uniform1i(u.uDraw,0);quad(P.pose,ex,ey,e.width,e.height);
   gl.uniform1i(u.uDraw,1);gl.uniform4i(u.uErase,ex,ey,e.width,e.height);gl.uniform2i(u.uMaskAt,...at.poses[k].mask);gl.uniform2i(u.uColorAt,...at.poses[k].pixels);quad(P.pose,p.x-data.x,p.y-data.y,p.width,p.height);
  }
  return true;
 }
 // The context's pixels (premultiplied, bottom row first) against the canvas path's RGBA.
 function matches(expected,width,height){
  const got=new Uint8Array(width*height*4);gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,got);
  for(let y=0,i=0;y<height;y++)for(let x=0,j=(height-1-y)*width*4;x<width;x++,i+=4,j+=4){
   const a=expected[i+3];if(got[j+3]!==a||got[j]!==Math.round(expected[i]*a/255)||got[j+1]!==Math.round(expected[i+1]*a/255)||got[j+2]!==Math.round(expected[i+2]*a/255))return false;
  }
  return true;
 }
 function release(){
  ready=false;stopped=true;if(!canvas)return;
  canvas.removeEventListener('webglcontextlost',lost);canvas.removeEventListener('webglcontextrestored',restored);
  try{gl?.getExtension('WEBGL_lose_context')?.loseContext();}catch{}
 }
 function fail(why){release();reason=why;onChange();return false;}
 function lost(event){event?.preventDefault();if(stopped||!ready&&reason==='lost')return;ready=false;reason='lost';onChange();}
 function restored(){if(stopped)return;try{setup();if(!check())return;}catch{fail('error');return;}ready=true;reason=null;onChange();}
 // Draws one phase and copies it over (x, y) of context's canvas. false: nothing usable was drawn.
 function compose(context,x,y,width,height,draw,expected,verify){
  if(gl.isContextLost()){lost();return false;}
  if(!(width>0&&height>0&&width<=limit&&height<=limit))return false;
  if(canvas.width<width||canvas.height<height){canvas.width=grown(canvas.width,width);canvas.height=grown(canvas.height,height);grew=true;}
  if(gl.drawingBufferWidth!==canvas.width||gl.drawingBufferHeight!==canvas.height)return false;
  gl.viewport(0,0,width,height);
  if(!draw())return false;
  const strict=verify||grew;grew=false;
  if(strict&&gl.getError()!==gl.NO_ERROR)return fail('error');
  if(verify&&!matches(expected(),width,height))return fail('check');
  context.clearRect(x,y,width,height);context.drawImage(canvas,0,canvas.height-height,width,height,x,y,width,height);counts.copiedPixels+=width*height;
  if(gl.isContextLost()){lost();return false;}
  return true;
 }
 // The sample frame through the whole path: the context's pixels, then a 2D canvas's after the copy (one
 // readback per canvas, so each is still the kind of canvas a visible one is). false: not usable now.
 function check(){
  const {motion,poses}=browserFrameGpuSample(),{width,height}=motion.patch,doc=view.document;
  for(const [draw,expected] of [[()=>drawMotion(motion,1/3),()=>composeBrowserFrameMotion(motion.patch,motion.base,1/3)],[()=>drawPoses(poses,1/3),()=>composeBrowserFramePoses(poses,1/3)],[()=>drawMotion(motion,1),()=>composeBrowserFrameMotion(motion.patch,motion.base,1)]]){
   const scratch=doc.createElement('canvas');scratch.width=width;scratch.height=height;const context=scratch.getContext('2d'),want=expected();
   if(!compose(context,0,0,width,height,draw,()=>want,true)){if(!stopped&&!gl.isContextLost())fail('check');return false;}
   const got=context.getImageData(0,0,width,height).data;for(let i=0;i<want.length;i++)if(got[i]!==want[i])return fail('check');
  }
  loaded.motion=loaded.poses=null;for(const key in counts)counts[key]=0;return true;
 }
 function run(kind,context,x,y,width,height,draw,expected){
  if(!ready)return false;
  try{
   const verify=counts.checked<checks;
   if(compose(context,x,y,width,height,draw,expected,verify)){counts[kind]++;if(verify)counts.checked++;return true;}
   if(ready)counts.fallbacks++;
  }catch{fail('error');}
  return false;
 }
 try{
  canvas=view.document.createElement('canvas');canvas.width=canvas.height=64;
  canvas.addEventListener('webglcontextlost',lost);canvas.addEventListener('webglcontextrestored',restored);
  gl=canvas.getContext('webgl2',{alpha:true,premultipliedAlpha:true,antialias:false,depth:false,stencil:false,preserveDrawingBuffer:false});
  if(gl){setup();if(check()){ready=true;reason=null;}}
 }catch{if(!stopped){release();reason=gl?'error':'unavailable';}}
 return Object.freeze({
  // The presenter's two compositions: (context of the visible canvas, the frame's data, phase) => drawn.
  motion:(context,motion,phase)=>run('motion',context,motion.patch.x,motion.patch.y,motion.patch.width,motion.patch.height,()=>drawMotion(motion,phase),()=>composeBrowserFrameMotion(motion.patch,motion.base,phase)),
  poses:(context,data,phase)=>run('poses',context,data.x,data.y,data.width,data.height,()=>drawPoses(data,phase),()=>composeBrowserFramePoses(data,phase)),
  // backend: 'gpu' while phases are composed here, else 'canvas' with reason 'unavailable' (no WebGL2
  // context), 'lost', 'check' or 'error'. software: the context is a software renderer. motion and poses
  // count the phases composed here, checked those also compared with the canvas path, fallbacks the phases
  // left to the canvas path while the backend was 'gpu' (a frame beyond the context's limits), draws the
  // draw calls, uploads and uploadBytes the texture uploads, copiedPixels the pixels copied to visible canvases.
  state:()=>({backend:ready?'gpu':'canvas',reason:ready?null:reason,renderer,software:renderer!==null&&browserGpuSoftwareRenderer(renderer),...counts}),
  dispose(){release();reason='unavailable';},
 });
}
