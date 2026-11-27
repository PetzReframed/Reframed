// The ground for copies of the Shelf's toys (web/oddballz/toy-copies.js): the list of each toy type's sprites, the
// world option, and the helpers the frame, the creatures' lookups and the attach go through. No playpen makes a copy
// here: every helper is shown to answer, for a type of one sprite, what the game answered by the sprite's type, and
// the rule for a type that has copies is tried on hand-made sprites. The last test needs the imported asset tree
// (resources/oddballz) and is skipped without it.
import test from 'node:test';
import assert from 'node:assert/strict';
import {ODDBALLZ_TOY_TYPES,ODDBALLZ_TOY_WAIT,ODDBALLZ_TOYS_MOST,oddballzAttachedSprite,oddballzHolds,oddballzToyFor,oddballzToyOf,
 oddballzToysLike} from '../../web/oddballz/toy-copies.js';
import {createOddballzUnitLookup,oddballzCreatureFor,oddballzOfType} from '../../web/oddballz/units.js';
import {attachOddballzCatTarget,detachOddballzCatTarget} from '../../web/oddballz/cat-attachment.js';
import {createOddballzWorld} from '../../web/oddballz/world.js';
import {ODDBALLZ_UPDATE_MS} from '../../web/oddballz/creature.js';
import {sweepEggPresent,sweepTreePresent} from './oddballz-response-sweep-fixture.mjs';
import {hatchAll,toysProblem,unitsPlaypen,unitsState,UNITS_EGGS} from './oddballz-units-stage-fixture.mjs';

const toy=(type,x,y,more={})=>({type,holder:null,middle:{x,y},...more});
const creature=(x,y,more={})=>({middle:{x,y},attachedType:0,shown:1,...more});
// A room whose lookup finds the first sprite of a type; toys: the lists a stage would keep.
function room(toys,cats){
 const units=cats.map(cat=>({cat}));
 const world={cat:cats[0],units,toys,copiedToys:[...toys.values()].reduce((sum,made)=>sum+made.length-1,0),
  resolveSprite:type=>toys.get(type)?.[0]??null};
 return {world,units};
}

test('a playpen hands out no copies unless it is asked to, and keeps the option out of its plain fields',()=>{
 const base={left:0,top:0,right:400,bottom:100,width:400,height:100},small={left:0,top:0,right:8,bottom:8,width:8,height:8};
 const scene=()=>({shelf:{named:n=>n==='ShlfA'?base:small},eggs:[],creatures:new Map()});
 const w=createOddballzWorld(scene(),{width:640,height:480},{next:()=>100});
 assert.deepEqual([w.toyCopies,w.copiedToys],[false,0]);
 for(const name of ['toyCopies','copiedToys','toys'])assert.equal(Object.keys(w).includes(name),false,name);
 // A stage without the Shelf's toys lists none, and the helpers then go by the sprite they are given.
 assert.equal(w.toys,undefined);
 const lone=toy(17,0,0);
 assert.deepEqual(oddballzToysLike(w,lone),[lone]);assert.deepEqual(oddballzToysLike(w,null),[null]);
 const asked=createOddballzWorld(scene(),{width:640,height:480},{next:()=>100},{toyCopies:true});
 assert.deepEqual([asked.toyCopies,asked.copiedToys],[true,0]);
 assert.deepEqual([ODDBALLZ_TOY_TYPES.length,new Set(ODDBALLZ_TOY_TYPES).size,ODDBALLZ_TOY_WAIT,ODDBALLZ_TOYS_MOST],[10,10,23,80]);
 for(const single of [15,26,32])assert.equal(ODDBALLZ_TOY_TYPES.includes(single),false,'type '+single+' stays one');
});

test('with one sprite a type every helper answers what the sprite\'s type answered',()=>{
 const ball=toy(17,10,10),magnet=toy(18,20,20),a=creature(0,0),b=creature(500,0);
 const {world,units}=room(new Map([[17,[ball]],[18,[magnet]]]),[a,b]);
 // The frame: the handle's sprite, and nothing else of its type that is not a copy.
 assert.equal(oddballzToyOf(ball,ball),true);assert.equal(oddballzToyOf(magnet,ball),false);
 assert.equal(oddballzToyOf(toy(17,0,0),ball),false,'another sprite of the type that carries no number');
 assert.equal(oddballzToyOf(ball,undefined),false);assert.equal(oddballzToyOf(ball,null),false);
 assert.equal(oddballzToysLike(world,ball),world.toys.get(17));assert.deepEqual(oddballzToysLike(world,ball),[ball]);
 const stranger=toy(17,0,0);
 assert.deepEqual(oddballzToysLike(world,stranger),[stranger],'a sprite the stage does not list first is run by itself');
 // The scans: the sprite the caller found.
 assert.deepEqual(oddballzOfType(world,17,'found'),['found']);assert.deepEqual(oddballzOfType(world,9,'found'),['found']);
 // Holding is the type word, whichever sprite the attach took.
 a.attachedType=17;a.attachedSprite=null;
 assert.equal(oddballzHolds(a,ball),true);assert.equal(oddballzHolds(a,magnet),false);
 assert.equal(oddballzHolds(a,magnet,17),true,'asked by the type the caller looked up');
 assert.equal(oddballzAttachedSprite(world,a),ball);
 assert.equal(oddballzCreatureFor(world,ball),units[0],'the creature that has the ball');
 assert.equal(oddballzCreatureFor(world,magnet),units[0],'else the nearest creature');
 // A creature's lookup: the world's answer.
 const asked=[],lookup=createOddballzUnitLookup({...world,copiedToys:0,resolveSprite:type=>{asked.push(type);return world.resolveSprite(type);}},units[1]);
 assert.equal(lookup(17),ball);assert.equal(lookup(18),magnet);assert.deepEqual(asked,[17,18]);
});

