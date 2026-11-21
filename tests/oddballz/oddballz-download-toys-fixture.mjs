// Player-driven toy and food interactions for the six downloadable eggs.
// The stage is the stock playpen of oddballz-response-sweep-fixture.mjs (one
// original egg hatched by the pointer, its own .rdb table and its own
// Transformer forms). Everything here reads tables and watches the stage; the
// only inputs are the pointer and, where a test says so, brain.forced.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ODDBALLZ_UPDATE_MS} from '../../web/oddballz/creature.js';
import {hatchSweepCreature,sweepEggPresent,sweepTree,sweepTreePresent} from './oddballz-response-sweep-fixture.mjs';

export const downloads=[
 ['NORVIL','NV','Norvil'],['SNOWBO','SM','Snowbo'],['102','DA','102'],
 ['SKORCH','PF','Skorch'],['JESTER','JE','Jester'],['GRINNZ','GZ','Grinnz'],
];
export const downloadSkip=([directory,code,name])=>!sweepTreePresent()?'Original Oddballz assets are unavailable':
 !sweepEggPresent(directory,code)?`Original ${name} egg is unavailable`:false;

export const QUIET_UPDATES=2000;   // waiting for an awake creature with no response cooldown
export const FINISH_UPDATES=6000;  // a response returning to ordinary play
export const LINGER_UPDATES=30;    // further updates after it returned
// eCatGS idling, moment, resting and lazy: the creature is back to its own devices.
const ORDINARY=new Set([5,7,8,9]);
// 1110:1af4 declines every response in these locals (sleep 30 declines by a roll).
const DEAF_LOCALS=new Set([30,35,36,37,101,0x52,0x53,0x54,0x55]);

const word=(bytes,at)=>new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength).getInt16(at,true);
export const centre=r=>({x:Math.trunc((r.left+r.right)/2),y:Math.trunc((r.top+r.bottom)/2)});

// One mocked clock per test: every stage update is one ODDBALLZ_UPDATE_MS.
export function mockStageClock(t){
 let elapsed=0;
 t.mock.method(performance,'now',()=>elapsed);
 return()=>{elapsed+=ODDBALLZ_UPDATE_MS;};
}

// Section 1 row of the shipped table: priority and three (response, weight)
// slots. 1098:03db stops at the first negative ID, so later slots are dead.
export function eventRow(bank,event){
 const slots=[0,1,2].map(i=>({id:word(bank.events,event*20+2+i*6),weight:word(bank.events,event*20+4+i*6)}));
 const end=slots.findIndex(slot=>slot.id<0);
 return {event,priority:word(bank.events,event*20),slots,ids:(end<0?slots:slots.slice(0,end)).map(slot=>slot.id)};
}
// Section 3 row whose whole pattern is the one (event, detail) pair. 1120:1e33
// makes its response the pending packet when that pair is recorded.
export function groupResponse(bank,event,detail){
 for(let row=0;row<25;row++){
  const at=row*24;
  if(word(bank.groups,at+4)===event&&word(bank.groups,at+6)===detail&&word(bank.groups,at+8)===-1)
   return {row,id:word(bank.groups,at)};
 }
 return null;
}
// The LNZ names a favourite and a poison flavor. A group row for any other
// flavor is the creature's allergy; every remaining flavor is neutral.
export function flavorKind(cat,bank,event,flavor){
 const group=groupResponse(bank,event,flavor);
 const kind=flavor===cat.field9225?'poison':flavor===cat.field9223?'favourite':group?'allergy':'neutral';
 return {kind,group};
}

// Records what 10e0:2e37 selected on each update, without changing it:
// every packet the Brain returned, the pending group packet, and the winner
// by the native rule (the pending packet alone, else the highest priority,
// the earlier one on a tie).
function observe(w){
 const {brain,cat}=w,log=[];
 const chooseEvent=brain.chooseEvent,takePending=brain.takePending,process=w.processCatEvents;
 let batch=null;
 brain.chooseEvent=index=>{
  const packet=chooseEvent(index);
  if(batch)batch.chosen.push(packet.slice());
  return packet;
 };
 brain.takePending=()=>{
  const waiting=brain.pendingCount!==0,packet=takePending();
  if(waiting&&batch){batch.pending=packet.slice();batch.pending[0]=5;}
  return packet;
 };
 w.processCatEvents=()=>{
  const mine=batch={chosen:[],pending:null};
  const before={global:cat.gs.state,local:cat.sm.state,stored:cat.responsePacket.slice()};
  try{process();}
  finally{
   batch=null;
   if(mine.chosen.length||mine.pending){
    let winner=mine.pending,priority=0;
    if(!winner)for(const packet of mine.chosen)if(packet[5]>priority){winner=packet;priority=packet[5];}
    if(winner&&winner[2]===-1)winner=null;
    log.push({update:w.updates,chosen:mine.chosen,pending:mine.pending,winner,before,
     after:{global:cat.gs.state,local:cat.sm.state,stored:cat.responsePacket.slice(),form:cat.field920d,
      transformation:cat.transformationPacket?.slice()??null,diverted:cat.field9283?.slice()??null,
      timed:Array.from(cat.timedEmotions)}});
   }
  }
 };
 return log;
}

