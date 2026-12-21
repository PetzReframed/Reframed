import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRareWeather} from '../../web/petz/native-rare-weather.js';
import {rareWeatherShader} from '../../web/petz/native-rare-weather-drawing.js';
import {registerNativeSceneAreaTables} from '../../web/petz/native-scene-area-tables.js';

function fixture(key='backYard',draws=[]){
 const root={},controller={},area={field0:root,field6a4:0},shell={field368:0};
 registerNativeSceneAreaTables(key,{root,download:{},banner:{}});
 const world={getShlGlobals:()=>shell,nextRandom:()=>assert.fail('must not consume a native draw')};
 const events=[],thunder={play:()=>events.push('play'),stop:()=>events.push('stop')};
 const random={next(){assert.ok(draws.length,'unexpected weather draw');return draws.shift();}};
 const surface=bitmap(1,1);
 const weather=createNativeRareWeather(world,{random,surface,thunder});
 function step(count,manual=null,wet=false){
  let result;
  for(let i=0;i<count;i++){
   shell.field368++;
   result=weather.update(controller,area,manual,wet);
  }
  return result;
 }
 return {weather,step,controller,area,shell,events,world,surface};
}

test('one natural check per two clear minutes and one slot in twenty per effect',()=>{
 const f=fixture('beach',[32767,1638,0,32767,32767,32767]);
 assert.equal(f.step(2400),null);
 assert.equal(f.step(2399),null);
 assert.equal(f.weather.update(f.controller,f.area,null,false),null,'duplicate update');
 assert.equal(f.step(1),'thunderstorm');
 assert.equal(f.step(599,null,true),'thunderstorm');
 assert.equal(f.step(1,null,true),'clear');
 assert.equal(f.weather.activeFor(f.controller),null);
 assert.deepEqual(f.events,['play','play','stop']);
 const g=fixture('southSeas',[1639,0]);
 assert.equal(g.step(2400),'fog');
 assert.equal(g.step(899),'fog');
 assert.equal(g.step(1),'clear');
 assert.deepEqual(g.events,[]);
});

test('snow country gets fog only and existing precipitation or a forced choice restarts the wait',()=>{
 const f=fixture('snowScene',[2000,0,0]);
 assert.equal(f.step(2400),null);
 assert.equal(f.step(2300),null);
 f.step(1,null,true);
 assert.equal(f.step(2399),null);
 assert.equal(f.step(3000,'clear'),'clear');
 assert.equal(f.step(2399),null);
 assert.equal(f.step(1),'fog');
 assert.equal(f.step(1,'snow'),'snow');
 assert.equal(f.weather.activeFor(f.controller),null);
 for(const key of ['familyRoom','salon','asianTemple','arabia','wildWest','kitchen']){
  assert.equal(fixture(key).step(4800),null,key);
 }
});

test('a storm brightens gradually, rolls thunder once, and leaves no pending sounds on exit',()=>{
 const f=fixture('adoptionCenter',[0]);
 let repaints=0;
 const draw=()=>{
  f.surface.pixels.fill(32);
  const shade=f.weather.beginDraw({},()=>repaints++);
  shade?.({field0:0,field4:0,field8:1,fieldc:1});
  return f.surface.pixels[0];
 };
 assert.equal(draw(),32);
 f.step(60,'thunderstorm');
 const dim=draw();
 assert.equal(draw(),dim);
 assert.equal(repaints,1);
 f.step(2,'thunderstorm');
 const rising=draw();
 f.step(3,'thunderstorm');
 const peak=draw();
 assert.ok(dim<rising&&rising<peak);
 f.step(14,'thunderstorm');
 assert.ok(draw()<peak);
 assert.deepEqual(f.events,[]);
 f.step(1,'thunderstorm');
 assert.equal(draw(),dim);
 assert.deepEqual(f.events,['play']);
 f.weather.reset();
 assert.equal(draw(),32);
 assert.equal(f.weather.activeFor(f.controller),null);
 assert.deepEqual(f.events,['play','stop']);
 f.step(71,'thunderstorm');
 assert.equal(f.step(1),'clear');
 f.step(20);
 assert.deepEqual(f.events,['play','stop','stop']);
});

function bitmap(width,height,topDown=true,x=0){
 const stride=(width*3+3)&~3,pixels=new Uint8Array(height*stride).fill(20);
 return {pixels,bitmapForSurface:()=>1,bitmapPixels:()=>pixels,bitmapOriginForSurface:()=>({x,y:0}),
  describeBitmap:()=>({bitsPerPixel:24,width,height,topDown,stride})};
}

test('fog follows room coordinates across both wings, respects clipping and leaves the near floor clearer',()=>{
 const wide=bitmap(1920,1080,false,448);
 const shade=rareWeatherShader(wide,{},'fog',false,0);
 shade({field0:-500,field4:-10,field8:1500,fieldc:1090});
 const pixel=(x,y)=>wide.pixels[((1079-y)*1920+x)*3];
 assert.ok(pixel(0,295)>20&&pixel(1919,295)>20);
 assert.ok(pixel(500,295)>pixel(500,710));
 assert.ok(pixel(500,710)>pixel(500,1079));
 const wash={field0:-448,field4:560,field8:1472,fieldc:562};
 const copy=new Uint8Array(1920*2*3).fill(20);
 shade(wash,copy);
 for(const x of [0,31,32,447,448,1919]){
  assert.equal(copy[x*3],pixel(x,560));
  assert.equal(copy[(1920+x)*3],pixel(x,561));
 }
 const patch=bitmap(3,768);
 rareWeatherShader(patch,{},'fog',false,0)({field0:1,field4:295,field8:2,fieldc:296});
 assert.equal(patch.pixels[295*12+3],pixel(449,295));
 assert.equal(patch.pixels.filter(n=>n!==20).length,3);
 patch.pixels.fill(20);
 rareWeatherShader(patch,{},'fog',true,0)({field0:1,field4:295,field8:2,fieldc:296});
 assert.ok(patch.pixels[295*12+3]<pixel(449,295));
});
