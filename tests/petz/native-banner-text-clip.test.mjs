import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeBannerSpriteConstruction} from '../../web/petz/native-banner-sprite-construction.js';
import {createNativeBannerDrawing} from '../../web/petz/native-banner-drawing.js';
import {createBrowserSurfacePlatform} from '../../web/petz/browser-surface-platform.js';
import {createBrowserFontPlatform} from '../../web/petz/browser-font-platform.js';

// Publication paints a sprite that did not change once for every changed rectangle that meets it, with that
// rectangle as the clip. The banner's text is stored only inside such a clip (port addition). A clip that holds the
// banner's whole bounds is a whole paint and is drawn as before.
const rect=(l,t,r,b)=>({field0:l,field4:t,field8:r,fieldc:b});
function banner({clipService=true}={}){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),events=[],palette=new Uint8Array(4096).fill(7);
 const world={...heap.hostServices,getShlGlobals:()=>({flag2d:1,flag1:0,field298:24}),global66a810:{field50:0},global647d28:new Uint8Array(576),
  getNativeBannerDrawingStackBytes:(_a,n)=>new Uint8Array(n).fill(0xa5),getSysColor:()=>0x123456,getNativeBitmapPaletteLookup:()=>palette,
  global6626b8:{},global662cd8:new Uint8Array(1024),getNativeSurfaceTextStackBytes:n=>new Uint8Array(n),createFontA:height=>({height}),selectObject:()=>({}),
  getTextExtentPoint32A:(_dc,_text,_n,out)=>{out.field0=20;out.field4=24;},deleteObject:()=>{},setTextColor:()=>{},setBkColor:()=>{},getBkMode:()=>2,setBkMode:()=>{},
  drawTextA:(_dc,_text,_count,bounds,_flags,roomTip)=>{assert.equal(roomTip,true);events.push(['draw',rect(bounds.field0,bounds.field4,bounds.field8,bounds.fieldc)]);}};
 if(clipService)world.setTextClip=clip=>events.push(['clip',clip&&rect(clip.field0,clip.field4,clip.field8,clip.fieldc)]);
 const actor=createNativeBannerSpriteConstruction(world).construct(world.allocateNativePetConstruction(0x3ec4)),s=actor.execution;
 s.field3e68=0;s.field3eac=4;heap.bytes(actor,0x3c60,5).set([84,101,115,116,0]);
 // The surface's origin (+c, +10) moves both the text rectangle and the clip.
 const surface=world.allocateNativePetConstruction(0xa4);surface.fill(0);const view=new DataView(surface.buffer,surface.byteOffset,0xa4);view.setInt32(0xc,5,true);view.setInt32(0x10,7,true);
 return{heap,events,state:s,draw:clip=>createNativeBannerDrawing(world).draw(actor,clip,rect(-11,-9,90,42),surface,0)};
}
const placed=rect(34,13,54,37);

test('a new text tip is visible on every opening frame, including partial repaints',()=>{
 const f=banner();
 for(const age of [0,1,2,3,4]){
  f.state.field3eac=age;f.events.length=0;
  f.draw(rect(30,10,40,20));assert.deepEqual(f.events,[['clip',rect(35,17,45,27)],['draw',placed],['clip',null]]);
 }
});

