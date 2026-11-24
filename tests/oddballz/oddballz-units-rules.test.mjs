// Several creatures out, the rules (web/oddballz/units.js; docs oddballz/several-creatures-out.md, "Several creatures out"). Stock playpens
// with two eggs taken out by the pointer; the world option that allows it is on in these tests and off everywhere
// else. One test compares one creature out with the option on and off. Needs the imported asset tree
// (resources/oddballz); without it every test here is skipped. Each test hatches one or two creatures first.
import test from 'node:test';
import assert from 'node:assert/strict';
import {ODDBALLZ_UPDATE_MS} from '../../web/oddballz/creature.js';
import {sweepEggPresent,sweepTreePresent} from './oddballz-response-sweep-fixture.mjs';
import {buildSoakSchedule,createSoakPlayer} from './oddballz-soak-fixture.mjs';
import {hatchAll,takeOutEgg,unitsFingerprint,unitsPlaypen,unitsState,UNITS_DROPS,UNITS_EGGS} from './oddballz-units-stage-fixture.mjs';
import {oddballzCreatureFor,oddballzUnitBusy,oddballzUnits} from '../../web/oddballz/units.js';
import {noticeOddballzCreatures,ODDBALLZ_NOTICE} from '../../web/oddballz/notice.js';
import {attachOddballzCatTarget,detachOddballzCatTarget} from '../../web/oddballz/cat-attachment.js';
import {applyOddballzFastBallContacts} from '../../web/oddballz/metal-ball-contacts.js';
import {setOddballzPhysicalHolder} from '../../web/oddballz/physical-owner.js';
import {oddballzCreaturePickupReaches,setOddballzGlobal,ODDBALLZ_GLOBAL} from '../../web/oddballz/states.js';
import {clearOddballzScript} from '../../web/oddballz/script.js';
import {moveOddballzSprite,oddballzEggsAtHome,setOddballzSpriteRect} from '../../web/oddballz/egg.js';
import {ejectOddballzEye} from '../../web/oddballz/food.js';
import {addOddballzEggCopies,oddballzEggCopySlot,writeOddballzEggCopies,ODDBALLZ_EGG_COPIES_ROW} from '../../web/oddballz/egg-copies.js';

const PAIR=UNITS_EGGS.slice(0,2),[FIRST,SECOND]=PAIR.map(row=>row[1]);
const TIMING={glide:8,grubOffer:90,stroke:48,strokeRun:8,strokeStep:3};
const present={skip:!sweepTreePresent()?'Original Oddballz assets are unavailable':
 !PAIR.every(([directory,code])=>sweepEggPresent(directory,code))&&'The two original eggs are unavailable'};
const heardEvents=cat=>cat.heard.filter(([kind])=>kind==='event').map(([,event])=>event);
// The mocked 30 ms clock of one test: what advances it before each update, and its return to zero for a second
// playpen that must start as the first did.
function clock(t){
 let elapsed=0;
 t.mock.method(performance,'now',()=>elapsed);
 const tick=()=>{elapsed+=ODDBALLZ_UPDATE_MS;};
 tick.reset=()=>{elapsed=0;};
 return tick;
}
const playpen=(beforeStep,creatures=5,eggs=PAIR)=>unitsPlaypen({eggs,creatures,beforeStep});
async function twoOut(t,tick=clock(t)){
 const stage=await playpen(tick),units=hatchAll(stage,[FIRST,SECOND]);
 // Both are out of their eggs, loaded from the asset tree, before the test's own steps.
 assert.deepEqual(units.map(({cat})=>[cat.code,cat.inEgg,cat.shown,cat.being.library!==undefined]),[[FIRST,0,1,true],[SECOND,0,1,true]]);
 t.diagnostic(`hatched by the pointer: ${stage.hatched.join(', ')}; ${stage.w.updates} updates so far`);
 return {...stage,units};
}