export async function hatchDownload([directory,code,name],seed,beforeStep){
 const stage=await hatchSweepCreature({directory,code,edition:'RDB',seed,beforeStep});
 assert.equal(typeof stage.w.processCatEvents,'function',`${name}: the retail Cat dispatch is active`);
 return Object.assign(stage,{code,name,seed,log:observe(stage.w)});
}

export const eventsSince=(cat,start)=>cat.heard.slice(start).filter(([kind])=>kind==='event').map(([,id])=>id);
export function describeStage({w}){
 const {cat}=w;
 return JSON.stringify({update:w.updates,global:cat.gs.state,local:cat.sm.state,target:cat.targetType,
  packet:cat.responsePacket,learned:cat.learningPacket,middle:cat.middle,rect:cat.rect,z:cat.z,held:w.held,
  form:cat.field920d,globals:Array.from(cat.gs.history),locals:Array.from(cat.sm.history),recent:w.brain.recent,
  events:eventsSince(cat,Math.max(0,cat.heard.length-12))});
}
const packetText=packet=>packet?'['+packet.slice(0,6).join(',')+']':'none';
export const entryText=entry=>entry?JSON.stringify({update:entry.update,chosen:entry.chosen.map(packetText),
 pending:packetText(entry.pending),winner:packetText(entry.winner),before:entry.before,after:entry.after}):'no selection';

// The first update at or after `mark` on which the Brain was asked about
// `event` (or, for event -2, on which the pending group packet was taken).
// `last` takes the latest such update instead.
export function selection(log,mark,event,last=false){
 let found=null;
 for(const entry of log.slice(mark)){
  const packet=event===-2?entry.pending:entry.chosen.find(row=>row[1]===event);
  if(!packet)continue;
  found={entry,packet,won:entry.winner===packet};
  if(!last)break;
 }
 return found;
}

// Whether the winning response of an update was taken up, read from what
// each receiver leaves behind (1110:1af4 stores the packet with a cooldown of
// 112; 1110:0345 enters a state, stores a transformation or starts a timer).
export function admission(entry){
 const packet=entry?.winner;
 if(!packet)return {ok:false,how:'no response won the update'};
 const [,event,id]=packet,{before,after}=entry;
 if(id===181)return {ok:true,how:'response 181 does nothing'};
 if(id>=182){
  const ok=after.stored[1]===event&&after.stored[5]===packet[5]&&after.stored[6]===112;
  return {ok,how:ok?'stored by the special receiver':'declined by the special receiver'};
 }
 if(id===94)return {ok:after.global===43,how:'global 43 (frozen)'};
 if(id>=102&&id<=155)return {ok:after.transformation?.[1]===event&&after.transformation[2]===id,how:'transformation packet'};
 if([91,92,93,95,97,98].includes(id))return {ok:after.stored[1]===event&&after.stored[2]===id&&after.global===26,how:'emotional base response'};
 if(after.diverted?.[1]===event&&after.diverted[2]===id&&after.global===25&&before.global!==25)return {ok:true,how:'diverted through the pre-mutation shake'};
 if((id>=87&&id<=90)||(id>=156&&id<=170))return {ok:true,how:'base response with no stored trace (not observed)'};
 return {ok:after.timed.some((value,i)=>i%2===0&&value===id),how:'timed base effect'};
}
// The selection for `event` after `mark` must be one of the row's own
// responses, win its update and be taken up. Returns the selection.
export function assertResponse(stage,mark,event,ids,what,last=false){
 const found=selection(stage.log,mark,event,last),context=()=>`${stage.name}: ${what}: ${entryText(found?.entry)}; ${describeStage(stage)}`;
 assert.ok(found,`${stage.name}: ${what}: the Brain was never asked about event ${event}; ${describeStage(stage)}`);
 assert.ok(ids.includes(found.packet[2]),`response ${found.packet[2]} is not in the table row ${JSON.stringify(ids)}; ${context()}`);
 assert.ok(found.won,`event ${event} lost its update to another event; ${context()}`);
 const taken=admission(found.entry);
 assert.ok(taken.ok,`response ${found.packet[2]} was not taken up (${taken.how}); ${context()}`);
 return {...found,how:taken.how};
}

