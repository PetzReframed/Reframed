// Several creatures out (web/oddballz/units.js; docs oddballz/several-creatures-out.md, "Several creatures out"): a stock food-enabled
// playpen whose crate holds several of the imported eggs. It is the response sweep's one-egg scene with the eggs,
// creatures, Brain tables and sound tables of the others added; every egg here is on tray 1. Eggs are taken out and
// dropped by the pointer, as oddballz-response-sweep-fixture.mjs hatches its one. The Shelf layout the draw pass
// publishes (1150:4b86) is published after each update, as in the soak, since the stage is never drawn.
import assert from 'node:assert/strict';
import {sweepPlaypenScene} from './oddballz-response-sweep-fixture.mjs';
import {stockPlaypenClock} from './oddballz-stock-clock-fixture.mjs';
import {createOddballzWorld,updateOddballzWorld} from '../../web/oddballz/world.js';
import {createOddballzPointer} from '../../web/oddballz/input.js';
import {oddballzCrateRects,oddballzNearFunnel} from '../../web/oddballz/egg.js';
import {oddballzUnitBusy} from '../../web/oddballz/units.js';

// Directory, code, name: eggs of the disk and of the downloads that share tray 1 and the common animation header.
export const UNITS_EGGS=[['WALRET','WA','Walret'],['HONKER','HK','Honker'],['QUADRPUS','QP','Quadrapus'],['ZOTT','AN','Zott'],
 ['DYNAROO','DI','Dynaroo'],['MODVARK','AE','Modvark']];
// Where each egg is dropped: the first where the response sweep drops its one, the others beside it, all left of
// the shelf, which stands at 922,440 on this stage with the funnel's reach above it (x 922..1073, y 240..450;
// local/oddballz/multi-creature/funnel.py). takeOutEgg checks each point against the shelf as it stands.
export const UNITS_DROPS=[[500,360],[760,360],[300,300],[640,300],[420,500]];