test('Oddballz units: with one creature out, play is the same with several allowed as with one',present,async t=>{
 const UPDATES=1500,prints=[],tick=clock(t);
 for(const creatures of [1,5]){
  // Its own egg alone in the crate: with another egg there, a press on it would be taken in one and refused in the other.
  tick.reset();
  const stage=await playpen(tick,creatures,[PAIR[0]]),{w}=stage;
  assert.equal(w.crate.most,creatures);
  hatchAll(stage,[FIRST]);
  const schedule=buildSoakSchedule({updates:UPDATES,firstAction:100,actionPeriod:150,pattern:['toy','grub','stroke','call','rest'],activeCycles:2});
  const player=createSoakPlayer(stage,schedule,TIMING);
  for(let update=1;update<=UPDATES;update++){player.act(update);stage.step();}
  assert.equal(w.allUnits.length,1,'no second unit is made while one creature is out');
  assert.deepEqual([w.units.length,w.units[0]===w.allUnits[0]],[1,true]);
  prints.push(unitsFingerprint(w)+'; '+heardEvents(w.cat).length+' events heard');
  t.diagnostic(`creatures ${creatures}: hatched ${stage.hatched.join(', ')}; ${w.updates} updates; actions: ${player.outcomes.join(' | ')}`);
 }
 t.diagnostic('one creature out, either way: '+prints[0]);
 assert.equal(prints[1],prints[0]);
});

test('Oddballz units: a second egg comes out beside a creature only where several are allowed; each unit has its own parts',present,async t=>{
 const tick=clock(t),one=await playpen(tick,1);
 hatchAll(one,[FIRST]);
 assert.equal(takeOutEgg(one,SECOND,UNITS_DROPS[1]),null,'the original refuses a second egg');
 assert.deepEqual([one.w.crate.out.length,one.w.allUnits.length],[1,1]);
 const {w,units:[a,b]}=await twoOut(t,tick);
 assert.deepEqual([w.allUnits.length,w.units.length,w.crate.out.length],[2,2,2]);
 assert.equal(a,w.allUnits[0]);assert.equal(b,w.allUnits[1]);assert.equal(a.cat,w.cat);assert.equal(a.egg,w.egg);
 assert.deepEqual([a.cat.code,b.cat.code,a.cat.inEgg,b.cat.inEgg,a.cat.shown,b.cat.shown],[FIRST,SECOND,0,0,1,1]);
 for(const part of ['cat','egg','brain','catSprite','shapePercentages','shapeDefaults','shell','event','loadCreature','resolveSprite'])
  assert.notEqual(b[part],a[part],part);
 assert.equal(a.shell,w.shell);assert.equal(Object.getPrototypeOf(b.shell),w.shell);
 // Each has its own selected egg; the crate lists both.
 const slots=PAIR.map(([,code])=>w.scene.eggs.find(egg=>egg.code===code).slot-1);
 assert.deepEqual([a.shell.eggSlot,b.shell.eggSlot],slots);
 assert.deepEqual(w.crate.out.map(o=>o.slot),slots);
 assert.ok(oddballzUnitBusy(a)&&oddballzUnitBusy(b));
 // A unit looks itself up at type 8 and its egg at 14; the room's lookup answers the first unit's.
 for(const [type,part] of [[8,'cat'],[14,'egg']]){
  assert.equal(a.resolveSprite(type),a[part]);assert.equal(b.resolveSprite(type),b[part]);assert.equal(w.resolveSprite(type),a[part]);
 }
 assert.equal(b.resolveSprite(1),w.shelf);assert.equal(a.resolveSprite(1),w.shelf);
 assert.ok(w.list.includes(a.cat)&&w.list.includes(b.cat)&&w.list.includes(b.egg));
});

test('Oddballz units: a toy one creature has attached cannot be attached by the other',present,async t=>{
 const {w,units:[a,b]}=await twoOut(t),toy=w.bigMetalBall;
 setOddballzPhysicalHolder(toy,null,w);
 attachOddballzCatTarget(a,toy.type,7);
 assert.deepEqual([a.cat.attachedType,toy.field5f],[toy.type,1]);
 attachOddballzCatTarget(b,toy.type,7);
 assert.deepEqual([a.cat.attachedType,b.cat.attachedType,toy.field5f],[toy.type,0,1],'the second attach is refused');
 assert.equal(oddballzCreatureFor(w,toy),a,'the toy concerns the creature that has it');
 detachOddballzCatTarget(a);
 attachOddballzCatTarget(b,toy.type,7);
 assert.deepEqual([a.cat.attachedType,b.cat.attachedType],[0,toy.type]);
 assert.equal(oddballzCreatureFor(w,toy),b);
 detachOddballzCatTarget(b);
});

