// Reachability sweep of the shipped Brain tables (10e0:2e37 event processor,
// 1110:0345 base receiver, 1110:1af4 special receiver). Every authored
// (event, response) row of each egg is forced through the Cat event processor
// on a hatched stock creature, followed by a bounded number of stage updates.
// One test per creature: run them one at a time with --test-name-pattern.
import test from 'node:test';
import assert from 'node:assert/strict';
import {processOddballzCatEvents} from '../../web/oddballz/cat-events.js';
import {readOddballzSpeciesBrain} from '../../web/oddballz/brain.js';
import {ODDBALLZ_UPDATE_MS} from '../../web/oddballz/creature.js';
import {hatchSweepCreature,readSweepBrainDefaults,readSweepBrainFile,sweepEggPresent,sweepTreePresent} from './oddballz-response-sweep-fixture.mjs';

const FOLLOW_UPDATES=8;   // stage updates after each dispatched row
const SETTLE_UPDATES=16;  // further updates allowed for the creature to accept the next row
const HATCH_BUDGET=24;    // hatches per creature, all with seed 1
const RETRY_RESERVE=6;    // hatches kept for rows that a busy creature declined
const STOP=/not ported|requires |outside the ported|outside the native|unsupported/i;

const creatures=[
 ['HONKER','HK','Honker'],['QUADRPUS','QP','Quadrapus'],['ZOTT','AN','Zott'],['WALRET','WA','Walret'],
 ['DYNAROO','DI','Dynaroo'],['MODVARK','AE','Modvark'],['LIPS','LP','Lips'],
 ['NORVIL','NV','Norvil'],['JESTER','JE','Jester'],['SNOWBO','SM','Snowbo'],['SKORCH','PF','Skorch'],
 ['102','DA','102'],['GRINNZ','GZ','Grinnz'],
];

// Section 1 of the file lists its own event rows. Every other event row of
// the live table is the common default from brain-defaults.bin.
function ownEventRows(bytes){
 const lines=bytes.toString('latin1').split(/\r\n|\n|\r/),own=new Set();
 for(let i=2;i<lines.length;i++){
  const first=/^\s*(-?\d+)/.exec(lines[i]);
  if(!first||Number(first[1])<0)break;
  own.add(Number(first[1]));
 }
 return own;
}
function tableRows(bank,own,edition){
 const rows=[],word=(bytes,at)=>new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength).getInt16(at,true);
 for(let event=0;event<198;event++){
  const priority=word(bank.events,event*20);let dead=false;
  for(let slot=0;slot<3;slot++){
   const response=word(bank.events,event*20+2+slot*6);
   // 1098:03db stops at the first negative ID. Later slots cannot be chosen.
   if(response<0){dead=true;continue;}
   rows.push({kind:'event',table:own.has(event)?edition:'defaults',event,slot:slot+1,response,priority,dead,faults:[]});
  }
 }
 for(let group=0;group<25;group++){
  const pairs=[];
  for(let i=0;i<5;i++){
   const event=word(bank.groups,group*24+4+i*4);
   if(event===-1)break;
   pairs.push([event,word(bank.groups,group*24+6+i*4)]);
  }
  if(pairs.length)rows.push({kind:'group',table:edition,group,pairs,response:word(bank.groups,group*24),priority:100,dead:false,faults:[]});
 }
 return rows;
}
const where=row=>row.kind==='group'?
 `${row.table} section 3 row ${row.group}: pattern ${row.pairs.map(pair=>pair.join('/')).join(' ')} (pending event -2) -> response ${row.response}`:
 `${row.table==='defaults'?'brain-defaults.bin':row.table+' section 1'} row ${row.event} slot ${row.slot}: event ${row.event} -> response ${row.response}`;
const token=row=>row.kind==='group'?`g${row.group}>${row.response}`:`${row.table==='defaults'?'d':''}${row.event}/${row.slot}>${row.response}`;

const hardLocals=new Set([30,35,36,37,101,0x52,0x53,0x54,0x55]);
// The gates of 1110:1af4 and 10e0:2e37 that no response passes.
const receptive=cat=>!!cat.shown&&!cat.inEgg&&!cat.held&&![27,28,41].includes(cat.gs.state)&&!hardLocals.has(cat.sm.state)&&
 !(cat.gs.state===26&&[91,92,95].includes(cat.field9273));

