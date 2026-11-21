// Natural-play soak (GAPS section 4, task 5). One stock food-enabled playpen
// per creature: the egg is hatched by the pointer, every shelf toy starts on
// the Shelf, and a fixed sparse schedule of ordinary pointer actions runs
// against the mocked 30 ms clock. Nothing is forced: the Brain, the sliders
// and the stage's own random stream choose what happens.
// One test per creature: run them one at a time with
//   node --test --test-name-pattern "soak: Walret" tests/oddballz/oddballz-soak.test.mjs
// The stage is never drawn. The Shelf layout the draw pass publishes
// (1150:4b86) is published after each update instead. Random draws made by
// drawing are therefore absent from the stream.
import test from 'node:test';
import {ODDBALLZ_UPDATE_MS} from '../../web/oddballz/creature.js';
import {hatchSweepCreature,sweepEggPresent,sweepTreePresent} from './oddballz-response-sweep-fixture.mjs';
import {buildSoakSchedule,createSoakPlayer,createSoakRecorder,readSoakStateNames,soakCreatureProblem,soakReport,
 soakTransitionLines} from './oddballz-soak-fixture.mjs';

const UPDATES=20000;        // stage updates per creature after the hatch
const SEED=1;               // C library stream of the stage
const EDITION='RDB';        // the retail Brain table of the egg
const FIRST_ACTION=300;     // update of the first scheduled action
const ACTION_PERIOD=150;    // updates between schedule entries
// One cycle. Each 'toy' entry takes the next shelf toy of SOAK_TOYS.
const PATTERN=['toy','rest','grub','rest','stroke','rest','rest','call','rest','rest'];
const ACTIVE_CYCLES=10;     // cycles played, after which the creature is left alone
// Pointer steps of one action, in updates. An action must end within ACTION_PERIOD.
const TIMING={glide:8,grubOffer:90,stroke:48,strokeRun:8,strokeStep:3};
const OFFSTAGE_MARGIN=400;  // how far outside the stage the creature's centre may be
const KEPT_TRANSITIONS=20;  // state changes printed with a failure
const WALL_LIMIT_MS=180000; // real time after which the run stops as too slow

const creatures=[
 ['HONKER','HK','Honker'],['QUADRPUS','QP','Quadrapus'],['ZOTT','AN','Zott'],['WALRET','WA','Walret'],
 ['DYNAROO','DI','Dynaroo'],['MODVARK','AE','Modvark'],['LIPS','LP','Lips'],
 ['NORVIL','NV','Norvil'],['JESTER','JE','Jester'],['SNOWBO','SM','Snowbo'],['SKORCH','PF','Skorch'],
 ['102','DA','102'],['GRINNZ','GZ','Grinnz'],
];

const present={skip:!sweepTreePresent()&&'Original Oddballz assets are unavailable'};
for(const [directory,code,name] of creatures){
 test(`Oddballz soak: ${name} (${code}) plays ${UPDATES} updates of scheduled ordinary play without a throw`,
  present.skip?present:{skip:!sweepEggPresent(directory,code)&&`Original ${name} egg is unavailable`},async t=>{
  let elapsed=0;
  t.mock.method(performance,'now',()=>elapsed);
  const beforeStep=()=>{elapsed+=ODDBALLZ_UPDATE_MS;};
  const names=readSoakStateNames();
  const schedule=buildSoakSchedule({updates:UPDATES,firstAction:FIRST_ACTION,actionPeriod:ACTION_PERIOD,pattern:PATTERN,activeCycles:ACTIVE_CYCLES});
  const command=`node --test --test-name-pattern "soak: ${name}" tests/oddballz/oddballz-soak.test.mjs`;
  let stage;
  try{stage=await hatchSweepCreature({directory,code,edition:EDITION,seed:SEED,beforeStep});}
  catch(error){throw Error(`${name} (${code}) seed ${SEED}: the hatch before update 1 failed: ${error.message}\nreproduce: ${command}`,{cause:error});}
  const {w}=stage,{cat}=w,started=Date.now();
  const recorder=createSoakRecorder(w,KEPT_TRANSITIONS),player=createSoakPlayer(stage,schedule,TIMING);
  const describe=()=>{
   const r=cat.being.rect;
   return `global ${cat.gs.state} ${names.global[cat.gs.state]??'?'}, local ${cat.sm.state} ${names.local[cat.sm.state]??'?'}, `+
    `target type ${cat.targetType}, attached type ${cat.attachedType}, Cat packet ${cat.responsePacket.slice(0,3).join('/')}, `+
    `rectangle ${r.left},${r.top},${r.right},${r.bottom}, shown ${cat.shown}, in egg ${cat.inEgg}, hand holds ${w.held}`;
  };
  const report=update=>{
   t.diagnostic(`run: ${name} (${code}) ${EDITION}, seed ${SEED}, ${update} of ${UPDATES} updates of ${ODDBALLZ_UPDATE_MS} ms, `+
    `${Date.now()-started} ms of real time after the hatch`);
   t.diagnostic('schedule (update action): '+schedule.map(entry=>entry.update+' '+entry.label).join('; '));
   for(const outcome of player.outcomes)t.diagnostic('action '+outcome);
   for(const line of soakReport(recorder.record,names))t.diagnostic(line);
   t.diagnostic(`fingerprint (equal on every run of this seed): random state ${w.random.state}, ${describe()}`);
  };
  const stop=(update,phase,error)=>{
   report(update);
   const stack=String(error.stack??'').split('\n').slice(1,7).join('\n');
   throw Error([
    `${name} (${code}) stopped at update ${update} of ${UPDATES}, seed ${SEED}, during the ${phase}: ${error.message}`,
    stack,
    'schedule position: '+player.position(),
    'creature at the stop: '+describe(),
    `last ${recorder.record.transitions.length} state changes (oldest first):`,
    ...soakTransitionLines(recorder.record,names),
    'reproduce: '+command,
   ].join('\n'),{cause:error});
  };
  for(let update=1;update<=UPDATES;update++){
   let phase='scripted pointer action';
   recorder.before();
   try{
    player.act(update);
    phase='stage update';
    stage.step();
    phase='Shelf publication after the update';
    w.publishShelfContents();
   }catch(error){
    // Keep the state changes the failing update made before it threw.
    try{recorder.after(update);}catch{}
    stop(update,phase,error);
   }
   recorder.after(update);
   const problem=soakCreatureProblem(w,names,OFFSTAGE_MARGIN);
   if(problem)stop(update,'validity check after the update',Error(problem));
   if(update%256===0&&Date.now()-started>WALL_LIMIT_MS)
    stop(update,'run (too slow for this update count: lower UPDATES)',Error(`${Date.now()-started} ms of real time`));
  }
  report(UPDATES);
 });
}