test('Oddballz units: a fact about the room reaches every creature out, a contact the one touched',present,async t=>{
 const stage=await twoOut(t),{w,units:[a,b]}=stage;
 // The room: the Atomic Ball taken off the shelf by the pointer (event 99, 1158:48e2's holder edge).
 const schedule=buildSoakSchedule({updates:400,firstAction:1,actionPeriod:150,pattern:['toy'],activeCycles:1});
 assert.equal(schedule[0].toy[0],19);
 const player=createSoakPlayer(stage,schedule,TIMING);
 for(let update=1;update<=150;update++){player.act(update);stage.step();}
 assert.ok(heardEvents(a.cat).includes(99),'the first creature is told the ball was taken: '+player.outcomes.join('; '));
 assert.ok(heardEvents(b.cat).includes(99),'the second creature is told the ball was taken');
 // A contact: the fast Seismo-Ball over the second creature alone (event 74, 1158:27ef).
 a.centreCat(250,480);b.centreCat(1000,480);
 const ball=w.bigMetalBall,r=b.cat.rect,before=[a,b].map(unit=>heardEvents(unit.cat).filter(event=>event===74).length);
 assert.ok(a.cat.rect.right<r.left,'the two creatures stand apart');
 setOddballzSpriteRect(ball,{left:r.left,top:r.top,right:r.right,bottom:r.bottom},w.stage);ball.speed=80;
 assert.equal(oddballzCreatureFor(w,ball),b,'the nearest creature is the one a free toy concerns');
 applyOddballzFastBallContacts(ball,w);
 assert.deepEqual([a,b].map(unit=>heardEvents(unit.cat).filter(event=>event===74).length),[before[0],before[1]+1]);
});

test('Oddballz units: the hand takes the creature in front',present,async t=>{
 const stage=await twoOut(t),{w,pointer,step,units:[a,b]}=stage;
 // Both take input (the active word of the pointer phase, 10c0:25eb) before they are stood on one spot.
 for(let i=0;i<600&&!(a.cat.active&&b.cat.active&&w.held===0);i++)step();
 assert.deepEqual([a.cat.active,b.cat.active,w.held],[1,1,0]);
 a.centreCat(640,480);b.centreCat(640,480);
 // A point inside both pickup squares (10e0:5b93: 200 pixels at the default scale around ball 36).
 const at=[[0,0],[0,-40],[0,40],[-40,0],[40,0],[0,-80],[0,80],[-80,0],[80,0]].map(([dx,dy])=>[640+dx,480+dy])
  .find(([x,y])=>oddballzCreaturePickupReaches(a,x,y)&&oddballzCreaturePickupReaches(b,x,y));
 assert.ok(at,'a point is on both creatures');
 const [x,y]=at;
 // The pointer phase visits the stage's list from its end: the later of the two is in front.
 const [front,back]=w.list.indexOf(a.cat)>w.list.indexOf(b.cat)?[a,b]:[b,a];
 pointer.moveTo(x,y);pointer.rightDown();step();
 assert.deepEqual([front.cat.held,back.cat.held===1,w.held],[1,false,1]);
 pointer.rightUp();step();
});

