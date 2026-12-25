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
// poses the base, then native underlays front to back, then each intermediate pose where the pet or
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
import {composeBrowserFrameMotion,composeBrowserFramePoses,higherBrowserPoseErases} from './browser-frame-motion.js';
import {browserGpuSoftwareRenderer} from './browser-gpu-detection.js';
import {createBrowserWebgl2SceneRenderer} from './browser-webgl2-scene-renderer.js';

export const BROWSER_FRAME_GPU_CHECKS=32;
// Rectangles [width,height] placed left to right in rows no wider than limit: {at:[[x,y],...],width,height},
// or null when they do not fit in limit x limit.
export function browserFrameGpuShelves(sizes,limit){
 return layOutShelves(sizes,limit,[]);
}
function layOutShelves(sizes,limit,at){
 let x=0,y=0,row=0,width=0;
 for(const [w,h] of sizes){
  if(w>limit||h>limit)return null;
  if(x+w>limit){y+=row;x=0;row=0;}
  if(at)at.push([x,y]);
  x+=w;row=Math.max(row,h);width=Math.max(width,x);
 }
 return y+row>limit?null:{at,width,height:y+row};
}
// The steps of a motion phase after its base, in drawing order: [layer index, 0 underlay or 1 layer, x, y]
// (composeBrowserFrameMotion's two loops).
export function browserFrameGpuMotionDraws(patch,phase){
 const progress=Math.min(1,Math.max(0,phase)),draws=[];if(progress>=1)return draws;
 const layers=Object.getOwnPropertyDescriptor(patch,'layers')?.value;
 // Native captures publish layers in strictly increasing paint depth.
 // Equal depths in external packets need the stable order of each sort.
 let ordered=Array.isArray(layers)&&layers.length>0&&Object.getPrototypeOf(layers)===Array.prototype&&!Object.hasOwn(layers,'map'),previous=-Infinity;
 if(ordered&&layers.length===1&&!Object.hasOwn(layers,'constructor')){
  const l=Object.getOwnPropertyDescriptor(layers,0)?.value;
  // Neither one-element sort compares depth. Keep the layer selected by
  // the moving predicate even if a coordinate getter changes its array slot.
  if(l){
   if(l.moving){
    draws.push([0,0,l.left,l.top]);
    draws.push([0,1,l.left+Math.round(l.dx*(1-progress)),l.top+Math.round(l.dy*(1-progress))]);
   }
   return draws;
  }
 }
 for(let i=0;ordered&&i<layers.length;i++){
  // Probe data descriptors without calling an accessor. Its first read
  // belongs to the original map/filter/sort pass and can change later rows.
  const l=Object.getOwnPropertyDescriptor(layers,i)?.value;
  if(!l){ordered=false;break;}
  const moving=Object.getOwnPropertyDescriptor(l,'moving')?.value;
  if(moving===false)continue;
  const depth=Object.getOwnPropertyDescriptor(l,'z')?.value;
  ordered=moving===true&&typeof depth==='number'&&previous<depth;
  if(ordered)for(const key of ['left','top','dx','dy']){
   if(typeof Object.getOwnPropertyDescriptor(l,key)?.value!=='number'){ordered=false;break;}
  }
  previous=depth;
 }
 if(ordered){
  for(let i=layers.length-1;i>=0;i--){
   const l=layers[i];if(l.moving)draws.push([i,0,l.left,l.top]);
  }
  for(let i=0;i<layers.length;i++){
   const l=layers[i];if(l.moving)draws.push([i,1,l.left+Math.round(l.dx*(1-progress)),l.top+Math.round(l.dy*(1-progress))]);
  }
  return draws;
 }
 const moving=patch.layers.map((l,i)=>[l,i]).filter(([l])=>l.moving);
 for(const [l,i] of [...moving].sort((a,b)=>b[0].z-a[0].z))draws.push([i,0,l.left,l.top]);
 for(const [l,i] of moving.sort((a,b)=>a[0].z-b[0].z))draws.push([i,1,l.left+Math.round(l.dx*(1-progress)),l.top+Math.round(l.dy*(1-progress))]);
 return draws;
}
// The pets a poses phase draws: [pet index, pose index] (-1 when driven by a GPU scenePose display-list packet).
// A pet without a pose for the phase stays as published.
export function browserFrameGpuPoseDraws(data,phase){
 if(phase>=1)return [];
 const matchesPhase=pose=>Math.abs(pose.t-phase)<1e-9;
 return data.pets.reduce((draws,pet,i)=>{
  const index=pet.poses.findIndex(matchesPhase);
  if(index>=0)draws.push([i,index]);
  else if(pet.scenePose)draws.push([i,-1]);
  return draws;
 },[]);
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
 // A front pet covers two pixels of the first. When it moves away, one
 // pixel must show the rear pet's intermediate ink and the other the room.
 // These pixels go through both existing startup readbacks.
 if(erase.x+2<width&&erase.y<height){
  const p=pets[0].poses[0],k=(erase.y-p.y)*p.width+erase.x-p.x;
  erase.under.fill(10,0,6);erase.native.fill(40,0,6);
  for(let x=0;x<2;x++){const i=((erase.y*width)+erase.x+x)*4;base.fill(80,i,i+3);}
  p.mask[k]=1;p.mask[k+1]=0;p.pixels.fill(45,k*3,k*3+3);
  pets.push({erase:{x:erase.x,y:erase.y,width:2,height:1,native:new Uint8Array(6).fill(80),under:new Uint8Array(6).fill(40)},
   poses:[{x:erase.x+2,y:erase.y,width:1,height:1,t:1/3,pixels:Uint8Array.of(85,85,85),mask:Uint8Array.of(1)}]});
 }
 return {motion,poses:{frame:1,x:0,y:0,width,height,base,pets}};
}

