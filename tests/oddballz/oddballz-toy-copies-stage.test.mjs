// Copies of the Shelf's toys in a playpen made with the option toyCopies (web/oddballz/toy-copies.js): the slot's
// wait and offer, the making of a copy at a press, a copy put back and taken again, the kept row with two of a type,
// two creatures with a ball each, and what the Snow meets among copies. The first two tests need no game files; the
// others need the imported asset tree (resources/oddballz) and are skipped without it.
import test from 'node:test';
import assert from 'node:assert/strict';
import {ODDBALLZ_COPY_SLOTS,ODDBALLZ_TOY_WAIT,ODDBALLZ_TOYS_MOST,oddballzLinkedOf,oddballzMindToy,oddballzToyAtHome,oddballzToyOffer} from '../../web/oddballz/toy-copies.js';
import {applyOddballzSnowContact,recordOddballzSnowContacts} from '../../web/oddballz/snow-collision.js';
import {attachOddballzCatTarget,detachOddballzCatTarget} from '../../web/oddballz/cat-attachment.js';
import {oddballzCreatureFor} from '../../web/oddballz/units.js';
import {ODDBALLZ_UPDATE_MS,oddballzCreatureHitBall} from '../../web/oddballz/creature.js';
import {clearOddballzFilmstrip} from '../../web/oddballz/egg.js';
import {clearOddballzScript} from '../../web/oddballz/script.js';
import {openStockOddballzPictures} from './oddballz-stock-pictures-fixture.mjs';
import {sweepEggPresent,sweepTreePresent} from './oddballz-response-sweep-fixture.mjs';
import {hatchAll,toysProblem,unitsPlaypen,unitsState,UNITS_EGGS} from './oddballz-units-stage-fixture.mjs';

const KEPT_TOYS=201;
const present=count=>({skip:!sweepTreePresent()?'Original Oddballz assets are unavailable':
 !UNITS_EGGS.slice(0,count).every(([directory,code])=>sweepEggPresent(directory,code))&&'The original eggs are unavailable'});
// A playpen on the mocked 30 ms clock, as the long play tests make theirs.
function playpen(t,{eggs=1,...options}={}){
 let elapsed=0;
 t.mock.method(performance,'now',()=>elapsed);
 return unitsPlaypen({eggs:UNITS_EGGS.slice(0,eggs),seed:1,beforeStep(){elapsed+=ODDBALLZ_UPDATE_MS;},...options});
}
const middle=r=>[Math.trunc((r.left+r.right)/2),Math.trunc((r.top+r.bottom)/2)];
// The left button down at a place for one update, and up at another.
function press({pointer,step},x,y){pointer.moveTo(x,y);step();step();pointer.leftDown();step();}
function letGo({pointer,step},x,y){pointer.moveTo(x,y);step();step();pointer.leftUp();step();}
const sound=w=>{const wrong=toysProblem(w);assert.equal(wrong,null,wrong+'; '+unitsState(w));};

// The same saved walking observation as oddballz-ride-stage-fixture.mjs.
// Both creatures have hatched and use the real movement and jump updates.
function armRideWalk(unit,toy){
 const {cat}=unit,{sprite,body}=cat.being,{x,y}=toy.middle;
 unit.centreCat(x+(toy.type===17?30:12),y);
 clearOddballzScript(sprite,2,body);
 cat.gs.state=15;cat.sm.state=25;
 cat.targetType=cat.field94b5=toy.type;cat.field94a1=1;cat.field94a3=x;cat.field94a5=y;
 body.state[9]=0;
 oddballzMindToy(cat,toy);
}

// Give the walkers the same resolved point through their contact sample.
// A spent Pogo stays stationary while its original nap timer runs.
function settleRideToy(toy,step){
 toy.speed=0;
 if(toy.type===21){toy.field7f73=0;toy.field7f87=1680;}
 clearOddballzFilmstrip(toy.player);
 step();step();
}