test('Oddballz units: each creature goes back through the funnel to its own slot',present,async t=>{
 const stage=await twoOut(t),{w,step,units:[a,b]}=stage;
 const slotOf=code=>w.scene.eggs.find(egg=>egg.code===code).slot-1,home=()=>oddballzEggsAtHome(w.crate).map(egg=>egg.code).sort();
 // The creature's own way home (response 99, 10d8:0000 with request 1): the walk to the funnel and the jump.
 const sendHome=unit=>{
  const {cat}=unit;
  clearOddballzScript(cat.being.sprite,1,cat.being.body);cat.request=1;setOddballzGlobal(unit,ODDBALLZ_GLOBAL.egg);
  let updates=0;
  while(oddballzUnitBusy(unit)&&updates<6000){step();updates++;}
  assert.equal(oddballzUnitBusy(unit),false,cat.code+' did not reach its egg in '+updates+' updates; '+unitsState(w));
  return updates;
 };
 assert.deepEqual(home(),[]);
 const second=sendHome(b);
 assert.deepEqual(w.crate.out.map(o=>o.slot),[slotOf(FIRST)],'only the second creature\'s egg is back');
 assert.deepEqual([b.cat.inEgg,b.cat.shown,b.cat.tray,b.cat.slot,a.cat.inEgg,a.cat.shown],[1,0,1,slotOf(SECOND),0,1]);
 assert.deepEqual(home(),[SECOND]);assert.equal(b.egg.holder,w.shelf);
 step();
 assert.deepEqual(oddballzUnits(w),[a],'a unit whose egg is home is no longer in play');
 const first=sendHome(a);
 assert.deepEqual([w.crate.out.length,a.cat.inEgg,a.cat.tray,a.cat.slot],[0,1,1,slotOf(FIRST)]);
 assert.deepEqual(home(),[FIRST,SECOND].sort());
 t.diagnostic(`updates to the egg: ${SECOND} ${second}, ${FIRST} ${first}`);
 // An egg taken again comes out in a unit that is free: no third unit is made.
 const again=takeOutEgg(stage,SECOND,UNITS_DROPS[1]);
 assert.ok(again,'the egg comes out again');
 assert.deepEqual([w.allUnits.length,w.crate.out.length,again.egg.code,again.shell.eggSlot],[2,1,SECOND,slotOf(SECOND)]);
 for(const unit of w.allUnits)if(unit!==again)assert.equal(oddballzUnitBusy(unit),false);
});

test('Oddballz units: a playpen lets out as many eggs as it is made for, two or seven, and refuses the next with tip 9047',
 {skip:present.skip||!UNITS_EGGS.every(([directory,code])=>sweepEggPresent(directory,code))&&'The six original eggs are unavailable'},async t=>{
 const tick=clock(t),drops=[...UNITS_DROPS,[200,560],[700,560]];
 for(const limit of [2,7]){
  tick.reset();
  // Six installed eggs and two copies of one of them: eight eggs on the first tray.
  const stage=await unitsPlaypen({eggs:UNITS_EGGS,creatures:limit,beforeStep:tick,change(scene){
   const one={code:SECOND,n:1,...oddballzEggCopySlot(scene.eggs)};
   scene.creatureProfiles.toyOptions.set(ODDBALLZ_EGG_COPIES_ROW,writeOddballzEggCopies([one,{code:SECOND,n:2,...oddballzEggCopySlot(scene.eggs,[one])}]));
   addOddballzEggCopies(scene);
  }}),{w}=stage,rows=w.crate.eggs;
  assert.deepEqual([rows.length,w.crate.most],[8,limit]);
  for(let i=0;i<limit;i++)assert.ok(takeOutEgg(stage,rows[i].code,drops[i],rows[i]),`egg ${i+1} of ${limit} was not taken out; `+unitsState(w));
  assert.deepEqual([w.crate.out.length,w.allUnits.length],[limit,limit],unitsState(w));
  // Every slot whose egg is out is empty on the Shelf, beyond the original's five entries too.
  const home=w.publishShelfContents().home;
  assert.deepEqual(rows.map(row=>home[12+row.slot]),rows.map((_,i)=>Number(i>=limit)));
  const tips=[],refusals=[],showTip=w.textTips.showTip,refuseEgg=w.shelfSound.refuseEgg;
  w.textTips.showTip=id=>{tips.push(id);return showTip(id);};
  w.shelfSound.refuseEgg=()=>{refusals.push(w.updates);return refuseEgg.call(w.shelfSound);};
  assert.equal(takeOutEgg(stage,rows[limit].code,[640,200],rows[limit]),null,'no unit takes an egg beyond the limit; '+unitsState(w));
  assert.deepEqual([w.crate.out.length,w.allUnits.length],[limit,limit]);
  assert.ok(tips.includes(9047),`limit ${limit}: tip 9047 is asked for: `+tips.join(','));
  assert.ok(refusals.length>=1,'the refusal is sounded (sound 85)');
 }
});

