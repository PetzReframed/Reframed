// Egg copies out in the playpen (web/oddballz/egg-copies.js; docs oddballz/several-creatures-out.md "Egg copies"): the stock playpen of
// oddballz-units-stage-fixture.mjs with the Walret's and the Honker's eggs and copies of the Honker's. Two eggs of one
// type are taken out and hatched by the pointer; what each creature saves goes by its own egg's names, and each is
// the other's OddLove (units.js, OddLove with several out: "same type can be the love"). The storage's part, with a modelled
// browser, is tests/oddballz/oddballz-egg-copies.test.mjs; here the scene's writers only record what they are given.
import test from 'node:test';
import assert from 'node:assert/strict';
import {ODDBALLZ_UPDATE_MS} from '../../web/oddballz/creature.js';
import {sweepEggPresent,sweepTreePresent} from './oddballz-response-sweep-fixture.mjs';
import {takeOutEgg,unitsPlaypen,unitsProblem,unitsState,waitForHatch,UNITS_DROPS,UNITS_EGGS} from './oddballz-units-stage-fixture.mjs';
import {addOddballzEggCopies,copyOddballzEgg,deleteOddballzEggCopy,oddballzEggCopySlot,writeOddballzEggCopies,ODDBALLZ_EGG_COPIES_ROW} from '../../web/oddballz/egg-copies.js';
import {oddballzCrateRects,oddballzEggsAtHome} from '../../web/oddballz/egg.js';
import {oddballzUnitBusy} from '../../web/oddballz/units.js';
import {applyOddballzBaseResponse,setOddballzGlobal,oddballzCatInEgg,oddballzCreaturePickupReaches,ODDBALLZ_GLOBAL} from '../../web/oddballz/states.js';
import {clearOddballzScript} from '../../web/oddballz/script.js';
import {createOddballzNoCreatureMute} from '../../web/oddballz/app.js';

const PAIR=UNITS_EGGS.slice(0,2),TYPE='HK';
const present={skip:!sweepTreePresent()?'Original Oddballz assets are unavailable':
 !PAIR.every(([directory,code])=>sweepEggPresent(directory,code))&&'The two original eggs are unavailable'};
