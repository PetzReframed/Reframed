import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeSandstorm,SANDSTORM_PARTICLES,SANDSTORM_GUSTS,SANDSTORM_PIXEL_BUDGET,supportsNativeSandstorm} from '../../web/petz/native-sandstorm.js';
import {SANDSTORM_TUMBLEWEEDS,decodeNativeSpriteSequence} from '../../web/petz/native-sandstorm-tumbleweeds.js';
import {registerNativeSceneAreaTables} from '../../web/petz/native-scene-area-tables.js';
import {createNativeWasmKernels,nativeWasmKernels,nativeWasmKernelsLoaded} from '../../web/petz/native-wasm-kernels.js';
import {shadeWeatherRgba} from '../../web/petz/native-rare-weather-drawing.js';
import {createBrowserFrameMotionCapture,composeBrowserFrameMotion,composeBrowserFramePoses} from '../../web/petz/browser-frame-motion.js';

// The dust tests run without tumbleweeds: their loader finds no frames.
function fixture(seed=0,tumbleweeds={load:()=>null}){
 const root={};registerNativeSceneAreaTables('wildWest',{root,download:{},banner:{}});
 const area={field0:root,field9b8:{},field6a4:0},other={field0:{}},shell={field4f8:1,field368:1,field2ac:{field0:-20,field4:0,field8:180,fieldc:80}};
 let mode='sandstorm',samples=0,night=false;
 const palette=new Uint8Array(1024);palette.set([10,20,30,0],7*4);
 const pixels=new Uint8Array(240*100*3).fill(40),world={getShlGlobals:()=>shell,nextRandom:()=>{samples++;return seed;},nativeRoomWeatherMode:()=>mode,wideRoomNight:()=>night,getNativeBitmapDibPalette:()=>palette};
 const surface={bitmapForSurface:()=>1,describeBitmap:()=>({bitsPerPixel:24,width:240,height:100,stride:720,topDown:true}),bitmapPixels:()=>pixels,bitmapOriginForSurface:()=>({x:40,y:0})};
 const api=createNativeSandstorm(world,{surface,tumbleweeds}),advance=()=>{shell.field368++;api.update(area);};
 return{api,area,other,shell,pixels,world,advance,setMode:value=>mode=value,setNight:value=>night=value,samples:()=>samples,rects:()=>{const values=[];api.dirty(r=>values.push({...r}));return values;}};
}
test('Wild West can enable or stop sandstorms independently of global weather',()=>{
 const f=fixture();
 f.shell.field4f8=0;
 f.world.nativeSceneOptions={weatherEnabled:area=>area===f.area};
 f.advance();assert.equal(f.api.active,true);
 f.shell.field4f8=1;f.world.nativeSceneOptions.weatherEnabled=()=>false;
 f.advance();assert.equal(f.api.active,false);
});

// Four 40 by 12 frames of palette index 7, with a one-row wobble. The floor's top is the room's top, so a weed's
// ground line is 50 pixels above the room's bottom.
const weedFrames=()=>Array.from({length:4},(_,k)=>({x:0,y:k%2,width:40,height:12,pixels:new Int16Array(40*12).fill(7)}));
const rolling=(loads=[])=>({load:name=>{loads.push(name);return weedFrames();},floor:()=>0});

test('only the Wild West supports sandstorms, with a fixed pool and no work outside the room',()=>{
 const f=fixture();assert.equal(supportsNativeSandstorm(f.area),true);assert.equal(supportsNativeSandstorm(f.other),false);
 f.api.update(f.other);assert.equal(f.samples(),0);assert.equal(f.api.particleCount,0);
 f.api.update(f.area);assert.equal(f.api.particleCount,SANDSTORM_PARTICLES);assert.equal(f.api.gustCount,SANDSTORM_GUSTS);
 assert.equal(SANDSTORM_PARTICLES,640);assert.equal(SANDSTORM_GUSTS,16);assert.ok(SANDSTORM_PIXEL_BUDGET<=2850000);
 for(let i=0;i<2000;i++)f.advance();
 assert.equal(f.api.particleCount,SANDSTORM_PARTICLES);assert.equal(f.samples(),1,'one seed, no gameplay random calls per particle or frame');
 f.api.update(f.other);assert.equal(f.api.active,false);
});

