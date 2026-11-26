// Port addition: copies of the Shelf's toys. In the original each toy of the Shelf is one
// sprite, made with the stage (11a0:1bbb) and found by its type (1080:17dc): taken out, it leaves its slot empty until
// it is put back. Petz 5's Case hands out a new toy at every press on a row instead (Sprite_Case::RunClicks 4e17a0:
// no count is compared; the cell only waits 14 updates before it gives another). A playpen made with the option
// toyCopies (world.js) does the same: a slot whose toy is out shows the toy again after the wait, and a press on it
// makes another sprite of the type, a copy, which is never unmade: put back in the Shelf it lies in the slot and is
// the next one taken. Without the option, and until a copy is made, a playpen's toys are one of each and everything
// here answers what the game answered before, by the sprite's type.
//
// world.toys (stage-contents.js) lists the sprites of each toy type that leaves the Shelf, the first made first. A
// copy carries its number in toy.copy (from 1); the first sprite of a type has no such field and is the one the
// world's handle names (world.magnet, world.jack ...). world.copiedToys counts the copies made, world.toyWaits holds
// each slot's wait, and world.toyTurn is the copy whose update the frame is running.
//
// With copies, "the toy of type n" has three meanings, and each caller has its own:
// - a toy's own routine is given its sprite (the frame runs it for every sprite of the type);
// - the room (the Shelf, a scan over the types, what the ray or the Snow hits) means every sprite of the type
//   (units.js oddballzOfType), and its plain lookup answers the first made;
// - a creature means one of them (oddballzToyFor below), through its own lookup (units.js).
// The original has one ray, one Snow and one Quark, and allows one of each in flight. Each copy of the Transformer,
// the Sno-Blaster and the Atomic Ball has its own (stage-contents.js makes it with the copy; world.companions), so
// no copy waits for another's shot. They are not toys: they are not counted in the ceiling (a toy has at most one),
// not kept between visits, and one in flight at Cleanup Playpen ends its flight as the one always did.

// The updates a slot stays empty after a toy was taken from it: Petz 5's 14 updates of 50 ms, as updates of 30 ms.
export const ODDBALLZ_TOY_WAIT=23;
// The most toy sprites a playpen has, of every type together and the stage's ten among them, so the most toys that
// can be out of the Shelf at once. Petz 5 has no such number: its only bound is the 65,536 sprite numbers its
// GetUniqueID (4ac930) hands out. A playpen has nothing of the kind, and each toy is one more sprite to update and
// draw, so this ceiling stands in for it; a slot whose toy is out stops offering it when it is reached, without a
// sound or a tip, as Petz 5 says nothing either.
export const ODDBALLZ_TOYS_MOST=80;
// The toys that leave the Shelf, by sprite type, in the order of the Shelf's slots: Transformer, Seismo-Ball,
// Gravitron, Atomic Ball, Pop Box, Robo Pogo, Sno-Blaster, Liqui-Food, Locopop, Flavorizer. The Grub Jar, the Light
// Switch and the colour picker stay in the Shelf and are one each.
export const ODDBALLZ_TOY_TYPES=Object.freeze([16,17,18,19,20,21,22,24,25,23]);
// The toys the Shelf hands out copies of, each with its slot of the Shelf: every toy that leaves it. A copy of the
// Pop Box (20) is made with a head sprite of its own (stage-contents.js), and each box plays, stops and shows its
// own tune (pop-box.js). A copy of the Locopop (25) is a ball model with a script sprite of its own, whose set-up
// draws 150 random numbers (1068:10d0) when the copy is made; a Pop Box's draws two or three (1158:5a42); the
// other toys' draw none. So a seeded playpen runs on a different stream from the making of such a copy on, and
// never before it.
export const ODDBALLZ_COPY_SLOTS=new Map([[16,0],[17,1],[18,2],[19,3],[20,4],[21,5],[22,6],[24,7],[25,8],[23,11]]);
// The sprite that belongs to one toy where the original finds it by a type of one sprite: a Pop Box's head (type 37,
// the box's linked sprite +61). Nothing is linked until the toy has copies; the type's lookup is then no answer.
const linked=new WeakMap();
export function oddballzLinkSprite(toy,sprite){linked.set(toy,sprite);}
export const oddballzLinkedOf=toy=>linked.get(toy);

