// Natural play of all thirteen creatures: long ordinary sessions driven by a
// scripted, player-like hand, checked by invariants and summarised as a
// coverage report. Nothing is forced: no Brain answer, no state entry, no
// creature or toy field is written. See oddballz-natural-play-fixture.mjs for
// the stage, the hand and the observers.
//
// One test per creature. Run one with
//   node --test --test-name-pattern "natural play: Norvil" tests/oddballz/oddballz-natural-play.test.mjs
// Environment:
//   ODDBALLZ_NATURAL_LONG=1      the long run (more seeds, longer visits)
//   ODDBALLZ_NATURAL_SEEDS=4,9   these seeds instead of the default ones
//   ODDBALLZ_NATURAL_CRATE=own   the crate of the disk alone: its seven eggs, and the creature's own egg when it
//                                is a downloaded one (the default is all thirteen, as the playpen ships them)
//   ODDBALLZ_NATURAL_REPORT=path write each creature's record there as JSON
//   ODDBALLZ_NATURAL_QUIET=1     print only the run lines, problems and totals
// Needs the imported asset tree (resources/oddballz); without it every test
// here is skipped.
import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {dirname} from 'node:path';
import {ODDBALLZ_UPDATE_MS} from '../../web/oddballz/creature.js';
import {sweepEggPresent,sweepTreePresent} from './oddballz-response-sweep-fixture.mjs';
import {readSoakStateNames} from './oddballz-soak-fixture.mjs';
import {NATURAL_TOYS,createNaturalRecord,naturalRecordData,naturalReport,naturalRoster,naturalTallyLines,naturalViolationLines,
 readNaturalTable,runNaturalSession} from './oddballz-natural-play-fixture.mjs';

const LONG=process.env.ODDBALLZ_NATURAL_LONG==='1';
const SEEDS=process.env.ODDBALLZ_NATURAL_SEEDS?process.env.ODDBALLZ_NATURAL_SEEDS.split(',').map(Number).filter(Number.isInteger):
 LONG?[1,2,3,4,5,6]:[1,2,3];
// A session is several openings of the playpen ("visits") on the given days
// after 2 December 2026 (oddballz-stock-clock-fixture.mjs). The profile is kept
// between them by the page's own storage code. A day later the creature is a
// step older (10c0:1a22); five days later it has also been "away over two
// days" (the startup hunger of 10c0:4a4d). The long plan reopens once on the
// same day, where 1a22 restores the saved sliders; that visit is a quiet one:
// the hand takes the egg out and only watches, and the wall clock runs sixty
// times faster (four hours in the visit), so the calendar pass of 10e0:1306
// (cat-calendar.js) meets the egg's [Sleeping Times] slot and the hour events.
const PLAN=LONG?{visits:[0,1,1,5],updates:8000,checkpointEvery:500,quiet:[2],quietTimeRate:60}:{visits:[0,1,5],updates:2000,checkpointEvery:500};
const CRATE=process.env.ODDBALLZ_NATURAL_CRATE==='own'?'own':'all';
const REPORT=process.env.ODDBALLZ_NATURAL_REPORT;
const QUIET=process.env.ODDBALLZ_NATURAL_QUIET==='1';

// The hand's cycle. A toy comes out, is used, and is put back a few actions
// later, so the creature has time with it on the floor.
const CYCLE=[['idle'],['stroke'],['toy',19],['call'],['grub'],['putBack',19],['tickle'],['toy',25],['wave'],['tube'],['pickup'],['putBack',25],
 ['toy',17],['stroke'],['lights'],['putBack',17],['flavor'],['photo'],['putBack',24],['toy',20],['idle'],['grub'],['putBack',20],['toy',21],['call'],
 ['funnel'],['toy',18],['tickle'],['putBack',21],['putBack',18],['toy',22],['stroke'],['putBack',22],['toy',16],['wave'],['putBack',16],['photo'],['pickup'],['shelfButtons']];
// Pointer steps, in stage updates.
const TIMING={glide:10,fling:60,shake:44,hold:20,drip:36,afterDrop:30,idle:120,grubOffer:90,stroke:48,strokeRun:8,strokeStep:3,tickle:12,
 tubeHover:60,tubeOffer:400,tubeOfferAfter:300,snatchAfter:40,snatchEvery:600,dark:160,away:60,funnelCarry:120,funnelFall:400,
 hatchWait:600,hatchSpot:{x:500,y:360},gapLeast:25,gapSpread:45,actionMost:1300,keptActions:12};
