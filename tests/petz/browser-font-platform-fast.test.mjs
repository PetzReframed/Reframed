import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createBrowserSurfacePlatform} from '../../web/petz/browser-surface-platform.js';
import {createBrowserFontPlatform} from '../../web/petz/browser-font-platform.js';
import {createBrowserFontPlatform as createReferenceFontPlatform} from './browser-font-platform-reference.js';

// Differential gate for DrawTextA's owned-pixel path: the fast platform (which
// writes the surface's raw pixel bytes) and the reference copy (read/write per
// pixel) draw the same seeded texts into identical bitmaps and displays; pixels,
// results, rectangle stores and failures must be identical.
function rng(seed){let s=seed>>>0;return()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/2**32;};}
const b64=bytes=>Buffer.from(bytes).toString('base64');
function payload(seed){
 const random=rng(seed),levels=[0,17,64,128,200,255],transfer=new Uint8Array(levels.length*65536);
 for(let i=0;i<transfer.length;i++)transfer[i]=Math.floor(random()*256);
 const glyphs=height=>Array.from({length:256},()=>{const width=Math.floor(random()*6),h=Math.floor(random()*(height+1)),mask=new Uint8Array(width*h*3);for(let i=0;i<mask.length;i++)mask[i]=levels[Math.floor(random()*levels.length)];
  return {advance:Math.floor(random()*8),x:Math.floor(random()*3)-1,y:Math.floor(random()*3)-1,width,height:h,mask:b64(mask)};});
 return {format:'petz-gdi-font-v1',coverageLevels:levels,channelTransfer:b64(transfer),complexBytes:[200],
  fonts:[{size:-12,requestedFace:'MS Sans Serif',style:0,height:12,overhang:1,glyphs:glyphs(12)},{size:-12,requestedFace:'MS Sans Serif',style:1,height:9,overhang:0,glyphs:glyphs(9)}]};
}
// One heap, surface and font platform per side; a 24-bit DIB (top-down or
// bottom-up) or a bound display over a stub Canvas2D with readback.
function side(create,data,{display,topDown,width,height,fill}){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),surface=createBrowserSurfacePlatform(heap),font=create({surface,payload:data}),world={...surface.hostServices};
 let dc,pixels,image=null;
 if(display){
  image={data:new Uint8ClampedArray(width*height*4).map((_,i)=>fill(i))};
  const context={canvas:{width,height},createImageData(){},putImageData(){},getImageData:()=>({data:image.data})};
  const hwnd={};surface.bindWindow(hwnd,context);dc=world.getDC(hwnd);pixels=()=>Array.from(image.data);
 }else{
  const alloc=n=>heap.hostServices.allocateNativePetConstruction(n),info=alloc(40),out=alloc(4),d=new DataView(info.buffer,info.byteOffset,40);
  d.setUint32(0,40,true);d.setInt32(4,width,true);d.setInt32(8,topDown?-height:height,true);d.setUint16(12,1,true);d.setUint16(14,24,true);
  const bitmap=world.createDIBSection(null,info,0,out,null,0);dc=surface.createMemoryContext();world.selectObject(dc,bitmap);
  const backing=surface.bitmapPixels(bitmap);for(let i=0;i<backing.length;i++)backing[i]=fill(i);pixels=()=>Array.from(surface.bitmapPixels(bitmap));
 }
 const services=font.hostServices;
 return {dc,font,services,pixels,select:handle=>font.selectObject(dc,handle)};
}
function run(s,ops){
 const out=[];
 for(const op of ops){
  try{
   if(op.kind==='font'){const h=s.services.createFontA(12,0,0,0,op.bold?700:400,0,0,0,0,0,0,0,0,'MS Sans Serif');s.select(h);out.push('font');}
   else if(op.kind==='state'){s.services.setTextColor(s.dc,op.color);s.services.setBkColor(s.dc,op.background);s.services.setBkMode(s.dc,op.mode);out.push('state');}
   else{
    const rect=op.rectBytes?new Uint8Array(16):{};const values=[op.left,op.top,op.right,op.bottom];
    if(op.rectBytes){const d=new DataView(rect.buffer);values.forEach((v,i)=>d.setInt32(i*4,v,true));}else['field0','field4','field8','fieldc'].forEach((k,i)=>rect[k]=values[i]);
    const result=s.services.drawTextA(s.dc,op.text,op.count,rect,op.flags);
    const after=op.rectBytes?Array.from(rect):[rect.field0,rect.field4,rect.field8,rect.fieldc];
    out.push({result,after});
   }
  }catch(error){out.push({error:error.message});}
 }
 out.push(s.pixels());
 return out;
}
function seededCase(seed){
 const random=rng(seed*7919+3),int=(lo,hi)=>lo+Math.floor(random()*(hi-lo+1)),pick=a=>a[Math.floor(random()*a.length)];
 const surface={display:random()<0.35,topDown:random()<0.5,width:int(1,90),height:int(1,40)};const fillSeed=int(0,1e6);surface.fill=i=>(Math.imul(i+fillSeed,2654435761)>>>24)&255;
 const ops=[{kind:'font',bold:random()<0.3}];
 for(let n=int(1,8);n--;){
  if(random()<0.3)ops.push({kind:'state',color:int(0,0xffffff),background:int(0,0xffffff),mode:pick([1,2])});
  if(random()<0.1)ops.push({kind:'font',bold:random()<0.5});
  const chars=Array.from({length:int(0,12)},()=>random()<0.02?pick([38,200,9]):pick([65,66,97,32,48,13,10,int(39,126),int(128,199),int(201,255)]));
  if(random()<0.15&&chars.length>1){const i=int(0,chars.length-2);chars[i]=38;chars[i+1]=38;}
  const text=Uint8Array.from([...chars,0]),count=random()<0.05?chars.length+5:pick([-1,chars.length,int(0,chars.length)]);
  const left=int(-20,surface.width),top=int(-15,surface.height);
  ops.push({kind:'draw',text,count,left,top,right:left+int(-5,100),bottom:top+int(-5,40),flags:random()<0.02?4:pick([0,1,2,3,0x25,0x425,0,0]),rectBytes:random()<0.25});
 }
 return {surface,ops};
}
test('owned-pixel DrawTextA equals the reference over seeded texts, targets and states',()=>{
 const drawn={display:0,bitmap:0};let failed=0;const errors={};
 for(let p=0;p<4;p++){
  const data=payload(100+p);
  for(let c=0;c<150;c++){
   const {surface,ops}=seededCase(p*1000+c);
   const fast=run(side(createBrowserFontPlatform,data,surface),ops),reference=run(side(createReferenceFontPlatform,data,surface),ops);
   assert.deepStrictEqual(fast,reference,`payload ${p} case ${c}`);
   for(const r of fast.slice(0,-1))if(r?.result>0)drawn[surface.display?'display':'bitmap']++;else if(r?.error){failed++;errors[r.error]=(errors[r.error]??0)+1;}
  }
 }
 // The cases must mostly draw, on both kinds of target, and also reach failures.
 assert.ok(drawn.display>500&&drawn.bitmap>1000&&failed>200,JSON.stringify({drawn,failed,errors}));
});
test('targets without raw pixel access keep the read/write path',()=>{
 const data=payload(7),writes=[],make=create=>{const t={width:30,height:20,read:(x,y)=>[x&255,y&255,(x*y)&255],write:(x,y,rgb)=>writes.push([x,y,...rgb]),commit(){}};
  const surface={textTarget:()=>t,validateTextContext:()=>true,isTextContextActive:()=>true},f=create({surface,payload:data}),dc={};f.selectObject(dc,f.hostServices.createFontA(12,0,0,0,400,0,0,0,0,0,0,0,0,'MS Sans Serif'));f.hostServices.setBkMode(dc,2);return {f,dc};};
 const run2=create=>{writes.length=0;const {f,dc}=make(create);const r=f.hostServices.drawTextA(dc,Uint8Array.of(65,97,66,0),-1,{field0:0,field4:0,field8:30,fieldc:20},0);return [r,writes.slice()];};
 assert.deepStrictEqual(run2(createBrowserFontPlatform),run2(createReferenceFontPlatform));
 assert.ok(run2(createBrowserFontPlatform)[1].length>0);
});
