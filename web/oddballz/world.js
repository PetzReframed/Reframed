// The playpen as the program runs it from a first start (milestone 6; ODDBALLZ.WAD, addresses are Ghidra
// selector:offset): the shelf with its crate of eggs, the one egg sprite, the funnel, the creature (in its egg until
// one hatches), the hand (cursor.js) and the pointer (input.js), stepped one WM_TIMER message at a time in the order of
// 11a0:407e mode 0 and drawn in the stage's order (1080:18ac, 1080:19f5). Everything here is plain data (numbers,
// strings, arrays) apart from the art it draws with, so a later milestone can save it.
import {createOddballzShell,sampleOddballzShell} from './input.js';
import {createOddballzCursor,setOddballzCursor,goOddballzCursor,playOddballzCursor,resetOddballzCursor,tickOddballzCursor,ODDBALLZ_CURSOR_RESOURCE} from './cursor.js';
import {createOddballzSprite,createOddballzEgg,createOddballzCrate,oddballzCrateRects,oddballzEggsAtHome,pointOddballzEgg,updateOddballzEgg,updateOddballzFunnel,
 putOddballzSpriteAway,setOddballzSpriteRect,moveOddballzSprite,ODDBALLZ_Z} from './egg.js';
import {createOddballzCat,startOddballzCat,tickOddballzCat,queueOddballzEvent} from './states.js';
import {createOddballzBallz} from './ballz.js';
import {readOddballzScripts,createOddballzScriptSprite} from './script.js';
import {createOddballzCreature,oddballzCreatureDrawing} from './creature.js';
import {drawOddballzBallzFrame} from './draw.js';
import {oddballzShelfPlace,oddballzShelfKeptInside,drawOddballzShelf,drawOddballzFrame,drawOddballzBackground,createOddballzSurface} from './playpen.js';
const s16=v=>(v<<16)>>16;
// scene: what bundle.js loads (palette, shelf, eggs with their filmstrips, the background's tile, the funnel's
// filmstrip, the creatures that can hatch); random: the C library's stream (after the drawing surface's span tables).
export function createOddballzWorld(scene,stage,random){
 const size={width:stage.width,height:stage.height},base=scene.shelf.named('ShlfA');
 const shell=createOddballzShell(size),hand=createOddballzCursor();
 const world={scene,stage:size,shell,hand,random,held:0,grabWait:0,updates:0,retail:true,screenSaver:false,trace:[],
  place:oddballzShelfKeptInside(size,oddballzShelfPlace(size,base),base),shelfWidth:base.width,
  crate:createOddballzCrate(scene.shelf,scene.eggs),egg:createOddballzEgg(),funnel:createOddballzSprite(2),cat:createOddballzCat(),catSprite:null};
 world.shelf={type:1,z:ODDBALLZ_Z.shelf,shown:1,get rect(){return oddballzCrateRects(world.crate,world.place).shelf;}};
 world.funnel.takeable=0;putOddballzSpriteAway(world.funnel,1);world.funnel.z=ODDBALLZ_Z.funnel;
 // The stage's list (1080:1647 puts each new sprite at the front; made shelf, funnel, ..., cat, ..., egg).
 world.list=[world.egg,world.cat,world.funnel,world.shelf];
 // Start-up (11b0:18a3): the pointing hand; the creature's set-up (10c0:0fcf) makes the hand's delay 1 and its script
 // sprite (1068:10d0: 150 random numbers); then its global state (11a0:1bbb): egg.
 setOddballzCursor(hand,0,shell);hand.delay=1;
 world.catSprite=createOddballzScriptSprite(random);
 bindWorld(world);startOddballzCat(world);
 // The window's first painting (WM_PAINT, 1080:138c) draws the shelf, which gives the egg in it the crate's rectangle.
 if(world.egg.holder==='shelf')setOddballzSpriteRect(world.egg,oddballzCrateRects(world.crate,world.place).crate,world.stage);
 return world;
}
function bindWorld(w){
 w.note=(...what)=>{w.trace.push(what);};
 // +0x1d0 (1130:21cc): with reset the pointing hand at once (1038:0cfb), then toward resting hand base (1038:08f1).
 w.cursor=(base,reset)=>{if(reset)setOddballzCursor(w.hand,0,w.shell);goOddballzCursor(w.hand,base,w.shell);};
 w.cursorGo=base=>goOddballzCursor(w.hand,base,w.shell);w.cursorReset=keep=>resetOddballzCursor(w.hand,keep);w.cursorRun=(r,hold)=>playOddballzCursor(w.hand,r,hold,w.shell);
 w.event=n=>queueOddballzEvent(w.cat,n);
 w.strips=code=>w.scene.eggs.find(egg=>egg.code===code)?.filmstrip??(()=>{throw Error(`The bundle has no egg ${code}.`);})();
 w.moveEgg=(x,y)=>moveOddballzSprite(w.egg,x,y,w.stage);
 // 10c0:1408: the egg's creature loaded (its LNZ, its egg's scripts: 1068:2d9a draws its random numbers), its middle
 // put on the egg's (1130:0373). An egg whose creature the port cannot draw yet is not hatched (see canHatch).
 w.loadCreature=code=>{
  const c=w.scene.creatures?.get(code)??(()=>{throw Error(`The creature of egg ${code} is not in the bundle.`);})();
  const being=createOddballzCreature({model:c.model,ballz:createOddballzBallz(w.scene.header,c.model),header:w.scene.header,animations:w.scene.animations,library:readOddballzScripts(c.scripts),
   random:w.random,stage:w.stage,frame:w.scene.standFrame,scene:{...w.scene.drawing,textures:c.textures},sprite:w.catSprite});
  w.cat.being=being;w.cat.code=code;w.cat.name=c.name;
 };
 w.centreCat=(x,y)=>{const r=w.cat.being.rect,dy=s16(y-Math.trunc((r.bottom+r.top)/2)),dx=s16(x-Math.trunc((r.right+r.left)/2));r.left+=dx;r.right+=dx;r.top+=dy;r.bottom+=dy;};
 w.afterScript=()=>{const b=w.cat.being;b.pose=b.poseOf(b.state);b.updates++;};
 w.canHatch=code=>!!w.scene.creatures?.has(code);
}
// 1080:18ac: for i = 1 .. n-1, for j = i .. n-1: sprite j goes before sprite j-1 when its bottom plus z is above
// sprite j-1's top plus z (so this is not a full sort; it runs every update).
const rectOf=s=>s===undefined?null:(s.type===8?(s.being?s.being.rect:{left:0,top:0,right:0,bottom:0}):s.rect);
export function sortOddballzSprites(list){
 for(let i=1;i<list.length;i++)for(let j=i;j<list.length;j++){
  const a=list[j],b=list[j-1];if(rectOf(a).bottom+a.z<rectOf(b).top+b.z){list[j-1]=a;list[j]=b;}
 }
}
// One update (one WM_TIMER message: 11b0:286e(0), 11a0:407e mode 0): the pointer read (input.js), the hand's step
// (1038:0dad), each sprite's pointer handling (+0xf0) from the last of the list to the first, the fixed objects'
// updates (+0xf4: the shelf, the funnel, the egg, then the creature), the stage's order. The shelf's drawing then gives
// the egg in the shelf the crate's rectangle (1150:4b86).
export function updateOddballzWorld(w,pointer){
 sampleOddballzShell(w.shell,pointer);
 tickOddballzCursor(w.hand,w.shell);
 for(let i=w.list.length-1;i>=0;i--)if(w.list[i]===w.egg)pointOddballzEgg(w.egg,w);
 updateOddballzFunnel(w);
 updateOddballzEgg(w.egg,w);
 tickOddballzCat(w);
 sortOddballzSprites(w.list);
 if(w.egg.holder==='shelf')setOddballzSpriteRect(w.egg,oddballzCrateRects(w.crate,w.place).crate,w.stage);
 w.updates++;
}
// A new size of the window (WM_SIZE, then the next update): the stage takes it; the shelf's strip is kept inside
// (1130:0739 from 1150:1cf4).
export function resizeOddballzWorld(w,stage){
 const base=w.scene.shelf.named('ShlfA');w.stage.width=stage.width;w.stage.height=stage.height;w.shell.width=stage.width;w.shell.height=stage.height;
 w.place=oddballzShelfKeptInside(w.stage,w.place,base);
 if(w.cat.being)w.cat.being.stage={...w.stage};
}
// The stage drawn (1080:19f5): the background, then the sprites shown in the list's order, the first under the rest.
// The shelf draws its funnel frame only while the funnel sprite is not out, and the eggs at home; the funnel sprite
// "FunlA" at its rectangle; the egg its filmstrip's frame at its rectangle's corner; the creature its frame.
export function drawOddballzWorld(w,background=null){
 const {scene,stage}=w,surface=createOddballzSurface(stage.width,stage.height),clear=scene.colours.index(253);
 if(background&&background.width===stage.width&&background.height===stage.height)surface.pixels.set(background.pixels);else drawOddballzBackground(surface,scene.tile);
 for(const s of w.list){
  if(s===w.shelf)drawOddballzShelf(surface,scene.shelf,{clear,place:w.place,funnel:!w.crate.funnel,eggs:oddballzEggsAtHome(w.crate).sort((a,b)=>a.slot-b.slot)});
  else if(s===w.funnel){if(s.shown)drawOddballzFrame(surface,scene.funnel.named('FunlA'),s.rect.left,s.rect.top,clear);}
  else if(s===w.egg){if(s.shown&&s.player)drawOddballzFrame(surface,s.player.strip.frames[s.player.current],s.rect.left,s.rect.top,clear);}
  else if(s===w.cat){if(s.shown&&s.being)drawOddballzBallzFrame(surface,s.being.scene,oddballzCreatureDrawing(s.being));}
 }
 return{surface,shelf:{x:w.place.x,y:w.place.y,width:w.shelfWidth,height:scene.shelf.named('ShlfA').height}};
}
// The cursor the page shows: the window class's (the one set last), as the resource number.
export const oddballzWorldCursor=w=>w.hand.classCursor===null?null:ODDBALLZ_CURSOR_RESOURCE+w.hand.classCursor;