test('native ticks advance horizontal wind once with one room dirty rectangle, while drawing and repeated updates do not advance it',()=>{
 const f=fixture();f.api.update(f.area);
 const beforeRects=f.rects(),beforeDust=f.api.dustBounds();
 assert.deepEqual(beforeRects,[{...f.shell.field2ac}]);
 assert.equal(beforeDust.length,SANDSTORM_GUSTS+SANDSTORM_PARTICLES);
 f.api.update(f.area);assert.deepEqual(f.rects(),beforeRects);assert.deepEqual(f.api.dustBounds(),beforeDust);
 f.api.draw({});const drawnRects=f.rects(),drawnDust=f.api.dustBounds();
 assert.deepEqual(drawnRects,[{...f.shell.field2ac}]);assert.deepEqual(drawnDust,beforeDust);
 f.api.draw({});assert.deepEqual(f.rects(),drawnRects);assert.deepEqual(f.api.dustBounds(),beforeDust);
 f.advance();const afterDust=f.api.dustBounds();
 assert.ok(afterDust.every((r,i)=>(r.field0-beforeDust[i].field0)*f.api.direction>0));
 assert.ok(afterDust.every((r,i)=>Math.abs(r.field4-beforeDust[i].field4)<=1));
});

test('both wind directions are available, and veil and particles clip to resized and negative-origin rooms',()=>{
 const directions=new Set();
 for(const seed of [0,4,400,4000,8000,16000,24000,32764]){const f=fixture(seed);f.api.update(f.area);directions.add(f.api.direction);}
 assert.deepEqual([...directions].sort(),[-1,1]);
 const f=fixture();for(let i=0;i<80;i++)f.advance();
 f.api.draw({});
 const oldBounds={...f.shell.field2ac},newBounds={field0:0,field4:10,field8:80,fieldc:60};
 f.shell.field2ac=newBounds;f.advance();
 assert.deepEqual(f.rects(),[oldBounds,newBounds],'resize repaints both old and new room bounds');
 f.pixels.fill(40);f.api.draw({});
 let painted=0;
 for(let y=0;y<100;y++)for(let x=0;x<240;x++){
  const offset=(y*240+x)*3,changed=f.pixels[offset]!==40||f.pixels[offset+1]!==40||f.pixels[offset+2]!==40;
  if(changed){painted++;assert.ok(x>=40&&x<120&&y>=10&&y<60);}
 }
 assert.equal(painted,80*50,'every pixel inside the clipped room receives the storm veil');
 assert.ok(painted<SANDSTORM_PIXEL_BUDGET);
});

test('weather-off, another forced weather, room exit and disposal erase the last storm frame',()=>{
 for(const stop of ['off','rain','exit','dispose']){
  const f=fixture();for(let i=0;i<30;i++)f.advance();f.api.draw({});
  const lastRoom={...f.shell.field2ac};
  if(stop==='off'){f.shell.field4f8=0;f.advance();}
  if(stop==='rain'){f.setMode('rain');f.advance();}
  if(stop==='exit')f.api.update(f.other);
  if(stop==='dispose')f.api.dispose();
  assert.equal(f.api.active,false);assert.equal(f.api.particleCount,0);
  if(stop!=='dispose')assert.deepEqual(f.rects(),[lastRoom],'previous storm frame must be repainted from the room buffer');
  f.api.draw({});assert.deepEqual(f.rects(),[]);
 }
});

test('natural storms have bounded duration and a randomized wait between attempts',()=>{
 const f=fixture();f.setMode(null);f.api.update(f.area);assert.equal(f.api.active,false);
 f.shell.field368=1201;f.api.update(f.area);assert.equal(f.api.active,true);
 f.shell.field368=1601;f.api.update(f.area);assert.equal(f.api.active,false);
 f.shell.field368=2400;f.api.update(f.area);assert.equal(f.api.active,false);
 f.shell.field368=2401;f.api.update(f.area);assert.equal(f.api.active,true);
 const slower=fixture(16000);slower.setMode(null);slower.api.update(slower.area);slower.shell.field368=1201;slower.api.update(slower.area);assert.equal(slower.api.active,false);
});

test('restoring dirty rectangles prevents dust buildup and removes the entire last frame when stopped',()=>{
 const f=fixture();
 function restore(r){
  const left=Math.max(0,r.field0+40),right=Math.min(240,r.field8+40),top=Math.max(0,r.field4),bottom=Math.min(100,r.fieldc);
  if(left>=right||top>=bottom)return;
  for(let y=top;y<bottom;y++)f.pixels.fill(40,(y*240+left)*3,(y*240+right)*3);
 }
 for(let i=0;i<80;i++){f.advance();f.api.dirty(restore);f.api.draw({});}
 const incremental=new Uint8Array(f.pixels);
 f.pixels.fill(40);f.api.draw({});assert.deepEqual(f.pixels,incremental,'sparse restoration matches a clean full-room draw');
 f.setMode('clear');f.advance();f.api.dirty(restore);f.api.draw({});
 assert.ok(f.pixels.every(value=>value===40));
});

