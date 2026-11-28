import test from 'node:test';
import assert from 'node:assert/strict';
import {bindOddballzCameraCommand,bindOddballzCameraKey,bindOddballzCleanup,bindOddballzCreatureProfiles,bindOddballzFullScreenCommand,bindOddballzGeneralOptions,bindOddballzPlaypenPointer,bindOddballzShelfHelp,bindOddballzRestoreColors} from '../../web/oddballz/app.js';
import {captureOddballzPhoto} from '../../web/oddballz/camera.js';
import {tickOddballzRayBullet} from '../../web/oddballz/raygun.js';
import {oddballzToyInMind} from '../../web/oddballz/toy-copies.js';
import {tickOddballzLollipop} from '../../web/oddballz/lollipop.js';
import {restoreOddballzBackground} from '../../web/oddballz/background-options.js';
import {loadOddballzPlaypen,loadOddballzHatching,loadOddballzTextTips,loadOddballzPopupStrings,loadOddballzEggTipTables} from '../../web/oddballz/bundle.js';
import {oddballzCreatureBallPoint,oddballzCreaturePickupRect,oddballzCreaturePetBall} from '../../web/oddballz/creature.js';
import {createOddballzPlaypen,ODDBALLZ_SHELF_TOYS} from '../../web/oddballz/playpen.js';
import {createOddballzSprite,oddballzCrateRects,oddballzEggsAtHome,oddballzFunnelX,oddballzOnCrate,setOddballzSpriteRect} from '../../web/oddballz/egg.js';
import {createOddballzDropper,createOddballzLightSwitch} from '../../web/oddballz/physical-owner.js';
import {bindOddballzShelfWaves,createOddballzShelfSound,loadOddballzShelfWaves} from '../../web/oddballz/shelf-sound.js';
import {ODDBALLZ_STATE} from '../../web/oddballz/states.js';
import {readOddballzEggProfile} from '../../web/oddballz/egg-profile-import.js';
import {openOddballzStorage} from '../../web/oddballz/storage.js';
import {authoredPlaypenBundle,openAuthoredBundle} from './oddballz-authored-playpen-bundle.mjs';
import {pcmWave} from './oddballz-local-files-fixture.mjs';
import {memoryOrigin} from './oddballz-origin-storage-model.mjs';
import {panelPage} from './oddballz-pop-box-page-fixture.mjs';
import {bindOddballzPopBoxJukebox} from '../../web/oddballz/pop-box-jukebox.js';

// The HTTP route probe selects just the replays that read its served bundle.
const servedBundle={only:Boolean(process.env.ODDBALLZ_FIXTURE_ORIGIN)};

// A small authored table enables the ordinary Brain receiver without a retail WAD.
// Response 181 admits the event to the history without causing an activity.
function enableAuthoredBrain(scene,eventIds){
 const events=new Uint8Array(3960).fill(255),words=new DataView(events.buffer);
 for(const event of eventIds){
  const offset=event*20;
  words.setInt16(offset,25,true);words.setInt16(offset+2,181,true);words.setInt16(offset+4,100,true);
 }
 scene.brainDefaults={events,responses:new Uint8Array(716),groups:new Uint8Array(600)};
 scene.resolveTransformation??=()=>null;
}

function enableAuthoredFloorHatch(scene){
 enableAuthoredBrain(scene,[]);
 // Original WAD segment 60 at 2d56 and 3cce. Event 41 (throw) has no
 // response. Event 40 (gentle drop) admits response 101 at priority 100.
 const {events,responses}=scene.brainDefaults;
 const eventWords=new DataView(events.buffer),responseWords=new DataView(responses.buffer);
 for(const [event,row] of [[40,[100,101,10,100,-1,10,100,-1,0,100]],[41,[0,-1,10,100,-1,10,100,-1,0,100]]]){
  row.forEach((word,i)=>eventWords.setInt16(event*20+i*2,word,true));
 }
 responseWords.setInt16(101*4,20,true);
 responseWords.setInt16(101*4+2,-1,true);
}

function authoredShelfFrameRect(world,name){
 const {place,scene:{shelf:strip}}=world;
 const base=strip.named('ShlfA'),frame=strip.named(name),dx=place.x-base.left,dy=place.y-base.top;
 return {left:frame.left+dx,top:frame.top+dy,right:frame.right+dx,bottom:frame.bottom+dy};
}

function registerAuthoredShelfOwner(world,createOwner,slot,filmstrips){
 const {shelf,random}=world;
 const table=new TextEncoder().encode('Sounds root path=Sounds\nfixture.wav\n\n');
 const audio=createOddballzShelfSound({table,bytes:new Map()},{running:false,playWave:()=>1},random);
 audio.bindShell(world.shell);
 const owner=createOwner({defaultSounds:table,filmstrips},
  {shelf,random,retail:world.retail,stageRoot:'',resolveSprite:world.resolveSprite,soundContext:audio.soundContext});
 setOddballzSpriteRect(owner,authoredShelfFrameRect(world,slot),world.stage);
 world.list.unshift(owner);
 return owner;
}

function bindAuthoredTouch(game,canvas=new EventTarget(),win=new EventTarget()){
 const {width,height}=game.world.stage,bounds={left:12,top:24,width:width/2,height:height/2};
 Object.assign(canvas,{dataset:{},getBoundingClientRect:()=>bounds});
 bindOddballzPlaypenPointer({canvas,win,playpen:game});
 return (type,pointerId,{x,y},timeStamp=1000+30*game.updates)=>{
  const event=Object.assign(new Event(type,{cancelable:true}),{pointerType:'touch',pointerId,
   clientX:bounds.left+x/2,clientY:bounds.top+y/2});
  Object.defineProperty(event,'timeStamp',{value:timeStamp});
  canvas.dispatchEvent(event);
 };
}

test('a finger crossing the edge of a loose compact egg picks it up only when the touch began on it',async()=>{
 const scene=await loadOddballzPlaypen(await openAuthoredBundle());
 for(const beginsInside of [false,true]){
  const game=createOddballzPlaypen(scene,{width:375,height:300}),{world,pointer}=game;
  const {egg,crate}=world,slot=oddballzCrateRects(crate,world.place).slots[0];
  pointer.moveTo((slot.left+slot.right)>>1,(slot.top+slot.bottom)>>1);game.update();
  pointer.leftDown();game.update();pointer.moveTo(60,100);game.update();game.update();
  pointer.leftUp();game.update();
  assert.deepEqual([egg.holder,egg.held,egg.speed],[null,0,0]);
  const touch=bindAuthoredTouch(game),inside={x:egg.rect.right-1,y:egg.middle.y},outside={x:egg.rect.right+2,y:egg.middle.y};
  const [down,moved]=beginsInside?[inside,outside]:[outside,inside];
  touch('pointerdown',1,down,1000);touch('pointermove',1,moved,1010);game.update();
  assert.equal(world.shell.x[0],down.x);assert.equal(egg.held,Number(beginsInside));
  game.update();assert.equal(world.shell.x[0],moved.x);
  touch('pointerup',1,moved,1060);game.update();
  assert.equal(egg.held,0);assert.deepEqual(crate.out,[{tray:1,slot:0}]);
 }
});

test('an authored floor egg can be picked up and thrown with either mouse button',servedBundle,async()=>{
 const scene=await loadOddballzPlaypen(await openAuthoredBundle());
 // 1130:0d0a caps the left release at 200. Egg +f0 calls 1130:0b58
 // directly for the right release. Both slides apply the egg's 0.95 friction.
 for(const [button,travel] of [['left',190],['right',285]]){
  const width=375,game=createOddballzPlaypen(scene,{width,height:300});
  const {world,pointer}=game,{egg,crate}=world;
  const slot=oddballzCrateRects(crate,world.place).slots[0],floor={x:60,y:100};
  pointer.moveTo((slot.left+slot.right)>>1,(slot.top+slot.bottom)>>1);game.update();
  pointer.leftDown();game.update();
  pointer.moveTo(floor.x,floor.y);game.update();game.update();
  pointer.leftUp();game.update();
  assert.deepEqual([egg.held,egg.holder,egg.speed,egg.middle],[0,null,0,floor]);
  const startingPixel=floor.y*width+floor.x;
  assert.equal(game.draw().surface.pixels[startingPixel],93);

  pointer[button+'Down']();game.update();
  assert.deepEqual([egg.held,world.held],[1,1],button+' pickup');
  pointer.moveTo(floor.x+300,floor.y);pointer[button+'Up']();game.update();
  assert.deepEqual([egg.held,world.held,egg.speed,egg.middle],[0,0,travel,{x:floor.x+travel,y:floor.y}],button+' throw');
  assert.deepEqual(crate.out,[{tray:1,slot:0}]);
  const {pixels}=game.draw().surface;
  assert.deepEqual([pixels[startingPixel],pixels[startingPixel+travel]],[5,93],button+' throw pixels');
 }
});

test('a thrown compact egg rebounds from the wall and can be caught with the other button and returned to its slot',async()=>{
 const scene=await loadOddballzPlaypen(await openAuthoredBundle());
 const width=375,y=100,game=createOddballzPlaypen(scene,{width,height:300});
 const {world,pointer}=game,{egg,crate}=world;
 const slot=oddballzCrateRects(crate,world.place).slots[0];
 const home={x:(slot.left+slot.right)>>1,y:(slot.top+slot.bottom)>>1};
 pointer.moveTo(home.x,home.y);game.update();pointer.leftDown();game.update();
 pointer.moveTo(60,y);game.update();game.update();pointer.leftUp();game.update();
 pointer.rightDown();game.update();pointer.moveTo(360,y);pointer.rightUp();game.update();
 assert.deepEqual([egg.held,egg.middle.x,egg.speed],[0,345,285]);
 // 1130:253f clips the sliding egg at the wall and reverses its horizontal motion.
 game.update();assert.equal(egg.rect.right,width);assert.ok(Math.cos(egg.angle)<0);
 const wallX=egg.middle.x;
 assert.equal(game.draw().surface.pixels[y*width+wallX],93);
 game.update();const catchX=egg.middle.x,pixels=game.draw().surface.pixels;
 assert.ok(catchX<345);assert.deepEqual([pixels[y*width+wallX],pixels[y*width+catchX]],[5,93]);
 pointer.moveTo(catchX,y);pointer.leftDown();game.update();
 assert.deepEqual([egg.held,world.held,egg.middle.x],[1,1,catchX]);
 pointer.moveTo(home.x,home.y);game.update();game.update();pointer.leftUp();game.update();
 assert.equal(egg.holder,world.shelf);assert.deepEqual(crate.out,[]);
});

test('narrowing the authored playpen makes the loose egg pickable on the first resized update',servedBundle,async()=>{
 const scene=await loadOddballzPlaypen(await openAuthoredBundle());
 const width=375,height=300,newWidth=230,game=createOddballzPlaypen(scene,{width,height});
 const {world,pointer}=game,{egg,crate}=world;
 const slot=oddballzCrateRects(crate,world.place).slots[0],floor={x:300,y:100};
 pointer.moveTo((slot.left+slot.right)>>1,(slot.top+slot.bottom)>>1);game.update();
 pointer.leftDown();game.update();
 pointer.moveTo(floor.x,floor.y);game.update();game.update();
 pointer.leftUp();game.update();
 assert.deepEqual([egg.held,egg.holder,egg.speed,egg.middle],[0,null,0,floor]);
 assert.equal(game.draw().surface.pixels[floor.y*width+floor.x],93);

 game.resize({width:newWidth,height});
 assert.ok(egg.rect.left>newWidth,'resize leaves the old position until the first update');
 const hitX=newWidth-2;
 pointer.moveTo(hitX,floor.y);pointer.rightDown();game.update();
 assert.deepEqual([egg.held,world.held,egg.rect.right],[1,1,newWidth]);
 const x=egg.middle.x;
 pointer.moveTo(hitX-30,floor.y);game.update();
 assert.deepEqual(egg.middle,{x:x-30,y:floor.y});
 const {pixels}=game.draw().surface;
 assert.deepEqual([pixels[floor.y*newWidth+hitX],pixels[floor.y*newWidth+x-30]],[5,93]);
 assert.deepEqual(crate.out,[{tray:1,slot:0}]);
});

test('releasing the other mouse button over an authored egg leaves it home until a fresh press',servedBundle,async()=>{
 const bundle=await openAuthoredBundle();
 const scene=await loadOddballzPlaypen(bundle),width=375,height=300;
 Object.assign(scene,await loadOddballzHatching(bundle,scene,1));
 const game=createOddballzPlaypen(scene,{width,height}),{world}=game,{egg,crate,shell}=world;
 const win=new EventTarget(),canvas=Object.assign(new EventTarget(),{dataset:{},
  getBoundingClientRect:()=>({left:0,top:0,width,height})});
 bindOddballzPlaypenPointer({canvas,win,playpen:game});
 const [first,second]=oddballzCrateRects(crate,world.place).slots.slice(0,2).map(r=>({x:(r.left+r.right)>>1,y:(r.top+r.bottom)>>1}));
 function mouse(type,button,buttons,{x,y}){
  (type==='mousedown'?canvas:win).dispatchEvent(Object.assign(new Event(type,{cancelable:true}),{button,buttons,clientX:x,clientY:y}));
  game.update();
 }
 const trayPixels=()=>{
  const {pixels}=game.draw().surface;
  return [first,second].map(({x,y})=>pixels[y*width+x]);
 };
 assert.deepEqual(trayPixels(),[71,72]);
 mouse('mousemove',0,0,first);mouse('mousedown',0,1,first);
 assert.deepEqual([egg.code,egg.held,crate.out],['AA',1,[{tray:1,slot:0}]]);
 const floor={x:80,y:100};
 mouse('mousemove',0,1,floor);mouse('mousedown',2,3,floor);
 assert.deepEqual([shell.left[0],shell.right[0],egg.held],[1,1,1]);
 assert.deepEqual(egg.middle,floor);

 // 1158:024a releases the shared egg hold. The release point is over the
 // second slot, but 1150:2e4b puts back the egg whose slot is out.
 mouse('mouseup',2,1,second);
 assert.deepEqual([egg.holder===world.shelf,crate.out,shell.left[0],world.held],[true,[],1,0]);
 assert.deepEqual(trayPixels(),[71,72]);
 game.update();
 assert.deepEqual([shell.left[0],world.held,crate.out],[1,0,[]]);
 mouse('mouseup',0,0,second);
 assert.deepEqual(crate.out,[]);
 mouse('mousedown',0,1,second);
 assert.deepEqual([egg.code,egg.held,crate.out],['BB',1,[{tray:1,slot:1}]]);
 assert.deepEqual(trayPixels(),[71,94]);
 mouse('mousemove',0,1,floor);game.update();
 mouse('mouseup',0,0,floor);
 const colourAt=({x,y})=>game.draw().surface.pixels[y*width+x];
 assert.equal(colourAt(floor),94);
 mouse('mousedown',2,2,floor);
 const carried={x:floor.x+40,y:floor.y+20};
 mouse('mousemove',2,2,carried);
 assert.deepEqual([colourAt(floor),colourAt(carried)],[5,94]);
 mouse('mousemove',2,2,second);mouse('mouseup',2,0,second);
 assert.deepEqual([crate.out,trayPixels()],[[],[71,72]]);
});

test('sliding a finger into the compact Incubator before its first update leaves the egg in its slot',async()=>{
 const bundle=await openAuthoredBundle(),scene=await loadOddballzPlaypen(bundle);
 Object.assign(scene,await loadOddballzHatching(bundle,scene,1));
 const game=createOddballzPlaypen(scene,{width:375,height:300}),{world}=game;
 const touch=bindAuthoredTouch(game),layout=oddballzCrateRects(world.crate,world.place),slot=layout.slots[0];
 const y=(slot.top+slot.bottom)>>1,down={x:layout.crate.left-1,y},inside={x:slot.left+1,y};
 game.draw();
 assert.equal(oddballzOnCrate(world.crate,world.place,down.x,y,world.shelf),false);
 touch('pointerdown',1,down,1000);touch('pointermove',1,inside,1010);game.update();
 assert.deepEqual([world.shell.left[0],world.shell.x[0],world.shell.y[0]],[1,down.x,y]);
 assert.equal(world.egg.held,0);assert.deepEqual(world.crate.out,[]);
 game.update();assert.equal(world.shell.x[0],inside.x);
 touch('pointerup',1,inside,1040);game.update();
 assert.deepEqual(world.crate.out,[]);
});

test('a mouse click between nearby compact tray taps lets the next touch pick up the egg',async()=>{
 const scene=await loadOddballzPlaypen(await openAuthoredBundle());
 const game=createOddballzPlaypen(scene,{width:375,height:300}),{world}=game;
 const canvas=new EventTarget(),win=new EventTarget(),touch=bindAuthoredTouch(game,canvas,win);
 const [first,second]=oddballzCrateRects(world.crate,world.place).slots;
 const y=(first.top+first.bottom)>>1,gap={x:first.right+1,y},inside={x:first.right-2,y};
 game.draw();assert.ok(gap.x<second.left);
 touch('pointerdown',1,gap,1000);game.update();touch('pointerup',1,gap,1030);game.update();
 assert.deepEqual(world.crate.out,[]);
 const click={button:0,detail:1,clientX:42,clientY:44};
 canvas.dispatchEvent(Object.assign(new Event('mousedown',{cancelable:true}),click,{buttons:1}));game.update();
 win.dispatchEvent(Object.assign(new Event('mouseup'),click,{buttons:0}));game.update();
 touch('pointerdown',2,inside,1120);game.update();
 assert.deepEqual([world.shell.left[0],world.shell.leftDouble[0],world.egg.code,world.egg.held],[1,0,'AA',1]);
 assert.deepEqual(world.crate.out,[{tray:1,slot:0}]);
 touch('pointerup',2,inside,1150);game.update();
});

test('an authored tray touch uses its press position at the slot edge',servedBundle,async()=>{
 const bundle=await openAuthoredBundle();
 const scene=await loadOddballzPlaypen(bundle),width=375,height=300;
 Object.assign(scene,await loadOddballzHatching(bundle,scene,1));
 const game=createOddballzPlaypen(scene,{width,height}),{world}=game,{egg,crate,shell}=world;
 const touch=bindAuthoredTouch(game);
 const [first,second]=oddballzCrateRects(crate,world.place).slots;
 const y=(first.top+first.bottom)>>1,gap={x:first.right+1,y},inside={x:first.right-2,y};
 const trayPixels=()=>{
  const {pixels}=game.draw().surface;
  return [first,second].map(slot=>pixels[y*width+((slot.left+slot.right)>>1)]);
 };
 assert.ok(gap.x<second.left&&oddballzOnCrate(crate,world.place,gap.x,y,world.shelf));
 assert.deepEqual(trayPixels(),[71,72]);

 touch('pointerdown',1,gap,1000);touch('pointermove',1,inside,1030);game.update();
 assert.deepEqual([shell.left[0],shell.x[0],shell.y[0]],[1,gap.x,y]);
 game.update();
 assert.deepEqual([shell.x[0],egg.held,crate.out],[inside.x,0,[]]);
 assert.deepEqual(trayPixels(),[71,72]);
 touch('pointerup',1,inside,1060);game.update();

 // A fresh tap starts inside the slot and lifts in the gap before the next update.
 touch('pointerdown',2,inside,2090);touch('pointerup',2,gap,2120);game.update();
 assert.deepEqual([shell.left[0],shell.x[0],shell.y[0]],[1,inside.x,y]);
 assert.deepEqual([egg.code,egg.held,crate.out],['AA',1,[{tray:1,slot:0}]]);
 assert.equal(trayPixels()[1],72);
 game.update();
 assert.deepEqual([shell.left[0],shell.x[0],egg.held],[0,gap.x,0]);
});

test('cancelling an authored egg drag places the egg before a replacement touch reaches the tray',servedBundle,async t=>{
 const bundle=await openAuthoredBundle();
 const scene=await loadOddballzPlaypen(bundle);
 Object.assign(scene,await loadOddballzHatching(bundle,scene,1));
 enableAuthoredFloorHatch(scene);
 let elapsed=0;
 t.mock.method(performance,'now',()=>elapsed);
 const width=375,game=createOddballzPlaypen(scene,{width,height:300},{readLocalTime:()=>new Date(2026,10,2,12)});
 const {world}=game,{cat,crate,egg,shell}=world;
 const captures=new Set(),canvas=Object.assign(new EventTarget(),{
  setPointerCapture:id=>captures.add(id),
  hasPointerCapture:id=>captures.has(id),
  releasePointerCapture:id=>assert.ok(captures.delete(id)),
 });
 const touch=bindAuthoredTouch(game,canvas),tick=()=>{elapsed+=30;game.update();};
 const [first,neighbor]=oddballzCrateRects(crate,world.place).slots;
 const center=slot=>({x:(slot.left+slot.right)>>1,y:(slot.top+slot.bottom)>>1});
 const home=center(first),other=center(neighbor),floor={x:80,y:100};
 const sample=()=>[shell.x[0],shell.y[0],shell.left[0],shell.right[0]];
 const pixels=()=>{const {pixels}=game.draw().surface;return [home,other,floor].map(({x,y})=>pixels[y*width+x]);};
 tick();
 touch('pointerdown',1,home);tick();
 assert.deepEqual([[...captures],egg.code,egg.held,world.held],[[1],'AA',1,1]);
 touch('pointermove',1,floor);tick();tick();
 assert.deepEqual([egg.middle,pixels()],[floor,[23,72,93]]);

 // A cancelled pointer can have useless client coordinates. The new contact
 // reaches the input binding before the stage samples the old release.
 touch('pointercancel',1,{x:0,y:0});
 touch('pointerdown',2,home);
 assert.deepEqual([...captures],[2]);
 tick();
 assert.deepEqual(sample(),[floor.x,floor.y,0,0]);
 assert.deepEqual([egg.middle,egg.held,egg.speed,world.held,crate.out],[floor,0,0,0,[{tray:1,slot:0}]]);
 assert.deepEqual([cat.sm.state,cat.justHatched,egg.takeable],[ODDBALLZ_STATE.exitEgg,1,0]);
 assert.deepEqual(cat.heard.filter(([kind,id])=>kind==='event'&&(id===40||id===41)),[['event',40]]);

 tick();
 assert.deepEqual(sample(),[home.x,home.y,1,0]);
 assert.deepEqual([egg.middle,world.held,egg.held,crate.out,pixels()[1]],[floor,0,0,[{tray:1,slot:0}],72]);
 touch('pointerup',2,home);tick();
 assert.deepEqual([[...captures],shell.left[0],world.held],[[],0,0]);
});