const heardEvents=cat=>cat.heard.filter(([kind])=>kind==='event').map(([,event])=>event);
const loved=cat=>heardEvents(cat).filter(event=>event===171).length;
function clock(t){
 let elapsed=0;
 t.mock.method(performance,'now',()=>elapsed);
 return ()=>{elapsed+=ODDBALLZ_UPDATE_MS;};
}
// The playpen with what a page gives it for saving: the maps of the saved rows, and writers that record.
// listed(scene): the copies the saved list names at this start. ages: the age each Honker egg is hatched with.
// eggs: the installed eggs; the fixture's shelf sound holds the tray-voice files of the first one only.
async function playpen(t,{listed=()=>[],age=30,eggs=PAIR}={}){
 const writes=[],lists=[];
 const stage=await unitsPlaypen({eggs,creatures:5,beforeStep:clock(t),change(scene){
  const profiles=scene.creatureProfiles;
  profiles.integers=new Map();profiles.learned=new Map();profiles.paint=new Map();
  const copies=listed(scene);
  if(copies.length)profiles.toyOptions.set(ODDBALLZ_EGG_COPIES_ROW,writeOddballzEggCopies(copies));
  addOddballzEggCopies(scene);
  // Old enough for the OddLove event (over 17, 10d8:0626): row 20 is the age an egg is hatched with.
  for(const egg of scene.eggs)if(egg.code===TYPE)profiles.integers.set(`${egg.tray}/${egg.slot-1}/20`,age);
  scene.writeCreatureProfile=delta=>{writes.push(delta);};
  scene.writeEggCopies=async change=>{lists.push(change);return true;};
 }});
 return{...stage,writes,lists,row:key=>stage.w.crate.eggs.find(egg=>egg.code===TYPE&&egg.key===key)};
}
// That crate row's egg taken out and hatched: its creature.
function hatch(stage,row,drop){
 const unit=takeOutEgg(stage,TYPE,drop,row);
 assert.ok(unit,(row.key??TYPE)+' was not taken out of the crate; '+unitsState(stage.w));
 waitForHatch(stage,unit,TYPE);
 return unit.cat;
}
// That stage with the units' invariant (oddballz-units-stage-fixture.mjs) asked after every update, the ones its
// helpers make included. watch(n): n updates.
function watched(stage){
 const {w}=stage;
 const step=()=>{stage.step();const wrong=unitsProblem(w);assert.equal(wrong,null,`update ${w.updates}: ${wrong}; `+unitsState(w));};
 return{...stage,step,watch(updates=1){for(let i=0;i<updates;i++)step();}};
}
const shownCreatures=w=>w.allUnits.filter(unit=>unit.cat.shown).length;
// Home by its own walk: the request the game makes of a creature (request 1 of the egg state: the walk to the
// funnel and the jump in), asked again when something else took the creature's attention.
function sendHome(stage,cat){
 const {w}=stage,unit=w.allUnits.find(made=>made.cat===cat);
 for(let updates=0;oddballzUnitBusy(unit)&&updates<6000;updates++){
  if(updates%1500===0&&cat.gs.state!==ODDBALLZ_GLOBAL.egg&&cat.held!==1){
   clearOddballzScript(cat.being.sprite,1,cat.being.body);cat.request=1;setOddballzGlobal(unit,ODDBALLZ_GLOBAL.egg);
  }
  stage.step();
 }
 assert.equal(oddballzUnitBusy(unit),false,'the creature did not reach its egg; '+unitsState(w));
}
// Home by the hand, as a player does it: the right button down on the creature where the pointer reaches its pickup
// square (10e0:5b93), which holds it (local state 35); the pointer moved above the funnel, where the creature hangs
// with its stored point inside the funnel's reach (1150:2752), so the funnel opens (1150:1cf4); the button let go,
// which draws it in (local state 37, when the funnel is open at the release). row: its egg's crate row, whose slot
// is pressed at once, while the creature still falls and the slot is empty.
function carryHome(stage,cat,row){
 const {w,pointer,watch}=stage,unit=w.allUnits.find(made=>made.cat===cat);
 let lifted=false;
 for(let attempt=0;attempt<40&&!lifted;attempt++){
  const {x,y}=cat.middle,at=cat.active&&w.held===0&&[[0,0],[0,-40],[0,40],[-40,0],[40,0]].map(([dx,dy])=>[x+dx,y+dy]).find(([px,py])=>oddballzCreaturePickupReaches(unit,px,py));
  if(!at){watch(10);continue;}
  pointer.moveTo(...at);watch();pointer.rightDown();watch();
  lifted=cat.held===1&&cat.sm.state===35;
  if(!lifted){pointer.rightUp();watch(5);}
 }
 assert.ok(lifted,'the hand did not lift the creature; '+unitsState(w));
 // 40 right of the Shelf's corner and 80 above its top, higher if the creature hangs lower than that.
 const shelf=w.shelf.rect;
 for(const above of [80,130,180]){
  pointer.moveTo(shelf.left+40,shelf.top-above);watch(3);
  if(w.crate.funnel)break;
 }
 assert.equal(w.crate.funnel,1,`the funnel did not open for the creature held at ${cat.being.middle.x},${cat.being.middle.y}; `+unitsState(w));
 pointer.rightUp();
 for(let i=0;i<5&&cat.sm.state===35;i++)watch();
 assert.equal(cat.sm.state,37,'the creature let go over the open funnel was not drawn in; '+unitsState(w));
 const r=oddballzCrateRects(w.crate,w.place).slots[row.slot-1];
 pointer.moveTo(Math.trunc((r.left+r.right)/2),Math.trunc((r.top+r.bottom)/2));watch();pointer.leftDown();watch();pointer.leftUp();watch();
 pointer.moveTo(300,600);
 for(let i=0;i<600&&oddballzUnitBusy(unit);i++)watch();
 assert.equal(oddballzUnitBusy(unit),false,'the creature drawn into the funnel did not get home; '+unitsState(w));
}
// What a checkpoint of the creatures out writes about what they learned and wear: [tray, slot, learned file, coat].
function checkpoint({w,writes}){
 writes.length=0;w.checkpointActiveCreature({continuing:true});
 return writes.filter(delta=>delta.brain).map(delta=>[delta.tray,delta.slot,delta.code,delta.paintStem]).sort((a,b)=>a[1]-b[1]);
}