test('WASM SIMD, scalar WASM and JavaScript fallback draw byte-for-byte identical sandstorms across surface layouts and lighting',async()=>{
 await nativeWasmKernelsLoaded;
 const scalar=await createNativeWasmKernels({simd:false});
 assert.equal(nativeWasmKernels.ready,true);
 assert.ok(scalar?.ready);
 const width=220,height=96,stride=width*3+4,origin={x:36,y:4};
 const bounds={field0:-28,field4:2,field8:168,fieldc:86};
 const root={};registerNativeSceneAreaTables('wildWest',{root,download:{},banner:{}});
 let seed=0x73a1d;
 const basePixels=new Uint8Array(stride*height);
 for(let i=0;i<basePixels.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;basePixels[i]=seed>>>24;}
 for(const topDown of [true,false]){
  for(const [wideNight,nativeNight] of [[false,0],[true,0],[false,1]]){
   const runWith=mode=>{
    const pixels=basePixels.slice();
    const shell={field4f8:1,field368:1,field2ac:{...bounds}};
    const area={field0:root,field9b8:{},field6a4:nativeNight};
    const world={getShlGlobals:()=>shell,nextRandom:()=>4321<<2,nativeRoomWeatherMode:()=>'sandstorm',wideRoomNight:()=>wideNight,getNativeBitmapDibPalette:()=>new Uint8Array(1024)};
    const surface={bitmapForSurface:()=>1,describeBitmap:()=>({bitsPerPixel:24,width,height,stride:topDown?width*3:stride,topDown}),bitmapPixels:()=>pixels,bitmapOriginForSurface:()=>origin};
    const storm=createNativeSandstorm(world,{surface,tumbleweeds:{load:()=>null}});
    for(let i=0;i<24;i++){shell.field368++;storm.update(area);}
    const savedReady=nativeWasmKernels.ready,savedFog=nativeWasmKernels.shadeWeatherFogRect,savedReserve=nativeWasmKernels.reserve;
    try{
     if(mode==='scalar'){nativeWasmKernels.shadeWeatherFogRect=scalar.shadeWeatherFogRect;nativeWasmKernels.reserve=scalar.reserve;}
     else if(mode==='js')nativeWasmKernels.ready=false;
     storm.draw({});
    }finally{
     nativeWasmKernels.ready=savedReady;nativeWasmKernels.shadeWeatherFogRect=savedFog;nativeWasmKernels.reserve=savedReserve;
    }
    return pixels;
   };
   const simdPixels=runWith('simd'),scalarPixels=runWith('scalar'),jsPixels=runWith('js');
   assert.deepEqual(scalarPixels,simdPixels,`scalar mismatch topDown=${topDown} night=${wideNight||nativeNight}`);
   assert.deepEqual(jsPixels,simdPixels,`JS fallback mismatch topDown=${topDown} night=${wideNight||nativeNight}`);
  }
 }
});