for(const [type,name] of [[21,'Robo Pogo'],[17,'Seismo-Ball']])for(const copies of [false,true])
test(copies?`two stock creatures can ride separate ${name} copies at once`:
 `two stock creatures take turns riding one ${name} after player pickup and release`,present(2),async t=>{
 const pictures=type===21?await openStockOddballzPictures():null;
 const stage=await playpen(t,{eggs:2,creatures:2,toyCopies:copies,change(scene){
  if(pictures)scene.stageContents.shelf.filmstrips.set('\\art\\flmstrps\\Wind.flm',pictures.filmstrip('common/retail','WIND'));
 }});
 const {w,pointer,step}=stage,[first,second]=hatchAll(stage,['WA','HK']);
 const toy=w.resolveSprite(type),slot=ODDBALLZ_COPY_SLOTS.get(type),socket=middle(w.shelf.contents.slots[slot]);
 press(stage,...socket);assert.equal(toy.held,1);
 letGo(stage,360,240);assert.equal(toy.holder,null);
 settleRideToy(toy,step);
 let nextToy=toy;
 if(copies){
  for(let i=0;i<ODDBALLZ_TOY_WAIT&&w.toyWaits[slot];i++)step();
  press(stage,...socket);
  nextToy=w.toys.get(type)[1];
  assert.ok(nextToy?.held,'a second physical copy came from the Shelf');
  letGo(stage,700,240);assert.equal(nextToy.holder,null);
  settleRideToy(nextToy,step);
 }
 armRideWalk(first,toy);armRideWalk(second,nextToy);
 step();
 if(copies){
  assert.deepEqual([first.cat.gs.state,first.cat.sm.state,first.cat.ridingToy===toy],[23,68,true],unitsState(w));
  assert.deepEqual([second.cat.gs.state,second.cat.sm.state,second.cat.ridingToy===nextToy],[23,68,true],unitsState(w));
  // Retargeting by a new toy event must not move either active ride.
  oddballzMindToy(first.cat,nextToy);oddballzMindToy(second.cat,toy);
  for(let i=0;i<120&&!(first.cat.field93a3&&second.cat.field93a3);i++)step();
  assert.deepEqual([first.cat.sm.state,second.cat.sm.state,first.cat.field93a3,second.cat.field93a3],[68,68,1,1]);
  assert.ok(Math.abs(first.cat.middle.x-toy.middle.x)<Math.abs(first.cat.middle.x-nextToy.middle.x));
  assert.ok(Math.abs(second.cat.middle.x-nextToy.middle.x)<Math.abs(second.cat.middle.x-toy.middle.x));
  return;
 }
 const riders=[first,second].filter(unit=>unit.cat.sm.state===68);
 assert.equal(riders.length,1,unitsState(w));
 const [rider]=riders,follower=rider===first?second:first;
 assert.ok(rider.cat.ridingToy===toy);
 assert.equal(follower.cat.ridingToy,null);
 assert.equal(follower.resolveSprite(type),toy,'the other creature can still follow the same toy');
 follower.centreCat(700,240);
 for(let i=0;i<120&&rider.cat.sm.state===68&&!rider.cat.field93a3;i++)step();
 assert.deepEqual([rider.cat.sm.state,rider.cat.field93a3],[68,1],unitsState(w));
 armRideWalk(follower,toy);step();
 assert.deepEqual([rider.cat.sm.state,rider.cat.ridingToy===toy,follower.cat.ridingToy===null],[68,true,true]);
 assert.notEqual(follower.cat.sm.state,68,unitsState(w));
 if(type===17){
  attachOddballzCatTarget(follower,17,66);
  assert.deepEqual([follower.cat.attachedType,toy.field5f],[0,0],'the occupied Seismo-Ball cannot be taken into the other Cat’s paw');
 }
 follower.centreCat(700,240);
 const exposed=[];
 const grip=Object.values(toy.clampRect).some(Boolean)?toy.clampRect:toy.rect;
 for(let y=grip.bottom;y>=grip.top&&!exposed.length;y-=3){
  for(let x=grip.left;x<=grip.right;x+=3){
   const {being}=rider.cat;
   if(oddballzCreatureHitBall(being,{x,y},0,0,being.publishedRect)===-1){exposed.push(x,y);break;}
  }
 }
 assert.equal(exposed.length,2,`${name} is reachable clear of the rider`);
 pointer.moveTo(...exposed);pointer.leftDown();step();
 assert.deepEqual([w.held,toy.held,rider.cat.ridingToy===null],[1,1,true]);
 assert.notEqual(rider.cat.sm.state,68);
 letGo(stage,700,240);settleRideToy(toy,step);
 armRideWalk(follower,toy);step();
 assert.deepEqual([follower.cat.gs.state,follower.cat.sm.state,follower.cat.ridingToy===toy],[23,68,true],unitsState(w));

 // Cleanup shelves the same physical sprite and interrupts its rider.
 w.cleanupPlaypen();step();
 assert.deepEqual([toy.holder===w.shelf,first.cat.ridingToy===null,second.cat.ridingToy===null],[true,true,true]);
 assert.notEqual(follower.cat.sm.state,68);
 press(stage,...socket);assert.deepEqual([w.toys.get(type).length,toy.held],[1,1]);
 letGo(stage,360,240);settleRideToy(toy,step);
 armRideWalk(rider,toy);step();
 assert.deepEqual([rider.cat.gs.state,rider.cat.sm.state,rider.cat.ridingToy===toy],[23,68,true],unitsState(w));
});