test('a copy is its type\'s sprite to the frame, to the scans and to the creature that holds it',()=>{
 const first=toy(17,10,10),second=toy(17,400,10,{copy:1}),magnet=toy(18,20,20),a=creature(0,0),b=creature(500,0);
 const {world,units}=room(new Map([[17,[first,second]],[18,[magnet]]]),[a,b]);
 assert.equal(world.copiedToys,1);
 assert.equal(oddballzToyOf(second,first),true);assert.equal(oddballzToyOf(second,magnet),false);
 assert.deepEqual(oddballzToysLike(world,first),[first,second]);
 assert.deepEqual(oddballzOfType(world,17,first),[first,second]);assert.deepEqual(oddballzOfType(world,18,'found'),['found']);
 b.attachedType=17;b.attachedSprite=second;
 assert.deepEqual([oddballzHolds(b,second),oddballzHolds(b,first),oddballzHolds(a,first)],[true,false,false]);
 // Each creature has an eye of each side: one that holds its own does not hold another's of that side.
 const ownEye=toy(12,0,0),otherEye=toy(12,500,0),eyed=creature(0,0,{attachedType:12,attachedSprite:ownEye});
 assert.deepEqual([oddballzHolds(eyed,ownEye,12),oddballzHolds(eyed,otherEye,12)],[true,false]);
 assert.equal(oddballzAttachedSprite(world,b),second);
 b.attachedType=18;assert.equal(oddballzAttachedSprite(world,b),magnet,'a type word that no longer names the sprite goes by the type');
 b.attachedType=17;
 assert.equal(oddballzCreatureFor(world,second),units[1],'the creature that has this ball');
 assert.equal(oddballzCreatureFor(world,first),units[0],'the other ball is nobody\'s: the nearest creature');
 // Each creature's lookup answers its own ball; a type of one sprite is still the world's answer.
 const mine=createOddballzUnitLookup(world,units[0]),yours=createOddballzUnitLookup(world,units[1]);
 assert.deepEqual([mine(17),yours(17),mine(18),yours(18)],[first,second,magnet,magnet]);
});

test('among copies a creature\'s toy is the one it holds, then the one it has in mind, then the nearest one out, then one at home',()=>{
 const shelf={type:1},limbo={type:3};
 const make=()=>{
  const near=toy(17,50,0),far=toy(17,300,0,{copy:1}),third=toy(17,900,0,{copy:2}),a=creature(0,0),b=creature(1000,0);
  return {near,far,third,a,b,made:[near,far,third],units:[{cat:a},{cat:b}]};
 };
 {
  const {near,far,a,made,units}=make();
  assert.equal(oddballzToyFor(a,made,units),near,'the nearest one that is out');
  // In mind: the choice stays while that sprite is out, even when another comes nearer.
  far.middle.x=10;assert.equal(oddballzToyFor(a,made,units),near);
  // Put away, it is no longer the one; the nearest one out is chosen and kept.
  near.holder=shelf;assert.equal(oddballzToyFor(a,made,units),far);
  near.holder=null;near.middle.x=1;assert.equal(oddballzToyFor(a,made,units),far);
 }
 {
  const {near,far,third,a,b,made,units}=make();
  // What the creature holds comes before everything; what it has swallowed too.
  a.attachedType=17;a.attachedSprite=third;assert.equal(oddballzToyFor(a,made,units),third);
  a.attachedType=0;a.attachedSprite=null;far.holder=a;assert.equal(oddballzToyFor(a,made,units),far);
  far.holder=null;
  // Another creature's sprite is passed over, at a paw or inside it.
  b.attachedType=17;b.attachedSprite=near;assert.equal(oddballzToyFor(a,made,units),far);
  assert.equal(oddballzToyFor(b,made,units),near);
  b.attachedType=0;b.attachedSprite=null;far.holder=b;assert.equal(oddballzToyFor(a,made,units),near);
 }
 {
  const {near,far,third,a,b,made,units}=make();
  // None out: one that is at home, in the Shelf or in its Limbo while the Shelf is shut; else the first made.
  near.holder=b;far.holder=limbo;third.holder=shelf;assert.equal(oddballzToyFor(a,made,units),far);
  far.holder=b;assert.equal(oddballzToyFor(a,made,units),third);
  third.holder=b;assert.equal(oddballzToyFor(a,made,units),near);
 }
});

