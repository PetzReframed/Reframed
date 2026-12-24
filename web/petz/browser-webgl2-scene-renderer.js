// WebGL2 LUT-exact instanced GPU scene renderer for Petz 5 Ballz display-list
// packets (browser-scene-display-list.js). Shares the presenter's single
// WebGL2RenderingContext so context-loss, error checks and frame compositing
// operate on one framebuffer with zero extra WebGL contexts.
//
// Evaluates Petz 5's exact integer scanline circle widths (global663530),
// circle fuzz row offsets (global663328 0..7), thick inner-circle outlines,
// parent-clipped paintball/iris spans (466920), tapered line & whisker spans
// (4684a0/467bf0), 8-bit indexed fur textures with selective/full palette
// shifts, and 256-color BGRA palettes in pure GLSL ES 3.00 integer arithmetic.

import {SCENE_PRIM_SPAN,SCENE_INSTANCE_STRIDE,compileBallzScenePrimitives} from './browser-scene-display-list.js';

const MAX_HIGHER_POSE_RECTS=8;
const LUT_ROW_STRIDE=1024;
const SPAN_TEX_WIDTH=1024;
const FUR_ATLAS_WIDTH=1024;

const SCENE_VERTEX=`#version 300 es
precision highp float;
precision highp int;
layout(location=0) in ivec4 aBox;
layout(location=1) in ivec4 aStyle;
layout(location=2) in ivec4 aFuzzTex;
layout(location=3) in ivec4 aParent;
layout(location=4) in ivec4 aExtra;
uniform ivec2 uView;
uniform ivec2 uOrigin;
flat out ivec4 vBox;
flat out ivec4 vStyle;
flat out ivec4 vFuzzTex;
flat out ivec4 vParent;
flat out ivec4 vExtra;
void main(){
 ivec2 localBox=aBox.xy-uOrigin;
 vec2 p=vec2(localBox)+vec2(gl_VertexID&1,gl_VertexID>>1)*vec2(aBox.zw);
 gl_Position=vec4(p.x/float(uView.x)*2.0-1.0,1.0-p.y/float(uView.y)*2.0,0.0,1.0);
 vBox=aBox;vStyle=aStyle;vFuzzTex=aFuzzTex;vParent=aParent;vExtra=aExtra;
}`;

