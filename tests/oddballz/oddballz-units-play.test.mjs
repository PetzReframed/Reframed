// Several creatures out, long play (web/oddballz/units.js; docs oddballz/several-creatures-out.md, "Several creatures out"): two and five
// creatures hatched by the pointer play the soak's schedule of ordinary pointer actions against the mocked 30 ms
// clock. Nothing is forced. The stage is never drawn; the Shelf layout is published after each update.
// Slow: run one test at a time, for example
//   node --test --test-name-pattern "units play: two" tests/oddballz/oddballz-units-play.test.mjs
// Needs the imported asset tree (resources/oddballz); without it every test here is skipped.
import test from 'node:test';
import assert from 'node:assert/strict';
import {ODDBALLZ_UPDATE_MS} from '../../web/oddballz/creature.js';
import {sweepEggPresent,sweepTreePresent} from './oddballz-response-sweep-fixture.mjs';
import {buildSoakSchedule,createSoakPlayer,readSoakStateNames,soakCreatureProblem} from './oddballz-soak-fixture.mjs';
import {hatchAll,takeOutEgg,toysProblem,unitsFingerprint,unitsPlaypen,unitsProblem,unitsState,UNITS_DROPS,UNITS_EGGS} from './oddballz-units-stage-fixture.mjs';
import {addOddballzEggCopies,oddballzEggCopySlot,writeOddballzEggCopies,ODDBALLZ_EGG_COPIES_ROW} from '../../web/oddballz/egg-copies.js';

const SEED=1;
const FIRST_ACTION=300,ACTION_PERIOD=150,ACTIVE_CYCLES=10;
const PATTERN=['toy','rest','grub','rest','stroke','rest','rest','call','rest','rest'];
const TIMING={glide:8,grubOffer:90,stroke:48,strokeRun:8,strokeStep:3};
const OFFSTAGE_MARGIN=400,WALL_LIMIT_MS=300000;
const present=count=>({skip:!sweepTreePresent()?'Original Oddballz assets are unavailable':
 !UNITS_EGGS.slice(0,count).every(([directory,code])=>sweepEggPresent(directory,code))&&'The original eggs are unavailable'});

// count creatures out, then updates of the soak's schedule. Answers the stage, the fingerprint and the real time
// of the scheduled updates. A throw or an invalid creature stops it with the update and the unit named.
async function play(t,count,updates,{crate=count,creatures=5}={}){
 let elapsed=0;
 t.mock.method(performance,'now',()=>elapsed);
 const eggs=UNITS_EGGS.slice(0,crate),codes=eggs.slice(0,count).map(row=>row[1]);
 const stage=await unitsPlaypen({eggs,seed:SEED,creatures,beforeStep(){elapsed+=ODDBALLZ_UPDATE_MS;}}),{w}=stage;
 const units=hatchAll(stage,codes),names=readSoakStateNames();
 assert.equal(w.allUnits.length,count);
 const schedule=buildSoakSchedule({updates,firstAction:FIRST_ACTION,actionPeriod:ACTION_PERIOD,pattern:PATTERN,activeCycles:ACTIVE_CYCLES});
 const player=createSoakPlayer(stage,schedule,TIMING),started=Date.now();
 const stop=(update,phase,error)=>{
  throw Error(`${codes.join('+')} stopped at update ${update} of ${updates}, seed ${SEED}, during the ${phase}: ${error.message}\n`+
   String(error.stack??'').split('\n').slice(1,7).join('\n')+'\nschedule position: '+player.position()+'\n'+unitsFingerprint(w)+
   '\n'+unitsState(w),{cause:error});
 };
 t.diagnostic(`hatched by the pointer: ${stage.hatched.join(', ')}; ${w.updates} updates before the schedule`);
 for(let update=1;update<=updates;update++){
  let phase='scripted pointer action';
  try{player.act(update);phase='stage update';stage.step();}catch(error){stop(update,phase,error);}
  for(const unit of w.allUnits){
   const problem=soakCreatureProblem(unit,names,OFFSTAGE_MARGIN);
   if(problem)stop(update,'validity check of '+unit.cat.code,Error(problem));
   // Another creature is never a target (notice.js): not aimed at, not attached, not carried, not the carrier.
   const {cat}=unit,other=sprite=>sprite!==cat&&w.allUnits.some(made=>made.cat===sprite);
   if(cat.targetType===33||cat.attachedType===33||cat.attachRequest===33||other(cat.holder)||other(cat.being.sprite.targetSprite))
    stop(update,'validity check of '+cat.code,Error(`another creature became a target: target type ${cat.targetType}, attached ${cat.attachedType}, request ${cat.attachRequest}`));
  }
  // A creature shown without its egg out, a unit whose selection is not its egg, or an egg two units have.
  const wrong=unitsProblem(w);
  if(wrong)stop(update,'validity check of the units',Error(wrong));
  // A toy that is not listed once for its type, is in no known place, or is held without being its holder's sprite.
  const toy=toysProblem(w);
  if(toy)stop(update,'validity check of the toys',Error(toy));
  if(w.crate.out.length>w.crate.most||w.units.length>w.allUnits.length||w.units[0]!==w.allUnits[0])
   stop(update,'validity check of the units',Error(`${w.crate.out.length} eggs out, ${w.units.length} of ${w.allUnits.length} units in play`));
  if(update%256===0&&Date.now()-started>WALL_LIMIT_MS)stop(update,'run (too slow)',Error(`${Date.now()-started} ms of real time`));
 }
 const ms=Date.now()-started,fingerprint=unitsFingerprint(w);
 t.diagnostic(`run: ${codes.join('+')}, seed ${SEED}, ${updates} updates of ${ODDBALLZ_UPDATE_MS} ms in ${ms} ms of real time: `+
  `${(ms/updates).toFixed(3)} ms an update with ${count} out at the start`);
 t.diagnostic('fingerprint (equal on every run of this seed): '+fingerprint);
 if(w.noticed)t.diagnostic(`noticing (notice.js): ${w.noticed.looks} looks, of which ${w.noticed.approaches} came nearer and ${w.noticed.retreats} backed away`+
  `; updates a creature spent due: ${w.noticed.far} with nobody in range, ${w.noticed.busy} in a state that does not take it`);
 return {stage,units,fingerprint,ms};
}

