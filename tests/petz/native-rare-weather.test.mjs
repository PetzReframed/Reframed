import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {createNativePetUpdate} from '../../web/petz/native-pet-update.js';
import {createNativeRareWeather} from '../../web/petz/native-rare-weather.js';
import {rareWeatherShader,shadeWeatherRgba} from '../../web/petz/native-rare-weather-drawing.js';
import {createBrowserFrameMotionCapture,composeBrowserFrameMotion,composeBrowserFramePoses} from '../../web/petz/browser-frame-motion.js';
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

test('front-layer fog covers room fixtures, toys and pets once without compounding overlapping dirty regions',()=>{
 const rect={field0:0,field4:0,field8:4,fieldc:2},single=bitmap(4,2),split=bitmap(4,2);
 // Paint distinct room-prop, toy and pet pixels before the front fog pass.
 for(const target of [single,split]){
  target.pixels.set([40,90,30],3);   // room fixture pixel (e.g. Back Yard leaf or Beach wave)
  target.pixels.set([15,60,220],6);  // toy pixel
  target.pixels.set([180,140,95],15); // pet pixel
 }
 const expectedBackdrop=bitmap(4,2);
 rareWeatherShader(expectedBackdrop,{},'fog',false,0)(rect);
 rareWeatherShader(single,{},'fog',false,0)(rect);
 // Unpainted backdrop holes get tinted once; fixture, toy and pet pixels all sit behind the front fog layer.
 assert.deepEqual(single.pixels.subarray(0,3),expectedBackdrop.pixels.subarray(0,3));
 assert.ok(single.pixels[3]>40&&single.pixels[4]>90&&single.pixels[5]>30);
 assert.ok(single.pixels[6]>15&&single.pixels[7]>60);
 assert.ok(single.pixels[15]>180&&single.pixels[16]>140&&single.pixels[17]>95);
 // Overlapping dirty rectangles decompose into disjoint bands so fog never compounds twice.
 const shadeSplit=rareWeatherShader(split,{},'fog',false,0);
 shadeSplit.shadeRects([
  {field0:0,field4:0,field8:3,fieldc:2},
  {field0:1,field4:0,field8:4,fieldc:2},
  {field0:1,field4:1,field8:3,fieldc:2},
 ]);
 assert.deepEqual(split.pixels,single.pixels);
});

