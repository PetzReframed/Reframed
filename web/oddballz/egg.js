// The egg and the egg crate (ODDBALLZ.WAD; addresses are Ghidra selector:offset): the egg sprite (PETZ\OTOYSPR.CPP,
// EggSprite, vtable 1158:d466), what it shares with every toy (the sprite base, segment 1130: being picked up with the
// pointer, carried, let go, thrown, sliding to a stop off the stage's edges), its filmstrip's animation
// (XPLAT\XFLMSTRP.CPP, segment 1048) and the crate's and the funnel's part of the shelf (PETZ\OSHELF.CPP, segment 1150).
// The program has one egg sprite: while no egg is out it lies hidden in the shelf with the crate's rectangle, so a
// press anywhere on the crate takes it out; it then becomes the egg of the slot under the pointer.
import {oddballzPressed,oddballzReleased} from './input.js';
const s16=v=>(v<<16)>>16,half=(a,b)=>Math.trunc((a+b)/2),inside=(r,x,y)=>!(x<r.left||r.right<x||y<r.top||r.bottom<y);
// The program's constants (DS:42xx, DS:45xx): its 15-digit pi, 2 pi and pi / 2 (as M4's turning tables), the speed
// below which a sprite stops (0.5), the base friction (0.85; the egg's 0.95), the fastest throw (200.0f), the fastest
// let-go that is still a drop and not a throw (50.0f), the funnel's fall (1.25f times faster each update).
const PI=3.14159265358979,TWO_PI=6.28318530717959,HALF_PI=1.5707963267949;
export const ODDBALLZ_SPRITE_PHYSICS=Object.freeze({stop:0.5,friction:0.85,eggFriction:0.95,throwMost:200,dropMost:50,funnelFall:1.25});
export const ODDBALLZ_Z=Object.freeze({held:10000,away:-11000,shelf:-10000,funnel:-20000,fallingIntoFunnel:-10400,dangling:5000});
const f32=Math.fround;
// __ftol (1000:147f): the x87 chopped toward zero; 16 bits kept.
const ftol=v=>s16(Math.trunc(v));

// ---- The filmstrip's animation (Filmstrip, vtable 1048:4549) ----
// A stack of frame numbers (+0x4a), the frame shown (+0x54) and whether a step has been taken since the stack was last
// emptied (+0x50). The frames' rectangles are in the filmstrip's shared coordinates (its FLH, 40 bytes a frame: the
// rectangle, a name, flags at +32: 4 ends a sequence).
export function createOddballzFilmstripPlayer(strip){return{strip,words:[],pos:0,top:0,current:0,stepped:0};}
const frameIndex=(p,name)=>p.strip.frames.findIndex(frame=>frame.name===name);
function compactPlayer(p){if(p.pos!==0){p.words.splice(0,p.pos);p.top-=p.pos;p.pos=0;}}
// +0x28 (1048:0e8d): the stack emptied, no step taken.
export function clearOddballzFilmstrip(p){p.words.length=0;p.pos=p.top=0;p.stepped=0;}
// +0x38 (1048:46d4 -> 0d51): the frames of the sequence that starts with the frame named name, up to the first with flag
// 4 (1048:0d16: just the one frame when none has it), pushed (compacted first). An unknown name pushes nothing.
export function queueOddballzFilmstrip(p,name){
 const at=frameIndex(p,name);if(at<0)return;
 compactPlayer(p);let end=at;while(end<p.strip.frames.length&&!(p.strip.frames[end].flags&4))end++;
 const count=end>=p.strip.frames.length?1:end-at+1;
 for(let i=at;i<at+count;i++){p.words[p.top++]=i;}
}
// +0x4c (1048:478a).
export const oddballzFilmstripIdle=p=>p.top===p.pos;
// +0x44 (1048:0ee2): the next frame. The first step after the stack was emptied centres the frame's rectangle on the
// sprite's (halves cut toward zero); later steps move the sprite's rectangle as the frames' rectangles move (1048:1134).
// Answers the new rectangle, or null when nothing was left (the step is then taken).
export function stepOddballzFilmstrip(p,rect){
 if(p.top===p.pos){p.stepped=1;return null;}
 const next=p.words[p.pos++],f=p.strip.frames[next];let out;
 if(p.stepped===0){
  const dy=s16(half(rect.bottom,rect.top)-half(f.bottom,f.top)),dx=s16(half(rect.right,rect.left)-half(f.right,f.left));
  out={left:s16(f.left+dx),top:s16(f.top+dy),right:s16(f.right+dx),bottom:s16(f.bottom+dy)};
 }else{
  const o=p.strip.frames[p.current],left=s16(rect.left+(f.left-o.left)),top=s16(rect.top+(f.top-o.top));
  out={left,top,right:s16(f.right-f.left+left),bottom:s16(f.bottom-f.top+top)};
 }
 p.current=next;p.stepped=1;return out;
}

