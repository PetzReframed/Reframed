// Port addition: creatures that are out together notice each other (docs oddballz/several-creatures-out.md, "Noticing each other"). The
// original has no creature that knows of another: no event has a second creature as its source, so no Brain row can
// answer one, and every trigger here is this port's. What a creature then does is the original's own, with nothing new:
// - it looks at the other creature: the head tracking every look uses (1160: lookAtOddballzSprite, a sprite's stored
//   point followed each update until its script looks elsewhere). Only the head and eyes turn: nothing of the game
//   reads the look for a decision;
// - sometimes it also backs away or comes nearer: the global state 20 (10e8:1b00, the creature's answer to a window
//   event), which it enters by itself too, with its walk to a stalking point (attacking.js
//   selectOddballzStalkingPoint: the corner of the stage across from a sprite; for coming nearer, the corner on the
//   sprite's own side).
// The other creature is never a target: cat.targetType is not set and no sprite type answers with it, so no scan
// over the sprite types and no path that ends in the mouth (attack, eat, wrestle, carry) can reach it. Nothing here
// runs with one creature out, and its random numbers are its own (a small stream kept on the world, started from
// the stage's seed without drawing from it): the stage's stream is drawn only by what global 20 and the stalking
// point themselves draw, as when the creature goes there by itself.
import {lookAtOddballzSprite} from './petting.js';
import {selectOddballzStalkingPoint} from './attacking.js';
import {setLocalStateAndAlign,setOddballzGlobal} from './states.js';
// A creature has two countdowns of its own, one for a look and one for a walk. Each is taken at the first update
// the creature may take it, and starts again only then.
// wait, spread: the next look is due after wait + (0 .. spread-1) updates: 450 to 900 updates are 13.5 to 27
// seconds at 30 ms, so with the wait for a moment it may be taken, a look about every 15 to 30 seconds while another
// creature is in sight. walkWait, walkSpread: the same for a walk, 2,400 to 4,800 updates (72 to 144 seconds).
// approach: of 100 walks, how many come nearer; the rest back away.
// range: how far the other may be for a look, in stage pixels between their stored points: most of a playpen (a
// stage of 1280 by 757 is 1487 from corner to corner). walkRange: how far it may be for a walk.
// calm: the global states in which a creature looks. They are the states of a creature that is awake and on the
// floor with its mouth and eyes not at work: idling (5), the walk to a place for an action (7, the program's
// "moment"), lazy (9), snub (10), ignore (11), grooming (12), affectionate (13), love (14), the window event (20),
// singing (29), curious (36), scary (37), training (41). Left out: hunting and eating, the hand's petting, rest and
// sleep, fear, carrying and playing with a toy, the egg, the funnel, the forms and the blind creature.
// walk: the global states a creature leaves for global 20, with nothing in its mouth: the calm states but love (the
// way to a favourite Grub, which the food poll would take up again at once), the window event itself and training;
// and the moment idle chooses what to do next (takeOddballzNoticeAtIdle). climbing: the local states of an idle
// exploration in the air or on an edge, which a walk waits out. lookRate: the head's rate, as the original's looks
// at a toy (3000).
export const ODDBALLZ_NOTICE=Object.freeze({wait:450,spread:451,walkWait:2400,walkSpread:2401,approach:50,range:900,walkRange:700,
 calm:Object.freeze([5,7,9,10,11,12,13,14,20,29,36,37,41]),walk:Object.freeze([5,7,9,10,11,12,13,29,36,37]),
 climbing:Object.freeze([16,17,18,19,20,27]),lookRate:3000});
