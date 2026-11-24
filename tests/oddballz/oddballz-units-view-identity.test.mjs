// One creature behind a view (web/oddballz/units.js): while it is the only one, the first creature's routines are
// given the world itself; a second creature, or the first copy of a toy (toy-copies.js), gives it a view of its own
// (world.splitFirstUnit). That must change nothing of its play. Three runs of one seed and one schedule of pointer
// actions are compared update by update: the world itself, a view from the start, and a view from the middle of the
// run. What is compared is the stage's random state, the creature's state, target, held toy and rectangle, how many
// events it heard, and every toy's place.
// Slow, and needs the imported asset tree (resources/oddballz); without it the test is skipped.
import test from 'node:test';
import assert from 'node:assert/strict';
import {ODDBALLZ_UPDATE_MS} from '../../web/oddballz/creature.js';
import {sweepEggPresent,sweepTreePresent} from './oddballz-response-sweep-fixture.mjs';
import {buildSoakSchedule,createSoakPlayer} from './oddballz-soak-fixture.mjs';
import {hatchAll,toysFingerprint,toysProblem,unitsFingerprint,unitsPlaypen,unitsProblem,UNITS_EGGS} from './oddballz-units-stage-fixture.mjs';

const SEED=1,UPDATES=6000,SPLIT_AT=1500;
const FIRST_ACTION=300,ACTION_PERIOD=150,ACTIVE_CYCLES=10;
const PATTERN=['toy','grub','stroke','toy','call','rest'];
const TIMING={glide:8,grubOffer:90,stroke:48,strokeRun:8,strokeStep:3};
const [DIRECTORY,CODE]=UNITS_EGGS[0];

// splitAt: the update before which the first creature gets its view (0: before its egg is taken; null: never).
// toyCopies: the world option (toy-copies.js).
async function run(t,splitAt,toyCopies=false){
 let elapsed=0;
 t.mock.method(performance,'now',()=>elapsed);
 const stage=await unitsPlaypen({eggs:UNITS_EGGS.slice(0,1),seed:SEED,toyCopies,beforeStep(){elapsed+=ODDBALLZ_UPDATE_MS;}}),{w}=stage;
 if(splitAt===0)w.splitFirstUnit();
 hatchAll(stage,[CODE]);
 const schedule=buildSoakSchedule({updates:UPDATES,firstAction:FIRST_ACTION,actionPeriod:ACTION_PERIOD,pattern:PATTERN,activeCycles:ACTIVE_CYCLES});
 const player=createSoakPlayer(stage,schedule,TIMING),prints=[];
 for(let update=1;update<=UPDATES;update++){
  if(update===splitAt)w.splitFirstUnit();
  player.act(update);stage.step();
  const wrong=unitsProblem(w)??toysProblem(w);
  assert.equal(wrong,null,`update ${update}: ${wrong}`);
  prints.push(unitsFingerprint(w)+'; heard '+w.cat.heard.length+'; '+toysFingerprint(w));
 }
 t.mock.restoreAll();
 return {w,prints,hatched:stage.hatched.join(', ')};
}
function same(view,plain,label){
 assert.equal(view.hatched,plain.hatched,label+': the hatch');
 for(let i=0;i<UPDATES;i++)if(view.prints[i]!==plain.prints[i])
  assert.fail(`${label}: the play differs first at update ${i+1}\nbehind a view: ${view.prints[i]}\nas the world:   ${plain.prints[i]}`);
}

test('one creature behind a view plays as one creature that is the world itself, update for update',
 {skip:!sweepTreePresent()?'Original Oddballz assets are unavailable':!sweepEggPresent(DIRECTORY,CODE)&&'The original egg is unavailable'},async t=>{
 const plain=await run(t,null);
 assert.deepEqual([plain.w.allUnits.length,plain.w.allUnits[0]===plain.w],[1,true]);
 const early=await run(t,0);
 assert.deepEqual([early.w.allUnits.length,early.w.allUnits[0]===early.w,early.w.units[0]===early.w.allUnits[0]],[1,false,true]);
 same(early,plain,'a view from the start');
 const late=await run(t,SPLIT_AT);
 assert.equal(late.w.allUnits[0]===late.w,false);
 same(late,plain,'a view from update '+SPLIT_AT);
 t.diagnostic(`${UPDATES} updates compared; last: ${plain.prints.at(-1).slice(0,300)}`);
});

// The page makes its playpen with the option toyCopies. Until a second sprite of a toy is made, the option changes
// two things only: a slot shows its toy again while that toy is out (a picture, not a state), and a slot gives
// nothing for the 23 updates after a toy left it, also to a toy that was put back meanwhile. This schedule takes
// each toy from where it is and never presses the slot of a toy that is out, so the two runs are the same.
test('with the option toyCopies and no second toy taken, a seeded run is the run without the option, update for update',
 {skip:!sweepTreePresent()?'Original Oddballz assets are unavailable':!sweepEggPresent(DIRECTORY,CODE)&&'The original egg is unavailable'},async t=>{
 const plain=await run(t,null),offering=await run(t,null,true);
 assert.deepEqual([offering.w.toyCopies,offering.w.copiedToys,offering.w.allUnits[0]===offering.w],[true,0,true],'the schedule made no copy');
 same(offering,plain,'with the option');
 assert.equal(offering.w.random.state,plain.w.random.state);
});