test('a partial paint clips the banner text to its rectangle, moved by the surface origin, and clears the clip',()=>{
 const f=banner();f.draw(rect(30,10,40,20));
 assert.deepEqual(f.events,[['clip',rect(35,17,45,27)],['draw',placed],['clip',null]]);
 assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('a paint whose clip holds the whole bounds, or that has no clip, draws the text unclipped',()=>{
 for(const clip of [rect(-11,-9,90,42),rect(-20,-20,200,200),null,undefined,{}]){const f=banner();f.draw(clip);assert.deepEqual(f.events,[['draw',placed]]);}
});
test('a platform without setTextClip draws the whole text',()=>{
 const f=banner({clipService:false});f.draw(rect(30,10,40,20));assert.deepEqual(f.events,[['draw',placed]]);
});
test('the clip is cleared when the text draw fails',()=>{
 const f=banner(),failure=Error('draw failed');
 // The draw service is replaced through the events hook: the next draw throws.
 f.events.push=function(entry){if(entry[0]==='draw')throw failure;return Array.prototype.push.call(this,entry);};
 assert.throws(()=>f.draw(rect(30,10,40,20)),failure);assert.deepEqual(Array.from(f.events),[['clip',rect(35,17,45,27)],['clip',null]]);
});

// DrawTextA under setTextClip: inside the clip the pixels are those of the unclipped draw, outside it nothing is
// stored. Drawing the clipped part twice over a fresh copy of the same background stores the same pixels again.
function rng(seed){let s=seed>>>0;return()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/2**32;};}
const b64=bytes=>Buffer.from(bytes).toString('base64');
function fontData(){
 const random=rng(11),levels=[0,17,64,128,200,255],transfer=new Uint8Array(levels.length*65536);for(let i=0;i<transfer.length;i++)transfer[i]=Math.floor(random()*256);
 const glyphs=Array.from({length:256},()=>{const width=1+Math.floor(random()*6),height=1+Math.floor(random()*12),mask=new Uint8Array(width*height*3);for(let i=0;i<mask.length;i++)mask[i]=levels[Math.floor(random()*levels.length)];
  return {advance:2+Math.floor(random()*6),x:Math.floor(random()*3)-1,y:Math.floor(random()*3)-1,width,height,mask:b64(mask)};});
 return {format:'petz-gdi-font-v1',coverageLevels:levels,channelTransfer:b64(transfer),complexBytes:[200],fonts:[{size:-12,requestedFace:'MS Sans Serif',style:0,height:12,overhang:1,glyphs}]};
}
function textSide(topDown,mode){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),surface=createBrowserSurfacePlatform(heap),font=createBrowserFontPlatform({surface,payload:fontData()}),world={...surface.hostServices};
 const alloc=n=>heap.hostServices.allocateNativePetConstruction(n),info=alloc(40),out=alloc(4),d=new DataView(info.buffer,info.byteOffset,40),width=96,height=40;
 d.setUint32(0,40,true);d.setInt32(4,width,true);d.setInt32(8,topDown?-height:height,true);d.setUint16(12,1,true);d.setUint16(14,24,true);
 const bitmap=world.createDIBSection(null,info,0,out,null,0),dc=surface.createMemoryContext();world.selectObject(dc,bitmap);
 const services=font.hostServices;font.selectObject(dc,services.createFontA(12,0,0,0,400,0,0,0,0,0,0,0,0,'MS Sans Serif'));
 services.setTextColor(dc,0x3080c0);services.setBkColor(dc,0x102030);services.setBkMode(dc,mode);
 const backing=surface.bitmapPixels(bitmap),random=rng(3);for(let i=0;i<backing.length;i++)backing[i]=Math.floor(random()*256);
 const text=Uint8Array.from([...'Petz at play!\0'].map(c=>c.charCodeAt(0)));
 return{services,pixels:()=>Array.from(backing),stride:backing.length/height,width,height,topDown,draw:()=>services.drawTextA(dc,text,-1,rect(4,6,90,34),1)};
}
for(const topDown of [true,false])for(const mode of [1,2])test(`setTextClip stores only inside the clip (${topDown?'top-down':'bottom-up'} bitmap, background mode ${mode})`,()=>{
 const whole=textSide(topDown,mode),before=whole.pixels(),wholeResult=whole.draw(),full=whole.pixels();
 assert.notDeepEqual(full,before,'the text changes pixels');
 for(const clip of [rect(20,10,41,22),rect(-5,-5,30,60),rect(60,0,200,18),rect(30,12,30,20),rect(500,500,600,600)]){
  const part=textSide(topDown,mode);part.services.setTextClip(clip);const result=part.draw();part.services.setTextClip(null);
  const got=part.pixels();let inside=0;
  for(let y=0;y<part.height;y++)for(let x=0;x<part.width;x++){
   const at=(topDown?y:part.height-1-y)*part.stride+x*3,in_=x>=clip.field0&&x<clip.field8&&y>=clip.field4&&y<clip.fieldc,want=in_?full:before;
   if(in_&&(full[at]!==before[at]||full[at+1]!==before[at+1]||full[at+2]!==before[at+2]))inside++;
   assert.deepEqual(got.slice(at,at+3),want.slice(at,at+3),`pixel ${x},${y} with clip ${JSON.stringify(clip)}`);
  }
  assert.equal(result,wholeResult,'the result is the unclipped one');
  if(clip.field0===20)assert.ok(inside>0,'the clip holds text pixels');
  // Cleared: the next draw is whole again.
  const again=textSide(topDown,mode);again.services.setTextClip(clip);again.services.setTextClip(null);again.draw();assert.deepEqual(again.pixels(),full);
 }
});

test('room tips stroke the letters on both light and dark tiles and respect partial paints',()=>{
 const glyph={advance:8,x:0,y:0,width:1,height:1,mask:b64([255,255,255])};
 const transfer=new Uint8Array(2*65536);
 for(let fg=0;fg<256;fg++)for(let bg=0;bg<256;bg++){
  transfer[fg*256+bg]=bg;transfer[65536+fg*256+bg]=fg;
 }
 const payload={format:'petz-gdi-font-v1',coverageLevels:[0,255],channelTransfer:b64(transfer),
  fonts:[{size:-12,requestedFace:'MS Sans Serif',style:0,height:12,overhang:0,glyphs:Array(256).fill(glyph)}]};
 const w=20,h=12,pixels=new Uint8Array(w*h),target={width:w,height:h,
  read:(x,y)=>Array(3).fill(pixels[y*w+x]),write:(x,y,rgb)=>{pixels[y*w+x]=rgb[0];},commit(){}};
 const platform=createBrowserFontPlatform({payload,surface:{validateTextContext(){},textTarget:()=>target}});
 const dc={},s=platform.hostServices;
 platform.selectObject(dc,s.createFontA(12,0,0,0,400,0,0,0,0,0,0,0,0,'MS Sans Serif'));
 s.setBkMode(dc,1);
 const background=()=>{for(let i=0;i<pixels.length;i++)pixels[i]=i%w<10?255:0;};
 const draw=()=>s.drawTextA(dc,Uint8Array.of(65,65,0),-1,rect(5,5,21,17),0,true);
 background();draw();const full=pixels.slice();
 for(const x of [5,13]){
  assert.equal(pixels[5*w+x],255);
  for(const [dx,dy] of [[-2,0],[2,0],[0,-2],[0,2]])assert.equal(pixels[(5+dy)*w+x+dx],28);
  assert.equal(pixels[5*w+x-3],x<10?255:0);
 }
 background();
 for(const clip of [rect(0,0,12,h),rect(12,0,w,h)]){s.setTextClip(clip);draw();}
 assert.deepEqual(pixels,full);
});
