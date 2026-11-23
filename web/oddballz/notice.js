// Port addition: creatures that are out together notice each other (docs oddballz.md, "Noticing each other"). The original has no
// creature that knows of another: no event has a second creature as its source, so no Brain row can answer one, and
// every trigger here is this port's. What a creature then does is the original's own, with nothing new:
// - it looks at the other creature: the head tracking every look uses (1160: lookAtOddballzSprite, a sprite's stored
//   point followed each update until its script looks elsewhere);
// - sometimes it also backs away or comes nearer: the global state 20 (10e8:1b00), which the creature enters by
//   itself too, with its walk to a stalking point (attacking.js selectOddballzStalkingPoint: the corner of the stage
//   across from a sprite; for coming nearer, the corner on the sprite's own side).
// The other creature is never a target: cat.targetType is not set and no sprite type answers with it, so no scan
// over the sprite types and no path that ends in the mouth (attack, eat, wrestle, carry) can reach it. Nothing here
// runs with one creature out, and its random numbers are its own (a small stream kept on the world, started from
// the stage's seed without drawing from it): the stage's stream is drawn only by what global 20 and the stalking
// point themselves draw, as when the creature goes there by itself.
import {lookAtOddballzSprite} from './petting.js';
import {selectOddballzStalkingPoint} from './attacking.js';
// wait, spread: a creature's next notice is due after wait + (0 .. spread-1) updates out of its egg: 400 to 800
// updates are 12 to 24 seconds at 30 ms. range: how far the other may be, in stage pixels between their stored
// points. look, approach: of 100 notices, how many only look and how many also come nearer; the rest back away.
// calm: the global states in which a creature that is due looks at once (idle with what idle chose for it, lazy,
// and the wandering state 20); a walk waits for the moment idle chooses what to do next, and after patience updates
// without one it is a look instead. lookRate: the head's rate, as the original's looks at a toy (3000).
export const ODDBALLZ_NOTICE=Object.freeze({wait:400,spread:401,range:420,look:70,approach:15,calm:Object.freeze([5,9,20]),patience:300,lookRate:3000});
const s16=value=>value<<16>>16;
function draw(stream){stream.state=(Math.imul(stream.state,1103515245)+12345)>>>0;return stream.state>>>16&0x7fff;}
// The next notice of a creature: when (noticeWait counts down, and below zero counts how long it has been due) and
// of which kind (noticeKind: 0 look, 1 come nearer, 2 back away).
function arm(cat,stream){
 cat.noticeWait=ODDBALLZ_NOTICE.wait+draw(stream)%ODDBALLZ_NOTICE.spread;
 const kind=draw(stream)%100;
 cat.noticeKind=kind<ODDBALLZ_NOTICE.look?0:kind<ODDBALLZ_NOTICE.look+ODDBALLZ_NOTICE.approach?1:2;
}
// The nearest other creature that is shown and out of its egg, within range.
function nearest(units,cat){
 let other=null,least=ODDBALLZ_NOTICE.range*ODDBALLZ_NOTICE.range;
 for(const {cat:near} of units){
  if(near===cat||!near.shown||near.inEgg)continue;
  const dx=near.middle.x-cat.middle.x,dy=near.middle.y-cat.middle.y,distance=dx*dx+dy*dy;
  if(distance<=least){least=distance;other=near;}
 }
 return other;
}
const free=cat=>cat.active&&cat.held!==1&&cat.shown&&!cat.inEgg&&!!cat.being?.sprite?.fudgers;
function look(unit,other,stream){
 lookAtOddballzSprite(unit,0,ODDBALLZ_NOTICE.lookRate,()=>other);
 unit.cat.noticed=other;stream.looks++;arm(unit.cat,stream);
}
// Once an update, after the creatures' updates (world.js), with the units in play: nothing with fewer than two.
export function noticeOddballzCreatures(world,units){
 if(units.length<2)return;
 if(!world.noticed)Object.defineProperty(world,'noticed',{value:{state:((world.random.state??1)^0x4f444442)>>>0,looks:0,approaches:0,retreats:0}});
 const stream=world.noticed;
 for(const unit of units){
  const {cat}=unit;
  // A creature that went into its egg is let go of, by the one that watched it and as a watcher.
  if(cat.noticed&&(cat.inEgg||!cat.noticed.shown||cat.noticed.inEgg)){
   if(cat.being?.sprite?.lookSprite===cat.noticed)cat.being.sprite.lookSprite=0;
   cat.noticed=null;
  }
  if(cat.inEgg||!cat.shown)continue;
  if(cat.noticeWait===undefined)arm(cat,stream);
  if(cat.noticeWait-->0)continue;
  // Due. A walk waits for idle's next choice (takeOddballzNoticeAtIdle) until its patience is over.
  if(cat.noticeKind!==0&&-cat.noticeWait<=ODDBALLZ_NOTICE.patience)continue;
  if(!free(cat)||!ODDBALLZ_NOTICE.calm.includes(cat.gs.state))continue;
  const other=nearest(units,cat);
  if(other)look(unit,other,stream);
 }
}
// The moment idle chooses what to do next (idle.js, 10b8:18a8): a creature that is due for a walk goes to global
// 20 in place of idle's choice. That state's own entry decides whether it walks (its roll against slider 1) or stays
// and looks around; when it walks, the point is the stalking point for the creature noticed, mirrored for coming
// nearer. Answers whether it took the choice. Never with one creature in play, or for a world that is no unit's.
export function takeOddballzNoticeAtIdle(w,global){
 if(w.unit===undefined)return false;
 const {cat}=w,units=w.units;
 if(units.length<2||!(cat.noticeWait<0)||!cat.noticeKind||!free(cat))return false;
 const other=nearest(units,cat);
 if(!other)return false;
 const stream=w.noticed,nearer=cat.noticeKind===1;
 global(20);
 if(cat.gs.state===20&&cat.sm.state===24){
  // The original's routine with the other creature as the sprite it asks for; no sprite type stands for it.
  selectOddballzStalkingPoint({cat,stage:w.stage,random:w.random,resolveSprite:()=>other},1);
  if(nearer){
   const {stage}=w,corner=cat.field94bf-1,left=!(corner&1),top=!(corner&2);
   cat.field93a5=s16(stage.width-cat.field93a5);cat.field93a7=s16(stage.height-cat.field93a7);
   cat.field94bf=1+Number(left)+2*Number(top);
   cat.field929f=draw(stream)%2?(top?128:0):(left?64:-64);
   stream.approaches++;
  }else stream.retreats++;
 }
 look(w,other,stream);
 return true;
}