const VERTEX=`#version 300 es
uniform ivec4 uRect;uniform ivec2 uView;
void main(){vec2 p=vec2(uRect.xy)+vec2(gl_VertexID&1,gl_VertexID>>1)*vec2(uRect.zw);gl_Position=vec4(p.x/float(uView.x)*2.-1.,1.-p.y/float(uView.y)*2.,0,1);}`;
// at(): the fragment's pixel, y down, in the composed rectangle (drawn in the canvas's bottom-left corner).
// Colour textures hold the frame's BGR bytes; put() writes one as RGB.
const HEAD=`#version 300 es
precision highp float;precision highp int;precision highp usampler2D;
uniform ivec4 uRect;uniform ivec2 uView;uniform bool uDesktop;out vec4 o;
ivec2 at(){return ivec2(int(gl_FragCoord.x),uView.y-1-int(gl_FragCoord.y));}
void put(uvec3 c){o=uDesktop&&all(equal(c,uvec3(3u,254u,1u)))?vec4(0.):vec4(vec3(c.bgr)/255.,1);}
`;
const COPY=HEAD+`uniform usampler2D uBase;
void main(){uvec4 c=texelFetch(uBase,at(),0);float a=float(c.a)/255.;o=vec4(vec3(c.rgb)/255.*a,a);}`;
const LAYER=HEAD+`uniform usampler2D uOwner,uLut,uRgb,uMask;uniform ivec2 uMaskAt,uColorAt;uniform uint uZ,uTop;uniform int uDraw;
void main(){ivec2 p=at(),l=p-uRect.xy;if(texelFetch(uMask,uMaskAt+l,0).r==0u)discard;uint front=texelFetch(uOwner,p,0).r;
 if(uDraw==0?front!=uZ:front>uZ&&(front>uTop||texelFetch(uLut,ivec2(int(front&255u),int(front>>8u)),0).r==0u))discard;
 put(texelFetch(uRgb,uColorAt+l,0).rgb);}`;
const LAYER_INST_VERT=`#version 300 es
precision highp float;precision highp int;
layout(location=0) in ivec4 aRect;
layout(location=1) in ivec4 aAtlas;
layout(location=2) in ivec2 aMeta;
uniform ivec2 uView;
flat out ivec2 vOrigin;flat out ivec4 vAtlas;flat out ivec2 vMeta;
void main(){
 vec2 p=vec2(aRect.xy)+vec2(gl_VertexID&1,gl_VertexID>>1)*vec2(aRect.zw);
 gl_Position=vec4(p.x/float(uView.x)*2.-1.,1.-p.y/float(uView.y)*2.,0,1);
 vOrigin=aRect.xy;vAtlas=aAtlas;vMeta=aMeta;
}`;
const LAYER_INST_FRAG=`#version 300 es
precision highp float;precision highp int;precision highp usampler2D;
uniform ivec2 uView;uniform bool uDesktop;uniform uint uTop;
uniform usampler2D uOwner,uLut,uRgb,uMask;
flat in ivec2 vOrigin;flat in ivec4 vAtlas;flat in ivec2 vMeta;
out vec4 o;
ivec2 at(){return ivec2(int(gl_FragCoord.x),uView.y-1-int(gl_FragCoord.y));}
void put(uvec3 c){o=uDesktop&&all(equal(c,uvec3(3u,254u,1u)))?vec4(0.):vec4(vec3(c.bgr)/255.,1);}
void main(){
 ivec2 p=at(),l=p-vOrigin;
 if(texelFetch(uMask,vAtlas.xy+l,0).r==0u)discard;
 uint front=texelFetch(uOwner,p,0).r,z=uint(vMeta.x);
 if(vMeta.y==0?front!=z:front>z&&(front>uTop||texelFetch(uLut,ivec2(int(front&255u),int(front>>8u)),0).r==0u))discard;
 put(texelFetch(uRgb,vAtlas.zw+l,0).rgb);
}`;
// Larger stacks use the presenter's CPU compositor for that phase. WebGL
// needs only the intersecting rectangles in front of the current pet.
const MAX_HIGHER_POSE_RECTS=8;
const POSE=HEAD+`uniform usampler2D uBase,uRgb,uMask;uniform ivec2 uMaskAt,uColorAt;uniform ivec4 uEraseAt,uErase;uniform int uDraw;
uniform int uPeelCount;uniform ivec4 uPeelRect[${MAX_HIGHER_POSE_RECTS}],uPeelAt[${MAX_HIGHER_POSE_RECTS}];
void main(){ivec2 p=at(),l=p-uRect.xy,e=p-uErase.xy;
 if(uDraw!=0){
  if(texelFetch(uMask,uMaskAt+l,0).r==0u)discard;
  if(any(lessThan(e,ivec2(0)))||any(greaterThanEqual(e,uErase.zw))){put(texelFetch(uRgb,uColorAt+l,0).rgb);return;}
 }
 uvec4 base=texelFetch(uBase,p,0);uvec3 b=uDesktop&&base.a==0u?uvec3(1u,254u,3u):base.rgb;
 for(int i=0;i<uPeelCount;i++){
  ivec4 rect=uPeelRect[i];ivec2 xy=p-rect.xy;
  if(any(lessThan(xy,ivec2(0)))||any(greaterThanEqual(xy,rect.zw)))continue;
  ivec4 offsets=uPeelAt[i];
  if(b==texelFetch(uRgb,offsets.xy+xy,0).bgr)b=texelFetch(uRgb,offsets.zw+xy,0).bgr;
 }
 if(uDraw==0){if(b!=texelFetch(uRgb,uEraseAt.xy+l,0).bgr)discard;put(texelFetch(uRgb,uEraseAt.zw+l,0).rgb);return;}
 if(b!=texelFetch(uRgb,uEraseAt.xy+e,0).bgr&&b!=texelFetch(uRgb,uEraseAt.zw+e,0).bgr)discard;
 put(texelFetch(uRgb,uColorAt+l,0).rgb);}`;