test('sandstorms visibly veil the sky and desert floor and draw contrasting sand particles in Classic and Widescreen',()=>{
 const root={};registerNativeSceneAreaTables('wildWest',{root,download:{},banner:{}});
 for(const [width,height,isNight] of [[1024,768,false],[1920,1080,false],[1920,1080,true]]){
  const base=new Uint8Array(width*height*3);
  for(let y=0;y<height;y++){
   const sky=y<Math.floor(height*.25);
   const b=isNight?(sky?57:61):(sky?188:77);
   const g=isNight?(sky?36:52):(sky?128:116);
   const r=isNight?(sky?28:57):(sky?72:171);
   for(let x=0;x<width;x++){
    const o=(y*width+x)*3;
    base[o]=b;base[o+1]=g;base[o+2]=r;
   }
  }
  const pixels=base.slice();
  const shell={field4f8:1,field368:1,field2ac:{field0:0,field4:0,field8:width,fieldc:height}};
  const area={field0:root,field9b8:{},field6a4:isNight?1:0};
  const world={getShlGlobals:()=>shell,nextRandom:()=>1234<<2,nativeRoomWeatherMode:()=>'sandstorm',wideRoomNight:()=>isNight,getNativeBitmapDibPalette:()=>new Uint8Array(1024)};
  const surface={bitmapForSurface:()=>1,describeBitmap:()=>({bitsPerPixel:24,width,height,stride:width*3,topDown:true}),bitmapPixels:()=>pixels,bitmapOriginForSurface:()=>({x:0,y:0})};
  const storm=createNativeSandstorm(world,{surface,tumbleweeds:{load:()=>null}});
  for(let i=0;i<25;i++){shell.field368++;storm.update(area);}
  storm.draw({});
  let noticeable=0,sharpParticles=0;
  for(let y=0;y<height;y++){
   for(let x=1;x<width;x++){
    const o=(y*width+x)*3;
    const delta=Math.max(Math.abs(pixels[o]-base[o]),Math.abs(pixels[o+1]-base[o+1]),Math.abs(pixels[o+2]-base[o+2]));
    if(delta>=10)noticeable++;
    // Adjacent pixel contrast > 18 over a uniform band comes directly from individual sand streaks and grains.
    const step=Math.max(Math.abs(pixels[o]-pixels[o-3]),Math.abs(pixels[o+1]-pixels[o-2]),Math.abs(pixels[o+2]-pixels[o-1]));
    if(step>=18)sharpParticles++;
   }
  }
  assert.ok(noticeable>width*height*.9,`${width}x${height} night=${isNight} must visibly veil at least 90% of the room`);
  assert.ok(sharpParticles>=250,`${width}x${height} night=${isNight} must show hundreds of distinct sand grains and streaks`);
 }
});

test('front-layer sandstorm covers Wild West props, tumbleweeds, toys and pets once without compounding overlapping dirty rects and matches RGBA sub-rects',()=>{
 const width=96,height=48,stride=width*3+4,origin={x:16,y:4};
 const bounds={field0:-16,field4:-4,field8:width-16,fieldc:height-4};
 const root={};registerNativeSceneAreaTables('wildWest',{root,download:{},banner:{}});
 const base=new Uint8Array(stride*height);
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const o=y*stride+x*3;
  base[o]=70;base[o+1]=115;base[o+2]=170;
 }
 // Paint unshaded dark props (saloon door, pump, tumbleweed and pet) onto the composed surface before the front pass.
 for(const [x0,y0,b,g,r] of [[12,6,18,48,82],[34,18,14,24,42],[54,30,46,46,48],[72,22,220,220,230]]){
  for(let dy=0;dy<6;dy++)for(let dx=0;dx<8;dx++){
   const o=(y0+dy)*stride+(x0+dx)*3;
   base[o]=b;base[o+1]=g;base[o+2]=r;
  }
 }
 const runPass=split=>{
  const pixels=base.slice();
  const shell={field4f8:1,field368:1,field2ac:{...bounds}};
  const area={field0:root,field9b8:{},field6a4:0};
  const world={getShlGlobals:()=>shell,nextRandom:()=>2345<<2,nativeRoomWeatherMode:()=>'sandstorm',wideRoomNight:()=>false,getNativeBitmapDibPalette:()=>new Uint8Array(1024)};
  const surface={bitmapForSurface:()=>1,describeBitmap:()=>({bitsPerPixel:24,width,height,stride,topDown:true}),bitmapPixels:()=>pixels,bitmapOriginForSurface:()=>origin};
  const storm=createNativeSandstorm(world,{surface,tumbleweeds:{load:()=>null}});
  for(let i=0;i<28;i++){shell.field368++;storm.update(area);}
  let repainted=0;
  const shader=storm.frontShader({},()=>{repainted++;},bounds);
  assert.equal(repainted,1);
  if(split){
   shader.shadeRects([
    {field0:-16,field4:-4,field8:32,fieldc:28},
    {field0:8,field4:10,field8:width-16,fieldc:height-4},
    {field0:-16,field4:20,field8:24,fieldc:height-4},
    {field0:20,field4:-4,field8:width-16,fieldc:18},
   ]);
  }else shader.shadeRects([bounds]);
  return{pixels,storm,surface};
 };
 const full=runPass(false),split=runPass(true);
 assert.deepEqual(split.pixels,full.pixels,'overlapping dirty rects decompose without double-shading');
 // Every painted prop (saloon door, pump, tumbleweed and pet) is veiled by the front sandstorm pass.
 for(const [x0,y0,b,g,r] of [[12,6,18,48,82],[34,18,14,24,42],[54,30,46,46,48],[72,22,220,220,230]]){
  const o=(y0+2)*stride+(x0+3)*3;
  assert.notDeepEqual([full.pixels[o],full.pixels[o+1],full.pixels[o+2]],[b,g,r]);
 }
 // Sub-rectangle RGBA presentation pass matches the 24-bit front pass byte-for-byte (and skips transparent desktop pixels).
 let captured=null;
 const motionMock={beforeClip(){},weather(_dest,rec){captured=rec;}};
 const unshadedSurface={...full.surface,bitmapPixels:()=>base.slice()};
 const shell2={field4f8:1,field368:1,field2ac:{...bounds}};
 const storm2World={getShlGlobals:()=>shell2,nextRandom:()=>2345<<2,nativeRoomWeatherMode:()=>'sandstorm',wideRoomNight:()=>false,getNativeBitmapDibPalette:()=>new Uint8Array(1024),nativeFrameMotion:motionMock};
 const storm2=createNativeSandstorm(storm2World,{surface:unshadedSurface,tumbleweeds:{load:()=>null}});
 const area={field0:root,field9b8:{},field6a4:0};
 for(let i=0;i<28;i++){shell2.field368++;storm2.update(area);}
 const shader2=storm2.frontShader({},()=>{},bounds);
 shader2.captureUnshaded([bounds],motionMock);
 assert.ok(captured?.spec);
 const subX=11,subY=5,subW=67,subH=34;
 const rgba=new Uint8ClampedArray(subW*subH*4);
 for(let ry=0;ry<subH;ry++)for(let rx=0;rx<subW;rx++){
  const s=(subY+ry)*stride+(subX+rx)*3,d=(ry*subW+rx)*4;
  rgba[d]=base[s+2];rgba[d+1]=base[s+1];rgba[d+2]=base[s];
  rgba[d+3]=rx===0&&ry===0?0:255;
 }
 shadeWeatherRgba(rgba,subX+7,subY+9,subW,subH,{...captured.spec,dx:7+origin.x,dy:9+origin.y},true);
 assert.deepEqual([...rgba.subarray(0,4)],[base[subY*stride+subX*3+2],base[subY*stride+subX*3+1],base[subY*stride+subX*3],0]);
 for(let ry=0;ry<subH;ry++)for(let rx=0;rx<subW;rx++){
  if(rx===0&&ry===0)continue;
  const s=(subY+ry)*stride+(subX+rx)*3,d=(ry*subW+rx)*4;
  assert.deepEqual([rgba[d],rgba[d+1],rgba[d+2]],[full.pixels[s+2],full.pixels[s+1],full.pixels[s]],`RGBA mismatch at (${rx},${ry})`);
 }
});