const SCENE_FRAGMENT=`#version 300 es
precision highp float;
precision highp int;
precision highp usampler2D;
precision highp isampler2D;

flat in ivec4 vBox;
flat in ivec4 vStyle;
flat in ivec4 vFuzzTex;
flat in ivec4 vParent;
flat in ivec4 vExtra;

uniform ivec2 uView;
uniform ivec2 uOrigin;
uniform bool uDesktop;
uniform bool uTransparent253;
uniform int uPaletteRow;

uniform usampler2D uBase;
uniform usampler2D uPoseRgb;
uniform ivec4 uErase;
uniform ivec4 uEraseAt;
uniform int uPeelCount;
uniform ivec4 uPeelRect[${MAX_HIGHER_POSE_RECTS}];
uniform ivec4 uPeelAt[${MAX_HIGHER_POSE_RECTS}];

uniform usampler2D uCircleWidths;
uniform isampler2D uCircleOffsets;
uniform usampler2D uPalettes;
uniform usampler2D uFurAtlas;
uniform isampler2D uFurMeta;
uniform isampler2D uLineSpans;

out vec4 o;

int tri(int n){
 int prod=(n-1)*n;
 return (prod-(prod>>31))>>1;
}
int fetchWidth(int idx){
 return int(texelFetch(uCircleWidths,ivec2(idx&1023,idx>>10),0).r);
}
int fetchOffset(int fuzz,int idx){
 int linear=fuzz*8385+idx;
 return texelFetch(uCircleOffsets,ivec2(linear&1023,linear>>10),0).r;
}
ivec2 fetchSpan(int idx){
 return texelFetch(uLineSpans,ivec2(idx&1023,idx>>10),0).rg;
}
int sampleFur(int furSlot,int linearOffset,int selective,int shift){
 ivec4 meta=texelFetch(uFurMeta,ivec2(furSlot&255,furSlot>>8),0);
 int stride=meta.z;
 int row=linearOffset/stride;
 int col=linearOffset-row*stride;
 if(col<0){row-=1;col+=stride;}
 int raw=int(texelFetch(uFurAtlas,ivec2(meta.x+col,meta.y+row),0).r);
 return (selective==0||raw<10)?((raw+shift)&255):raw;
}
void writeColor(int palIdx){
 int idx=palIdx&255;
 if(uTransparent253&&idx==253)discard;
 uvec4 bgr0=texelFetch(uPalettes,ivec2(idx,uPaletteRow),0);
 uvec3 c=bgr0.rgb;
 o=uDesktop&&all(equal(c,uvec3(3u,254u,1u)))?vec4(0.0):vec4(vec3(c.bgr)/255.0,1.0);
}

void main(){
 ivec2 viewPos=ivec2(int(gl_FragCoord.x),uView.y-1-int(gl_FragCoord.y));
 ivec2 screenPos=viewPos+uOrigin;

 // Foreground static/higher-pet occlusion check inside native erase box.
 ivec2 e=viewPos-uErase.xy;
 if(all(greaterThanEqual(e,ivec2(0)))&&all(lessThan(e,uErase.zw))){
  uvec4 base=texelFetch(uBase,viewPos,0);
  uvec3 b=uDesktop&&base.a==0u?uvec3(1u,254u,3u):base.rgb;
  for(int i=0;i<uPeelCount;i++){
   ivec4 rect=uPeelRect[i];
   ivec2 xy=viewPos-rect.xy;
   if(any(lessThan(xy,ivec2(0)))||any(greaterThanEqual(xy,rect.zw)))continue;
   ivec4 offsets=uPeelAt[i];
   if(b==texelFetch(uPoseRgb,offsets.xy+xy,0).bgr)b=texelFetch(uPoseRgb,offsets.zw+xy,0).bgr;
  }
  if(b!=texelFetch(uPoseRgb,uEraseAt.xy+e,0).bgr&&b!=texelFetch(uPoseRgb,uEraseAt.zw+e,0).bgr)discard;
 }

 int primType=vStyle.x&255;
 int mode=vStyle.x>>8;
 int colorIdx=vStyle.y;
 int edgeIdx=vStyle.z;
 int rightOrThick=vStyle.w;
 int fuzzOrSpan=vFuzzTex.x;
 int furSlot=vFuzzTex.y;
 int shiftFlags=vFuzzTex.z;
 int texOrigin=vFuzzTex.w;
 int shift=(shiftFlags<<16)>>16;
 int selective=(shiftFlags>>16)&1;

 if(primType==${SCENE_PRIM_SPAN}){
  int r=screenPos.y-vBox.y;
  if(r<0||r>=vBox.w)discard;
  ivec2 sp=fetchSpan(fuzzOrSpan+r);
  int s0=sp.x,s1=sp.y;
  if(s0>s1)discard;
  int baseScreenX=vParent.x;
  int polyH=vParent.y;
  int k=screenPos.x-baseScreenX;
  if(k<s0||k>s1)discard;
  int lineMode=((shiftFlags>>20)&7)-2;
  int cnt=s1-s0+1;
  if(lineMode==0){
   if(cnt<=2){writeColor(edgeIdx);return;}
   if(k==s0){writeColor(edgeIdx);return;}
   if(k==s1){writeColor(rightOrThick);return;}
  }
  if(furSlot>=0){
   int furStride=vExtra.x;
   int texRow=polyH-1-r;
   writeColor(sampleFur(furSlot,texOrigin+texRow*furStride+k,selective,shift));
  }else{
   writeColor(colorIdx);
  }
  return;
 }

 // SCENE_PRIM_CIRCLE
 int screenRow=screenPos.y-vBox.y;
 int size=vBox.w;
 if(screenRow<0||screenRow>=size)discard;
 int fuzz=fuzzOrSpan&255;
 int x0=fuzzOrSpan>>8;
 int dibRow=size-1-screenRow;
 int tIdx=tri(size);
 int xOff=fetchOffset(fuzz,tIdx+dibRow);
 int spanW=fetchWidth(tIdx+dibRow);
 int spanX0=x0+xOff;
 int k=screenPos.x-spanX0;
 int furStride=vExtra.x;

 if(vParent.x==1){
  int pX0=vParent.y,pY0=vParent.z,pPacked=vParent.w;
  int pSize=pPacked&255,pFuzz=(pPacked>>8)&7,pInset=(pPacked>>16)&255;
  if(screenPos.y<pY0+pInset||screenPos.y>=pY0+pSize-pInset)discard;
  int pDibRow=pY0+pSize-1-screenPos.y;
  int pTIdx=tri(pSize);
  int pXOff=fetchOffset(pFuzz,pTIdx+pDibRow);
  int pSpanX0=pX0+pXOff;
  int pWidth=fetchWidth(pTIdx+pDibRow)-pInset*2;
  int off=pSpanX0-spanX0+pInset;
  int clipStart=off>0?off:0;
  int clipCount=off>0?min(spanW-off,pWidth):min(spanW,pWidth+off);
  if(clipCount<=0||k<clipStart||k>=clipStart+clipCount)discard;
  if(furSlot>=0){
   writeColor(sampleFur(furSlot,texOrigin+dibRow*furStride+xOff+k,selective,shift));
   return;
  }
  bool outlined=size>rightOrThick*2&&mode!=-1;
  bool innerRow=dibRow>=rightOrThick&&dibRow<(size-rightOrThick);
  if(!outlined){writeColor(mode==-1?colorIdx:edgeIdx);return;}
  if(!innerRow){writeColor(edgeIdx);return;}
  int inIdx=tri(size-rightOrThick*2)+(dibRow-rightOrThick);
  int inW=fetchWidth(inIdx),diff=spanW-inW;
  int cand=fetchOffset(fuzz,inIdx)-xOff+rightOrThick;
  int lEdge=cand<1?1:(cand>diff?diff:cand);
  int rEdge=diff-lEdge;
  writeColor((k<lEdge||k>=spanW-rEdge)?edgeIdx:colorIdx);
  return;
 }

 int rowSrc=furSlot>=0?(texOrigin+dibRow*furStride+xOff):0;
 if(mode==-1){
  if(k<0||k>=spanW)discard;
  if(furSlot>=0)writeColor(sampleFur(furSlot,rowSrc+k,selective,shift));
  else writeColor(colorIdx);
  return;
 }
 if(mode==0||mode==-2){
  bool isLeft=mode==0;
  int cnt=spanW-1;
  if(furSlot>=0){
   int rightEdgeAt=isLeft?-1:max(cnt,0);
   int maxK=isLeft?max(0,spanW-1):rightEdgeAt;
   if(k<0||k>maxK)discard;
   if(isLeft&&k==0){writeColor(edgeIdx);return;}
   if(!isLeft&&k==rightEdgeAt){writeColor(edgeIdx);return;}
   int texK=isLeft?(k-1):k;
   if(texK<0||texK>=cnt)discard;
   writeColor(sampleFur(furSlot,rowSrc+texK,selective,shift));
  }else{
   if(k<0||k>=spanW)discard;
   if(isLeft&&k==0){writeColor(edgeIdx);return;}
   if(!isLeft&&k==spanW-1){writeColor(edgeIdx);return;}
   writeColor(colorIdx);
  }
  return;
 }

 // Thick circle (mode >= 1): rightOrThick = mode - 1.
 int thick=rightOrThick;
 if(size<=thick*2){
  if(k<0||k>=spanW)discard;
  writeColor(edgeIdx);
  return;
 }
 if(thick<=0){
  int cnt=max(0,spanW-2);
  if(furSlot>=0){
   // Native textured outline-1 writes two edge pixels even when spanW == 1.
   if(k<0||k>1+cnt)discard;
   if(k==0||k==1+cnt){writeColor(edgeIdx);return;}
   writeColor(sampleFur(furSlot,rowSrc+k,selective,shift));
  }else{
   if(k<0||k>=spanW)discard;
   if(k==0||k==spanW-1){writeColor(edgeIdx);return;}
   writeColor(colorIdx);
  }
  return;
 }
 if(k<0||k>=spanW)discard;
 if(dibRow<thick||dibRow>=size-thick){writeColor(edgeIdx);return;}
 int inIdx=tri(size-thick*2)+(dibRow-thick);
 int inW=fetchWidth(inIdx),diff=spanW-inW;
 int cand=fetchOffset(fuzz,inIdx)-xOff+thick;
 int lEdge=cand<1?1:(cand>diff?diff:cand);
 int rEdge=diff-lEdge;
 if(k<lEdge||k>=spanW-rEdge){writeColor(edgeIdx);return;}
 if(furSlot>=0)writeColor(sampleFur(furSlot,rowSrc+k,selective,shift));
 else writeColor(colorIdx);
}`;

