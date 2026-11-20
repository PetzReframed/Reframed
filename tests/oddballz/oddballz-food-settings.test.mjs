//1108:0d47/1020:01bb: actual four-slider + sound owners, synthetic model/resource.
//No food machine, original asset, native script or public world execution.
import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyOddballzLnzModel} from '../../web/oddballz/lnz.js';
import {createOddballzSoundSharedState,createOddballzSoundOwner} from '../../web/oddballz/sound-queue.js';
const api=()=>import('../../web/oddballz/food-settings.js');
const bytes=text=>new TextEncoder().encode(text);
const names=bytes('Sounds root path=SOUNDS\nfood.wav\n\n');
const noClock=()=>assert.fail('settings must not read a clock');
const plainError=pattern=>error=>error instanceof Error&&!(error instanceof TypeError)&&pattern.test(error.message);
async function fixture(values=[0,0,0,0,0]){
 const module=await api(),bank=module.createOddballzFoodSliderBank(noClock),model=emptyOddballzLnzModel();
 let at=0;const random={next(){assert.ok(at<values.length,'unexpected RNG draw');return values[at++];}};
 const shared=createOddballzSoundSharedState({resetCallbackCount(){}});
 const sound=createOddballzSoundOwner(shared,{readTicks:noClock,random,play(){assert.fail('settings playback');},onOverflow(){assert.fail('settings overflow');},stopBackend(){assert.fail('settings stop');}});
 const resource={model,sounds:names},context={random,stageRoot:'GAME',readProfileInt(key,value){return value;}};
 return{module,bank,model,resource,shared,sound,context,get draws(){return at;},run(){return module.initializeOddballzFoodSettings(bank,resource,sound,context);}};
}
const current=bank=>bank.map(s=>[s.value,s.center,s.rate,s.mode,s.id]);

test('food owns four independent real sliders and preserves native unwritten constructor fields',async()=>{
 const module=await api(),a=module.createOddballzFoodSliderBank(noClock),b=module.createOddballzFoodSliderBank(noClock);
 assert.equal(a.length,4);assert.ok(a!==b&&a.every((s,i)=>s!==b[i]&&a.indexOf(s)===i));
 for(const s of a)assert.deepEqual([s.value,s.previous,s.shape,s.rate,s.mode,s.deadline,s.phase,s.center,s.period,s.id],[50,50,50,0,0,0,0,undefined,undefined,undefined]);
 a[0].configure(2,0);a[0].setCenter(25);a[0].setValue(21);assert.equal(a[0].value,21);assert.equal(a[1].center,undefined);
 assert.throws(()=>module.createOddballzFoodSliderBank(),plainError(/clock|tick/i));
});

test('all four configure calls precede per-row settings; five live RNG draws precede actual sound setup',async()=>{
 const f=await fixture([3,5,7,4,49]),events=[];
 const rows=[[40,10,3],[60,4,5],[15,0,7],[95,-3,9]];rows.forEach((row,i)=>f.model.defaultFactors[i].set(row));
 for(let i=0;i<4;i++)for(const method of ['configure','setRate','setCenter','setValue','setPeriod','setShape']){
  const original=f.bank[i][method];f.bank[i][method]=function(...args){events.push([i,method,...args]);return original.apply(this,args);};
 }
 const next=f.context.random.next;f.context.random.next=function(){assert.ok(this===f.context.random);const value=next.call(this);events.push(['rng',value]);return value;};
 f.context.readProfileInt=function(key,value){assert.ok(this===f.context);events.push(['profile',key,value]);return(key-20)*10+10;};
 const setup=f.sound.setup;f.sound.setup=function(data,root){assert.ok(this===f.sound&&data===f.resource.sounds);events.push(['sound',root]);return setup(data,root);};
 f.run();
 assert.deepEqual(events,[[0,'configure',2,0],[1,'configure',2,1],[2,'configure',2,2],[3,'configure',2,3],
  [0,'setRate',3],['rng',3],[0,'setCenter',44],['profile',21,44],[0,'setValue',20],
  [1,'setRate',5],['rng',5],[1,'setCenter',62],['profile',22,62],[1,'setValue',30],
  [2,'setRate',7],['rng',7],[2,'setCenter',15],['profile',23,15],[2,'setValue',40],
  [3,'setRate',9],['rng',4],[3,'setCenter',90],['profile',24,90],[3,'setValue',50],
  [0,'setPeriod',100],[0,'setShape',50],['rng',49],[1,'setValue',99],['sound','GAME']]);
 assert.deepEqual(current(f.bank),[[20,44,3,2,0],[99,62,5,2,1],[40,15,7,2,2],[50,90,9,2,3]]);
 assert.deepEqual(f.sound.table,{root:'GAME\\SOUNDS\\',names:['food.wav']});assert.equal(f.draws,5);
});