// ---- The sprite base (XSprite, segment 1130) ----
// A sprite: its type (+0x5a), its rectangle (+0x6d..+0x73) and middle (+0x69), z (+0x5d; with the rectangle, the
// stage's order), shown (+0xa5), the sprite that holds it (+0x77: 'shelf', 'limbo', 'egg', or null), whether the
// pointer can take it (+0x7e41), held by the left (+0x7e43) or right button (+0x7e45), the same of the update before
// (+0x7e69, +0x7e6b, +0x7e71: taken at the start of its pointer handling), its speed and direction (+0x7f25,
// +0x7f2d), friction (+0x7f35), the spread of a bounce (+0x7f3d), the parts of a pixel not yet moved (+0x7f15,
// +0x7f1d), where it is held from (+0x7e53..+0x7e59) and its last ten places (+0x7e75).
export function createOddballzSprite(type){
 return{type,rect:{left:0,top:0,right:0,bottom:0},middle:{x:0,y:0},z:0,shown:1,holder:null,takeable:1,held:0,heldRight:0,
  was:{held:0,heldRight:0,holder:null},speed:0,angle:0,friction:ODDBALLZ_SPRITE_PHYSICS.friction,spread:1,fraction:{x:0,y:0},
  hold:{started:0,x:0,y:0},places:Array.from({length:10},()=>({x:0,y:0})),offStage:0};
}
// +4 (1130:0541): the rectangle (and its middle; +0x75 marks a rectangle wholly off the stage).
export function setOddballzSpriteRect(sprite,rect,stage){
 const r=sprite.rect={left:s16(rect.left),top:s16(rect.top),right:s16(rect.right),bottom:s16(rect.bottom)};sprite.middle={x:half(r.right,r.left),y:half(r.bottom,r.top)};
 sprite.offStage=Math.max(r.left,0)<Math.min(r.right,stage.width)&&Math.max(r.top,0)<Math.min(r.bottom,stage.height)?0:1;
}
// +8 (1130:0373): moved so that its middle is (x, y).
export function moveOddballzSprite(sprite,x,y,stage){
 const r=sprite.rect,dy=s16(y-half(r.bottom,r.top)),dx=s16(x-half(r.right,r.left));
 setOddballzSpriteRect(sprite,{left:r.left+dx,top:r.top+dy,right:r.right+dx,bottom:r.bottom+dy},stage);
}
// +0x124 (1130:0739, a sprite without the shelf's strip): kept inside the stage, left then right, top then bottom.
export function keepOddballzSpriteInside(sprite,stage){
 let {left,top,right,bottom}=sprite.rect;const was={...sprite.rect};
 if(left<0){right+=-left;left=0;}
 if(stage.width<right){left+=stage.width-right;right=stage.width;}
 if(top<0){bottom+=-top;top=0;}
 if(stage.height<bottom){top+=stage.height-bottom;bottom=stage.height;}
 if(left!==was.left||right!==was.right||top!==was.top||bottom!==was.bottom)setOddballzSpriteRect(sprite,{left,top,right,bottom},stage);
}
// +0x1dc (1130:22a2): put away into the shelf (hidden, z -11000) or taken out of it (shown, held by nothing, z 0).
export function putOddballzSpriteAway(sprite,away){
 if(away){sprite.z=ODDBALLZ_Z.away;sprite.holder='shelf';sprite.shown=0;}else{sprite.z=0;sprite.holder=null;sprite.shown=1;}
}
// The edges of 10c0:5eb2.. (virtuals +0x150..+0x16c): held by the left button since this update (+0x150), let go
// (+0x158); the right button's (+0x154, +0x15c); taken out of what held it (+0x168), put into something (+0x16c).
export const oddballzSpriteEdges=s=>({grabbed:!s.was.held&&!!s.held,dropped:!!s.was.held&&!s.held,grabbedRight:!s.was.heldRight&&!!s.heldRight,droppedRight:!!s.was.heldRight&&!s.heldRight,
 leftHolder:s.was.holder!==null&&s.holder===null,enteredHolder:s.was.holder===null&&s.holder!==null});
