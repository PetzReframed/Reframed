import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {createOddballzPlaypen,createOddballzSurface} from '../../web/oddballz/playpen.js';
import {createOddballzShelfSound} from '../../web/oddballz/shelf-sound.js';
import {createOddballzBrain} from '../../web/oddballz/brain.js';
import {moveOddballzSprite,setOddballzSpriteRect} from '../../web/oddballz/egg.js';
import {putOddballzPhysicalInShelf} from '../../web/oddballz/physical-owner.js';
import {triggerOddballzFireSnow,tickOddballzSnow} from '../../web/oddballz/snow.js';
import {launchOddballzRayBullet,tickOddballzRayBullet} from '../../web/oddballz/raygun.js';
import {readOddballzBallzHeader} from '../../web/oddballz/ballz.js';
import {readOddballzFilmstrip} from '../../web/oddballz/art.js';
import {createOddballzSpanTables,createOddballzRandom} from '../../web/oddballz/raster.js';
import {oddballzCreatureBallPoint} from '../../web/oddballz/creature.js';
import {addTransformerFilmstrips,readOddballzStageContentsFixture} from './oddballz-stage-contents-fixture.mjs';

const tree=new URL('../../resources/oddballz/',import.meta.url),stage={width:640,height:480};
const original={skip:!existsSync(new URL('index.json',tree))&&'Original Oddballz resources unavailable'};
function sceneFixture(){
 const {strip,resources,platform}=readOddballzStageContentsFixture();
 const firePath='\\art\\flmstrps\\Fire.flm',rawFire=new URL('../../local/oddballz/named/ODDZREZX.DLL/FLM/FIRE.flm',import.meta.url);
 if(existsSync(rawFire)){
  const flh=readFileSync(new URL('common/retail/filmstrips/FIRE.json',tree));
  resources.shelf.filmstrips.set(firePath,readOddballzFilmstrip(flh,readFileSync(rawFire)));
 }else{
  for(const frame of resources.shelf.filmstrips.get(firePath).frames)frame.pixels=new Uint8Array(frame.height*frame.stride).fill(77);
 }
 // Keep the actual SHLF offsets and extents. All background art samples are
 // transparent so any changed pixel over the test tile comes from the Grub.
 const transparent=new Uint8Array(Math.max(...strip.frames.map(f=>f.height*f.stride))).fill(253);
 for(const frame of strip.frames)frame.pixels=transparent;
 const file=name=>new URL('common/base/animations/'+name,tree);
 const header=readOddballzBallzHeader(readFileSync(file('ODD.bhd'))),parts=new Map();
 const random=createOddballzRandom(1),tables=createOddballzSpanTables(random),index=i=>i;
 return {shelf:strip,eggs:[],header,animations(n){
  if(!parts.has(n))parts.set(n,readFileSync(file('ODD'+n+'.bdt')));
  return parts.get(n);
 },tile:{width:1,height:1,stride:1,pixels:Uint8Array.of(212)},colours:{index},drawing:{index,tables},randomState:random.state,
 stageContents:resources,measureTextHeight:platform.measureTextHeight,
 createShelfSound:random=>createOddballzShelfSound({table:resources.shelf.defaultSounds,bytes:new Map()},
  {running:false,playWave(data){assert.equal(data,null,'only the native startup stops are expected');return 1;}},random,()=>100)};
}
function jarBounds(game){
 const {scene,place}=game.world,base=scene.shelf.named('ShlfA'),jar=scene.shelf.named('GJarA');
 const dx=place.x-base.left,dy=place.y-base.top;
 return {left:jar.left+dx,top:jar.top+dy,right:jar.right+dx,bottom:jar.bottom+dy};
}

function rayScene(){
 const scene=sceneFixture();
 addTransformerFilmstrips(scene.stageContents);
 scene.resolveTransformation=()=>{throw Error('The empty playpen has no selected egg.');};
 scene.brainDefaults={events:new Uint8Array(3960),responses:new Uint8Array(716),groups:new Uint8Array(600)};
 return scene;
}
// 1130:0000 zeroes the Shelf's optional press rectangle (+7e4b..+7e51) and only
// its tick 1150:1cf4 publishes the 30-pixel drag strip. On the first timer tick
// 1130:0ed6 therefore tests the whole Shelf (+2c) and the Shelf takes the press.
// A press meant for a shelved toy follows one update.
function publishShelfStrip(game){
 game.update();
 assert.notDeepEqual(game.world.shelf.clampRect,{left:0,top:0,right:0,bottom:0});
}

