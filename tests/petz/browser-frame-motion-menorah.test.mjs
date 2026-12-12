import test from 'node:test';import assert from 'node:assert/strict';import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import{createNativeRuntimeMemory}from'../../web/shared/native-runtime-memory.js';
import{createNativeFilmstripLoading,initializeNativeFilmstripCache}from'../../web/petz/native-filmstrip-loading.js';
import{createNativeFilmstripFrames}from'../../web/petz/native-filmstrip-frames.js';
import{createNativeToyDrawing}from'../../web/petz/native-toy-drawing.js';
import{createBrowserFrameMotionCapture}from'../../web/petz/browser-frame-motion.js';
import {registerNativeExeFamilyRoomToy} from '../../web/petz/native-family-room-toy-construction.js';
import {authoredNativeFilmstrip} from './authored-native-filmstrip.js';

const root=fileURLToPath(new URL('../../',import.meta.url));
let originalSprite;
function loadOriginalSprite(python){
 if(originalSprite)return originalSprite;
 const decoded=spawnSync(python,['-c',`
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
 originalSprite=new Uint8Array(Buffer.from(decoded.stdout.trim(),'base64'));
 return originalSprite;
}
function retailTest(name,run){
 if(process.env.PETZ_VERIFY_RETAIL!=='1')return;
 test(name,async()=>{
  const {gameFilesAvailable,python}=await import('./game-files.mjs');
  assert.ok(gameFilesAvailable,'The retail comparison requires the local Petz asset tree and test Python');
  run(fixture(loadOriginalSprite(python)));
 });
}

function fixture(sprite){const bytes=sprite.slice(),heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),module={},shell={flag18:0,field38:'',field518:module,field528:[],field52c:0,field51c:[],field520:0},width=240,height=150,pixels=new Uint8Array(width*height*3),palette=new Uint8Array(1024);for(let i=0;i<256;i++)palette.set([i,i,i,0],i*4);
 const world={...heap.hostServices,castNativeTextureSpriteSurface:s=>s,global6626a8:null,getPaletteEntries(){},getShlGlobals:()=>shell,getRawMemoryErrorState:()=>({code:0,parameter:'',previousCode:0}),updateInitGasGuage(){},getNativeFilmstripStackBytes:n=>new Uint8Array(n),findResource:()=>({bytes}),sizeofResource:(_,r)=>r.bytes.length,loadResource:(_,r)=>r,lockResource:r=>r.bytes,freeResource(){},getNativeTextureOrigin:(_,o)=>Object.assign(o,{field0:0,field4:0}),getNativeTextureRectangle:(_,o)=>Object.assign(o,{field0:0,field4:0,field8:width,fieldc:height}),getNativeTextureStride:()=>width*3,getNativeTextureBitDepth:()=>24,lockNativeTexturePixels:()=>pixels,unlockNativeTexturePixels(){},getNativeBitmapDibPalette:()=>palette};
 initializeNativeFilmstripCache(world,heap);const loading=createNativeFilmstripLoading(world),film=loading.construct(world.allocateNativePetConstruction(0x150),null);assert.equal(loading.load(film,'HNKA_M1.spr'),true);const actor={execution:{field3c24:film}},handle={},destination={},canvas={},surface={bitmapForSurface:()=>handle,bitmapOriginForSurface:()=>({x:0,y:0}),describeBitmap:()=>({width,height,bitsPerPixel:24,stride:width*3,topDown:false}),bitmapPixels:()=>pixels},capture=createBrowserFrameMotionCapture({surface,wasm:null});world.nativeFrameMotion=capture;
 const frames=createNativeFilmstripFrames(world),rectangle=index=>frames.rectangle(film,{},index);
 function frame(index,x=0,y=0){film.field112=index;const source=rectangle(index),bounds={field0:source.field0+x,field4:source.field4+y,field8:source.field8+x,fieldc:source.fieldc+y};pixels.fill(0);capture.before(actor,destination,bounds);createNativeToyDrawing(world).drawAlpo(actor,bounds,bounds,destination,0);capture.after(actor,destination,bounds,bounds);capture.display(canvas,{source:handle,x:0,y:0,sourceX:0,sourceY:0});return capture.take(canvas);}
 const body=()=>{const out=[];for(let y=85;y<104;y++)for(let x=87;x<170;x++)out.push(...pixels.subarray(((height-1-y)*width+x)*3,((height-1-y)*width+x)*3+3));return out;};
 return{frame,rectangle,body,world,actor,pixel:(x,y)=>pixels[((height-1-y)*width+x)*3]};
}

retailTest('Menorah loops animate only lit candles in sprite coordinates',f=>{
 const tables={root:{},host:{},member:{}};registerNativeExeFamilyRoomToy(tables,'menorah');
 f.actor.execution.field0=tables.root;
 for(const night of [0,1,8]){
  f.world.getNativeMenorahTime=()=>new Date(2026,11,3+night,19).getTime();
  for(const [start,end] of [[0,10],[17,26]]){
   const draws=[];
   for(let i=start;i<end;i++){
    f.frame(i);
    const all=[],left=[];
    for(let y=10;y<105;y++)for(let x=80;x<172;x++){
     const color=f.pixel(x,y);all.push(color);
     if(x<119)left.push(color);
    }
    draws.push({all,left});
   }
   const changes=key=>draws.some(row=>row[key].some((value,j)=>value!==draws[0][key][j]));
   assert.equal(changes('all'),night>0);
   assert.equal(changes('left'),night===8);
   if(!night)assert.ok(draws[0].all.every(color=>![160,161,164,251].includes(color)));
  }
 }
});

function authoredFixture(){
 const indexedFrame=(left,top,rows)=>({left,top,width:rows[0].length,height:rows.length,encoding:1,
  stream:Uint8Array.from(rows.flatMap(row=>[row.length,...row]))});
 // Both the crop origin and the fallback bounds anchor change. The two solid body rows share one sprite origin.
 return fixture(authoredNativeFilmstrip('Animation',{bits:8,frames:[
  indexedFrame(0,0,[[0,31,0,0],[56,56,56,56],[91,91,91,91]]),
  indexedFrame(-2,-1,[[0,0,0,0,72,0],[44,0,0,0,0,85],[0,0,56,56,56,56],[0,0,91,91,91,91],[0,0,0,0,61,0]]),
 ]}));
}

test('authored sprite motion: a changing animation crop keeps a stationary body still',()=>{
 const f=authoredFixture();
 const body=()=>[41,42].flatMap(y=>[40,41,42,43].map(x=>f.pixel(x,y)));
 const expectedBody=[56,56,56,56,91,91,91,91];
 assert.deepEqual(f.rectangle(0),{field0:0,field4:0,field8:4,fieldc:3});
 assert.deepEqual(f.rectangle(1),{field0:-2,field4:-1,field8:4,fieldc:4});
 assert.equal(f.frame(0,40,40),null);
 assert.deepEqual(body(),expectedBody);
 assert.deepEqual([f.pixel(41,40),f.pixel(42,39)],[31,0]);
 assert.equal(f.frame(1,40,40),null);
 assert.deepEqual(body(),expectedBody);
 assert.deepEqual([f.pixel(41,40),f.pixel(42,39)],[0,72]);
 for(const index of [0,1,0,1,0]){
  assert.equal(f.frame(index,40,40),null);
  assert.deepEqual(body(),expectedBody);
 }
});

test('authored sprite motion: genuine movement keeps both deltas during a crop change',()=>{
 const f=authoredFixture();
 assert.equal(f.frame(0,40,40),null);
 const patch=f.frame(1,43,38);
 assert.ok(patch);
 assert.deepEqual(patch.layers.filter(layer=>layer.moving).map(layer=>[layer.dx,layer.dy]),[[-3,2]]);
 assert.deepEqual([f.pixel(40,41),f.pixel(43,39),f.pixel(46,40)],[0,56,91]);
});

retailTest('actual Menorah resting flames change crop while native body and motion anchor remain stationary',f=>{assert.equal(f.frame(17),null);const body=f.body();for(let i=18;i<=25;i++){const patch=f.frame(i);assert.deepEqual(f.body(),body,'original artwork stationarybody');assert.equal(patch===null,true,'crop animation must not create a moving layer at frame '+i);}});
retailTest('actual Menorah movement remains exact while its animation crop changes',f=>{f.frame(17);const patch=f.frame(18,3,0);assert.ok(patch);const layers=patch.layers.filter(x=>x.moving);assert.equal(layers.length,1);assert.deepEqual([layers[0].dx,layers[0].dy],[-3,0]);});

function checkCustomDraw(f,first,second,x,y,expected){
 const draw=createNativeToyDrawing(f.world);let calls=0;
 // The override delegates to the same native decoder, but remains a custom paint
 // contract: the presentation hook must not infer a sprite origin for it.
 f.world.drawNativeBitmap=(film,index,destination,bounds,clip,color)=>{
  calls++;const custom=f.world.drawNativeBitmap, motion=f.world.nativeFrameMotion;
  delete f.world.drawNativeBitmap;delete f.world.nativeFrameMotion;
  try{return draw.drawAlpo({execution:{field3c24:film}},clip,bounds,destination,color);}
  finally{f.world.drawNativeBitmap=custom;f.world.nativeFrameMotion=motion;}
 };
 assert.equal(f.frame(first,x,y),null);const patch=f.frame(second,x,y);
 assert.equal(calls,2);assert.ok(patch);
 assert.deepEqual(patch.layers.filter(x=>x.moving).map(x=>[x.dx,x.dy]),[expected]);
 // A draw-mode switch establishes the new anchor before publishing motion again.
 const customDraw=f.world.drawNativeBitmap;
 delete f.world.drawNativeBitmap;
 assert.equal(f.frame(first,x,y),null);
 const translated=f.frame(second,x+2,y);
 assert.deepEqual(translated.layers.filter(layer=>layer.moving).map(layer=>[layer.dx,layer.dy]),[[-2,0]]);
 f.world.drawNativeBitmap=customDraw;
 assert.equal(f.frame(first,x+2,y),null);
}

test('authored sprite motion: custom drawing uses the crop midpoint and bottom edge',()=>{
 checkCustomDraw(authoredFixture(),0,1,40,40,[1,-1]);
});
retailTest('custom bitmap drawing keeps the existing bounds anchor for actual Menorah frames',
 f=>checkCustomDraw(f,17,18,0,0,[-1,0]));