// +0x184 (1130:0b58): speed and direction from a step (dx, dy): the root of the float sum of squares, atan2(dy, dx);
// only the x part of the fraction is cleared (the program clears +0x7f15 twice). take=1 is 1130:0ed6's throw (+0x18c
// 1130:0d0a), which then limits the speed to 200.
export function pushOddballzSprite(sprite,dx,dy,most=Infinity){
 const sum=f32(dy*dy+dx*dx);sprite.speed=sum===0?0:Math.sqrt(sum);sprite.angle=dx===0&&dy===0?0:Math.atan2(dy,dx);sprite.fraction.x=0;
 if(most<sprite.speed)sprite.speed=most;
}
// +0x1f0 (1130:2aa1): one step along the speed and direction (both as floats), the parts of a pixel kept.
function stepAlong(sprite,speed,angle,stage){
 const s=f32(speed),a=f32(angle),{x:x0,y:y0}=sprite.middle;
 const X=Math.cos(a)*s+x0,Y=Math.sin(a)*s+y0;let xi=ftol(X),yi=ftol(Y);
 sprite.fraction.x=X-xi+sprite.fraction.x;sprite.fraction.y=Y-yi+sprite.fraction.y;
 xi=ftol(sprite.fraction.x+xi);yi=ftol(sprite.fraction.y+yi);
 sprite.fraction.x-=ftol(sprite.fraction.x);sprite.fraction.y-=ftol(sprite.fraction.y);
 moveOddballzSprite(sprite,xi,yi,stage);
}
// +0x1ec (1130:253f): an update's slide. Below 0.5 the sprite stops; else friction, the direction within -pi..pi, the
// step, then the edges: past the left edge going left, or the right going right, it comes back in and its direction
// turns about the vertical (pi - a); past the top going up or the bottom going down, about the horizontal (-a). A turned
// direction is spread by (rand() % (spread * 1000)) / 1000 - spread / 2 when the sprite has a spread (the egg has none).
export function slideOddballzSprite(sprite,stage,random){
 if(sprite.speed<ODDBALLZ_SPRITE_PHYSICS.stop&&-ODDBALLZ_SPRITE_PHYSICS.stop<sprite.speed){sprite.speed=0;return;}
 sprite.speed=sprite.friction*sprite.speed;
 while(PI<sprite.angle)sprite.angle-=TWO_PI;
 while(sprite.angle<-PI)sprite.angle+=TWO_PI;
 stepAlong(sprite,sprite.speed,sprite.angle,stage);
 const r=sprite.rect,before=sprite.angle;let dx=0,dy=0;
 if(r.left<0&&!(sprite.angle<=HALF_PI&&sprite.angle>=-HALF_PI)){dx+=0-r.left;sprite.angle=PI-sprite.angle;}
 if(stage.width<r.right&&sprite.angle>-HALF_PI&&sprite.angle<HALF_PI){dx+=stage.width-r.right;sprite.angle=PI-sprite.angle;}
 if(r.top<0&&sprite.angle>-PI&&sprite.angle<0){dy+=0-r.top;sprite.angle*=-1;}
 if(stage.height<r.bottom&&0<sprite.angle&&sprite.angle<PI){dy+=stage.height-r.bottom;sprite.angle*=-1;}
 setOddballzSpriteRect(sprite,{left:r.left+dx,top:r.top+dy,right:r.right+dx,bottom:r.bottom+dy},stage);
 if(sprite.angle!==before&&sprite.spread!==0){const n=random.next(),m=ftol(sprite.spread*1000);sprite.angle=(s16(n%m)/1000-sprite.spread/2)+sprite.angle;}
 while(PI<sprite.angle)sprite.angle-=TWO_PI;
 while(sprite.angle<-PI)sprite.angle+=TWO_PI;
}
// 1130:1429 for a sprite without pushes or jumps (the egg): free (held by nothing and nobody), it slides; held, it
// follows the pointer (its first update held keeps its middle as the place it is held at; each later one adds the
// pointer's move since the update before, puts the middle there and keeps it inside the stage). Then its place, with
// the parts of a pixel, goes first in its last ten.
export function updateOddballzSprite(sprite,shell,stage,random){
 if(!sprite.held&&sprite.holder===null)slideOddballzSprite(sprite,stage,random);
 if(sprite.takeable&&sprite.held){
  if(!sprite.hold.started){sprite.hold.started=1;sprite.hold.x=sprite.middle.x;sprite.hold.y=sprite.middle.y;}
  else{sprite.hold.x=s16(sprite.hold.x+(shell.x[0]-shell.x[1]));sprite.hold.y=s16(sprite.hold.y+(shell.y[0]-shell.y[1]));moveOddballzSprite(sprite,sprite.hold.x,sprite.hold.y,stage);keepOddballzSpriteInside(sprite,stage);}
 }
 sprite.places.pop();sprite.places.unshift({x:sprite.middle.x+sprite.fraction.x,y:sprite.middle.y+sprite.fraction.y});
}