test('retail Transformer fires its original visible beam from the dropped gun and returns it to Limbo at the edge',original,()=>{
 const scene=rayScene(),heard=[],cues=new Map();
 for(const stem of ['PULL1','RG_FIRE1','RG_HIT1'])
  cues.set(stem+'.WAV',readFileSync(new URL('sounds/base/sounds/'+stem+'.wav',tree)));
 scene.createShelfSound=rng=>createOddballzShelfSound({table:scene.stageContents.shelf.defaultSounds,bytes:cues},
  {running:true,playWave(bytes){if(bytes!==null)heard.push(bytes);return 1;}},rng,()=>100);
 const game=createOddballzPlaypen(scene,stage),w=game.world,gun=w.resolveSprite(16),bullet=w.resolveSprite(27);
 const surface=createOddballzSurface(stage.width,stage.height);
 game.draw(surface);assert.equal(bullet.holder,w.limboSprite);
 publishShelfStrip(game);
 game.pointer.moveTo(gun.middle.x,gun.middle.y);game.pointer.leftDown();game.update();
 assert.equal(gun.held,1);assert.equal(gun.holder,null);
 game.pointer.moveTo(300,100);game.update();game.update();game.pointer.leftUp();game.update();
 for(let i=0;i<gun.player.strip.frames.length+1&&bullet.holder!==null;i++)game.update();
 assert.equal(bullet.holder,null);assert.equal(bullet.field7f75,1);
 // The first beam frame overlaps the launcher. Sample it after it clears the muzzle.
 for(let i=0;i<4&&bullet.rect.right>gun.rect.left;i++)game.update();
 assert.ok(bullet.rect.right<=gun.rect.left);assert.equal(bullet.holder,null);
 game.draw(surface);
 const frame=bullet.player.strip.frames[bullet.player.current];
 let coloured=0;
 for(let y=0;y<frame.height;y++)for(let x=0;x<frame.width;x++){
  const p=frame.pixels[(frame.height-y-1)*frame.stride+x];
  if(p===253)continue;
  assert.equal(surface.pixels[(bullet.rect.top+y)*stage.width+bullet.rect.left+x],p);coloured++;
 }
 assert.ok(coloured>0);
 for(let i=0;i<20&&bullet.holder===null;i++)game.update();
 assert.equal(bullet.holder,w.limboSprite);assert.equal(bullet.field7f75,0);assert.equal(bullet.shown,0);
 assert.equal(heard.length,3);
 for(const [index,name] of ['PULL1.WAV','RG_FIRE1.WAV','RG_HIT1.WAV'].entries()){
  assert.equal(Buffer.compare(heard[index],cues.get(name)),0,name);
 }
});

test('stock Particle displays each directional Quark sequence once at the Atomic Ball and returns to Limbo after its final frame',original,()=>{
 const game=createOddballzPlaypen(rayScene(),stage),w=game.world,q=w.resolveSprite(28);
 const surface=createOddballzSurface(stage.width,stage.height);
 assert.equal(q,w.quark);assert.equal(q.name,'Particle');assert.equal(q.holder,w.limboSprite);
 assert.deepEqual([q.field67,q.player.option,q.shown,q.field7f73],[1,0,0,0]);
 for(const [variant,name] of [[0,'RQuarkA'],[1,'LQuarkA']]){
  moveOddballzSprite(w.atomicBall,250,100,stage);q.activate(w,variant);
  assert.deepEqual(q.middle,{x:250,y:100});assert.equal(q.soundRequest.id,79);
  const first=q.player.strip.named(name).index;
  let last=first;while(!(q.player.strip.frames[last].flags&4))last++;
  assert.deepEqual(q.player.words.slice(),Array.from({length:last-first+1},(_,i)=>first+i));
  moveOddballzSprite(w.atomicBall,300,160,stage);q.activate(w,1-variant);
  assert.deepEqual(q.middle,{x:250,y:100});
  let painted=0;
  for(let index=first;index<=last;index++){
   game.update();assert.equal(q.player.current,index);assert.equal(q.shown,1);assert.equal(q.holder,null);
   game.draw(surface);
   const frame=q.player.strip.frames[index];
   for(let y=0;y<frame.height;y++)for(let x=0;x<frame.width;x++){
    const value=frame.pixels[(frame.height-1-y)*frame.stride+x];
    if(value===253)continue;
    assert.equal(surface.pixels[(q.rect.top+y)*stage.width+q.rect.left+x],value);painted++;
   }
  }
  assert.ok(painted>0);game.update();
  assert.equal(q.holder,w.limboSprite);assert.deepEqual([q.shown,q.field7f73],[0,0]);
 }
});