test('smooth presentation composes moving tumbleweeds/toys and interpolated pet poses beneath the front sandstorm layer',()=>{
 const width=32,height=16,stride=width*3,pixels=new Uint8Array(width*height*3);
 const surface={bitmapForSurface:()=>1,describeBitmap:()=>({bitsPerPixel:24,width,height,stride,topDown:true}),bitmapPixels:()=>pixels,bitmapOriginForSurface:()=>({x:0,y:0})};
 const bounds={field0:0,field4:0,field8:width,fieldc:height};
 const root={};registerNativeSceneAreaTables('wildWest',{root,download:{},banner:{}});
 const shell={field4f8:1,field368:1,field2ac:{...bounds}};
 const area={field0:root,field9b8:{},field6a4:0};
 const canvas={},destination={};
 const capture=createBrowserFrameMotionCapture({surface,wasm:null});
 capture.display(canvas,{source:1,x:0,y:0,sourceX:0,sourceY:0});
 const world={getShlGlobals:()=>shell,nextRandom:()=>999<<2,nativeRoomWeatherMode:()=>'sandstorm',wideRoomNight:()=>false,nativeFrameMotion:capture,getNativeBitmapDibPalette:()=>new Uint8Array(1024)};
 const storm=createNativeSandstorm(world,{surface,tumbleweeds:{load:()=>null}});
 for(let i=0;i<24;i++){shell.field368++;storm.update(area);}

 // Frame 1: establish moving prop/tumbleweed anchor at x=4..8, y=6..10.
 for(let i=0;i<pixels.length;i+=3){pixels[i]=75;pixels[i+1]=118;pixels[i+2]=172;}
 const weed={},prevBox={field0:4,field4:6,field8:8,fieldc:10},nextBox={field0:10,field4:6,field8:14,fieldc:10};
 capture.before(weed,destination,prevBox,null);
 for(let y=6;y<10;y++)for(let x=4;x<8;x++){
  const at=(y*width+x)*3;pixels[at]=42;pixels[at+1]=44;pixels[at+2]=48;
 }
 capture.after(weed,destination,prevBox,prevBox);
 capture.take(canvas);

 // Frame 2: advance storm, move weed to x=10..14, and draw unshaded pet at x=20..24, y=6..10.
 shell.field368++;storm.update(area);
 for(let i=0;i<pixels.length;i+=3){pixels[i]=75;pixels[i+1]=118;pixels[i+2]=172;}
 capture.before(weed,destination,{field0:4,field4:6,field8:14,fieldc:10},null);
 for(let y=6;y<10;y++)for(let x=10;x<14;x++){
  const at=(y*width+x)*3;pixels[at]=42;pixels[at+1]=44;pixels[at+2]=48;
 }
 capture.after(weed,destination,{field0:4,field4:6,field8:14,fieldc:10},nextBox);
 const petUnder=new Uint8Array(4*4*3),petNative=new Uint8Array(4*4*3);
 for(let i=0;i<petUnder.length;i+=3){petUnder[i]=75;petUnder[i+1]=118;petUnder[i+2]=172;}
 for(let y=6;y<10;y++)for(let x=20;x<24;x++){
  const at=(y*width+x)*3,p=((y-6)*4+(x-20))*3;
  pixels[at]=petNative[p]=20;pixels[at+1]=petNative[p+1]=30;pixels[at+2]=petNative[p+2]=45;
 }
 const shader=storm.frontShader(destination,()=>{},bounds);
 shader.captureUnshaded([bounds],capture);
 shader.shadeRects([bounds]);

 const front=capture.weatherFor(canvas);
 assert.ok(front);
 const patch=capture.take(canvas);
 assert.ok(patch);
 patch.weather=front.spec;
 const unshadedBase=front.readRgba(patch.x,patch.y,patch.width,patch.height);
 // Midpoint phase 0.5 slides weed halfway (x=7..11) and shades it with the exact front sandstorm layer.
 const midMotion=composeBrowserFrameMotion(patch,unshadedBase,0.5);
 const expectedMidWeed=new Uint8ClampedArray([48,44,42,255]);
 shadeWeatherRgba(expectedMidWeed,8,7,1,1,front.spec);
 const midIdx=((7-patch.y)*patch.width+(8-patch.x))*4;
 assert.deepEqual([...midMotion.subarray(midIdx,midIdx+4)],[...expectedMidWeed]);
 // Endpoint phase 1 matches the 24-bit shaded composition surface byte-for-byte.
 const endMotion=composeBrowserFrameMotion(patch,unshadedBase,1);
 for(let py=0;py<patch.height;py++)for(let px=0;px<patch.width;px++){
  const bgr=((patch.y+py)*width+(patch.x+px))*3,rgba=(py*patch.width+px)*4;
  assert.deepEqual([endMotion[rgba],endMotion[rgba+1],endMotion[rgba+2],endMotion[rgba+3]],
   [pixels[bgr+2],pixels[bgr+1],pixels[bgr],255]);
 }
 // Interpolated pet pose at phase 0.5 erases frame-2 pet cleanly and shades intermediate pose at x=18..22 seamlessly.
 const posePixels=new Uint8Array(4*4*3);
 for(let i=0;i<posePixels.length;i+=3){posePixels[i]=20;posePixels[i+1]=30;posePixels[i+2]=45;}
 const poseData={
  frame:2,x:18,y:6,width:6,height:4,
  base:front.readRgba(18,6,6,4),
  weather:front.spec,
  pets:[{
   erase:{x:20,y:6,width:4,height:4,under:petUnder,native:petNative},
   poses:[{t:0.5,x:18,y:6,width:4,height:4,pixels:posePixels,mask:new Uint8Array(16).fill(1)}],
  }],
 };
 const midPoses=composeBrowserFramePoses(poseData,0.5);
 const expectedShadedBackdrop=new Uint8ClampedArray([172,118,75,255]);
 shadeWeatherRgba(expectedShadedBackdrop,23,7,1,1,front.spec);
 const erasedIdx=(1*6+5)*4; // world (23, 7): vacated by pet at phase 0.5
 assert.deepEqual([...midPoses.subarray(erasedIdx,erasedIdx+4)],[...expectedShadedBackdrop]);
 const expectedShadedPet=new Uint8ClampedArray([45,30,20,255]);
 shadeWeatherRgba(expectedShadedPet,19,7,1,1,front.spec);
 const posedIdx=(1*6+1)*4; // world (19, 7): occupied by intermediate pet pose
 assert.deepEqual([...midPoses.subarray(posedIdx,posedIdx+4)],[...expectedShadedPet]);

 // Stopping the storm clears the motion weather mirror immediately.
 world.nativeRoomWeatherMode=()=>'clear';
 shell.field368++;storm.update(area);
 assert.equal(storm.frontShader(destination,()=>{},bounds),null);
 assert.equal(capture.weatherFor(canvas),null);
});

