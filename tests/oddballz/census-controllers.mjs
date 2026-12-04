// node tests/oddballz/census-controllers.mjs
// One stock Walret, seed 1. Count controller calls after hatching, including any prediction the script performs.
import assert from 'node:assert/strict';
import {ODDBALLZ_UPDATE_MS} from '../../web/oddballz/creature.js';
import {setOddballzGlobal} from '../../web/oddballz/states.js';
import {hatchAll,unitsPlaypen,UNITS_EGGS} from './oddballz-units-stage-fixture.mjs';

let elapsed=0;
performance.now=()=>elapsed;
const stage=await unitsPlaypen({eggs:UNITS_EGGS.slice(0,1),creatures:1,beforeStep(){elapsed+=ODDBALLZ_UPDATE_MS;}});
const [unit]=hatchAll(stage,['WA']),{cat}=unit,{sprite}=cat.being;
const totals=()=>({calls:0,targets:0,settled:0});
const byBank=sprite.fudgers.map(totals),byMovement={};
let tick;
for(const [i,bank] of sprite.fudgers.entries()){
 const update=bank.update;
 bank.update=function(input){
  const target=this.mode===1&&!this.once&&!this.aimDisabled;
  const settled=target&&(input|0)===this.target&&this.velocity===0;
  for(const row of [tick,byBank[i]]){
   row.calls++;if(target)row.targets++;if(settled)row.settled++;
  }
  return update.call(this,input);
 };
}
let walkRequested=false;
for(let i=0;i<128;i++){
 const before=cat.being.drawn.slice(0,0x3a),{x,y}=cat.middle;
 tick=totals();
 if(i>=32&&i%32===0&&!walkRequested){
  cat.sliders[1].setValue(100);
  setOddballzGlobal(unit,20);
  walkRequested=[24,25].includes(cat.sm.state);
 }
 const walking=[24,25].includes(cat.sm.state);
 stage.step();
 const moved=cat.middle.x!==x||cat.middle.y!==y;
 const poseChanged=before.some((word,j)=>word!==cat.being.drawn[j]);
 const group=[walking?'walk':'other',moved?'moved':'stationary',poseChanged?'pose changed':'same pose'].join(', ');
 const row=byMovement[group]??={ticks:0,...totals()};
 row.ticks++;for(const key of Object.keys(tick))row[key]+=tick[key];
}
assert.ok(byBank.some(b=>b.targets),'no active target controllers observed');
assert.ok(walkRequested,'the fixture did not enter the requested walk');
console.log(JSON.stringify({creature:'WA',updates:128,walkRequested,byMovement,
 banks:byBank.flatMap((counts,i)=>counts.targets?[{bank:i,name:sprite.fudgers[i].name,...counts}]:[])},null,2));