test('a slot shows its toy while one can be taken: not while it waits, not at the ceiling, and as home says without the option',()=>{
 const toys=new Map([[17,[{}]],[18,[{}]]]),w={toyCopies:true,toyWaits:new Int16Array(13),toys};
 assert.equal(oddballzToyOffer({toyCopies:false,toyWaits:w.toyWaits,toys},1,17,0),0);
 assert.equal(oddballzToyOffer({toyCopies:false,toyWaits:w.toyWaits,toys},1,17,1),1);
 assert.deepEqual([oddballzToyOffer(w,1,17,0),oddballzToyOffer(w,1,17,1)],[1,1],'out or at home, one can be taken');
 w.toyWaits[1]=3;
 assert.deepEqual([oddballzToyOffer(w,1,17,0),oddballzToyOffer(w,1,17,1),oddballzToyOffer(w,2,18,0)],[0,0,1],'the slot that waits is empty');
 w.toyWaits[1]=0;
 // The Grub Jar, the Light Switch and the colour picker are the Shelf's: their slots are as home says.
 assert.deepEqual([oddballzToyOffer(w,9,15,0),oddballzToyOffer(w,9,15,1),oddballzToyOffer(w,10,26,0),oddballzToyOffer(w,12,32,0)],[0,1,0,0]);
 assert.deepEqual([oddballzToyOffer(w,4,20,0),oddballzToyOffer(w,8,25,0)],[1,1],'the Pop Box and the Locopop are handed out too');
 toys.set(17,Array.from({length:ODDBALLZ_TOYS_MOST-1},()=>({})));
 assert.deepEqual([oddballzToyOffer(w,1,17,0),oddballzToyOffer(w,1,17,1)],[0,1],'at the ceiling only a toy that lies there is shown');
 assert.deepEqual([...ODDBALLZ_COPY_SLOTS],[[16,0],[17,1],[18,2],[19,3],[20,4],[21,5],[22,6],[24,7],[25,8],[23,11]]);
});

test('among copies the Snow meets the first one out of the Shelf that it overlaps, and moves that one',()=>{
 const shelf={type:1},rect={left:100,top:100,right:140,bottom:140};
 const ball=holder=>({type:17,holder,rect:{...rect},speed:0,angle:0,fraction:{x:0}});
 const first=ball(shelf),second=ball(null),third=ball(null),eye={type:12,holder:shelf};
 const w={list:[third,second,first,eye],secondarySprites:[],toys:new Map([[17,[first,second,third]]]),copiedToys:2,cat:{},
  resolveSprite:type=>type===12?eye:null,random:{next:()=>7},event(){},brain:{recordEvent(){}}};
 const snow={rect:{left:120,top:120,right:160,bottom:160},field7f73:1,field7fc5:0};
 const flags=recordOddballzSnowContacts(snow,w);
 assert.equal(flags[17],1);assert.equal(snow.hitToys.get(17),second,'the one at home is passed over; the first made of those out is met');
 assert.equal(flags.findIndex(value=>value!==0),17);
 applyOddballzSnowContact(snow,w,17);
 assert.ok(second.speed>0,'the ball that was met is pushed');
 assert.deepEqual([first.speed,third.speed,snow.field7f73],[0,0,0]);
 // None out under the Snow: nothing of the type is met.
 second.holder=shelf;third.rect.left=500;third.rect.right=540;
 assert.equal(recordOddballzSnowContacts(snow,w)[17],0);assert.equal(snow.hitToys.get(17),undefined);
});