test('Oddballz units: each creature walks to a point of its own, and the first goes home through the funnel while the second keeps walking',present,async t=>{
 const stage=await twoOut(t),{w,step,units:[a,b]}=stage;
 // The destination point of a walk to a place (Utility 6): the first creature's is the stage's own, the second's is
 // its own hidden sprite, which is not on the stage's list.
 const points=[a.resolveSprite(6),b.resolveSprite(6)];
 assert.equal(points[0],w.resolveSprite(6));assert.notEqual(points[1],points[0]);
 assert.deepEqual([points[1].type,points[1].shown,points[1].holder,w.list.includes(points[1])],[6,0,null,false]);
 moveOddballzSprite(points[0],200,300,w.stage);moveOddballzSprite(points[1],900,500,w.stage);
 assert.deepEqual([{...points[0].middle},{...points[1].middle}],[{x:200,y:300},{x:900,y:500}]);
 // The first creature is sent home (response 99: the walk to the point above the funnel, then the jump) while the
 // second keeps starting walks to a corner (the window event's state, which walks at Energy 100). With one point
 // for both, each of those walks moved the place the first one was walking to.
 b.cat.sliders[1].setValue(100);
 clearOddballzScript(a.cat.being.sprite,1,a.cat.being.body);a.cat.request=1;setOddballzGlobal(a,ODDBALLZ_GLOBAL.egg);
 let updates=0,walks=0;
 while(oddballzUnitBusy(a)&&updates<6000){
  if(updates%60===0&&b.cat.held!==1&&[5,7,9].includes(b.cat.gs.state)){setOddballzGlobal(b,20);walks+=Number(b.cat.sm.state===24);}
  step();updates++;
 }
 assert.equal(oddballzUnitBusy(a),false,`the first creature did not reach its egg in ${updates} updates while the second walked ${walks} times; `+unitsState(w));
 assert.deepEqual([a.cat.inEgg,a.cat.shown,b.cat.inEgg,b.cat.shown,w.crate.out.length],[1,0,0,1,1]);
 t.diagnostic(`the first creature was home after ${updates} updates; the second started ${walks} walks to a corner meanwhile`);
});

test('Oddballz units: each creature has its own eyes: two lose an eye at once and both get one back, a loose eye is the nearer creature’s that misses one, and nobody takes a third',present,async t=>{
 const stage=await twoOut(t),{w,step,units:[a,b]}=stage;
 const left=unit=>unit.resolveSprite(12),right=unit=>unit.resolveSprite(13),out=eye=>eye.sm.state!==1;
 const pairs=()=>[left(a),right(a),left(b),right(b)],eyes=pairs();
 assert.equal(new Set(eyes).size,4,'four eye sprites');
 assert.deepEqual([eyes[0],eyes[1]],[w.resolveSprite(12),w.resolveSprite(13)],'the first creature keeps the stage’s pair');
 assert.deepEqual(eyes.map(eye=>[eye.type,w.list.includes(eye)]),[[12,true],[13,true],[12,true],[13,true]]);
 assert.notEqual(a.resolveSprite(7),b.resolveSprite(7),'each pair has its own meeting point');
 assert.deepEqual(eyes.map(out),[false,false,false,false]);
 // Both lose their left eye in the same update (the eye's own routine, 1100:2df7).
 ejectOddballzEye(eyes[0],a,14);ejectOddballzEye(eyes[2],b,14);
 assert.deepEqual(eyes.map(out),[true,false,true,false]);
 assert.deepEqual([eyes[0].eyeCat,eyes[2].eyeCat],[a.cat,b.cat]);
 // Each eye is put beside the other creature: at the next update the two creatures have exchanged them.
 a.centreCat(400,400);b.centreCat(800,400);
 const far=Math.hypot(a.cat.middle.x-b.cat.middle.x,a.cat.middle.y-b.cat.middle.y);
 assert.ok(far>200,'the two creatures stand apart: '+far);
 moveOddballzSprite(eyes[0],b.cat.middle.x,b.cat.middle.y,w.stage);moveOddballzSprite(eyes[2],a.cat.middle.x,a.cat.middle.y,w.stage);
 step();
 assert.deepEqual(pairs(),[eyes[2],eyes[1],eyes[0],eyes[3]],unitsState(w));
 assert.deepEqual([eyes[2].eyeCat,eyes[0].eyeCat],[a.cat,b.cat]);
 // Both creatures get an eye back: every eye is in a socket again, and each creature has one of each side.
 let updates=0;
 while(pairs().some(out)&&updates<8000){step();updates++;}
 assert.deepEqual(pairs().map(out),[false,false,false,false],`an eye was still out after ${updates} updates; `+unitsState(w));
 assert.equal(new Set(pairs()).size,4);
 t.diagnostic(`both eyes were back in a socket after ${updates} updates`);
 // One creature alone loses an eye, and it lies on the other, which has both of its own: it stays the loser's.
 const mine=left(a);
 ejectOddballzEye(mine,a,14);moveOddballzSprite(mine,b.cat.middle.x,b.cat.middle.y,w.stage);
 for(let i=0;i<40;i++){
  step();
  assert.equal(mine.eyeCat,a.cat);assert.equal(left(a),mine);
  assert.deepEqual([out(left(b)),out(right(b))],[false,false],'the other creature keeps its own two');
 }
});