test('the Transformer selects the first eligible contact and honours the two Cat ray settings',original,()=>{
 for(const option of [0,1]){
  const game=createOddballzPlaypen(rayScene(),stage),w=game.world,bullet=w.rayBullet,gun=w.resolveSprite(16);
  w.profileInts.set(100,option);moveOddballzSprite(gun,330,180,w.stage);launchOddballzRayBullet(bullet,w);
  tickOddballzRayBullet(bullet,w);
  const {left,top,right,bottom}=bullet.rect,target={left:left-41,top:top-1,right:right-39,bottom:bottom+1};
  w.cat.holder=null;w.cat.z=0;w.cat.sm.state=5;Object.assign(w.cat.rect,target);
  const egg=w.egg;egg.holder=null;Object.assign(egg.rect,target);
  tickOddballzRayBullet(bullet,w);
  assert.equal(bullet.contacts[8],1);assert.equal(bullet.contacts[14],1);
  assert.equal(egg.speed,0);assert.equal(bullet.holder,w.limboSprite);
  assert.deepEqual(w.brain.recent[0],[64+option,-1]);assert.ok(w.cat.events.includes(64+option));
  const original=bullet.originalStrip.frames[0].pixels,frame=bullet.player.strip.frames[0].pixels;
  assert.deepEqual(Array.from(frame),Array.from(original,p=>option&&p===120?249:option&&p===180?149:p));
 }
});

test('an already-fired Transformer beam advances and draws through the normal playpen until the edge',original,()=>{
 const game=createOddballzPlaypen(rayScene(),stage),w=game.world,bullet=w.rayBullet;
 moveOddballzSprite(w.resolveSprite(16),330,180,w.stage);launchOddballzRayBullet(bullet,w);
 const start=bullet.middle.x;
 game.update();assert.equal(bullet.middle.x,start-40);
 const {surface}=game.draw(),frame=bullet.player.strip.frames[bullet.player.current];
 let painted=0;
 for(let y=0;y<frame.height;y++)for(let x=0;x<frame.width;x++){
  const p=frame.pixels[(frame.height-y-1)*frame.stride+x];
  if(p!==253){assert.equal(surface.pixels[(bullet.rect.top+y)*stage.width+bullet.rect.left+x],p);painted++;}
 }
 assert.ok(painted>0);
 for(let i=0;i<20&&bullet.holder===null;i++)game.update();
 assert.equal(bullet.holder,w.limboSprite);assert.equal(bullet.shown,0);
 assert.deepEqual(w.brain.recent[0],[66,-1]);
});

test('a ray hit on a released Grub runs its original action and returns its model scale and hidden state',original,()=>{
 const game=createOddballzPlaypen(rayScene(),stage),w=game.world,bullet=w.rayBullet;
 publishShelfStrip(game);
 pressJar(game);const grub=w.foodOwners.find(s=>s.held===1);
 game.pointer.moveTo(200,150);game.update();game.pointer.leftUp();game.update();
 assert.equal(grub.sm.state,7);
 moveOddballzSprite(w.resolveSprite(16),grub.middle.x+95,grub.middle.y-15,w.stage);
 launchOddballzRayBullet(bullet,w);tickOddballzRayBullet(bullet,w);tickOddballzRayBullet(bullet,w);
 assert.equal(bullet.contacts[grub.type],1);assert.equal(bullet.holder,w.limboSprite);
 assert.deepEqual([grub.behavior.state,grub.sm.state,grub.model.field7881],[5,11,1]);
 assert.equal(grub.sliders[1].value,100);
 for(let i=0;i<180&&grub.sm.state===11;i++)game.update();
 assert.deepEqual([grub.behavior.state,grub.sm.state,grub.model.field7881,grub.shown],[1,1,0,0]);
 assert.equal(grub.sprite.fudgers[17].value,grub.model.ballScale);
});