test('row words are captured before rate dispatch, later rows stay live, and unused columns are not read',async()=>{
 const f=await fixture([1,0,0,0,0]),defaults=[];
 for(let i=0;i<4;i++){
  const row=[50,10,3];for(const column of [3,4])Object.defineProperty(row,column,{get(){assert.fail('food must not read mode/shape model columns');}});
  f.model.defaultFactors[i]=row;
 }
 const setRate=f.bank[0].setRate;f.bank[0].setRate=function(value){f.model.defaultFactors[0].splice(0,3,99,99,99);f.model.defaultFactors[1].splice(0,3,60,0,20);return setRate.call(this,value);};
 f.context.readProfileInt=(key,value)=>{defaults.push([key,value]);if(key===21)f.model.defaultFactors[2].splice(0,3,22,0,8);return value;};
 f.run();assert.deepEqual(defaults,[[21,58],[22,60],[23,22],[24,60]]);
 assert.deepEqual(f.bank.map(s=>s.rate),[3,20,8,3]);assert.equal(f.bank[0].center,58);
});

test('WORD arithmetic and profile defaults precede independent center/current clamps',async()=>{
 const f=await fixture(),defaults=[],rows=[[32767,1,-1],[-32768,-1,2],[-200,0,3],[300,0,4]],results=[65537,65535,-65535,65536];
 rows.forEach((row,i)=>f.model.defaultFactors[i].set(row));
 f.context.readProfileInt=(key,value)=>{defaults.push(value);return results[key-21];};f.run();
 assert.deepEqual(defaults,[-32768,32767,-200,300]);assert.deepEqual(f.bank.map(s=>s.center),[0,100,0,100]);
 assert.deepEqual(f.bank.map(s=>s.value),[1,50,1,0]);assert.equal(f.bank[0].rate,-1);assert.equal(f.draws,5);
});

test('reinitialization retains actual slider/queue owners and historical fields while replacing the sound table',async()=>{
 const f=await fixture(Array(10).fill(0)),owners=f.bank.slice();f.run();const old=f.sound.table;
 for(let i=0;i<4;i++)Object.assign(f.bank[i],{previous:80+i,deadline:123+i,phase:456+i,shape:70+i});
 Object.assign(f.sound,{count:2,epoch:9,primaryId:7,secondaryId:8,primaryDeadline:71,secondaryDeadline:72});f.shared.epoch=15;f.shared.cache[0].id=23;
 f.model.defaultFactors[0].set([10,0,6]);f.run();
 assert.ok(f.bank.every((s,i)=>s===owners[i]));assert.deepEqual(f.bank.map(s=>[s.previous,s.deadline,s.phase]),[[80,123,456],[81,124,457],[82,125,458],[83,126,459]]);
 assert.deepEqual(f.bank.map(s=>s.shape),[50,71,72,73]);assert.deepEqual(f.bank.map(s=>s.period),[100,undefined,undefined,undefined]);
 assert.ok(f.sound.table!==old);assert.deepEqual([f.sound.count,f.sound.epoch,f.sound.primaryId,f.sound.secondaryId,f.sound.primaryDeadline,f.sound.secondaryDeadline,f.shared.epoch],[2,9,7,8,71,72,15]);
 assert.equal(f.shared.cache[0].id,-1);assert.equal(f.draws,10);
});

test('profile failure retains completed rows and this row center but never reaches tail or sound retirement',async()=>{
 const f=await fixture(),error=Error('profile unavailable');f.sound.setup(names,'OLD');const table=f.sound.table;f.shared.cache[0].id=17;
 f.context.readProfileInt=(key,value)=>{if(key===22)throw error;return 11;};assert.throws(()=>f.run(),e=>e===error);
 assert.equal(f.draws,2);assert.deepEqual(current(f.bank),[[11,65,10,2,0],[50,65,10,2,1],[50,undefined,0,2,2],[50,undefined,0,2,3]]);
 assert.equal(f.bank[0].period,undefined);assert.ok(f.sound.table===table);assert.equal(f.shared.cache[0].id,17);
});