test('Oddballz egg copies: two eggs of one type are out together, each saved under its own names, and each is the other’s OddLove',present,async t=>{
 const stage=await playpen(t,{listed:scene=>[{code:TYPE,n:1,...oddballzEggCopySlot(scene.eggs)}]}),{w}=stage;
 const stock=stage.row(undefined),copy=stage.row('HK~1');
 assert.deepEqual([copy.code,copy.name,copy.tray,copy.copy,copy.filmstrip],[TYPE,stock.name,1,1,stock.filmstrip],'the copy is the egg of its type');
 assert.ok(copy.slot>Math.max(...w.crate.eggs.filter(egg=>!egg.key).map(egg=>egg.slot)),'after the installed eggs: slot '+copy.slot);
 assert.equal(oddballzEggsAtHome(w.crate).length,3);
 const first=hatch(stage,stock,UNITS_DROPS[0]),second=hatch(stage,copy,UNITS_DROPS[1]);
 const [a,b]=[first,second].map(cat=>w.allUnits.find(unit=>unit.cat===cat));
 assert.deepEqual([a.cat.code,b.cat.code,a.cat.being.model.breedName,b.cat.being.model.breedName],[TYPE,TYPE,'Honker','Honker']);
 assert.deepEqual([[a.shell.eggTray,a.shell.eggSlot],[b.shell.eggTray,b.shell.eggSlot]],[[1,stock.slot-1],[1,copy.slot-1]],unitsState(w));
 assert.notEqual(a.brain,b.brain,'each has its own Brain tables');
 // The OddLove event (171): for the one hatching beside a creature of its own type, and for that creature.
 assert.ok(a.cat.age>17&&b.cat.age>17,'both are old enough: '+a.cat.age+', '+b.cat.age);
 assert.deepEqual([loved(a.cat),loved(b.cat)],[1,1],unitsState(w));
 // Every row the playpen wrote for a slot so far went to the slot of an egg that is out, and a copy is not
 // announced as a newly installed egg (cat-sound.js: "Brand New Egg", row 137).
 const slots=new Set(stage.writes.filter(delta=>delta.slot!==undefined).map(delta=>delta.tray+'/'+delta.slot));
 assert.deepEqual([...slots].sort(),[`1/${stock.slot-1}`,`1/${copy.slot-1}`].sort());
 assert.equal(stage.writes.some(delta=>delta.newEggSlots?.some(egg=>egg.slot===copy.slot-1)),false);
 // What each learned and wears is saved by its own egg: the installed egg under the type's code, as always.
 assert.deepEqual(checkpoint(stage),[[1,stock.slot-1,TYPE,TYPE],[1,copy.slot-1,'HK~1','HK~1']]);
});