test('a ray scatters a free Egg, Atomic Ball or Fire and applies the target-specific effects',original,()=>{
 for(const type of [14,19,22]){
  const game=createOddballzPlaypen(rayScene(),stage),w=game.world,bullet=w.rayBullet,target=w.resolveSprite(type);
  moveOddballzSprite(w.resolveSprite(16),330,180,w.stage);launchOddballzRayBullet(bullet,w);
  tickOddballzRayBullet(bullet,w);
  target.holder=null;target.speed=0;
  Object.assign(target.rect,{left:bullet.rect.left-45,top:bullet.rect.top-1,right:bullet.rect.right-35,bottom:bullet.rect.bottom+1});
  tickOddballzRayBullet(bullet,w);
  assert.equal(bullet.contacts[type],1);assert.equal(bullet.holder,w.limboSprite);
  if(type===19){
   assert.ok(Math.abs(target.speed-100)<.001);assert.equal(w.quark.holder,null);assert.equal(w.quark.field7f73,1);
   assert.deepEqual(w.quark.middle,target.middle);
  }else assert.ok(target.speed>=9.99&&target.speed<=29.01);
  assert.equal(w.resolveSprite(22).field7e39,type===22?1:0);
  assert.deepEqual(w.brain.recent[0],[66,-1]);
 }
});

test('Transformer contact opens a closed Pop Box or starts a song on its exposed head before scattering Jack',original,()=>{
 for(const [headOut,hasSongs] of [[false,false],[true,false],[true,true]]){
  const scene=rayScene();
  if(hasSongs)scene.popBoxTunes=['\\songs\\JB_TUNE1.WAV'];
  const {world:w}=createOddballzPlaypen(scene,stage),{rayBullet:bullet,jack}=w;
  // Capture the two possible lid states at the instant the beam is in flight.
  jack.field7fd3=Number(headOut);putOddballzPhysicalInShelf(jack,0,w);
  moveOddballzSprite(w.resolveSprite(16),330,180,w.stage);launchOddballzRayBullet(bullet,w);
  tickOddballzRayBullet(bullet,w);
  const r=bullet.rect;
  setOddballzSpriteRect(jack,{left:r.left-42,right:r.right-38,top:r.top-2,bottom:r.bottom+2},stage);
  tickOddballzRayBullet(bullet,w);
  assert.equal(bullet.contacts[20],1);assert.ok(jack.speed>=9.99&&jack.speed<=29.01);
  assert.deepEqual(w.brain.recent[0],[66,-1]);
  if(headOut){
   assert.equal(jack.field7fc7,1);assert.equal(jack.field7fc9,0);
   if(hasSongs)assert.equal(jack.field7fcb,0);
  }else{
   assert.equal(jack.field7fd1,1);assert.equal(jack.player.words[jack.player.pos],jack.player.strip.named('PopA').index);
  }
 }
});

test('retail Slime paints the selected flavor at the hand and plays its recorded pickup and drop sounds',original,()=>{
 const scene=sceneFixture(),waves=new Map(),heard=[];
 for(const name of ['SF_PICK1','SF_PICK2','SF_PUT1','SF_PUT2']){
  waves.set(name+'.WAV',readFileSync(new URL('sounds/retail/sounds/'+name+'.wav',tree)));
 }
 scene.createShelfSound=rng=>createOddballzShelfSound({table:scene.stageContents.shelf.defaultSounds,bytes:waves},
  {running:true,playWave(bytes){if(bytes!==null)heard.push(bytes);return 1;}},rng,()=>100);
 const strip=scene.stageContents.shelf.filmstrips.get('\\art\\flmstrps\\Food.flm');
 // Mark only the flavor channel. The geometry and animations use the retail frame table.
 for(const frame of strip.frames)frame.pixels=new Uint8Array(frame.height*frame.stride).fill(250);
 const game=createOddballzPlaypen(scene,stage),w=game.world,tube=w.slimeFood;
 const surface=createOddballzSurface(stage.width,stage.height);
 game.draw(surface);publishShelfStrip(game);game.pointer.moveTo(tube.middle.x,tube.middle.y);
 game.pointer.leftDown();game.update();
 assert.equal(tube.held,1);assert.ok([111,112].includes(tube.soundRequest.id));
 assert.ok(waves.get(tube.sound.table.names[tube.soundRequest.id]).equals(heard.at(-1)));
 game.pointer.moveTo(300,100);game.update();game.update();game.draw(surface);
 assert.equal(surface.pixels[stage.width*tube.middle.y+tube.middle.x],112);
 assert.equal(strip.frames[tube.player.current].pixels[0],250,'the original asset remains available for another flavor');
 game.pointer.leftUp();game.update();
 assert.equal(tube.holder,null);assert.equal(tube.held,0);
 assert.ok([113,114].includes(tube.soundRequest.id));
 assert.ok(waves.get(tube.sound.table.names[tube.soundRequest.id]).equals(heard.at(-1)));
 // The last bite empties the tube in a Cat update. The following fixed
 // owner update returns it to the shelf and restores the default flavor.
 tube.field7f73=0;tube.field7f71=3;w.shelf.field8267=2;
 game.update();
 assert.equal(tube.holder,w.shelf);
 assert.deepEqual([tube.field7f73,tube.field7f71,w.shelf.field8267],[100,11,10]);
 assert.equal(tube.player.strip.named('GrabbedA').pixels[0],112);
 assert.equal(strip.named('GrabbedA').pixels[0],250);
});