test('a fresh double-click whistles after the authored egg grab timer expires',servedBundle,async()=>{
 const scene=await loadOddballzPlaypen(await openAuthoredBundle());
 const width=375,height=300,game=createOddballzPlaypen(scene,{width,height});
 const {world}=game,{cat,crate,egg,shell}=world;
 const canvas=Object.assign(new EventTarget(),{dataset:{},getBoundingClientRect:()=>({left:0,top:0,width,height})});
 const win=new EventTarget();
 bindOddballzPlaypenPointer({canvas,win,playpen:game});
 const mouse=(type,{x,y},buttons,detail=0)=>{
  const target=type==='mousedown'?canvas:win;
  target.dispatchEvent(Object.assign(new Event(type,{cancelable:true}),
   {pointerType:'mouse',clientX:x,clientY:y,button:0,buttons,detail}));
 };
 const down=(point,detail=1)=>mouse('mousedown',point,1,detail);
 const up=point=>mouse('mouseup',point,0);
 const slot=oddballzCrateRects(crate,world.place).slots[0];
 const home={x:(slot.left+slot.right)>>1,y:(slot.top+slot.bottom)>>1},floor={x:210,y:100};
 down(home);game.update();assert.equal(egg.held,1);
 mouse('mousemove',floor,1);game.update();game.update();up(floor);game.update();
 assert.deepEqual([egg.held,egg.speed,egg.middle],[0,0,floor]);

 const shellPoint={...egg.middle},heard=cat.heard.length,sounds=cat.trace=[];
 const whistles=()=>sounds.filter(([kind,id])=>kind==='sound'&&(id===0x8b||id===0x8c));
 const calls=()=>cat.heard.slice(heard).filter(([kind,id])=>kind==='event'&&id===15);
 down(shellPoint);game.update();
 assert.deepEqual([egg.held,world.grabWait],[1,2]);
 up(shellPoint);game.update();
 assert.deepEqual([egg.held,world.grabWait],[0,1]);
 // 10c0:2abe tests the positive timer before 2b96 decrements it.
 down(shellPoint,2);game.update();
 assert.deepEqual([shell.leftDouble[0],world.grabWait,whistles().length,calls().length],[1,0,0,0]);
 up(shellPoint);game.update();
 assert.deepEqual([whistles().length,calls().length],[0,0]);

 const empty={x:260,y:100};
 down(empty);game.update();up(empty);game.update();
 down(empty,2);game.update();
 assert.deepEqual([shell.leftDouble[0],world.held,whistles().length,calls().length],[1,0,1,1]);
 up(empty);game.update();
 assert.deepEqual([whistles().length,calls().length],[1,1]);
});

test('a loose egg returns through the open funnel when the optional funnel artwork is absent',async()=>{
 // The opening is defined in native stage pixels: left through right minus
 // 187. A shelf wider than 187 permits the gesture on the actual stage.
 const bundle=await openAuthoredBundle(authoredPlaypenBundle({shelfWidth:256,animatedWobble:true}));
 const scene=await loadOddballzPlaypen(bundle);
 assert.equal(scene.funnel,null);
 const game=createOddballzPlaypen(scene,{width:375,height:300}),{world,pointer}=game;
 const {egg,crate}=world,slot=oddballzCrateRects(crate,world.place).slots[0];
 const x=(slot.left+slot.right)>>1,y=(slot.top+slot.bottom)>>1;
 pointer.moveTo(x,y);game.update();pointer.leftDown();game.update();
 assert.deepEqual([egg.code,egg.held],['AA',1]);
 pointer.moveTo(world.shelf.rect.left+34,world.shelf.rect.top-50);game.update();game.update();
 assert.deepEqual([crate.funnel,world.funnel.shown,egg.held],[1,1,1]);
 const pixel=(x,y)=>game.draw().surface.pixels[375*y+x];
 assert.equal(pixel(egg.middle.x,egg.middle.y),93,'the player can still see the held egg');
 // Keep local 84's independent random wobble from replacing the release sequence.
 world.random.next=()=>100;
 pointer.leftUp();game.update();
 assert.deepEqual([crate.funnelBusy,egg.falling,egg.takeable],[1,1,0]);
 // 1158:0608 clears the held frame, then queues three WobblesA runs and
 // GrabbedA. The continuation frame is wider and painted with its own ink.
 const frames=[['WobblesA',6,84],['WobblesA1',8,85]];
 const expected=[...frames,...frames,...frames,['GrabbedA',6,93]];
 function checkFrame(){
  const [name,width,ink]=expected.shift(),{left,top,right,bottom}=egg.rect;
  assert.equal(egg.player.strip.frames[egg.player.current].name,name);
  assert.equal(right-left,width);
  const surface=game.draw().surface;
  assert.deepEqual([surface.pixels[375*top+left],surface.pixels[375*(bottom-1)+right-1]],[ink,ink]);
 }
 checkFrame();
 // Entry disables takeability (1158:09a7). Neither the common left
 // press nor the Egg's right press (1158:0269) can take the falling shell.
 for(const button of ['left','right']){
  const point={...egg.middle};
  pointer.moveTo(point.x,point.y);pointer[button+'Down']();game.update();
  const {shell}=world;
  assert.deepEqual([shell.x[0],shell.y[0],...shell[button].slice(0,2)],[point.x,point.y,1,0]);
  assert.deepEqual([crate.funnelBusy,egg.falling,egg.takeable,egg.held,world.held],[1,1,0,0,0]);
  assert.ok(egg.middle.y>point.y,`${button} press lets the shell keep falling`);
  checkFrame();pointer[button+'Up']();game.update();checkFrame();
 }
 while(expected.length){game.update();checkFrame();}
 for(let i=0;i<100&&egg.falling;i++){game.update();game.draw();}
 assert.deepEqual([crate.out,crate.funnel,crate.funnelBusy,egg.falling,egg.holder===world.shelf],[[],0,0,0,true]);
 assert.equal(pixel(x,y),71,'the returned egg is visible in its tray');
});

test('the authored LightSwitch restarts the darkness timer and posts event 164 at update 2520',servedBundle,async t=>{
 const bundle=await openAuthoredBundle(),scene=await loadOddballzPlaypen(bundle);
 Object.assign(scene,await loadOddballzHatching(bundle,scene,1));
 enableAuthoredBrain(scene,[164]);
 let elapsed=0;
 t.mock.method(performance,'now',()=>elapsed);
 const game=createOddballzPlaypen(scene,{width:375,height:300}),{world,pointer}=game;
 const {shelf,cat,brain}=world;
 const light=world.lightSwitch=registerAuthoredShelfOwner(world,createOddballzLightSwitch,'SwchA');
 const tick=()=>{elapsed+=30;game.update();};
 const background=()=>game.draw().surface.pixels[0];
 const click=()=>{
  pointer.moveTo(light.middle.x,light.middle.y);tick();pointer.leftDown();tick();
  assert.deepEqual([light.held,world.held,light.holder===shelf,light.field7f75],[0,0,true,0]);
  pointer.leftUp();
 };
 const darkEvents=()=>cat.heard.filter(([kind,id])=>kind==='event'&&id===164).length;
 assert.equal(background(),5);
 click();assert.deepEqual([world.lightsOn,background()],[false,scene.colours.lookup[0]]);
 for(let i=0;i<32;i++)tick();
 click();assert.deepEqual([world.lightsOn,background(),darkEvents()],[true,5,0]);
 tick();click();
 assert.equal(world.lightsOn,false);
 pointer.moveTo(80,100);
 for(let i=1;i<2520;i++)tick();
 assert.deepEqual([light.field7f75,darkEvents()],[2519,0]);
 // The original tests the incremented count, then 1150:79d2 queues 0xa4.
 tick();assert.deepEqual([light.field7f75,darkEvents(),cat.inEgg],[2520,1,1]);
 assert.deepEqual(brain.history[0].slice(1,3),[164,181]);
 tick();assert.equal(darkEvents(),1);
 click();assert.deepEqual([world.lightsOn,background(),darkEvents()],[true,5,1]);
});

test('an authored Flavorizer drag distinguishes a drop from a throw at the post-friction cutoff',servedBundle,async()=>{
 const bundle=await openAuthoredBundle(),scene=await loadOddballzPlaypen(bundle);
 Object.assign(scene,await loadOddballzHatching(bundle,scene,1));
 enableAuthoredBrain(scene,[154,155]);
 const width=375,height=300;
 for(const [delta,travel,event] of [[58,49,154],[59,50,155]]){
  const game=createOddballzPlaypen(scene,{width,height}),{world,pointer}=game,{shelf,cat,brain}=world;
  // The fixture exposes the tool strip's GrabbedA and DroppedA as solid markers.
  // The same authored frames already travel through the hosted filmstrip decoder.
  const strip=scene.eggs[0].filmstrip;
  const dropper=world.dropper=registerAuthoredShelfOwner(world,createOddballzDropper,'DropA',
   new Map([['\\art\\flmstrps\\Drop.flm',strip]]));
  // Publish both the toy slots and all twelve Incubator slots. DropA's press
  // can reach the padded Incubator bounds before the point reaches the tool.
  const {slots:eggSlots,crate:crateBounds,shelf:toyBounds}=oddballzCrateRects(world.crate,world.place);
  const toySlots=ODDBALLZ_SHELF_TOYS.map(name=>authoredShelfFrameRect(world,name));
  const slots=[...toySlots,...eggSlots],home=new Int16Array(slots.length);
  home[ODDBALLZ_SHELF_TOYS.indexOf('DropA')]=1;
  for(const egg of oddballzEggsAtHome(world.crate))home[toySlots.length+egg.slot-1]=1;
  const empty={left:0,top:0,right:0,bottom:0};
  shelf.buttonFrameOffsets=new Int16Array(13);
  shelf.contents={buttons:Array(13).fill(empty),slots,home,toyBounds,crateBounds};
  // The pointer receiver distinguishes ShelfLimbo from a loose holder.
  world.secondarySprites.push(createOddballzSprite(3));
  // The Dropper's contact scan visits these registered target types. Empty
  // rectangles keep the fixture's food and other toys out of the drag.
  world.secondarySprites.push(...[9,10,11,24,25].map(type=>createOddballzSprite(type)));

  pointer.moveTo(dropper.middle.x,dropper.middle.y);game.update();
  assert.ok(dropper.middle.y>shelf.clampRect.bottom,'the authored tool sits below the Shelf drag strip');
  pointer.leftDown();game.update();
  assert.deepEqual([dropper.held,world.held,dropper.holder],[1,1,null]);
  assert.deepEqual(world.crate.out,[],'the press on DropA leaves both eggs in the tray');
  assert.ok(cat.heard.some(([kind,id])=>kind==='event'&&id===151));
  const floor={x:80,y:100},at=floor.y*width+floor.x;
  pointer.moveTo(floor.x,floor.y);game.update();game.update();
  assert.deepEqual(dropper.middle,floor);
  assert.equal(game.draw().surface.pixels[at],93);

  // 1158:9b86 slides before reading DS:456e (50), so the one-pixel
  // difference straddles the cutoff after the Dropper's 0.85 friction.
  const heard=cat.heard.length;
  pointer.moveTo(floor.x+delta,floor.y);pointer.leftUp();game.update();
  assert.deepEqual([dropper.held,world.held,dropper.holder,dropper.speed],[0,0,null,delta*0.85]);
  assert.deepEqual(dropper.middle,{x:floor.x+travel,y:floor.y});
  const release=cat.heard.slice(heard).filter(([kind,id])=>kind==='event'&&(id===154||id===155));
  assert.deepEqual(release,[['event',event]]);
  assert.deepEqual(brain.history[0].slice(1,3),[event,181]);
  const {pixels}=game.draw().surface;
  assert.deepEqual([pixels[at],pixels[at+travel]],[5,68]);
 }
});

for(const release of [false,true])test(release?'the held authored tray egg incubates before its newborn can be lifted from the floor':
 'the held authored tray egg wobbles and can return before its first hatch',servedBundle,async t=>{
 const bundle=await openAuthoredBundle(),scene=await loadOddballzPlaypen(bundle);
 Object.assign(scene,await loadOddballzHatching(bundle,scene,1));
 let elapsed=0;
 t.mock.method(performance,'now',()=>elapsed);
 const game=createOddballzPlaypen(scene,{width:375,height:300},{readLocalTime:()=>new Date(2026,10,2,12)});
 const {world,pointer}=game,{cat,egg,crate}=world,tick=()=>{elapsed+=30;game.update();};
 const slot=oddballzCrateRects(crate,world.place).slots[0];
 const home=[(slot.left+slot.right)>>1,(slot.top+slot.bottom)>>1];
 pointer.moveTo(...home);tick();pointer.leftDown();tick();
 pointer.moveTo(80,100);tick();tick();
 let wobbled=false,settled=false;
 // 10d8:0386 admits emotion 12 and queues WobblesA, then GrabbedA. While
 // the player still holds the physical egg it must not enter exitEgg.
 for(let i=0;i<650&&!settled;i++){
  tick();
  assert.deepEqual([egg.held,cat.shown,cat.out,cat.being.sprite.library],[1,0,0,null]);
  const frame=egg.player.strip.frames[egg.player.current].name;
  if(frame==='WobblesA')wobbled=true;
  else if(wobbled&&frame==='GrabbedA')settled=true;
 }
 assert.ok(wobbled&&settled,'the held egg displayed a wobble and settled back into the grab frame');
 if(release){
  pointer.leftUp();tick();
  let opening=cat.sm.state===ODDBALLZ_STATE.exitEgg;
  for(let i=0;i<1500&&!cat.active;i++){tick();opening ||= cat.sm.state===ODDBALLZ_STATE.exitEgg;}
  assert.ok(opening);
  assert.deepEqual([cat.active,cat.inEgg,cat.out,cat.shown,cat.age,egg.holder===world.shelf],[1,0,1,1,1,true]);
  const hand=oddballzCreatureBallPoint(cat.being,36);
  pointer.moveTo(hand.x,hand.y);pointer.rightDown();tick();
  assert.deepEqual([cat.sm.state,cat.held,world.held,egg.held],[ODDBALLZ_STATE.dangling,1,1,0]);
  const before=oddballzCreatureBallPoint(cat.being,36);
  pointer.moveTo(hand.x+32,hand.y+16);tick();
  const after=oddballzCreatureBallPoint(cat.being,36);
  assert.equal(after.x,hand.x+32);assert.equal(after.x-before.x,32);
  assert.ok(after.y>before.y);
  pointer.rightUp();tick();tick();
  // The drop script can already have stepped into its next action.
  assert.notEqual(cat.sm.state,ODDBALLZ_STATE.dangling);
  assert.deepEqual([cat.held,world.held,cat.shown,cat.out,cat.inEgg],[0,0,1,1,0]);
  assert.deepEqual(crate.out,[{tray:1,slot:0}]);
  return;
 }
 pointer.moveTo(...home);tick();pointer.leftUp();tick();
 assert.equal(egg.holder,world.shelf);
 assert.deepEqual([crate.out,cat.shown,cat.being.sprite.library],[[],0,null]);
 assert.equal(game.draw().surface.pixels[home[1]*375+home[0]],71,'the unopened egg is visible in its tray again');
});

test('the authored packet hatches Alder from the floor through original response 101',servedBundle,async t=>{
 const bundle=await openAuthoredBundle();
 const scene=await loadOddballzPlaypen(bundle);
 Object.assign(scene,await loadOddballzHatching(bundle,scene,1));
 enableAuthoredFloorHatch(scene);
 let elapsed=0;
 t.mock.method(performance,'now',()=>elapsed);
 const game=createOddballzPlaypen(scene,{width:375,height:300},{readLocalTime:()=>new Date(2026,10,2,12)});
 const {world,pointer}=game,{cat,egg,crate}=world;
 const tick=()=>{elapsed+=30;game.update();};
 const home=oddballzCrateRects(crate,world.place).slots[0];
 // Take the egg two pixels left of its centre. Keeping that offset lets
 // the release hit the right wall while the pointer is still on the stage.
 pointer.moveTo(((home.left+home.right)>>1)-2,(home.top+home.bottom)>>1);tick();
 pointer.leftDown();tick();
 assert.deepEqual([egg.code,egg.held,cat.shown],['AA',1,0]);
 pointer.moveTo(320,100);tick();tick();
 assert.deepEqual(egg.middle,{x:322,y:100});
 const releaseEvents=()=>cat.heard.filter(([kind,id])=>kind==='event'&&(id===40||id===41)).map(([,id])=>id);
 pointer.moveTo(374,100);
 pointer.leftUp();tick();
 assert.deepEqual([egg.held,egg.speed,egg.rect.right,egg.middle.x],[0,54*0.95,375,372]);
 assert.deepEqual(releaseEvents(),[41]);
 assert.deepEqual([cat.sm.state,cat.being.sprite.library,cat.transformationPacket[1]],[84,null,undefined]);
 // 1130:253f clamps the Egg at the wall and reflects its direction. The
 // Egg has zero spread, so the next loose update travels back left.
 assert.ok(Math.cos(egg.angle)<-.9999);
 const atWall={...egg.middle},pixel=({x,y})=>game.draw().surface.pixels[y*375+x];
 assert.equal(pixel(atWall),93);
 tick();
 const intercept={...egg.middle};
 assert.ok(egg.speed>0&&intercept.x<atWall.x&&cat.inEgg);
 assert.deepEqual([pixel(atWall),pixel(intercept)],[5,93]);
 // 1158:024a accepts a fresh right press at the current rectangle.
 pointer.moveTo(intercept.x,intercept.y);pointer.rightDown();tick();
 assert.deepEqual([egg.held,world.held,egg.middle],[1,1,intercept]);
 pointer.moveTo(120,120);tick();
 assert.deepEqual([egg.held,pixel(intercept),pixel({x:120,y:120})],[1,5,93]);
 tick();
 const returnHand=world.cursorGo,statesAtRest=[];
 world.cursorGo=base=>{
  if(base===0)statesAtRest.push(cat.sm.state);
  returnHand(base);
 };
 pointer.rightUp();tick();world.cursorGo=returnHand;
 // The original 10c0:2d18 resolves the gentle-drop response before the
 // Cat's no-button path 2d60 asks the cursor to return to base zero.
 assert.deepEqual(statesAtRest,[83],'the new hatch already owns the Cat when the hand starts resting');
 assert.deepEqual([egg.held,egg.speed,egg.middle,crate.out],[0,0,{x:120,y:120},[{tray:1,slot:0}]]);
 assert.deepEqual(releaseEvents(),[41,40]);
 assert.deepEqual([cat.sm.state,cat.justHatched,egg.takeable],[83,1,0]);
 // Loading Alder invalidates the accepted ID but retains the other packet words.
 assert.deepEqual(Array.from(cat.transformationPacket),[14,40,-1,100,-1,100,undefined]);
 let opened=false,sawPose=false;
 for(let i=0;i<1500&&!cat.out;i++){
  tick();
  if(cat.sm.state!==83)continue;
  opened ||= egg.player.strip.frames[egg.player.current].name==='DroppedA';
  if(cat.shown&&egg.shown)sawPose ||= cat.being.state[0]===1||cat.being.state[0]===2;
 }
 assert.ok(opened,'the opening filmstrip frame appeared');
 assert.ok(sawPose,'the authored emergence pose appeared while the egg was open');
 assert.deepEqual([cat.code,cat.being.model.breedName,cat.out,cat.inEgg,cat.shown,cat.age,egg.shown,egg.holder===world.shelf],
  ['AA','Alder',1,0,1,1,0,true]);
 const {left,right,top,bottom}=game.creature,surface=game.draw().surface;
 const {oddballzPackedPalette}=await import('../../web/oddballz/playpen.js');
 const rgba=new Uint8Array(oddballzPackedPalette(scene.rgb).buffer);
 // The authored gray ramp at these four replicated nibbles, as in the page's
 // canvas check. The floor, shell frames and outline cannot satisfy it.
 const counts=new Map([102,119,136,153].map(gray=>[gray,0]));
 for(let y=Math.max(0,top);y<=Math.min(surface.height-1,bottom);y++)
  for(let x=Math.max(0,left);x<=Math.min(surface.width-1,right);x++){
   const i=4*surface.pixels[y*surface.width+x],gray=rgba[i];
   if(counts.has(gray)&&rgba[i+1]===gray&&rgba[i+2]===gray&&rgba[i+3]===255)counts.set(gray,counts.get(gray)+1);
  }
 t.diagnostic('Alder opaque gray coat pixels '+JSON.stringify(Object.fromEntries(counts)));
 const ink=[...counts.values()].filter(count=>count>0);
 assert.ok(ink.length>=2&&ink.reduce((sum,count)=>sum+count,0)>=16,`expected a multi-colour newborn coat in ${JSON.stringify(game.creature)}, pose bounds ${JSON.stringify(cat.being.pose.bounds)}, body radii ${cat.being.pose.radii.slice(0,4)}`);
 assert.equal(cat.field946b,0,'the new visit has not yet sampled an active Cat update');
 tick();
 assert.equal(cat.active,1);
 const countdown=cat.field946b;
 assert.ok(countdown>=60&&countdown<=259,'the first active update schedules the original layer timer');
 tick();
 assert.equal(cat.field946b,countdown-1);
});

for(const stroke of [false,true])test(stroke?'an authored returning hatch accepts a coat stroke just after emergence':
 'the authored Cat layer timer pauses in the egg and rearms on recall',async t=>{
 const bundle=await openAuthoredBundle(authoredPlaypenBundle({shelfWidth:256}));
 const scene=await loadOddballzPlaypen(bundle);
 Object.assign(scene,await loadOddballzHatching(bundle,scene,1));
 enableAuthoredFloorHatch(scene);
 let elapsed=0;
 t.mock.method(performance,'now',()=>elapsed);
 const game=createOddballzPlaypen(scene,{width:375,height:300},{readLocalTime:()=>new Date(2026,10,2,12)});
 const {world,pointer}=game,{cat,egg,crate,shelf}=world;
 const tick=()=>{elapsed+=30;game.update();};
 const slot=oddballzCrateRects(crate,world.place).slots[0];
 const home=[(slot.left+slot.right)>>1,(slot.top+slot.bottom)>>1];
 function bodyContact(){
  const {x,y}=oddballzCreatureBallPoint(cat.being,0);
  assert.ok(x>=0&&x<world.stage.width&&y>=0&&y<world.stage.height,'the body point is in the playpen');
  const hit=oddballzCreaturePetBall(cat.being,{left:[1],x:[x],y:[y]});
  return {x,y,hit};
 }

 function hatchVisit(hiddenTimer,strokeOnEmergence=false){
  pointer.moveTo(...home);tick();pointer.leftDown();tick();
  assert.deepEqual([egg.code,egg.held,cat.active,cat.field946b],['AA',1,0,hiddenTimer]);
  pointer.moveTo(210,100);tick();tick();
  assert.deepEqual([cat.sm.state,cat.field946b],[ODDBALLZ_STATE.inEgg,hiddenTimer]);
  const previousTrace=cat.being.sprite.trace,actions=cat.being.sprite.trace=[];
  pointer.leftUp();tick();
  assert.deepEqual([cat.sm.state,cat.active,cat.out,cat.field946b],[ODDBALLZ_STATE.exitEgg,0,0,0]);
  const firstVisit=hiddenTimer===0;
  assert.equal(cat.age===0,firstVisit,'only the first hatch opens with a newborn age');
  let pressedBeforeCue=false;
  for(let i=0;i<100&&!cat.out;i++){
   if(strokeOnEmergence&&!pressedBeforeCue&&cat.shown&&!(cat.being.sprite.cues&1)){
    const {x,y,hit}=bodyContact();
    assert.equal(hit,-1,'the first shown hatch pose has no coat hit at its body point');
    pointer.moveTo(x,y);pointer.leftDown();tick();
    assert.deepEqual([cat.gs.state,cat.sm.state,cat.active,cat.out,world.shell.left[0],world.shell.x[0],world.shell.y[0],egg.takeable],
     [28,ODDBALLZ_STATE.exitEgg,0,0,1,x,y,0]);
    pointer.leftUp();tick();
    pressedBeforeCue=true;
    if(cat.out)break;
   }
   tick();
   assert.deepEqual([cat.active,cat.field946b],[0,0],'the emerging body has yet to receive an active update');
  }
  assert.deepEqual([cat.out,cat.inEgg,cat.shown],[1,0,1]);
  const plays=actions.filter(([verb])=>verb==='play').map(([,id])=>id);
  const opening=plays.indexOf(152);assert.ok(opening>=0,'the egg starts its introduction action');
  const emergence=plays[opening+1];
  assert.ok(firstVisit?emergence===1020:[720,1008,1010].includes(emergence),
   'unexpected emergence action '+emergence+' at age '+cat.age);
  cat.being.sprite.trace=previousTrace;
  if(strokeOnEmergence){
   assert.ok(pressedBeforeCue,'the player pressed the body position before the hatch cue');
   assert.deepEqual([cat.gs.state,cat.sm.state,egg.shown,egg.takeable,egg.holder===shelf],
    [28,ODDBALLZ_STATE.exitEgg,0,0,true]);
   const {x,y,hit}=bodyContact();
   assert.ok(hit>=0,'the emerged pose exposes coat at its body point');
   pointer.moveTo(x,y);pointer.leftDown();tick();
   assert.deepEqual([cat.active,cat.gs.state,cat.gs.history[1]],[1,6,28]);
   assert.ok(cat.sm.history.some((state,index)=>state===47&&cat.sm.history[index+1]===ODDBALLZ_STATE.exitEgg));
   assert.deepEqual([cat.out,cat.inEgg,cat.shown,egg.shown,egg.takeable,egg.holder===shelf],
    [1,0,1,0,1,true]);
   pointer.leftUp();tick();assert.equal(world.held,0);
   return;
  }
  tick();
  assert.equal(cat.active,1);
  const countdown=cat.field946b;
  assert.ok(countdown>=60&&countdown<=259,`first active countdown ${countdown}`);
  tick();
  assert.equal(cat.field946b,countdown-1);
 }

 hatchVisit(0);
 const pickup=oddballzCreatureBallPoint(cat.being,36);
 pointer.moveTo(pickup.x,pickup.y);pointer.rightDown();tick();
 assert.deepEqual([cat.held,cat.sm.state],[1,ODDBALLZ_STATE.dangling]);
 pointer.moveTo(shelf.rect.left+40,shelf.rect.top-80);tick();tick();
 assert.equal(crate.funnel,1);
 // The dangling creature releases after two consecutive right-up samples.
 pointer.rightUp();tick();
 assert.equal(cat.sm.state,ODDBALLZ_STATE.dangling);
 tick();
 assert.equal(cat.sm.state,ODDBALLZ_STATE.suckedIntoFunnel);
 for(let i=0;i<100&&!cat.inEgg;i++)tick();
 assert.deepEqual([cat.sm.state,cat.inEgg,cat.shown,crate.out],[ODDBALLZ_STATE.inEgg,1,0,[]]);
 const previousCountdown=cat.field946b;
 assert.ok(previousCountdown>0,'the previous visit left time on the counter');
 for(let i=0;i<3;i++){
  tick();
  assert.deepEqual([cat.active,cat.field946b],[0,previousCountdown]);
 }
 hatchVisit(previousCountdown,stroke);
});