test('Oddballz egg copies: a copy made while the game runs lies in the crate at once, hatches as a fresh egg, and is not deleted while it is out',present,async t=>{
 const stage=await playpen(t),{w}=stage;
 for(let i=0;i<4;i++)stage.step();
 assert.equal(oddballzEggsAtHome(w.crate).length,2);
 const stock=stage.row(undefined),made=await copyOddballzEgg(w,stock),copy=made.egg;
 assert.deepEqual([copy.key,copy.tray,copy.slot,copy.copy],['HK~1',1,Math.max(...PAIR.map(([,code])=>w.crate.eggs.find(egg=>egg.code===code).slot))+1,1]);
 assert.deepEqual(stage.lists,[{text:'HK~1@1/'+copy.slot,expected:undefined,clear:[{tray:1,slot:copy.slot-1,key:'HK~1'}]}]);
 stage.step();
 assert.equal(oddballzEggsAtHome(w.crate).length,3);assert.equal(w.publishShelfContents().home[12+copy.slot],1,'the Shelf shows an egg in its slot');
 const cat=hatch(stage,copy,UNITS_DROPS[0]);
 // The installed Honker would hatch at 30 here; the copy read none of its rows.
 assert.ok(cat.age<30,'age '+cat.age);
 assert.deepEqual(checkpoint(stage),[[1,copy.slot-1,'HK~1','HK~1']]);
 assert.deepEqual(await deleteOddballzEggCopy(w,copy),{refused:'out'});
 assert.equal(w.crate.eggs.includes(copy),true);assert.equal(stage.lists.length,1,'nothing was asked of the storage');
 // The installed egg comes out beside it as before, under the type's own names.
 const other=hatch(stage,stock,UNITS_DROPS[1]);
 assert.ok(other.age>=30&&other.age>cat.age,'ages '+other.age+', '+cat.age);
 assert.deepEqual(checkpoint(stage),[[1,stock.slot-1,TYPE,TYPE],[1,copy.slot-1,'HK~1','HK~1']]);
});

