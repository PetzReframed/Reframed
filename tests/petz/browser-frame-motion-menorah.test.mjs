import test from 'node:test';import assert from 'node:assert/strict';import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import{createNativeRuntimeMemory}from'../../web/shared/native-runtime-memory.js';
import{createNativeFilmstripLoading,initializeNativeFilmstripCache}from'../../web/petz/native-filmstrip-loading.js';
import{createNativeFilmstripFrames}from'../../web/petz/native-filmstrip-frames.js';
import{createNativeToyDrawing}from'../../web/petz/native-toy-drawing.js';
import{createBrowserFrameMotionCapture}from'../../web/petz/browser-frame-motion.js';
// Decode the preserved original resource; no generated SPR fixture is checked in.
const root=fileURLToPath(new URL('../../',import.meta.url));
const decoded=spawnSync(join(root,'.venv',process.platform==='win32'?'Scripts/python.exe':'bin/python'),['-c',`
from pathlib import Path
import base64, hashlib
from server.petz.assets import PeFile
from tools.petz.assets.source import game_file
from server.petz.legacy_filmstrip import legacy_filmstrip_sprite
path=game_file('Resource/Toyz/Menorah.toy')
assert hashlib.sha256(path.read_bytes()).hexdigest()=='5b4b8c2318f876a63eba741494bc984a1994e039d44943cc1077dfe7bddf1271'
pe=PeFile(path)
print(base64.b64encode(legacy_filmstrip_sprite(pe.get('FLH','HNKA_M1'),pe.get('FLM','HNKA_M1'))).decode())
`],{cwd:root,encoding:'utf8',timeout:30000,windowsHide:true});
assert.equal(decoded.status,0,decoded.stderr||String(decoded.error));
const originalSprite=new Uint8Array(Buffer.from(decoded.stdout.trim(),'base64'));
function fixture(){const bytes=originalSprite.slice(),heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),module={},shell={flag18:0,field38:'',field518:module,field528:[],field52c:0,field51c:[],field520:0},width=240,height=150,pixels=new Uint8Array(width*height*3),palette=new Uint8Array(1024);for(let i=0;i<256;i++)palette.set([i,i,i,0],i*4);
 const world={...heap.hostServices,castNativeTextureSpriteSurface:s=>s,global6626a8:null,getPaletteEntries(){},getShlGlobals:()=>shell,getRawMemoryErrorState:()=>({code:0,parameter:'',previousCode:0}),updateInitGasGuage(){},getNativeFilmstripStackBytes:n=>new Uint8Array(n),findResource:()=>({bytes}),sizeofResource:(_,r)=>r.bytes.length,loadResource:(_,r)=>r,lockResource:r=>r.bytes,freeResource(){},getNativeTextureOrigin:(_,o)=>Object.assign(o,{field0:0,field4:0}),getNativeTextureRectangle:(_,o)=>Object.assign(o,{field0:0,field4:0,field8:width,fieldc:height}),getNativeTextureStride:()=>width*3,getNativeTextureBitDepth:()=>24,lockNativeTexturePixels:()=>pixels,unlockNativeTexturePixels(){},getNativeBitmapDibPalette:()=>palette};
 initializeNativeFilmstripCache(world,heap);const loading=createNativeFilmstripLoading(world),film=loading.construct(world.allocateNativePetConstruction(0x150),null);assert.equal(loading.load(film,'HNKA_M1.spr'),true);const actor={execution:{field3c24:film}},handle={},destination={},canvas={},surface={bitmapForSurface:()=>handle,bitmapOriginForSurface:()=>({x:0,y:0}),describeBitmap:()=>({width,height,bitsPerPixel:24,stride:width*3,topDown:false}),bitmapPixels:()=>pixels},capture=createBrowserFrameMotionCapture({surface,wasm:null});world.nativeFrameMotion=capture;
 function frame(index,x=0,y=0){film.field112=index;const source=createNativeFilmstripFrames(world).rectangle(film,{},index),bounds={field0:source.field0+x,field4:source.field4+y,field8:source.field8+x,fieldc:source.fieldc+y};pixels.fill(0);capture.before(actor,destination,bounds);createNativeToyDrawing(world).drawAlpo(actor,bounds,bounds,destination,0);capture.after(actor,destination,bounds,bounds);capture.display(canvas,{source:handle,x:0,y:0,sourceX:0,sourceY:0});return capture.take(canvas);}
 const body=()=>{const out=[];for(let y=85;y<104;y++)for(let x=87;x<170;x++)out.push(...pixels.subarray(((height-1-y)*width+x)*3,((height-1-y)*width+x)*3+3));return out;};return{frame,body,world};}
test('actual Menorah resting flames change crop while native body and motion anchor remain stationary',()=>{const f=fixture();assert.equal(f.frame(17),null);const body=f.body();for(let i=18;i<=25;i++){const patch=f.frame(i);assert.deepEqual(f.body(),body,'original artwork stationarybody');assert.equal(patch===null,true,'crop animation must not create a moving layer at frame '+i);}});
test('actual Menorah movement remains exact while its animation crop changes',()=>{const f=fixture();f.frame(17);const patch=f.frame(18,3,0);assert.ok(patch);const layers=patch.layers.filter(x=>x.moving);assert.equal(layers.length,1);assert.deepEqual([layers[0].dx,layers[0].dy],[-3,0]);});

test('custom bitmap drawing keeps the existing bounds anchor for actual Menorah frames',()=>{
 const f=fixture(),draw=createNativeToyDrawing(f.world);let calls=0;
 // The override delegates to the same native decoder, but remains a custom paint
 // contract: the presentation hook must not infer a sprite origin for it.
 f.world.drawNativeBitmap=(film,index,destination,bounds,clip,color)=>{
  calls++;const custom=f.world.drawNativeBitmap, motion=f.world.nativeFrameMotion;
  delete f.world.drawNativeBitmap;delete f.world.nativeFrameMotion;
  try{return draw.drawAlpo({execution:{field3c24:film}},clip,bounds,destination,color);}
  finally{f.world.drawNativeBitmap=custom;f.world.nativeFrameMotion=motion;}
 };
 assert.equal(f.frame(17),null);const patch=f.frame(18);
 assert.equal(calls,2);assert.ok(patch);
 assert.deepEqual(patch.layers.filter(x=>x.moving).map(x=>[x.dx,x.dy]),[[-1,0]]);
});