test('throwing the compact Shelf sends its throw event and leaves the moving tray egg selectable',async()=>{
 const bundle=await openAuthoredBundle(authoredPlaypenBundle({shelfWidth:256}));
 const scene=await loadOddballzPlaypen(bundle);
 Object.assign(scene,await loadOddballzHatching(bundle,scene,1));
 const game=createOddballzPlaypen(scene,{width:700,height:300}),{world,pointer}=game;
 const {shelf,crate,cat}=world,tick=()=>game.update();
 const grip={x:shelf.rect.left+3,y:shelf.rect.top+2},originalLeft=shelf.rect.left;
 pointer.moveTo(grip.x,grip.y);tick();pointer.leftDown();tick();
 assert.deepEqual([shelf.held,world.held],[1,1]);
 pointer.moveTo(grip.x-150,grip.y);pointer.leftUp();tick();
 const releasedLeft=shelf.rect.left;
 assert.ok(shelf.speed>50&&releasedLeft<originalLeft);
 assert.deepEqual(cat.heard.filter(([kind,id])=>kind==='event'&&[2,3,4].includes(id)).map(([,id])=>id),[2,4]);
 game.draw();
 const cell=oddballzCrateRects(crate,world.place).slots[0];
 tick();
 const ahead=oddballzCrateRects(crate,world.place).slots[0];
 assert.ok(ahead.right<cell.left,'the visible egg is outside the next physics position');
 pointer.moveTo((cell.left+cell.right)>>1,(cell.top+cell.bottom)>>1);pointer.leftDown();tick();
 assert.deepEqual([world.egg.code,world.egg.held,shelf.held],['AA',1,0]);
 assert.deepEqual(crate.out,[{tray:1,slot:0}]);
 pointer.leftUp();tick();
});

test('the compact Incubator plays the refusal cue for an empty cell and when a second egg cannot come out',async()=>{
 const bundle=await openAuthoredBundle(authoredPlaypenBundle({shelfWidth:256,secondEgg:true,eggHandlingSounds:true}));
 const scene=await loadOddballzPlaypen(bundle);
 Object.assign(scene,await loadOddballzHatching(bundle,scene,1));
 const played=[],wave=Buffer.from(pcmWave({frames:80,level:85}));
 await captureBundleSamples(played)(scene,bundle);
 const refusals=()=>played.filter(({bytes})=>Buffer.from(bytes).equals(wave)).length;
 const game=createOddballzPlaypen(scene,{width:375,height:300}),{world,pointer}=game;
 const slots=oddballzCrateRects(world.crate,world.place).slots,tick=()=>game.update();
 const press=slot=>{
  const r=slots[slot];pointer.moveTo((r.left+r.right)>>1,(r.top+r.bottom)>>1);
  tick();pointer.leftDown();tick();
 };
 press(2);assert.equal(refusals(),1);assert.equal(world.held,0);
 pointer.leftUp();tick();
 press(0);assert.equal(refusals(),1);assert.equal(world.egg.held,1);
 pointer.moveTo(210,100);tick();tick();pointer.leftUp();tick();
 press(1);assert.equal(refusals(),2);assert.equal(world.held,0);
 assert.deepEqual(world.crate.out,[{tray:1,slot:0}]);
 pointer.leftUp();tick();
});

test('holding right on the compact Shelf shows Help and the selected egg name',async()=>{
 const bundle=await openAuthoredBundle(authoredPlaypenBundle({shelfWidth:256,infoButtons:true,popupHelp:true}));
 const scene=await loadOddballzPlaypen(bundle);
 Object.assign(scene,await loadOddballzHatching(bundle,scene,1));
 scene.popupStrings=await loadOddballzPopupStrings(bundle);
 const painted=[];
 scene.textPlatform={measurePopupText:text=>({width:5*text.length,height:10}),systemColorIndex:id=>id,
  drawText:(_surface,text)=>painted.push(text)};
 const game=createOddballzPlaypen(scene,{width:375,height:300}),{world,pointer}=game;
 bindOddballzShelfHelp(world,()=>{});
 game.draw();
 const sample=rect=>{pointer.moveTo(rect.left+1,rect.top+1);game.update();game.draw();};
 pointer.rightDown();
 sample(world.shelf.staticButtons.entries[0].rect);
 sample(world.shelf.paintedTray.slots[0]);
 sample(world.shelf.paintedTray.slots[1]);
 assert.deepEqual(painted,['Shelf Help','Alder','Collect an egg']);
 pointer.rightUp();game.update();game.draw();
 assert.equal(world.shelfPopup.shown,0);
});

test('compact Shelf help follows the Light Switch between its lit and dark positions',async()=>{
 const bundle=await openAuthoredBundle(authoredPlaypenBundle({shelfWidth:256,switchFrames:true,popupHelp:true}));
 const scene=await loadOddballzPlaypen(bundle);
 Object.assign(scene,await loadOddballzHatching(bundle,scene,1));
 enableAuthoredBrain(scene,[]);
 scene.popupStrings=await loadOddballzPopupStrings(bundle);
 const labels=[];
 scene.textPlatform={measurePopupText:text=>({width:text.length*5,height:10}),systemColorIndex:id=>id,
  drawText:(_surface,text)=>labels.push(text)};
 const game=createOddballzPlaypen(scene,{width:700,height:300}),{world,pointer}=game;
 const lit=authoredShelfFrameRect(world,'SwchA'),dark=authoredShelfFrameRect(world,'SwchB');
 const move=r=>pointer.moveTo(r.left+1,r.top+1),tick=()=>{game.update();game.draw();};
 function click(r){move(r);tick();pointer.leftDown();tick();pointer.leftUp();tick();}
 function hover(r){
  move(r);tick();pointer.rightDown();labels.length=0;tick();
  const result=labels.slice();pointer.rightUp();tick();return result;
 }
 game.draw();assert.ok(world.lightSwitch,'the player can operate the physical Light Switch');
 assert.deepEqual(hover(lit),['Light Switch']);click(lit);assert.equal(world.lightsOn,false);
 assert.deepEqual(hover(lit),[]);assert.deepEqual(hover(dark),['Light Switch']);
 click(dark);assert.equal(world.lightsOn,true);assert.deepEqual(hover(lit),['Light Switch']);
});

test('moving the compact Shelf in darkness moves its Help button with it',async()=>{
 const bundle=await openAuthoredBundle(authoredPlaypenBundle({shelfWidth:256,switchFrames:true,infoButtons:true}));
 const scene=await loadOddballzPlaypen(bundle);
 Object.assign(scene,await loadOddballzHatching(bundle,scene,1));enableAuthoredBrain(scene,[]);
 const game=createOddballzPlaypen(scene,{width:700,height:300}),{world,pointer}=game;
 let opens=0;const dispatch=bindOddballzShelfHelp(world,()=>opens++);
 const tick=()=>{game.update();game.draw();};
 function click(r){pointer.moveTo(r.left+1,r.top+1);tick();pointer.leftDown();tick();pointer.leftUp();tick();dispatch();}
 game.draw();const oldHelp={...world.shelf.staticButtons.entries[0].rect};
 click(authoredShelfFrameRect(world,'SwchA'));assert.equal(world.lightsOn,false);
 const grip={x:world.shelf.rect.left+3,y:world.shelf.rect.top+2};
 pointer.moveTo(grip.x,grip.y);tick();pointer.leftDown();tick();assert.equal(world.shelf.held,1);
 pointer.moveTo(grip.x-120,grip.y);tick();tick();pointer.leftUp();tick();
 const newHelp=authoredShelfFrameRect(world,'Shlf_Button0A');
 assert.ok(newHelp.right<oldHelp.left);
 click(oldHelp);assert.equal(opens,0);
 click(newHelp);assert.equal(opens,1);assert.equal(world.lightsOn,false);
});

test('the compact Shelf opens Help and Egg Info for the egg outside its tray',async()=>{
 const bundle=await openAuthoredBundle(authoredPlaypenBundle({shelfWidth:256,infoButtons:true}));
 const scene=await loadOddballzPlaypen(bundle);
 Object.assign(scene,await loadOddballzHatching(bundle,scene,1),{eggInfoAvailable:true});
 const played=[];await captureBundleSamples(played)(scene,bundle);
 const game=createOddballzPlaypen(scene,{width:375,height:300}),{world,pointer}=game;
 let opened=0;
 const help=bindOddballzShelfHelp(world,()=>opened++);
 game.draw();
 const click=r=>{
  pointer.moveTo((r.left+r.right)>>1,(r.top+r.bottom)>>1);game.update();
  pointer.leftDown();game.update();pointer.leftUp();game.update();
 };
 const {entries}=world.shelf.staticButtons;
 const helpRect=entries[0].rect;
 pointer.moveTo(helpRect.left+1,helpRect.top+1);game.update();pointer.leftDown();game.update();
 pointer.moveTo(helpRect.right+10,helpRect.bottom+10);game.update();pointer.leftUp();game.update();
 const buttonSamples=()=>played.filter(({category,bytes})=>category==='effects'&&[122,123].includes(bytes[44]));
 assert.equal(buttonSamples().length,0);assert.equal(world.shell.field4,0);
 click(entries[0].rect);help();assert.equal(opened,1);
 click(entries[1].rect);
 assert.deepEqual([world.shell.field4,world.shell.field20c,world.shell.field20e],[15,-1,-1]);
 world.shell.field4=0;
 const egg=oddballzCrateRects(world.crate,world.place).slots[0];
 pointer.moveTo((egg.left+egg.right)>>1,(egg.top+egg.bottom)>>1);game.update();
 pointer.leftDown();game.update();pointer.moveTo(210,100);game.update();game.update();pointer.leftUp();game.update();
 assert.deepEqual(world.crate.out,[{tray:1,slot:0}]);
 click(entries[1].rect);
 assert.deepEqual([world.shell.field4,world.shell.field20c,world.shell.field20e],[15,0,0]);
 assert.deepEqual(world.cat.heard.filter(([kind,id])=>kind==='event'&&(id===10||id===11)).map(([,id])=>id),[10,11,11]);
 const samples=buttonSamples(),choices=[122,123].map(level=>pcmWave({frames:80,level}));
 assert.equal(samples.length,3);
 for(const {bytes} of samples)assert.ok(choices.some(wave=>Buffer.from(bytes).equals(wave)));
});

function assertShelfControlSounds(played,levels){
 const waves=played.filter(({category,bytes})=>category==='effects'&&[119,120,121].includes(bytes[44]));
 assert.deepEqual(waves.map(({bytes})=>Buffer.from(bytes)),levels.map(level=>Buffer.from(pcmWave({frames:80,level}))));
}

test('a compact floor egg returns to its own slot after the player turns to another tray',async()=>{
 const bundle=await openAuthoredBundle(authoredPlaypenBundle({shelfWidth:256,trayArrows:true}));
 const scene=await loadOddballzPlaypen(bundle);
 Object.assign(scene,await loadOddballzHatching(bundle,scene,1));enableAuthoredBrain(scene,[]);
 const game=createOddballzPlaypen(scene,{width:700,height:300}),{world,pointer}=game;
 const {crate,egg,shelf}=world,slot=oddballzCrateRects(crate,world.place).slots[0];
 const tick=()=>{game.update();game.draw();};
 function press(r){pointer.moveTo(r.left+2,r.top+2);tick();pointer.leftDown();tick();}
 function turn(index){press(shelf.staticButtons.entries[index].rect);pointer.leftUp();tick();}
 const slotPixel=()=>game.draw().surface.pixels[(slot.top+2)*700+slot.left+2];
 for(const returnByFunnel of [false,true]){
  // Local 84 can hatch a floor egg on its own while the hand turns the tray.
  // Keep this creature above the native fear threshold for both return routes.
  world.cat.fear=100;
  assert.equal(slotPixel(),71);press(slot);assert.deepEqual([egg.code,egg.held],['AA',1]);
  pointer.moveTo(80,100);tick();tick();pointer.leftUp();tick();
  turn(11);assert.equal(crate.tray,2);assert.deepEqual(crate.out,[{tray:1,slot:0}]);
  assert.deepEqual([egg.holder,egg.takeable,egg.falling,world.held,world.cat.sm.state],[null,1,0,0,84],
   'the unhatched floor egg remains available while the player turns the tray');
  pointer.moveTo(egg.middle.x,egg.middle.y);pointer.rightDown();tick();assert.equal(egg.held,1);
  if(returnByFunnel)pointer.moveTo(oddballzFunnelX(shelf.rect),shelf.rect.top-70);
  else pointer.moveTo(slot.left+2,slot.top+2);
  tick();tick();pointer.rightUp();tick();
  if(returnByFunnel){
   assert.deepEqual([egg.falling,crate.tray],[1,1]);
   for(let n=0;n<40&&egg.falling;n++)tick();
  }else{
   assert.equal(crate.tray,2);assert.equal(slotPixel(),23);
   turn(10);
  }
  assert.deepEqual([egg.holder===shelf,crate.tray,crate.out,slotPixel()],[true,1,[],71]);
 }
});

test('turning back from an empty compact tray allows pickup only after the egg has been painted',async()=>{
 const bundle=await openAuthoredBundle(authoredPlaypenBundle({shelfWidth:256,trayArrows:true}));
 const scene=await loadOddballzPlaypen(bundle);
 Object.assign(scene,await loadOddballzHatching(bundle,scene,1));
 const played=[];await captureBundleSamples(played)(scene,bundle);
 const game=createOddballzPlaypen(scene,{width:375,height:300}),{world,pointer}=game;
 const slot=oddballzCrateRects(world.crate,world.place).slots[0],x=slot.left+2,y=slot.top+2;
 const slotPixel=()=>game.draw().surface.pixels[y*375+x];
 function turn(index){
  const r=world.shelf.staticButtons.entries[index].rect;
  pointer.moveTo(r.left+2,r.top+2);game.update();pointer.leftDown();game.update();pointer.leftUp();game.update();
 }
 assert.equal(slotPixel(),71);turn(11);
 assert.equal(world.crate.tray,2);assert.equal(slotPixel(),23);turn(10);
 assertShelfControlSounds(played,[121,121]);
 assert.equal(world.crate.tray,1);
 pointer.moveTo(x,y);game.update();pointer.leftDown();game.update();
 assert.equal(world.egg.held,0);assert.deepEqual(world.crate.out,[]);
 pointer.leftUp();game.update();
 assert.equal(slotPixel(),71);
 pointer.leftDown();game.update();
 assert.equal(world.egg.held,1);assert.equal(world.egg.code,'AA');assert.deepEqual(world.crate.out,[{tray:1,slot:0}]);
});

test('the compact Shelf window button enters full screen and follows Escape while pressed',async()=>{
 const bundle=await openAuthoredBundle(authoredPlaypenBundle({shelfWidth:256,sizeButton:true}));
 const scene=await loadOddballzPlaypen(bundle);
 Object.assign(scene,await loadOddballzHatching(bundle,scene,1));
 const played=[];await captureBundleSamples(played)(scene,bundle);
 const game=createOddballzPlaypen(scene,{width:375,height:300}),{world,pointer}=game;
 const doc=new EventTarget();
 doc.fullscreenEnabled=true;
 const change=element=>{doc.fullscreenElement=element;doc.dispatchEvent(new Event('fullscreenchange'));};
 doc.documentElement={async requestFullscreen(){change(doc.documentElement);}};
 doc.exitFullscreen=async()=>change(null);
 const dispatch=bindOddballzFullScreenCommand(world,doc);
 game.draw();
 const {entries,offsets}=world.shelf.staticButtons,r=entries[2].rect;
 pointer.moveTo((r.left+r.right)>>1,(r.top+r.bottom)>>1);game.update();
 const click=(pressed,released,command)=>{
  pointer.leftDown();game.update();assert.equal(offsets[2],pressed);
  pointer.leftUp();game.update();assert.deepEqual([offsets[2],world.shell.field4],[released,command]);
  dispatch();
 };
 click(1,2,9);assert.equal(doc.fullscreenElement,doc.documentElement);
 click(3,0,10);assert.equal(doc.fullscreenElement,null);
 click(1,2,9);pointer.leftDown();game.update();assert.equal(offsets[2],3);
 change(null);game.update();pointer.leftUp();game.update();
 assert.deepEqual([offsets[2],world.shell.fullScreen,world.shell.field4],[0,0,0]);
 assertShelfControlSounds(played,[119,120,119]);
 assert.deepEqual(world.cat.heard.filter(([kind,id])=>kind==='event'&&(id===7||id===8)).map(([,id])=>id),[7,8,7]);
});

test('the compact Incubator tab hides its eggs and reopens for pickup',async()=>{
 const bundle=await openAuthoredBundle(authoredPlaypenBundle({shelfWidth:256,crateTab:true}));
 const scene=await loadOddballzPlaypen(bundle);
 Object.assign(scene,await loadOddballzHatching(bundle,scene,1));
 const game=createOddballzPlaypen(scene,{width:700,height:300}),{world,pointer}=game;
 const click=r=>{
  pointer.moveTo((r.left+r.right)>>1,(r.top+r.bottom)>>1);game.update();
  pointer.leftDown();game.update();pointer.leftUp();game.update();
 };
 const {shelf,crate,cat}=world,cell=oddballzCrateRects(crate,world.place).slots[0];
 const eggPixel=()=>{
  const {surface}=game.draw();
  return surface.pixels[(cell.top+2)*surface.width+cell.left+2];
 };
 assert.equal(eggPixel(),71);
 const tab=shelf.staticButtons.entries[9];click(tab.rect);
 assert.deepEqual([shelf.field7f77,eggPixel()],[0,65]);
 const folded={...shelf.rect};
 assert.ok(folded.right-folded.left<scene.shelf.named('ShlfA').width);
 game.resize({width:folded.right,height:300});game.update();
 assert.deepEqual(shelf.rect,folded,'the displayed folded tray already fits the narrower stage');
 const displayed={x:folded.left,y:folded.top,width:folded.right-folded.left,height:folded.bottom-folded.top};
 assert.deepEqual(game.shelf,displayed);assert.deepEqual(game.draw().shelf,displayed);
 game.resize({width:700,height:300});game.update();
 click(cell);assert.deepEqual(crate.out,[]);
 click(tab.rect);
 assert.deepEqual([shelf.field7f77,eggPixel()],[1,71]);
 pointer.moveTo(cell.left+2,cell.top+2);game.update();pointer.leftDown();game.update();
 assert.deepEqual([world.egg.code,world.egg.held,crate.out.length],['AA',1,1]);
 assert.deepEqual(cat.heard.filter(([kind,id])=>kind==='event'&&(id===5||id===6)).map(([,id])=>id),[5,6]);
});

test('folding the compact Shelf hides its toys and restores the previous Incubator position',async()=>{
 const bundle=await openAuthoredBundle(authoredPlaypenBundle({shelfWidth:256,shelfTab:true,crateTab:true}));
 const scene=await loadOddballzPlaypen(bundle);
 Object.assign(scene,await loadOddballzHatching(bundle,scene,1));
 const played=[];await captureBundleSamples(played)(scene,bundle);
 const game=createOddballzPlaypen(scene,{width:375,height:300}),{world,pointer}=game;
 const {shelf,cat}=world,cell=oddballzCrateRects(world.crate,world.place).slots[0];
 const toy={x:world.place.x+5,y:world.place.y+3}; // BallA, second toy in the Shelf strip.
 const pixels=()=>{
  const {surface}=game.draw(),at=(x,y)=>surface.pixels[y*surface.width+x];
  return [at(toy.x,toy.y),at(cell.left+2,cell.top+2)];
 };
 const click=entry=>{
  const r=entry.rect;
  pointer.moveTo((r.left+r.right)>>1,(r.top+r.bottom)>>1);game.update();
  pointer.leftDown();game.update();pointer.leftUp();game.update();
 };
 const tabs=shelf.staticButtons.entries;
 assert.deepEqual(pixels(),[31,71]);
 click(tabs[6]);assert.deepEqual(pixels(),[67,67]);
 click(tabs[9]);assert.equal(shelf.field7f77,1,'the hidden Incubator tab cannot change the tray');
 click(tabs[6]);assert.deepEqual(pixels(),[31,71]);
 click(tabs[9]);assert.deepEqual(pixels(),[31,65]);
 click(tabs[6]);assert.deepEqual(pixels(),[67,67]);
 click(tabs[6]);assert.deepEqual(pixels(),[31,65]);
 click(tabs[9]);assert.deepEqual(pixels(),[31,71]);
 assert.deepEqual(cat.heard.filter(([kind,id])=>kind==='event'&&(id===5||id===6)).map(([,id])=>id),[5,6,5,5,6,6]);
 assertShelfControlSounds(played,[120,119,120,120,119,119]);
});