// ---- The crate and the funnel (ShelfSprite, segment 1150) ----
// The shelf's state the crate needs: the tray shown (-0x7dff), the eggs (each egg's TAG: tray and slot from 1), the eggs
// out (-0x7dfb.. pairs of tray and slot (from 0), -0x7dfd their count) and how many may be out at once (shell +0x40c,
// one creature at a time), the funnel open (+0x7f79) and something falling into it (+0x7f7b).
export const ODDBALLZ_EGGS_OUT=1;
export function createOddballzCrate(shelfStrip,eggs){return{strip:shelfStrip,eggs:eggs.map(egg=>({...egg})),tray:1,out:[],most:ODDBALLZ_EGGS_OUT,funnel:0,funnelBusy:0};}
const SLOT='ABCDEFGHIJKL';
// The rectangles 1150:4b86 works out as it draws: slot s's (from 0) is frame "Egg<letter>" moved with the shelf; the
// crate's is slot 0's and slot 11's together, 5 pixels larger each way; the funnel's place (+0x7f7d) is frame
// "Shlf_FnlA"'s; the shelf's own rectangle is "ShlfA"'s.
export function oddballzCrateRects(crate,place){
 const base=crate.strip.named('ShlfA'),dx=place.x-base.left,dy=place.y-base.top,moved=f=>({left:f.left+dx,top:f.top+dy,right:f.right+dx,bottom:f.bottom+dy});
 const slots=[...SLOT].map(letter=>moved(crate.strip.named('Egg'+letter))),a=slots[0],l=slots[11];
 return{slots,crate:{left:Math.min(l.left,a.left)-5,top:Math.min(l.top,a.top)-5,right:Math.max(a.right,l.right)+5,bottom:Math.max(a.bottom,l.bottom)+5},
  shelf:moved(base),funnel:moved(crate.strip.named('Shlf_FnlA'))};
}
// The eggs drawn in the crate (1150:4b86): those of the tray shown that are not out.
export const oddballzEggsAtHome=crate=>crate.eggs.filter(egg=>egg.tray===crate.tray&&!crate.out.some(o=>o.tray===egg.tray&&o.slot===egg.slot-1));
const eggAt=(crate,slot)=>crate.eggs.find(egg=>egg.tray===crate.tray&&egg.slot-1===slot)??null;
// 1150:2fe3: the first egg out, or null.
export const oddballzEggOut=crate=>crate.out[0]??null;
// 1150:2a1b: the egg sprite has just been taken out of the shelf. While fewer eggs than the most are out and the pointer is
// on a slot whose egg is at home, that egg is the one taken (shell +0x210/+0x212 = tray and slot, 1150:3033 puts it on
// the list of eggs out) and the sprite takes the slot's rectangle: answers {tray, slot (from 0), egg, rect}. Otherwise
// the sprite gets the crate's rectangle back (the shell's tray and slot -1): answers {rect}; with the most already out,
// {rect: null} (nothing changes).
export function takeOddballzEgg(crate,place,shell){
 if(crate.out.length>=crate.most)return{rect:null};
 const rects=oddballzCrateRects(crate,place),x=shell.x[0],y=shell.y[0];
 for(let s=0;s<12;s++){
  const egg=eggAt(crate,s);
  if(inside(rects.slots[s],x,y)&&egg&&!crate.out.some(o=>o.tray===crate.tray&&o.slot===s)){crate.out.push({tray:crate.tray,slot:s});shell.eggTray=crate.tray;shell.eggSlot=s;return{tray:crate.tray,slot:s,egg,rect:{...rects.slots[s]}};}
 }
 shell.eggTray=-1;shell.eggSlot=-1;return{rect:{...rects.crate}};
}
// 1150:2e4b: the egg is back in the crate: off the list of eggs out (the others move up). (The original also writes the
// egg's preferences, 1118:2812: saving is milestone 11.)
export function returnOddballzEgg(crate,tray,slot){
 if(tray===-1||slot===-1)return;
 const at=crate.out.findIndex(o=>o.tray===tray&&o.slot===slot);if(at>=0)crate.out.splice(at,1);
}
// 1150:2814 for the egg (type 14): let go on the crate (shelf and crate open).
export const oddballzOnCrate=(crate,place,x,y)=>inside(oddballzCrateRects(crate,place).crate,x,y);
// 1150:2752: near the funnel: x from the shelf's left to 187 short of its right, y from 200 above its top to 10 below.
export const oddballzNearFunnel=(shelfRect,x,y)=>!(x<shelfRect.left||shelfRect.right-0xbb<x||y<shelfRect.top-200||shelfRect.top+10<y);
// 1150:27b0: the funnel's x, (right - 180 - left) / 2 + left of the shelf.
export const oddballzFunnelX=shelfRect=>Math.trunc((shelfRect.right-0xb4-shelfRect.left)/2)+shelfRect.left;
// 1150:28e0: open (the funnel sprite shown, "FunlA", in place of the shelf's own funnel frame) or close (put away; both
// the open and the busy flags cleared). The funnel sprite's rectangle is the funnel's place, z -20000.
export function openOddballzFunnel(world,open){
 const {crate,funnel}=world;
 if(!open){if(crate.funnel){crate.funnel=0;crate.funnelBusy=0;putOddballzSpriteAway(funnel,1);world.note('sound','funnel closes');world.note('sound',0x26);}}
 else if(!crate.funnel){crate.funnel=1;putOddballzSpriteAway(funnel,0);world.note('sound',0x2b);}
 setOddballzSpriteRect(funnel,oddballzCrateRects(crate,world.place).funnel,world.stage);funnel.z=ODDBALLZ_Z.funnel;
}
// The shelf's funnel each update (1150:1cf4, part): with the shelf and crate open and the shelf still, the funnel opens
// (or, open, plays its sound) while the creature dangles near it or the egg is held or let go near it; otherwise an open
// funnel closes unless something is falling into it.
export function updateOddballzFunnel(world){
 const {egg,creature}=world,shelf=oddballzCrateRects(world.crate,world.place).shelf,e=oddballzSpriteEdges(egg);
 const near=s=>oddballzNearFunnel(shelf,s.middle.x,s.middle.y);
 const want=(creature&&creature.dangling&&near(creature))||((egg.held||e.dropped)&&near(egg));
 if(want){if(world.crate.funnel)world.note('sound',0x2e);else openOddballzFunnel(world,1);}
 else if(world.crate.funnel){if(world.crate.funnelBusy)world.note('sound',0x2e);else openOddballzFunnel(world,0);}
}