// Bounds of the invariants.
//  localStay: no local state is kept longer than this without any state
//   change, except sleep and shortRest (30, 29: 1178:049b and 02d4 end them
//   only by a roll against Energy when the animation ends, resting.js) and
//   frozenStill (101: only the hand ends it, 10e0:0000), and while the creature
//   is in the hand or in its egg. A first bound, to be tightened or justified
//   per state from the table of longest stays this test prints.
//  episode: one global state on one target, re-entries included. Resting (8),
//   lazy (9), the egg (28) and frozen (43) are waits. Global 15 on the shelved
//   Liqui-Food is the closed-Tube swatting of 1170:05c0, which has no count of
//   its own; it is followed separately and must end under the hand
//   (tubeUnderHand updates of swatting, locals 54 and 55, with the bars open:
//   the bars are read at a strike only, 1170:06cc; the walk to the Tube ends
//   by itself after 20 strides without contact, 10f0:05e6, and is not counted).
//  tuneAfterShelf, loopAfterShelf: updates a Pop Box tune, or another looped
//   sample, may still sound after its toy is back on the Shelf (the put-away
//   stops the sound in the same update, 1130:1ffb; a first, generous bound).
//  offstageMargin, lostUpdates: the creature's centre, and how long it or a
//   loose toy may be wholly outside the stage.
const LIMITS={localStay:1000,localStayExempt:new Set([29,30,101]),globalStay:1500,globalStayExempt:new Set([8,9,28,43]),
 episode:1500,episodeExempt:new Set([8,9,28,43]),tubeUnderHand:400,offstageMargin:400,lostUpdates:300,tugOfWar:150,
 loseable:new Set([14,...NATURAL_TOYS.keys()]),stuckHand:10,keptTransitions:16,tuneAfterShelf:5,loopAfterShelf:60};

const everything={creatures:new Map()};
function writeReport(code,data){
 if(!REPORT)return;
 mkdirSync(dirname(REPORT),{recursive:true});
 const all=existsSync(REPORT)?JSON.parse(readFileSync(REPORT,'utf8')):{};
 all.meta={long:LONG,seeds:SEEDS,plan:PLAN,crate:CRATE,updateMs:ODDBALLZ_UPDATE_MS,cycle:CYCLE};
 all[code]=data;
 writeFileSync(REPORT,JSON.stringify(all,null,1));
}