// Whether a type has more than one sprite. w: the world or a creature's view of it.
const copied=(w,type)=>w.toys?.get(type)?.length>1;
// The sprites of a type that has copies; nothing for a type of one sprite.
export function oddballzCopiesOf(w,type){
 const made=w.copiedToys?w.toys.get(type):undefined;
 return made!==undefined&&made.length>1?made:undefined;
}
// A toy lying in its slot: held by the Shelf, or by the Shelf's Limbo (type 3) while the Shelf is shut.
export const oddballzToyAtHome=toy=>toy.holder!==null&&(toy.holder.type===1||toy.holder.type===3);
// How many toy sprites the playpen has: the stage's ten and every copy. A copy is never unmade, so this is what the
// ceiling is held against: no more toys than that can ever be out.
export function oddballzToySprites(w){
 let sprites=0;
 for(const made of w.toys.values())sprites+=made.length;
 return sprites;
}
// The toys standing in the playpen or in the hand, for the page's stage values (app.js): type:x,y of each one's
// middle, a type's first sprite first.
export function oddballzToysOutText(w){
 const out=[];
 if(w.toys)for(const type of ODDBALLZ_TOY_TYPES)for(const toy of w.toys.get(type)??[])if(toy.holder===null)out.push(`${type}:${toy.middle.x},${toy.middle.y}`);
 return out.join(' ');
}
// Whether the Shelf's picture shows a toy in a slot (shelf-contents.js layout.offer). home: a sprite of the type lies
// in the slot. Where copies are handed out, a slot is empty while it waits and otherwise shows its toy as long as
// one can be taken: one that lies there, or one more below the ceiling.
export function oddballzToyOffer(w,slot,type,home){
 if(!w.toyCopies||!ODDBALLZ_COPY_SLOTS.has(type))return home;
 if(w.toyWaits[slot]>0)return 0;
 return Number(home!==0||oddballzToySprites(w)<ODDBALLZ_TOYS_MOST);
}

// The first sprite of a toy type (first: its handle on the world) or a copy of it. The frame asks this where it
// compared a sprite with the handle.
export const oddballzToyOf=(sprite,first)=>sprite===first||(sprite.copy>0&&first!=null&&sprite.type===first.type);

// Every sprite of the type of first, that one first: what the frame runs a toy's routine for. A world that does not
// list first as the first of its type (a stage put together by hand) has that one sprite.
export function oddballzToysLike(w,first){
 const made=w.toys?.get(first?.type);
 return made!==undefined&&made[0]===first?made:[first];
}

// Whether a creature holds this sprite at a paw or in its mouth (cat-attachment.js). The original's word for it is
// the sprite's type (Cat +24bf), which says so where a type has one sprite. Where it has several (copies of a toy;
// each creature's own eye of a side), it is the sprite the attach took (cat.attachedSprite): by the type alone a
// creature was refused its own eye while another had its own in its mouth. A creature whose type word was set
// without an attach has no such sprite and is asked by the type. type: the type the caller looked the sprite up by.
export const oddballzHolds=(cat,toy,type=toy.type)=>cat.attachedType===type&&(cat.attachedSprite?.type!==type||cat.attachedSprite===toy);

export function oddballzCanLickLocopop(w,toy){
 const holder=toy.holder;
 if(holder!=null&&(holder===w.resolveSprite(1)||holder===w.resolveSprite(3)))return false;
 return toy.shown!==0&&!(w.units??[w]).some(({cat})=>cat!==w.cat&&
  (cat.lickingLocopop===toy||oddballzHolds(cat,toy,25)));
}

