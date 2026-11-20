import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserFrameMotionCapture,composeBrowserFrameMotion} from '../../web/petz/browser-frame-motion.js';
import {createBrowserSurfacePlatform} from '../../web/petz/browser-surface-platform.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
const rect=(x,y,w,h)=>({field0:x,field4:y,field8:x+w,fieldc:y+h});
function fixture({topDown=true,width=320,height=280,ox=128,oy=128}={}){
 const handle={},destination={},canvas={},pixels=new Uint8Array((width*3+4)*height),info={width,height,stride:width*3+4,bitsPerPixel:24,topDown};let origin={x:ox,y:oy};
 const surface={bitmapForSurface:()=>handle,bitmapOriginForSurface:()=>({...origin}),describeBitmap:()=>info,bitmapPixels:()=>pixels};
 const capture=createBrowserFrameMotionCapture({surface,wasm:null});
 const index=(x,y)=>(topDown?y:height-1-y)*info.stride+x*3;
 function paint(r,color){for(let y=Math.max(0,r.field4+origin.y);y<Math.min(height,r.fieldc+origin.y);y++)for(let x=Math.max(0,r.field0+origin.x);x<Math.min(width,r.field8+origin.x);x++)pixels.fill(color,index(x,y),index(x,y)+3);}
 function draw(actor,r,color){capture.before(actor,destination,r);paint(r,color);capture.after(actor,destination,r,r);}
 function take(exclude=[]){capture.display(canvas,{source:handle,x:0,y:0,sourceX:origin.x,sourceY:origin.y});return capture.take(canvas,exclude);}
 function base(patch){const out=new Uint8ClampedArray(patch.width*patch.height*4);for(let y=0;y<patch.height;y++)for(let x=0;x<patch.width;x++){const p=index(x+patch.x+origin.x,y+patch.y+origin.y);out.set([pixels[p],pixels[p+1],pixels[p+2],255],(y*patch.width+x)*4);}return out;}
 return{capture,draw,take,base,clear:()=>pixels.fill(10),setOrigin:(x,y)=>origin={x,y}};
}
for(const topDown of [true,false])test(`full 108x68 moving Case panel keeps bottom rows with +128 origin (${topDown?'top-down':'bottom-up'})`,()=>{
 const f=fixture({topDown}),actor={};f.clear();f.draw(actor,rect(3,50,108,68),200);assert.equal(f.take(),null);
 f.clear();f.draw(actor,rect(6,49,108,68),200);const patch=f.take();assert.ok(patch);
 assert.deepEqual([patch.x,patch.y,patch.width,patch.height],[3,49,111,69]);
 const layer=patch.layers.find(l=>l.moving);assert.deepEqual([layer.dx,layer.dy],[-3,1]);assert.equal(layer.mask.reduce((a,b)=>a+b,0),108*68);
 const base=f.base(patch);assert.deepEqual(composeBrowserFrameMotion(patch,base,1),base);
 const output=composeBrowserFrameMotion(patch,base,0.5);
 for(let y=0;y<patch.height;y++)for(let x=0;x<patch.width;x++)assert.equal(output[(y*patch.width+x)*4],x>=2&&x<110&&y>=1&&y<69?200:10,`pixel ${x},${y}`);
});
test('origin translation precedes bitmap clipping and preserves static foreground ownership',()=>{
 const f=fixture({width:30,height:20,ox:4,oy:3}),actor={},post={};
 f.clear();f.draw(actor,rect(-5,2,8,5),200);f.draw(post,rect(0,0,1,15),90);f.take();
 f.clear();f.draw(actor,rect(-2,2,8,5),200);f.draw(post,rect(0,0,1,15),90);const patch=f.take();assert.ok(patch);
 assert.equal(patch.x,-4,'clip at bitmap zero means logical minus origin');
 const result=composeBrowserFrameMotion(patch,f.base(patch),0.5);
 for(let y=0;y<patch.height;y++)assert.equal(result[(y*patch.width+(0-patch.x))*4],90,'static post remains at logical x0');
});
test('surface-origin changes cancel at display blit and do not invent actor movement',()=>{
 const f=fixture(),actor={};f.clear();f.draw(actor,rect(10,20,8,5),200);f.take();
 f.setOrigin(120,110);f.clear();f.draw(actor,rect(10,20,8,5),200);assert.equal(f.take(),null);
 f.setOrigin(125,115);f.clear();f.draw(actor,rect(13,20,8,5),200);const patch=f.take();assert.deepEqual(f.capture.slide(actor),{dx:-3,dy:0});assert.equal(patch.x,10);
});
test('surface bitmap origin reads live signed native fields without allocating or retaining storage',()=>{
 const memory=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),surface=createBrowserSurfacePlatform(memory),raw=memory.hostServices.allocateNativePetConstruction(0xac),view=new DataView(raw.buffer,raw.byteOffset,raw.byteLength);
 view.setInt32(0xc,128,true);view.setInt32(0x10,-32,true);const prior=surface.bitmapOriginForSurface(raw);assert.deepEqual(prior,{x:128,y:-32});view.setInt32(0xc,-7,true);assert.deepEqual(surface.bitmapOriginForSurface(raw),{x:-7,y:-32});assert.deepEqual(prior,{x:128,y:-32});
 assert.throws(()=>surface.bitmapOriginForSurface(new Uint8Array(0xac)),/native heap/);memory.hostServices.freeNativePetConstruction(raw);assert.throws(()=>surface.bitmapOriginForSurface(raw),/freed/);
});

test('pose exclusions use display coordinates after origin translation',()=>{
 const f=fixture(),actor={};f.clear();f.draw(actor,rect(3,50,108,68),200);f.take();f.clear();f.draw(actor,rect(6,49,108,68),200);assert.equal(f.take([{x:6,y:49,width:4,height:4}]),null);assert.equal(f.capture.slide(actor),null);
});