async function hatchAuthoredAlderForHandInput(t,{configureScene,toyCopies=false,width=375,dropX=210,oddLoveBreedName,sleepSchedule,whistleVoices,paintButtons,flavorViewer,dropperTool,seismoBall,gravitron,roboPogo,popBox,atomicBall,snoBlaster,transformer,forms,camera,liquiFood,locopop,switchFrames,tutorial,backgroundTile}={}){
 const bundle=await openAuthoredBundle(authoredPlaypenBundle({shelfWidth:256,oddLoveBreedName,sleepSchedule,whistleVoices,paintButtons,flavorViewer,dropperTool,seismoBall,gravitron,roboPogo,popBox,atomicBall,snoBlaster,transformer,forms,camera,liquiFood,locopop,switchFrames,tutorial,backgroundTile}));
 const scene=await loadOddballzPlaypen(bundle);
 Object.assign(scene,await loadOddballzHatching(bundle,scene,1));
 enableAuthoredFloorHatch(scene);
 await configureScene?.(scene,bundle);
 let elapsed=0;
 t.mock.method(performance,'now',()=>elapsed);
 const game=createOddballzPlaypen(scene,{width,height:300},{toyCopies,readLocalTime:()=>new Date(2026,10,2,12)});
 const {world,pointer}=game,{cat,crate}=world;
 const tick=()=>{elapsed+=30;game.update();};
 const slot=oddballzCrateRects(crate,world.place).slots[0];
 pointer.moveTo((slot.left+slot.right)>>1,(slot.top+slot.bottom)>>1);tick();
 pointer.leftDown();tick();
 assert.deepEqual([world.egg.held,world.shelf.held],[1,0],'the Incubator slot gives the hand its egg');
 pointer.moveTo(dropX,100);tick();tick();pointer.leftUp();tick();
 for(let n=0;n<100&&!cat.active;n++)tick();
 assert.deepEqual([cat.active,cat.out,cat.shown],[1,1,1],JSON.stringify({
  dropX,egg:world.egg.middle,held:world.egg.held,falling:world.egg.falling,shelf:world.shelf.rect,
  out:crate.out,global:cat.gs.state,local:cat.sm.state,events:cat.heard.slice(-8)
 }));
 return {game,world,pointer,cat,tick};
}

test('a compact hatchling keeps playing when the player changes the background and the next visit restores that tile',async t=>{
 const {indexedDB}=memoryOrigin(),storage=await openOddballzStorage({indexedDB}),writes=[];
 let assets;
 try{
  const {game,world,cat,tick}=await hatchAuthoredAlderForHandInput(t,{backgroundTile:true,configureScene(scene,bundle){
   assets=bundle;
   scene.writeToyOptions=changes=>{const write=storage.writeToyOptions(changes);writes.push(write);return write;};
  }});
  const node=()=>new EventTarget(),open=node(),cancel=node(),form=node(),range=node(),submit={};
  range.focus=range.setAttribute=()=>{};
  const dialog=Object.assign(node(),{open:false,show(){this.open=true;},close(){this.open=false;this.dispatchEvent(new Event('close'));},
   querySelector:selector=>selector==='form'?form:submit});
  let finishPreview;
  const ctx={createImageData:()=>({data:new Uint8ClampedArray(4)}),putImageData(){finishPreview();}};
  const nodes={'odd-general-dialog':dialog,'oddballz-general':open,'odd-general-cancel':cancel,'odd-general-tips-row':{},
   'odd-general-background':{},'odd-background-name':{},'odd-background-range':range,'odd-background-preview':{width:5,height:5,getContext:()=>ctx}};
  bindOddballzGeneralOptions({getElementById:id=>nodes[id]},world);
  const floor=()=>Array.from(game.draw().surface.pixels.subarray(0,2));
  assert.deepEqual(floor(),[5,5]);
  let ready=new Promise(resolve=>{finishPreview=resolve;});
  open.dispatchEvent(new Event('click'));assert.equal(dialog.open,true);await ready;
  ready=new Promise(resolve=>{finishPreview=resolve;});
  // The window has no OK: the background the slider moves to shows in the playpen as soon as its picture has loaded.
  range.value='0';range.dispatchEvent(new Event('input'));await ready;
  assert.deepEqual(floor(),[40,41]);
  dialog.close();tick(); // the caption's X keeps it
  assert.deepEqual(floor(),[40,41]);assert.equal(cat.active,1);assert.equal(world.crate.out.length,1);
  await Promise.all(writes);
  const fresh=await loadOddballzPlaypen(assets);
  fresh.creatureProfiles=await storage.readCreatureProfiles();
  assert.equal(fresh.creatureProfiles.toyOptions.get(46),'GARDEN.BMP');
  await restoreOddballzBackground(fresh,null);
  const next=createOddballzPlaypen(fresh,{width:375,height:300});
  assert.deepEqual(Array.from(next.draw().surface.pixels.subarray(0,2)),[40,41]);
 }finally{storage.close();}
});

test('a compact hatchling shows its own introduction and follow-up tip on the playpen',async t=>{
 const drawn=[];
 const {game,world,tick}=await hatchAuthoredAlderForHandInput(t,{width:700,tutorial:true,async configureScene(scene,bundle){
  [scene.tipStrings,scene.eggTipTables]=await Promise.all([loadOddballzTextTips(bundle),loadOddballzEggTipTables(bundle)]);
  scene.measureTextHeight=()=>16;
  scene.textPlatform={systemColorIndex:n=>n+20,drawText(surface,bytes,rect){
   drawn.push([Buffer.from(bytes).toString('ascii'),rect.bottom]);
  }};
 }});
 game.draw();
 assert.deepEqual(drawn.at(-1),['Meet Alder.',300]);
 for(let n=0;n<150&&world.textTips.field8077<=140;n++)tick();
 game.draw();
 assert.deepEqual(drawn.at(-1),['Try stroking Alder.',300]);
});

test('pressing the compact Flavorizer slot shows its on-screen instructions after hatching',async t=>{
 const drawn=[];
 const {game,world,pointer,tick}=await hatchAuthoredAlderForHandInput(t,{width:700,tutorial:true,async configureScene(scene,bundle){
  [scene.tipStrings,scene.eggTipTables]=await Promise.all([loadOddballzTextTips(bundle),loadOddballzEggTipTables(bundle)]);
  scene.measureTextHeight=()=>16;
  scene.textPlatform={systemColorIndex:n=>n,drawText:(_surface,bytes)=>drawn.push(Buffer.from(bytes).toString('ascii'))};
 }});
 game.draw();assert.equal(drawn.at(-1),'Meet Alder.');
 const slot=authoredShelfFrameRect(world,'DropA');
 pointer.moveTo(slot.left+1,slot.top+1);tick();
 pointer.leftDown();tick();game.draw();
 assert.equal(drawn.at(-1),'Hint '+0x2345);
 assert.equal(world.held,0);
 pointer.leftUp();tick();
});

test('the compact light switch darkens the Shelf and tells the hatchling when the player quickly turns it back on',async t=>{
 const played=[];
 const {game,world,cat,pointer,tick}=await hatchAuthoredAlderForHandInput(t,{width:700,switchFrames:true,configureScene:captureBundleSamples(played)});
 const lit=authoredShelfFrameRect(world,'SwchA'),dark=authoredShelfFrameRect(world,'SwchB');
 const pixel=r=>{const {surface}=game.draw();return surface.pixels[(r.top+1)*surface.width+r.left+1];};
 function click(r){
  pointer.moveTo(r.left+1,r.top+1);tick();pointer.leftDown();tick();pointer.leftUp();tick();
 }
 const start=cat.heard.length;
 assert.equal(pixel(lit),45);click(lit);
 assert.equal(world.lightsOn,false);assert.equal(pixel(lit),world.scene.colours.lookup[0]);assert.equal(pixel(dark),65);
 click(dark);
 assert.equal(world.lightsOn,true);assert.equal(pixel(lit),45);
 click(lit);assert.equal(world.lightsOn,false);assert.equal(pixel(dark),65);
 for(let n=0;n<29;n++)tick();
 click(dark);assert.equal(world.lightsOn,true);
 const events=cat.heard.slice(start).filter(([kind,id])=>kind==='event'&&[161,162,163].includes(id));
 assert.deepEqual(events.map(([,id])=>id),[162,163,162,161]);
 const sounds=played.filter(({bytes,category})=>category==='effects'&&[117,118].includes(bytes[44]));
 assert.deepEqual(sounds.map(({bytes})=>Buffer.from(bytes)),[117,118,117,118].map(level=>Buffer.from(pcmWave({frames:80,level}))));
});

function captureBundleSamples(played){
 return async(scene,bundle)=>{
  bindOddballzShelfWaves(scene,await loadOddballzShelfWaves(bundle),()=>({
   running:true,playWave:()=>1,samplesPlaying:()=>0,stopAllSamples(){},
   startSample(sample){played.push(sample);return 1;}
  }));
 };
}

test('dropping the compact Pop Box plays the selected tune and returning it resets the box',async t=>{
 const played=[];
 const {game,world,cat,pointer,tick}=await hatchAuthoredAlderForHandInput(t,{width:700,popBox:true,async configureScene(scene,bundle){
  for(const event of [116,117])authoredHandResponse(event,250)(scene);
  authoredHandResponse(118,181)(scene);
  await captureBundleSamples(played)(scene,bundle);
 }});
 game.draw();
 const box=world.jack,start=cat.heard.length;
 const actions=cat.being.sprite.trace=[];
 pointer.moveTo(box.middle.x,box.middle.y);tick();pointer.leftDown();tick();
 assert.equal(box.held,1);
 pointer.moveTo(pointer.x+390-box.middle.x,pointer.y+140-box.middle.y);tick();tick();
 pointer.leftUp();tick();tick();
 assert.equal(box.holder,null);assert.equal(box.field7fc7,1);assert.ok(box.field7fc9>0);
 const slotNumber=box.field7fcb+1;
 for(let n=0;n<4&&cat.field9273!==250;n++)tick();
 assert.deepEqual([cat.gs.state,cat.sm.state,cat.field9273],[26,79,250]);
 assert.ok(actions.some(([verb,id])=>verb==='play'&&id===0x3c2),'the hatchling sings along to the box');
 assert.equal(world.shell.popBoxTunes[box.field7fcb].filename,'\\songs\\JB_TUNE'+slotNumber+'.WAV');
 const music=played.find(sample=>sample.category==='music');
 assert.ok(music,'the mixer receives a song');
 assert.deepEqual([...music.bytes],[...pcmWave({frames:80,level:slotNumber+2})],'the recorded bytes are the selected installed song');
 game.draw();
 pointer.moveTo(box.middle.x,box.middle.y);tick();pointer.leftDown();tick();
 assert.equal(box.held,1);
 const slot=authoredShelfFrameRect(world,'BallA');
 pointer.moveTo(slot.left+1,slot.top+1);tick();pointer.leftUp();tick();
 assert.equal(box.holder,world.shelf);assert.equal(box.field7fc7,0);
 assert.equal(world.jackHead.holder,world.limboSprite);
 const events=cat.heard.slice(start).filter(([kind])=>kind==='event').map(([,id])=>id);
 assert.ok(events.includes(109)&&(events.includes(116)||events.includes(117))&&events.includes(118)&&events.includes(110));
});

test('clicking the compact Pop Box opens its controls, plays the chosen recording and closes them on return',async t=>{
 const played=[],page=panelPage(),settled=()=>new Promise(resolve=>setImmediate(resolve));
 const {game,world,cat,pointer,tick}=await hatchAuthoredAlderForHandInput(t,{width:700,popBox:true,configureScene:captureBundleSamples(played)});
 const box=world.jack;
 const panel=bindOddballzPopBoxJukebox(page.doc,world,key=>key,{sound:{snapshot:()=>({musicVolume:100})}});
 function grab(){
  game.draw();pointer.moveTo(box.middle.x,box.middle.y);tick();pointer.leftDown();tick();
  assert.equal(box.held,1);
 }
 grab();pointer.moveTo(pointer.x+390-box.middle.x,pointer.y+140-box.middle.y);tick();tick();pointer.leftUp();tick();
 await settled();assert.equal(box.holder,null);assert.equal(page.panel(),undefined);
 grab();pointer.leftUp();tick();await settled();
 assert.ok(page.panel());assert.equal(panel.box(),box);
 assert.equal(page.rows().length,world.shell.popBoxTunes.length);
 const index=(box.field7fcb+1)%page.rows().length;
 assert.notEqual(index,box.field7fcb);
 const before=played.length;
 page.list().fire('click',{target:page.rows()[index]});await settled();tick();
 assert.deepEqual([box.field7fcb,box.field7fc7],[index,1]);
 const song=played.slice(before).findLast(sample=>sample.category==='music');
 assert.ok(song);assert.deepEqual([...song.bytes],[...pcmWave({frames:80,level:index+3})]);
 const events=cat.heard.length;
 page.controls().find(button=>button.dataset.jukeboxControl==='pause').fire('click');await settled();tick();
 assert.equal(box.field7fc7,0);assert.ok(cat.heard.slice(events).some(([verb,id])=>verb==='event'&&id===118));
 grab();
 const slot=authoredShelfFrameRect(world,'BallA');pointer.moveTo(slot.left+1,slot.top+1);tick();pointer.leftUp();tick();
 assert.equal(box.holder,world.shelf);await page.poll();assert.equal(page.panel(),undefined);
});

test('two compact Transformer shots open the Pop Box and start a new tune before Snow retracts its head',async t=>{
 const played=[];
 const {game,world,cat,pointer,tick}=await hatchAuthoredAlderForHandInput(t,{width:700,popBox:true,transformer:true,snoBlaster:true,configureScene:captureBundleSamples(played)});
 const {jack:box,raygun:gun,rayBullet:beam,jackHead:head}=world;
 function take(toy){
  game.draw();pointer.moveTo(toy.holder===world.shelf?toy.middle.x:toy.clampRect.left+2,toy.middle.y);tick();
  pointer.leftDown();tick();assert.equal(toy.held,1);
 }
 function releaseAt(toy,x,y){
  for(let i=0;i<3;i++){pointer.moveTo(pointer.x+x-toy.middle.x,pointer.y+y-toy.middle.y);tick();}
  pointer.leftUp();tick();
 }
 function shoot(){
  const before=cat.heard.length;
  take(gun);releaseAt(gun,box.middle.x+95,box.middle.y-15);
  for(let i=0;i<32&&!cat.heard.slice(before).some(([kind,id])=>kind==='event'&&id===66);i++)tick();
  assert.equal(beam.contacts.indexOf(1),20,'the first beam contact is the loose box');
  assert.equal(beam.holder,world.limboSprite);
 }
 take(box);releaseAt(box,380,195);
 assert.equal(head.holder,world.limboSprite);assert.equal(box.field7fc7,1);
 const initialSong=box.field7fcb;
 shoot();
 for(let i=0;i<12&&!box.field7fd3;i++)tick();
 assert.equal(box.field7fc7,0);assert.equal(head.holder,null);
 assert.ok(cat.heard.some(([kind,id])=>kind==='event'&&id===119));
 assert.ok(played.some(({bytes,category})=>category==='effects'&&Buffer.from(bytes).equals(pcmWave({frames:80,level:11}))));
 for(let i=0;i<48&&box.speed>0;i++)tick();
 played.length=0;shoot();tick();
 assert.equal(box.field7fc7,1);assert.equal(head.holder,null);
 assert.equal(box.field7fcb,(initialSong+1)%4);
 const song=played.find(sample=>sample.category==='music');assert.ok(song);
 assert.deepEqual(Buffer.from(song.bytes),Buffer.from(pcmWave({frames:80,level:box.field7fcb+3})));
 // Leave the firing lane clear, then shoot Snow through the box while its new tune is playing.
 take(gun);
 const home=authoredShelfFrameRect(world,'BallA');
 pointer.moveTo(home.left+1,home.top+1);tick();pointer.leftUp();tick();
 assert.equal(gun.holder,world.shelf);
 for(let i=0;i<48&&box.speed>0;i++)tick();
 const {fire,snow}=world;
 take(fire);played.length=0;
 releaseAt(fire,box.middle.x+80,box.middle.y+12);
 for(let i=0;i<24&&!snow.contacts?.[20];i++)tick();
 assert.equal(snow.contacts?.indexOf(1),20,'Snow hits the open box');
 assert.deepEqual([box.field7fc7,box.field7fc9,box.field7fcf,box.field7fd3],[0,0,1,0]);
 assert.equal(head.holder,world.limboSprite);assert.equal(head.shown,0);
 assert.ok(box.speed>0,'the impact scatters the box');
 const impacts=played.filter(({category,bytes})=>category==='effects'&&[81,12,82].includes(bytes[44]));
 assert.deepEqual(impacts.map(({bytes})=>Buffer.from(bytes)),[81,12,82].map(level=>Buffer.from(pcmWave({frames:80,level}))));
});

test('the compact Pop Box plays its closing recording when a second short tune ends with the head out',async t=>{
 const played=[];
 const {game,world,cat,pointer,tick}=await hatchAuthoredAlderForHandInput(t,{width:700,popBox:true,configureScene:captureBundleSamples(played)});
 await world.writeToyOption(107,0);
 const box=world.jack,head=world.jackHead;
 const heard=level=>played.filter(({bytes,category})=>category==='effects'&&Buffer.from(bytes).equals(pcmWave({frames:80,level}))).length;
 function take(){
  game.draw();pointer.moveTo(box.middle.x,box.middle.y);tick();pointer.leftDown();tick();assert.equal(box.held,1);
 }
 function dropAt(x){
  pointer.moveTo(pointer.x+x-box.middle.x,pointer.y+190-box.middle.y);tick();tick();pointer.leftUp();tick();
  assert.equal(box.held,0);assert.equal(box.field7fc7,1);
 }
 take();dropAt(450);
 for(let i=0;i<125&&box.field7fc7;i++)tick();
 assert.equal(box.field7fc7,0);
 // A first expiry either opens the lid or arms it for the next pickup.
 if(box.field7fcf)take();
 for(let i=0;i<12&&!box.field7fd3;i++)tick();
 assert.equal(head.holder,null);assert.equal(box.field7fd3,1);assert.equal(heard(11),1);
 if(!box.held)take();
 dropAt(490);
 const start=cat.heard.length;
 for(let i=0;i<105&&box.field7fc7&&box.field7fc9<100;i++)tick();
 assert.equal(box.field7fc9,100);assert.equal(heard(131),0);
 tick();
 assert.deepEqual([box.field7fc7,box.field7fc9,box.field7fd3],[0,0,1]);
 assert.equal(heard(131),1);assert.ok(cat.heard.slice(start).some(([kind,id])=>kind==='event'&&id===118));
});

test('the compact Flavorizer paints the Locopop and Restore Original Colors resets its model and Shelf picture',async t=>{
 const {game,world,pointer,tick}=await hatchAuthoredAlderForHandInput(t,{width:700,locopop:true,paintButtons:true,dropperTool:true});
 const buttons=new Map(['colors','everything','oddball','grubz','tube','lollipop'].map(id=>['odd-restore-'+id,new EventTarget()]));
 let redraws=0;
 bindOddballzRestoreColors({getElementById:id=>buttons.get(id)},world,()=>{redraws++;game.draw();});
 assert.equal(buttons.get('odd-restore-lollipop').hidden,false);
 assert.equal(buttons.get('odd-restore-everything').hidden,false);
 assert.equal(buttons.get('odd-restore-grubz').hidden,true);assert.equal(buttons.get('odd-restore-tube').hidden,true);
 const candy=world.lollipop,tool=world.dropper;
 const original=candy.model.colours[6];
 function checkCandy(selector){
  const picture=game.draw().surface,slot=authoredShelfFrameRect(world,'LPopA');
  assert.equal(candy.field7f71,selector+1);
  assert.equal(candy.model.colours[6],original+10*(selector-7));
  assert.equal(picture.pixels[slot.top*picture.width+slot.left],world.scene.colours.index(12+10*selector));
 }
 checkCandy(7);
 const next=world.shelf.staticButtons.entries[8].rect;
 pointer.moveTo(next.left+1,next.top+1);tick();pointer.leftDown();tick();pointer.leftUp();tick();
 assert.equal(world.shell.field404,8);checkCandy(7);
 const home=authoredShelfFrameRect(world,'DropA');
 pointer.moveTo(home.left+2,home.top+1);tick();pointer.leftDown();tick();assert.equal(tool.held,1);
 for(const id of ['lollipop','everything']){
  for(let n=0;n<20&&candy.field7f71!==9;n++){
   pointer.moveTo(pointer.x+candy.middle.x-tool.middle.x,pointer.y+candy.middle.y-16-tool.middle.y);tick();
  }
  checkCandy(8);
  buttons.get('odd-restore-'+id).dispatchEvent(new Event('click'));
  checkCandy(7);
  assert.equal(world.shell.field404,8);
 }
 assert.equal(redraws,2);
});

test('Auto-feed opens the compact Liqui-Food dispenser for the hatchling while the hand stays away',async t=>{
 const played=[],writes=[];
 const {game,world,tick}=await hatchAuthoredAlderForHandInput(t,{width:700,liquiFood:true,paintButtons:true,async configureScene(scene,bundle){
  await captureBundleSamples(played)(scene,bundle);
  scene.writeToyOptions=rows=>writes.push([...rows]);
 }});
 const open=new EventTarget(),form=new EventTarget(),feed=Object.assign(new EventTarget(),{focus(){}}),cancel=new EventTarget();
 const dialog={querySelector:()=>form,show(){this.open=true;},close(){this.open=false;}};
 const nodes={'oddballz-general':open,'odd-general-dialog':dialog,'odd-general-feed':feed,'odd-general-feed-row':{hidden:true},
  'odd-general-tips-row':{},'odd-general-cancel':cancel};
 bindOddballzGeneralOptions({getElementById:id=>nodes[id]},world);
 const slot=authoredShelfFrameRect(world,'BarsA'),x=slot.right+5,y=slot.top;
 const edge=()=>{const {surface}=game.draw();return surface.pixels[y*surface.width+x];};
 const closed=edge();
 played.length=0;writes.length=0;
 assert.equal(nodes['odd-general-feed-row'].hidden,false);
 // The box applies as it is changed; Enter (the form's submit) closes the window and keeps it.
 const toggle=value=>{
  open.dispatchEvent(new Event('click'));assert.equal(dialog.open,true);
  feed.checked=value;feed.dispatchEvent(new Event('change'));form.dispatchEvent(new Event('submit',{cancelable:true}));
 };
 toggle(true);
 for(let n=1;n<=6;n++){tick();assert.equal(world.shelf.field8265,n);assert.equal(world.shell.field43c,1);}
 assert.equal(edge(),world.scene.colours.index(112));assert.notEqual(edge(),closed);
 toggle(false);tick();assert.equal(world.shelf.field8265,5);assert.equal(world.shell.field43c,0);
 assert.equal(edge(),closed);
 const iris=played.filter(({bytes})=>[56,57].includes(bytes[44])).map(({bytes})=>bytes[44]);
 assert.deepEqual(iris,[56,57]);assert.deepEqual(writes,[[[48,1]],[[48,0]]]);
});

