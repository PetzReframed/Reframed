import test from 'node:test';
import assert from 'node:assert/strict';
import {font, registerFontContract} from './browser-font-contract.mjs';
import {createBrowserFontPlatform,installBrowserFontPlatform} from '../../web/petz/browser-font-platform.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
function authoredPacket() {
  const glyph = { advance: 3, x: 0, y: 0, width: 0, height: 0, mask: '' };
  const makeFont = style => ({
    size: 1, requestedFace: 'MS Sans Serif', style, height: 10, overhang: 0,
    glyphs: Array.from({ length: 256 }, () => ({ ...glyph })),
  });
  return {
    format: 'petz-gdi-font-v1', coverageLevels: [0], complexBytes: [173],
    channelTransfer: Buffer.alloc(65536).toString('base64'), fonts: [makeFont(0), makeFont(1)],
  };
}
test('authored font: DrawTextA native canvas transfers only its origin-adjusted clipping rectangle',async t=>{
 class Context{
  canvas={width:640,height:480};
  createImageData(width,height){return {width,height,data:new Uint8ClampedArray(width*height*4).fill(19)};}
  getImageData(x,y,w,h){this.read=[x,y,w,h];return this.createImageData(w,h);}
  putImageData(image,x,y){this.written={image,x,y};}
 }
 const key='CanvasRenderingContext2D',previous=Object.getOwnPropertyDescriptor(globalThis,key);
 Object.defineProperty(globalThis,key,{configurable:true,value:Context});
 t.after(()=>{if(previous)Object.defineProperty(globalThis,key,previous);else delete globalThis[key];});
 const module=await import('../../web/petz/browser-surface-platform.js?font-clip');
 let notifications=0;
 const surface=module.createBrowserSurfacePlatform(createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),{onDisplayWrite:()=>notifications++});
 const payload=authoredPacket();Object.assign(payload.fonts[1].glyphs[65],{width:2,height:1,mask:'AAAAAAAA'});
 const world={...surface.hostServices};installBrowserFontPlatform(world,createBrowserFontPlatform({surface,payload}));
 const hwnd={},ctx=new Context();surface.bindWindow(hwnd,ctx);
 const dc=world.getDC(hwnd);world.selectObject(dc,font({world}));world.setWindowOrgEx(dc,10,20,null);
 const rect={field0:8,field4:30,field8:18,fieldc:38},text=Uint8Array.of(65,65,65);
 for(const mode of [1,2]){
  world.setBkMode(dc,mode);delete ctx.putImageData;
  const draw=()=>world.drawTextA(dc,text,text.length,rect,1);
  assert.equal(draw(),10);assert.deepEqual(ctx.read,[0,10,8,8]);
  const clipped=ctx.written;assert.deepEqual([clipped.x,clipped.y],[0,10]);
  ctx.putImageData=Context.prototype.putImageData;
  assert.equal(draw(),10);assert.deepEqual(ctx.read,[0,0,640,480]);
  for(let y=0;y<8;y++){
   const at=(10+y)*640*4;
   assert.deepEqual(clipped.image.data.slice(y*32,y*32+32),ctx.written.image.data.slice(at,at+32));
  }
  assert.ok(clipped.image.data.includes(0));
 }
 delete ctx.putImageData;
 for(const [left,top] of [[-20,25],[660,25],[15,-10],[15,505]]){
  const offscreen={field0:left,field4:top,field8:left+8,fieldc:top+8};
  const before=notifications;
  assert.equal(world.drawTextA(dc,text,text.length,offscreen,1),10);
  assert.deepEqual(ctx.read,[0,0,1,1]);assert.deepEqual([...ctx.written.image.data],[19,19,19,19]);
  assert.deepEqual([ctx.written.x,ctx.written.y],[0,0]);assert.equal(notifications,before+1);
 }
});
registerFontContract((name, run) => test('authored font: ' + name, () => run(authoredPacket())));