// creatures: the world option (1 = the original's one creature out). beforeStep: the caller's clock.
// change(scene): what the caller puts on the scene before the world is made of it (saved rows, writers).
export async function unitsPlaypen({eggs,seed=1,creatures=5,beforeStep=()=>{},change}){
 const scenes=[];
 for(const [directory,code] of eggs)scenes.push(await sweepPlaypenScene({directory,code,edition:'RDB',seed}));
 const {scene,random}=scenes[0],resolvers=new Map(scenes.map((made,i)=>[eggs[i][1],made.scene.resolveTransformation]));
 for(const other of scenes.slice(1)){
  scene.eggs.push(other.scene.eggs[0]);
  for(const [code,creature] of other.scene.creatures)scene.creatures.set(code,creature);
  for(const [code,tables] of other.scene.eggBrainTables)scene.eggBrainTables.set(code,tables);
  for(const [path,table] of other.scene.catSoundTables)scene.catSoundTables.set(path,table);
 }
 assert.deepEqual(scene.eggs.map(egg=>egg.tray),scene.eggs.map(()=>1),'every egg of this fixture is on tray 1');
 scene.resolveTransformation=(code,form)=>resolvers.get(code)(code,form);
 change?.(scene);
 const w=createOddballzWorld(scene,{width:1280,height:757},random,{readLocalTime:stockPlaypenClock,creatures}),pointer=createOddballzPointer();
 const step=()=>{beforeStep();updateOddballzWorld(w,pointer);w.publishShelfContents();};
 return {w,pointer,step,scene};
}
// The egg of that code pressed in the crate, carried to (x, y) and let go: the unit that took it, or null when no
// egg sprite took the press (the crate's count of eggs out is full). egg: the crate's row to press, for a type that
// has several eggs (egg-copies.js); the first egg of that code otherwise.
export function takeOutEgg({w,pointer,step},code,[x,y],egg=w.scene.eggs.find(row=>row.code===code)){
 const slot=oddballzCrateRects(w.crate,w.place).slots[egg.slot-1];
 // An egg let go near the funnel (1150:2752) falls into it and is back in the crate; one let go on the shelf too.
 const shelf=w.shelf.rect;
 assert.ok(!oddballzNearFunnel(shelf,x,y)&&!(x>=shelf.left&&x<=shelf.right&&y>=shelf.top&&y<=shelf.bottom),
  `the drop point ${x},${y} is near the funnel or on the shelf (${shelf.left},${shelf.top},${shelf.right},${shelf.bottom})`);
 pointer.moveTo(Math.trunc((slot.left+slot.right)/2),Math.trunc((slot.top+slot.bottom)/2));
 step();step();pointer.leftDown();step();pointer.moveTo(x,y);step();step();pointer.leftUp();step();
 return w.allUnits.find(unit=>unit.egg.code===code&&oddballzUnitBusy(unit)&&unit.shell.eggSlot===egg.slot-1)??null;
}
// What a failure needs to explain itself: the units made and in play, each one's creature and egg, the crate's list.
export function unitsState(w){
 const holder=sprite=>sprite.holder===null?'out':sprite.holder===w.shelf?'shelf':sprite.holder?.type!==undefined?'type '+sprite.holder.type:String(sprite.holder);
 return `update ${w.updates}; ${w.allUnits.length} units made, in play ${w.units.map(unit=>unit.unit??0).join(',')}; `+
  w.allUnits.map((unit,i)=>{
   const {cat,egg}=unit,r=egg.rect;
   return `unit ${i}: creature ${cat.code??'none'} global ${cat.gs.state} local ${cat.sm.state} in egg ${cat.inEgg} shown ${cat.shown}, `+
    `egg ${egg.code??'none'} ${holder(egg)} at ${r.left},${r.top} held ${egg.held} falling ${egg.falling} takeable ${egg.takeable}, `+
    `selected ${unit.shell.eggTray}/${unit.shell.eggSlot}, ${oddballzUnitBusy(unit)?'egg out':'free'}`;
  }).join('; ')+`; crate: ${w.crate.out.length} of ${w.crate.most} out (${w.crate.out.map(o=>o.tray+'/'+o.slot).join(' ')}), `+
  `funnel ${w.crate.funnel} busy ${w.crate.funnelBusy}; hand holds ${w.held}`;
}
// What must hold after every update, with any number out: a creature that is shown has its egg out and is not in
// its egg (the local state inEgg, 84); a unit with an egg out has that egg's tray and slot selected; a unit that is
// not in play has no egg out and its creature is not shown; no two units have the same egg; every egg on the
// crate's list of eggs out is some unit's, so no more creatures are shown than eggs are out. Answers what is wrong,
// or null.
export function unitsProblem(w){
 const number=unit=>unit.unit??0,busy=w.allUnits.filter(unit=>oddballzUnitBusy(unit)),entries=busy.map(unit=>w.unitEntries[number(unit)]);
 for(const unit of w.allUnits){
  const entry=w.unitEntries[number(unit)],out=oddballzUnitBusy(unit);
  if(unit.cat.shown&&!out)return `unit ${number(unit)}: its creature is shown and its egg is not out of the crate`;
  if(unit.cat.shown&&unit.cat.sm.state===84)return `unit ${number(unit)}: its creature is shown while it is in its egg`;
  if(out&&(unit.shell.eggTray!==entry.tray||unit.shell.eggSlot!==entry.slot))
   return `unit ${number(unit)}: tray ${unit.shell.eggTray}, slot ${unit.shell.eggSlot} selected while its egg out is ${entry.tray}/${entry.slot}`;
  if(!w.units.includes(unit)&&(out||unit.cat.shown))return `unit ${number(unit)}: not in play with ${out?'an egg out':'its creature shown'}`;
 }
 if(new Set(entries.map(entry=>entry.tray+'/'+entry.slot)).size!==entries.length)return 'two units have the same egg out';
 if(w.crate.out.length!==entries.length)return `${w.crate.out.length} eggs on the crate's list of eggs out, ${entries.length} units with an egg out`;
 const shown=w.allUnits.filter(unit=>unit.cat.shown).length;
 if(shown>w.crate.out.length)return `${shown} creatures shown with ${w.crate.out.length} eggs out`;
 return null;
}
// Updates until that unit's creature is out of its egg and past its first state: how many it took.
export function waitForHatch({w,step},unit,code){
 const {cat}=unit,started=w.updates;
 for(let i=0;i<800&&cat.inEgg;i++){
  step();
  // An egg that is back in the crate will not hatch: say so at once instead of waiting out the limit.
  assert.ok(w.allUnits.some(made=>made.cat===cat&&oddballzUnitBusy(made)),code+' went back into the crate before it hatched; '+unitsState(w));
 }
 assert.deepEqual([cat.code,cat.inEgg],[code,0],code+' did not hatch; '+unitsState(w));
 for(let i=0;i<240&&cat.gs.state===28;i++)step();
 return w.updates-started;
}
// Each egg of codes out and hatched, one after the other: the units in that order, as the world lists them once all
// are out (the first unit is the world itself until a second one is made). stage.hatched: what each hatch took.
export function hatchAll(stage,codes){
 const {w}=stage,cats=[];stage.hatched=[];
 for(const [i,code] of codes.entries()){
  const unit=takeOutEgg(stage,code,UNITS_DROPS[i]);
  assert.ok(unit,code+' was not taken out of the crate; '+unitsState(w));
  stage.hatched.push(`${code} (${unit.cat.name??'?'}) in ${waitForHatch(stage,unit,code)} updates`);
  cats.push(unit.cat);
 }
 return cats.map(cat=>w.allUnits.find(unit=>unit.cat===cat));
}
// What must be equal on every run of one seed: the stage's random state and each creature's state and place.
export function unitsFingerprint(w){
 return 'random state '+w.random.state+'; '+w.allUnits.map(({cat})=>{
  const r=cat.being.rect;
  return `${cat.code}: global ${cat.gs.state}, local ${cat.sm.state}, target ${cat.targetType}, attached ${cat.attachedType}, `+
   `rectangle ${r.left},${r.top},${r.right},${r.bottom}, shown ${cat.shown}, in egg ${cat.inEgg}`;
 }).join('; ')+`; eggs out ${w.crate.out.map(o=>o.tray+'/'+o.slot).join(' ')}; hand holds ${w.held}`;
}