test('Oddballz units: a creature that is due notices another: it looks at it, backs away to the far corner or comes to its side, and never targets it',present,async t=>{
 const stage=await twoOut(t),{w,step,units}=stage,half=w.stage.width/2,[a,b]=units,N=ODDBALLZ_NOTICE;
 const mate=unit=>unit===a?b:a,counted=()=>[w.noticed.looks,w.noticed.approaches,w.noticed.retreats];
 // The two are kept within each other's range, and both are made due for a look (kind 0) or for a walk of one kind
 // (1 nearer, 2 away), the other countdown held far off; the countdowns are otherwise hundreds and thousands of
 // updates. The notice is then taken at the first moment the rule allows, which the test waits for with a bound.
 // Answers the creature that took it, as it stands at the end of that update.
 function notice(kind,counter,limit){
  const was=counted()[counter],due=kind===0?'noticeWait':'walkWait';
  for(let update=0;update<limit;update++){
   const dx=a.cat.middle.x-b.cat.middle.x,dy=a.cat.middle.y-b.cat.middle.y;
   if(dx*dx+dy*dy>300*300&&a.cat.held!==1&&b.cat.held!==1){a.centreCat(560,480);b.centreCat(720,480);}
   if(update%250===0)for(const {cat} of units){
    if(kind===0){cat.noticeWait=-1;cat.walkWait=9999;}else{cat.walkWait=-1;cat.walkKind=kind;cat.noticeWait=9999;}
   }
   const before=units.map(({cat})=>cat[due]);
   step();
   if(counted()[counter]>was)return units.find(({cat},i)=>cat[due]>0&&before[i]<0);
  }
  assert.fail(`no notice of kind ${kind} in ${limit} updates; counted ${counted()}; ${unitsState(w)}`);
 }
 step();assert.ok(w.noticed,'the stream exists once two are in play');
 // Looking: in one of the calm states (awake, on the floor, mouth and eyes not at work) the head follows the other's
 // stored point.
 const looker=notice(0,0,3000),seen=mate(looker).cat;
 assert.equal(looker.cat.noticed,seen);assert.equal(looker.cat.being.sprite.lookSprite,seen);
 assert.ok(N.calm.includes(looker.cat.gs.state),'it looked in a calm state: global '+looker.cat.gs.state);
 assert.ok(looker.cat.noticeWait>=N.wait&&looker.cat.noticeWait<N.wait+N.spread,'the next look is 450 to 900 updates away: '+looker.cat.noticeWait);
 assert.notEqual(looker.resolveSprite(33),seen,'no sprite type answers with the other creature');
 // A walk does not depend on global 20's own roll against Energy, which at 50 says stay one time in two.
 for(const {cat} of units)cat.sliders[1].setValue(50);
 // Backing away, from a state a walk may leave or at the moment idle chooses what to do next: global 20 and the
 // corner across from the other creature.
 const shy=notice(2,2,4000),feared=mate(shy).cat;
 // The walk to the point (local 24) may already have gone on to its steps (25) within the update.
 assert.ok(shy.cat.gs.state===20&&[24,25].includes(shy.cat.sm.state),unitsState(w));
 assert.equal(shy.cat.field93a5>half,feared.middle.x<half,'the far side from the other creature');
 assert.equal(shy.cat.noticed,feared);
 assert.deepEqual({...shy.resolveSprite(6).middle},{x:shy.cat.field93a5,y:shy.cat.field93a7},'its own destination point stands there');
 // Coming nearer: the same walk to the corner on the other creature's side.
 const bold=notice(1,1,4000),liked=mate(bold).cat;
 assert.ok(bold.cat.gs.state===20&&[24,25].includes(bold.cat.sm.state),unitsState(w));
 assert.equal(bold.cat.field93a5<half,liked.middle.x<half,'the other creature\'s side');
 t.diagnostic('counted (looks, came nearer, backed away): '+counted());
 const otherCat=sprite=>units.some(({cat})=>cat===sprite);
 for(const {cat} of units)assert.deepEqual([cat.targetType===33,cat.attachedType===33,otherCat(cat.holder),otherCat(cat.being.sprite.targetSprite)],
  [false,false,false,false],cat.code+' never has the other creature as its target');
 // A creature that is no longer out is let go of.
 a.cat.noticed=b.cat;a.cat.being.sprite.lookSprite=b.cat;b.cat.shown=0;
 noticeOddballzCreatures(w,w.units);
 assert.deepEqual([a.cat.noticed,a.cat.being.sprite.lookSprite],[null,0]);b.cat.shown=1;
 // With one creature in play nothing is drawn and nothing happens.
 const before=w.noticed.state;noticeOddballzCreatures(w,[a]);assert.equal(w.noticed.state,before);
});

