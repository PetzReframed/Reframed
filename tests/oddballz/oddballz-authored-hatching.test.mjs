import test from 'node:test';
import assert from 'node:assert/strict';
import {bindOddballzCreatureProfiles,bindOddballzPlaypenPointer} from '../../web/oddballz/app.js';
import {openOddballzBundle,loadOddballzPlaypen,loadOddballzHatching,ODDBALLZ_BUNDLE_ROUTE} from '../../web/oddballz/bundle.js';
import {oddballzCreatureBallPoint,oddballzCreaturePickupRect,oddballzCreaturePetBall} from '../../web/oddballz/creature.js';
import {createOddballzPlaypen,ODDBALLZ_SHELF_TOYS} from '../../web/oddballz/playpen.js';
import {createOddballzSprite,oddballzCrateRects,oddballzEggsAtHome,oddballzOnCrate,setOddballzSpriteRect} from '../../web/oddballz/egg.js';
import {createOddballzDropper,createOddballzLightSwitch} from '../../web/oddballz/physical-owner.js';
import {createOddballzShelfSound} from '../../web/oddballz/shelf-sound.js';
import {ODDBALLZ_STATE} from '../../web/oddballz/states.js';
import {readOddballzEggProfile} from '../../web/oddballz/egg-profile-import.js';
import {openOddballzStorage} from '../../web/oddballz/storage.js';
import {authoredPlaypenBundle} from './oddballz-authored-playpen-bundle.mjs';
import {memoryOrigin} from './oddballz-origin-storage-model.mjs';

async function openAuthoredBundle(authored){
 const origin=process.env.ODDBALLZ_FIXTURE_ORIGIN;
 if(origin&&!authored)return openOddballzBundle({fetch:(route,options)=>fetch(new URL(route,origin),options)});
 const {manifest,blobs}=authored??authoredPlaypenBundle({secondEgg:true});
 return openOddballzBundle({fetch:async url=>{
  if(url===ODDBALLZ_BUNDLE_ROUTE+'manifest.json')return Response.json(manifest);
  const bytes=blobs.get(url.slice(ODDBALLZ_BUNDLE_ROUTE.length));
  return bytes?new Response(bytes):new Response(null,{status:404});
 }});
}

// A small authored table enables the ordinary Brain receiver without a retail WAD.
// Response 181 admits the event to the history without causing an activity.
function enableAuthoredBrain(scene,eventIds){
 const events=new Uint8Array(3960).fill(255),words=new DataView(events.buffer);
 for(const event of eventIds){
  const offset=event*20;
  words.setInt16(offset,25,true);words.setInt16(offset+2,181,true);words.setInt16(offset+4,100,true);
 }
 scene.brainDefaults={events,responses:new Uint8Array(716),groups:new Uint8Array(600)};
 scene.resolveTransformation=()=>null;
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

function bindAuthoredTouch(game,canvas=new EventTarget()){
 const {width,height}=game.world.stage,bounds={left:12,top:24,width:width/2,height:height/2};
 Object.assign(canvas,{dataset:{},getBoundingClientRect:()=>bounds});
 bindOddballzPlaypenPointer({canvas,win:new EventTarget(),playpen:game});
 return (type,pointerId,{x,y},timeStamp=1000+30*game.updates)=>{
  const event=Object.assign(new Event(type,{cancelable:true}),{pointerType:'touch',pointerId,
   clientX:bounds.left+x/2,clientY:bounds.top+y/2});
  Object.defineProperty(event,'timeStamp',{value:timeStamp});
  canvas.dispatchEvent(event);
 };
}

test('an authored floor egg can be picked up and thrown with either mouse button',async()=>{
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

test('narrowing the authored playpen makes the loose egg pickable on the first resized update',async()=>{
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

test('releasing the other mouse button over an authored egg leaves it home until a fresh press',async()=>{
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

test('an authored tray touch uses its press position at the slot edge',async()=>{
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

test('cancelling an authored egg drag places the egg before a replacement touch reaches the tray',async t=>{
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

test('a fresh double-click whistles after the authored egg grab timer expires',async()=>{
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
 const bundle=await openAuthoredBundle(authoredPlaypenBundle({shelfWidth:256}));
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
 pointer.leftUp();game.update();
 assert.deepEqual([crate.funnelBusy,egg.falling,egg.takeable],[1,1,0]);
 // Entry disables takeability (1158:09a7). Neither the common left
 // press nor the Egg's right press (1158:0269) can take the falling shell.
 for(const button of ['left','right']){
  const point={...egg.middle};
  pointer.moveTo(point.x,point.y);pointer[button+'Down']();game.update();
  const {shell}=world;
  assert.deepEqual([shell.x[0],shell.y[0],...shell[button].slice(0,2)],[point.x,point.y,1,0]);
  assert.deepEqual([crate.funnelBusy,egg.falling,egg.takeable,egg.held,world.held],[1,1,0,0,0]);
  assert.ok(egg.middle.y>point.y,`${button} press lets the shell keep falling`);
  pointer[button+'Up']();game.update();
 }
 for(let i=0;i<100&&egg.falling;i++){game.update();game.draw();}
 assert.deepEqual([crate.out,crate.funnel,crate.funnelBusy,egg.falling,egg.holder===world.shelf],[[],0,0,0,true]);
 assert.equal(pixel(x,y),71,'the returned egg is visible in its tray');
});

test('the authored LightSwitch restarts the darkness timer and posts event 164 at update 2520',async t=>{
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

test('an authored Flavorizer drag distinguishes a drop from a throw at the post-friction cutoff',async()=>{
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

test('the held authored tray egg wobbles and can return before its first hatch',async t=>{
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
 pointer.moveTo(...home);tick();pointer.leftUp();tick();
 assert.equal(egg.holder,world.shelf);
 assert.deepEqual([crate.out,cat.shown,cat.being.sprite.library],[[],0,null]);
 assert.equal(game.draw().surface.pixels[home[1]*375+home[0]],71,'the unopened egg is visible in its tray again');
});

test('the authored packet hatches Alder from the floor through original response 101',async t=>{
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
  pointer.leftUp();tick();
  assert.deepEqual([cat.sm.state,cat.active,cat.out,cat.field946b],[ODDBALLZ_STATE.exitEgg,0,0,0]);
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