const CALM_STATES=new Set(ODDBALLZ_NOTICE.calm),WALK_STATES=new Set(ODDBALLZ_NOTICE.walk),CLIMBING_STATES=new Set(ODDBALLZ_NOTICE.climbing);
const s16=value=>value<<16>>16;
function draw(stream){stream.state=(Math.imul(stream.state,1103515245)+12345)>>>0;return stream.state>>>16&0x7fff;}
// The next look (noticeWait) and the next walk (walkWait, with walkKind: 1 come nearer, 2 back away). Each counts
// down, and at zero and below it is due.
function armLook(cat,stream){cat.noticeWait=ODDBALLZ_NOTICE.wait+draw(stream)%ODDBALLZ_NOTICE.spread;}
function armWalk(cat,stream){
 cat.walkWait=ODDBALLZ_NOTICE.walkWait+draw(stream)%ODDBALLZ_NOTICE.walkSpread;
 cat.walkKind=draw(stream)%100<ODDBALLZ_NOTICE.approach?1:2;
}
// The nearest other creature that is shown and out of its egg, within range.
function nearest(units,cat,range){
 let other=null,least=range*range;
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
 unit.cat.noticed=other;stream.looks++;armLook(unit.cat,stream);
}
// The walk: global 20 in place of what the creature was doing. That state's own entry (10e8:1b00) shows its emotion
// and then either walks to a corner it picks at random or stays and looks around, by its roll against the Energy
// slider. Here the creature is sent there in order to walk, so whatever the entry chose, the walk is started (again)
// as the entry starts it (the point, then local state 24, whose own entry puts the destination point there), with
// the stalking point for the creature noticed: the corner across from it, mirrored for coming nearer. The roll
// stays the entry's own for a creature that goes to global 20 by itself. global(next): the unit's change of global
// state.
function walk(unit,other,stream,global){
 const {cat}=unit,nearer=cat.walkKind===1;
 global(20);
 // The original's routine with the other creature as the sprite it asks for; no sprite type stands for it.
 selectOddballzStalkingPoint({cat,stage:unit.stage,random:unit.random,resolveSprite:()=>other},1);
 if(nearer){
  const {stage}=unit,corner=cat.field94bf-1,left=!(corner&1),top=!(corner&2);
  cat.field93a5=s16(stage.width-cat.field93a5);cat.field93a7=s16(stage.height-cat.field93a7);
  cat.field94bf=1+Number(left)+2*Number(top);
  cat.field929f=draw(stream)%2?(top?128:0):(left?64:-64);
  stream.approaches++;
 }else stream.retreats++;
 cat.field94b5=0;setLocalStateAndAlign(unit,24);
 armWalk(cat,stream);
 look(unit,other,stream);
}
// Once an update, after the creatures' updates (world.js), with the units in play: nothing with fewer than two. The
// stream's counters are read by the tests alone: looks (every look, those of the walks too), approaches and
// retreats (the walks), and for each update a creature had a look or a walk
// due without taking one, far (nobody in range, or the creature in the hand) or busy (in a state that does not take
// it, or too far for a walk).
export function noticeOddballzCreatures(world,units){
 if(units.length<2)return;
 if(!world.noticed)Object.defineProperty(world,'noticed',{value:{state:((world.random.state??1)^0x4f444442)>>>0,looks:0,approaches:0,retreats:0,far:0,busy:0}});
 const stream=world.noticed,N=ODDBALLZ_NOTICE;
 for(const unit of units){
  const {cat}=unit;
  // A creature that went into its egg is let go of, by the one that watched it and as a watcher.
  if(cat.noticed&&(cat.inEgg||!cat.noticed.shown||cat.noticed.inEgg)){
   if(cat.being?.sprite?.lookSprite===cat.noticed)cat.being.sprite.lookSprite=0;
   cat.noticed=null;
  }
  if(cat.inEgg||!cat.shown)continue;
  if(cat.noticeWait===undefined){armLook(cat,stream);armWalk(cat,stream);}
  const lookDue=cat.noticeWait--<=0,walkDue=cat.walkWait--<=0;
  if(!lookDue&&!walkDue)continue;
  const other=free(cat)?nearest(units,cat,N.range):null;
  if(!other){stream.far++;continue;}
  const state=cat.gs.state;
  if(walkDue&&WALK_STATES.has(state)&&!CLIMBING_STATES.has(cat.sm.state)&&!cat.attachedType){
   const dx=other.middle.x-cat.middle.x,dy=other.middle.y-cat.middle.y;
   if(dx*dx+dy*dy<=N.walkRange*N.walkRange){walk(unit,other,stream,next=>setOddballzGlobal(unit,next));continue;}
  }
  if(lookDue&&CALM_STATES.has(state))look(unit,other,stream);
  else stream.busy++;
 }
}
// The moment idle chooses what to do next (idle.js, 10b8:18a8): a creature that is due for a walk takes it in place
// of idle's choice. Answers whether it took the choice. Never with one creature in play, or for a world that is no
// unit's.
export function takeOddballzNoticeAtIdle(w,global){
 if(w.unit===undefined)return false;
 const {cat}=w,units=w.units;
 if(units.length<2||!(cat.walkWait<0)||!free(cat))return false;
 const other=nearest(units,cat,ODDBALLZ_NOTICE.walkRange);
 if(!other)return false;
 walk(w,other,w.noticed,global);
 return true;
}