test('Oddballz units: a creature whose OddLove hatches beside it, and the one hatching, have the OddLove event; nobody else',present,async t=>{
 // Honker's OddLove is the Quadrapus and the Quadrapus's the Honker; the Walret's is no creature of this crate.
 const trio=UNITS_EGGS.slice(0,3),codes=trio.map(row=>row[1]),tick=clock(t),grown=scene=>{
  const integers=scene.creatureProfiles.integers=new Map();
  // Old enough for the event (over 17, 10d8:0626): row 20 is the age the egg is hatched with.
  for(const egg of scene.eggs)integers.set(`${egg.tray}/${egg.slot-1}/20`,30);
 };
 const loved=cat=>heardEvents(cat).filter(event=>event===171).length;
 const stage=await unitsPlaypen({eggs:trio,creatures:5,beforeStep:tick,change:grown}),[walret,honker,quadrapus]=hatchAll(stage,codes);
 assert.deepEqual([walret,honker,quadrapus].map(unit=>unit.cat.being.model.breedName),['Walret','Honker','Quadrapus']);
 assert.ok(quadrapus.cat.age>17&&honker.cat.age>17,'both are old enough: '+honker.cat.age+', '+quadrapus.cat.age);
 assert.deepEqual([loved(walret.cat),loved(honker.cat),loved(quadrapus.cat)],[0,1,1],unitsState(stage.w));
 // The original's own test is untouched: the partner's egg is in a tray, so nobody misses a partner (event 172).
 assert.deepEqual([honker.cat.hasOddLovePartner,quadrapus.cat.hasOddLovePartner,walret.cat.hasOddLovePartner],[true,true,false]);
 // Without its love out, a Honker of the same age hatching beside the Walret has no such event.
 tick.reset();
 const pair=await unitsPlaypen({eggs:trio,creatures:5,beforeStep:tick,change:grown}),[first,second]=hatchAll(pair,codes.slice(0,2));
 assert.deepEqual([loved(first.cat),loved(second.cat),second.cat.being.model.oddLoveBreedName],[0,0,'Quadrapus']);
});