test('Oddballz egg copies: the copies that are out keep their voices while the original Honker, the first creature, is in its egg, out again or home',present,async t=>{
 // The case: Sound Options' "Mute Oddballz in their eggs" ticked, and the first creature (here the original Honker)
 // back in its egg while its copies are out. The box asked the first creature alone whether "the creature" is in
 // its egg (app.js createOddballzNoCreatureMute), so the copies fell silent until the first was out again.
 const stage=await playpen(t,{eggs:[PAIR[1],PAIR[0]],listed:scene=>{
  const one={code:TYPE,n:1,...oddballzEggCopySlot(scene.eggs)};
  return [one,{code:TYPE,n:2,...oddballzEggCopySlot(scene.eggs,[one])}];
 }}),{w,step}=stage;
 const eggVoices=createOddballzNoCreatureMute({getItem:()=>'true',setItem(){}},()=>w);
 assert.equal(eggVoices.enabled,true);
 const unitOf=cat=>w.allUnits.find(unit=>unit.cat===cat),platform=w.shelfSound.soundContext.platform;
 // A creature's voice as the game finds it: its own sound table's two take-out voices (rows 176 and 177), opened
 // among the files the shelf serves for the eggs selected (shelf-sound.js selectEgg, one selection a unit).
 const voice=cat=>{
  const {table,root}=cat.sound;
  if(!table)return 'no table';
  return [176,177].map(id=>{
   const handle=platform.openFile(root+table.names[id],0,{});
   if(handle===-1)return 'no file for '+table.names[id];
   platform.closeFile(handle);return table.names[id].split('\\').at(-1);
  }).join(' ');
 };
 const HONKER='HK_EGGG2.WAV HK_EGGG3.WAV';
 const voices=(...cats)=>assert.deepEqual(cats.map(voice),cats.map(()=>HONKER),unitsState(w));
 // The creature's own way home (response 99), as in oddballz-units-rules.test.mjs. A creature can give the way up
 // for something else (a Grub, affection), so it is asked again every 1,500 updates while it is doing something else.
 const sendHome=cat=>{
  const unit=unitOf(cat);let updates=0;
  while(oddballzUnitBusy(unit)&&updates<6000){
   if(updates%1500===0&&cat.gs.state!==ODDBALLZ_GLOBAL.egg&&cat.held!==1){
    clearOddballzScript(cat.being.sprite,1,cat.being.body);cat.request=1;setOddballzGlobal(unit,ODDBALLZ_GLOBAL.egg);
   }
   step();updates++;
  }
  assert.equal(oddballzUnitBusy(unit),false,'a Honker did not reach its egg in '+updates+' updates; '+unitsState(w));
  // Its egg is in the crate; the creature's own state follows within a few updates.
  for(let i=0;i<200&&!oddballzCatInEgg(cat);i++)step();
  assert.equal(oddballzCatInEgg(cat),true,unitsState(w));
 };
 // The toys and the egg sprites have sound owners of their own, which nothing here may disturb.
 const ball=w.resolveSprite(17),toyTable=ball?.sound?.table,eggTable=w.egg.sound?.table;
 const stock=stage.row(undefined),copies=[stage.row('HK~1'),stage.row('HK~2')];
 for(let i=0;i<4;i++)step();
 // Everyone in an egg: what sounds of the creatures' kind now is the eggs' voices from the tray, which the box silences.
 assert.equal(eggVoices.inEgg(),true);
 // The original's egg out: while it wobbles nobody is out of an egg yet; from its hatch the creature is heard.
 const first=takeOutEgg(stage,TYPE,UNITS_DROPS[0],stock);
 assert.ok(first,'the original Honker egg was not taken out; '+unitsState(w));
 const original=first.cat;
 assert.equal(eggVoices.inEgg(),oddballzCatInEgg(original));
 waitForHatch(stage,first,TYPE);
 assert.equal(eggVoices.inEgg(),false);voices(original);
 // Its two copies beside it.
 const second=hatch(stage,copies[0],UNITS_DROPS[1]),third=hatch(stage,copies[1],UNITS_DROPS[2]);
 assert.equal(w.allUnits.length,3);assert.equal(unitOf(original),w.allUnits[0],'the original is the first creature');
 assert.equal(eggVoices.inEgg(),false);voices(original,second,third);
 // The original put back while the copies play: they keep their voices (silent before the fix: the first creature
 // is in its egg, and it alone was asked).
 sendHome(original);
 assert.deepEqual([oddballzCatInEgg(original),oddballzCatInEgg(second),oddballzCatInEgg(third)],[true,false,false]);
 assert.equal(eggVoices.inEgg(),false,'two creatures are out');voices(second,third);
 // The original's egg out again: wobbling, then hatched.
 const again=takeOutEgg(stage,TYPE,UNITS_DROPS[0],stock);
 assert.equal(again?.cat,original,'it comes out in its free unit; '+unitsState(w));
 assert.equal(eggVoices.inEgg(),false);voices(second,third,original);
 waitForHatch(stage,again,TYPE);
 assert.equal(eggVoices.inEgg(),false);voices(original,second,third);
 // The mirror: a copy home while the original and the other copy stay.
 sendHome(second);
 assert.equal(eggVoices.inEgg(),false);voices(original,third);
 // Cleanup Playpen with two out: nobody goes home and nobody loses its voice.
 w.cleanupPlaypen();for(let i=0;i<4;i++)step();
 assert.deepEqual([oddballzCatInEgg(original),oddballzCatInEgg(third),eggVoices.inEgg()],[false,false,false]);voices(original,third);
 assert.equal(ball?.sound?.table,toyTable);assert.equal(w.egg.sound?.table,eggTable);
});