test('a storm blows tumbleweeds in past the upwind edge and removes them once they cross the far edge',()=>{
 const directions=new Set();
 for(const seed of [0,4,400,4000,8000,16000,24000,32764]){
  const loads=[],f=fixture(seed,rolling(loads)),r=f.shell.field2ac,seen=new Map();let removed=0;
  for(let i=0;i<600;i++){
   f.advance();const direction=f.api.direction,weeds=f.api.tumbleweeds;
   for(const [weed,last] of seen)if(!weeds.includes(weed)){
    removed++;seen.delete(weed);
    assert.ok(direction>0?last.field0<r.field8&&last.field0+26>=r.field8:last.field8>r.field0&&last.field8-26<=r.field0,'removed within one step of crossing the far edge');
   }
   for(const weed of weeds){
    const b={...weed.bounds},last=seen.get(weed);
    if(!last)assert.ok(direction>0?b.field0<r.field0&&b.field8>r.field0:b.field8>r.field8&&b.field0<r.field8,'enters across the upwind edge');
    else assert.ok((b.field0-last.field0)*direction>0,'rolls downwind');
    assert.equal(weed.direction,direction);
    seen.set(weed,b);
   }
  }
  assert.ok(removed>=4);assert.deepEqual(loads,[f.api.direction>0?'RollingRight':'RollingLeft'],'frames load once');
  assert.equal(f.samples(),1,'tumbleweeds draw on the storm seed, not on the game random numbers');
  directions.add(f.api.direction);
 }
 assert.deepEqual([...directions].sort(),[-1,1]);
 const wide=fixture(0,rolling());wide.shell.field2ac={field0:0,field4:0,field8:20000,fieldc:400};let most=0;
 for(let i=0;i<1500;i++){wide.advance();most=Math.max(most,wide.api.tumbleweeds.length);}
 assert.equal(most,SANDSTORM_TUMBLEWEEDS);
 assert.ok(wide.api.tumbleweeds.every(weed=>weed.ground>=wide.shell.field2ac.fieldc-200&&weed.ground<=wide.shell.field2ac.fieldc-50),'rolls on the fill rows of the Wild West');
});