test('the compact Liqui-Food dispenser stays open while its tube is out and a spare is offered',async t=>{
 const {game,world,pointer,tick}=await hatchAuthoredAlderForHandInput(t,{width:700,liquiFood:true,toyCopies:true});
 const {shelf,slimeFood:tube}=world,slot=authoredShelfFrameRect(world,'BarsA');
 const step=()=>{tick();game.draw();};
 game.draw();pointer.moveTo(tube.middle.x,tube.middle.y);step();pointer.leftDown();step();
 assert.equal(tube.held,1);pointer.moveTo(60,70);step();
 for(let n=0;n<32;n++)step();
 assert.equal(tube.holder,null);assert.equal(shelf.paintedTray.homeToys[7],1);
 assert.deepEqual([world.shell.field43a,world.shell.field43c,shelf.field8265],[0,1,6]);
 pointer.moveTo(slot.left+5,slot.top+5);step();pointer.leftUp();step();
 assert.equal(tube.holder,shelf);
 pointer.moveTo(60,70);for(let n=0;n<8;n++)step();
 assert.deepEqual([world.shell.field43c,shelf.field8265],[0,0]);
});

test('dropping compact Liqui-Food beside the hatchling offers food and the tube can return to the Shelf',async t=>{
 const played=[];
 const {game,world,cat,pointer,tick}=await hatchAuthoredAlderForHandInput(t,{width:700,liquiFood:true,paintButtons:true,configureScene:captureBundleSamples(played)});
 const tube=world.slimeFood,slot=authoredShelfFrameRect(world,'BarsA'),start=cat.heard.length;
 const shelfPixel=()=>{
  const {surface}=game.draw();
  return surface.pixels[slot.top*surface.width+slot.left];
 };
 assert.equal(shelfPixel(),world.scene.colours.index(112));
 pointer.moveTo(tube.middle.x,tube.middle.y);tick();pointer.leftDown();tick();
 assert.equal(tube.held,1);assert.equal(tube.field7f71,11);assert.equal(tube.field7f73,100);
 pointer.moveTo(pointer.x+cat.middle.x+30-tube.middle.x,pointer.y+cat.rect.top-12-tube.middle.y);tick();tick();
 pointer.leftUp();tick();
 assert.equal(tube.holder,null);assert.equal(tube.held,0);
 const events=()=>cat.heard.slice(start).filter(([kind])=>kind==='event').map(([,id])=>id);
 assert.ok(events().includes(45)&&events().includes(49),'taking the tube and offering food nearby are heard');
 const heard=level=>played.some(({category,bytes})=>category==='effects'&&Buffer.from(bytes).equals(pcmWave({frames:80,level})));
 assert.ok(heard(31)||heard(32),'one of the two pickup recordings played');
 assert.ok(heard(33)||heard(34),'one of the two drop recordings played');
 pointer.moveTo(tube.middle.x,tube.middle.y);tick();pointer.leftDown();tick();assert.equal(tube.held,1);
 pointer.moveTo(slot.left+5,slot.top+5);tick();pointer.leftUp();tick();
 assert.equal(tube.holder,world.shelf);assert.ok(events().includes(46));
 assert.equal(shelfPixel(),world.scene.colours.index(112));
});

test('the compact Shelf camera and Space photograph the hatchling with the installed shutter recording',async t=>{
 const played=[],shots=[];
 const {game,world,cat,pointer,tick}=await hatchAuthoredAlderForHandInput(t,{width:700,camera:true,configureScene:captureBundleSamples(played)});
 const take=()=>shots.push(captureOddballzPhoto(world)),dispatch=bindOddballzCameraCommand(world,{},s=>s,take);
 const doc=Object.assign(new EventTarget(),{getElementById:()=>null,querySelector:()=>null});doc.body=doc;
 const key=bindOddballzCameraKey(doc,new EventTarget(),world,take);
 game.draw();
 const start=cat.heard.length;
 const shutter=()=>played.filter(({category,bytes})=>category==='effects'&&Buffer.from(bytes).equals(pcmWave({frames:80,level:55}))).length;
 const events=()=>cat.heard.slice(start).filter(([kind,id])=>kind==='event'&&id===9).length;
 const button=world.shelf.staticButtons.entries[4].rect;
 pointer.moveTo(button.left+1,button.top+1);tick();pointer.leftDown();tick();dispatch();assert.equal(shots.length,0);
 pointer.leftUp();tick();dispatch();
 assert.deepEqual([shots.length,events(),shutter()],[1,1,1]);
 assert.ok(shots[0].pixels.some(pixel=>pixel!==world.scene.colours.index(245)),'the photo contains the hatchling');
 doc.dispatchEvent(Object.assign(new Event('keydown',{cancelable:true}),{key:' '}));
 key();
 assert.deepEqual([shots.length,events(),shutter()],[2,3,3]);
});

test('photographing a compact hatchling can camouflage its coat with the current playpen pattern',async t=>{
 const {game,world,cat,pointer,tick}=await hatchAuthoredAlderForHandInput(t,{width:700,camera:true,backgroundTile:true,async configureScene(scene){
  authoredHandResponse(9,172)(scene);
  scene.creatureProfiles={toyOptions:new Map([[46,'GARDEN.BMP']])};
  await restoreOddballzBackground(scene,null);
 }});
 for(let n=0;n<240&&cat.gs.state===28;n++)tick();
 const shots=[],take=()=>shots.push(captureOddballzPhoto(world));
 const dispatch=bindOddballzCameraCommand(world,{},key=>key,take);
 game.draw();const button=world.shelf.staticButtons.entries[4].rect;
 const click=()=>{
  pointer.moveTo(button.left+1,button.top+1);tick();pointer.leftDown();tick();pointer.leftUp();tick();dispatch();
 };
 click();
 assert.equal(shots.length,1);
 for(let n=0;n<4&&!cat.being.ballz.textureOverride;n++)tick();
 const coat=cat.being.ballz.textureOverride;
 assert.ok(coat,'the photograph selected the egg’s camouflage response');
 assert.deepEqual(Array.from(coat.pixels.subarray(0,4)),[40,41,40,41]);
 click();
 assert.equal(shots.length,2);
 const hasPattern=shot=>shot.pixels.some(pixel=>pixel===40||pixel===41);
 assert.equal(hasPattern(shots[0]),false);
 assert.equal(hasPattern(shots[1]),true,'the second portrait shows the playpen pattern on the creature');
});

test('a compact Transformer ray changes the hatched creature to the model selected by its Farminator switches',async t=>{
 const played=[];
 const {game,world,cat,pointer,tick}=await hatchAuthoredAlderForHandInput(t,{width:700,transformer:true,forms:true,async configureScene(scene,bundle){
  authoredHandResponse(64,154)(scene);
  await captureBundleSamples(played)(scene,bundle);
 }});
 assert.ok(await world.shelfSound.loadEggVoice('AA'));
 for(let n=0;n<240&&cat.gs.state===28;n++)tick();
 assert.notEqual(cat.gs.state,28);
 const gun=world.raygun,body=cat.being,original=body.model.colours[0],start=cat.heard.length;
 assert.deepEqual([...cat.farminatorSwitches],[28,28,28,28,28]);
 for(let attempt=0;attempt<6&&cat.field920d===-1;attempt++){
  game.draw();
  const grip=gun.holder===world.shelf?gun.middle:{x:gun.clampRect.left+2,y:gun.middle.y};
  pointer.moveTo(grip.x,grip.y);tick();pointer.leftDown();tick();
  assert.equal(gun.held,1);
  for(let n=0;n<3;n++){
   pointer.moveTo(pointer.x+cat.middle.x+95-gun.middle.x,pointer.y+cat.middle.y-15-gun.middle.y);tick();
  }
  pointer.leftUp();tick();
  for(let n=0;n<30&&cat.field920d===-1;n++)tick();
 }
 assert.ok(cat.heard.slice(start).some(([kind,id])=>kind==='event'&&id===64),'the ray hit the creature');
 assert.equal(cat.field920d,9227);
 assert.equal(cat.being,body);assert.notEqual(body.model.colours[0],original);
 assert.equal(body.model.colours[0],188);
 assert.equal(world.scene.resolveTransformation('AA',9227).stem,'COW');
 const voice=pcmWave({frames:80,level:68});
 const heardCow=()=>played.some(({bytes,category})=>category==='pets'&&Buffer.from(bytes).equals(voice));
 for(let n=0;n<12&&!heardCow();n++)tick();
 assert.ok(heardCow(),'the transformed creature plays the Cow recording from its egg voice');
});

test('a compact Transformer shot launches a resting Atomic Ball and flashes its Quark at the contact',async t=>{
 const played=[];
 const {game,world,cat,pointer,tick}=await hatchAuthoredAlderForHandInput(t,{width:700,atomicBall:true,transformer:true,configureScene:captureBundleSamples(played)});
 const {atomicBall:ball,quark,raygun:gun,rayBullet:beam}=world;
 function place(toy,x,y){
  game.draw();pointer.moveTo(toy.middle.x,toy.middle.y);tick();pointer.leftDown();tick();assert.equal(toy.held,1);
  for(let i=0;i<3;i++){pointer.moveTo(pointer.x+x-toy.middle.x,pointer.y+y-toy.middle.y);tick();}
  pointer.leftUp();tick();assert.equal(toy.held,0);
 }
 place(ball,400,170);
 for(let i=0;i<8&&quark.holder===null;i++)tick();
 assert.equal(ball.speed,0);assert.equal(quark.holder,world.limboSprite);
 const origin={...ball.middle},start=cat.heard.length;played.length=0;
 place(gun,origin.x+95,origin.y-15);
 for(let i=0;i<20&&!beam.contacts[19];i++)tick();
 assert.equal(beam.contacts.indexOf(1),19);assert.equal(beam.holder,world.limboSprite);
 assert.equal(quark.holder,null);assert.equal(quark.shown,1);
 assert.ok(ball.speed>=90&&ball.speed<=101,'the beam gives the resting ball its 100-unit impulse');
 assert.ok(cat.heard.slice(start).some(([kind,id])=>kind==='event'&&id===66));
 assert.ok(played.some(({category,bytes})=>category==='effects'&&Buffer.from(bytes).equals(pcmWave({frames:80,level:74}))));
 tick();
 assert.ok(Math.hypot(ball.middle.x-origin.x,ball.middle.y-origin.y)>50,'the ball travels away from the flash');
 for(let i=0;i<8&&quark.holder===null;i++)tick();
 assert.equal(quark.holder,world.limboSprite);
});

test('throwing the compact Atomic Ball against a wall flashes its Quark and plays the impact recording',async t=>{
 const played=[];
 const {game,world,cat,pointer,tick}=await hatchAuthoredAlderForHandInput(t,{width:700,atomicBall:true,configureScene:captureBundleSamples(played)});
 game.draw();const {atomicBall:ball,quark}=world,start=cat.heard.length;
 assert.equal(quark.holder,world.limboSprite);
 pointer.moveTo(ball.middle.x,ball.middle.y);tick();pointer.leftDown();tick();assert.equal(ball.held,1);
 pointer.moveTo(650,210);tick();tick();pointer.moveTo(658,210);pointer.leftUp();tick();
 assert.equal(ball.held,0);assert.ok(ball.speed>0);
 const before=ball.middle.x;let highest=before;
 for(let n=0;n<40&&quark.holder!==null;n++){tick();highest=Math.max(highest,ball.middle.x);}
 assert.ok(highest>before);assert.equal(quark.holder,null);assert.equal(quark.shown,1);
 assert.ok(Math.cos(ball.angle)<0,'the ball reversed its horizontal direction');
 const burst=game.draw().surface,frame=quark.player.strip.frames[quark.player.current];
 const y=Math.max(0,quark.rect.top+1)*burst.width;
 assert.ok(burst.pixels.subarray(y+Math.max(0,quark.rect.left),y+Math.min(burst.width,quark.rect.right)).includes(frame.pixels[0]));
 for(let n=0;n<8&&quark.holder===null;n++)tick();
 assert.equal(quark.holder,world.limboSprite);
 const events=cat.heard.slice(start).filter(([kind])=>kind==='event').map(([,id])=>id);
 assert.ok(events.includes(99)&&events.includes(102));
 assert.ok(played.some(({bytes,category})=>category==='effects'&&Buffer.from(bytes).equals(pcmWave({frames:80,level:74}))));
});

test('dropping the compact Sno-Blaster launches its Snow model across the playpen',async t=>{
 const played=[];
 const {game,world,cat,pointer,tick}=await hatchAuthoredAlderForHandInput(t,{width:700,snoBlaster:true,configureScene:captureBundleSamples(played)});
 const sounds=()=>played.filter(({category,bytes})=>category==='effects'&&[81,82].includes(bytes[44])).map(({bytes})=>Buffer.from(bytes));
 const [launch,impact]=[81,82].map(level=>Buffer.from(pcmWave({frames:80,level})));
 const {fire,snow}=world,start=cat.heard.length;
 game.draw();assert.equal(snow.holder,world.limboSprite);
 pointer.moveTo(fire.middle.x,fire.middle.y);tick();pointer.leftDown();tick();assert.equal(fire.held,1);
 pointer.moveTo(pointer.x+390-fire.middle.x,pointer.y+225-fire.middle.y);tick();tick();pointer.leftUp();tick();
 for(let n=0;n<6&&!snow.field7f73;n++)tick();
 assert.equal(snow.holder,null);assert.equal(snow.field7f73,1);game.draw();
 assert.deepEqual(sounds(),[launch]);
 // 1140:1f1b advances Snow before the animation publishes the scaled pose's new bounds.
 const first=snow.middle.x,flightTick=snow.field7fc1;tick();
 assert.equal(snow.field7fc1,flightTick+1);
 assert.equal(snow.field7f73,1);
 assert.equal(first-snow.middle.x,39,'40-pixel flight step with the next pose shifting the bounds center one pixel');
 for(let n=0;n<32&&snow.holder===null;n++)tick();
 assert.equal(snow.holder,world.limboSprite);assert.equal(snow.shown,0);
 const events=cat.heard.slice(start).filter(([kind])=>kind==='event').map(([,id])=>id);
 for(const event of [140,143,147,150])assert.ok(events.includes(event),'creature heard '+event);
 assert.deepEqual(sounds(),[launch,impact]);
});

test('two compact Sno-Blasters fire separate Snow shots while the first is still flying',async t=>{
 const played=[];
 const {game,world,cat,pointer,tick}=await hatchAuthoredAlderForHandInput(t,{width:1000,snoBlaster:true,toyCopies:true,configureScene:captureBundleSamples(played)});
 const first=world.fire,firstSnow=world.snow;
 game.draw();const home={...first.middle};
 function take(){
  game.draw();pointer.moveTo(home.x,home.y);tick();pointer.leftDown();tick();
 }
 function aim(owner,x,y){
  for(let n=0;n<3;n++){
   pointer.moveTo(pointer.x+x-owner.middle.x,pointer.y+y-owner.middle.y);tick();
  }
 }
 function fire(snow){
  pointer.leftUp();tick();
  for(let n=0;n<6&&!snow.field7f73;n++)tick();
  assert.equal(snow.field7f73,1);
 }
 take();assert.equal(first.held,1);
 aim(first,680,225);
 for(let n=0;n<24&&world.toyWaits[6]>0;n++)tick();
 assert.equal(world.toyWaits[6],0);
 const start=cat.heard.length;
 fire(firstSnow);
 const device=world.shelfSound.soundContext.shared;
 const occupied=()=>device.cache.filter(row=>row.field0!==-1).length;
 const beforeCopy={occupied:occupied(),count:device.field6a5c};
 assert.ok(beforeCopy.occupied>0&&beforeCopy.count>0,'the launch has live sound cache rows');
 take();
 assert.equal(device.field6a5c-beforeCopy.count,occupied()-beforeCopy.occupied,
  'making the second launcher and its Snow keeps the occupied rows from the first launch');
 const second=world.toys.get(22)[1],secondSnow=world.companions.get(29)[1];
 assert.equal(second.held,1);assert.notEqual(secondSnow,firstSnow);assert.equal(secondSnow.holder,world.limboSprite);
 aim(second,820,95);fire(secondSnow);
 assert.deepEqual([firstSnow.holder,secondSnow.holder,firstSnow.field7f73,secondSnow.field7f73],[null,null,1,1]);
 assert.ok(firstSnow.middle.y-secondSnow.middle.y>80);
 for(const shot of [firstSnow,secondSnow])assert.equal(shot.shown,1);
 const before=[firstSnow.middle.x,secondSnow.middle.x];tick();game.draw();
 assert.ok(firstSnow.middle.x<before[0]&&secondSnow.middle.x<before[1]);
 const impacts=[];
 for(let n=0;n<50&&(firstSnow.holder===null||secondSnow.holder===null);n++){
  const flying=[firstSnow.field7f73,secondSnow.field7f73];tick();
  for(const [index,shot] of [firstSnow,secondSnow].entries())if(flying[index]&&!shot.field7f73){
   const launcher=index===0?first:second;
   assert.equal(oddballzToyInMind(cat,22)===launcher,true,'the hatchling tracks the launcher of the shot that just landed');
   impacts.push(index);
  }
 }
 assert.deepEqual(impacts,[0,1]);
 assert.equal(firstSnow.holder,world.limboSprite);assert.equal(secondSnow.holder,world.limboSprite);
 assert.equal(cat.heard.slice(start).filter(([verb,id])=>verb==='event'&&id===147).length,2);
 const launches=played.filter(({category,bytes})=>category==='effects'&&bytes[44]===81);
 assert.equal(launches.length,2);
});

test('dropping the compact Seismo-Ball fires the loose Sno-Blaster again after the first shot clears',async t=>{
 const played=[];
 const {game,world,cat,pointer,tick}=await hatchAuthoredAlderForHandInput(t,{width:700,seismoBall:true,snoBlaster:true,configureScene:captureBundleSamples(played)});
 const {fire,snow,bigMetalBall:ball}=world;
 const shots=()=>cat.heard.filter(([kind,id])=>kind==='event'&&id===147).length;
 function take(owner){
  game.draw();pointer.moveTo(owner.rect.left+2,owner.middle.y);tick();pointer.leftDown();tick();
  assert.equal(owner.held,1);
 }
 function carry(owner,x,y){
  for(let i=0;i<3;i++){pointer.moveTo(pointer.x+x-owner.middle.x,pointer.y+y-owner.middle.y);tick();}
 }
 take(fire);carry(fire,390,225);pointer.leftUp();tick();
 for(let i=0;i<12&&!shots();i++)tick();
 assert.equal(shots(),1);
 for(let i=0;i<50&&snow.holder===null;i++)tick();
 assert.equal(snow.holder,world.limboSprite);assert.equal(fire.holder,null);
 take(ball);carry(ball,570,150);
 assert.equal(shots(),1);pointer.leftUp();tick();assert.equal(ball.held,0);
 for(let i=0;i<16&&shots()===1;i++)tick();
 assert.equal(shots(),2);assert.equal(fire.held,0);assert.equal(snow.holder,null);
 const firstX=snow.middle.x;tick();assert.ok(snow.field7f73&&snow.middle.x<firstX);
 const effects=played.filter(({category,bytes})=>category==='effects'&&[81,82,106].includes(bytes[44]));
 assert.deepEqual(effects.map(({bytes})=>Buffer.from(bytes)),[81,82,106,81].map(level=>Buffer.from(pcmWave({frames:80,level}))));
});

test('a compact Transformer shot throws a loose eye without registering absent Grubs',async t=>{
 const {game,world,pointer,tick}=await hatchAuthoredAlderForHandInput(t,{width:700,transformer:true});
 const {raygun:gun,rayBullet:ray}=world;
 game.draw();pointer.moveTo(gun.middle.x,gun.middle.y);tick();pointer.leftDown();tick();
 assert.equal(gun.held,1);
 pointer.moveTo(pointer.x+390-gun.middle.x,pointer.y+225-gun.middle.y);tick();tick();pointer.leftUp();tick();
 for(let n=0;n<6&&!ray.field7f75;n++)tick();
 assert.equal(ray.field7f75,1);
 const eye=Object.assign(createOddballzSprite(12),{sm:{state:3},behavior:{state:2}});
 const r=ray.rect;
 setOddballzSpriteRect(eye,{left:r.left-45,top:r.top-1,right:r.right-35,bottom:r.bottom+1},world.stage);
 world.list.push(eye);
 assert.equal(world.resolveSprite(9),eye);
 tickOddballzRayBullet(ray,world);
 assert.deepEqual(Array.from(ray.contacts.slice(9,14)),[0,0,0,1,0]);
 assert.ok(Math.abs(eye.speed-50)<0.001);
 assert.equal(ray.holder,world.limboSprite);
});

test('dropping the compact Transformer sends a visible ray across the playpen and plays its impact',async t=>{
 const played=[];
 const {game,world,cat,pointer,tick}=await hatchAuthoredAlderForHandInput(t,{width:700,transformer:true,configureScene:captureBundleSamples(played)});
 game.draw();
 const gun=world.raygun,ray=world.rayBullet,start=cat.heard.length;
 assert.equal(ray.holder,world.limboSprite);
 pointer.moveTo(gun.middle.x,gun.middle.y);tick();pointer.leftDown();tick();assert.equal(gun.held,1);
 pointer.moveTo(pointer.x+390-gun.middle.x,pointer.y+225-gun.middle.y);tick();tick();
 pointer.leftUp();tick();
 for(let n=0;n<6&&!ray.field7f75;n++)tick();
 assert.equal(ray.holder,null);assert.equal(ray.field7f75,1);
 const {surface}=game.draw(),first=ray.middle.x;
 assert.equal(surface.pixels[ray.middle.y*surface.width+ray.middle.x],120);
 tick();assert.equal(ray.middle.x,first-40);
 for(let n=0;n<16&&ray.field7f75;n++)tick();
 assert.equal(ray.holder,world.limboSprite);assert.equal(ray.shown,0);
 const events=cat.heard.slice(start).filter(([kind])=>kind==='event').map(([,id])=>id);
 assert.ok(events.includes(56)&&events.includes(59)&&events.includes(63)&&events.includes(66));
 assert.deepEqual(played.filter(({bytes})=>[62,63].includes(bytes[44])).map(({bytes})=>bytes[44]),[62,63]);
});

test('a held compact Locopop offers a lick past a busy creature and stays with its current licker',async t=>{
 const {game,world,cat,pointer,tick}=await hatchAuthoredAlderForHandInput(t,{width:700,locopop:true});
 const pop=world.lollipop;
 game.draw();pointer.moveTo(pop.middle.x,pop.middle.y);tick();pointer.leftDown();tick();
 pointer.moveTo(390,145);tick();tick();assert.equal(pop.held,1);
 const {x,y}=pop.middle;
 function recipient(offset,globalState){
  const events=[];
  const subject={...cat,shown:1,attachedType:0,lickingLocopop:null,holder:null,gs:{state:globalState},
   middle:{x:x+offset,y},rect:{left:x+offset-10,right:x+offset+10,top:y-10,bottom:y+10}};
  return {cat:subject,shell:world.shell,event:id=>events.push(id),events,brain:world.brain};
 }
 const busy=recipient(0,4),free=recipient(20,5);
 const room=Object.create(world,{units:{value:[busy,free]}});
 for(let i=0;i<120&&!free.events.includes(98);i++)tickOddballzLollipop(pop,room);
 assert.deepEqual(busy.events,[]);assert.ok(free.events.includes(98));
 free.events.length=0;busy.cat.lickingLocopop=pop;
 for(let i=0;i<120;i++)tickOddballzLollipop(pop,room);
 assert.deepEqual(free.events,[]);assert.deepEqual(busy.events,[]);
});

