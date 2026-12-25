// WebGL2 LUT-exact instanced GPU scene renderer for Petz 5 Ballz display-list
// packets (browser-scene-display-list.js). Shares the presenter's single
// WebGL2RenderingContext so context-loss, error checks and frame compositing
// operate on one framebuffer with zero extra WebGL contexts.

import {SCENE_INSTANCE_STRIDE,createBallzCompileScratch,compileBallzScenePrimitivesInto} from './browser-scene-display-list-compiler.js';
import {SCENE_VERTEX,SCENE_FRAGMENT} from './browser-webgl2-scene-shaders.js';

const LUT_ROW_STRIDE=1024;
const SPAN_TEX_WIDTH=1024;
const FUR_ATLAS_WIDTH=1024;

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
 const grown=(have,need,minSize=0)=>have>=need?have:Math.min(limit,Math.max(minSize,have*2,need));
 let grew=false;
 function fit(t,w,h,exactW=false,minH=0){
  gl.activeTexture(gl.TEXTURE0+t.unit);
  gl.bindTexture(gl.TEXTURE_2D,t.tex);
  if(w<=t.width&&h<=t.height)return false;
  t.width=exactW?Math.max(t.width,w):grown(t.width,w);
  t.height=grown(t.height,h,minH);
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
 let instanceBufBytes=0;
 gl.bindVertexArray(vao);
 gl.bindBuffer(gl.ARRAY_BUFFER,instanceBuf);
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
  fit(T.widths,LUT_ROW_STRIDE,9,true,9);
  put(T.widths,0,0,LUT_ROW_STRIDE,9,widthPadded);

  offsetPadded.fill(0);
  offsetPadded.set(luts.offsets.subarray(0,8*8385),0);
  fit(T.offsets,LUT_ROW_STRIDE,66,true,66);
  put(T.offsets,0,0,LUT_ROW_STRIDE,66,offsetPadded);
  loadedLutId=luts.id;
  return true;
 }

 // Persistent fur variant shelf atlas on the GPU: variants stay resident across ticks.
 let furShelfX=0,furShelfY=0,furRowH=0,furMetaDirty=false;
 const furSlots=new Map(); // variant.id -> {slot, x, y, w, h, stride, pixels}
 let variantIdToSlot=new Int32Array(256).fill(-1);
 const furMetaWords=new Int16Array(256*4*4); // up to 1024 fur variants before reset

 function setVariantSlot(vid,slot){
  if(vid>=variantIdToSlot.length){
   let cap=variantIdToSlot.length;
   while(cap<=vid)cap*=2;
   const grownTable=new Int32Array(cap).fill(-1);
   grownTable.set(variantIdToSlot);
   variantIdToSlot=grownTable;
  }
  variantIdToSlot[vid]=slot;
 }

 function resetFurAtlas(){
  furShelfX=0;furShelfY=0;furRowH=0;
  furSlots.clear();
  variantIdToSlot.fill(-1);
  furMetaWords.fill(0);
  furMetaDirty=true;
 }

 const pendingFurUploads=[];
 function ensureFurVariants(furs){
  const atlasW=Math.min(limit,FUR_ATLAS_WIDTH);
  pendingFurUploads.length=0;
  let retried=false;
  for(let pass=0;pass<2;pass++){
   let restarted=false;
   for(let fi=0;fi<furs.length;fi++){
    const fur=furs[fi];
    const w=fur.stride,h=fur.height;
    if(w>atlasW||h>limit){pendingFurUploads.length=0;return false;}
    const variants=fur.variants;
    for(let vi=0;vi<variants.length;vi++){
     const v=variants[vi];
     if(!v)continue;
     if(v.id<variantIdToSlot.length&&variantIdToSlot[v.id]>=0)continue;
     if(furSlots.size>=1024){
      if(retried){pendingFurUploads.length=0;return false;}
      resetFurAtlas();pendingFurUploads.length=0;retried=true;restarted=true;break;
     }
     if(furShelfX+w>atlasW){furShelfY+=furRowH;furShelfX=0;furRowH=0;}
     if(furShelfY+h>limit){
      if(retried){pendingFurUploads.length=0;return false;}
      resetFurAtlas();pendingFurUploads.length=0;retried=true;restarted=true;break;
     }
     const slot=furSlots.size;
     const uploadPixels=typeof SharedArrayBuffer==='function'&&v.pixels.buffer instanceof SharedArrayBuffer?v.pixels.slice():v.pixels;
     const entry={slot,x:furShelfX,y:furShelfY,w,h,stride:fur.stride,pixels:uploadPixels};
     furSlots.set(v.id,entry);
     setVariantSlot(v.id,slot);
     furMetaWords[slot*4]=entry.x;
     furMetaWords[slot*4+1]=entry.y;
     furMetaWords[slot*4+2]=entry.stride;
     furMetaWords[slot*4+3]=0;
     furShelfX+=w;
     if(h>furRowH)furRowH=h;
     furMetaDirty=true;
     pendingFurUploads.push(entry);
    }
    if(restarted)break;
   }
   if(!restarted)break;
  }
  const neededH=Math.max(1,furShelfY+furRowH);
  const atlasGrew=fit(T.furAtlas,atlasW,neededH,true,512);
  if(atlasGrew){
   // Re-upload all resident fur variants into the grown texture allocation.
   for(const entry of furSlots.values()){
    put(T.furAtlas,entry.x,entry.y,entry.w,entry.h,entry.pixels);
   }
  }else{
   for(let i=0;i<pendingFurUploads.length;i++){
    const entry=pendingFurUploads[i];
    put(T.furAtlas,entry.x,entry.y,entry.w,entry.h,entry.pixels);
   }
  }
  pendingFurUploads.length=0;
  if(furMetaDirty){
   fit(T.furMeta,256,4,true,4);
   put(T.furMeta,0,0,256,4,furMetaWords);
   furMetaDirty=false;
  }
  return true;
 }

 const paletteRowRefs=[];
 const paletteRowCopies=[];

 function ensurePaletteRow(paletteRow,pal){
  const palGrew=fit(T.palettes,256,Math.max(4,paletteRow+1),true,4);
  if(palGrew){paletteRowRefs.length=0;paletteRowCopies.length=0;}
  if(!palGrew){
   if(paletteRowRefs[paletteRow]===pal)return;
   const cached=paletteRowCopies[paletteRow];
   if(cached){
    let same=true;
    if((pal.byteOffset&3)===0&&pal.byteLength>=1024){
     const curU32=new Uint32Array(pal.buffer,pal.byteOffset,256);
     const prevU32=cached.u32;
     for(let i=0;i<256;i++)if(prevU32[i]!==curU32[i]){same=false;break;}
    }else{
     const prevU8=cached.u8;
     for(let i=0;i<1024;i++)if(prevU8[i]!==pal[i]){same=false;break;}
    }
    if(same){
     paletteRowRefs[paletteRow]=pal;
     return;
    }
   }
  }
  put(T.palettes,0,paletteRow,256,1,pal);
  paletteRowRefs[paletteRow]=pal;
  let cached=paletteRowCopies[paletteRow];
  if(!cached){
   const buf=new ArrayBuffer(1024);
   cached=paletteRowCopies[paletteRow]={u8:new Uint8Array(buf),u32:new Uint32Array(buf)};
  }
  cached.u8.set(pal.subarray(0,1024));
 }

 const compileScratch=createBallzCompileScratch();
 let instanceScratch=new Int32Array(1024*SCENE_INSTANCE_STRIDE);

 function drawCompiledPetInternal(compiled,{viewX,viewY,viewW,viewH,eraseRect,eraseAt,peelStack,paletteRow=0,desktop=false},inPlace){
  if(!compiled||compiled.primCount<=0)return true;
  if(!ensureLuts(compiled.luts))return false;
  if(!ensureFurVariants(compiled.furs))return false;

  // Remap variant IDs in instance data to resident GPU furSlot indices.
  const totalWords=compiled.primCount*SCENE_INSTANCE_STRIDE;
  let buf;
  if(inPlace){
   buf=compiled.instances;
  }else{
   if(instanceScratch.length<totalWords)instanceScratch=new Int32Array(Math.max(totalWords,instanceScratch.length*2));
   instanceScratch.set(compiled.instances.subarray(0,totalWords),0);
   buf=instanceScratch;
  }
  const slotLen=variantIdToSlot.length;
  for(let i=0;i<totalWords;i+=SCENE_INSTANCE_STRIDE){
   const vid=buf[i+9];
   if(vid>=0){
    const slot=vid<slotLen?variantIdToSlot[vid]:-1;
    if(slot<0)return false;
    buf[i+9]=slot;
   }
  }

  ensurePaletteRow(paletteRow,compiled.palette);

  // Upload exact line/eyelid/whisker scanline spans needed without zero-padding.
  const spanPairsCount=compiled.spanCount??(compiled.spans.length>>1);
  if(spanPairsCount>0){
   const fullRows=spanPairsCount>>10;
   const rem=spanPairsCount&1023;
   const spanRows=fullRows+(rem>0?1:0);
   if(spanRows>limit)return false;
   fit(T.lineSpans,SPAN_TEX_WIDTH,spanRows,true,16);
   const rawSpans=compiled.spans;
   const spans=typeof SharedArrayBuffer==='function'&&rawSpans.buffer instanceof SharedArrayBuffer
    ?rawSpans.slice(0,spanPairsCount*2):rawSpans;
   if(fullRows>0){
    put(T.lineSpans,0,0,SPAN_TEX_WIDTH,fullRows,spans.subarray(0,fullRows*SPAN_TEX_WIDTH*2));
   }
   if(rem>0){
    put(T.lineSpans,0,fullRows,rem,1,spans.subarray(fullRows*SPAN_TEX_WIDTH*2,spanPairsCount*2));
   }
  }

  // Orphan the instance VBO with STREAM_DRAW to avoid multi-pet stalls.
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
  const uploadView=buf.subarray(0,totalWords);
  if(uploadView.byteLength>instanceBufBytes){
   instanceBufBytes=Math.max(uploadView.byteLength,instanceBufBytes*2,65536);
   gl.bufferData(gl.ARRAY_BUFFER,instanceBufBytes,gl.STREAM_DRAW);
  }
  gl.bufferSubData(gl.ARRAY_BUFFER,0,uploadView);
  gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,compiled.primCount);
  gl.bindVertexArray(null);
  onDraw();
  return true;
 }

 function drawCompiledPet(compiled,options){
  return drawCompiledPetInternal(compiled,options,false);
 }

 function drawScenePose(scenePose,phase,options){
  const compiled=compileBallzScenePrimitivesInto(scenePose,phase,compileScratch);
  if(!compiled)return true;
  try{
   return drawCompiledPetInternal(compiled,options,true);
  }finally{
   compiled.palette=compiled.luts=compiled.furs=null;
  }
 }

 function takeGrew(){
  const v=grew;grew=false;return v;
 }

 return {drawCompiledPet,drawScenePose,takeGrew};
}