test('Oddballz egg copies: one copy out with the other eggs in the crate stays one creature with its egg, through presses beside the eggs, a way home and a second time out',present,async t=>{
 // The case: a playpen that allows several out, one creature out, and a press on the crate where no egg lies (the
 // empty slot of the egg that is out). The one egg sprite took that press as the original's does, and with room
 // for more eggs out it was not refused: the creature's selected tray and slot were cleared, so it had no name
 // tag, was not saved, and when sent home came out of its egg again by itself.
 const stage=await playpen(t,{listed:scene=>{
  const one={code:TYPE,n:1,...oddballzEggCopySlot(scene.eggs)};
  return [one,{code:TYPE,n:2,...oddballzEggCopySlot(scene.eggs,[one])}];
 }}),{w,pointer,step}=stage;
 const copy=stage.row('HK~1'),stock=stage.row(undefined);
 const shownCreatures=()=>w.allUnits.filter(unit=>unit.cat.shown).length;
 // After every update: the units' invariant (oddballz-units-stage-fixture.mjs) and no more creatures than eggs out.
 const watch=(updates=1)=>{
  for(let i=0;i<updates;i++){
   step();
   const wrong=unitsProblem(w);
   assert.equal(wrong,null,`update ${w.updates}: ${wrong}; `+unitsState(w));
   assert.ok(shownCreatures()<=w.crate.out.length,`update ${w.updates}: ${shownCreatures()} creatures shown, ${w.crate.out.length} eggs out; `+unitsState(w));
  }
 };
 const press=slot=>{
  const r=oddballzCrateRects(w.crate,w.place).slots[slot-1];
  pointer.moveTo(Math.trunc((r.left+r.right)/2),Math.trunc((r.top+r.bottom)/2));watch(2);pointer.leftDown();watch();pointer.leftUp();watch(2);
 };
 const sendHome=cat=>{
  const unit=w.allUnits.find(made=>made.cat===cat);
  for(let updates=0;oddballzUnitBusy(unit)&&updates<6000;updates++){
   if(updates%1500===0&&cat.gs.state!==ODDBALLZ_GLOBAL.egg&&cat.held!==1){
    clearOddballzScript(cat.being.sprite,1,cat.being.body);cat.request=1;setOddballzGlobal(unit,ODDBALLZ_GLOBAL.egg);
   }
   watch();
  }
  assert.equal(oddballzUnitBusy(unit),false,'the copy did not reach its egg; '+unitsState(w));
 };
 watch(4);
 const cat=hatch(stage,copy,UNITS_DROPS[0]);
 assert.deepEqual([w.allUnits.length,w.crate.out.length,shownCreatures(),w.shell.eggTray,w.shell.eggSlot],[1,1,1,copy.tray,copy.slot-1]);
 // Presses beside the eggs: the slot the copy left, a slot no egg has, and the same again later.
 for(const slot of [copy.slot,12,copy.slot]){
  press(slot);
  assert.deepEqual([w.allUnits.length,w.crate.out.length,shownCreatures(),w.shell.eggTray,w.shell.eggSlot,w.held],[1,1,1,copy.tray,copy.slot-1,0],'a press on slot '+slot+'; '+unitsState(w));
 }
 pointer.moveTo(300,600);
 watch(2000);
 press(copy.slot);
 assert.deepEqual([w.shell.eggTray,w.shell.eggSlot],[copy.tray,copy.slot-1]);
 pointer.moveTo(300,600);
 // Home: its egg is back in its slot and nobody is left in the playpen.
 sendHome(cat);
 watch(200);
 assert.deepEqual([w.crate.out.length,shownCreatures(),oddballzEggsAtHome(w.crate).length],[0,0,4],unitsState(w));
 // Out again, and the installed Honker beside it: two eggs out, two creatures, each unit its own egg.
 const again=hatch(stage,copy,UNITS_DROPS[0]);
 assert.equal(again,cat);
 const other=hatch(stage,stock,UNITS_DROPS[1]);
 assert.notEqual(other,cat);
 watch(600);
 press(stock.slot);press(copy.slot);
 assert.deepEqual([w.allUnits.length,w.crate.out.length,shownCreatures()],[2,2,2],unitsState(w));
 watch(400);
});