test('retail Fire comes off its authored shelf slot, draws at the hand and releases Snow on its drop animation',original,()=>{
 const scene=sceneFixture(),heard=[],cues=new Map();
 for(const [name,edition] of [['PULL1','base'],['PUT2','base'],['FE_SPRA1','retail']])
  cues.set(name+'.WAV',readFileSync(new URL('sounds/'+edition+'/sounds/'+name+'.wav',tree)));
 scene.brainDefaults={events:new Uint8Array(3960),responses:new Uint8Array(716),groups:new Uint8Array(600)};
 scene.createShelfSound=rng=>createOddballzShelfSound({table:scene.stageContents.shelf.defaultSounds,bytes:cues},
  {running:true,playWave(bytes){if(bytes!==null)heard.push(bytes);return 1;}},rng,()=>100);
 const game=createOddballzPlaypen(scene,stage),w=game.world,fire=w.resolveSprite(22),snow=w.resolveSprite(29);
 const surface=createOddballzSurface(stage.width,stage.height);
 game.draw(surface);assert.ok(fire.holder===w.shelf);
 publishShelfStrip(game);
 game.pointer.moveTo(fire.middle.x,fire.middle.y);game.pointer.leftDown();game.update();
 assert.ok(fire.holder===null,'the press detached Fire');assert.equal(fire.held,1);assert.ok(cues.get('PULL1.WAV').equals(heard[0]));
 game.pointer.leftUp();game.update();game.draw(surface);
 assert.ok(fire.holder===w.shelf,'the shelf accepted Fire');assert.equal(fire.shown,0);assert.ok(snow.holder===w.limboSprite);
 assert.ok(cues.get('PUT2.WAV').equals(heard[1]));
 game.pointer.moveTo(fire.middle.x,fire.middle.y);game.pointer.leftDown();game.update();
 assert.equal(fire.held,1);assert.ok(cues.get('PULL1.WAV').equals(heard[2]));
 game.pointer.moveTo(280,140);game.update();game.draw(surface);
 const frame=fire.player.strip.frames[fire.player.current];
 let painted=0;
 for(let y=0;y<frame.height;y++)for(let x=0;x<frame.width;x++){
  const pixel=frame.pixels[(frame.height-1-y)*frame.stride+x];
  if(pixel===253||pixel===212)continue;
  assert.equal(surface.pixels[(fire.rect.top+y)*stage.width+fire.rect.left+x],pixel);painted++;
 }
 assert.ok(painted>0);
 game.update();game.pointer.leftUp();game.update();
 assert.equal(fire.held,0);assert.ok(fire.holder===null);assert.ok(snow.holder===w.limboSprite);
 const launch=fire.player.strip.named('DroppedA1').index;
 for(let i=0;i<fire.player.strip.frames.length&&fire.player.current!==launch;i++)game.update();
 assert.equal(fire.player.current,launch);assert.ok(snow.holder===w.limboSprite);
 game.update();assert.ok(snow.holder===null);assert.equal(snow.shown,1);
 assert.ok(cues.get('FE_SPRA1.WAV').equals(heard[3]));assert.equal(heard.length,4);
});

