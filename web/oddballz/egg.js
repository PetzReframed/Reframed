// The egg and the egg crate (ODDBALLZ.WAD; addresses are Ghidra selector:offset): the egg sprite (PETZ\OTOYSPR.CPP,
// EggSprite, vtable 1158:d466), what it shares with every toy (the sprite base, segment 1130: being picked up with the
// pointer, carried, let go, thrown, sliding to a stop off the stage's edges), its filmstrip's animation
// (XPLAT\XFLMSTRP.CPP, segment 1048) and the crate's and the funnel's part of the shelf (PETZ\OSHELF.CPP, segment 1150).
// The program has one egg sprite: while no egg is out it lies hidden in the shelf with the crate's rectangle, so a
// press anywhere on the crate takes it out; it then becomes the egg of the slot under the pointer.
import {oddballzPressed,oddballzReleased} from './input.js';
import {x87Double,x87Round,x87Mul,x87Store} from './raster.js';
import {oddballzUnitBusy,oddballzUnits} from './units.js';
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
function filmstripQueue(player){
 if(player.queue===null)throw Error('Uninitialized filmstrip queue.');
 return player.queue;
}
// 1048:0000 leaves the frame count, current frame and stepped word unwritten.
export function createOddballzFilmstripOwner(){
 return{strip:null,queue:null,loaded:0,path:'',resourceId:-1,option:0,
  get words(){return filmstripQueue(this).words;},
  get pos(){return filmstripQueue(this).pos;},set pos(value){filmstripQueue(this).pos=value;},
  get top(){return filmstripQueue(this).top;},set top(value){filmstripQueue(this).top=value;}};
}
export function setupOddballzFilmstripOwner(player,path,option,resources){
 // 1048:03d5 reset, then 05b3 records the requested option and path before opening.
 player.strip=null;player.path='';player.resourceId=-1;
 player.option=option&0xffff;player.path=path;
 const strip=resources.filmstrips.get(path);
 if(!strip)throw Error(`Missing decoded filmstrip ${path}.`);
 // 1048:097c publishes the frame count before replacing the queue and marking loaded.
 player.strip=strip;player.count=strip.frames.length;
 player.queue={words:[],pos:0,top:0};player.loaded=1;
}
const frameIndex=(p,name)=>p.strip.frames.findIndex(frame=>frame.name===name);
function compactPlayer(p){if(p.pos!==0){p.words.splice(0,p.pos);p.top-=p.pos;p.pos=0;}}
// +0x28 (1048:0e8d): the stack emptied, no step taken.
export function clearOddballzFilmstrip(p){p.words.length=0;p.pos=p.top=0;p.stepped=0;}
// +9c, 1048:0d16; a sequence without a terminating flag has length one.
export function oddballzFilmstripSequenceLength(p,start){
 let end=start;
 while(end<p.strip.frames.length&&!(p.strip.frames[end].flags&4))end++;
 return end>=p.strip.frames.length?1:end-start+1;
}
// +0x38 (1048:46d4 -> 0d51): the frames of the sequence that starts with the frame named name, up to the first with flag
// 4 (1048:0d16: just the one frame when none has it), pushed (compacted first). An unknown name pushes nothing.
export function queueOddballzFilmstrip(p,name){
 const at=frameIndex(p,name);if(at<0)return;
 compactPlayer(p);const count=oddballzFilmstripSequenceLength(p,at);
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
 // The port reports a reached read of an unwritten native word after the pop.
 if(p.stepped===undefined)throw Error('Uninitialized filmstrip stepped word.');
 if(p.stepped===0){
  const dy=s16(half(rect.bottom,rect.top)-half(f.bottom,f.top)),dx=s16(half(rect.right,rect.left)-half(f.right,f.left));
  out={left:s16(f.left+dx),top:s16(f.top+dy),right:s16(f.right+dx),bottom:s16(f.bottom+dy)};
 }else{
  if(p.current===undefined)throw Error('Uninitialized filmstrip current frame.');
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
 return{type,rect:{left:0,top:0,right:0,bottom:0},middle:{x:0,y:0},z:0,shown:1,holder:null,field5b:1,field67:0,takeable:1,held:0,heldRight:0,
  field7e35:0,field7e37:0,field7e39:0,field7e3b:0,field7e47:0,field7e49:0,
  was:{held:0,heldRight:0,holder:null},speed:0,angle:0,friction:ODDBALLZ_SPRITE_PHYSICS.friction,spread:1,fraction:{x:0,y:0},
  hold:{started:0,x:0,y:0,firstFrame:0,frameCenter:{x:0,y:0}},places:Array.from({length:10},()=>({x:0,y:0})),offStage:0,
  //1130:0000 initializes the independent push(+7f4d..57), jump(+7f5f..69),
  //prior flag(+7e73), and filmstrip pointer(+7e3d). +5f is1080's flag,
  //not shown(+a5). Held offset storage above keeps the port's zero defaults.
  push:{active:0,speed:0,angle:0},jump:{active:0,velocity:0,offset:0},field5f:0,field7e73:0,field7f45:1,field7f71:0,player:null,
  clampRect:{left:0,top:0,right:0,bottom:0},field7e67:0};
}
// 1130:0373/0541 add the rectangle WORDs before signed division by two.
// Keep this separate from the other filmstrip/physics half calculations.
export const spriteCenterHalf=(a,b)=>s16(Math.trunc(s16(a+b)/2));
// +4 (1130:0541): clear the optional +7e4b rectangle before reading the input, then publish into inline owners.
// +0x75 marks a rectangle wholly off the zero-origin browser stage. Native +14 dirty-region invalidation remains
// outside this browser owner; it neither steps the body nor consumes a controller's pending value.
export function setOddballzSpriteRect(sprite,rect,stage){
 const c=sprite.clampRect;c.left=0;c.top=0;c.right=0;c.bottom=0;
 const r=sprite.rect;r.left=s16(rect.left);r.right=s16(rect.right);r.top=s16(rect.top);r.bottom=s16(rect.bottom);
 if(sprite.publishShelfPosition)sprite.publishShelfPosition(r);
 const y=spriteCenterHalf(r.bottom,r.top),x=spriteCenterHalf(r.right,r.left);sprite.middle.x=x;sprite.middle.y=y;
 sprite.offStage=Math.max(r.left,0)<Math.min(r.right,stage.width)&&Math.max(r.top,0)<Math.min(r.bottom,stage.height)?0:1;
}
// +8 (1130:0373): moved so that its middle is (x, y).
export function moveOddballzSprite(sprite,x,y,stage){
 const r=sprite.rect,dy=s16(y-spriteCenterHalf(r.bottom,r.top)),dx=s16(x-spriteCenterHalf(r.right,r.left));
 setOddballzSpriteRect(sprite,{left:r.left+dx,top:r.top+dy,right:r.right+dx,bottom:r.bottom+dy},stage);
}
// +0x124 (1130:0739): clamp left/right/top/bottom, with every difference and edge store kept as a WORD.
// The nonzero +7e4b rectangle is a separate owner: clamp it in place, then move the actual sprite by its centre
// change. Publication clears it. An unchanged optional rectangle leaves even an offstage actual sprite alone.
export function keepOddballzSpriteInside(sprite,stage){
 const c=sprite.clampRect,ordinary=c.left===0&&c.right===0&&c.top===0&&c.bottom===0;
 let r=ordinary?{...sprite.rect}:c;
 const oldY=ordinary?0:spriteCenterHalf(r.bottom,r.top),oldX=ordinary?0:spriteCenterHalf(r.right,r.left);
 let changed=false;
 if(r.left<0){const d=s16(-r.left);r.left=s16(r.left+d);r.right=s16(r.right+d);changed=true;}
 if(stage.width<r.right){const d=s16(stage.width-r.right);r.left=s16(r.left+d);r.right=s16(r.right+d);changed=true;}
 if(r.top<0){const d=s16(-r.top);r.top=s16(r.top+d);r.bottom=s16(r.bottom+d);changed=true;}
 if(stage.height<r.bottom){const d=s16(stage.height-r.bottom);r.top=s16(r.top+d);r.bottom=s16(r.bottom+d);changed=true;}
 if(!changed)return;
 if(!ordinary){
  const dy=s16(spriteCenterHalf(r.bottom,r.top)-oldY),dx=s16(spriteCenterHalf(r.right,r.left)-oldX);
  r={...sprite.rect};r.left=s16(r.left+dx);r.top=s16(r.top+dy);r.right=s16(r.right+dx);r.bottom=s16(r.bottom+dy);
 }
 setOddballzSpriteRect(sprite,r,stage);sprite.field7e67=1;
}
// +0x1dc (1130:22a2): put away into the shelf (hidden, z -11000) or taken out of it (shown, held by nothing, z 0).
export function putOddballzSpriteAway(sprite,away,shelf='shelf'){
 // 1130:22a2 sets the tracking word before its holder/visibility virtuals,
 // including when the hand takes or returns an egg without moving it.
 sprite.field7e67=1;
 if(away){sprite.z=ODDBALLZ_Z.away;sprite.holder=shelf;sprite.shown=0;}else{sprite.z=0;sprite.holder=null;sprite.shown=1;}
}
// 1130:0ed6..1052 snapshots the four hand flags before consuming this
// tick's requests. The +1dc call uses the current physical owner's Shelf.
export function sampleOddballzSpriteFlags(toy){
 toy.was={held:toy.held,heldRight:toy.heldRight,field7e47:toy.field7e47,field7e49:toy.field7e49,holder:toy.holder};
 if(toy.field7e35)toy.heldRight=1;
 toy.field7e35=0;
 if(toy.field7e37)toy.heldRight=0;
 toy.field7e37=0;
 toy.field7e47=toy.field7e39||toy.was.field7e49&&!toy.field7e3b?1:0;toy.field7e39=0;
 toy.field7e49=toy.field7e3b||0;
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
export function slideOddballzSprite(sprite,stage,random,onWallHit,shell){
 if(sprite.speed<ODDBALLZ_SPRITE_PHYSICS.stop&&-ODDBALLZ_SPRITE_PHYSICS.stop<sprite.speed){sprite.speed=0;return;}
 sprite.speed=sprite.friction*sprite.speed;
 while(PI<sprite.angle)sprite.angle-=TWO_PI;
 while(sprite.angle<-PI)sprite.angle+=TWO_PI;
 stepAlong(sprite,sprite.speed,sprite.angle,stage);
 const r=sprite.rect,before=sprite.angle;let dx=0,dy=0,hit=false;
 if(r.left<0&&!(sprite.angle<=HALF_PI&&sprite.angle>=-HALF_PI)){dx+=0-r.left;sprite.angle=PI-sprite.angle;hit=true;}
 if(stage.width<r.right&&sprite.angle>-HALF_PI&&sprite.angle<HALF_PI){dx+=stage.width-r.right;sprite.angle=PI-sprite.angle;hit=true;}
 if(r.top<0&&sprite.angle>-PI&&sprite.angle<0){dy+=0-r.top;sprite.angle*=-1;hit=true;}
 if(stage.height<r.bottom&&0<sprite.angle&&sprite.angle<PI){dy+=stage.height-r.bottom;sprite.angle*=-1;hit=true;}
 setOddballzSpriteRect(sprite,{left:r.left+dx,top:r.top+dy,right:r.right+dx,bottom:r.bottom+dy},stage);
 if(hit&&onWallHit)onWallHit(sprite,shell);
 if(sprite.angle!==before&&sprite.spread!==0){const n=random.next(),m=ftol(sprite.spread*1000);sprite.angle=(s16(n%m)/1000-sprite.spread/2)+sprite.angle;}
 while(PI<sprite.angle)sprite.angle-=TWO_PI;
 while(sprite.angle<-PI)sprite.angle+=TWO_PI;
}
const physicsAdd=(a,b)=>x87Store(x87Round(x87Double(a)+x87Double(b)));
const physicsMul=(a,b)=>x87Store(x87Mul(x87Double(a),x87Double(b)));
//1130:1429: flag-transition clamp, free push/jump/slide, held follow, then
//history and optional-rectangle retirement. Every motion publishes through
//the actual0541 owner; filmstrip current-frame bounds are independent of the
//Sprite's screen rectangle. Cat shares these virtuals with the base Sprite.
export function updateOddballzSprite(sprite,shell,stage,random,onWallHit){
 if(sprite.field7e73!==0&&sprite.field5f===0)keepOddballzSpriteInside(sprite,stage);
 sprite.field7e73=sprite.field5f;
 if(!sprite.held&&sprite.holder===null){
  if(sprite.push.active!==0||sprite.push.speed>.5||sprite.push.speed<-.5){
   if(sprite.push.active===0)sprite.push.speed=physicsMul(sprite.friction,sprite.push.speed);
   stepAlong(sprite,sprite.push.speed,sprite.push.angle,stage);
   if(sprite.takeable)keepOddballzSpriteInside(sprite,stage);
   sprite.field7e67=1;sprite.push.active=0;
  }
  if(sprite.jump.active!==0){
   const x=sprite.middle.x;let y=s16(sprite.middle.y+ftol(-sprite.jump.offset));
   sprite.jump.offset=physicsAdd(sprite.jump.velocity,sprite.jump.offset);
   sprite.jump.velocity=physicsAdd(sprite.jump.velocity,1.5);
   if(sprite.jump.offset>=0){
    sprite.jump.offset=physicsMul(sprite.jump.offset,-.5);
    sprite.jump.velocity=physicsMul(sprite.jump.velocity,-.5);
    sprite.jump.velocity=physicsAdd(sprite.jump.velocity,1.5);
    if(sprite.jump.velocity>-1){y=s16(y+ftol(-sprite.jump.offset));sprite.jump.active=0;}
   }
   y=s16(y+ftol(sprite.jump.offset));moveOddballzSprite(sprite,x,y,stage);
   sprite.field7e67=1;keepOddballzSpriteInside(sprite,stage);
  }
  slideOddballzSprite(sprite,stage,random,onWallHit,shell);
 }else{sprite.push.active=0;sprite.push.speed=0;sprite.jump.active=0;}
 if(sprite.takeable&&sprite.held){
  if(!sprite.hold.started){sprite.hold.started=1;sprite.hold.firstFrame=1;sprite.hold.x=sprite.middle.x;sprite.hold.y=sprite.middle.y;}
  else{
   //Native captures both pointer deltas before either accumulated store.
   const dy=s16(shell.y[0]-shell.y[1]),dx=s16(shell.x[0]-shell.x[1]);
   sprite.hold.x=s16(sprite.hold.x+dx);sprite.hold.y=s16(sprite.hold.y+dy);
   let x=sprite.hold.x,y=sprite.hold.y;
   if(sprite.player!==null){
    if(sprite.hold.firstFrame!==0){
     sprite.hold.firstFrame=0;
     const frame=sprite.player.strip.frames[sprite.player.current];
     const cy=spriteCenterHalf(frame.bottom,frame.top),cx=spriteCenterHalf(frame.right,frame.left);
     sprite.hold.frameCenter.x=cx;sprite.hold.frameCenter.y=cy;
    }else{
     const frame=sprite.player.strip.frames[sprite.player.current];
     const cy=spriteCenterHalf(frame.bottom,frame.top),cx=spriteCenterHalf(frame.right,frame.left);
     x=s16(x+s16(cx-sprite.hold.frameCenter.x));y=s16(y+s16(cy-sprite.hold.frameCenter.y));
    }
   }
   moveOddballzSprite(sprite,x,y,stage);keepOddballzSpriteInside(sprite,stage);sprite.field7e67=1;
  }
 }
 sprite.places.pop();sprite.places.unshift({x:sprite.middle.x+sprite.fraction.x,y:sprite.middle.y+sprite.fraction.y});
 // 1130:1a13..1a31: retire the optional rectangle only after the history stores.
 const c=sprite.clampRect;c.left=0;c.top=0;c.right=0;c.bottom=0;
}

// ---- The crate and the funnel (ShelfSprite, segment 1150) ----
// The shelf's state the crate needs: the tray shown (-0x7dff), the eggs (each egg's TAG: tray and slot from 1), the eggs
// out (-0x7dfb.. pairs of tray and slot (from 0), -0x7dfd their count) and how many may be out at once (shell +0x40c,
// one creature at a time), the funnel open (+0x7f79) and something falling into it (+0x7f7b).
export const ODDBALLZ_EGGS_OUT=1;
export function createOddballzCrate(shelfStrip,eggs){return{strip:shelfStrip,eggs:eggs.map(egg=>({...egg})),tray:1,out:[],most:ODDBALLZ_EGGS_OUT,funnel:0,funnelBusy:0};}
const SLOT='ABCDEFGHIJKL';
const translatedRect=(f,dx,dy)=>({left:f.left+dx,top:f.top+dy,right:f.right+dx,bottom:f.bottom+dy});
export function oddballzShelfRect(crate,place){
 const base=crate.strip.named('ShlfA');
 return translatedRect(base,place.x-base.left,place.y-base.top);
}
function eggCrateBounds(a,l,dx=0,dy=0){
 return{left:s16(Math.min(l.left,a.left)+dx-5),top:s16(Math.min(l.top,a.top)+dy-5),
  right:s16(Math.max(a.right,l.right)+dx+5),bottom:s16(Math.max(a.bottom,l.bottom)+dy+5)};
}
export function oddballzEggCrateRect(crate,place){
 const base=crate.strip.named('ShlfA');
 return eggCrateBounds(crate.strip.named('EggA'),crate.strip.named('EggL'),place.x-base.left,place.y-base.top);
}
// The rectangles 1150:4b86 works out as it draws: slot s's (from 0) is frame "Egg<letter>" moved with the shelf; the
// crate's is slot 0's and slot 11's together, 5 pixels larger each way; the funnel's place (+0x7f7d) is frame
// "Shlf_FnlA"'s; the shelf's own rectangle is "ShlfA"'s.
export function oddballzCrateRects(crate,place,base=crate.strip.named('ShlfA')){
 const dx=place.x-base.left,dy=place.y-base.top,moved=f=>translatedRect(f,dx,dy);
 const slots=[...SLOT].map(letter=>moved(crate.strip.named('Egg'+letter))),a=slots[0],l=slots[11];
 return{slots,crate:eggCrateBounds(a,l),
  shelf:moved(base),funnel:moved(crate.strip.named('Shlf_FnlA'))};
}
// The eggs drawn in the crate (1150:4b86): those of the tray shown that are not out.
export const oddballzEggsAtHome=crate=>crate.eggs.filter(egg=>egg.tray===crate.tray&&!crate.out.some(o=>o.tray===egg.tray&&o.slot===egg.slot-1));
const eggAt=(crate,slot)=>crate.eggs.find(egg=>egg.tray===crate.tray&&egg.slot-1===slot)??null;
// 1150:2a7b..2af9 scans the rectangles and occupied flags last published by Shelf draw.
export function oddballzEggAtPoint(crate,place,x,y,shelf){
 if(crate.out.length>=crate.most||shelf?.field7f73===0||shelf?.field7f77===0)return null;
 const layout=shelf?.contents,published=layout??shelf?.paintedTray,slots=published?.slots??oddballzCrateRects(crate,place).slots;
 for(let slot=0;slot<12;slot++){
  const index=layout?13+slot:slot,rect=slots[index];
  if(!inside(rect,x,y)||(published?.home&&!published.home[index]))continue;
  const egg=eggAt(crate,slot);
  // With several eggs allowed out, another press can arrive before the next Shelf draw clears this slot.
  if(egg&&!crate.out.some(o=>o.tray===crate.tray&&o.slot===slot))return{slot,egg,rect};
 }
 return null;
}
// 1150:2fe3: the first egg out, or null.
export const oddballzEggOut=crate=>crate.out[0]??null;
// 1150:2a1b: the egg sprite has just been taken out of the shelf. While fewer eggs than the most are out and the pointer is
// on a slot whose egg is at home, that egg is the one taken (shell +0x210/+0x212 = tray and slot, 1150:3033 puts it on
// the list of eggs out) and the sprite takes the slot's rectangle: answers {tray, slot (from 0), egg, rect}. Otherwise
// the sprite gets the crate's rectangle back (the shell's tray and slot -1): answers {rect}; with the most already out,
// {rect: null} (nothing changes).
export function takeOddballzEgg(crate,place,shell,shelf){
 if(crate.out.length>=crate.most)return{rect:null};
 const hit=oddballzEggAtPoint(crate,place,shell.x[0],shell.y[0],shelf);
 if(hit){
  crate.out.push({tray:crate.tray,slot:hit.slot});
  shell.eggTray=crate.tray;shell.eggSlot=hit.slot;
  return{tray:crate.tray,slot:hit.slot,egg:hit.egg,rect:{...hit.rect}};
 }
 shell.eggTray=-1;shell.eggSlot=-1;
 // 1150:2b14..2c4e uses the two published endpoints even after the tray folds.
 const slots=shelf?.contents?.slots;
 return{rect:slots?eggCrateBounds(slots[13],slots[24]):shelf?.paintedTray?.crate??oddballzEggCrateRect(crate,place)};
}
// 1150:2e4b: the egg is back in the crate: off the list of eggs out (the others move up). (The original also writes the
// egg's preferences, 1118:2812: saving is milestone 11.)
export function returnOddballzEgg(crate,tray,slot,world){
 if(tray===-1||slot===-1)return;
 // 1150:2e4b clears First Time for a played egg independently of the name prompt.
 // The dialog command carries zero-based coordinates.
 if(world?.cat?.justHatched){
  if(world.catProfile.readProfileInt(99,1,tray,slot)){
   if(world.scene?.eggNameAvailable&&!world.scene.creatureProfiles?.eggNames?.get(tray+'/'+slot)){
    // An additional creature can post Demo Egg Only (19) later in this
    // update. Keep names on the shared crate until the page samples them.
    const shell=world.shell,several=world.allUnits?.length>1;
    if(several){
     const names=crate.pendingEggNames??=[];
     if(shell.field4===16){
      const last=names.at(-1);
      if(last?.tray!==shell.field20c+1||last.slot!==shell.field20e+1)
       names.push({tray:shell.field20c+1,slot:shell.field20e+1});
     }
     names.push({tray,slot:slot+1});
    }
    if(!several||shell.field4!==19){
     shell.field4=16;shell.field20c=tray-1;shell.field20e=slot;
    }
   }
   world.catProfile.writeProfileInt(99,0,tray,slot);
   world.scene?.writeCreatureProfile?.({tray,slot,values:[[99,0]]});
  }
  world.cat.justHatched=0;
 }
 const at=crate.out.findIndex(o=>o.tray===tray&&o.slot===slot);if(at>=0)crate.out.splice(at,1);
 world?.refreshPlaypenTitle?.();
}
// 1150:2814 for the egg (type 14): let go on the crate (shelf and crate open).
export const oddballzOnCrate=(crate,place,x,y,shelf)=>shelf?.field7f73!==0&&shelf?.field7f77!==0&&
 inside(shelf?.contents?.crateBounds??shelf?.paintedTray?.crate??oddballzEggCrateRect(crate,place),x,y);
// 1150:2752: near the funnel: x from the shelf's left to 187 short of its right, y from 200 above its top to 10 below.
export const oddballzNearFunnel=(shelfRect,x,y)=>!(x<shelfRect.left||s16(shelfRect.right-0xbb)<x||y<s16(shelfRect.top-200)||s16(shelfRect.top+10)<y);
// Both the proximity test and funnel X read the current Shelf +2c rectangle.
// With no physical Shelf in an older caller, only the open strip is available.
const currentShelfRect=w=>w.shelf?.rect??oddballzShelfRect(w.crate,w.place);
// 1150:27b0: the funnel's x, (right - 180 - left) / 2 + left of the shelf.
export const oddballzFunnelX=shelfRect=>s16(Math.trunc(s16(shelfRect.right-0xb4-shelfRect.left)/2)+shelfRect.left);
// 1150:28e0: open (the funnel sprite shown, "FunlA", in place of the shelf's own funnel frame) or close (put away; both
// the open and the busy flags cleared). The funnel sprite's rectangle is the funnel's place, z -20000.
// by: the egg, creature or Grub leaving the funnel. In a shared playpen the last return closes it.
export function openOddballzFunnel(world,open,by){
 const {crate,funnel}=world;
 if(!open&&by&&world.units?.length>1){
  // Ending recovery is not a landing. A different unit may have reopened the funnel since the interruption.
  if(crate.funnel&&((by.type===8&&by.out)||(by.type>=9&&by.type<=11&&by.field8243)))return;
  // Local 0x25 also runs the escape animation after a moving Shelf closed the funnel.
  // 10e0:73bf sets out again at recovery. That creature is no longer falling.
  if(world.units.some(({egg,cat})=>(egg!==by&&egg.falling)||(cat!==by&&cat.sm.state===0x25&&!cat.out)))return;
  if(world.foodOwners?.some(food=>food!==by&&food.sm.state===8&&!food.field8243))return;
 }
 if(!open&&crate.funnel){
  crate.funnel=0;crate.funnelBusy=0;putOddballzSpriteAway(funnel,1,world.shelf);
  // 1018:1f02 draws even without a loaded table (including older bundles).
  if(world.shelfSound)world.shelfSound.close();else world.random.next();
  world.note('sound','funnel closes');world.note('sound',0x26);
 }else if(open&&!crate.funnel){
  crate.funnel=1;putOddballzSpriteAway(funnel,0);world.shelfSound?.open();world.note('sound',0x2b);
 }
 // 1150:28e0 passes Shelf +7f7d from the last paint to Funnel +4.
 let rect=world.shelf?.contents?.funnel??world.shelf?.paintedTray?.funnel;
 if(!rect){
  const base=crate.strip.named('ShlfA'),frame=crate.strip.named('Shlf_FnlA');
  rect=translatedRect(frame,world.place.x-base.left,world.place.y-base.top);
 }
 setOddballzSpriteRect(funnel,rect,world.stage);funnel.z=ODDBALLZ_Z.funnel;
}
// The shelf's funnel each update (1150:1cf4, part): with the shelf and crate open and the shelf still, the funnel opens
// (or, open, plays its sound) while the Cat or a grub dangles near it or the egg is held or let go near it; otherwise an open
// funnel closes unless something is falling into it.
export function updateOddballzFunnel(world){
 const shelf=currentShelfRect(world);
 const near=s=>oddballzNearFunnel(shelf,s.middle.x,s.middle.y);
 // 1d15..1d63 resolves each grub before the short-circuit point tests at 22ec..23bf.
 const grubs=world.foodOwners?[world.resolveSprite(9),world.resolveSprite(10),world.resolveSprite(11)]:[];
 // 1150:22a0..22e8: exact local state23, then Cat+30's published point.
 // The legacy creature alias and a separate dangling flag are not native gates.
 const shelfAvailable=world.shelf?.field7f73!==0&&world.shelf?.field7f77!==0&&!world.shelf?.speed;
 // Port addition (units.js): any creature dangling near, and any creature's egg, as the one of each in the original.
 const units=oddballzUnits(world);
 let catNear=false;
 if(shelfAvailable)for(const {cat} of units)if(cat?.sm?.state===0x23){
  const point=cat.being?.middle;if(!point)throw Error('Funnel requires the creature stored point.');
  catNear||=oddballzNearFunnel(shelf,point.x,point.y);
 }
 const want=shelfAvailable&&(catNear||grubs.some(grub=>grub.sm.state===6&&near(grub))||
  units.some(({egg})=>(egg.held||oddballzSpriteEdges(egg).dropped)&&near(egg)));
 if(world.crate.funnel&&(want||world.crate.funnelBusy)){world.shelfSound?.busy();world.note('sound',0x2e);}
 else if(want||world.crate.funnel)openOddballzFunnel(world,want);
}

// ---- The egg (EggSprite, segment 1158) ----
// Made by 1158:0000 / 0142: type 14, friction 0.95, no spread, put away in the shelf.
export const ODDBALLZ_EGG_FUNNEL_FRAMES=Object.freeze(['WobblesA','WobblesA','WobblesA','GrabbedA']);
export function createOddballzEgg(shelf){
 const egg=createOddballzSprite(14);egg.friction=ODDBALLZ_SPRITE_PHYSICS.eggFriction;egg.spread=0;
 egg.field7f45=0.1; // 1158:0000 copies the magnetic coefficient from DS:4566.
 egg.player=null;egg.code=null;egg.falling=0;egg.fall=0;
 putOddballzSpriteAway(egg,1,shelf);return egg;
}
// The world these take: {shell, stage, crate, place (the shelf's), funnel (sprite), strips(code) (an egg's filmstrip),
// random, held (DAT_82a8: something is held), grabWait (DAT_82e6), cursor(base, reset) (+0x1d0, 1130:21cc),
// event(n) (the creature's event queue, 10e0:2a94), note(...) (sounds and the rest that is recorded)}.

// 1130:1108..118e chooses +2c or +130 for a left press. The egg's +130
// (10c0:5b3c) copies the optional rectangle in absolute stage coordinates.
export function oddballzEggLeftHit(egg,x,y){
 const r=egg.clampRect;
 return inside(r.left===0&&r.right===0&&r.top===0&&r.bottom===0?egg.rect:r,x,y);
}
// The egg's pointer handling (+0xf0): the generic one (1130:0ed6) then its own (1158:024a).
export function pointOddballzEgg(egg,w){
 const {shell,stage}=w,x=shell.x[0],y=shell.y[0];
 sampleOddballzSpriteFlags(egg);
 if(egg.field7e3b)putOddballzSpriteAway(egg,0);
 egg.field7e3b=0;
 const shelf=w.shelf??'shelf',holder=egg.holder;
 // Port addition (units.js): where several creatures may be out, an egg sprite at home in the crate takes a press
 // only while its unit has no egg out. The original's one sprite takes every press on the crate and is refused by
 // the count of eggs out (1150:2a1b), which is full with one egg out; with room for more it is not refused, and a
 // press beside the eggs would clear the selected tray and slot of a creature that is out (takeOddballzEgg): that
 // creature could then not be saved or sent home, and came out of its egg again by itself. So this holds from
 // the first egg on, with one unit made as with several.
 const available=egg.takeable&&holder?.type!==3&&holder?.type!==4&&holder!=='limbo'&&holder!=='shelfLimbo'&&
  !(holder===shelf&&w.legacyCreatureStage&&(shelf.field7f73===0||shelf.field7f77===0))&&
  !(holder===shelf&&(w.allUnits?.length>1||w.crate.most>1)&&oddballzUnitBusy(w));
 if(available){
  if(!w.held&&oddballzPressed(shell,'left')&&oddballzEggLeftHit(egg,x,y)){putOddballzSpriteAway(egg,0);w.grabWait=3;egg.z=ODDBALLZ_Z.held;w.held=1;egg.held=1;egg.hold.started=0;}
  if(egg.held&&oddballzReleased(shell,'left')){
   egg.z=0;w.held=0;egg.held=0;
   if(oddballzOnCrate(w.crate,w.place,x,y,shelf))putOddballzSpriteAway(egg,1,shelf);
   if(egg.holder!==shelf)pushOddballzSprite(egg,s16(shell.x[0]-shell.x[1]),s16(shell.y[0]-shell.y[1]),ODDBALLZ_SPRITE_PHYSICS.throwMost);
  }
 }
 // 1158:024a: an egg out of the shelf is taken with the right button too (the same held flag, +0x7e43: either button's
 // release lets go), and let go of the same way (pushed by the pointer's last move, +0x184, without the fastest-throw
 // limit).
 if(available&&egg.holder!==shelf){
  if(!w.held&&oddballzPressed(shell,'right')&&inside(egg.rect,x,y)){putOddballzSpriteAway(egg,0);egg.z=ODDBALLZ_Z.held;w.held=1;egg.held=1;egg.hold.started=0;}
  if(egg.held&&oddballzReleased(shell,'right')){
   egg.z=0;w.held=0;egg.held=0;
   if(oddballzOnCrate(w.crate,w.place,x,y,shelf))putOddballzSpriteAway(egg,1,shelf);
   if(egg.holder!==shelf)pushOddballzSprite(egg,s16(shell.x[0]-shell.x[1]),s16(shell.y[0]-shell.y[1]));
  }
  // 1158:024a retires the optional pickup rectangle after the loose Egg's
  // button handling, before its physics update clamps a moving sprite.
  const r=egg.clampRect;r.left=0;r.top=0;r.right=0;r.bottom=0;
 }
 if(oddballzSpriteEdges(egg).leftHolder){
  const taken=takeOddballzEgg(w.crate,w.place,shell,shelf);
  if(!taken.egg){w.held=0;egg.held=0;}
  else{
   egg.code=taken.egg.code;egg.player=createOddballzFilmstripPlayer(w.strips(taken.egg.code));w.refreshPlaypenTitle?.();
   // Port addition: the rest of this egg's voice is fetched while the egg wobbles (shelf-sound.js loadEggVoice).
   w.shelfSound?.loadEggVoice?.(egg.code);
  }
  putOddballzSpriteAway(egg,taken.egg?0:1,shelf);
  if(taken.rect)setOddballzSpriteRect(egg,taken.rect,stage);
 }
}
// The egg's update (+0xf4, 1158:0608). Its events (0x25 taken out of the crate, 0x26 back in it, 0x27 grabbed, 0x28
// let go, 0x29 thrown) are queued for the Cat (10e0:2a94), which in the original is always the creature of the one
// egg. Port addition (units.js): w is the egg's own unit, and only its creature is told. The Brain's common answer
// to 0x28 is response 101, the hatch (states.js applyOddballzBaseResponse); told of another unit's egg, a creature
// at home in its own egg would hatch inside the crate.
export function updateOddballzEgg(egg,w){
 const {shell,stage,random}=w,e=oddballzSpriteEdges(egg);
 if(egg.holder===null)updateOddballzSprite(egg,shell,stage,random);
 if(e.leftHolder){
  clearOddballzFilmstrip(egg.player);queueOddballzFilmstrip(egg.player,'GrabbedA');
  const voice=random.next()%2===1?0xb1:0xb0;
  w.note('creature sound list',egg.code);w.note('sound',voice);w.playEggVoice?.(egg.code,voice);
  w.note('sound',0x62);w.playEggSound?.(0x62);
  if(egg.was.field7e49||!egg.field7e49){w.cursor(5,1);w.event(0x25);}
 }else if(e.enteredHolder){
  returnOddballzEgg(w.crate,shell.eggTray,shell.eggSlot,w);w.note('sound',99);w.playEggSound?.(99);w.cursor(0,0);w.event(0x26);
 }else if(e.dropped){
  w.cursor(0,0);
  if(egg.speed<=ODDBALLZ_SPRITE_PHYSICS.dropMost){
   if(!oddballzNearFunnel(currentShelfRect(w),egg.middle.x,egg.middle.y))w.event(0x28);
   else{
    clearOddballzFilmstrip(egg.player);for(const name of ODDBALLZ_EGG_FUNNEL_FRAMES)queueOddballzFilmstrip(egg.player,name);
    w.crate.funnelBusy=1;egg.takeable=0;egg.falling=1;w.crate.tray=shell.eggTray<0?w.crate.tray:shell.eggTray;egg.fall=1;egg.z=ODDBALLZ_Z.fallingIntoFunnel;
   }
   egg.speed=0;
  }else w.event(0x29);
 // 1158:0608 rechecks +158 inside the three-edge release arm. The
 // other two release edges suppress grabbing but do not drop the egg.
 }else if(!e.droppedRight&&(egg.was.field7e47||!egg.field7e47)&&(e.grabbed||e.grabbedRight)){
  clearOddballzFilmstrip(egg.player);queueOddballzFilmstrip(egg.player,'GrabbedA');
  if(e.grabbed){
   w.cursor(5,1);const voice=random.next()%2===1?0xb1:0xb0;
   w.note('sound',voice);w.playEggSound?.(voice);w.event(0x27);
  }
 }
 if(egg.holder===null){
  if(egg.player){const r=stepOddballzFilmstrip(egg.player,egg.rect);if(r)setOddballzSpriteRect(egg,r,stage);}
  if(egg.falling){
   egg.fall=egg.fall*ODDBALLZ_SPRITE_PHYSICS.funnelFall;
   const shelf=currentShelfRect(w),{x,y}=egg.middle,drop=ftol(egg.fall),d=s16(oddballzFunnelX(shelf)-x);let nx=x;
   if(d!==0)nx=s16(x+(d>drop?drop:-drop<=d?d:-drop));
   moveOddballzSprite(egg,nx,s16(y+drop),stage);
   if(shelf.top+0x32<egg.rect.top){egg.takeable=1;egg.falling=0;egg.z=0;putOddballzSpriteAway(egg,1,w.shelf);openOddballzFunnel(w,0,egg);returnOddballzEgg(w.crate,shell.eggTray,shell.eggSlot,w);}
   if(!w.crate.funnel){egg.takeable=1;egg.falling=0;egg.z=0;openOddballzFunnel(w,0);}
  }
 }
}
// The egg's frames for the creature's states (1158:1191, 121d): it wobbles rand() % 3 + 1 times (the bound drawn again
// before each), then is held still; it opens ("DroppedA", the hatching).
export function wobbleOddballzEgg(egg,random){clearOddballzFilmstrip(egg.player);for(let i=0;i<random.next()%3+1;i++)queueOddballzFilmstrip(egg.player,'WobblesA');queueOddballzFilmstrip(egg.player,'GrabbedA');}
export function openOddballzEgg(egg){clearOddballzFilmstrip(egg.player);queueOddballzFilmstrip(egg.player,'DroppedA');}

// 1158:1010: the egg forms around the creature. Append (do not clear) the five runs,
// then center IntoEggA's rectangle on the supplied point; showing the egg is the state's job.
export function formOddballzEgg(egg,point,stage){
 for(const name of ['IntoEggA','WobblesA','WobblesA','WobblesA','GrabbedA'])queueOddballzFilmstrip(egg.player,name);
 const r=egg.player.strip.named('IntoEggA'),dx=s16(point.x-Math.trunc(s16(r.right+r.left)/2)),dy=s16(point.y-Math.trunc(s16(r.bottom+r.top)/2));
 setOddballzSpriteRect(egg,{left:r.left+dx,top:r.top+dy,right:r.right+dx,bottom:r.bottom+dy},stage);
}