test('Oddballz units play: two creatures hatch and both play 20000 updates without a throw',present(2),async t=>{
 const {stage:{w},units}=await play(t,2,20000);
 assert.equal(w.allUnits.length,2);
 for(const unit of units)assert.ok(unit.cat.heard.length>0,unit.cat.code+' was told of the room');
});

test('Oddballz units play: one seed gives one fingerprint on repeat with two creatures out',present(2),async t=>{
 const first=await play(t,2,3000);
 t.mock.restoreAll();
 const second=await play(t,2,3000);
 assert.equal(second.fingerprint,first.fingerprint);
});

test('Oddballz units play: five out at once, the limit this playpen is made with, play 5000 updates; the egg beyond the limit is refused with tip 9047',present(6),async t=>{
 const {stage,units}=await play(t,5,5000,{crate:6}),{w}=stage;
 assert.equal(units.length,5);assert.equal(w.allUnits.length,5);
 // Whatever went back to its egg during play is taken out again, so that five are out.
 for(const [i,[,code]] of UNITS_EGGS.slice(0,5).entries())
  if(!w.crate.out.some(o=>o.slot===w.scene.eggs.find(egg=>egg.code===code).slot-1))assert.ok(takeOutEgg(stage,code,UNITS_DROPS[i]),code+' comes out again; '+unitsState(w));
 assert.deepEqual([w.crate.out.length,w.crate.most,w.allUnits.length],[5,5,5],unitsState(w));
 const tips=[],refusals=[],showTip=w.textTips.showTip,refuseEgg=w.shelfSound.refuseEgg;
 w.textTips.showTip=id=>{tips.push(id);return showTip(id);};
 w.shelfSound.refuseEgg=()=>{refusals.push(w.updates);return refuseEgg.call(w.shelfSound);};
 const sixth=UNITS_EGGS[5][1];
 assert.equal(takeOutEgg(stage,sixth,[640,200]),null,'no unit takes an egg beyond the limit; '+unitsState(w));
 assert.deepEqual([w.crate.out.length,w.allUnits.length],[5,5]);
 assert.ok(tips.includes(9047),'tip 9047 is asked for: '+tips.join(','));
 assert.ok(refusals.length>=1,'the refusal is sounded (sound 85)');
});

test('Oddballz units play: the time of an update with one, two and five creatures out',present(5),async t=>{
 const UPDATES=2000,lines=[];
 for(const count of [1,2,5]){
  t.mock.restoreAll();
  const {ms}=await play(t,count,UPDATES);
  lines.push(`${count} out: ${(ms/UPDATES).toFixed(3)} ms an update`);
 }
 t.diagnostic('time of one update (Node, no drawing, '+UPDATES+' updates each): '+lines.join('; '));
});