// ---- The egg (EggSprite, segment 1158) ----
// Made by 1158:0000 / 0142: type 14, friction 0.95, no spread, put away in the shelf.
export const ODDBALLZ_EGG_FUNNEL_FRAMES=Object.freeze(['WobblesA','WobblesA','WobblesA','GrabbedA']);
export function createOddballzEgg(){
 const egg=createOddballzSprite(14);egg.friction=ODDBALLZ_SPRITE_PHYSICS.eggFriction;egg.spread=0;egg.player=null;egg.code=null;egg.falling=0;egg.fall=0;
 putOddballzSpriteAway(egg,1);return egg;
}
// The world these take: {shell, stage, crate, place (the shelf's), funnel (sprite), strips(code) (an egg's filmstrip),
// random, held (DAT_82a8: something is held), grabWait (DAT_82e6), cursor(base, reset) (+0x1d0, 1130:21cc),
// event(n) (the creature's event queue, 10e0:2a94), note(...) (sounds and the rest that is recorded)}.

// The egg's pointer handling (+0xf0): the generic one (1130:0ed6) then its own (1158:024a).
export function pointOddballzEgg(egg,w){
 const {shell,stage}=w,x=shell.x[0],y=shell.y[0];
 egg.was={held:egg.held,heldRight:egg.heldRight,holder:egg.holder};
 if(egg.takeable&&egg.holder!=='limbo'&&egg.holder!=='shelfLimbo'){
  if(!w.held&&oddballzPressed(shell,'left')&&inside(egg.rect,x,y)){putOddballzSpriteAway(egg,0);w.grabWait=3;egg.z=ODDBALLZ_Z.held;w.held=1;egg.held=1;egg.hold.started=0;}
  if(egg.held&&oddballzReleased(shell,'left')){
   egg.z=0;w.held=0;egg.held=0;
   if(oddballzOnCrate(w.crate,w.place,x,y))putOddballzSpriteAway(egg,1);
   if(egg.holder!=='shelf')pushOddballzSprite(egg,shell.x[0]-shell.x[1],shell.y[0]-shell.y[1],ODDBALLZ_SPRITE_PHYSICS.throwMost);
  }
 }
 // 1158:024a: an egg out of the shelf is taken with the right button too (the same held flag, +0x7e43: either button's
 // release lets go), and let go of the same way (pushed by the pointer's last move, +0x184, without the fastest-throw
 // limit).
 if(egg.takeable&&egg.holder!=='limbo'&&egg.holder!=='shelf'&&egg.holder!=='shelfLimbo'){
  if(!w.held&&oddballzPressed(shell,'right')&&inside(egg.rect,x,y)){putOddballzSpriteAway(egg,0);egg.z=ODDBALLZ_Z.held;w.held=1;egg.held=1;egg.hold.started=0;}
  if(egg.held&&oddballzReleased(shell,'right')){
   egg.z=0;w.held=0;egg.held=0;
   if(oddballzOnCrate(w.crate,w.place,x,y))putOddballzSpriteAway(egg,1);
   if(egg.holder!=='shelf')pushOddballzSprite(egg,shell.x[0]-shell.x[1],shell.y[0]-shell.y[1]);
  }
 }
 if(oddballzSpriteEdges(egg).leftHolder){
  const taken=takeOddballzEgg(w.crate,w.place,shell);
  if(!taken.egg){w.held=0;egg.held=0;}
  else{egg.code=taken.egg.code;egg.player=createOddballzFilmstripPlayer(w.strips(taken.egg.code));}
  putOddballzSpriteAway(egg,taken.egg?0:1);
  if(taken.rect)setOddballzSpriteRect(egg,taken.rect,stage);
 }
}
// The egg's update (+0xf4, 1158:0608).
export function updateOddballzEgg(egg,w){
 const {shell,stage,random}=w,e=oddballzSpriteEdges(egg);
 if(egg.holder===null)updateOddballzSprite(egg,shell,stage,random);
 if(e.leftHolder){
  clearOddballzFilmstrip(egg.player);queueOddballzFilmstrip(egg.player,'GrabbedA');
  w.note('creature sound list',egg.code);w.note('sound',random.next()%2===1?0xb1:0xb0);w.note('sound',0x62);
  w.cursor(5,1);w.event(0x25);
 }else if(e.enteredHolder){
  returnOddballzEgg(w.crate,shell.eggTray,shell.eggSlot);w.note('sound',99);w.cursor(0,0);w.event(0x26);
 }else if(e.dropped){
  w.cursor(0,0);
  if(egg.speed<=ODDBALLZ_SPRITE_PHYSICS.dropMost){
   if(!oddballzNearFunnel(oddballzCrateRects(w.crate,w.place).shelf,egg.middle.x,egg.middle.y))w.event(0x28);
   else{
    clearOddballzFilmstrip(egg.player);for(const name of ODDBALLZ_EGG_FUNNEL_FRAMES)queueOddballzFilmstrip(egg.player,name);
    w.crate.funnelBusy=1;egg.takeable=0;egg.falling=1;w.crate.tray=shell.eggTray<0?w.crate.tray:shell.eggTray;egg.fall=1;egg.z=ODDBALLZ_Z.fallingIntoFunnel;
   }
   egg.speed=0;
  }else w.event(0x29);
 }else if(e.grabbed||e.grabbedRight){
  clearOddballzFilmstrip(egg.player);queueOddballzFilmstrip(egg.player,'GrabbedA');
  if(e.grabbed){w.cursor(5,1);w.note('sound',random.next()%2===1?0xb1:0xb0);w.event(0x27);}
 }
 if(egg.holder===null){
  if(egg.player){const r=stepOddballzFilmstrip(egg.player,egg.rect);if(r)setOddballzSpriteRect(egg,r,stage);}
  if(egg.falling){
   egg.fall=egg.fall*ODDBALLZ_SPRITE_PHYSICS.funnelFall;
   const shelf=oddballzCrateRects(w.crate,w.place).shelf,{x,y}=egg.middle,drop=ftol(egg.fall),d=s16(oddballzFunnelX(shelf)-x);let nx=x;
   if(d!==0)nx=s16(x+(d>drop?drop:-drop<=d?d:-drop));
   moveOddballzSprite(egg,nx,s16(y+drop),stage);
   if(shelf.top+0x32<egg.rect.top){egg.takeable=1;egg.falling=0;egg.z=0;putOddballzSpriteAway(egg,1);openOddballzFunnel(w,0);returnOddballzEgg(w.crate,shell.eggTray,shell.eggSlot);}
   if(!w.crate.funnel){egg.takeable=1;egg.falling=0;egg.z=0;openOddballzFunnel(w,0);}
  }
 }
}
// The egg's frames for the creature's states (1158:1191, 121d): it wobbles rand() % 3 + 1 times (the bound drawn again
// before each), then is held still; it opens ("DroppedA", the hatching).
export function wobbleOddballzEgg(egg,random){clearOddballzFilmstrip(egg.player);for(let i=0;i<random.next()%3+1;i++)queueOddballzFilmstrip(egg.player,'WobblesA');queueOddballzFilmstrip(egg.player,'GrabbedA');}
export function openOddballzEgg(egg){clearOddballzFilmstrip(egg.player);queueOddballzFilmstrip(egg.player,'DroppedA');}