test('Oddballz egg copies: an egg taken out, its creature carried into the funnel by the hand, and the same egg taken out again gives one creature each time',present,async t=>{
 // A player's own way: the egg out and hatched, the creature lifted with the right button, carried over the funnel
 // and let go, then the same egg again; here with a press on the egg's slot while the creature still falls. For a
 // copy, for the installed egg, and for the copy once more.
 const stage=watched(await playpen(t,{listed:scene=>{
  const one={code:TYPE,n:1,...oddballzEggCopySlot(scene.eggs)};
  return [one,{code:TYPE,n:2,...oddballzEggCopySlot(scene.eggs,[one])}];
 }})),{w,watch}=stage;
 watch(4);
 const copy=stage.row('HK~1'),stock=stage.row(undefined);
 for(const [turn,row] of [copy,stock,copy].entries()){
  const cat=hatch(stage,row,UNITS_DROPS[0]);
  assert.deepEqual([w.allUnits.length,w.crate.out.length,shownCreatures(w),w.shell.eggTray,w.shell.eggSlot],[1,1,1,row.tray,row.slot-1],`turn ${turn+1}, out; `+unitsState(w));
  watch(150);
  carryHome(stage,cat,row);
  watch(150);
  assert.deepEqual([w.allUnits.length,w.crate.out.length,shownCreatures(w),oddballzEggsAtHome(w.crate).length],[1,0,0,4],`turn ${turn+1}, home; `+unitsState(w));
 }
});

for(const copyFirst of [false,true])test('Oddballz egg copies: with the first creature home in its egg, an egg taken out beside it hatches its own creature and no other ('+
 (copyFirst?'a copy':'the installed egg')+' taken first)',present,async t=>{
 // The case: several Honkers out, the one of the first egg taken put back through the funnel, then another put
 // back and its egg taken out again. An egg let go in the playpen is event 0x28, and the Brain's common answer to
 // it is the hatch (response 101). Every creature in play was told of it, and the first one is in play also while
 // it is home: it hatched inside the crate, a creature with no egg out, and went on from there.
 const stage=watched(await playpen(t,{listed:scene=>{
  const listed=[];
  for(let n=1;n<=4;n++)listed.push({code:TYPE,n,...oddballzEggCopySlot(scene.eggs,listed)});
  return listed;
 }})),{w,watch,pointer}=stage;
 const rows=[stage.row(undefined),stage.row('HK~1'),stage.row('HK~2'),stage.row('HK~3')];
 if(copyFirst)rows.unshift(...rows.splice(1,1));
 const eggEvents=cat=>heardEvents(cat).filter(event=>event>=0x25&&event<=0x29).length;
 // The invariant asked after every update says the rest: nobody shown without its egg out, nobody shown in its egg.
 watch(4);
 const first=hatch(stage,rows[0],UNITS_DROPS[0]),second=hatch(stage,rows[1],UNITS_DROPS[1]),third=hatch(stage,rows[2],UNITS_DROPS[2]);
 const home=w.allUnits[0];
 assert.ok(home.cat===first,'the first egg taken is the first unit\'s; '+unitsState(w));
 assert.deepEqual([w.allUnits.length,w.crate.out.length],[3,3],unitsState(w));
 watch(300);
 // The first creature home; the two others stay out.
 pointer.moveTo(300,600);
 sendHome(stage,first);
 watch(3000);
 assert.deepEqual([w.crate.out.length,first.sm.state,first.shown],[2,84,0],unitsState(w));
 // The hatch as a Brain answer (response 101), given to the creature at home: it stays in its egg.
 applyOddballzBaseResponse(home,[14,0x28,101,100,-1,100,0]);
 watch(20);
 assert.deepEqual([w.crate.out.length,first.sm.state,first.shown],[2,84,0],unitsState(w));
 // Another one home, and its egg out again: two units are free, and whichever takes the egg, its creature alone
 // hears of the egg and hatches.
 sendHome(stage,second);
 watch(200);
 assert.equal(w.crate.out.length,1,unitsState(w));
 const heard=eggEvents(first),again=hatch(stage,rows[1],UNITS_DROPS[1]);
 if(again!==first)assert.deepEqual([eggEvents(first),first.sm.state,first.shown],[heard,84,0],'the creature at home was told of another egg; '+unitsState(w));
 watch(2000);
 assert.equal(w.crate.out.length,2,unitsState(w));
 // A different egg, taken while one unit is still free.
 const fourth=hatch(stage,rows[3],UNITS_DROPS[3]);
 watch(2000);
 assert.deepEqual([w.allUnits.length,w.crate.out.length,new Set([third,again,fourth]).size],[3,3,3],unitsState(w));
});