test('pressing the shelf LightSwitch toggles once per press and reports quick and delayed relighting',original,()=>{
 const scene=sceneFixture(),waves=new Map(),heard=[];
 for(const name of ['LS_OFF1','LS_ON1'])waves.set(name+'.WAV',readFileSync(new URL('sounds/retail/sounds/'+name+'.wav',tree)));
 scene.createShelfSound=rng=>createOddballzShelfSound({table:scene.stageContents.shelf.defaultSounds,bytes:waves},
  {running:true,playWave(bytes){if(bytes!==null)heard.push(bytes);return 1;}},rng,()=>100);
 scene.brainDefaults={events:new Uint8Array(3960),responses:new Uint8Array(716),groups:new Uint8Array(600)};
 scene.colours.lookup=Uint8Array.of(8);
 const game=createOddballzPlaypen(scene,stage),w=game.world,owner=w.resolveSprite(26);
 const press=()=>{game.pointer.moveTo(owner.middle.x,owner.middle.y);game.pointer.leftDown();game.update();};
 const release=()=>{game.pointer.leftUp();game.update();};
 game.draw();publishShelfStrip(game);press();
 assert.equal(w.lightsOn,false);assert.equal(owner.soundRequest.id,65);assert.equal(owner.field7f75,0);
 assert.ok(owner.holder===w.shelf);assert.deepEqual([owner.held,w.held],[0,0]);
 assert.deepEqual(w.brain.recent[0],[162,-1]);
 game.update();assert.equal(owner.field7f75,1);assert.equal(w.lightsOn,false);
 game.draw();assert.equal(w.shelf.contents.lights,0);
 release();press();assert.equal(w.lightsOn,true);assert.equal(owner.soundRequest.id,66);assert.deepEqual(w.brain.recent[0],[163,-1]);
 assert.equal(heard.length,2);assert.ok(waves.get('LS_OFF1.WAV').equals(heard[0]));assert.ok(waves.get('LS_ON1.WAV').equals(heard[1]));
 release();press();release();
 for(let i=0;i<28;i++)game.update();
 press();assert.deepEqual(w.brain.recent[0],[161,-1]);assert.equal(w.lightsOn,true);
 release();press();release();
 owner.field7f75=2519;game.update();assert.ok(w.cat.heard.some(([kind,id])=>kind==='event'&&id===164));
 assert.deepEqual(w.brain.recent[0],[162,-1]);
 owner.field7f75=32767;game.update();assert.equal(owner.field7f75,-32768);
});

test('released Snow overlapping the Atomic Ball starts the Quark at the ball and enters its impact animation',original,()=>{
 const game=createOddballzPlaypen(rayScene(),stage),w=game.world,fire=w.resolveSprite(22),{snow,atomicBall,quark}=w;
 putOddballzPhysicalInShelf(fire,0,w);moveOddballzSprite(fire,360,180,w.stage);
 fire.player.current=fire.player.strip.named('DroppedA1').index;triggerOddballzFireSnow(fire,w);
 tickOddballzSnow(snow,w);
 assert.equal(snow.field7f73,1);
 putOddballzPhysicalInShelf(atomicBall,0,w);
 const r=snow.rect;
 setOddballzSpriteRect(atomicBall,{left:r.left-42,top:r.top-2,right:r.right-38,bottom:r.bottom+2},w.stage);
 tickOddballzSnow(snow,w);
 assert.equal(snow.contacts[19],1);assert.deepEqual([snow.field7f73,snow.field7fc3,atomicBall.speed],[0,1,.1]);
 assert.equal(quark.holder,null);assert.equal(quark.soundRequest.id,79);assert.deepEqual(quark.middle,atomicBall.middle);
 assert.deepEqual(w.brain.recent[0],[150,-1]);assert.equal(snow.soundRequest.id,47);
});

test('released Snow resets the Pop Box, hides its head, and scatters the body before impact',original,()=>{
 const {world:w}=createOddballzPlaypen(rayScene(),stage),{jack,jackHead,snow}=w,fire=w.resolveSprite(22);
 putOddballzPhysicalInShelf(fire,0,w);moveOddballzSprite(fire,360,180,w.stage);
 fire.player.current=fire.player.strip.named('DroppedA1').index;triggerOddballzFireSnow(fire,w);
 tickOddballzSnow(snow,w);assert.equal(snow.field7f73,1);
 putOddballzPhysicalInShelf(jack,0,w);const r=snow.rect;
 setOddballzSpriteRect(jack,{left:r.left-42,right:r.right-38,top:r.top-2,bottom:r.bottom+2},stage);
 Object.assign(jack,{field7fc7:1,field7fc9:21,field7fd3:1});jackHead.holder=null;jackHead.shown=1;
 tickOddballzSnow(snow,w);
 assert.equal(snow.contacts[20],1);assert.deepEqual(w.brain.recent[0],[150,-1]);
 assert.deepEqual([jack.field7fc7,jack.field7fc9,jack.field7fcf,jack.field7fd1,jack.field7fd3],[0,0,1,0,0]);
 assert.equal(jackHead.holder,w.limboSprite);assert.equal(jackHead.shown,0);assert.equal(jack.soundRequest.id,57);
 assert.equal(jack.player.words[jack.player.pos],jack.player.strip.named('GrabbedA').index);
 assert.ok(jack.speed>=14.99&&jack.speed<=44.01);assert.equal(snow.field7fc3,1);
});

