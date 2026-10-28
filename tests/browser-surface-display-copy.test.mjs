import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../web/native-runtime-memory.js';
import {createBrowserSurfacePlatform} from '../web/browser-surface-platform.js';

// Differential check of the display copy in stretchBlt: the RGBA words written
// on little-endian hosts must equal the byte-by-byte conversion, which also
// runs when the ImageData's bytes are not word aligned.
const rng=seed=>()=>((seed=Math.imul(seed^(seed>>>15),0x2c1b3c6d)+0x6d2b79f5|0)>>>0)/4294967296;
function run(seed,aligned){
 const r=rng(seed),int=n=>Math.floor(r()*n);
 const memory=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0x77)}),api=createBrowserSurfacePlatform(memory),h=api.hostServices,alloc=n=>memory.hostServices.allocateNativePetConstruction(n);
 const info=alloc(1064);info.fill(0);const d=new DataView(info.buffer,info.byteOffset,info.length);d.setUint32(0,40,true);d.setUint16(12,1,true);
 const width=1+int(17),height=1+int(9),bits=int(3)?24:8,colors=bits===8?256:0;
 d.setInt32(4,width,true);d.setInt32(8,int(2)?height:-height,true);d.setUint16(14,bits,true);d.setUint32(32,colors,true);
 for(let i=0;i<colors*4;i++)info[40+i]=int(256);
 const output=alloc(4),handle=h.createDIBSection(null,info,0,output,null,123),pixels=api.bitmapPixels(handle);
 for(let i=0;i<pixels.length;i++)pixels[i]=int(256);
 const frames=[],ctx={canvas:{width:1+int(20),height:1+int(12)},
  createImageData(w,hh){const n=w*hh*4,data=aligned?new Uint8ClampedArray(n):new Uint8ClampedArray(new ArrayBuffer(n+4),1+int(3),n);return {width:w,height:hh,data};},
  putImageData(image,x,y){frames.push({x,y,width:image.width,height:image.height,data:[...image.data]});}};
 const hwnd={};api.bindWindow(hwnd,ctx);const dc=h.getDC(hwnd),source=h.createCompatibleDC(dc);h.selectObject(source,handle);
 const w=1+int(width),hh=1+int(height),sx=int(width-w+1),sy=int(height-hh+1);
 const result=h.stretchBlt(dc,int(24)-4,int(14)-3,w,hh,source,sx,sy,w,hh,0xcc0020);
 return {result,frames};
}
test('display stretchBlt writes the same RGBA bytes through words and bytes',()=>{
 let written=0;
 for(let seed=1;seed<=1500;seed++){
  const a=run(seed,true),b=run(seed,false);
  assert.deepEqual(a,b,`seed ${seed}`);written+=a.frames.length;
 }
 assert.ok(written>400,`frames ${written}`);
});