test('tumbleweeds are drawn in the game palette among the actors by their ground line',()=>{
 const f=fixture(0,rolling()),r=f.shell.field2ac,calls=[];
 f.world.nativeFrameMotion={before:weed=>calls.push(['before',weed]),after:(weed,_destination,_motion,anchor)=>calls.push(['after',weed,{...anchor}])};
 let weed=null;
 for(let i=0;i<200&&!weed;i++){f.advance();weed=f.api.tumbleweeds.find(w=>w.bounds.field0>=r.field0&&w.bounds.field8<=r.field8&&w.bounds.fieldc>r.field4)??null;}
 assert.ok(weed,'a weed inside the room');
 const b=weed.bounds,y=Math.max(b.field4,r.field4),at=(y*240+b.field0+40)*3,painted=()=>[...f.pixels.subarray(at,at+3)];
 const actor=depth=>({execution:{field140:b.field0,field144:b.field4,field148:b.field8,field14c:depth}});
 const drawer=f.api.beginDraw({});
 drawer.beforeActor(actor(weed.ground-1));assert.deepEqual(painted(),[40,40,40],'an actor farther back is drawn before the weed');
 drawer.beforeActor(actor(weed.ground+5));assert.deepEqual(painted(),[10,20,30],'a nearer actor is drawn over the weed');
 drawer.finish();
 const own=calls.filter(call=>call[1]===weed);
 assert.deepEqual(own.map(call=>call[0]),['before','after']);
 assert.deepEqual(own[1][2],{field0:weed.x,field4:weed.y,field8:weed.x,fieldc:weed.y},'the ground contact is the motion anchor');
 for(let y=0;y<100;y++)for(let x=0;x<240;x++){
  const offset=(y*240+x)*3;
  if(f.pixels[offset]!==40)assert.ok(x-40>=r.field0&&x-40<r.field8&&y>=r.field4&&y<r.fieldc,'clipped to the room');
 }
});