export function oddballzSeismoBallHasRider(w,toy){
 return toy.type===17&&(w.units??[w]).some(({cat})=>cat!==w.cat&&cat.ridingToy===toy);
}

export function oddballzToyInUseByAnotherCat(w,toy){
 return (w.units??[w]).some(({cat})=>cat!==w.cat&&
  (cat.feedingTube===toy||toy.holder===cat||oddballzHolds(cat,toy)));
}

// The sprite a creature holds: the one its type finds, as the original looks it up; among copies, the sprite the
// attach took.
export function oddballzAttachedSprite(w,cat){
 const type=cat.attachedType;
 return copied(w,type)&&cat.attachedSprite?.type===type?cat.attachedSprite:w.resolveSprite(type);
}

// What each creature has in mind for a type that has copies: the sprite its lookup last chose, or the copy that last
// told it of something.
const minds=new WeakMap();
export const oddballzToyInMind=(cat,type)=>minds.get(cat)?.get(type);
// A copy told this creature an event (taken, dropped, thrown, a contact): it is the one the creature now means by
// the type, so a creature goes to the ball that was thrown and not to a nearer one at rest (world.js, the event).
// A creature that holds another sprite of the type, or has swallowed the one it has in mind, keeps that one in mind:
// when it lets go, its routines look the toy up again by its type and must find the one they held.
export function oddballzMindToy(cat,toy){
 if(cat.attachedType===toy.type&&cat.attachedSprite&&cat.attachedSprite!==toy)return;
 let mind=minds.get(cat);
 const kept=mind?.get(toy.type);
 if(kept!==undefined&&kept!==toy&&kept.holder===cat)return;
 if(!mind)minds.set(cat,mind=new Map());
 mind.set(toy.type,toy);
}
// Another creature has the sprite at a paw, in its mouth or inside it.
function anothers(cat,toy,units){
 for(const unit of units){
  const other=unit.cat;
  if(other!==cat&&(toy.holder===other||(other.attachedType===toy.type&&other.attachedSprite===toy)))return true;
 }
 return false;
}
// "The toy of that type" as one creature sees it, for a type that has copies: the creature's routines name a toy by
// its type (its target, what it holds, what it looks at), and the original has one sprite to find. made: the type's
// sprites, the first made first; units: the units in play (units.js).
// 1. The sprite the creature holds, or has swallowed.
// 2. The one it has in mind, while that one is out of the Shelf and no other creature's.
// 3. The nearest one that is out of the Shelf and no other creature's; the creature then has it in mind.
// 4. One that is at home in the Shelf, where the creature goes for it as it goes for the one toy; else the first.
export function oddballzToyFor(cat,made,units){
 const type=made[0].type;
 if(made.includes(cat.ridingToy))return cat.ridingToy;
 if(type===25&&made.includes(cat.lickingLocopop))return cat.lickingLocopop;
 if(type===24&&made.includes(cat.feedingTube))return cat.feedingTube;
 if(cat.attachedType===type&&made.includes(cat.attachedSprite))return cat.attachedSprite;
 for(const toy of made)if(toy.holder===cat)return toy;
 let mind=minds.get(cat);
 const kept=mind?.get(type);
 if(kept!==undefined&&kept.holder===null&&made.includes(kept)&&!anothers(cat,kept,units))return kept;
 let best=null,least=Infinity;
 const at=cat.middle;
 for(const toy of made){
  if(toy.holder!==null||anothers(cat,toy,units))continue;
  const dx=toy.middle.x-at.x,dy=toy.middle.y-at.y,distance=dx*dx+dy*dy;
  if(distance<least){least=distance;best=toy;}
 }
 if(best!==null){
  if(!mind)minds.set(cat,mind=new Map());
  mind.set(type,best);
  return best;
 }
 return made.find(oddballzToyAtHome)??made[0];
}