test('RNG failure follows the current row rate store but precedes its center/profile and all later work',async()=>{
 const f=await fixture(),error=Error('third random draw');let calls=0,profiles=0;
 f.context.random.next=()=>{if(++calls===3)throw error;return 0;};f.context.readProfileInt=(key,value)=>{profiles++;return value;};
 assert.throws(()=>f.run(),e=>e===error);assert.equal(calls,3);assert.equal(profiles,2);
 assert.deepEqual([f.bank[2].rate,f.bank[2].center,f.bank[2].value,f.bank[3].rate,f.bank[0].period,f.sound.table],[10,undefined,50,0,undefined,null]);
});

test('actual sound parsing failure occurs only after all bank/profile/RNG effects and keeps its own prefix',async()=>{
 const f=await fixture([0,0,0,0,7]);f.sound.setup(names,'OLD');f.shared.cache[0].id=9;f.sound.count=2;f.sound.epoch=11;
 let reads=0;f.context.readProfileInt=(key,value)=>{reads++;return value;};f.resource.sounds=bytes('bad header\n');
 assert.throws(()=>f.run(),/sound table header/);assert.equal(reads,4);assert.equal(f.draws,5);
 assert.deepEqual([f.bank[0].period,f.bank[0].shape,f.bank[1].value,f.sound.table,f.sound.nameCount,f.shared.cache[0].id,f.sound.count,f.sound.epoch],[100,50,57,null,0,-1,2,11]);
});

test('asynchronous or noninteger profile results fail after center and cannot silently become zero',async()=>{
 for(const result of [Promise.resolve(0),1.5,undefined]){
  const f=await fixture();f.context.readProfileInt=()=>result;
  assert.throws(()=>f.run(),plainError(/profile.*integer|integer.*profile|synchronous.*profile/i));
  assert.deepEqual([f.draws,f.bank[0].center,f.bank[0].value,f.bank[1].rate,f.sound.table],[1,65,50,0,null]);
 }
});

test('asynchronous or noninteger RNG results fail after rate without profile/center coercion',async()=>{
 for(const result of [Promise.resolve(0),1.5,undefined]){
  const f=await fixture();f.context.random.next=()=>result;f.context.readProfileInt=()=>assert.fail('RNG failure precedes profile');
  assert.throws(()=>f.run(),plainError(/random.*integer|RNG.*integer|integer.*random|synchronous.*random/i));
  assert.deepEqual([f.bank[0].rate,f.bank[0].center,f.bank[0].value,f.bank[1].rate,f.sound.table],[10,undefined,50,0,null]);
 }
});

test('missing live providers fail at their actual use without fake profile/audio defaults',async()=>{
 const a=await fixture();delete a.context.readProfileInt;assert.throws(()=>a.run(),plainError(/readProfileInt|profile/i));assert.equal(a.draws,1);assert.equal(a.bank[0].center,65);
 const b=await fixture();delete b.context.random.next;assert.throws(()=>b.run(),plainError(/random|RNG/i));assert.equal(b.bank[0].rate,10);assert.equal(b.bank[0].center,undefined);
 const c=await fixture();delete c.sound.setup;assert.throws(()=>c.run(),plainError(/sound.*setup|setup.*sound/i));assert.equal(c.draws,5);assert.equal(c.bank[0].period,100);assert.equal(c.bank[1].value,50);
});

test('missing required model WORDs fail at the reached row rather than inventing zero defaults',async()=>{
 const f=await fixture();f.model.defaultFactors[1]=[10,0];
 assert.throws(()=>f.run(),plainError(/model|factor|WORD/i));assert.equal(f.draws,1);
 assert.deepEqual([f.bank[0].value,f.bank[1].rate,f.bank[1].center,f.bank[2].mode,f.sound.table],[65,0,undefined,2,null]);
});

test('injected RNG words retain signed AX semantics and the impossible-native IDIV overflow stays explicit',async()=>{
 const a=await fixture([65535,0,0,0,65535]);a.model.defaultFactors[0].set([50,3,9]);a.run();
 assert.equal(a.bank[0].center,55);assert.equal(a.bank[1].value,49,'signed AX is not silently clamped to the native rand range');
 const b=await fixture([-32768]);b.model.defaultFactors[0].set([50,-1,9]);
 b.context.readProfileInt=()=>assert.fail('division overflow precedes profile');
 assert.throws(()=>b.run(),plainError(/IDIV overflow/));
 assert.deepEqual([b.draws,b.bank[0].rate,b.bank[0].center,b.bank[0].value,b.sound.table],[1,9,undefined,50,null]);
});