test('a creature picks a free copy while another rides, feeds or licks, and can take the first after release',()=>{
 for(const [type,activity] of [[17,'ridingToy'],[21,'ridingToy'],[24,'feedingTube'],[25,'lickingLocopop']]){
  const near=toy(type,1,0),far=toy(type,80,0,{copy:1}),made=[near];
  const first=creature(0,0),second=creature(2,0,{attachmentBounds:{},sm:{state:0}});
  const third=creature(1,0,{attachmentBounds:{},sm:{state:0}});
  const {world,units}=room(new Map([[type,made]]),[first,second,third]);
  const w={...world,cat:second,resolveSprite:createOddballzUnitLookup(world,units[1])};
  first[activity]=near;
  attachOddballzCatTarget(w,type,7);
  assert.equal(second.attachedType,0,'one occupied toy, type '+type);
  made.push(far);world.copiedToys=w.copiedToys=1;
  // Both can approach the first. Once it is in use the other creature must choose the free copy.
  first[activity]=null;
  assert.equal(w.resolveSprite(type),near);
  first[activity]=near;
  attachOddballzCatTarget(w,type,7);
  assert.equal(second.attachedSprite,far);
  assert.equal(first[activity],near);
  // With both copies in use the lookup falls back to the first. The attachment must still refuse it.
  const waiting={...world,cat:third,resolveSprite:createOddballzUnitLookup(world,units[2])};
  assert.equal(waiting.resolveSprite(type),near);
  attachOddballzCatTarget(waiting,type,7);
  assert.equal(third.attachedType,0);
  assert.equal(first[activity],near);
  assert.equal(second.attachedSprite,far);

  detachOddballzCatTarget(w);
  attachOddballzCatTarget(waiting,type,7);
  assert.equal(third.attachedSprite,far);
  assert.equal(first[activity],near);
  detachOddballzCatTarget(waiting);far.holder={type:1};
  first[activity]=null;
  attachOddballzCatTarget(w,type,7);
  assert.equal(second.attachedSprite,near);
 }
});

const stock={skip:!sweepTreePresent()?'Original Oddballz assets are unavailable':!sweepEggPresent(...UNITS_EGGS[0])&&'The original egg is unavailable'};
test('the stock stage lists one sprite for each toy that leaves the Shelf, and a press on the slot of a toy that is out makes none',stock,async t=>{
 let elapsed=0;
 t.mock.method(performance,'now',()=>elapsed);
 const stage=await unitsPlaypen({eggs:UNITS_EGGS.slice(0,1),seed:1,beforeStep(){elapsed+=ODDBALLZ_UPDATE_MS;}}),{w,pointer,step}=stage;
 assert.deepEqual([w.toyCopies,w.copiedToys],[false,0]);
 assert.deepEqual([...w.toys.keys()].sort((x,y)=>x-y),[...ODDBALLZ_TOY_TYPES].sort((x,y)=>x-y));
 for(const type of ODDBALLZ_TOY_TYPES){
  const made=w.toys.get(type);
  assert.equal(made.length,1,'type '+type);
  assert.equal(made[0]===w.resolveSprite(type),true,'type '+type+' is the sprite the stage finds by type');
  assert.equal(made[0].copy,undefined,'type '+type+': the first sprite carries no number');
  assert.equal(w.list.filter(sprite=>sprite.type===type).length,1,'type '+type+' is on the stage once');
  assert.deepEqual(oddballzToysLike(w,made[0]),made);
 }
 for(const [name,type] of [['bigMetalBall',17],['magnet',18],['atomicBall',19],['jack',20],['roboPogo',21],['dropper',23],['slimeFood',24],['lollipop',25]])
  assert.equal(w[name]===w.toys.get(type)[0],true,'world.'+name+' is the first sprite of type '+type);
 assert.equal(toysProblem(w),null);
 hatchAll(stage,[UNITS_EGGS[0][1]]);
 assert.equal(toysProblem(w),null,unitsState(w));
 // The Seismo-Ball out of its slot by the pointer, set down left of the Shelf; then a press on the empty slot.
 const ball=w.bigMetalBall,sprites=w.list.length;
 assert.equal(ball.holder===w.shelf,true,'the Seismo-Ball is at home');
 const slot={...ball.rect},x=Math.trunc((slot.left+slot.right)/2),y=Math.trunc((slot.top+slot.bottom)/2);
 pointer.moveTo(x,y);step();step();pointer.leftDown();step();
 assert.equal(ball.held,1,'the press on its slot takes the Seismo-Ball');
 pointer.moveTo(300,300);step();step();pointer.leftUp();step();
 assert.equal(ball.holder,null,'the Seismo-Ball is out');
 assert.equal(toysProblem(w),null,unitsState(w));
 pointer.moveTo(x,y);step();step();pointer.leftDown();step();
 assert.deepEqual([w.toys.get(17).length,w.list.length,w.copiedToys,ball.held,ball.holder],[1,sprites,0,0,null],'nothing was made and nothing of the ball was taken');
 pointer.leftUp();step();
 for(let update=0;update<60;update++){step();const wrong=toysProblem(w);assert.equal(wrong,null,wrong+'; '+unitsState(w));}
});