if(!sweepTreePresent()){
 test('Oddballz natural play of the thirteen creatures',{skip:'needs the imported Oddballz asset tree (resources/oddballz, python -m tools.oddballz.assets)'},()=>{});
}else{
 for(const subject of naturalRoster()){
  const {code,name,directory,origin}=subject;
  test(`Oddballz natural play: ${name} (${code}, ${origin}) keeps every invariant over ${SEEDS.length} seeds of ${PLAN.visits.length} visits of ${PLAN.updates} updates`,
   {skip:!sweepEggPresent(directory,code)&&`needs the ${name} egg in resources/oddballz/eggs/${directory}`},async t=>{
   const clock={ms:0};
   t.mock.method(performance,'now',()=>clock.ms);
   const names=readSoakStateNames(),table=readNaturalTable(directory,code);
   const record=createNaturalRecord(names,LIMITS),problems=[],tallies=new Map(),sessions=[],started=Date.now();
   const command=`node --test --test-name-pattern "natural play: ${name}" tests/oddballz/oddballz-natural-play.test.mjs`;
   const session=(seed,into)=>runNaturalSession({subject,seed,plan:PLAN,record:into,clock,crateMode:CRATE,cycle:CYCLE,timing:TIMING,label:name+' seed '+seed});
   const results=new Map();
   for(const seed of SEEDS){
    const result=await session(seed,record);
    results.set(seed,result);
    for(const [action,outcomes] of result.tallies??[]){
     if(!tallies.has(action))tallies.set(action,new Map());
     for(const [outcome,count] of outcomes)tallies.get(action).set(outcome,(tallies.get(action).get(outcome)??0)+count);
    }
    sessions.push({seed,digest:result.digest,lines:result.lines,failure:result.failure});
    t.diagnostic(`seed ${seed}: digest ${result.digest}; ${result.lines.join(' | ')}`);
    if(result.failure)problems.push(result.failure);
   }
   // The same seed again, on a fresh origin and a scratch record: the same run.
   const first=SEEDS[0],scratch=createNaturalRecord(names,LIMITS),again=await session(first,scratch),before=results.get(first);
   const same=again.digest===before.digest&&again.lines.join('\n')===before.lines.join('\n')&&(again.failure??'')===(before.failure??'');
   if(!same)problems.push(`${name} seed ${first} is not deterministic: the second run of the same seed differs.\n first: digest ${before.digest}; ${before.lines.join(' | ')}\n`+
    ` second: digest ${again.digest}; ${again.lines.join(' | ')}`+(again.failure&&again.failure!==before.failure?'\n second run stopped: '+again.failure:''));
   const violations=naturalViolationLines(record);
   t.diagnostic(`run: ${name} (${code}), crate "${CRATE}", seeds ${SEEDS.join(', ')}, visits on days +${PLAN.visits.join(', +')}, ${PLAN.updates} updates of ${ODDBALLZ_UPDATE_MS} ms each, `+
    `${record.updates} updates observed, ${Date.now()-started} ms of real time; second run of seed ${first} ${same?'equal':'DIFFERENT'}`);
   if(!QUIET){
    for(const line of naturalReport(record,table))t.diagnostic(line);
    for(const line of naturalTallyLines(tallies))t.diagnostic('hand: '+line);
   }
   t.diagnostic(violations.length?'invariant violations: '+violations.length+' kinds':'invariant violations: none');
   for(const line of violations)t.diagnostic('VIOLATION '+line);
   everything.creatures.set(code,{name,record,table});
   writeReport(code,{name,origin,sessions,deterministic:same,hand:Object.fromEntries([...tallies].map(([action,outcomes])=>[action,Object.fromEntries(outcomes)])),
    ...naturalRecordData(record,table)});
   if(violations.length)problems.push(name+': '+violations.length+' kinds of invariant violation:\n '+violations.join('\n '));
   assert.equal(problems.length,0,problems.join('\n\n')+'\nreproduce: '+command);
  });
 }
 // Totals over the creatures that ran in this process. Diagnostics only.
 test('Oddballz natural play: what no creature reached',t=>{
  const ran=[...everything.creatures.values()];
  if(!ran.length){t.skip('no creature test ran in this process');return;}
  const names=ran[0].record.names;
  for(const [kind,key] of [['global','globals'],['local','locals']]){
   const missing=[];
   for(let id=1;id<names[kind].length;id++)if(!ran.some(({record})=>record[key].has(id)))missing.push(id+' '+names[kind][id]);
   t.diagnostic(`${kind} states no creature reached (${ran.length} creatures): ${missing.join(', ')||'none'}`);
  }
  const stays=[];
  for(const {name,record} of ran)for(const [id,row] of record.stays.local)stays.push([row.length,name+' '+id+' '+names.local[id]+' '+row.length+' ('+row.where+')']);
  t.diagnostic('longest local stays of all: '+stays.sort((a,b)=>b[0]-a[0]).slice(0,15).map(row=>row[1]).join('; '));
  const episodes=[];
  for(const {name,record} of ran)for(const [key,row] of record.episodes)episodes.push([row.length,name+' '+key+' '+row.length+' ('+row.where+')']);
  t.diagnostic('longest activities of all: '+episodes.sort((a,b)=>b[0]-a[0]).slice(0,15).map(row=>row[1]).join('; '));
  const loops=ran.flatMap(({name,record})=>record.tubeLoops.map(row=>[row.updates,name+' '+row.updates+' updates, '+row.swats+' swats, ended '+row.how]));
  t.diagnostic('closed-Tube swatting, '+loops.length+' times in all; longest: '+(loops.sort((a,b)=>b[0]-a[0]).slice(0,10).map(row=>row[1]).join('; ')||'none'));
  for(const type of NATURAL_TOYS.keys()){
   const never=ran.filter(({record})=>!record.targets.has(type)).map(({name})=>name);
   if(never.length)t.diagnostic(`${NATURAL_TOYS.get(type)} was never the target of: ${never.join(', ')}`);
  }
 });
}
