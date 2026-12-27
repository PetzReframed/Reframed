// Port addition (docs oddballz/several-creatures-out.md, "Several creatures out"). The original was written with a count of creatures (shell
// +40c) and never run with more than one: outside the Cat's own code everything speaks to the one global Cat
// (DAT_11d8_82d8). Here a creature with what is its own (its egg sprite, its Brain tables, its shape percentages) is a
// unit, and the Cat's routines, which all take the world, are given a view of the world instead: an object whose
// prototype is the world. What a unit owns is found on its view; everything else is read through to the world. The
// first unit's parts stay on the world itself (world.cat, world.egg, world.brain ...). While it is the only unit it
// is the world itself, so a playpen with one creature runs exactly as it did, on the same object; it is given a view
// that owns only its sprite lookup when a second unit is made (world.js).
//
// Which world a routine is given says who is meant. The frame, the shelf and the toys hold the world: "the room". A
// creature's routines hold that creature's view, and w.cat, w.egg, w.event(n) there are its own.
// The tests load this module from a file; a browser never does.
const GUARDED=import.meta.url.startsWith('file:');
import {oddballzHolds,oddballzToyFor} from './toy-copies.js';
const catUnits=new WeakMap(),eggUnits=new WeakMap(),knownUnitLists=new WeakSet();
export function rememberOddballzUnit(unit){
 if(unit.cat)catUnits.set(unit.cat,unit);
 if(unit.egg)eggUnits.set(unit.egg,unit);
}
export function rememberOddballzUnitList(units){
 knownUnitLists.add(units);
 return units;
}
function unitInKnownList(units,unit){
 if(unit===undefined)return undefined;
 const index=unit.unit??0;
 if(index<units.length&&units[index]===unit)return unit;
 let lo=0,hi=Math.min(index,units.length-1);
 while(lo<=hi){
  const mid=(lo+hi)>>1,d=(units[mid].unit??0)-index;
  if(d===0)return units[mid]===unit?unit:undefined;
  if(d<0)lo=mid+1;else hi=mid-1;
 }
 return undefined;
}
export function oddballzUnitWithEgg(units,owner){
 if(knownUnitLists.has(units))return unitInKnownList(units,eggUnits.get(owner));
 for(let i=0;i<units.length;i++)if(units[i].egg===owner)return units[i];
}
export function oddballzUnitWithCat(units,owner){
 if(knownUnitLists.has(units))return unitInKnownList(units,catUnits.get(owner));
 for(let i=0;i<units.length;i++)if(units[i].cat===owner)return units[i];
}
// The world's own words that a creature's routines write (the hand's claim in pointer.js, states.js, cat-attachment.js
// and the egg; the grab wait; the Light Switch pressed by a creature). An assignment through a view would make a
// field on the view and leave the world's as it was, so on a view these three pass on to the world.
export const ODDBALLZ_VIEW_FORWARDS=Object.freeze(['held','grabWait','lightsOn']);
// index: the unit's number (0 for the first). fill(view) puts on the view what the unit owns. In the tests, never in
// a browser, the finished view takes no new field: a write of a world field that is not forwarded then throws a
// TypeError where it happens instead of being lost on the view.
export function createOddballzCreatureView(world,index,fill){
 const view=Object.create(world,{unit:{value:index}});
 for(const name of ODDBALLZ_VIEW_FORWARDS)Object.defineProperty(view,name,{get(){return world[name];},set(value){world[name]=value;}});
 fill?.(view);
 if(GUARDED)Object.preventExtensions(view);
 return view;
}
// The most creatures out at once. A playpen allows one unless crate.most says more (world.js, option creatures); a
// page is told the number by its server (ODDBALLZ_MAX_CREATURES, app.js) and takes ODDBALLZ_UNITS_DEFAULT when it is
// not told. The original's own table of creature types (DS:476a) and its list of eggs out (1150:3033) hold five;
// the port's lists are arrays. The desktop playpen allows 100. Hosted games use ODDBALLZ_MAX_CREATURES in
// server/shared/game_chooser.py. Each creature out is another creature to update and draw, with
// two more eye sprites: in Node without drawing an update took about 0.43 ms with one out, 0.60 ms with two and
// 1.18 ms with five, of the 30 ms an update has (drawing and phones were not measured). The sound device mixes
// seven samples at once for all of them, so many creatures mostly cut each other's voices short.
export const ODDBALLZ_UNITS_DEFAULT=10;
export const ODDBALLZ_UNITS_LIMIT=100;
// The selected egg (shell +210/+212, eggTray and eggSlot) is one pair in the shell. A unit after the first has its
// own pair on a view of the shell; the three shell words a creature or its egg writes (the command for the page,
// +4, and the two words of the egg it names) pass on to the shell, and the rest is read through.
export const ODDBALLZ_SHELL_FORWARDS=Object.freeze(['field4','field20c','field20e']);
export function createOddballzShellView(shell){
 const view=Object.create(shell,{eggTray:{value:-1,writable:true,enumerable:true},eggSlot:{value:-1,writable:true,enumerable:true}});
 for(const name of ODDBALLZ_SHELL_FORWARDS)Object.defineProperty(view,name,{get(){return shell[name];},set(value){shell[name]=value;}});
 if(GUARDED)Object.preventExtensions(view);
 return view;
}
// The units in play: the first always, as the one creature always is, and each other one while its egg is out of
// the crate (world.js keeps the list). A world put together without a list (the tests' own small worlds) is its own
// one unit.
export const oddballzUnits=w=>w.units??[w];
// Apply a toy's native contact rectangle to each creature before picking a recipient.
// The nearest qualifying centre wins, with stage order breaking ties.
export function nearestOddballzToyContact(w,toy,reaches){
 const units=oddballzUnits(w);
 let best=null,least=Infinity;
 for(const unit of units){
  const {cat}=unit;
  if((units.length>1&&cat.shown===0)||!reaches(cat))continue;
  if(units.length===1)return unit;
  const dx=toy.middle.x-cat.middle.x,dy=toy.middle.y-cat.middle.y,distance=dx*dx+dy*dy;
  if(distance<least){best=unit;least=distance;}
 }
 return best;
}
// Snow +7fc5 counts hits on the one original creature across all shots. Additional creatures keep
// their own count so their periodic updates and spray reactions consume only the hits they received.
export function oddballzSnowCounter(w,snow=w.resolveSprite(29),cat=w.cat){
 if(!snow||!w.units||cat===w.units[0]?.cat)return snow;
 return cat.snowHits??={field7fc5:0};
}
// A unit has an egg out: the entry it put on the crate's list of eggs out (1150:3033) is still there. The tray and
// slot alone would not say so, since another unit may take the same egg later.
export function oddballzUnitBusy(w){
 if(!w.unitEntries)return false;
 const index=w.unit??0,out=w.crate.out,entry=w.unitEntries[index];
 // Opening eggs in unit order leaves each entry at its unit number. Returning an egg can shift the others.
 return (entry!==undefined&&out[index]===entry)||out.includes(entry);
}
// The units that have an egg out, for the page (title, camera, name tags, Egg Info): in the order they were made.
// With one unit made it is the world when the crate lists an egg out, as the page asked before there were units.
export const oddballzUnitsOut=world=>world.allUnits?.length>1?world.allUnits.filter(unit=>oddballzUnitBusy(unit)):world.crate?.out?.length?[world]:[];
// The tray and slot (from 0) of the egg a unit has out: its own selected pair, or the crate's first with one unit.
export const oddballzUnitEgg=(world,unit)=>world.allUnits?.length>1?{tray:unit.shell.eggTray,slot:unit.shell.eggSlot}:world.crate.out[0];
// "An egg is out" as the Cat in its egg asks it (1150:2fe3): for a unit's view, this unit's own egg. A view is asked
// by its number, not by how many units are listed: the second unit's creature enters its egg state while the unit
// is being made, before it is on the list, and the first unit's egg, which is out then, is not its own.
export const oddballzOwnEggOut=w=>w.unit!==undefined||w.allUnits?.length>1?oddballzUnitBusy(w):w.crate.out[0]??null;
// The creature a toy, a Food owner or the shelf means where the original reads the global Cat. Asked by a creature's
// own routine: that creature. Asked by the room: the creature that has the toy in its mouth or carries it, or whose
// eye it is; else the nearest creature that is shown; else the first.
export function oddballzCreatureFor(w,toy){
 if(w.unit!==undefined||!w.units)return w;
 const units=w.units;
 // An eye's creature, also while that creature is home in its egg and its unit not in play.
 if(toy?.eyeCat&&w.allUnits?.length>1){const unit=oddballzUnitWithCat(w.allUnits,toy.eyeCat);if(unit)return unit;}
 if(units.length===1||!toy)return units[0];
 for(const unit of units){const cat=unit.cat;if(oddballzHolds(cat,toy)||toy.holder===cat||toy.eyeCat===cat||cat.lickingLocopop===toy)return unit;}
 let best=units[0],least=Infinity;const at=toy.middle;
 if(at)for(const unit of units){
  const cat=unit.cat;if(!cat.shown)continue;
  const dx=cat.middle.x-at.x,dy=cat.middle.y-at.y,distance=dx*dx+dy*dy;
  if(distance<least){least=distance;best=unit;}
 }
 return best;
}
// What a toy's scan over the sprite types meets at type 8 (a creature) and type 14 (its egg). With one unit, the
// sprite the toy's own lookup found, as in the original; with several, each unit's.
export function oddballzOfType(w,type,found){
 const units=oddballzUnits(w);
 if(units.length>1&&(type===12||type===13)){
  // Every creature's eye of that side, whether its creature is in play or home.
  const eyes=(w.allUnits??units).map(unit=>unit.cat.eyes?.[type-12]).filter(Boolean);
  return eyes.length?eyes:[found];
 }
 if(type!==8&&type!==14){
  // Port addition (toy-copies.js): every sprite of a toy type that has copies, and every ray, Quark or Snow where
  // the copies of their toy have one each (world.companions); the one sprite of a type otherwise.
  const made=w.toys?.get(type)??w.companions?.get(type);
  return made!==undefined&&made.length>1?made:[found];
 }
 if(units.length<2)return [found];
 return units.map(unit=>type===8?unit.cat:unit.egg);
}
// Every creature's eye of one side (type 12 or 13), whether its creature is in play or home, once a second unit is
// made: what the Snow and the ray look through for the eye they meet (snow-collision.js, raygun.js), where the
// original looks up its one eye of that type. Nothing with one unit, or in a playpen without eyes: the caller's own
// lookup then finds the eye as before.
export function oddballzEyesOf(w,type){
 if(!(w.allUnits?.length>1))return null;
 const eyes=w.allUnits.map(unit=>unit.cat.eyes?.[type-12]).filter(Boolean);
 return eyes.length?eyes:null;
}
// The unit of a creature or an egg that such a scan met.
export function oddballzUnitOf(w,sprite){
 const units=oddballzUnits(w);
 if(knownUnitLists.has(units))return oddballzUnitWithCat(units,sprite)??oddballzUnitWithEgg(units,sprite)??oddballzCreatureFor(w,sprite);
 return units.find(unit=>unit.cat===sprite||unit.egg===sprite)??oddballzCreatureFor(w,sprite);
}
// OddLove with several out (port addition: a creature of the same type can be the love). The original plays its
// OddLove event (171) at a hatch when the new creature's OddLove breed (its LNZ's [OddLove Breed Name]) is the breed
// of the creature that was out before it (10d8:0626). Here a creature's love is also a creature out beside it of
// that breed, or of its own breed. Asked by the creature that has just hatched: beside, whether its love is out;
// lovers, the units whose love it is and who are old enough for the event (over 17, as the original asks of the
// one hatching). Asked by a world that is not a unit's view (one creature): nobody.
const loves=(cat,other)=>{
 const mine=cat.being?.model,theirs=other.being?.model;
 return !!mine&&!!theirs?.breedName&&(mine.oddLoveBreedName===theirs.breedName||mine.breedName===theirs.breedName);
};
export function oddballzOddLove(w){
 const others=w.unit===undefined?[]:oddballzUnits(w).filter(unit=>unit!==w&&unit.cat.shown&&!unit.cat.inEgg);
 return {beside:others.some(unit=>loves(w.cat,unit.cat)),lovers:others.filter(unit=>loves(unit.cat,w.cat)&&unit.cat.age>17)};
}
// The eyes. The original has one pair of eye sprites (types 12 and 13: the left and the right eye, each a Food
// owner with its own model and state machine) and one meeting point for them (Utility 7), for its one Cat. Here
// every creature has a pair and a meeting point of its own, so each can lose its eyes whatever the others do: the
// first creature's are the stage's, a further unit's are made with it (world.js). cat.eyes holds a creature's pair,
// eye.eyeCat the creature an eye belongs to.
// A loose eye belongs to whichever creature it is nearest among those that miss an eye of its side. An eye is an
// eye: a creature takes back whichever loose left eye is its own at that moment, and its own look is restored
// (food.js returnOddballzEye). The rule is kept by exchanging eyes: when two creatures each have their eye of one
// side out on the stage and each eye is nearer the other creature, the two creatures exchange those two sprites.
// So a creature always has exactly one sprite for each side, no creature can take a third eye, and no eye is ever
// without a creature. margin: how much nearer, in stage pixels, the exchange must bring the two eyes together
// before it is made, so that two eyes about as far from both creatures do not change hands back and forth.
export const ODDBALLZ_EYE_EXCHANGE_MARGIN=30;
// Where a creature's eyes go back to: the creature, or its egg while it is in it (food.js foodAnchorType).
const eyeHome=unit=>unit.cat.sm.state===0x54?unit.egg.middle:unit.cat.middle;
// An eye that may change creature: out of its socket (its state machine past state 1) and on the stage, in the hand
// or not; an eye a creature holds in its mouth stays that creature's.
const looseEye=eye=>!!eye&&eye.sm.state!==1&&eye.holder===null&&!eye.field5f;
const apart=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
// Once an update, before the eyes' own updates (world.js), with every unit made. Nothing with one unit.
export function exchangeOddballzLooseEyes(world){
 const units=world.allUnits;
 if(!units||units.length<2)return;
 for(const side of [0,1])for(let i=0;i<units.length;i++){
  const a=units[i],mine=a.cat.eyes?.[side];
  if(!looseEye(mine))continue;
  for(let j=i+1;j<units.length;j++){
   const b=units[j],yours=b.cat.eyes?.[side];
   if(!looseEye(yours))continue;
   const now=apart(mine.middle,eyeHome(a))+apart(yours.middle,eyeHome(b)),exchanged=apart(mine.middle,eyeHome(b))+apart(yours.middle,eyeHome(a));
   if(exchanged+ODDBALLZ_EYE_EXCHANGE_MARGIN>=now)continue;
   a.cat.eyes[side]=yours;b.cat.eyes[side]=mine;yours.eyeCat=a.cat;mine.eyeCat=b.cat;
   break;
  }
 }
}
// A unit's lookup of a sprite by type (1080:17dc): its own creature and egg for 8 and 14, its own destination point
// for 6, its own eyes and their meeting point for 12, 13 and 7, and the world's answer for the rest.
// The point (Utility 6) is where a creature that walks to a place puts its destination: the walk then goes to that
// sprite's stored point, read again each update (locomotion.js). The original's one Cat has the one sprite. A unit
// after the first has a point of its own (world.js); sharing the stage's would let one creature's next walk move
// the place another is walking to, its way home to the funnel included. The first unit keeps the stage's.
export function createOddballzUnitLookup(world,unit){
 return type=>{
  type=type<<16>>16;
  if(type===8)return unit.cat;
  if(type===14)return unit.egg;
  if(type===6&&unit.point)return unit.point;
  if(type===7&&unit.eyePoint)return unit.eyePoint;
  if(type===12||type===13){const eye=unit.cat.eyes?.[type-12];if(eye)return eye;}
  // Port addition (toy-copies.js): among copies of a toy, the one this creature holds, has in mind or is nearest to.
  // A type of one sprite, which every type is until a copy is made, is the world's answer as before.
  if(world.copiedToys){const made=world.toys.get(type);if(made!==undefined&&made.length>1)return oddballzToyFor(unit.cat,made,oddballzUnits(world));}
  // No type answers with another creature: the scans over every type (the idle scan 1180:17f2 and the rest) must
  // never meet one (notice.js hands the creature it noticed to the two routines it uses directly).
  return world.resolveSprite(type);
 };
}
// A fact about the room (a toy taken, dropped or thrown, the shelf, the window, the camera): the original queues
// it for its one Cat (10e0:2a94); every creature in play is told. What happens to an egg is told to that egg's own
// creature alone (egg.js updateOddballzEgg).
export function tellOddballzCreatures(w,event){for(const unit of oddballzUnits(w))unit.event(event);}
// What the Brain is told with it (1120's record of the last event), where the original does both.
export function recordOddballzCreatures(w,event,detail){for(const unit of oddballzUnits(w))unit.brain.recordEvent(event,detail);}