test('with the option a slot gives nothing while it waits and then another Seismo-Ball; a copy put back is the next one taken, and both are kept',present(1),async t=>{
 const written=[];
 const stage=await playpen(t,{toyCopies:true,change(scene){scene.writeToyOptions=changes=>{written.push(new Map(changes));return true;};}}),{w,step}=stage;
 const ball=w.bigMetalBall,slot=ODDBALLZ_COPY_SLOTS.get(17),balls=w.toys.get(17),sprites=w.list.length;
 step();
 assert.equal(oddballzToyAtHome(ball),true);
 const [x,y]=middle(ball.rect),layout=w.shelf.contents;
 assert.deepEqual([layout.home[slot],layout.offer[slot],w.toyWaits[slot]],[1,1,0]);
 press(stage,x,y);
 assert.deepEqual([ball.held,w.toyWaits[slot]],[1,ODDBALLZ_TOY_WAIT],'the take starts the slot\'s wait');
 letGo(stage,300,300);
 assert.equal(ball.holder,null);sound(w);
 // A press while the slot waits: nothing is made and the slot is drawn empty.
 press(stage,x,y);
 assert.ok(w.toyWaits[slot]>0,'the wait is still running at the press');
 assert.deepEqual([balls.length,w.copiedToys,w.held,layout.home[slot],layout.offer[slot]],[1,0,0,0,0]);
 stage.pointer.leftUp();step();
 for(let update=0;update<ODDBALLZ_TOY_WAIT&&w.toyWaits[slot]>0;update++)step();
 assert.deepEqual([w.toyWaits[slot],layout.home[slot],layout.offer[slot]],[0,0,1],'the wait over, the slot shows the toy again while its own is out');
 assert.equal(w.allUnits[0]===w,true,'no copy yet: the first creature is still the world itself');
 // The press on the offering slot makes a copy, and the same update gives it to the hand.
 press(stage,x,y);
 const copy=balls[1];
 assert.deepEqual([balls.length,w.copiedToys,w.list.length,copy?.copy,copy?.held,w.held,w.toyWaits[slot]],[2,1,sprites+1,1,1,1,ODDBALLZ_TOY_WAIT]);
 assert.deepEqual([w.allUnits.length,w.allUnits[0]===w,Object.getPrototypeOf(w.allUnits[0])===w],[1,false,true],'the first creature has its own view from the first copy on');
 assert.equal(w.resolveSprite(17)===ball,true,'the room\'s Seismo-Ball is the first one made');
 letGo(stage,480,300);
 assert.deepEqual([copy.holder,ball.holder],[null,null]);sound(w);
 for(let update=0;update<40;update++){step();sound(w);}
 // Both out: the kept row lists two of the type.
 assert.equal(typeof w.checkpointKeptPlaypen,'function');
 await w.checkpointKeptPlaypen();
 const row=written.at(-1)?.get(KEPT_TOYS);
 assert.deepEqual(row?.filter((_,i)=>i%4===0),[17,17],'the kept row: '+JSON.stringify(row));
 // The copy put back in the Shelf lies in the slot and is the one a later press takes: no third is made.
 press(stage,...middle(copy.rect));
 assert.equal(copy.held,1,'the copy is taken from the floor');
 letGo(stage,x,y);
 assert.equal(oddballzToyAtHome(copy),true,'let go over the Shelf it is put away');sound(w);
 for(let update=0;update<ODDBALLZ_TOY_WAIT+2;update++)step();
 assert.deepEqual([layout.home[slot],layout.offer[slot]],[1,1]);
 press(stage,x,y);
 assert.deepEqual([balls.length,copy.held,w.copiedToys],[2,1,1]);
 letGo(stage,480,300);sound(w);
 // Cleanup Playpen puts every sprite of the type away.
 w.cleanupPlaypen();step();
 assert.deepEqual(balls.map(oddballzToyAtHome),[true,true]);sound(w);
});