export function createBrowserWebgl2SceneRenderer(gl,limit,{baseUnit=5,poseRgbUnit=6,firstUnit=8,onUpload=()=>{},onDraw=()=>{}}={}){
 const units={
  widths:firstUnit,
  offsets:firstUnit+1,
  palettes:firstUnit+2,
  furAtlas:firstUnit+3,
  furMeta:firstUnit+4,
  lineSpans:firstUnit+5,
 };

 function makeTex(unit,internal,format,type,bytesPerTexel){
  const t={unit,internal,format,type,size:bytesPerTexel,tex:gl.createTexture(),width:0,height:0};
  gl.activeTexture(gl.TEXTURE0+unit);
  gl.bindTexture(gl.TEXTURE_2D,t.tex);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  return t;
 }
 const grown=(have,need)=>have>=need?have:Math.min(limit,(need+63)&~63);
 let grew=false;
 function fit(t,w,h,exactW=false){
  gl.activeTexture(gl.TEXTURE0+t.unit);
  gl.bindTexture(gl.TEXTURE_2D,t.tex);
  if(w<=t.width&&h<=t.height)return false;
  t.width=exactW?Math.max(t.width,w):grown(t.width,w);
  t.height=grown(t.height,h);
  gl.texImage2D(gl.TEXTURE_2D,0,t.internal,t.width,t.height,0,t.format,t.type,null);
  grew=true;
  return true;
 }
 function put(t,x,y,w,h,data){
  gl.activeTexture(gl.TEXTURE0+t.unit);
  gl.bindTexture(gl.TEXTURE_2D,t.tex);
  gl.texSubImage2D(gl.TEXTURE_2D,0,x,y,w,h,t.format,t.type,data);
  onUpload(w*h*t.size);
 }

 const T={
  widths:makeTex(units.widths,gl.R8UI,gl.RED_INTEGER,gl.UNSIGNED_BYTE,1),
  offsets:makeTex(units.offsets,gl.R8I,gl.RED_INTEGER,gl.BYTE,1),
  palettes:makeTex(units.palettes,gl.RGBA8UI,gl.RGBA_INTEGER,gl.UNSIGNED_BYTE,4),
  furAtlas:makeTex(units.furAtlas,gl.R8UI,gl.RED_INTEGER,gl.UNSIGNED_BYTE,1),
  furMeta:makeTex(units.furMeta,gl.RGBA16I,gl.RGBA_INTEGER,gl.SHORT,8),
  lineSpans:makeTex(units.lineSpans,gl.RG16I,gl.RG_INTEGER,gl.SHORT,4),
 };

 const prog=gl.createProgram();
 for(const [type,src] of [[gl.VERTEX_SHADER,SCENE_VERTEX],[gl.FRAGMENT_SHADER,SCENE_FRAGMENT]]){
  const sh=gl.createShader(type);
  gl.shaderSource(sh,src);
  gl.compileShader(sh);
  if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error('Scene WebGL2 shader: '+gl.getShaderInfoLog(sh));
  gl.attachShader(prog,sh);
 }
 gl.linkProgram(prog);
 if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error('Scene WebGL2 program: '+gl.getProgramInfoLog(prog));
 gl.useProgram(prog);
 const U={};
 for(let i=0;i<gl.getProgramParameter(prog,gl.ACTIVE_UNIFORMS);i++){
  const {name}=gl.getActiveUniform(prog,i);
  U[name]=gl.getUniformLocation(prog,name);
 }
 gl.uniform1i(U.uBase,baseUnit);
 gl.uniform1i(U.uPoseRgb,poseRgbUnit);
 gl.uniform1i(U.uCircleWidths,units.widths);
 gl.uniform1i(U.uCircleOffsets,units.offsets);
 gl.uniform1i(U.uPalettes,units.palettes);
 gl.uniform1i(U.uFurAtlas,units.furAtlas);
 gl.uniform1i(U.uFurMeta,units.furMeta);
 gl.uniform1i(U.uLineSpans,units.lineSpans);

 const vao=gl.createVertexArray();
 const instanceBuf=gl.createBuffer();
 gl.bindVertexArray(vao);
 gl.bindBuffer(gl.ARRAY_BUFFER,instanceBuf);
 let instanceCapBytes=0;
 const byteStride=SCENE_INSTANCE_STRIDE*4;
 for(let loc=0;loc<5;loc++){
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribIPointer(loc,4,gl.INT,byteStride,loc*16);
  gl.vertexAttribDivisor(loc,1);
 }
 gl.bindVertexArray(null);

 let loadedLutId=-1;
 const widthPadded=new Uint8Array(9*LUT_ROW_STRIDE);
 const offsetPadded=new Int8Array(66*LUT_ROW_STRIDE);

 function ensureLuts(luts){
  if(loadedLutId===luts.id)return true;
  widthPadded.fill(0);
  widthPadded.set(luts.widths.subarray(0,8385),0);
  fit(T.widths,LUT_ROW_STRIDE,9,true);
  put(T.widths,0,0,LUT_ROW_STRIDE,9,widthPadded);

  offsetPadded.fill(0);
  offsetPadded.set(luts.offsets.subarray(0,8*8385),0);
  fit(T.offsets,LUT_ROW_STRIDE,66,true);
  put(T.offsets,0,0,LUT_ROW_STRIDE,66,offsetPadded);
  loadedLutId=luts.id;
  return true;
 }

 // Persistent fur variant shelf atlas on the GPU: variants stay resident across ticks.
 let furShelfX=0,furShelfY=0,furRowH=0,furMetaDirty=false;
 const furSlots=new Map(); // variant.id -> {slot, x, y, w, h, stride}
 const furMetaWords=new Int16Array(256*4*4); // up to 1024 fur variants before reset

 function resetFurAtlas(){
  furShelfX=0;furShelfY=0;furRowH=0;
  furSlots.clear();
  furMetaWords.fill(0);
  furMetaDirty=true;
 }

 function ensureFurVariants(furs){
  const atlasW=Math.min(limit,FUR_ATLAS_WIDTH);
  const pendingUploads=[];
  for(const fur of furs){
   const w=fur.stride,h=fur.height;
   if(w>atlasW||h>limit)return false;
   for(const v of fur.variants){
    if(!v||furSlots.has(v.id))continue;
    if(furSlots.size>=1024)resetFurAtlas();
    if(furShelfX+w>atlasW){furShelfY+=furRowH;furShelfX=0;furRowH=0;}
    if(furShelfY+h>limit){resetFurAtlas();}
    const slot=furSlots.size;
    const uploadPixels=typeof SharedArrayBuffer==='function'&&v.pixels.buffer instanceof SharedArrayBuffer?v.pixels.slice():v.pixels;
    const entry={slot,x:furShelfX,y:furShelfY,w,h,stride:fur.stride,pixels:uploadPixels};
    furSlots.set(v.id,entry);
    furMetaWords[slot*4]=entry.x;
    furMetaWords[slot*4+1]=entry.y;
    furMetaWords[slot*4+2]=entry.stride;
    furMetaWords[slot*4+3]=0;
    furShelfX+=w;
    if(h>furRowH)furRowH=h;
    furMetaDirty=true;
    pendingUploads.push(entry);
   }
  }
  const neededH=Math.max(1,furShelfY+furRowH);
  const atlasGrew=fit(T.furAtlas,atlasW,neededH,true);
  if(atlasGrew){
   // Re-upload all resident fur variants into the grown texture allocation.
   for(const entry of furSlots.values()){
    put(T.furAtlas,entry.x,entry.y,entry.w,entry.h,entry.pixels);
   }
  }else{
   for(const entry of pendingUploads){
    put(T.furAtlas,entry.x,entry.y,entry.w,entry.h,entry.pixels);
   }
  }
  if(furMetaDirty){
   fit(T.furMeta,256,4,true);
   put(T.furMeta,0,0,256,4,furMetaWords);
   furMetaDirty=false;
  }
  return true;
 }

 let spanScratch=new Int16Array(SPAN_TEX_WIDTH*8*2);
 let instanceScratch=new Int32Array(1024*SCENE_INSTANCE_STRIDE);

 function drawCompiledPet(compiled,{viewX,viewY,viewW,viewH,eraseRect,eraseAt,peelStack,paletteRow=0,desktop=false}){
  if(!compiled||compiled.primCount<=0)return true;
  if(!ensureLuts(compiled.luts))return false;
  if(!ensureFurVariants(compiled.furs))return false;

  // Remap variant IDs in instance data to resident GPU furSlot indices.
  const totalWords=compiled.primCount*SCENE_INSTANCE_STRIDE;
  if(instanceScratch.length<totalWords)instanceScratch=new Int32Array(Math.max(totalWords,instanceScratch.length*2));
  instanceScratch.set(compiled.instances.subarray(0,totalWords),0);
  for(let i=0;i<totalWords;i+=SCENE_INSTANCE_STRIDE){
   const vid=instanceScratch[i+9];
   if(vid>=0){
    const entry=furSlots.get(vid);
    if(!entry)return false;
    instanceScratch[i+9]=entry.slot;
   }
  }

  // Upload palette row.
  fit(T.palettes,256,Math.max(4,paletteRow+1),true);
  put(T.palettes,0,paletteRow,256,1,compiled.palette);

  // Upload line/eyelid/whisker scanline spans if any.
  const spanPairsCount=compiled.spans.length>>1;
  if(spanPairsCount>0){
   const spanRows=Math.ceil(spanPairsCount/SPAN_TEX_WIDTH);
   if(spanRows>limit)return false;
   const neededWords=spanRows*SPAN_TEX_WIDTH*2;
   if(spanScratch.length<neededWords)spanScratch=new Int16Array(neededWords);
   spanScratch.set(compiled.spans,0);
   fit(T.lineSpans,SPAN_TEX_WIDTH,spanRows,true);
   put(T.lineSpans,0,0,SPAN_TEX_WIDTH,spanRows,spanScratch.subarray(0,neededWords));
  }

  // Upload instance attributes and execute single instanced draw call.
  gl.useProgram(prog);
  gl.uniform2i(U.uView,viewW,viewH);
  gl.uniform2i(U.uOrigin,viewX,viewY);
  gl.uniform1i(U.uDesktop,Number(desktop));
  gl.uniform1i(U.uTransparent253,Number(compiled.transparent253));
  gl.uniform1i(U.uPaletteRow,paletteRow);
  gl.uniform4i(U.uErase,eraseRect[0],eraseRect[1],eraseRect[2],eraseRect[3]);
  gl.uniform4i(U.uEraseAt,eraseAt[0],eraseAt[1],eraseAt[2],eraseAt[3]);
  gl.uniform1i(U.uPeelCount,peelStack?.count??0);
  if(peelStack?.count){
   gl.uniform4iv(U['uPeelRect[0]'],peelStack.rects);
   gl.uniform4iv(U['uPeelAt[0]'],peelStack.offsets);
  }

  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER,instanceBuf);
  const uploadView=instanceScratch.subarray(0,totalWords);
  if(uploadView.byteLength>instanceCapBytes){
   instanceCapBytes=Math.max(uploadView.byteLength,4096);
   gl.bufferData(gl.ARRAY_BUFFER,instanceCapBytes,gl.DYNAMIC_DRAW);
  }
  gl.bufferSubData(gl.ARRAY_BUFFER,0,uploadView);
  gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,compiled.primCount);
  gl.bindVertexArray(null);
  onDraw();
  return true;
 }

 function drawScenePose(scenePose,phase,options){
  const compiled=compileBallzScenePrimitives(scenePose,phase);
  if(!compiled)return true;
  return drawCompiledPet(compiled,options);
 }

 function takeGrew(){
  const v=grew;grew=false;return v;
 }

 return {drawCompiledPet,drawScenePose,takeGrew};
}