//Canonical byte planes already have the exact upload range; other views keep
//the original conversion and metadata-read order. No new retained owner.
const plainBytes=array=>ArrayBuffer.isView(array)&&Object.getPrototypeOf(array)===Uint8Array.prototype&&!Object.hasOwn(array,'buffer')&&!Object.hasOwn(array,'byteOffset')&&!Object.hasOwn(array,'byteLength');
const fixedPoseBytes=array=>plainBytes(array)&&array.buffer instanceof ArrayBuffer&&!array.buffer.resizable;
const verificationSet=Uint8ClampedArray.prototype.set;
function comparisonScratch(loan,base){
 return loan&&ArrayBuffer.isView(base)&&Object.getPrototypeOf(base)===Uint8ClampedArray.prototype&&
  !Object.hasOwn(base,'length')&&base.length===loan.length&&loan.set===verificationSet?loan:null;
}
const bytes=array=>plainBytes(array)?array:new Uint8Array(array.buffer,array.byteOffset,array.byteLength);

// view: the page's window. onChange() is called when the backend stops or resumes drawing by itself (a lost
// or restored context, an error, a failed check). Nothing here throws.
export function createBrowserFrameGpu(view,{checks=BROWSER_FRAME_GPU_CHECKS,onChange=()=>{}}={}){
 const counts={motion:0,poses:0,fallbacks:0,checked:0,draws:0,uploads:0,uploadBytes:0,copiedPixels:0};
 let canvas=null,gl=null,ready=false,stopped=false,reason='unavailable',renderer=null,limit=0,grew=false,P=null,T=null,scene=null,motionInst=null,rgbAtlasScratch=null,maskAtlasScratch=null,loaded={motion:null,poses:null,at:null,poseAt:null};
 let verificationPixels=null,verificationReference=null;
 function program(fragment,samplers,vertexSource=VERTEX){
  const id=gl.createProgram(),uniforms={};
  for(const [type,source] of [[gl.VERTEX_SHADER,vertexSource],[gl.FRAGMENT_SHADER,fragment]]){const shader=gl.createShader(type);gl.shaderSource(shader,source);gl.compileShader(shader);gl.attachShader(id,shader);}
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
 const grownTex=(have,need)=>have>=need?have:Math.min(limit,Math.max(have*2,(need+63)&~63));
 function fit(t,width,height){
  gl.activeTexture(gl.TEXTURE0+t.unit);if(width<=t.width&&height<=t.height)return false;
  t.width=t===T.lut?grown(t.width,width):grownTex(t.width,width);
  // The depth lookup uses the high byte as its row. Most rooms use only row zero.
  t.height=t===T.lut?Math.min(limit,256,Math.max(height,2*t.height)):grownTex(t.height,height);
  gl.texImage2D(gl.TEXTURE_2D,0,t.internal,t.width,t.height,0,t.format,t.type,null);grew=true;return true;
 }
 // After fit(t): t's unit is the active one.
 function put(t,[x,y],width,height,data){gl.texSubImage2D(gl.TEXTURE_2D,0,x,y,width,height,t.format,t.type,data);counts.uploads++;counts.uploadBytes+=width*height*t.size;}
 function setup(){
  const info=gl.getExtension('WEBGL_debug_renderer_info');renderer=String(gl.getParameter(info?info.UNMASKED_RENDERER_WEBGL:gl.RENDERER));
  limit=Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE),gl.getParameter(gl.MAX_RENDERBUFFER_SIZE),...gl.getParameter(gl.MAX_VIEWPORT_DIMS));
  gl.disable(gl.DITHER);gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);gl.pixelStorei(gl.PACK_ALIGNMENT,1);
  const rgba=[gl.RGBA8UI,gl.RGBA_INTEGER,gl.UNSIGNED_BYTE,4],rgb=[gl.RGB8UI,gl.RGB_INTEGER,gl.UNSIGNED_BYTE,3],r8=[gl.R8UI,gl.RED_INTEGER,gl.UNSIGNED_BYTE,1];
  T={base:texture(0,...rgba),owner:texture(1,gl.R16UI,gl.RED_INTEGER,gl.UNSIGNED_SHORT,2),lut:texture(2,...r8),rgb:texture(3,...rgb),mask:texture(4,...r8),poseBase:texture(5,...rgba),poseRgb:texture(6,...rgb),poseMask:texture(7,...r8)};
  fit(T.lut,256,1);
  P={copy:program(COPY,{}),layer:program(LAYER,{uOwner:T.owner,uLut:T.lut,uRgb:T.rgb,uMask:T.mask}),pose:program(POSE,{uBase:T.poseBase,uRgb:T.poseRgb,uMask:T.poseMask})};
  scene=null;motionInst=null;
  loaded={motion:null,poses:null,at:null,poseAt:null};grew=true;
 }
 function ensureMotionInstanced(){
  if(motionInst)return motionInst;
  if(typeof gl?.createVertexArray!=='function'||typeof gl?.drawArraysInstanced!=='function'||typeof gl?.vertexAttribIPointer!=='function')return null;
  const prog=program(LAYER_INST_FRAG,{uOwner:T.owner,uLut:T.lut,uRgb:T.rgb,uMask:T.mask},LAYER_INST_VERT);
  const vao=gl.createVertexArray(),vbo=gl.createBuffer();
  gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,vbo);
  gl.enableVertexAttribArray(0);gl.vertexAttribIPointer(0,4,gl.INT,40,0);gl.vertexAttribDivisor(0,1);
  gl.enableVertexAttribArray(1);gl.vertexAttribIPointer(1,4,gl.INT,40,16);gl.vertexAttribDivisor(1,1);
  gl.enableVertexAttribArray(2);gl.vertexAttribIPointer(2,2,gl.INT,40,32);gl.vertexAttribDivisor(2,1);
  gl.bindVertexArray(null);gl.bindBuffer(gl.ARRAY_BUFFER,null);
  motionInst={prog,vao,vbo,data:new Int32Array(2560)};
  return motionInst;
 }
 function ensureSceneRenderer(){
  if(scene)return scene;
  if(typeof gl?.createVertexArray!=='function'||typeof gl?.drawArraysInstanced!=='function')return null;
  scene=createBrowserWebgl2SceneRenderer(gl,limit,{baseUnit:T.poseBase.unit,poseRgbUnit:T.poseRgb.unit,firstUnit:8,onUpload(n){counts.uploads++;counts.uploadBytes+=n;},onDraw(){counts.draws++;}});
  return scene;
 }
 function quad(p,x,y,width,height){gl.uniform4i(p.uniforms.uRect,x,y,width,height);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);counts.draws++;}
 function use(p,width,height){gl.useProgram(p.id);gl.uniform2i(p.uniforms.uView,width,height);return p.uniforms;}
 function loadMotion(motion,endpoint){
  const {patch,base}=motion,{width,height,owner,layers}=patch,sizes=layers.map(l=>[l.width,l.height]);
  let deferSlots=endpoint;
  const rgbSizes=[];for(let i=0,end=sizes.length;i<end;i++)if(i in sizes){
   const size=sizes[i];rgbSizes.push(size,size);
   // Only numeric dimensions can be laid out again without repeating a coercion.
   if(deferSlots&&(typeof size[0]!=='number'||typeof size[1]!=='number'))deferSlots=false;
  }
  let rgb=layOutShelves(rgbSizes,limit,deferSlots?null:[]),mask=layOutShelves(sizes,limit,deferSlots?null:[]);
  if(!rgb||!mask||base.length!==width*height*4||owner.length!==width*height||owner.BYTES_PER_ELEMENT!==2||layers.some(l=>l.mask.length!==l.width*l.height||l.color.length!==l.mask.length*3||l.under.length!==l.color.length))return false;
  let top=0;for(const l of layers)if(l.moving&&l.z>top)top=l.z;
  // An overdue first presentation uses only the native base. Keep the
  // full atlas admission checks above, and load its layers if later requested.
  const baseOnly=endpoint&&top<=65535&&owner instanceof Uint16Array&&layers.every(l=>
   plainBytes(l.color)&&plainBytes(l.under)&&plainBytes(l.mask));
  // Native depths are sequential. The shader discards front > top before
  // consulting this texture, so the unused suffix of a single row is immaterial.
  const shortRow=Number.isInteger(top)&&top>=0&&top<256;
  let lut=null;
  const lookup=T.lut;
  if(!baseOnly){
   if(shortRow&&lookup.comparison?.length===top+1){
    lut=lookup.comparison;lookup.comparison=null;lut.fill(0);
   }else lut=new Uint8Array(shortRow?top+1:((top>>8)+1)*256);
  }
  if(lut)for(const l of layers)if(l.moving)lut[l.z]=1;
  if(loaded.motion!==motion){
   fit(T.base,width,height);put(T.base,[0,0],width,height,bytes(base));
   loaded.motion=motion;loaded.at=null;
  }
  if(baseOnly)return true;
  if(deferSlots){rgb=browserFrameGpuShelves(rgbSizes,limit);mask=browserFrameGpuShelves(sizes,limit);}
  fit(T.owner,width,height);put(T.owner,[0,0],width,height,owner);
  const previous=T.lut.shortRow;
  if(!shortRow||previous?.length!==lut.length||!lut.every((value,i)=>value===previous[i])){
   const rows=shortRow?1:lut.length>>8;
   fit(T.lut,256,Math.min(256,rows));put(T.lut,[0,0],shortRow?lut.length:256,rows,lut);
   T.lut.shortRow=shortRow?lut:null;
   T.lut.shortRowChecked=false;
  }else{
   if(!T.lut.shortRowChecked&&!checkGlError())return false;
   // Only the comparison that matched stayed private. An uploaded table may
   // still be held by the GL adapter and remains the resident reference.
   if(ready&&T.lut===lookup)lookup.comparison=lut;
  }
  const canBatchAtlas=layers.length>=32&&typeof gl?.createVertexArray==='function'&&typeof gl?.drawArraysInstanced==='function'&&
   rgb.width*rgb.height>0&&rgb.width*rgb.height<=2048*2048&&mask.width*mask.height>0&&mask.width*mask.height<=2048*2048&&
   fixedMotionGeometry(layers)&&layers.every(l=>plainBytes(l.color)&&plainBytes(l.under)&&plainBytes(l.mask));
  if(canBatchAtlas){
   const rgbLen=rgb.width*rgb.height*3,maskLen=mask.width*mask.height;
   if(!rgbAtlasScratch||rgbAtlasScratch.length<rgbLen)rgbAtlasScratch=new Uint8Array(Math.max(rgbLen,65536));
   if(!maskAtlasScratch||maskAtlasScratch.length<maskLen)maskAtlasScratch=new Uint8Array(Math.max(maskLen,16384));
   const rgbView=rgbAtlasScratch.subarray(0,rgbLen),maskView=maskAtlasScratch.subarray(0,maskLen);
   const rgbStride=rgb.width*3,maskStride=mask.width;
   for(let i=0;i<layers.length;i++){
    const l=layers[i],lw=l.width,lh=l.height,lRow=lw*3;
    const [cx,cy]=rgb.at[2*i],[ux,uy]=rgb.at[2*i+1],[mx,my]=mask.at[i];
    const color=l.color,under=l.under,lMask=l.mask;
    for(let r=0;r<lh;r++){
     const cOff=r*lRow,mOff=r*lw;
     rgbView.set(color.subarray(cOff,cOff+lRow),(cy+r)*rgbStride+cx*3);
     rgbView.set(under.subarray(cOff,cOff+lRow),(uy+r)*rgbStride+ux*3);
     maskView.set(lMask.subarray(mOff,mOff+lw),(my+r)*maskStride+mx);
    }
   }
   fit(T.rgb,rgb.width,rgb.height);put(T.rgb,[0,0],rgb.width,rgb.height,rgbView);
   fit(T.mask,mask.width,mask.height);put(T.mask,[0,0],mask.width,mask.height,maskView);
  }else{
   fit(T.rgb,rgb.width,rgb.height);layers.forEach((l,i)=>{put(T.rgb,rgb.at[2*i],l.width,l.height,bytes(l.color));put(T.rgb,rgb.at[2*i+1],l.width,l.height,bytes(l.under));});
   fit(T.mask,mask.width,mask.height);layers.forEach((l,i)=>put(T.mask,mask.at[i],l.width,l.height,bytes(l.mask)));
  }
  loaded.at={rgb:rgb.at,mask:mask.at,top};return true;
 }
 function fixedMotionGeometry(layers){
  for(let i=0;i<layers.length;i++){
   const l=Object.getOwnPropertyDescriptor(layers,i)?.value;
   if(!l||typeof Object.getOwnPropertyDescriptor(l,'z')?.value!=='number'||
      typeof Object.getOwnPropertyDescriptor(l,'width')?.value!=='number'||
      typeof Object.getOwnPropertyDescriptor(l,'height')?.value!=='number')return false;
  }
  return true;
 }
 function drawMotion(motion,phase,desktop=false){
  const endpoint=phase>=1;
  if((loaded.motion!==motion||(!endpoint&&!loaded.at))&&!loadMotion(motion,endpoint))return false;
  const {patch}=motion,{width,height,layers}=patch;
  gl.uniform1i(use(P.copy,width,height).uBase,T.base.unit);quad(P.copy,0,0,width,height);
  const draws=browserFrameGpuMotionDraws(patch,phase);if(!draws.length)return true;
  const {rgb,mask,top}=loaded.at;
  if(draws.length>=32&&fixedMotionGeometry(layers)){
   const mi=ensureMotionInstanced();
   if(mi){
    if(mi.data.length<draws.length*10)mi.data=new Int32Array(draws.length*10);
    const buf=mi.data;
    let count=0;
    for(let n=0;n<draws.length;n++){
     const [i,draw,x,y]=draws[n];
     if(!draw){
      const ink=draws[draws.length-1-n];
      if(ink[0]===i&&ink[1]===1&&ink[2]===x&&ink[3]===y)continue;
     }
     const l=layers[i],mAt=mask[i],cAt=rgb[2*i+1-draw],o=count*10;
     buf[o]=x;buf[o+1]=y;buf[o+2]=l.width;buf[o+3]=l.height;
     buf[o+4]=mAt[0];buf[o+5]=mAt[1];buf[o+6]=cAt[0];buf[o+7]=cAt[1];
     buf[o+8]=l.z;buf[o+9]=draw;
     count++;
    }
    if(count>0){
     const iu=use(mi.prog,width,height);
     gl.uniform1i(iu.uDesktop,Number(desktop));gl.uniform1ui(iu.uTop,top);
     gl.bindVertexArray(mi.vao);gl.bindBuffer(gl.ARRAY_BUFFER,mi.vbo);
     gl.bufferData(gl.ARRAY_BUFFER,buf.subarray(0,count*10),gl.STREAM_DRAW);
     gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,count);
     counts.draws++;
     gl.bindVertexArray(null);gl.bindBuffer(gl.ARRAY_BUFFER,null);
    }
    return true;
   }
  }
  const u=use(P.layer,width,height);gl.uniform1i(u.uDesktop,Number(desktop));gl.uniform1ui(u.uTop,top);
  let mode,plainGeometry;
  for(let n=0;n<draws.length;n++){
   const [i,draw,x,y]=draws[n];
   if(!draw){
    const ink=draws[draws.length-1-n];
    if(ink[0]===i&&ink[1]===1&&ink[2]===x&&ink[3]===y){
     // The uploaded mask and owner are shared by both shader passes. Every
     // fragment passing the erase test (front == z) also passes this ink test.
     // Accessor-backed geometry may change between passes, including a getter
     // on another layer changing this one. Keep the original reads and draws.
     plainGeometry??=fixedMotionGeometry(layers);
     if(plainGeometry)continue;
    }
   }
   const l=layers[i];
   if(draw!==mode){gl.uniform1i(u.uDraw,draw);mode=draw;}
   gl.uniform1ui(u.uZ,l.z);gl.uniform2i(u.uMaskAt,...mask[i]);gl.uniform2i(u.uColorAt,...rgb[2*i+1-draw]);quad(P.layer,x,y,l.width,l.height);
  }
  return true;
 }
 // A late reply creates a new header for the same immutable native picture.
 // A texel region survives only if its texture was not reallocated and its
 // original plane still occupies exactly the same atlas coordinates.
 function sameSlot(old,next){return old&&old[0]===next[0]&&old[1]===next[1];}
 // Both planes normally have the same dimensions. Retain the second read
 // for accessor-backed geometry. Atlas placement creates a separate slot for each plane.
 function planeSize(first,width,height){
  return Object.is(first[0],width)&&Object.is(first[1],height)?first:[width,height];
 }
 function loadPoses(data,publication,endpoint,owned,phase){
  const rgbSizes=[],maskSizes=[];
  let eraseWidth=0,poseWidth=0,hasScene=false,mayDraw=!owned||phase===undefined;
  if(data.base.length!==data.width*data.height*4)return false;
  for(const petItem of data.pets){
   const {erase:e,poses}=petItem;
   if(e.native.length!==e.width*e.height*3||e.under.length!==e.native.length)return false;
   if(petItem.scenePose){hasScene=true;if(!endpoint)mayDraw=true;}
   const nativeSize=[e.width,e.height];
   rgbSizes.push(nativeSize,planeSize(nativeSize,e.width,e.height));
   eraseWidth+=2*e.width;
   for(const p of poses){
    if(p.pixels.length!==p.width*p.height*3||p.mask.length!==p.width*p.height)return false;
    if(!endpoint&&!mayDraw){
     const time=Object.getOwnPropertyDescriptor(p,'t')?.value;
     mayDraw=typeof time!=='number'||Math.abs(time-phase)<1e-9;
    }
    const size=[p.width,p.height];
    rgbSizes.push(size);maskSizes.push(planeSize(size,p.width,p.height));poseWidth+=p.width;
   }
  }
  // A waiting header or native endpoint usually only paints its base. Apply
  // the same atlas limits before touching GL, without retaining unused slots.
  const empty=maskSizes.length===0&&!hasScene,baseOnly=owned&&(endpoint||empty||!mayDraw);
  let rgb=layOutShelves(rgbSizes,limit,baseOnly?null:[]),mask=layOutShelves(maskSizes,limit,baseOnly?null:[]);
  if(!rgb||!mask)return false;
  const priorHeader=loaded.poseAt?.publication===publication?loaded.poses:null;
  const previous=loaded.poseAt?.pets?priorHeader:null;
  const baseChanged=fit(T.poseBase,data.width,data.height)||!priorHeader||priorHeader.base!==data.base||priorHeader.width!==data.width||priorHeader.height!==data.height;
  if(baseChanged)
   put(T.poseBase,[0,0],data.width,data.height,bytes(data.base));
  // Both an endpoint and a header still awaiting its first pose draw only
  // the native image. The full atlas must still pass admission above.
  const canDefer=fixedPoseBytes;
  if(baseOnly&&data.pets.every(({erase,poses})=>canDefer(erase.native)&&canDefer(erase.under)&&poses.every(p=>canDefer(p.pixels)&&canDefer(p.mask)))){
   if(baseChanged||!previous){loaded.poses=data;loaded.poseAt={publication,pets:null,empty};}
   return true;
  }
  if(baseOnly){rgb=browserFrameGpuShelves(rgbSizes,limit);mask=browserFrameGpuShelves(maskSizes,limit);}
  const at=[];let r=0,m=0;
  const rgbGrew=fit(T.poseRgb,rgb.width,rgb.height);
  // On one shelf, all orderings use the same width and height. Keep the
  // immutable erase planes first so asynchronous poses cannot displace them.
  const fixedErases=data.pets.length>1&&poseWidth>0&&eraseWidth+poseWidth<=limit;
  let eraseX=0,poseX=eraseWidth;
  for(let i=0;i<data.pets.length;i++){
   const {erase:e,poses}=data.pets[i],old=previous?.pets[i];
   const oldAt=old&&!rgbGrew?loaded.poseAt.pets[i]:null;
   const pet={native:rgb.at[r++],under:rgb.at[r++],poses:[]};at.push(pet);
   if(fixedErases){pet.native[0]=eraseX;pet.under[0]=eraseX+e.width;eraseX+=2*e.width;}
   if(old?.erase!==e||!sameSlot(oldAt?.native,pet.native))put(T.poseRgb,pet.native,e.width,e.height,bytes(e.native));
   if(old?.erase!==e||!sameSlot(oldAt?.under,pet.under))put(T.poseRgb,pet.under,e.width,e.height,bytes(e.under));
   for(let k=0;k<poses.length;k++){
    const p=poses[k],pixels=rgb.at[r++];pet.poses.push({pixels,mask:mask.at[m++]});
    if(fixedErases){pixels[0]=poseX;poseX+=p.width;}
    if(old?.poses[k]!==p||!sameSlot(oldAt?.poses[k]?.pixels,pixels))put(T.poseRgb,pixels,p.width,p.height,bytes(p.pixels));
   }
  }
  const maskGrew=fit(T.poseMask,mask.width,mask.height);
  data.pets.forEach((pet,i)=>pet.poses.forEach((p,k)=>{
   const slot=at[i].poses[k].mask;
   if(maskGrew||previous?.pets[i]?.poses[k]!==p||!sameSlot(loaded.poseAt?.pets[i]?.poses[k]?.mask,slot))put(T.poseMask,slot,p.width,p.height,bytes(p.mask));
  }));
  loaded.poses=data;loaded.poseAt={publication,pets:at};return true;
 }
 function drawPoses(data,phase,publication=data,owned=false,desktop=false){
  const endpoint=phase>=1;
  if((loaded.poses!==data||loaded.poseAt?.publication!==publication||
      (!loaded.poseAt?.pets&&(!owned||!endpoint&&(!loaded.poseAt.empty||data.pets.some(p=>p.poses.length||p.scenePose)))))&&!loadPoses(data,publication,endpoint,owned,phase))return false;
  const {width,height}=data;
  const draws=browserFrameGpuPoseDraws(data,phase);
  // Uploading the base can deliver the missing phase during this draw.
  if(draws.length&&(!loaded.poseAt?.pets||loaded.poses!==data)&&!loadPoses(data,publication,false,owned))return false;
  let firstIndex,firstStack,overlaps=null;
  if(draws.length>1)for(const [i] of draws){
   const higher=higherBrowserPoseErases(data.pets,i,phase,draws);
   if(!higher)continue;
   if(higher.length>MAX_HIGHER_POSE_RECTS)return false;
   const rects=[],offsets=[];
   for(const h of higher){
    const e=data.pets[h].erase,at=loaded.poseAt.pets[h];
    rects.push(e.x-data.x,e.y-data.y,e.width,e.height);
    offsets.push(...at.native,...at.under);
   }
   const stack={rects,offsets,count:higher.length};
   // One covered pet needs no lookup table, even in a larger group.
   if(!firstStack||i===firstIndex){firstIndex=i;firstStack=stack;}
   else (overlaps??=new Map()).set(i,stack);
  }
  gl.uniform1i(use(P.copy,width,height).uBase,T.poseBase.unit);quad(P.copy,0,0,width,height);
  if(!draws.length)return true;
  const u=use(P.pose,width,height);gl.uniform1i(u.uDesktop,Number(desktop));
  let previousStack=null;
  function setOverlap(i){
   const stack=i===firstIndex?firstStack:overlaps?.get(i);
   if(stack===previousStack)return;
   previousStack=stack;
   gl.uniform1i(u.uPeelCount,stack?.count??0);
   if(stack){
    gl.uniform4iv(u['uPeelRect[0]'],stack.rects);
    gl.uniform4iv(u['uPeelAt[0]'],stack.offsets);
   }
  }
  gl.uniform1i(u.uDraw,0);
  for(let n=draws.length-1;n>=0;n--){
   const [i]=draws[n];setOverlap(i);
   const e=data.pets[i].erase,at=loaded.poseAt.pets[i];
   gl.uniform4i(u.uEraseAt,at.native[0],at.native[1],at.under[0],at.under[1]);
   quad(P.pose,e.x-data.x,e.y-data.y,e.width,e.height);
  }
  gl.uniform1i(u.uDraw,1);
  let usingPoseProgram=true;
  for(const [i,k] of draws){
   const petEntry=data.pets[i],{erase:e,poses}=petEntry,at=loaded.poseAt.pets[i],ex=e.x-data.x,ey=e.y-data.y;
   if(k<0){
    const sr=ensureSceneRenderer();
    if(!sr)return false;
    const stack=i===firstIndex?firstStack:overlaps?.get(i);
    if(!sr.drawScenePose(petEntry.scenePose,phase,{
     viewX:data.x-(petEntry.displayDx??0),
     viewY:data.y-(petEntry.displayDy??0),
     viewW:width,viewH:height,
     eraseRect:[ex,ey,e.width,e.height],
     eraseAt:[at.native[0],at.native[1],at.under[0],at.under[1]],
     peelStack:stack,
     paletteRow:i&3,
     desktop
    }))return false;
    if(sr.takeGrew())grew=true;
    usingPoseProgram=false;previousStack=undefined;
    continue;
   }
   if(!usingPoseProgram){
    use(P.pose,width,height);gl.uniform1i(u.uDesktop,Number(desktop));gl.uniform1i(u.uDraw,1);
    usingPoseProgram=true;previousStack=undefined;
   }
   setOverlap(i);
   const p=poses[k];
   gl.uniform4i(u.uEraseAt,at.native[0],at.native[1],at.under[0],at.under[1]);
   gl.uniform4i(u.uErase,ex,ey,e.width,e.height);gl.uniform2i(u.uMaskAt,...at.poses[k].mask);gl.uniform2i(u.uColorAt,...at.poses[k].pixels);quad(P.pose,p.x-data.x,p.y-data.y,p.width,p.height);
  }
  return true;
 }
 // The context's pixels (premultiplied, bottom row first) against the canvas path's RGBA.
 function matches(expected,width,height){
  const length=width*height*4,got=verificationPixels?.length===length?verificationPixels:new Uint8Array(length);
  // An incomplete read must see the same zero bytes as a fresh allocation.
  if(got===verificationPixels)got.fill(0);
  verificationPixels=null;
  gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,got);
  for(let y=0,i=0;y<height;y++)for(let x=0,j=(height-1-y)*width*4;x<width;x++,i+=4,j+=4){
   const a=expected[i+3];if(got[j+3]!==a)return false;
   if(a===255){
    if(got[j]!==expected[i]||got[j+1]!==expected[i+1]||got[j+2]!==expected[i+2])return false;
   }else if(got[j]!==Math.round(expected[i]*a/255)||got[j+1]!==Math.round(expected[i+1]*a/255)||got[j+2]!==Math.round(expected[i+2]*a/255))return false;
  }
  verificationPixels=got;return true;
 }
 function release(){
  verificationPixels=verificationReference=null;
  ready=false;stopped=true;scene=null;motionInst=null;rgbAtlasScratch=maskAtlasScratch=null;loaded.motion=loaded.poses=loaded.at=loaded.poseAt=null;if(T)T.lut.comparison=null;if(!canvas)return;
  canvas.removeEventListener('webglcontextlost',lost);canvas.removeEventListener('webglcontextrestored',restored);
  try{gl?.getExtension('WEBGL_lose_context')?.loseContext();}catch{}
 }
 function fail(why){release();reason=why;onChange();return false;}
 // An upload can set a GL error without throwing. A normal allocation or
 // comparison check also verifies the lookup; otherwise check on first reuse.
 function checkGlError(){
  if(gl.getError()!==gl.NO_ERROR)return fail('error');
  T.lut.shortRowChecked=true;return true;
 }
 function lost(event){event?.preventDefault();if(stopped||!ready&&reason==='lost')return;ready=false;verificationPixels=verificationReference=null;if(T)T.lut.comparison=null;reason='lost';onChange();}
 function restored(){if(stopped)return;try{setup();if(!check())return;}catch{fail('error');return;}ready=true;reason=null;onChange();}
 // Draws one phase and copies it over (x, y) of context's canvas. false: nothing usable was drawn.
 function compose(context,x,y,width,height,draw,expected,verify,keepReference){
  if(gl.isContextLost()){lost();return false;}
  if(!(width>0&&height>0&&width<=limit&&height<=limit))return false;
  if(canvas.width<width){canvas.width=grown(canvas.width,width);grew=true;}
  if(canvas.height<height){canvas.height=grown(canvas.height,height);grew=true;}
  if(gl.drawingBufferWidth!==canvas.width||gl.drawingBufferHeight!==canvas.height)return false;
  gl.viewport(0,0,width,height);
  if(!draw())return false;
  const strict=verify||grew;grew=false;
  if(strict&&!checkGlError())return false;
  if(verify){
   // Remove the reference before composition and readPixels: either can reenter.
   const loan=verificationReference;verificationReference=null;
   const reference=expected(loan);
   if(!matches(reference,width,height))return fail('check');
   if(ready&&keepReference&&reference.length<=4*1024*1024)verificationReference=reference;
  }
  context.clearRect(x,y,width,height);context.drawImage(canvas,0,canvas.height-height,width,height,x,y,width,height);counts.copiedPixels+=width*height;
  if(gl.isContextLost()){lost();return false;}
  return true;
 }
 // The sample frame through the whole path: the context's pixels, then a 2D canvas's after the copy (one
 // readback per canvas, so each is still the kind of canvas a visible one is). false: not usable now.
 function check(){
  const {motion,poses}=browserFrameGpuSample(),{width,height}=motion.patch,doc=view.document;
  // All three sample pictures have the same dimensions. The software result
  // stays here until both readbacks have compared it, then the next phase
  // can restore its own base into the same clamped array.
  let want=null;
  for(const [draw,expected] of [[()=>drawMotion(motion,1/3),()=>composeBrowserFrameMotion(motion.patch,motion.base,1/3,want)],[()=>drawPoses(poses,1/3),()=>composeBrowserFramePoses(poses,1/3,want)],[()=>drawMotion(motion,1),()=>composeBrowserFrameMotion(motion.patch,motion.base,1,want)]]){
   const scratch=doc.createElement('canvas');scratch.width=width;scratch.height=height;const context=scratch.getContext('2d');
   want=expected();
   if(!compose(context,0,0,width,height,draw,()=>want,true)){if(!stopped&&!gl.isContextLost())fail('check');return false;}
   const got=context.getImageData(0,0,width,height).data;for(let i=0;i<want.length;i++)if(got[i]!==want[i])return fail('check');
  }
  verificationPixels=null;loaded.motion=loaded.poses=loaded.at=loaded.poseAt=null;T.lut.shortRow=null;for(const key in counts)counts[key]=0;return true;
 }
 function run(kind,context,x,y,width,height,draw,expected,keepReference){
  if(!ready)return false;
  try{
   const verify=counts.checked<checks;
   if(compose(context,x,y,width,height,draw,expected,verify,keepReference)){counts[kind]++;if(verify&&++counts.checked>=checks)verificationPixels=verificationReference=null;return true;}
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
  get ready(){return ready;},
  retainsEmptyPose(data,publication){
   return ready&&loaded.poses===data&&loaded.poseAt?.publication===publication&&loaded.poseAt.empty===true&&
    counts.checked>=checks&&!gl.isContextLost();
  },
  // The presenter's two compositions: (context of the visible canvas, the frame's data, phase) => drawn.
  motion:(context,motion,phase,desktop=false)=>run('motion',context,motion.patch.x,motion.patch.y,motion.patch.width,motion.patch.height,()=>drawMotion(motion,phase,desktop===true),loan=>{
   const patch=motion.patch,base=motion.base;
   // The stock upload is a fixed-length clamped byte plane. Other sources
   // keep the constructor's original iteration and conversion behavior.
   return composeBrowserFrameMotion(patch,base,phase,comparisonScratch(loan,base),desktop===true);
  },true),
  poses:(context,data,phase,publication=data,owned=false,desktop=false)=>run('poses',context,data.x,data.y,data.width,data.height,()=>drawPoses(data,phase,publication,owned,desktop),loan=>{
   const base=owned&&loan?Object.getOwnPropertyDescriptor(data,'base')?.value:null;
   return composeBrowserFramePoses(data,phase,comparisonScratch(loan,base),desktop);
  },owned),
  // backend: 'gpu' while phases are composed here, else 'canvas' with reason 'unavailable' (no WebGL2
  // context), 'lost', 'check' or 'error'. software: the context is a software renderer. motion and poses
  // count the phases composed here, checked those also compared with the canvas path, fallbacks the phases
  // left to the canvas path while the backend was 'gpu' (a frame beyond the context's limits), draws the
  // draw calls, uploads and uploadBytes the texture uploads, copiedPixels the pixels copied to visible canvases.
  state:()=>({backend:ready?'gpu':'canvas',reason:ready?null:reason,renderer,software:renderer!==null&&browserGpuSoftwareRenderer(renderer),...counts}),
  dispose(){release();reason='unavailable';},
 });
}