test('tumbleweeds vanish when the storm is stopped and roll out when it ends on its own',()=>{
 for(const stop of ['off','rain','exit','natural']){
  const f=fixture(0,rolling());f.shell.field2ac={field0:-20,field4:0,field8:2000,fieldc:80};
  for(let i=0;i<300&&!f.api.tumbleweeds.length;i++)f.advance();
  f.advance();f.api.beginDraw({})?.finish();
  const last=f.api.tumbleweeds.map(weed=>({...weed.bounds}));assert.ok(last.length);
  if(stop==='off'){f.shell.field4f8=0;f.advance();}
  if(stop==='rain'){f.setMode('rain');f.advance();}
  if(stop==='exit')f.api.update(f.other);
  if(stop==='natural'){
   // Natural weather bounds the storm to 400 ticks from now. The weeds in the room keep rolling after it.
   f.setMode(null);f.advance();f.shell.field368+=400;f.api.update(f.area);
   assert.equal(f.api.active,false);assert.ok(f.api.tumbleweeds.length>0);
   for(let i=0;i<200&&f.api.tumbleweeds.length;i++)f.advance();
   assert.equal(f.api.tumbleweeds.length,0,'every weed left the room');continue;
  }
  assert.equal(f.api.tumbleweeds.length,0);
  const rects=f.rects();
  for(const bounds of last)assert.ok(rects.some(rect=>rect.field0===bounds.field0&&rect.fieldc===bounds.fieldc),'the last weed frame is repainted from the room');
  assert.equal(f.api.beginDraw({}),null);
  assert.ok(f.rects().every(rect=>!last.some(bounds=>rect.field0===bounds.field0&&rect.fieldc===bounds.fieldc)));
 }
});

// An SPR resource built from rows of palette indices (null for transparent), each sequence with encoding 1.
function sprite(sequences,encoding=1){
 const u32=n=>[n&255,n>>>8&255,n>>>16&255,n>>>24&255],u16=n=>[n&255,n>>>8&255];
 const blocks=sequences.map(({name,frames})=>{
  const payload=[],records=[];
  for(const frame of frames){
   const flat=frame.rows.flat(),commands=[];
   for(let i=0;i<flat.length;){
    const clear=flat[i]===null;let n=1;
    while(i+n<flat.length&&n<128&&(flat[i+n]===null)===clear)n++;
    commands.push(clear?0x80|n&0x7f:n&0x7f,...(clear?[]:flat.slice(i,i+n)));i+=n;
   }
   records.push(...u16(frame.x),...u16(frame.y),0,0,0,0,...u16(frame.rows.length),...u16(frame.rows[0].length),...u32(payload.length),...u32(0),...u32(encoding));
   payload.push(...u32(4+commands.length),...commands);
  }
  const bytes=[...name].map(c=>c.charCodeAt(0));
  return[bytes.length,...bytes,...(bytes.length?[0]:[]),...u32(8),...u32(frames.length),...records,...u32(payload.length),...payload];
 });
 let at=0;const offsets=blocks.map(block=>{const offset=at;at+=block.length;return offset;});
 return Uint8Array.from([...u32(blocks.length),...offsets.flatMap(u32),...blocks.flat()]);
}

test('a named SPR sequence decodes its transparent and literal runs, including 128-pixel runs',()=>{
 const long=[...Array(130).fill(null),...Array(130).fill(5)],frame={x:3,y:65534,rows:[long,long.map(v=>v===null?9:null)]};
 const other={x:0,y:0,rows:[[1,2],[3,null]]};
 const bytes=sprite([{name:'GrabbedA',frames:[other]},{name:'RollingLeft',frames:[frame,other]}]);
 const decoded=decodeNativeSpriteSequence(bytes,'RollingLeft');
 assert.equal(decoded.length,2);
 assert.deepEqual([decoded[0].x,decoded[0].y,decoded[0].width,decoded[0].height],[3,-2,260,2]);
 assert.deepEqual([...decoded[0].pixels],[...frame.rows.flat().map(v=>v??-1)]);
 assert.deepEqual([...decoded[1].pixels],[1,2,3,-1]);
 assert.equal(decodeNativeSpriteSequence(bytes,'RollingRight'),null);
 assert.equal(decodeNativeSpriteSequence(sprite([{name:'RollingLeft',frames:[other]}],2),'RollingLeft'),null,'only 8-bit indexed frames');
});
