//Cat+5b4=10d8:0f3c: selector9/7 strength100 at rate-1, then17/18 override-100.
//DS253a/2522 endpoints-75;1110:18f9 returns exactly-75 at100percent/base0.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as states from '../../web/oddballz/states.js';
import {createOddballzScriptFudgers} from '../../web/oddballz/fudger.js';
import {emptyOddballzLnzModel} from '../../web/oddballz/lnz.js';
function fixture(){
 const model=emptyOddballzLnzModel();model.scaleBounds={ball:[40,250],model:[30,200]};
 const sprite={fudgers:createOddballzScriptFudgers(),random:{next(){assert.fail('scale reset must not draw RNG');}}};
 const percentages=new Int16Array(179).fill(55);return{sprite,model,percentages,localState:0x54};
}
const reset=f=>states.resetOddballzEggScaleFudgers(f.sprite,f.model,f.localState,f.percentages);
const observe=f=>{const events=[];for(const i of [17,18]){const now=f.sprite.fudgers[i].setNow;f.sprite.fudgers[i].setNow=function(value){events.push([i,value]);return now.call(this,value);};}return events;};
test('native scale reset stores9 then7 and applies both clamped one-shots before the two final overrides',()=>{
 const f=fixture(),events=[];f.percentages=new Proxy(Array(179).fill(55),{set(target,key,value){events.push(['percentage',Number(key),value]);target[key]=value;return true;}});
 for(const i of [17,18]){const now=f.sprite.fudgers[i].setNow;f.sprite.fudgers[i].setNow=function(value){events.push(['now',i,value]);return now.call(this,value);};}
 reset(f);assert.deepEqual(events,[['percentage',9,100],['now',17,-75],['percentage',7,100],['now',18,-70],['now',17,-100],['now',18,-100]]);
});
test('the reset retains real controller configuration and unrelated owners while leaving exactly one pending override',()=>{
 const f=fixture(),banks=f.sprite.fudgers;const before=banks.map(bank=>({...bank}));reset(f);
 for(let i=0;i<76;i++)if(i!==17&&i!==18)assert.deepEqual(banks[i],before[i]);
 for(const i of [17,18]){assert.deepEqual([banks[i].mode,banks[i].target,banks[i].once],[0,-100,true]);
  assert.deepEqual([banks[i].savedSpeed,banks[i].steps,banks[i].damping,banks[i].lookahead],[before[i].savedSpeed,before[i].steps,before[i].damping,before[i].lookahead]);
  assert.equal(banks[i].update(25),-100);assert.equal(banks[i].once,false);assert.equal(banks[i].update(25),25);}
 assert.equal(f.percentages[9],100);assert.equal(f.percentages[7],100);assert.equal(f.percentages[8],55);assert.equal(f.percentages[6],55);
});
test('constructor-default absolute zero limits produce native intermediate ball-130/model-100 before final-100',()=>{
 const f=fixture();f.model=emptyOddballzLnzModel();const events=observe(f);reset(f);
 assert.deepEqual(events,[[17,-130],[18,-100],[17,-100],[18,-100]]);
});
test('native state5c bypasses only upper clamp; lower clamp and signedWORD bound subtraction remain active',()=>{
 for(const [state,want] of [[0x54,[-90,-80]],[0x5c,[-75,-75]]]){
  const f=fixture();f.localState=state;f.model.scaleBounds={ball:[0,40],model:[0,20]};const events=observe(f);reset(f);assert.deepEqual(events.slice(0,2),[[17,want[0]],[18,want[1]]]);
 }
 const f=fixture();f.localState=0x5c;f.model.scaleBounds={ball:[150,10],model:[32767,-32768]};const events=observe(f);reset(f);
 assert.deepEqual(events.slice(0,2),[[17,20],[18,32667]],'lower clamp precedes upper and still applies in state5c');
});
test('missing required metadata/owners fail with the native mutation prefix, without inventing a model or skipping a bank',()=>{
 const a=fixture();delete a.model.scaleBounds;assert.throws(()=>reset(a),/scale bounds/i);
 const b=fixture();delete b.sprite.fudgers[18];assert.throws(()=>reset(b),/fudger 18/i);
 assert.equal(b.percentages[9],100);assert.equal(b.percentages[7],100);assert.equal(b.sprite.fudgers[17].target,-75,'finaloverride is after both request calls');
 const c=fixture();delete c.percentages;assert.throws(()=>reset(c),/shape percentages/i);
 const d=fixture();delete d.model.scale;assert.throws(()=>reset(d),/model.*scale/i);
});