test('offering a compact Locopop lets the hatchling lick it in the hand and keep it after release',async t=>{
 const played=[];
 const {game,world,cat,pointer,tick}=await hatchAuthoredAlderForHandInput(t,{width:700,locopop:true,forms:true,async configureScene(scene,bundle){
  authoredHandResponse(88,201)(scene);
  await captureBundleSamples(played)(scene,bundle);
 }});
 for(let n=0;n<240&&cat.gs.state===28;n++)tick();
 game.draw();const pop=world.lollipop;
 pointer.moveTo(pop.middle.x,pop.middle.y);tick();pointer.leftDown();tick();
 assert.equal(pop.held,1);
 const firstLick=()=>world.brain.recent.some(([event,flavor])=>event===95&&flavor===pop.field7f71);
 const voice=pcmWave({frames:80,level:130});
 const heard=()=>played.some(({category,bytes})=>category==='pets'&&Buffer.from(bytes).equals(voice));
 let licked=false;
 for(let n=0;n<320&&(!licked||!heard());n++){
  const mouth=oddballzCreatureBallPoint(cat.being,55,cat.rect);
  pointer.moveTo(mouth.x,mouth.y);tick();licked||=firstLick();
 }
 assert.ok(licked,'the hatchling registered its first lick with the held Locopop flavor');
 assert.ok(heard(),'the mixer played the active egg’s slot 95 recording');
 assert.deepEqual([cat.gs.state,cat.sm.state,cat.attachedType,pop.held],[4,43,25,1]);
 pointer.leftUp();tick();
 assert.deepEqual([cat.gs.state,cat.sm.state,cat.attachedType,pop.held],[4,44,25,0]);
});

test('pulling the compact Locopop away after a lick lets a hatchling without a voice table react',async t=>{
 const {game,world,cat,pointer,tick}=await hatchAuthoredAlderForHandInput(t,{width:700,locopop:true,async configureScene(scene,bundle){
  authoredHandResponse(88,201)(scene);
  authoredHandResponse(97,299)(scene);
  await captureBundleSamples([])(scene,bundle);
 }});
 for(let n=0;n<240&&cat.gs.state===28;n++)tick();
 const pop=world.lollipop,actions=cat.being.sprite.trace=[];
 game.draw();pointer.moveTo(pop.middle.x,pop.middle.y);tick();pointer.leftDown();tick();
 for(let n=0;n<320&&!world.brain.recent.some(([id])=>id===95);n++){
  const mouth=oddballzCreatureBallPoint(cat.being,55,cat.rect);
  pointer.moveTo(mouth.x,mouth.y);tick();
 }
 assert.ok(world.brain.recent.some(([id,flavor])=>id===95&&flavor===pop.field7f71));
 assert.deepEqual([cat.sm.state,cat.attachedType,pop.held],[43,25,1]);
 pointer.moveTo(cat.middle.x<350?660:40,85);
 for(let n=0;n<12&&cat.responsePacket[1]!==97;n++)tick();
 assert.deepEqual(cat.responsePacket.slice(0,3),[25,97,299]);
 assert.deepEqual([cat.attachedType,pop.held],[0,1]);
 assert.ok(actions.some(([verb,id])=>verb==='play'&&id===1001));
 pointer.leftUp();tick();assert.equal(pop.held,0);
});

test('taking the compact Locopop from the Shelf draws its model at the hand and leaves it on the floor',async t=>{
 const {game,world,cat,pointer,tick}=await hatchAuthoredAlderForHandInput(t,{width:700,locopop:true});
 const pop=world.lollipop,start=cat.heard.length;
 function painted(){
  const picture=game.draw().surface;
  for(let y=Math.max(0,pop.rect.top);y<Math.min(picture.height,pop.rect.bottom);y++){
   for(let x=Math.max(0,pop.rect.left);x<Math.min(picture.width,pop.rect.right);x++){
    if(picture.pixels[y*picture.width+x]!==5)return true;
   }
  }
  return false;
 }
 game.draw();
 assert.equal(pop.holder,world.shelf);
 pointer.moveTo(pop.middle.x,pop.middle.y);tick();pointer.leftDown();tick();
 assert.equal(pop.held,1);
 pointer.moveTo(390,145);tick();tick();
 assert.ok(painted(),'the carried model draws on the clear floor');
 pointer.leftUp();tick();
 assert.equal(pop.held,0);assert.equal(pop.holder,null);
 assert.ok(painted(),'the released Locopop still draws');
 const events=cat.heard.slice(start).filter(([kind])=>kind==='event').map(([,id])=>id);
 assert.ok(events.includes(88)&&events.includes(91));
});

test('aiming the compact Transformer at a hopping Robo Pogo starts its angry hop',async t=>{
 const played=[];
 const {game,world,cat,pointer,tick}=await hatchAuthoredAlderForHandInput(t,{width:700,transformer:true,roboPogo:true,configureScene:captureBundleSamples(played)});
 const {raygun:gun,rayBullet:beam,roboPogo:pogo}=world;
 function aim(toy,x,y){pointer.moveTo(pointer.x+x-toy.middle.x,pointer.y+y-toy.middle.y);tick();}
 function take(toy){
  game.draw();
  const x=toy.holder===world.shelf?toy.middle.x:toy.clampRect.left+2;
  pointer.moveTo(x,toy.middle.y);tick();pointer.leftDown();tick();assert.equal(toy.held,1);
 }
 take(pogo);
 for(let n=0;n<3;n++)aim(pogo,350,160);
 pointer.leftUp();tick();assert.equal(pogo.holder,null);assert.ok(pogo.field7f73<=40);
 const start=cat.heard.length;
 for(let attempt=0;attempt<5&&!beam.contacts[21];attempt++){
  take(gun);
  for(let n=0;n<3;n++)aim(gun,pogo.middle.x+55,pogo.middle.y-15);
  tick();tick();pointer.leftUp();tick();
  for(let n=0;n<32&&!beam.contacts[21];n++)tick();
 }
 assert.equal(beam.contacts.indexOf(1),21);assert.equal(beam.holder,world.limboSprite);
 assert.ok(pogo.field7f73>=42);
 const heard=cat.heard.slice(start).filter(([kind])=>kind==='event').map(([,id])=>id);
 assert.ok(heard.includes(63)&&heard.includes(66));
 for(let n=0;n<16&&pogo.speed!==15;n++)tick();
 assert.equal(pogo.speed,15);
 assert.ok(played.some(({bytes,category})=>category==='effects'&&Buffer.from(bytes).equals(pcmWave({frames:80,level:42}))),'the angry hop plays WU_HOP1');
});

test('taking the compact Robo Pogo winds it up for a hopping run on the playpen floor',async t=>{
 const played=[];
 const {game,world,cat,pointer,tick}=await hatchAuthoredAlderForHandInput(t,{width:700,roboPogo:true,configureScene:captureBundleSamples(played)});
 game.draw();
 const pogo=world.roboPogo,start=cat.heard.length;
 played.length=0;
 pointer.moveTo(pogo.middle.x,pogo.middle.y);tick();pointer.leftDown();tick();
 assert.equal(pogo.held,1);assert.equal(pogo.field7f73,40);
 const heard=level=>played.some(({category,bytes})=>category==='effects'&&Buffer.from(bytes).equals(pcmWave({frames:80,level})));
 assert.ok(heard(20),'taking the Pogo from the Shelf plays PULL1');
 pointer.moveTo(pointer.x+390-pogo.middle.x,pointer.y+140-pogo.middle.y);tick();tick();
 pointer.leftUp();tick();
 assert.equal(pogo.holder,null);assert.equal(pogo.held,0);
 const events=cat.heard.slice(start).filter(([kind])=>kind==='event').map(([,id])=>id);
 assert.ok(events.includes(121)&&events.includes(124));
 pointer.moveTo(470,140);
 for(let n=0;n<12&&pogo.field7f7d!==1;n++)tick();
 assert.equal(pogo.field7f7d,1);assert.equal(pogo.speed,10);
 assert.ok(heard(43),'the charged normal hop plays WU_HOP2');
 const {x,y}=pogo.middle;
 tick();
 assert.ok(Math.hypot(pogo.middle.x-x,pogo.middle.y-y)>=9,'the hopping frame propels the toy');
 assert.equal(pogo.field7f7d,0);assert.equal(pogo.speed,0);
});

test('confirming Cleanup with a compact toy still held returns it and frees the hand for the next pickup',async t=>{
 const {game,world,pointer,tick}=await hatchAuthoredAlderForHandInput(t,{width:700,seismoBall:true,dropperTool:true});
 const nodes=new Map(['cleanup','cleanup-dialog','cleanup-cancel','cleanup-yes'].map(name=>
  ['oddballz-'+name,Object.assign(new EventTarget(),{focus(){}})]));
 Object.assign(nodes.get('oddballz-cleanup-dialog'),{open:false,show(){this.open=true;},close(){this.open=false;}});
 bindOddballzCleanup({getElementById:id=>nodes.get(id)},world,()=>game.draw());
 const click=name=>nodes.get('oddballz-'+name).dispatchEvent(new Event('click'));
 game.draw();click('cleanup');
 const ball=world.bigMetalBall,dropper=world.dropper;
 pointer.moveTo(ball.middle.x,ball.middle.y);tick();pointer.leftDown();tick();
 pointer.moveTo(350,150);tick();tick();assert.deepEqual([ball.held,world.held],[1,1]);
 click('cleanup-yes');
 assert.deepEqual([ball.holder===world.shelf,ball.held,world.held],[true,0,0]);
 pointer.leftUp();tick();
 assert.equal(ball.holder,world.shelf);game.draw();
 pointer.moveTo(dropper.middle.x,dropper.middle.y);tick();pointer.leftDown();tick();
 assert.deepEqual([dropper.held,world.held],[1,1]);
});

test('Cleanup returns loose compact toys to the Shelf while a Sno-Blaster shot finishes its flight',async t=>{
 const {game,world,cat,pointer,tick}=await hatchAuthoredAlderForHandInput(t,{width:700,seismoBall:true,dropperTool:true,snoBlaster:true});
 const nodes=new Map(['cleanup','cleanup-dialog','cleanup-cancel','cleanup-yes'].map(name=>
  ['oddballz-'+name,Object.assign(new EventTarget(),{hidden:true,focus(){}})]));
 const dialog=Object.assign(nodes.get('oddballz-cleanup-dialog'),{open:false,show(){this.open=true;},close(){this.open=false;}});
 let redraws=0;
 bindOddballzCleanup({getElementById:id=>nodes.get(id)},world,()=>{redraws++;game.draw();});
 const click=name=>nodes.get('oddballz-'+name).dispatchEvent(new Event('click'));
 assert.equal(nodes.get('oddballz-cleanup').hidden,false);
 function putOnFloor(toy,x,y){
  game.draw();
  pointer.moveTo(toy.middle.x,toy.middle.y);tick();pointer.leftDown();tick();assert.equal(toy.held,1);
  pointer.moveTo(pointer.x+x-toy.middle.x,pointer.y+y-toy.middle.y);tick();tick();
  pointer.leftUp();tick();assert.equal(toy.held,0);assert.equal(toy.holder,null);
 }
 const ball=world.bigMetalBall,dropper=world.dropper;
 putOnFloor(ball,350,150);
 click('cleanup');assert.equal(dialog.open,true);click('cleanup-cancel');
 assert.equal(ball.holder,null);assert.equal(redraws,0);
 click('cleanup');putOnFloor(dropper,430,160);click('cleanup-yes');
 assert.equal(dialog.open,false);assert.equal(redraws,1);
 assert.equal(ball.holder,world.shelf);assert.equal(dropper.holder,world.shelf);
 assert.equal(cat.active,1);assert.equal(cat.out,1);assert.equal(cat.gs.state,5);
 const slot=authoredShelfFrameRect(world,'BallA'),{surface}=game.draw();
 assert.equal(surface.pixels[slot.top*surface.width+slot.left],61);
 const {fire,snow}=world,start=cat.heard.length;
 putOnFloor(fire,550,225);
 for(let n=0;n<12&&!snow.field7f73;n++)tick();
 assert.equal(snow.field7f73,1);click('cleanup');tick();click('cleanup-yes');
 assert.equal(fire.holder,world.shelf);assert.equal(snow.holder,null);assert.equal(snow.shown,1);
 const x=snow.middle.x,flight=snow.field7fc1;tick();
 assert.equal(snow.field7fc1,flight+1);assert.ok(snow.middle.x<x);
 for(let n=0;n<45&&snow.holder===null;n++)tick();
 assert.equal(snow.holder,world.limboSprite);assert.equal(snow.shown,0);
 const events=cat.heard.slice(start).filter(([kind,id])=>kind==='event'&&[147,150].includes(id));
 assert.deepEqual(events.map(([,id])=>id),[147,150]);
});

test('a held compact Gravitron pulls the Seismo-Ball across the floor and can return to its slot',async t=>{
 const played=[];
 const {game,world,cat,pointer,tick}=await hatchAuthoredAlderForHandInput(t,{width:700,seismoBall:true,gravitron:true,configureScene:captureBundleSamples(played)});
 game.draw();
 const ball=world.bigMetalBall,magnet=world.magnet;
 function take(owner){
  pointer.moveTo(owner.middle.x,owner.middle.y);tick();pointer.leftDown();tick();assert.equal(owner.held,1);
 }
 function carry(owner,x,y){
  pointer.moveTo(pointer.x+x-owner.middle.x,pointer.y+y-owner.middle.y);tick();tick();
 }
 take(ball);carry(ball,350,180);pointer.leftUp();tick();
 assert.equal(ball.holder,null);assert.equal(ball.speed,0);
 const start=cat.heard.length;
 const soundStart=played.length;
 const heard=level=>played.slice(soundStart).some(({category,bytes})=>category==='effects'&&Buffer.from(bytes).equals(pcmWave({frames:80,level})));
 take(magnet);carry(magnet,440,ball.middle.y);
 assert.ok(heard(96),'taking the Gravitron plays MA_PICK1');
 const distance=()=>Math.hypot(ball.middle.x-magnet.middle.x,ball.middle.y-magnet.middle.y);
 const before=distance();
 for(let n=0;n<4;n++)tick();
 assert.ok(distance()<before,'the loose ball moves toward the held Gravitron');
 assert.ok(heard(93),'the loaded field starts MA_HIT3');
 assert.ok(cat.heard.slice(start).some(([kind,id])=>kind==='event'&&id===77));
 const picture=game.draw().surface;
 assert.equal(picture.pixels[magnet.middle.y*picture.width+magnet.middle.x],80);
 // The native toy return area spans BallA, DropA and BarsA.
 const ballSlot=authoredShelfFrameRect(world,'BallA');
 pointer.moveTo(ballSlot.left+5,ballSlot.top+5);tick();
 pointer.leftUp();tick();
 assert.equal(magnet.holder,world.shelf);assert.equal(world.held,0);
 assert.ok(heard(28),'returning the Gravitron plays PUT2');
 assert.ok(cat.heard.slice(start).some(([kind,id])=>kind==='event'&&id===78));
 const restored=game.draw().surface,slot=authoredShelfFrameRect(world,'MagnA');
 assert.equal(restored.pixels[slot.top*restored.width+slot.left],62);
});

test('the compact Shelf gives a second Seismo-Ball after its wait and offers the returned copy again',async t=>{
 const {game,world,pointer,tick}=await hatchAuthoredAlderForHandInput(t,{width:700,seismoBall:true,toyCopies:true});
 game.draw();
 const first=world.bigMetalBall,home={...first.middle};
 function take(x,y){
  game.draw();pointer.moveTo(x,y);tick();pointer.leftDown();tick();
 }
 function dropAt(ball,x,y){
  pointer.moveTo(pointer.x+x-ball.middle.x,pointer.y+y-ball.middle.y);tick();tick();pointer.leftUp();tick();
 }
 function waitForSlot(){
  for(let n=0;n<24&&world.toyWaits[1]>0;n++)tick();
  assert.equal(world.toyWaits[1],0);
 }
 take(home.x,home.y);assert.equal(first.held,1);dropAt(first,400,160);
 assert.equal(first.holder,null);
 game.draw();assert.equal(world.shelf.paintedTray.homeToys[1],0);
 waitForSlot();
 game.draw();assert.equal(world.shelf.paintedTray.homeToys[1],1);
 take(home.x,home.y);
 const balls=world.toys.get(17);assert.equal(balls.length,2);
 const second=balls[1];assert.deepEqual([first.held,second.held,second.copy],[0,1,1]);
 dropAt(second,530,170);assert.equal(second.holder,null);
 assert.ok(Math.abs(second.middle.x-first.middle.x)>50);
 take(second.middle.x,second.middle.y);assert.equal(second.held,1);dropAt(second,home.x,home.y);
 assert.equal(second.holder,world.shelf);assert.equal(first.holder,null);
 waitForSlot();
 take(home.x,home.y);
 assert.equal(second.held,1);assert.equal(balls.length,2);
});

test('throwing the compact Seismo-Ball sounds the drop and the rebound from the wall',async t=>{
 const played=[];
 const {game,world,pointer,tick}=await hatchAuthoredAlderForHandInput(t,{width:700,seismoBall:true,configureScene:captureBundleSamples(played)});
 const ball=world.bigMetalBall,thud=pcmWave({frames:80,level:106});
 const impacts=()=>played.filter(({bytes,category})=>category==='effects'&&Buffer.from(bytes).equals(thud)).length;
 game.draw();pointer.moveTo(ball.middle.x,ball.middle.y);tick();pointer.leftDown();tick();
 assert.equal(ball.held,1);
 pointer.moveTo(650,200);tick();tick();assert.equal(impacts(),0);
 pointer.moveTo(660,200);pointer.leftUp();tick();
 assert.equal(ball.held,0);assert.ok(ball.speed>2);assert.equal(impacts(),1);
 const released=ball.middle.x;let farthest=released;
 for(let n=0;n<24&&Math.cos(ball.angle)>0;n++){tick();farthest=Math.max(farthest,ball.middle.x);}
 assert.ok(farthest>released);assert.ok(Math.cos(ball.angle)<0);
 assert.equal(impacts(),2,'the wall hit plays the same installed BB_THUD2 recording as the floor drop');
});

test('dropping the compact Seismo-Ball next to a hatchling reports the impact and leaves the ball on the floor',async t=>{
 const {game,world,cat,pointer,tick}=await hatchAuthoredAlderForHandInput(t,{width:700,seismoBall:true,configureScene:authoredHandResponse(74,181)});
 game.draw();
 const ball=world.bigMetalBall,slot=authoredShelfFrameRect(world,'BallA'),start=cat.heard.length;
 pointer.moveTo(ball.middle.x,slot.top+7);tick();pointer.leftDown();tick();
 assert.equal(ball.held,1);assert.equal(ball.holder,null);
 // 1158:1efd compares the drop point (20 below the ball) with the Cat rectangle raised by 25.
 const x=Math.trunc((cat.rect.left+cat.rect.right)/2),y=Math.trunc((cat.rect.top+cat.rect.bottom)/2)-45;
 pointer.moveTo(pointer.x+x-ball.middle.x,pointer.y+y-ball.middle.y);tick();tick();
 const carried=game.draw().surface;
 assert.equal(carried.pixels[ball.middle.y*carried.width+ball.middle.x],70);
 pointer.leftUp();tick();
 assert.equal(ball.held,0);assert.equal(world.held,0);assert.equal(ball.holder,null);
 assert.deepEqual(cat.heard.slice(start).filter(([kind,id])=>kind==='event'&&[67,70,74].includes(id)).map(([,id])=>id),[67,74]);
 assert.ok(world.brain.history.some(([,event,response])=>event===74&&response===181));
 const floor=game.draw().surface;
 assert.equal(floor.pixels[ball.middle.y*floor.width+ball.middle.x],71);
 assert.equal(floor.pixels[(slot.top+2)*floor.width+slot.left+2],23);
});

test('the player can paint a compact hatchling with its favorite flavor and return the dropper to the Shelf',async t=>{
 const played=[];
 const {game,world,cat,pointer,tick}=await hatchAuthoredAlderForHandInput(t,{width:700,paintButtons:true,dropperTool:true,configureScene:captureBundleSamples(played)});
 game.draw();
 const next=world.shelf.staticButtons.entries[8].rect,tool=world.dropper,slot=authoredShelfFrameRect(world,'DropA');
 pointer.moveTo(next.left+1,next.top+1);tick();pointer.leftDown();tick();pointer.leftUp();tick();
 assert.equal(world.shell.field404,8);
 pointer.moveTo(slot.left+2,slot.top+1);tick();pointer.leftDown();tick();
 assert.equal(tool.held,1);
 const before=Array.from(cat.being.model.colours.slice(0,4)),start=cat.heard.length;
 const painted=()=>cat.heard.slice(start).some(([kind,id])=>kind==='event'&&id===159);
 for(let i=0;i<30&&!painted();i++){
  game.draw();const coat=oddballzCreatureBallPoint(cat.being,0);
  pointer.moveTo(pointer.x+coat.x-tool.middle.x,pointer.y+coat.y-16-tool.middle.y);tick();
 }
 assert.ok(painted(),'contact reports the authored favorite flavor');
 assert.ok(before.some((old,i)=>cat.being.ballz.paintFlags[i]&&cat.being.model.colours[i]!==old&&Math.trunc(cat.being.model.colours[i]/10)===9));
 const floor=game.draw().surface;
 assert.equal(floor.pixels[(slot.top+1)*floor.width+slot.left+2],23);
 pointer.moveTo(slot.left+2,slot.top+1);tick();pointer.leftUp();tick();
 assert.equal(tool.holder,world.shelf);assert.equal(world.held,0);assert.ok(cat.heard.some(([kind,id])=>kind==='event'&&id===152));
 const home=game.draw().surface;
 assert.equal(home.pixels[(slot.top+1)*home.width+slot.left+2],world.scene.colours.index(92));
 const cues=played.filter(({category,bytes})=>category==='effects'&&[126,127,128].includes(bytes[44]));
 assert.deepEqual(cues.map(({bytes})=>Buffer.from(bytes)),[127,126,128].map(level=>Buffer.from(pcmWave({frames:80,level}))));
});

test('returning a painted hatchling keeps newer strokes made after the saved coat was prepared',async t=>{
 const {paintOddballzBall}=await import('../../web/oddballz/ballz.js');
 const writes=[];
 const {world,cat,pointer,tick}=await hatchAuthoredAlderForHandInput(t,{configureScene(scene){
  scene.writeCreatureProfile=row=>writes.push(row);
 }});
 const ball=2,{being}=cat;
 paintOddballzBall(being,ball,3,world);world.saveCatPaint();
 const before=being.model.colours[ball];
 paintOddballzBall(being,ball,8,world);const after=being.model.colours[ball];
 assert.notEqual(after,before);
 world.checkpointActiveCreature({continuing:true});
 assert.equal(writes.at(-1).paint,null,'a routine checkpoint preserves the prepared coat');
 const grip=oddballzCreatureBallPoint(being,36);
 pointer.moveTo(grip.x,grip.y);pointer.rightDown();tick();assert.equal(cat.held,1);
 const {left,top}=world.shelf.rect;
 pointer.moveTo(left+40,top-80);tick();tick();pointer.rightUp();tick();tick();
 for(let i=0;i<100&&cat.sm.state!==ODDBALLZ_STATE.inEgg;i++)tick();
 assert.equal(cat.sm.state,ODDBALLZ_STATE.inEgg);
 const saved=writes.findLast(row=>row.paintStem==='AA'&&row.paint);
 assert.equal(saved.paint.split('\r\n')[2+ball],after+' 1');
 const slot=oddballzCrateRects(world.crate,world.place).slots[0];
 pointer.moveTo(slot.left+2,slot.top+2);tick();pointer.leftDown();tick();
 pointer.moveTo(210,100);tick();tick();pointer.leftUp();tick();
 for(let i=0;i<100&&!cat.out;i++)tick();
 assert.deepEqual([cat.code,cat.out,being.model.colours[ball],being.ballz.paintFlags[ball]],['AA',1,after,1]);
});