test('smooth presentation composes moving toys and interpolated pet poses beneath the front fog and storm glow',()=>{
 const width=8,height=4,scene=bitmap(width,height,true,0);
 const bounds={field0:0,field4:0,field8:width,fieldc:height};
 const canvas={},destination={};
 const capture=createBrowserFrameMotionCapture({surface:scene,wasm:null});
 capture.display(canvas,{source:1,x:0,y:0,sourceX:0,sourceY:0});
 // Backdrop fill.
 for(let i=0;i<scene.pixels.length;i+=3){scene.pixels[i]=25;scene.pixels[i+1]=55;scene.pixels[i+2]=35;}
 const toy={},toyPrev={field0:1,field4:1,field8:3,fieldc:3},toyNext={field0:3,field4:1,field8:5,fieldc:3};
 // Establish initial anchor on frame 1.
 capture.before(toy,destination,toyPrev,null);
 for(let y=1;y<3;y++)for(let x=1;x<3;x++){
  const at=(y*width+x)*3;scene.pixels[at]=10;scene.pixels[at+1]=40;scene.pixels[at+2]=200;
 }
 capture.after(toy,destination,toyPrev,toyPrev);
 capture.take(canvas);

 // Frame 2: move toy to toyNext and paint a pet at x=5..7, y=1..3 while unshaded.
 for(let i=0;i<scene.pixels.length;i+=3){scene.pixels[i]=25;scene.pixels[i+1]=55;scene.pixels[i+2]=35;}
 const petUnder=new Uint8Array(2*2*3);
 for(let i=0;i<petUnder.length;i+=3){petUnder[i]=25;petUnder[i+1]=55;petUnder[i+2]=35;}
 capture.before(toy,destination,{field0:1,field4:1,field8:5,fieldc:3},null);
 for(let y=1;y<3;y++)for(let x=3;x<5;x++){
  const at=(y*width+x)*3;scene.pixels[at]=10;scene.pixels[at+1]=40;scene.pixels[at+2]=200;
 }
 capture.after(toy,destination,{field0:1,field4:1,field8:5,fieldc:3},toyNext);
 const petNative=new Uint8Array(2*2*3);
 for(let y=1;y<3;y++)for(let x=5;x<7;x++){
  const at=(y*width+x)*3,p=((y-1)*2+(x-5))*3;
  scene.pixels[at]=petNative[p]=90;scene.pixels[at+1]=petNative[p+1]=120;scene.pixels[at+2]=petNative[p+2]=160;
 }
 const cache={};
 const shade=rareWeatherShader(scene,destination,'fog',false,0,25,bounds,cache,true);
 shade.captureUnshaded([bounds],capture);
 shade.shadeRects([bounds]);

 const front=capture.weatherFor(canvas);
 assert.ok(front);
 const patch=capture.take(canvas);
 assert.ok(patch);
 patch.weather=front.spec;
 const unshadedMotionBase=front.readRgba(patch.x,patch.y,patch.width,patch.height);
 // Intermediate phase 0.5 slides toy halfway (x=2..4) and shades it with the exact front fog.
 const midMotion=composeBrowserFrameMotion(patch,unshadedMotionBase,0.5);
 const expectedMidToy=new Uint8ClampedArray([200,40,10,255]);
 shadeWeatherRgba(expectedMidToy,2,1,1,1,front.spec);
 const midToyIdx=((1-patch.y)*patch.width+(2-patch.x))*4;
 assert.deepEqual([...midMotion.subarray(midToyIdx,midToyIdx+4)],[...expectedMidToy]);
 // Endpoint phase 1 matches the 24-bit shaded composition surface byte-for-byte.
 const endMotion=composeBrowserFrameMotion(patch,unshadedMotionBase,1);
 for(let py=0;py<patch.height;py++)for(let px=0;px<patch.width;px++){
  const bgr=((patch.y+py)*width+(patch.x+px))*3,rgba=(py*patch.width+px)*4;
  assert.deepEqual([endMotion[rgba],endMotion[rgba+1],endMotion[rgba+2],endMotion[rgba+3]],
   [scene.pixels[bgr+2],scene.pixels[bgr+1],scene.pixels[bgr],255]);
 }

 // Pet pose at phase 0.5 erases frame-N pet cleanly (no ghost at x=6) and shades intermediate pose at x=4..6.
 const posePixels=new Uint8Array(2*2*3);
 for(let i=0;i<posePixels.length;i+=3){posePixels[i]=90;posePixels[i+1]=120;posePixels[i+2]=160;}
 const poseData={
  frame:2,x:4,y:1,width:3,height:2,
  base:front.readRgba(4,1,3,2),
  weather:front.spec,
  pets:[{
   erase:{x:5,y:1,width:2,height:2,under:petUnder,native:petNative},
   poses:[{t:0.5,x:4,y:1,width:2,height:2,pixels:posePixels,mask:new Uint8Array(4).fill(1)}],
  }],
 };
 const midPose=composeBrowserFramePoses(poseData,0.5);
 const expectedShadedBackdrop=new Uint8ClampedArray([35,55,25,255]);
 shadeWeatherRgba(expectedShadedBackdrop,6,1,1,1,front.spec);
 // At x=6, y=1 (index 2 in row 0 of poseData), frame-N pet was erased back to fogged backdrop!
 assert.deepEqual([...midPose.subarray(8,12)],[...expectedShadedBackdrop]);
 const expectedShadedPet=new Uint8ClampedArray([160,120,90,255]);
 shadeWeatherRgba(expectedShadedPet,4,1,1,1,front.spec);
 assert.deepEqual([...midPose.subarray(0,4)],[...expectedShadedPet]);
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