test('a start stands every kept toy of a type where copies are handed out, and the first of each type where they are not',present(1),async t=>{
 const kept=[17,300,300,0,17,520,300,0,18,400,520,0];
 const change=scene=>{scene.creatureProfiles.toyOptions.set(KEPT_TOYS,kept.slice());};
 const {w,step}=await playpen(t,{toyCopies:true,change});
 const balls=w.toys.get(17);
 assert.deepEqual([balls.length,w.copiedToys,balls.map(ball=>ball.holder),w.magnet.holder,w.allUnits[0]===w],[2,1,[null,null],null,false]);
 assert.ok(Math.abs(balls[0].middle.x-300)<=2&&Math.abs(balls[1].middle.x-520)<=2,`the two stand where they were left: ${balls[0].middle.x}, ${balls[1].middle.x}`);
 sound(w);
 for(let update=0;update<30;update++){step();sound(w);}
 t.mock.restoreAll();
 const plain=(await playpen(t,{change})).w;
 assert.deepEqual([plain.toys.get(17).length,plain.copiedToys,plain.bigMetalBall.holder,plain.magnet.holder,plain.allUnits[0]===plain],[1,0,null,null,true]);
 sound(plain);
});

test('a start with two kept Locopops gives each its own model and script, in the Shelf\'s Locopop colour',present(1),async t=>{
 const change=scene=>{scene.creatureProfiles.toyOptions.set(KEPT_TOYS,[25,300,300,0,25,560,300,0]);};
 const {w,step}=await playpen(t,{toyCopies:true,change}),pops=w.toys.get(25);
 assert.deepEqual([pops.length,w.copiedToys,pops.map(pop=>pop.holder)],[2,1,[null,null]]);
 assert.deepEqual([pops[0]===w.lollipop,pops[1].sprite!==pops[0].sprite,pops[1].model!==pops[0].model,pops[1].field7f71===pops[0].field7f71],[true,true,true,true]);
 sound(w);
 for(let update=0;update<60;update++){step();sound(w);}
});

// Each copy of the Transformer, the Sno-Blaster and the Atomic Ball has its own ray, Snow or Quark (the original has
// one of each, and one in flight): no copy waits for another's shot. A launcher fires when it is set off (+7e39, as
// a creature's knock or the Seismo-Ball's drop sets it), which queues the sequence whose frame launches.
test('two Transformers fire at once: each has its own ray in flight, and each ray pushes the Seismo-Ball in its own path',present(1),async t=>{
 const change=scene=>{scene.creatureProfiles.toyOptions.set(KEPT_TOYS,[16,700,300,0,16,700,520,0,17,300,315,0,17,300,535,0]);};
 const {w,step}=await playpen(t,{toyCopies:true,change}),guns=w.toys.get(16),balls=w.toys.get(17),rays=guns.map(oddballzLinkedOf);
 assert.deepEqual([guns.length,balls.length,rays[0]===w.rayBullet,rays[1]!==rays[0],rays[1]?.type,rays.map(ray=>ray.field7f75)],[2,2,true,true,27,[0,0]]);
 sound(w);
 for(const gun of guns)gun.field7e39=1;
 let together=0;const pushed=[false,false];
 for(let update=0;update<60;update++){
  step();sound(w);
  if(rays.every(ray=>ray.field7f75===1&&ray.holder===null))together++;
  balls.forEach((ball,i)=>{if(ball.speed>0)pushed[i]=true;});
 }
 assert.ok(together>0,'both rays were in flight in one update');
 assert.deepEqual(pushed,[true,true],'each ray met the ball in its own path');
 assert.deepEqual(rays.map(ray=>ray.field7f75),[0,0],'both rays are spent');
});

