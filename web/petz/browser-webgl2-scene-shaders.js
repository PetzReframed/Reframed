// GLSL ES 3.00 shaders for LUT-exact instanced WebGL2 Ballz scene rendering.
// Evaluates Petz 5's exact integer scanline circle widths (global663530),
// circle fuzz row offsets (global663328 0..7), thick inner-circle outlines,
// parent-clipped paintball/iris spans (466920), tapered line and whisker spans
// (4684a0/467bf0), 8-bit indexed fur textures with selective/full palette
// shifts, and 256-color BGRA palettes in integer arithmetic.

import {SCENE_PRIM_SPAN} from './browser-scene-display-list-compiler.js';

export const MAX_HIGHER_POSE_RECTS=8;

export const SCENE_VERTEX=`#version 300 es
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

export const SCENE_FRAGMENT=`#version 300 es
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
