// Cat0fcf setup controller subset and1a22 reload head limits, real76 XFudgers.
// Supplied native model only: world activation/startup resource selection remains separate.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as states from '../../web/oddballz/states.js';
import {createOddballzScriptFudgers} from '../../web/oddballz/fudger.js';
import {createOddballzScriptSprite,loadOddballzScripts} from '../../web/oddballz/script.js';
function fixture(){
 let calls=0;const sprite=createOddballzScriptSprite({next(){calls++;return 100;}});sprite.fudgers=createOddballzScriptFudgers();
 const model={scale:120,ballScale:140,headLimits:{rotation:[-63,62],tilt:[-43,42]}};
 const body={state:new Int16Array(0x5cc),defaultGlue:0};
 const library={states:2,start:1,any:0,actions:[],pool:new Int16Array()};
 return{sprite,banks:sprite.fudgers,model,body,library,calls:()=>calls};
}
const setup=f=>states.initializeOddballzCatFudgers(f.sprite,f.model);
const limits=f=>states.applyOddballzCatHeadLimits(f.sprite,f.model);

test('Cat startup applies model limits then scale one-shots18/17 and configures roll/tilt/head banks in native order',()=>{
 const f=fixture(),events=[];
 for(const i of [1,2,3,4,17,18])for(const name of ['setLimits','setNow','configure']){
  const method=f.banks[i][name];f.banks[i][name]=function(...args){events.push([i,name,...args]);return method.apply(this,args);};
 }
 setup(f);
 assert.deepEqual(events,[[3,'setLimits',-63,62],[4,'setLimits',-43,42],[18,'setNow',120],[17,'setNow',140],
  [1,'configure',2000,2,90,4],[2,'configure',2000,2,90,4],[3,'configure',2000,2,90,0],[4,'configure',2000,2,90,0]]);
});
test('startup updates real bank arithmetic settings without constructing replacements or drawing RNG',()=>{
 const f=fixture(),owners=f.banks.slice(),raw=[12,13,75].map(i=>({...f.banks[i]})),before=f.calls();setup(f);
 assert.equal(f.sprite.fudgers,f.banks);f.banks.forEach((bank,i)=>assert.equal(bank,owners[i]));assert.equal(f.calls(),before);
 assert.deepEqual([1,2,3,4].map(i=>[f.banks[i].maxSpeed,f.banks[i].acceleration,f.banks[i].steps,f.banks[i].damping,f.banks[i].lookahead]),
  [[20,10,2,.9,4],[20,10,2,.9,4],[20,10,2,.9,0],[20,10,2,.9,0]]);
 assert.deepEqual([18,17].map(i=>[f.banks[i].value,f.banks[i].target,f.banks[i].once,f.banks[i].mode]),[[120,120,true,0],[140,140,true,0]]);
 [12,13,75].forEach((i,n)=>assert.deepEqual(f.banks[i],raw[n]));
});
test('reload head limits change only banks3/4 bounds, preserving targets, one-shots, configuration and unrelated owners',()=>{
 const f=fixture();f.banks[3].setTarget(25);f.banks[4].setNow(-15);const before=f.banks.map(bank=>({...bank}));limits(f);
 before[3].min=-63;before[3].max=62;before[4].min=-43;before[4].max=42;
 f.banks.forEach((bank,i)=>assert.deepEqual(bank,before[i]));
});
test('actual script reload resets the same banks before model-limit application without repeating startup one-shots or configure calls',()=>{
 const f=fixture();setup(f);assert.equal(f.banks[17].update(0),140);assert.equal(f.banks[18].update(0),120);
 f.banks[1].configure(700,1,80,3);const owners=f.banks.slice(),before=f.calls();
 loadOddballzScripts(f.sprite,f.library,f.body);f.model={scale:90,ballScale:110,headLimits:{rotation:[-11,12],tilt:[-21,22]}};limits(f);
 f.banks.forEach((bank,i)=>assert.equal(bank,owners[i]));assert.equal(f.calls(),before+1);
 assert.deepEqual([f.banks[1].maxSpeed,f.banks[1].steps,f.banks[1].damping,f.banks[1].lookahead],[7,1,.8,3]);
 assert.deepEqual([17,18].map(i=>[f.banks[i].target,f.banks[i].once]),[[0,false],[0,false]]);
 assert.deepEqual([3,4].map(i=>[f.banks[i].min,f.banks[i].max]),[[-11,12],[-21,22]]);
});
test('script reset retains an already pending native startup one-shot rather than pretending reload consumes it',()=>{
 const f=fixture();setup(f);loadOddballzScripts(f.sprite,f.library,f.body);limits(f);
 assert.equal(f.banks[17].once,true);assert.equal(f.banks[18].once,true);
 assert.equal(f.banks[17].update(99),0);assert.equal(f.banks[18].update(99),0,'reset replaced targets with defaults, while retaining the override flag');
});
test('native model WORD scales and limits are sign-extended without sorting reversed bounds',()=>{
 const f=fixture();f.model={scale:65535,ballScale:32768,headLimits:{rotation:[70000,-65537],tilt:[9,-9]}};setup(f);
 assert.equal(f.banks[18].value,-1);assert.equal(f.banks[17].value,-32768);
 assert.deepEqual([3,4].map(i=>[f.banks[i].min,f.banks[i].max]),[[4464,-1],[9,-9]]);
});
test('missing model/controller prerequisites fail explicitly instead of silently constructing compatibility settings',()=>{
 const a=fixture();delete a.model.headLimits;assert.throws(()=>limits(a),/head.*limits/i);
 const b=fixture();delete b.banks[4];assert.throws(()=>limits(b),/fudger 4/i);
 const c=fixture();delete c.model.scale;assert.throws(()=>setup(c),/model.*scale/i);
 const d=fixture();delete d.banks[17];assert.throws(()=>setup(d),/fudger 17/i);
 const e=fixture();delete e.sprite.fudgers;assert.throws(()=>setup(e),/fudger/i);
});