// Many creatures out: the six installed eggs of this fixture and copies of them (egg-copies.js) on as many trays as
// they need, all taken out by the pointer one after the other, then left alone. Ten and twenty run with the other
// tests here. Larger runs include the hosted maximum of 80 and the desktop maximum of 100:
//   ODDBALLZ_UNITS_MANY=1 node --test --test-name-pattern "units play: many" tests/oddballz/oddballz-units-play.test.mjs
const MANY=process.env.ODDBALLZ_UNITS_MANY==='1'?[10,20,40,80,100]:[10,20];
test('Oddballz units play: many creatures out at once hatch and play without a throw; the time of an update with each number out',present(6),async t=>{
 const lines=[],PLAYED=600,HATCHING=1500;
 for(const count of MANY){
  t.mock.restoreAll();
  let elapsed=0;
  t.mock.method(performance,'now',()=>elapsed);
  const stage=await unitsPlaypen({eggs:UNITS_EGGS,seed:SEED,creatures:count,beforeStep(){elapsed+=ODDBALLZ_UPDATE_MS;},change(scene){
   const copies=[];
   for(let n=0;n<count-scene.eggs.length;n++)copies.push({code:UNITS_EGGS[n%UNITS_EGGS.length][1],n:1+Math.floor(n/UNITS_EGGS.length),...oddballzEggCopySlot(scene.eggs,copies)});
   scene.creatureProfiles.toyOptions.set(ODDBALLZ_EGG_COPIES_ROW,writeOddballzEggCopies(copies));addOddballzEggCopies(scene);
  }}),{w}=stage,rows=w.crate.eggs;
  assert.deepEqual([rows.length,w.crate.most],[count,count]);
  const fail=(update,phase,error)=>{throw Error(`${count} out stopped at update ${update} during the ${phase}: ${error.message}\n`+String(error.stack??'').split('\n').slice(1,7).join('\n')+'\n'+unitsState(w).slice(0,1500),{cause:error});};
  // A grid of places left of the shelf, clear of the funnel's reach; the crate is turned to each egg's tray.
  for(const [i,row] of rows.entries()){
   // A creature that stands in front of the crate takes the press in place of the egg: tried again a little later.
   for(let attempt=0;attempt<6&&w.crate.out.length===i;attempt++){
    try{
     for(let wait=0;wait<30*attempt;wait++)stage.step();
     w.crate.tray=row.tray;
     takeOutEgg(stage,row.code,[80+(i%10)*85,120+Math.floor(i/10)*(count>80?60:80)],row);
    }catch(error){fail(w.updates,'taking out of egg '+(i+1),error);}
   }
   assert.equal(w.crate.out.length,i+1,`egg ${i+1} of ${count} (tray ${row.tray}, slot ${row.slot}) was not taken out`);
  }
  assert.deepEqual([w.crate.out.length,w.allUnits.length],[count,count]);
  const out=()=>w.allUnits.filter(unit=>!unit.cat.inEgg).length;
  for(let update=0;update<HATCHING&&out()<count;update++)try{stage.step();}catch(error){fail(w.updates,'hatching',error);}
  const hatched=out(),started=Date.now();
  assert.ok(hatched>=count/2,`${hatched} of ${count} hatched in ${HATCHING} updates`);
  for(let update=1;update<=PLAYED;update++){
   try{stage.step();}catch(error){fail(w.updates,'play',error);}
   const wrong=unitsProblem(w);
   if(wrong)fail(w.updates,'play (validity of the units)',Error(wrong));
   const toy=toysProblem(w);
   if(toy)fail(w.updates,'play (validity of the toys)',Error(toy));
  }
  const ms=Date.now()-started;
  // Nobody was lost: every unit has its creature either out or in its egg, and each creature has one eye of each side.
  assert.equal(w.allUnits.length,count);assert.ok(w.crate.out.length<=count);
  assert.equal(new Set(w.allUnits.flatMap(unit=>unit.cat.eyes??[])).size,w.allUnits[0].cat.eyes?2*count:0);
  lines.push(`${count} out (${hatched} hatched, ${w.list.length} sprites): ${(ms/PLAYED).toFixed(3)} ms an update`+
   (w.noticed?`, ${w.noticed.looks} looks and ${w.noticed.approaches+w.noticed.retreats} walks`:''));
 }
 t.diagnostic('time of one update with many out (Node, no drawing, '+PLAYED+' updates each after the hatching): '+lines.join('; '));
});
