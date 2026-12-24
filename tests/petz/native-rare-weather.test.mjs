import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {createNativePetUpdate} from '../../web/petz/native-pet-update.js';
import {createNativeRareWeather} from '../../web/petz/native-rare-weather.js';
import {rareWeatherShader} from '../../web/petz/native-rare-weather-drawing.js';
import {registerNativeScenePropTables} from '../../web/petz/native-kitchen-prop-tables.js';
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

test('natural lightning signals one update per strike and stops on room changes',()=>{
 const f=fixture('beach',[0,0,0]);
 f.step(2400);
 f.step(58);
 assert.equal(f.weather.lightningDue(),false);
 f.step(1);
 assert.equal(f.weather.lightningDue(),true);
 f.step(1);
 assert.equal(f.weather.lightningDue(),false);
 f.step(239);
 assert.equal(f.weather.lightningDue(),true);
 f.weather.reset();
 assert.equal(f.weather.lightningDue(),false);
});

test('lightning reaches each available pet once as the glow begins, before thunder',()=>{
 const f=fixture('beach',[0]);
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
 const goals=[],current={field4:7,field38:50,flag139:1};
 Object.assign(f.world,heap.hostServices,{
  global66a820:f.area,global66acf8:null,nativeRareWeather:f.weather,nativeRoomWeatherMode:()=>'thunderstorm',
  getNativePetUpdateStackBytes:(_,n)=>new Uint8Array(n),
  getScriptCallbackGlobals:()=>f.shell,getPetUpdateSceneName:()=>'Beach',
  invokeNativePetDisciplineVirtual(actor,table,slot){
   if(slot===0x47c)return actor.infant;
   assert.equal(slot,0x414);
   return actor.confidence;
  },
  invokeNativePetUpdateGoalManagerVirtual(actor,manager,table,slot,goal){
   if(slot===0xc)return current;
   assert.equal(slot,0x10);
   assert.equal(goal.field14,null);assert.equal(goal.field24,null);
   goals.push([actor.confidence,goal.field4,goal.field38,goal.field28,goal.field2c,goal.field30]);
  }
 });
 for(const name of ['runAlpoUpdate','updatePetLifecycle','handleEvents','handleMiscEnvironment','handleMiscLayering',
   'handleSocialAwareness','handleUserTugging','handlePetting','handleBiorhythms','updatePetEmotions','updatePetGoals',
   'updatePetGlobalState','updatePetState','handleCaseZSort','updateShiftSprite'])f.world[name]=()=>{};
 function pet(confidence,changes={}){
  const actor=createNativeActorStorage(heap,f.world.allocateNativePetConstruction(0x4be4),'pet');
  actor.confidence=confidence;
  Object.assign(actor.execution,{field0:{address:0x5b88c0},field3b64:f.area,field4900:-1,field4b64:{flag5bc80:1},
   field3d50:{flag20:1},field3d54:{},field3d48:{},...changes});
  return {actor,update:()=>createNativePetUpdate(actor,f.world).runUpdate()};
 }
 const timid=pet(20),bold=pet(80);
 f.step(59,'thunderstorm');timid.update();
 assert.deepEqual(goals,[]);
 f.step(1,'thunderstorm');
 f.world.nativeAssetTrial=true;bold.update();f.world.nativeAssetTrial=false;
 f.world.nativeRoomWeatherMode=()=>'clear';timid.update();f.world.nativeRoomWeatherMode=()=>'thunderstorm';
 for(const change of [{field3c38:{}},{field3b64:{}},{flag1c8:1},{flag3e0c:1},{flag3ea1:1},{field4900:2},{field3d50:{flag20:0}}])pet(20,change).update();
 const baby=pet(20);baby.actor.infant=true;baby.update();
 current.field38=99;bold.update();current.field38=50;
 current.flag139=0;bold.update();current.flag139=1;
 assert.deepEqual(goals,[]);
 timid.update();bold.update();
 assert.deepEqual(goals,[[20,24,98,0xb6,0,0],[80,24,98,0x202,0,-1]]);
 assert.deepEqual(f.events,[]);
 for(let i=0;i<20;i++){f.step(1,'thunderstorm');timid.update();}
 assert.deepEqual(f.events,['play']);
 assert.equal(goals.length,2);
 assert.equal(heap.stackDiagnostics().frames,0);
});

function bitmap(width,height,topDown=true,x=0){
 const stride=(width*3+3)&~3,pixels=new Uint8Array(height*stride).fill(20);
 return {pixels,bitmapForSurface:()=>1,bitmapPixels:()=>pixels,bitmapOriginForSurface:()=>({x,y:0}),
  describeBitmap:()=>({bitsPerPixel:24,width,height,topDown,stride})};
}

test('a Snow Scene treetop blends into the fog without tinting its transparent pixels twice',()=>{
 const tree={},rect={field0:0,field4:0,field8:4,fieldc:2},scene=bitmap(4,2);
 registerNativeScenePropTables('snowtree',tree,{});
 const shade=rareWeatherShader(scene,{},'fog',false,0);
 shade(rect);
 const tinted=scene.pixels.slice();
 assert.equal(shade.beforeFixture({},rect),null);
 const finish=shade.beforeFixture(tree,rect);
 scene.pixels.fill(20,3,9);
 scene.pixels.fill(20,21,24);
 finish();
 assert.deepEqual(scene.pixels,tinted);
});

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