test('two hatchlings reset their colours and a different unit recalls the painted coat without browser storage',async t=>{
 const {paintOddballzBall}=await import('../../web/oddballz/ballz.js');
 const bundle=await openAuthoredBundle(authoredPlaypenBundle({shelfWidth:256}));
 const scene=await loadOddballzPlaypen(bundle);
 Object.assign(scene,await loadOddballzHatching(bundle,scene,1));enableAuthoredFloorHatch(scene);
 const original=scene.eggs[0];
 scene.eggs=[original,...[2,3].map(slot=>({...original,slot,key:'AA-copy-'+slot}))];
 let elapsed=0;t.mock.method(performance,'now',()=>elapsed);
 const game=createOddballzPlaypen(scene,{width:700,height:300},{creatures:2,readLocalTime:()=>new Date(2026,10,2,12)});
 const {world,pointer}=game,tick=()=>{elapsed+=30;game.update();game.draw();};
 const hatch=(slot,x)=>{
  const r=oddballzCrateRects(world.crate,world.place).slots[slot-1];
  pointer.moveTo(r.left+2,r.top+2);tick();pointer.leftDown();tick();
  const unit=world.allUnits.find(u=>u.egg.held);
  assert.ok(unit,'the egg was lifted from slot '+slot);
  pointer.moveTo(x,95);tick();tick();pointer.leftUp();tick();
  for(let i=0;i<100&&!unit.cat.active;i++)tick();
  assert.deepEqual([unit.shell.eggSlot,unit.cat.out,unit.cat.active],[slot-1,1,1]);
  return unit.cat;
 };
 const sendHome=cat=>{
  const grip=oddballzCreatureBallPoint(cat.being,36);
  pointer.moveTo(grip.x,grip.y);pointer.rightDown();tick();assert.equal(cat.held,1);
  pointer.moveTo(world.shelf.rect.left+40,world.shelf.rect.top-80);tick();tick();pointer.rightUp();tick();tick();
  for(let i=0;i<100&&cat.sm.state!==ODDBALLZ_STATE.inEgg;i++)tick();
  assert.equal(cat.sm.state,ODDBALLZ_STATE.inEgg);
 };
 const first=hatch(1,100),second=hatch(2,345),ball=2;
 const initial=first.being.model.colours[ball];
 for(const [cat,selector] of [[first,3],[second,6]])paintOddballzBall(cat.being,ball,selector,world);
 const buttons=new Map(['colors','everything','oddball','grubz','tube','lollipop'].map(id=>['odd-restore-'+id,new EventTarget()]));
 bindOddballzRestoreColors({getElementById:id=>buttons.get(id)},world,()=>game.draw());
 buttons.get('odd-restore-oddball').dispatchEvent(new Event('click'));
 for(const {being} of [first,second]){
  assert.deepEqual([being.model.colours[ball],being.ballz.paintFlags[ball],being.ballz.field0df8],[initial,0,0]);
 }
 // 10c0:380d rebuilds the age model and reads its saved coat. Let that
 // update finish before the stroke whose colour should survive the return.
 first.age=26;tick();assert.equal(first.lastAge,26);
 paintOddballzBall(first.being,ball,8,world);
 const painted=first.being.model.colours[ball];assert.notEqual(painted,initial);
 sendHome(first);
 assert.equal(hatch(3,100),first);
 sendHome(second);
 const recalled=hatch(1,345);
 assert.equal(recalled,second,'the other runtime body has to load slot one');
 assert.deepEqual([recalled.age,recalled.being.model.colours[ball],recalled.being.ballz.paintFlags[ball]],[26,painted,1]);
 // Slot three has no coat file. The model supplies its original colour;
 // 1030:6772 leaves the reused Ballz owner's +1224 paint word alone.
 assert.deepEqual([first.being.model.colours[ball],first.being.ballz.paintFlags[ball]],[initial,1]);
});

test('the compact Flavorizer viewer opens its six swatches and lets the player pick the hatchling favorite',async t=>{
 const played=[],pop=pcmWave({frames:80,level:129});
 const {game,world,cat,pointer,tick}=await hatchAuthoredAlderForHandInput(t,{width:700,paintButtons:true,flavorViewer:true,configureScene:captureBundleSamples(played)});
 const pops=()=>played.filter(({category,bytes})=>category==='effects'&&Buffer.from(bytes).equals(pop)).length;
 game.draw();
 const slot=authoredShelfFrameRect(world,'ViewA'),picker=world.flavorPicker,start=cat.heard.length;
 const move=r=>{pointer.moveTo(r.right-1,r.top+1);tick();};
 const click=r=>{move(r);pointer.leftDown();tick();pointer.leftUp();tick();};
 click(slot);
 assert.equal(pops(),1);
 assert.deepEqual([...picker.selectors],[2,3,4,5,6,7]);assert.equal(world.held,1);
 click(picker.arrows[1]);assert.deepEqual([...picker.selectors],[3,4,5,6,7,8]);
 const bottom=picker.swatches[5],picture=game.draw().surface;
 assert.equal(picture.pixels[bottom.top*picture.width+bottom.left],world.scene.colours.index(90));
 click(bottom);
 assert.deepEqual([picker.field7f7b,world.held,world.shell.field404],[0,0,8]);
 assert.equal(picker.holder,world.shelf);assert.ok(cat.heard.slice(start).some(([kind,id])=>kind==='event'&&id===13));
 const closed=game.draw().surface;
 assert.equal(closed.pixels[slot.top*closed.width+slot.left],world.scene.colours.index(92));
 assert.equal(pops(),2);
});

test('compact Shelf paint arrows show the selected color and tell the hatchling its favorite and poison flavors',async t=>{
 const saved=[],played=[];
 const {game,world,cat,pointer,tick}=await hatchAuthoredAlderForHandInput(t,{paintButtons:true,width:700,async configureScene(scene,bundle){
  await captureBundleSamples(played)(scene,bundle);
  scene.writeToyOptions=rows=>{if(rows.has(0x32))saved.push(rows.get(0x32));};
 }});
 const notice=cat.heard.length;
 function checkMarker(selector){
  const {surface}=game.draw(),view=world.scene.shelf.named('ViewA');
  assert.equal(world.shell.field404,selector);
  assert.equal(surface.pixels[(world.place.y+view.top)*surface.width+world.place.x+view.left],world.scene.colours.index(12+selector*10));
 }
 function click(index){
  const r=world.shelf.staticButtons.entries[index].rect;
  pointer.moveTo(r.left+2,r.top+2);tick();pointer.leftDown();tick();pointer.leftUp();tick();
 }
 checkMarker(7);click(8);checkMarker(8);click(7);checkMarker(7);
 assert.deepEqual(cat.heard.slice(notice).filter(([kind,id])=>kind==='event'&&(id===13||id===14)).map(([,id])=>id),[13,14]);
 assert.deepEqual(saved,[8,7]);
 const arrows=played.filter(({category,bytes})=>category==='effects'&&[124,125].includes(bytes[44]));
 assert.deepEqual(arrows.map(({bytes})=>Buffer.from(bytes)),[125,124].map(level=>Buffer.from(pcmWave({frames:80,level}))));
});

test('narrowing the playpen sends an idle authored hatchling back toward the visible floor',async t=>{
 const {game,world,cat,tick}=await hatchAuthoredAlderForHandInput(t,{width:700,dropX:570});
 for(let n=0;n<300&&!(cat.gs.state===5&&cat.sm.state===21);n++)tick();
 assert.deepEqual([cat.gs.state,cat.sm.state],[5,21]);
 const width=375,targetX=width-25-cat.baseSize.width;
 assert.ok(cat.rect.left>width);
 game.resize({width,height:300});tick();
 assert.equal(cat.gs.state,7);assert.ok([24,25].includes(cat.sm.state));
 assert.deepEqual([cat.field94b5,world.resolveSprite(6).middle.x],[6,targetX]);
 assert.ok(targetX>=0&&targetX<width);
});

function authoredHandResponse(eventId,responseId){
 return scene=>{
  const {events,responses}=scene.brainDefaults,event=new DataView(events.buffer),response=new DataView(responses.buffer);
  [100,responseId,10,100,-1,10,100,-1,0,100].forEach((word,i)=>event.setInt16(eventId*20+2*i,word,true));
  // Only base responses 0..178 have records in the 716-byte bank.
  if(responseId<179){
   response.setInt16(responseId*4,20,true);response.setInt16(responseId*4+2,-1,true);
  }
 };
}

test('the compact hatchling sleeps at its scheduled bedtime and wakes for the next five-minute band',async t=>{
 const {world,cat,pointer,tick}=await hatchAuthoredAlderForHandInput(t,{sleepSchedule:true,configureScene:authoredHandResponse(166,212)});
 const actions=cat.being.sprite.trace=[];
 let minute=29,reads=0;
 world.readLocalTime=()=>{reads++;return new Date(2026,10,2,12,minute);};
 const nextCalendar=()=>{
  const before=reads;for(let n=0;n<300&&reads===before;n++)tick();
  assert.ok(reads>before);
 };
 nextCalendar();assert.ok(cat.sliders[1].value>0);
 minute=30;nextCalendar();assert.equal(cat.sliders[1].value,0);
 for(let n=0;n<600&&cat.sm.state!==30;n++)tick();
 assert.deepEqual([cat.gs.state,cat.sm.state],[8,30]);
 assert.ok(world.brain.history.some(([,event,response])=>event===166&&response===212));
 const plays=id=>actions.some(([verb,played])=>verb==='play'&&played===id);
 assert.ok(plays(179)&&plays(213),'the tired and sleeping actions played');
 minute=35;nextCalendar();assert.equal(cat.sliders[1].value,100);
 for(let n=0;n<60&&(!plays(181)||cat.gs.state===8);n++)tick();
 assert.ok(plays(181),'the wake-up action played');assert.notEqual(cat.gs.state,8);
 const grip=oddballzCreatureBallPoint(cat.being,36);
 pointer.moveTo(grip.x,grip.y);pointer.rightDown();tick();assert.equal(cat.held,1);
 pointer.moveTo(220,100);tick();tick();pointer.rightUp();tick();
 // The dangling state requires two consecutive up samples before release.
 assert.equal(cat.held,1);tick();assert.deepEqual([world.held,cat.held],[0,0]);
});

test('a frightened compact hatchling folds into its floor egg and the player can throw and catch it',async t=>{
 const {cat,tick,world,pointer}=await hatchAuthoredAlderForHandInput(t,{width:700,configureScene(scene){
  authoredHandResponse(170,100)(scene);
  scene.creatureProfiles={integers:new Map([[13,100],[17,50],[55,2],[56,11],[57,126]].map(([id,value])=>['1/0/'+id,value]))};
 }});
 const {egg,crate}=world;
 for(let n=0;n<650&&!(cat.inEgg&&cat.sm.state===84);n++)tick();
 assert.ok(world.brain.history.some(([,event,response])=>event===170&&response===100));
 assert.deepEqual([cat.sm.state,cat.inEgg,cat.shown,egg.takeable,egg.holder],[84,1,0,1,null]);
 pointer.moveTo(egg.middle.x,egg.middle.y);pointer.rightDown();tick();
 assert.equal(egg.held,1);
 pointer.moveTo(320,100);tick();tick();pointer.moveTo(400,100);pointer.rightUp();tick();
 assert.deepEqual([egg.held,egg.speed],[0,76]);
 assert.ok(cat.heard.some(([kind,id])=>kind==='event'&&id===41));
 const x=egg.middle.x;tick();assert.ok(egg.middle.x>x);
 pointer.moveTo(egg.middle.x,egg.middle.y);pointer.rightDown();tick();assert.equal(egg.held,1);
 const slot=oddballzCrateRects(crate,world.place).slots[0];
 pointer.moveTo(slot.left+2,slot.top+2);tick();tick();pointer.rightUp();tick();
 assert.deepEqual([cat.inEgg,egg.holder===world.shelf,crate.out.length],[1,true,0]);
});

function aimAndDropBlaster(game,tick){
 const {world:{cat,fire},pointer}=game;
 game.draw();
 pointer.moveTo(fire.middle.x,fire.middle.y);tick();pointer.leftDown();tick();assert.equal(fire.held,1);
 // The Snow starts 12 pixels above the blaster and moves 40 left on its first update.
 for(let n=0;n<8;n++){
  const {left,right,top,bottom}=cat.rect;
  pointer.moveTo(pointer.x+Math.trunc((left+right)/2)+40-fire.middle.x,
   pointer.y+Math.trunc((top+bottom)/2)+12-fire.middle.y);tick();
 }
 tick();tick();pointer.leftUp();tick();
}

for(const byHand of [true,false])test(byHand?'a right press thaws a compact Snow-frozen hatchling without picking it up':
 'a compact Snow-frozen hatchling thaws at its deadline without a creature voice table',async t=>{
 const {game,world,cat,pointer,tick}=await hatchAuthoredAlderForHandInput(t,{width:700,snoBlaster:true,configureScene(scene){
  authoredHandResponse(148,94)(scene);
 }});
 for(let n=0;n<240&&cat.gs.state===28;n++)tick();
 const original=cat.being.model.colours.slice();
 aimAndDropBlaster(game,tick);
 for(let n=0;n<40&&cat.sm.state!==101;n++)tick();
 assert.equal(world.snow.field7fc5,1);
 assert.deepEqual([cat.gs.state,cat.sm.state],[43,101]);
 for(let n=0;n<15&&cat.field93e7<15;n++)tick();
 assert.notDeepEqual(cat.being.model.colours,original);
 if(byHand){
  pointer.moveTo(4,4);tick();pointer.rightDown();tick();
  assert.deepEqual([cat.field9273,cat.held,world.held],[95,0,0]);
  pointer.rightUp();tick();
 }else{
  const deadline=cat.field94e1;
  assert.ok(deadline>=168&&deadline<=322);
  for(let n=0;n<deadline&&cat.field93e7<deadline;n++)tick();
  assert.equal(cat.field94df,1);
  assert.ok(cat.being.sprite.history.includes(1015));
 }
 assert.deepEqual(cat.being.model.colours,original);
});

test('a compact Sno-Blaster hit weakens the hatchling’s last whistle response without a tip box',async t=>{
 const {game,world,cat,pointer,tick}=await hatchAuthoredAlderForHandInput(t,{width:700,snoBlaster:true,configureScene(scene){
  authoredHandResponse(15,213)(scene);
  authoredHandResponse(148,214)(scene);
 }});
 assert.equal(world.textTips,undefined);
 const {snow}=world,events=new DataView(world.brain.events.buffer,world.brain.events.byteOffset);
 const weight=()=>events.getInt16(15*20+4,true);
 pointer.moveTo(cat.middle.x+160,cat.middle.y+10);pointer.leftDoubleClick();tick();
 assert.deepEqual(cat.learningPacket.slice(0,3),[5,15,213]);
 assert.equal(weight(),10);
 aimAndDropBlaster(game,tick);
 for(let n=0;n<40&&cat.field9295!==-1;n++)tick();
 assert.equal(snow.field7fc5,1,'the snow hit the creature');
 assert.deepEqual(cat.responsePacket.slice(0,3),[22,148,214]);
 assert.equal(cat.field9295,-1);
 assert.equal(weight(),6,'a normal response retains its minimum weight after punishment');
});

test('a coat stroke rewards the whistled response and the hatchling remembers it after a funnel return',async t=>{
 const {indexedDB}=memoryOrigin(),openStorage=()=>openOddballzStorage({indexedDB});
 const weights=events=>{
  const row=new DataView(events.buffer,events.byteOffset+15*20,20);
  return [4,10,16].map(at=>row.getInt16(at,true));
 };
 const visit=async(first)=>{
  let close;const writes=[];
  try{
   const {game,world,cat,pointer,tick}=await hatchAuthoredAlderForHandInput(t,{configureScene:async scene=>{
    authoredHandResponse(15,213)(scene);
    close=await bindOddballzCreatureProfiles(scene,{openStorage,onFailure:assert.fail});
    const save=scene.writeCreatureProfile;
    scene.writeCreatureProfile=delta=>{const write=save(delta);writes.push(write);return write;};
   }});
   assert.equal(cat.being.model.learningRate,5);
   assert.deepEqual(weights(world.brain.events),first?[10,10,0]:[15,10,0]);
   pointer.moveTo(300,80);pointer.leftDoubleClick();tick();
   assert.deepEqual(cat.learningPacket.slice(0,3),[5,15,213]);
   if(!first)return;
   game.draw();const coat=oddballzCreatureBallPoint(cat.being,0);
   pointer.moveTo(coat.x,coat.y);pointer.leftDown();tick();
   assert.deepEqual(weights(world.brain.events),[15,10,0]);
   assert.ok(cat.gs.history.includes(6));
   pointer.leftUp();tick();
   const grip=oddballzCreatureBallPoint(cat.being,36),shelf=world.shelf.rect;
   pointer.moveTo(grip.x,grip.y);pointer.rightDown();tick();assert.equal(cat.held,1);
   pointer.moveTo(shelf.left+40,shelf.top-80);tick();tick();pointer.rightUp();tick();tick();
   for(let n=0;n<100&&!cat.inEgg;n++)tick();
   assert.deepEqual([cat.inEgg,world.crate.out],[1,[]]);
  }finally{try{await Promise.all(writes);}finally{close?.();}}
 };
 await visit(true);
 const storage=await openStorage();
 try{assert.deepEqual(weights((await storage.readCreatureProfiles()).learned.get('AA').events),[15,10,0]);}
 finally{storage.close();}
 await visit(false);
});

test('a mature hatchling reacts to its absent OddLove partner without a tip box',async t=>{
 const {cat,tick,world}=await hatchAuthoredAlderForHandInput(t,{oddLoveBreedName:'Birch',configureScene(scene){
  authoredHandResponse(172,244)(scene);
  scene.creatureProfiles={integers:new Map([['1/0/20',18],['1/0/55',2],['1/0/56',11],['1/0/57',126]])};
 }});
 assert.deepEqual([cat.age,cat.being.model.oddLoveBreedName,cat.hasOddLovePartner],[18,'Birch',false]);
 const actions=cat.being.sprite.trace=[];
 const missesPartner=()=>actions.some(([verb,id])=>verb==='play'&&id===1024);
 for(let n=0;n<260&&!missesPartner();n++)tick();
 assert.ok(world.brain.history.some(([,event,response])=>event===172&&response===244));
 assert.ok(missesPartner());
 for(let n=0;n<50&&cat.gs.state===26;n++)tick();
 assert.deepEqual([cat.active,cat.shown],[1,1]);assert.notEqual(cat.gs.state,26);
});

test('a compact shelf throw can send the hatchling into its directed wall exploration',async t=>{
 const {world,pointer,cat,tick}=await hatchAuthoredAlderForHandInput(t,{width:700,configureScene:authoredHandResponse(4,204)});
 const shelf=world.shelf.rect,grip={x:shelf.left+3,y:shelf.top+2},actions=cat.being.sprite.trace=[];
 pointer.moveTo(grip.x,grip.y);tick();pointer.leftDown();tick();
 assert.equal(world.shelf.held,1);
 pointer.moveTo(grip.x-150,grip.y);pointer.leftUp();tick();
 const wallAction=()=>actions.find(([verb,id])=>verb==='play'&&(id===496||id===307));
 for(let n=0;n<100&&!wallAction();n++)tick();
 assert.ok(world.brain.history.some(([,event,response])=>event===4&&response===204));
 assert.ok(wallAction(),'the creature enters the first wall action at 10e8:0ac4');
 assert.deepEqual(cat.learningPacket.slice(0,3),[1,4,204]);
 assert.equal(cat.field9273,-1,'the wall consumes the live response word');
});

test('taking a compact egg out of the tray and putting it back plays both physical recordings',async()=>{
 const bundle=await openAuthoredBundle(authoredPlaypenBundle({shelfWidth:256,eggHandlingSounds:true}));
 const scene=await loadOddballzPlaypen(bundle),heard=[];
 Object.assign(scene,await loadOddballzHatching(bundle,scene,1));
 const waves=await loadOddballzShelfWaves(bundle);let soundTicks=0;
 scene.createShelfSound=random=>createOddballzShelfSound(waves,{running:true,playWave(bytes){
  if(bytes)heard.push(Buffer.from(bytes));return 1;
 }},random,()=>soundTicks+=60000);
 const game=createOddballzPlaypen(scene,{width:375,height:300}),{world,pointer}=game;
 const cell=oddballzCrateRects(world.crate,world.place).slots[0];
 pointer.moveTo(cell.left+2,cell.top+2);game.update();
 // A creature following a sprite consumes +7e67 when it samples its target.
 world.egg.field7e67=0;
 pointer.leftDown();game.update();
 assert.equal(world.egg.held,1);
 assert.equal(world.egg.field7e67,1,'the first hold is visible to target tracking before the hand moves');
 assert.deepEqual(heard,[Buffer.from(pcmWave({frames:80,level:20}))]);
 world.egg.field7e67=0;
 pointer.leftUp();game.update();
 assert.equal(world.egg.holder,world.shelf);assert.deepEqual(world.crate.out,[]);
 assert.equal(world.egg.field7e67,1,'the return is visible to target tracking at the same pointer position');
 assert.deepEqual(heard,[20,28].map(level=>Buffer.from(pcmWave({frames:80,level}))));
});

test('a newly registered compact egg calls from the tray and uses its pickup voice on each visit',async()=>{
 const {indexedDB}=memoryOrigin(),openStorage=()=>openOddballzStorage({indexedDB});
 const laugh=Buffer.from(pcmWave({frames:80,level:12})),pickup=Buffer.from(pcmWave({frames:80,level:16}));
 async function visit(first){
  const bundle=await openAuthoredBundle(authoredPlaypenBundle({shelfWidth:256,secondEgg:true,trayVoices:first?true:'ordinary'}));
  const scene=await loadOddballzPlaypen(bundle),heard=[],writes=[];
  Object.assign(scene,await loadOddballzHatching(bundle,scene,1));
  const resources=await loadOddballzShelfWaves(bundle);let soundTicks=0;
  scene.createShelfSound=random=>createOddballzShelfSound(resources,{running:true,playWave(bytes){
   if(bytes)heard.push(Buffer.from(bytes));return 1;
  }},random,()=>soundTicks+=60000);
  const close=await bindOddballzCreatureProfiles(scene,{openStorage,onFailure:assert.fail});
  const save=scene.writeCreatureProfile;
  scene.writeCreatureProfile=delta=>{const write=save(delta);writes.push(write);return write;};
  try{
   const game=createOddballzPlaypen(scene,{width:375,height:300}),{world,pointer}=game;
   assert.equal(world.crate.newEggCount,first?2:0);
   assert.equal(world.crate.trayVoicesAvailable,true);
   game.update();
   if(first)assert.deepEqual(heard,[laugh]);
   else assert.ok(heard.every(wave=>wave.equals(pickup)),'a returning egg may make its ordinary call');
   const cell=oddballzCrateRects(world.crate,world.place).slots[0];
   pointer.moveTo(cell.left+2,cell.top+2);game.update();heard.length=0;
   pointer.leftDown();game.update();
   assert.deepEqual([world.egg.held,world.egg.code],[1,'AA']);
   assert.deepEqual(heard,[pickup]);
   pointer.leftUp();game.update();
  }finally{try{await Promise.all(writes);}finally{close();}}
 }
 await visit(true);
 const storage=await openStorage();
 try{assert.equal((await storage.readCreatureProfiles()).integers.get('1/0/137'),0);}finally{storage.close();}
 await visit(false);
});

