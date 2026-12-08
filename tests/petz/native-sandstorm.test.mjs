import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeSandstorm,SANDSTORM_PARTICLES,SANDSTORM_GUSTS,SANDSTORM_PIXEL_BUDGET,supportsNativeSandstorm} from '../../web/petz/native-sandstorm.js';
import {registerNativeSceneAreaTables} from '../../web/petz/native-scene-area-tables.js';

function fixture(seed=0){
 const root={};registerNativeSceneAreaTables('wildWest',{root,download:{},banner:{}});
 const area={field0:root,field9b8:{}},other={field0:{}},shell={field4f8:1,field368:1,field2ac:{field0:-20,field4:0,field8:180,fieldc:80}};
 let mode='sandstorm',samples=0;
 const pixels=new Uint8Array(240*100*3).fill(40),world={getShlGlobals:()=>shell,nextRandom:()=>{samples++;return seed;},nativeRoomWeatherMode:()=>mode};
 const surface={bitmapForSurface:()=>1,describeBitmap:()=>({bitsPerPixel:24,width:240,height:100,stride:720,topDown:true}),bitmapPixels:()=>pixels,bitmapOriginForSurface:()=>({x:40,y:0})};
 const api=createNativeSandstorm(world,{surface}),advance=()=>{shell.field368++;api.update(area);};
 return{api,area,other,shell,pixels,advance,setMode:value=>mode=value,samples:()=>samples,rects:()=>{const values=[];api.dirty(r=>values.push({...r}));return values;}};
}

test('only the Wild West supports sandstorms, with a fixed pool and no work outside the room',()=>{
 const f=fixture();assert.equal(supportsNativeSandstorm(f.area),true);assert.equal(supportsNativeSandstorm(f.other),false);
 f.api.update(f.other);assert.equal(f.samples(),0);assert.equal(f.api.particleCount,0);
 f.api.update(f.area);assert.equal(f.api.particleCount,SANDSTORM_PARTICLES);assert.equal(f.api.gustCount,SANDSTORM_GUSTS);assert.ok(SANDSTORM_PIXEL_BUDGET<230000);
 for(let i=0;i<2000;i++)f.advance();
 assert.equal(f.api.particleCount,SANDSTORM_PARTICLES);assert.equal(f.samples(),1,'one seed, no gameplay random calls per particle or frame');
 f.api.update(f.other);assert.equal(f.api.active,false);
});

test('native ticks advance horizontal wind once, while drawing and repeated updates do not advance it',()=>{
 const f=fixture();f.api.update(f.area);const before=f.rects();f.api.update(f.area);assert.deepEqual(f.rects(),before);
 f.api.draw({});const drawn=f.rects();f.api.draw({});assert.deepEqual(f.rects(),drawn);
 f.advance();const after=f.rects().slice(SANDSTORM_PARTICLES+SANDSTORM_GUSTS);
 assert.ok(after.every((r,i)=>(r.field0-before[i].field0)*f.api.direction>0));
 assert.ok(after.every((r,i)=>Math.abs(r.field4-before[i].field4)<=1));
});

test('both wind directions are available, and particles clip to resized and negative-origin rooms',()=>{
 const directions=new Set();
 for(const seed of [0,4,400,4000,8000,16000,24000,32764]){const f=fixture(seed);f.api.update(f.area);directions.add(f.api.direction);}
 assert.deepEqual([...directions].sort(),[-1,1]);
 const f=fixture();for(let i=0;i<80;i++)f.advance();
 f.shell.field2ac={field0:0,field4:10,field8:80,fieldc:60};f.advance();f.api.draw({});
 let painted=0;
 for(let y=0;y<100;y++)for(let x=0;x<240;x++){
  const offset=(y*240+x)*3,changed=f.pixels[offset]!==40||f.pixels[offset+1]!==40||f.pixels[offset+2]!==40;
  if(changed){painted++;assert.ok(x>=40&&x<120&&y>=10&&y<60);}
 }
 assert.ok(painted>0);assert.ok(painted<SANDSTORM_PIXEL_BUDGET);
});

test('weather-off, another forced weather, room exit and disposal erase the last storm frame',()=>{
 for(const stop of ['off','rain','exit','dispose']){
  const f=fixture();for(let i=0;i<30;i++)f.advance();f.api.draw({});
  if(stop==='off'){f.shell.field4f8=0;f.advance();}
  if(stop==='rain'){f.setMode('rain');f.advance();}
  if(stop==='exit')f.api.update(f.other);
  if(stop==='dispose')f.api.dispose();
  assert.equal(f.api.active,false);assert.equal(f.api.particleCount,0);
  if(stop!=='dispose')assert.equal(f.rects().length,SANDSTORM_PARTICLES+SANDSTORM_GUSTS,'previous dust must be repainted from the room buffer');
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