// An awake creature in ordinary play whose last response no longer blocks a
// weaker one (1110:1af4 compares priorities while the 112-update cooldown runs).
export function quiet(stage,what,budget=QUIET_UPDATES){
 const {w,step}=stage,{cat}=w;
 const ready=()=>cat.shown&&!cat.inEgg&&!cat.held&&ORDINARY.has(cat.gs.state)&&cat.emotionCooldown===0&&!DEAF_LOCALS.has(cat.sm.state);
 for(let i=0;i<budget&&!ready();i++)step();
 assert.ok(ready(),`${stage.name}: not awake and idle ${what} after ${budget} updates; ${describeStage(stage)}`);
}
// Steps until the creature is back in ordinary play. `away` moves the hand to
// a far corner after that many updates, for responses that wait on the hand.
export function finish(stage,what,{budget=FINISH_UPDATES,away=0}={}){
 const {w,step,pointer}=stage,{cat}=w,path=[];
 const note=()=>{const key=cat.gs.state+'/'+cat.sm.state;if(path.at(-1)!==key&&path.length<80)path.push(key);};
 let updates=0;
 for(note();updates<budget&&!ORDINARY.has(cat.gs.state);updates++){
  if(away&&updates===away)pointer.moveTo(cat.middle.x<w.stage.width/2?w.stage.width-60:60,60);
  step();note();
 }
 assert.ok(ORDINARY.has(cat.gs.state),`${stage.name}: ${what} did not return to ordinary play in ${budget} updates; `+
  `global/local path ${path.join(' ')}; ${describeStage(stage)}`);
 for(let i=0;i<LINGER_UPDATES;i++)step();
 return {updates,path};
}
export function assertValid(stage,what){
 const {w}=stage,{cat}=w,r=cat.rect,detail=()=>`${stage.name}: ${what}: ${describeStage(stage)}`;
 assert.deepEqual([cat.code,cat.shown,cat.inEgg,cat.held,w.held],[stage.code,1,0,0,0],detail());
 assert.ok(cat.gs.state>=1&&cat.gs.state<=43&&![21,22].includes(cat.gs.state),detail());
 assert.ok(cat.sm.state>=1&&cat.sm.state<=101&&![63,64,65].includes(cat.sm.state),detail());
 assert.ok([r.left,r.top,r.right,r.bottom].every(Number.isInteger)&&r.right>r.left&&r.bottom>r.top,detail());
}

// The hand: press on a toy, carry it by its own middle (the grip offset is
// corrected against the live toy each update), keep still, let go.
export function take(stage,toy,what){
 const {w,pointer,step}=stage;
 assert.equal(w.held,0,`${stage.name}: the hand is free to take ${what}; ${describeStage(stage)}`);
 pointer.moveTo(toy.middle.x,toy.middle.y);step();
 pointer.moveTo(toy.middle.x,toy.middle.y);pointer.leftDown();step();
 assert.equal(toy.held,1,`${stage.name}: the hand took ${what}; toy ${JSON.stringify({middle:toy.middle,holder:toy.holder?.type??null,attached:toy.field5f})}; ${describeStage(stage)}`);
}
export function carry(stage,toy,target,updates){
 const {w,pointer,step}=stage,clamp=(n,most)=>Math.max(20,Math.min(most-20,n));
 for(let i=0;i<updates;i++){
  const point=target();
  pointer.moveTo(clamp(pointer.x+point.x-toy.middle.x,w.stage.width),clamp(pointer.y+point.y-toy.middle.y,w.stage.height));
  step();
 }
}
export function still(stage,updates){for(let i=0;i<updates;i++)stage.step();}
export function release(stage,toy,what){
 stage.pointer.leftUp();stage.step();
 assert.deepEqual([toy.held,stage.w.held],[0,0],`${stage.name}: the hand let go of ${what}; ${describeStage(stage)}`);
}
// Keeps the toy in the hand until the response to its pickup stops outranking
// the next event (the startup test waits the same way before a Transformer shot).
export function holdUntilCalm(stage,toy,what,budget=400){
 const {w,step}=stage,{cat}=w;
 for(let i=0;i<budget&&cat.emotionCooldown>0;i++){
  step();
  assert.equal(toy.held,1,`${stage.name}: ${what} left the hand while it was held still; ${describeStage(stage)}`);
 }
 assert.equal(cat.emotionCooldown,0,`${stage.name}: responses kept arriving while ${what} was held still; ${describeStage(stage)}`);
}
// A press on the Grubz Hole: 1150:772a hands over whichever Grub its draw picks.
export function takeJarGrub(stage){
 const {w,pointer,step}=stage,jar=centre(w.resolveSprite(15).rect);
 assert.equal(w.held,0,`${stage.name}: the hand is free to take a Grub; ${describeStage(stage)}`);
 pointer.moveTo(jar.x,jar.y);step();pointer.leftDown();step();
 const grub=w.foodOwners.find(owner=>owner.held);
 assert.ok(grub&&grub.type>=9&&grub.type<=11,`${stage.name}: the pointer took a Grub from the Jar; ${describeStage(stage)}`);
 return grub;
}

// String 9200..9250 names the model file of each Transformer form (10f8:02f4).
let formNames;
export function formStem(form){
 formNames??=JSON.parse(readFileSync(new URL('program/strings.json',sweepTree),'utf8'));
 return formNames[form].split('\\').pop().slice(0,-4).toUpperCase();
}