test('released Snow crosses empty playpen space, draws its model, and records its left-edge impact before returning to Limbo',original,()=>{
 const scene=sceneFixture(),heard=[],cues=new Map();
 for(const [name,edition] of [['FE_SPRA1','retail'],['EXPLODE1','base']]){
  cues.set(name+'.WAV',readFileSync(new URL('sounds/'+edition+'/sounds/'+name+'.wav',tree)));
 }
 scene.createShelfSound=rng=>createOddballzShelfSound({table:scene.stageContents.shelf.defaultSounds,bytes:cues},
  {running:true,playWave(bytes){if(bytes!==null)heard.push(bytes);return 1;}},rng,()=>100);
 const game=createOddballzPlaypen(scene,stage),w=game.world,fire=w.resolveSprite(22),snow=w.resolveSprite(29);
 w.brain=createOddballzBrain({events:new Uint8Array(3960),responses:new Uint8Array(716),groups:new Uint8Array(600)},w.random);
 const surface=createOddballzSurface(stage.width,stage.height);
 game.draw(surface);const background=surface.pixels.slice();
 putOddballzPhysicalInShelf(fire,0,w);moveOddballzSprite(fire,260,120,w.stage);
 fire.player.current=fire.player.strip.named('DroppedA1').index;triggerOddballzFireSnow(fire,w);
 let drew=false,updates=0;
 while(snow.holder===null&&updates++<200){
  tickOddballzSnow(snow,w);
  if(!drew&&snow.field7f73){
   game.draw(surface);
   drew=surface.pixels.some((pixel,i)=>pixel!==background[i]&&i%stage.width>=snow.rect.left&&i%stage.width<snow.rect.right&&
    Math.floor(i/stage.width)>=snow.rect.top&&Math.floor(i/stage.width)<snow.rect.bottom);
  }
 }
 assert.ok(drew,'released SNOW rendered indexed pixels in its native rectangle');
 assert.equal(snow.holder,w.limboSprite);assert.equal(snow.shown,0);assert.equal(snow.model.field7881,0);
 assert.equal(snow.field7fc5,0);assert.deepEqual(w.brain.recent[0],[150,-1]);assert.ok(w.cat.events.includes(150));
 assert.equal(heard.length,2);assert.ok(cues.get('FE_SPRA1.WAV').equals(heard[0]));
 assert.ok(cues.get('EXPLODE1.WAV').equals(heard[1]));
});

test('the modern playpen paints the original first tutorial after its first update',original,()=>{
 const scene=sceneFixture(),texts=[];
 scene.eggTipTables=new Map();
 scene.textPlatform={
  systemColorIndex:id=>id+40,
  drawText(surface,bytes,rect){texts.push(Buffer.from(bytes).toString('latin1'));assert.equal(rect.bottom,surface.height);}
 };
 const game=createOddballzPlaypen(scene,stage);
 game.draw();assert.deepEqual(texts,[]);
 game.update();
 const {surface}=game.draw(),owner=game.world.textTips;
 assert.deepEqual(texts,['Click and drag out an Egg to play with Oddballz!']);
 assert.equal(surface.pixels[owner.rect.top*surface.width],40);
 assert.equal(surface.pixels[(owner.rect.top+3)*surface.width],41);
 game.world.shell.field442=0;
 game.update();game.draw();assert.equal(texts.length,1);
});
function pressJar(game){
 const r=jarBounds(game);
 game.pointer.moveTo(Math.trunc((r.left+r.right)/2),Math.trunc((r.top+r.bottom)/2));
 game.pointer.leftDown();game.update();
}