test('two Sno-Blasters each throw their own snowball, and two Atomic Balls each make their own flash at their own place',present(1),async t=>{
 const change=scene=>{scene.creatureProfiles.toyOptions.set(KEPT_TOYS,[19,300,300,0,19,300,560,0,22,700,300,0,22,700,560,0]);};
 const {w,step}=await playpen(t,{toyCopies:true,change}),blasters=w.toys.get(22),atoms=w.toys.get(19);
 const snows=blasters.map(oddballzLinkedOf),quarks=atoms.map(oddballzLinkedOf);
 assert.deepEqual([snows[0]===w.snow,snows[1]!==snows[0],snows[1]?.type,quarks[0]===w.quark,quarks[1]!==quarks[0],quarks[1]?.type],[true,true,29,true,true,28]);
 sound(w);
 for(const blaster of blasters)blaster.field7e39=1;
 let together=0;
 for(let update=0;update<40;update++){
  step();sound(w);
  if(snows.every(snow=>snow.field7f73!==0&&snow.holder===null))together++;
 }
 assert.ok(together>0,'both snowballs were in flight in one update');
 // Each ball's flash shows at that ball, both at once (a flash that is showing takes no new one, so both are let end).
 for(let update=0;update<120&&quarks.some(quark=>quark.field7f73!==0);update++)step();
 assert.deepEqual(quarks.map(quark=>quark.field7f73),[0,0],'both flashes are over');
 atoms.forEach((atom,i)=>quarks[i].activate(w,0,atom));
 assert.deepEqual(quarks.map(quark=>quark.field7f73),[1,1]);
 assert.deepEqual(quarks.map(quark=>[quark.middle.x,quark.middle.y]),atoms.map(atom=>[atom.middle.x,atom.middle.y]));
 for(let update=0;update<30;update++){step();sound(w);}
});

test('one Transformer alone fires the stage\'s one ray, as it always did',present(1),async t=>{
 const change=scene=>{scene.creatureProfiles.toyOptions.set(KEPT_TOYS,[16,700,300,0]);};
 const {w,step}=await playpen(t,{toyCopies:true,change}),gun=w.toys.get(16)[0];
 assert.deepEqual([w.toys.get(16).length,oddballzLinkedOf(gun),w.companions.size,w.copiedToys],[1,undefined,0,0]);
 gun.field7e39=1;
 let flown=false;
 for(let update=0;update<40;update++){step();flown||=w.rayBullet.field7f75===1;}
 assert.equal(flown,true,'the stage\'s ray flew');sound(w);
});

test('two creatures with two Seismo-Balls out each take one: a ball one of them holds is not the other\'s',present(2),async t=>{
 const change=scene=>{scene.creatureProfiles.toyOptions.set(KEPT_TOYS,[17,260,560,0,17,700,560,0]);};
 const stage=await playpen(t,{eggs:2,toyCopies:true,change}),{w}=stage;
 const [a,b]=hatchAll(stage,UNITS_EGGS.slice(0,2).map(row=>row[1])),balls=w.toys.get(17);
 assert.equal(balls.length,2);sound(w);
 attachOddballzCatTarget(a,17,66);
 const mine=a.cat.attachedSprite;
 assert.ok(balls.includes(mine),'the first creature holds one of the two');
 assert.deepEqual([a.resolveSprite(17)===mine,b.resolveSprite(17)===mine],[true,false],'each creature\'s lookup: the holder\'s ball, and another one for the other');
 attachOddballzCatTarget(b,17,66);
 const yours=b.cat.attachedSprite;
 assert.ok(balls.includes(yours)&&yours!==mine,'the second creature holds the other ball');
 assert.deepEqual([mine.field5f,yours.field5f,a.cat.attachedType,b.cat.attachedType],[1,1,17,17]);
 assert.deepEqual([oddballzCreatureFor(w,mine)===a,oddballzCreatureFor(w,yours)===b],[true,true]);
 sound(w);
 detachOddballzCatTarget(a);detachOddballzCatTarget(b);
 assert.deepEqual([mine.field5f,yours.field5f,a.cat.attachedSprite,b.cat.attachedSprite],[0,0,null,null]);
 sound(w);
});