test('a hatchling with only its egg sound table plays both whistle recordings from pointer input',async t=>{
 const heard=[],expected=[4,8].map(level=>pcmWave({frames:80,level}));
 const {cat,pointer,tick}=await hatchAuthoredAlderForHandInput(t,{whistleVoices:true,configureScene:async(scene,bundle)=>{
  const waves=await loadOddballzShelfWaves(bundle);
  let soundTicks=0;
  scene.createShelfSound=random=>createOddballzShelfSound(waves,{running:true,playWave(bytes){
   if(bytes)heard.push(Buffer.from(bytes));return 1;
  }},random,()=>soundTicks+=60000);
 }});
 const seen=new Set(),sounds=cat.trace=[];
 pointer.moveTo(300,80);
 for(let n=0;n<24&&seen.size<2;n++){
  const start=sounds.length,count=heard.length;
  pointer.leftDoubleClick();tick();
  const cue=sounds.slice(start).find(([kind,id])=>kind==='sound'&&(id===139||id===140));
  assert.ok(cue);assert.equal(heard.length,count+1);
  assert.deepEqual(heard.at(-1),Buffer.from(expected[cue[1]-139]));seen.add(cue[1]);
  tick();
 }
 assert.deepEqual([...seen].sort(),[139,140]);
});

test('a whistled hatchling licks the nearby hand until the player moves it away',async t=>{
 const {world,pointer,cat,tick}=await hatchAuthoredAlderForHandInput(t,{width:700,configureScene:authoredHandResponse(15,213)});
 const actions=cat.being.sprite.trace=[];
 const followMouth=()=>{
  const mouth=oddballzCreatureBallPoint(cat.being,7,{...cat.rect});
  pointer.moveTo(mouth.x,mouth.y);
 };
 followMouth();pointer.leftDoubleClick();tick();
 for(let n=0;n<150&&cat.sm.state!==52;n++){
  if(cat.sm.state!==26)followMouth();
  tick();
 }
 assert.ok(world.brain.history.some(([,event,response])=>event===15&&response===213));
 assert.deepEqual([cat.gs.state,cat.sm.state,cat.field94b5],[13,52,5],JSON.stringify({
  globals:cat.gs.history,locals:cat.sm.history,actions:actions.slice(-6),cursor:world.resolveSprite(5).middle
 }));
 assert.ok(actions.some(([verb,id])=>verb==='play'&&id===219));
 pointer.moveTo(cat.field94d3+6,cat.field94d5);tick();
 assert.equal(cat.gs.state,7,'moving the hand beyond the five-pixel tolerance interrupts the lick');
});

test('a whistled chase reaches its catch cue at the bare hand and a coat stroke interrupts it',async t=>{
 const {game,world,pointer,cat,tick}=await hatchAuthoredAlderForHandInput(t,{width:700,configureScene:authoredHandResponse(15,197)});
 const {sprite,body}=cat.being,actions=sprite.trace=[];
 pointer.moveTo(cat.middle.x+60,cat.middle.y);pointer.leftDoubleClick();tick();
 for(let n=0;n<160&&!(cat.sm.state===4&&(sprite.cues&4));n++){
  if(cat.sm.state===4){
   const p=oddballzCreatureBallPoint(cat.being,22);pointer.moveTo(p.x,p.y);
  }else{
   const r=body.targetRectangle(cat.baseSize.width,cat.baseSize.height,1);
   pointer.moveTo((r.left+r.right)>>1,(r.top+r.bottom)>>1);
  }
  tick();
 }
 assert.deepEqual(cat.responsePacket.slice(0,3),[5,15,197]);
 assert.deepEqual([cat.gs.state,cat.sm.state,sprite.cues&4],[16,4,4]);
 assert.ok(actions.some(([verb,id])=>verb==='play'&&(id===505||id===610)));
 const r=world.resolveSprite(5).rect;
 assert.deepEqual([r.right-r.left,r.bottom-r.top,cat.attachedType],[0,0,0]);
 game.draw();
 const coat=oddballzCreatureBallPoint(cat.being,0);
 pointer.moveTo(coat.x,coat.y);pointer.leftDown();tick();
 assert.ok(cat.gs.history.some((state,i)=>state===6&&cat.gs.history[i+1]===16));
 pointer.leftUp();tick();assert.equal(world.held,0);
});

async function whistleForAuthoredReturn(t,dropX){
 const visit=await hatchAuthoredAlderForHandInput(t,{dropX,configureScene:authoredHandResponse(15,99)});
 const {world,pointer,cat,tick}=visit;
 pointer.moveTo(300,80);pointer.leftDoubleClick();tick();
 for(let n=0;n<30&&!(cat.gs.state===28&&cat.sm.state===25);n++)tick();
 assert.deepEqual(cat.transformationPacket.slice(1,3),[15,99]);
 assert.deepEqual([cat.gs.state,cat.sm.state],[28,25]);
 const point=world.resolveSprite(6),shelf=world.shelf.rect;
 // 10f0:164b..16f1 replaces the initial stand-off with the current lip.
 assert.deepEqual([point.shown,cat.field94b5,point.middle.x,point.middle.y],
  [0,6,oddballzFunnelX(shelf),shelf.top]);
 return visit;
}

test('an authored whistle response starts the walk back to the Incubator and a coat stroke interrupts it',async t=>{
 const {game,world,pointer,cat,tick}=await whistleForAuthoredReturn(t);
 game.draw();
 const coat=oddballzCreatureBallPoint(cat.being,0);
 assert.ok(oddballzCreaturePetBall(cat.being,{left:[1],x:[coat.x],y:[coat.y]})>=0);
 pointer.moveTo(coat.x,coat.y);pointer.leftDown();tick();
 assert.ok(cat.gs.history.some((state,i)=>state===6&&cat.gs.history[i+1]===28));
 assert.deepEqual([cat.inEgg,cat.shown,world.crate.out.length],[0,1,1]);
 pointer.leftUp();tick();assert.equal(world.held,0);
});

test('moving the compact Shelf interrupts an egg return and the right hand can recover that egg',async()=>{
 const bundle=await openAuthoredBundle(authoredPlaypenBundle({shelfWidth:256}));
 const scene=await loadOddballzPlaypen(bundle);
 Object.assign(scene,await loadOddballzHatching(bundle,scene,1));
 const game=createOddballzPlaypen(scene,{width:700,height:300}),{world,pointer}=game;
 const {shelf,crate,egg}=world,tick=()=>game.update();
 const slot=()=>oddballzCrateRects(crate,world.place).slots[0];
 const cell=slot();pointer.moveTo((cell.left+cell.right)>>1,(cell.top+cell.bottom)>>1);tick();
 pointer.leftDown();tick();assert.equal(egg.held,1);
 pointer.moveTo(oddballzFunnelX(shelf.rect),shelf.rect.top-90);tick();tick();
 assert.equal(crate.funnel,1);pointer.leftUp();tick();
 assert.deepEqual([egg.falling,egg.takeable,crate.funnelBusy],[1,0,1]);
 const grip={x:shelf.rect.left+3,y:shelf.rect.top+2};
 pointer.moveTo(grip.x,grip.y);tick();pointer.leftDown();tick();
 assert.equal(shelf.held,1);
 game.draw();
 const displayedFunnel={...shelf.paintedTray.funnel};
 pointer.moveTo(grip.x-60,grip.y);tick();
 assert.deepEqual([crate.funnel,crate.funnelBusy,egg.falling,egg.takeable,egg.z],[0,0,0,1,0]);
 assert.notEqual(oddballzCrateRects(crate,world.place).funnel.left,displayedFunnel.left);
 assert.deepEqual(world.funnel.rect,displayedFunnel);
 assert.equal(egg.holder,null);assert.deepEqual(crate.out,[{tray:1,slot:0}]);
 tick();pointer.leftUp();tick();
 pointer.moveTo(egg.middle.x,egg.middle.y);pointer.rightDown();tick();
 assert.deepEqual([egg.held,world.held],[1,1]);
 game.draw();
 const home=slot();pointer.moveTo((home.left+home.right)>>1,(home.top+home.bottom)>>1);tick();
 pointer.rightUp();tick();
 assert.equal(egg.holder,shelf);assert.deepEqual(crate.out,[]);
});

test('an authored hatchling jumps through a moved Incubator funnel without a sound table',async t=>{
 // Hatch left of the original funnel, where the Shelf can subsequently
 // slide under the creature without its right edge reaching the stage edge.
 const {world,pointer,cat,tick}=await whistleForAuthoredReturn(t,70),{shelf,crate}=world;
 const grip={x:shelf.rect.left+3,y:shelf.rect.top+2};
 const start=cat.heard.length;
 pointer.moveTo(grip.x,grip.y);tick();pointer.leftDown();tick();
 assert.equal(shelf.held,1);
 assert.ok(cat.heard.slice(start).some(([kind,event])=>kind==='event'&&event===2));
 // The gait's target rectangle follows the creature's posed head. Bring the
 // actual Shelf to that rectangle, keeping the same offset under the hand.
 for(let n=0;n<120&&cat.sm.state!==85;n++){
  const r=cat.being.body.targetRectangle(2*cat.baseSize.width,2*cat.baseSize.height,4);
  const x=(r.left+r.right)>>1,y=(r.top+r.bottom)>>1;
  pointer.moveTo(pointer.x+x-oddballzFunnelX(shelf.rect),pointer.y+y-shelf.rect.top);tick();
 }
 assert.equal(cat.sm.state,85,'two contacts with the walking target start the jump');
 pointer.moveTo(pointer.x,pointer.y-70);tick();tick();
 for(let n=0;n<30&&!cat.inEgg;n++)tick();
 assert.deepEqual([cat.inEgg,cat.shown,cat.sm.state,crate.out.length],[1,0,84,0]);
 pointer.leftUp();tick();assert.equal(world.held,0);
 assert.ok(cat.heard.slice(start).some(([kind,event])=>kind==='event'&&event===3));
});

test('a sustained moving stroke tickles the authored hatchling and releases its coat',async t=>{
 const painted=new Set();
 const {game,world,pointer,cat,tick}=await hatchAuthoredAlderForHandInput(t,{tutorial:true,async configureScene(scene,bundle){
  [scene.tipStrings,scene.eggTipTables]=await Promise.all([loadOddballzTextTips(bundle),loadOddballzEggTipTables(bundle)]);
  scene.measureTextHeight=()=>16;
  scene.textPlatform={systemColorIndex:n=>n,drawText:(_surface,bytes)=>painted.add(Buffer.from(bytes).toString('ascii'))};
 }});
 const {being}=cat;
 const choosePoint=direction=>{
  // Alder's visible balls 2 and 3 map to coat regions 8 and 9 at
  // 1160:1a51. Check the frontmost hit in the freshly drawn pose.
  for(const ball of direction>0?[2,3]:[3,2]){
   const point=oddballzCreatureBallPoint(being,ball);
   for(const dx of [3,2,1,0,-1,-2,-3])for(const dy of [0,2,-2]){
    const x=point.x+direction*dx,y=point.y+dy;
    const hit=oddballzCreaturePetBall(being,{left:[1],x:[x],y:[y]});
    if(hit===2||hit===3)return {x,y};
   }
  }
 };
 let pressed=false,active=false,promoted=false,tickling=false;
 for(let n=0;n<700&&!(promoted&&tickling);n++){
  game.draw();
  const point=choosePoint(n%2?1:-1);
  if(point){
   pointer.moveTo(point.x,point.y);
   if(!pressed){pointer.leftDown();pressed=true;}
  }
  tick();
  active||=cat.gs.state===6&&cat.sm.state===48;
  promoted||=cat.pettingHistory?.[0]>=3;
  tickling||=world.hand.set>=220&&world.hand.set<=229;
 }
 assert.deepEqual({pressed,active,promoted,tickling},{pressed:true,active:true,promoted:true,tickling:true});
 game.draw();
 assert.ok(painted.has('Hint '+0x2358),'taking the coat displays the petting instruction');
 assert.ok(painted.has('Hint '+0x2365),'repeated contact displays the tickling instruction');
 assert.deepEqual([world.shell.left[0],cat.held],[1,0]);
 pointer.leftUp();tick();
 assert.deepEqual([world.shell.left[0],cat.field7e53,world.held],[0,0,0]);
});

test('an authored hatchling notices a waving hand and reacts when picked up and shaken',async t=>{
 const {world,pointer,cat,tick}=await hatchAuthoredAlderForHandInput(t);
 const events=id=>cat.heard.filter(([kind,event])=>kind==='event'&&event===id).length;
 function shakeUntil(event){
  const before=events(event);
  // +20c gathers twenty hand directions and classifies them on its next tick.
  // Two full blocks cover a gesture that began part-way through the first.
  for(let n=0;n<43&&events(event)===before;n++){
   pointer.moveTo(n%2?240:210,n%2?100:90);tick();
  }
  assert.equal(events(event),before+1,`shake should raise event ${event}`);
 }
 assert.equal(world.held,0);
 shakeUntil(16);
 assert.equal(events(18),0);
 const pickup=oddballzCreatureBallPoint(cat.being,36);
 pointer.moveTo(pickup.x,pickup.y);pointer.rightDown();tick();
 assert.deepEqual([cat.held,cat.sm.state],[1,ODDBALLZ_STATE.dangling]);
 const bareHandEvents=events(16);
 shakeUntil(18);
 assert.deepEqual([cat.held,cat.sm.state,events(16)],[1,ODDBALLZ_STATE.dangling,bareHandEvents]);
 pointer.rightUp();tick();tick();
 assert.equal(cat.held,0);
});

test('an authored two-finger recall releases at the funnel before a replacement tap',async t=>{
 const bundle=await openAuthoredBundle(authoredPlaypenBundle({shelfWidth:256}));
 const scene=await loadOddballzPlaypen(bundle),width=375,height=300;
 Object.assign(scene,await loadOddballzHatching(bundle,scene,1));
 enableAuthoredFloorHatch(scene);
 let elapsed=0;
 t.mock.method(performance,'now',()=>elapsed);
 const game=createOddballzPlaypen(scene,{width,height},{readLocalTime:()=>new Date(2026,10,2,12)});
 const {world}=game,{cat,egg,crate,shelf,shell}=world,touch=bindAuthoredTouch(game);
 const tick=()=>{elapsed+=30;game.update();};
 const slot=oddballzCrateRects(crate,world.place).slots[0];
 const home={x:(slot.left+slot.right)>>1,y:(slot.top+slot.bottom)>>1},floor={x:210,y:100};
 touch('pointerdown',1,home);tick();
 assert.equal(egg.held,1);
 touch('pointermove',1,floor);tick();tick();
 touch('pointerup',1,floor);tick();
 for(let i=0;i<100&&!cat.active;i++)tick();
 assert.deepEqual([cat.active,cat.out,cat.shown],[1,1,1]);

 const anchor=oddballzCreatureBallPoint(cat.being,36);
 const second={x:anchor.x+20,y:anchor.y+20};
 touch('pointerdown',2,anchor);tick();
 touch('pointerdown',3,second);tick();tick();
 assert.deepEqual([cat.held,cat.sm.state],[1,ODDBALLZ_STATE.dangling]);
 const funnel={x:shelf.rect.left+40,y:shelf.rect.top-80};
 touch('pointermove',2,funnel);tick();tick();
 assert.equal(crate.funnel,1);

 // The new secondary tap belongs at the anchor's new point after both
 // right-up samples release the Cat into the funnel.
 const emptyFloor={x:width-40,y:floor.y},replacement={x:emptyFloor.x+20,y:emptyFloor.y+20};
 touch('pointerup',3,second);
 touch('pointermove',2,emptyFloor);
 touch('pointerdown',4,replacement);
 touch('pointerup',4,replacement);
 const sample=()=>[shell.x[0],shell.y[0],...shell.right.slice(0,2)];
 tick();
 assert.deepEqual([sample(),cat.held,cat.sm.state],
  [[funnel.x,funnel.y,0,1],1,ODDBALLZ_STATE.dangling]);
 tick();
 assert.deepEqual([sample(),cat.held,cat.sm.state],
  [[funnel.x,funnel.y,0,0],0,ODDBALLZ_STATE.suckedIntoFunnel]);
 assert.ok(emptyFloor.x>oddballzCreaturePickupRect(cat.being).right);
 tick();
 assert.deepEqual([sample(),cat.held],[[emptyFloor.x,emptyFloor.y,1,0],0]);
 touch('pointerup',2,emptyFloor);
 for(let i=0;i<100&&!cat.inEgg;i++)tick();
 assert.deepEqual([cat.inEgg,cat.shown,world.held,crate.out,egg.holder===shelf],[1,0,0,[],true]);
 assert.equal(game.draw().surface.pixels[home.y*width+home.x],71);
});

test('a fresh right press catches an authored creature falling into the funnel',async t=>{
 const bundle=await openAuthoredBundle(authoredPlaypenBundle({shelfWidth:256}));
 const scene=await loadOddballzPlaypen(bundle),width=375,height=300;
 Object.assign(scene,await loadOddballzHatching(bundle,scene,1));
 enableAuthoredFloorHatch(scene);
 let elapsed=0;
 t.mock.method(performance,'now',()=>elapsed);
 const game=createOddballzPlaypen(scene,{width,height},{readLocalTime:()=>new Date(2026,10,2,12)});
 const {world,pointer}=game,{cat,egg,crate,shelf}=world;
 const tick=()=>{elapsed+=30;game.update();};
 const slot=oddballzCrateRects(crate,world.place).slots[0];
 const home={x:(slot.left+slot.right)>>1,y:(slot.top+slot.bottom)>>1};
 pointer.moveTo(home.x,home.y);tick();pointer.leftDown();tick();
 assert.equal(egg.held,1);
 pointer.moveTo(210,100);tick();tick();pointer.leftUp();tick();
 for(let i=0;i<100&&!cat.active;i++)tick();
 assert.deepEqual([cat.code,cat.active,cat.out,cat.shown],['AA',1,1,1]);

 function pickUpAlder(){
  const point=oddballzCreatureBallPoint(cat.being,36);
  pointer.moveTo(point.x,point.y);pointer.rightDown();tick();
  assert.deepEqual([cat.held,world.held,cat.sm.state],[1,1,ODDBALLZ_STATE.dangling]);
 }
 function releaseAtFunnel(){
  pointer.moveTo(shelf.rect.left+40,shelf.rect.top-80);tick();tick();
  assert.equal(crate.funnel,1);
  pointer.rightUp();tick();
  assert.equal(cat.sm.state,ODDBALLZ_STATE.dangling);
  tick();
  assert.deepEqual([cat.held,world.held,cat.sm.state,cat.out,crate.funnelBusy],
   [0,0,ODDBALLZ_STATE.suckedIntoFunnel,0,1]);
 }
 pickUpAlder();releaseAtFunnel();
 const initialFall=cat.funnelFall;
 tick();
 assert.equal(cat.sm.state,ODDBALLZ_STATE.suckedIntoFunnel);
 assert.ok(cat.funnelFall>initialFall,'the Cat advances into the funnel before the recatch');

 // 10e0:5d93–5e55 still takes the usual pickup branch while the Cat
 // is falling. Leaving local 37 clears the funnel's busy flag.
 const beforeCatch=world.trace.length;
 pickUpAlder();
 assert.equal(cat.sm.history[1],ODDBALLZ_STATE.suckedIntoFunnel);
 assert.deepEqual([cat.inEgg,cat.shown,crate.funnelBusy,crate.out],[0,1,0,[{tray:1,slot:0}]]);
 assert.ok(world.trace.slice(beforeCatch).some(([kind,note])=>kind==='sound'&&note==='funnel closes'));
 pointer.moveTo(210,100);tick();tick();
 assert.deepEqual([crate.funnel,cat.held,world.held],[0,1,1]);

 releaseAtFunnel();
 for(let i=0;i<100&&!cat.inEgg;i++)tick();
 assert.deepEqual([cat.inEgg,cat.shown,world.held,crate.funnel,crate.out,egg.holder===shelf],
  [1,0,0,0,[],true]);
 assert.equal(game.draw().surface.pixels[home.y*width+home.x],71);
});

test('an imported authored egg hatches at its saved age and grows on the next visit',async t=>{
 const {indexedDB}=memoryOrigin(),openStorage=()=>openOddballzStorage({indexedDB});
 const bundle=await openAuthoredBundle(authoredPlaypenBundle({shelfWidth:256,ageModels:true}));
 const profile=Buffer.from('[ODDBALLZ]\r\nAge=94\r\nLast Day=18\r\nLast Month=11\r\nLast Year=126\r\n','ascii');
 let elapsed=0;
 t.mock.method(performance,'now',()=>elapsed);

 async function visit(day,age,scales){
  const scene=await loadOddballzPlaypen(bundle);
  Object.assign(scene,await loadOddballzHatching(bundle,scene,1));
  enableAuthoredFloorHatch(scene);
  const close=await bindOddballzCreatureProfiles(scene,{openStorage,onFailure:assert.fail}),writes=[];
  try{
   const save=scene.writeCreatureProfile;
   scene.writeCreatureProfile=delta=>{const write=save(delta);writes.push(write);return write;};
   const game=createOddballzPlaypen(scene,{width:375,height:300},{readLocalTime:()=>new Date(2026,10,day,12)});
   const {world,pointer}=game,{cat,egg,crate,shelf}=world;
   const tick=()=>{elapsed+=30;game.update();};
   const {tray,slot}=scene.eggs[0];
   if(day===18)await scene.importEggProfile({tray,slot:slot-1,...readOddballzEggProfile(profile)});
   const home=oddballzCrateRects(crate,world.place).slots[slot-1];
   pointer.moveTo((home.left+home.right)>>1,(home.top+home.bottom)>>1);tick();pointer.leftDown();tick();
   assert.deepEqual([egg.code,egg.held],['AA',1]);
   pointer.moveTo(210,100);tick();tick();pointer.leftUp();tick();
   for(let i=0;i<100&&!cat.out;i++)tick();
   tick();
   assert.deepEqual([cat.out,cat.shown,cat.age,cat.lastAge],[1,1,age,age]);
   assert.deepEqual([cat.being.model.scale,cat.being.model.ballScale],scales);

   const pickup=oddballzCreatureBallPoint(cat.being,36);
   pointer.moveTo(pickup.x,pickup.y);pointer.rightDown();tick();assert.equal(cat.held,1);
   pointer.moveTo(shelf.rect.left+40,shelf.rect.top-80);tick();tick();pointer.rightUp();tick();tick();
   for(let i=0;i<100&&!cat.inEgg;i++)tick();
   assert.deepEqual([cat.inEgg,cat.shown,crate.out],[1,0,[]]);
   assert.ok(writes.length,'the returned creature saved its visit');
  }finally{try{await Promise.all(writes);}finally{close();}}
 }

 await visit(18,94,[118,109]);
 await visit(19,100,[120,110]);
 const storage=await openStorage();
 try{
  const {integers}=await storage.readCreatureProfiles();
  assert.deepEqual([20,55,56,57].map(id=>integers.get('1/0/'+id)),[100,19,11,126]);
 }finally{storage.close();}
});
