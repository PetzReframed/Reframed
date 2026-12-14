import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeSandstorm,SANDSTORM_PARTICLES,SANDSTORM_GUSTS,SANDSTORM_PIXEL_BUDGET,supportsNativeSandstorm} from '../../web/petz/native-sandstorm.js';
import {SANDSTORM_TUMBLEWEEDS,decodeNativeSpriteSequence} from '../../web/petz/native-sandstorm-tumbleweeds.js';
import {registerNativeSceneAreaTables} from '../../web/petz/native-scene-area-tables.js';

// The dust tests run without tumbleweeds: their loader finds no frames.
function fixture(seed=0,tumbleweeds={load:()=>null}){
 const root={};registerNativeSceneAreaTables('wildWest',{root,download:{},banner:{}});
 const area={field0:root,field9b8:{}},other={field0:{}},shell={field4f8:1,field368:1,field2ac:{field0:-20,field4:0,field8:180,fieldc:80}};
 let mode='sandstorm',samples=0;
 const palette=new Uint8Array(1024);palette.set([10,20,30,0],7*4);
 const pixels=new Uint8Array(240*100*3).fill(40),world={getShlGlobals:()=>shell,nextRandom:()=>{samples++;return seed;},nativeRoomWeatherMode:()=>mode,getNativeBitmapDibPalette:()=>palette};
 const surface={bitmapForSurface:()=>1,describeBitmap:()=>({bitsPerPixel:24,width:240,height:100,stride:720,topDown:true}),bitmapPixels:()=>pixels,bitmapOriginForSurface:()=>({x:40,y:0})};
 const api=createNativeSandstorm(world,{surface,tumbleweeds}),advance=()=>{shell.field368++;api.update(area);};
 return{api,area,other,shell,pixels,world,advance,setMode:value=>mode=value,samples:()=>samples,rects:()=>{const values=[];api.dirty(r=>values.push({...r}));return values;}};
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