test('fresh playpen draws the four advancing Jar covers and sends the original opening Wave once',original,()=>{
 const scene=sceneFixture(),first=scene.shelf.named('GJarA').index;
 // Mark the upper-left pixel of each real SHLF cover rectangle independently.
 for(let i=0;i<5;i++){
  const frame=scene.shelf.frames[first+i];
  frame.pixels=frame.pixels.slice(0,frame.height*frame.stride);
  frame.pixels[(frame.height-1)*frame.stride]=30+i;
 }
 const wave=readFileSync(new URL('sounds/base/sounds/EC_IRSO1.wav',tree)),heard=[];
 scene.createShelfSound=rng=>createOddballzShelfSound({
  table:scene.stageContents.shelf.defaultSounds,bytes:new Map([['EC_IRSO1.WAV',wave]])
 },{running:true,playWave(bytes,flags){
  if(bytes!==null){assert.equal(flags,7);assert.ok(wave.equals(bytes));heard.push('EC_IRSO1');}
  return 1;
 }},rng,()=>100);
 const game=createOddballzPlaypen(scene,stage),{shelf,shell}=game.world;
 const surface=createOddballzSurface(stage.width,stage.height),slot=jarBounds(game);
 for(let tick=0;tick<=5;tick++){
  if(tick)game.update();
  const frame=Math.min(tick,4);
  assert.equal(shelf.field825f,frame);assert.equal(shell.field438,Number(tick>0));
  game.draw(surface);
  assert.equal(surface.pixels[slot.top*surface.width+slot.left],30+frame);
  assert.equal(shelf.field825f,frame);assert.deepEqual(heard,tick?['EC_IRSO1']:[]);
 }
});

test('modern first-start playpen registers the Grubs, picks one from the authored Jar slot, draws it at the hand and releases it',original,()=>{
 const game=createOddballzPlaypen(sceneFixture(),stage),w=game.world,jar=w.resolveSprite(15);
 const surface=createOddballzSurface(stage.width,stage.height);
 const foods=w.list.filter(o=>o.type>=9&&o.type<=13);
 assert.deepEqual(foods.map(o=>o.type),[13,12,11,10,9]);
 assert.equal(w.secondarySprites.find(o=>o.type===30),w.resolveSprite(30));
 for(const food of foods){assert.equal(food.shown,0);assert.equal(food.holder,w.resolveSprite(3));assert.equal(food.sm.state,1);}
 assert.deepEqual(jar.rect,jarBounds(game));assert.equal(jar.holder,w.shelf);
 assert.equal(game.draw(surface).surface,surface);assert.ok(surface.pixels.every(p=>p===212));

 publishShelfStrip(game);
 pressJar(game);
 const visible=foods.filter(o=>o.shown);assert.equal(visible.length,1);
 const grub=visible[0];assert.ok(grub.type>=9&&grub.type<=11);
 assert.equal(grub.holder,null);assert.equal(jar.holder,w.shelf);
 assert.deepEqual([jar.held,w.held,grub.held,grub.behavior.state,grub.sm.state],[0,1,1,6,6]);
 assert.deepEqual(oddballzCreatureBallPoint(grub,14),{x:game.pointer.x,y:game.pointer.y});
 game.pointer.moveTo(98,137);game.update();
 assert.deepEqual(oddballzCreatureBallPoint(grub,14),{x:98,y:137});
 assert.equal(game.draw(surface).surface,surface);
 let painted=0;
 for(let y=Math.max(0,grub.rect.top);y<Math.min(surface.height,grub.rect.bottom);y++)
  for(let x=Math.max(0,grub.rect.left);x<Math.min(surface.width,grub.rect.right);x++)
   if(surface.pixels[y*surface.width+x]!==212)painted++;
 assert.ok(painted>0,'the visible Grub publishes indexed pixels inside its current sprite rectangle');
 assert.equal(w.crate.funnel,0);game.pointer.leftUp();game.update();
 assert.deepEqual([w.held,grub.held,grub.field8235,grub.sm.state],[0,0,0,7]);assert.equal(grub.shown,1);
});

test('an older playpen scene keeps its six owners and a press at the same Jar art has no grab claim',original,()=>{
 const scene=sceneFixture();delete scene.stageContents;
 const game=createOddballzPlaypen(scene,stage);
 assert.deepEqual(game.world.list.map(o=>o.type),[14,8,5,4,2,1]);assert.equal(game.world.secondarySprites.length,0);
 publishShelfStrip(game);
 pressJar(game);
 assert.ok(game.pointer.y>game.world.shelf.clampRect.bottom);
 assert.equal(game.world.held,0);assert.equal(game.world.shelf.held,0);assert.equal(game.world.egg.held,0);
 assert.ok(game.draw().surface.pixels.every(p=>p===212));
});