function fault(row,phase,error){
 const message=String(error?.message??error);
 row.faults.push({phase,message,stop:STOP.test(message)});
}
function advance(run,count,until){
 for(let i=0;i<count;i++){
  if(until?.(run.stage.w.cat))return true;
  try{run.stage.step();run.age++;}
  catch(error){
   if(!run.owner)throw error;
   fault(run.owner,'stage update '+(run.age+1)+' after its dispatch',error);run.stage=null;return false;
  }
 }
 return until?until(run.stage.w.cat):true;
}
function drive(run,row,bank){
 const {w}=run.stage,{cat,brain}=w;
 // Directed setup: the shipped table (earlier rows may have taught the
 // creature), an empty queue and no response cooldown from the previous row.
 brain.events.set(bank.events);brain.responses.set(bank.responses);brain.groups.set(bank.groups);
 cat.events.fill(-1);brain.pendingCount=0;brain.forced=-1;cat.emotionCooldown=0;
 const before={counter:cat.field946d,diverted:cat.field9283,stored:cat.responsePacket.slice(),global:cat.gs.state,local:cat.sm.state};
 if(row.kind==='group'){
  for(const pair of brain.recent){pair[0]=-1;pair[1]=-1;}
  let matched=0;
  for(const [event,detail] of [...row.pairs].reverse())matched=brain.recordEvent(event,detail);
  const pending=matched?brain.takePending():null;
  if(!pending||pending[2]!==row.response){row.status='not selected';row.detail='an earlier group row owns this pattern';return;}
  brain.pendingCount=1;
 }else{
  brain.forced=row.response;w.event(row.event);
 }
 run.owner=row;run.age=0;
 try{processOddballzCatEvents(w);}
 catch(error){fault(row,'dispatch',error);row.status='threw';run.stage=null;return;}
 if(row.kind==='event'&&brain.forced!==-1){
  brain.forced=-1;fault(row,'selection','the Brain did not choose the forced response');row.status='not selected';return;
 }
 const id=row.response,stored=cat.responsePacket;
 if(row.priority<=0){row.status='never wins';row.detail='row priority '+row.priority;return;}
 if(id===181){row.status='dispatched';row.detail='response 181 does nothing';}
 else if(id<=178)row.status=cat.field9283!==before.diverted?'diverted':cat.field946d!==before.counter?'dispatched':'gated';
 else row.status=cat.emotionCooldown===112||cat.gs.state!==before.global||cat.sm.state!==before.local||
  [0,1,2,3,4,5,6].some(i=>stored[i]!==before.stored[i])?'dispatched':'gated';
 if(row.status==='gated')row.detail=`global ${before.global}, local ${before.local}`;
 advance(run,FOLLOW_UPDATES);
}

async function sweepEdition([directory,code,name],edition,rows,bank,run,beforeStep){
 const fresh=async()=>{
  run.hatches++;
  try{
   const stage=await hatchSweepCreature({directory,code,edition,seed:1,beforeStep});
   run.hatchEvent??=stage.hatchEvent;
   return stage;
  }catch(error){throw Error(`${name} (${code}) ${edition}: hatch ${run.hatches} failed: ${error.message}`,{cause:error});}
 };
 const retry=[];
 for(const row of rows){
  if(row.dead){row.status='unreachable';row.detail='follows the -1 terminator of its row';continue;}
  // Updates spent waiting still belong to the previous row's response.
  if(run.stage&&!advance(run,SETTLE_UPDATES,receptive)&&run.stage&&run.hatches<HATCH_BUDGET-RETRY_RESERVE)run.stage=null;
  if(!run.stage&&run.hatches<HATCH_BUDGET)run.stage=await fresh();
  if(!run.stage){row.status='not run';row.detail='hatch budget spent after earlier throws';continue;}
  if(row.response===101){
   // 1110:0345 case 65 acts only on local inEgg. The hatch above is that run.
   row.status=run.hatchEvent===row.event?'dispatched':'in-egg only';
   row.detail=run.hatchEvent===row.event?'by the hatch itself':'not reached by the hatch';continue;
  }
  drive(run,row,bank);
  if(row.status==='gated')retry.push(row);
 }
 for(const row of retry){
  if(run.hatches>=HATCH_BUDGET){row.detail+=' (no hatch left for a retry)';continue;}
  run.stage=await fresh();
  drive(run,row,bank);
  if(row.status==='gated')row.detail+=' (also on a fresh creature)';
 }
 run.stage=null;
}

const present={skip:!sweepTreePresent()&&'Original Oddballz assets are unavailable'};
for(const creature of creatures){
 const [directory,code,name]=creature;
 test(`Oddballz response sweep: ${name} (${code}) runs every shipped Brain row without a porting stop`,
  present.skip?present:{skip:!sweepEggPresent(directory,code)&&`Original ${name} egg is unavailable`},async t=>{
  let elapsed=0;
  t.mock.method(performance,'now',()=>elapsed);
  const beforeStep=()=>{elapsed+=ODDBALLZ_UPDATE_MS;};
  const defaults=readSweepBrainDefaults(),run={stage:null,hatches:0,owner:null,age:0,hatchEvent:undefined},all=[];
  const retail=readSweepBrainFile(directory,code,'RDB');
  t.diagnostic('row key: event/slot>response, d = default row of brain-defaults.bin, gN = section 3 group row N');
  for(const edition of ['RDB','SDB']){
   const bytes=readSweepBrainFile(directory,code,edition);
   if(edition==='SDB'&&bytes.equals(retail)){
    t.diagnostic(`${code} SDB: byte-identical to ${code}.rdb, covered by the RDB sweep`);continue;
   }
   const bank=readOddballzSpeciesBrain(bytes,defaults);
   assert.ok(bank,`${name} (${code}) ${edition} must decode`);
   const rows=tableRows(bank,ownEventRows(bytes),edition),hatched=run.hatches;
   await sweepEdition(creature,edition,rows,bank,run,beforeStep);
   const groups=new Map();
   for(const row of rows){
    const key=row.status+(row.detail?' ('+row.detail+')':'');
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(token(row));
   }
   t.diagnostic(`${code} ${edition}: ${rows.length} rows, ${run.hatches-hatched} hatches, `+
    [...groups].map(([key,list])=>`${list.length} ${key}`).join('; '));
   for(const [key,list] of groups)t.diagnostic(`${code} ${edition} ${key}: ${list.join(' ')}`);
   for(const row of rows)all.push([edition,row]);
  }
  const failures=all.flatMap(([edition,row])=>row.faults.map(({phase,message,stop})=>
   `${name} (${code}) ${edition} table, ${where(row)}: ${stop?'stop':'error'} at ${phase}: ${message}`));
  const skipped=all.filter(([,row])=>row.status==='not run').map(([edition,row])=>`${name} (${code}) ${edition} table, ${where(row)}: not run`);
  assert.deepEqual([...failures,...skipped],[]);
 });
}
