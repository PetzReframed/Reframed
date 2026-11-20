//Complete supported1110:12e5 base IDs0..86 and18f9 interpolation, real banks.
//Coefficients:11d8:24ce stride12, WAD SHA2f189e93ef49aafb9b03448cac9c067cb13686652ec998037397890dc5b79f1c.
//No assets, positive0345 dispatch, timers, learning or sound are fabricated.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as states from '../../web/oddballz/states.js';
import {createOddballzScriptFudgers} from '../../web/oddballz/fudger.js';
import {emptyOddballzLnzModel} from '../../web/oddballz/lnz.js';
const MAXIMA=[200,-150,200,-150,50,-150,150,-75,150,-75,-30,25,150,100,100,100,100,50,100,-100,-50,-50,-50,-50,-50,-50,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,0,100,100,0,128,128,0,0,-30,25,-30,25,-8,20,-8,20,-8,20,-8,20,-8,20,-8,20,50];
//Native12e5 selector table expanded through79fa's ascending sparse slots.
const SELECTED=[
 [14],[14],[15],[15],[16],[16],[18],[18],[17],[17],[19,20],[19,20],
 [34],[31],[32],[36],[37],[33],[30],[34],[31],[32],[36],[37],[33],[30],
 [39],[40],[41],[42],[43],[44],[45],[46],[47],[48],[49],[50],[51],[52],[53],[54],[55],[56],
 [57],[58],[59],[60],[61],[62],[63],[64],[65],[66],[67],[68],[69],[70],[71],[72],[73],[74],
 [0],[1],[2],[3],[4],[5],[10],[11],[20],[20],[19],[19],
 [21,22],[21,22],[23,24],[23,24],[25,26],[25,26],[27,28],[27,28],[29],[29],
 [21,22,23,24],[21,22,23,24],[25,26,27,28],
];
function fixture(){
 const banks=createOddballzScriptFudgers(),model=emptyOddballzLnzModel();
 model.scaleBounds={model:[0,500],ball:[0,500]};
 return{banks,sprite:{fudgers:banks},model,localState:0x15,percentages:new Int16Array(179).fill(55)};
}
const apply=(f,...args)=>states.applyOddballzBaseEffect(f.sprite,f.model,f.localState,f.percentages,...args);
function observe(f){
 const events=[];
 for(const [i,bank]of f.banks.entries())for(const method of ['configure','setTarget','setNow']){
  const original=bank[method];bank[method]=function(...args){events.push([method,i,...args]);return original.apply(this,args);};
 }
 return events;
}

test('all87 source coefficients interpolate to captured WORD targets on exactly the native selected banks',()=>{
 const f=fixture(),events=observe(f);assert.equal(MAXIMA.length,87);assert.equal(SELECTED.length,87);
 for(let id=0;id<87;id++)apply(f,id,33,1234,87,6);
 const expected=SELECTED.flatMap((indices,id)=>indices.flatMap(index=>[
  ['configure',index,1234,1,87,6],['setTarget',index,Math.trunc(MAXIMA[id]*33/100)],
 ]));
 assert.deepEqual(events,expected);assert.ok(f.percentages.slice(0,87).every(value=>value===33));
 assert.ok(f.percentages.slice(87).every(value=>value===55));
});

test('percentage receives the raw signedWORD before separate upper/lower clamp stores',()=>{
 for(const [strength,writes,target]of [[65535,[-1,0],0],[65686,[150,100],200],[37,[37],74]]){
  const f=fixture(),events=[];
  f.percentages=new Proxy(Array(179).fill(55),{set(array,key,value){events.push(['percent',Number(key),value]);array[key]=value;return true;}});
  const original=f.banks[14].configure;f.banks[14].configure=function(...args){events.push(['configure',...args]);return original.apply(this,args);};
  apply(f,0,strength,1000,90,0);
  assert.deepEqual(events,[...writes.map(value=>['percent',0,value]),['configure',1000,1,90,0]]);assert.equal(f.banks[14].target,target);
 }
});

test('rateWORD minusone uses only immediate setters and keeps real configuration/one-shot semantics',()=>{
 const f=fixture(),before=f.banks.map(bank=>({...bank})),events=observe(f);
 apply(f,84,50,65535,1,2);
 assert.deepEqual(events,[21,22,23,24].map(index=>['setNow',index,-4]));
 for(const index of [21,22,23,24]){
  const bank=f.banks[index];assert.equal(bank.once,true);assert.equal(bank.mode,0);
  assert.deepEqual([bank.savedSpeed,bank.steps,bank.damping,bank.lookahead],[before[index].savedSpeed,before[index].steps,before[index].damping,before[index].lookahead]);
  assert.equal(bank.update(25),-4);assert.equal(bank.once,false);assert.equal(bank.update(25),25);
 }
});

test('configured rate/damping/lookahead use signedWORD arguments and fixed steps1',()=>{
 const f=fixture(),events=observe(f);apply(f,11,50,66536,65626,65536);
 assert.deepEqual(events,[['configure',19,1000,1,90,0],['setTarget',19,12],['configure',20,1000,1,90,0],['setTarget',20,12]]);
 assert.equal(f.banks[19].maxSpeed,10);assert.equal(f.banks[19].damping,0.9);assert.equal(f.banks[19].lookahead,0);
});

test('the grouped target is captured before the first selected bank changes shared percentages',()=>{
 const f=fixture(),seen=[],original=f.banks[19].setTarget;
 f.banks[19].setTarget=function(value){seen.push([19,value]);f.percentages[10]=100;return original.call(this,value);};
 const other=f.banks[20].setTarget;f.banks[20].setTarget=function(value){seen.push([20,value]);return other.call(this,value);};
 apply(f,10,33,1000,90,0);assert.deepEqual(seen,[[19,-9],[20,-9]]);assert.equal(f.percentages[10],100);
});

test('scale metadata is read after percentage storage and target is captured before configure',()=>{
 const f=fixture(),bounds=f.model.scaleBounds;let reads=0;
 Object.defineProperty(f.model,'scaleBounds',{get(){reads++;assert.equal(f.percentages[8],50);return bounds;}});
 const original=f.banks[17].configure;f.banks[17].configure=function(...args){bounds.ball[0]=400;bounds.ball[1]=410;f.percentages[8]=0;return original.apply(this,args);};
 apply(f,8,50,1000,90,0);assert.ok(reads>0);assert.equal(f.banks[17].target,75);
});

test('scale effects retain lower-first signed bounds and state5c upper-clamp exception, including supplied bounds owner',()=>{
 for(const [state,expected]of [[0x54,-20],[0x5c,75]]){
  const f=fixture();f.localState=state;f.model.scaleBounds.model=[0,80];apply(f,6,50,-1,90,0);assert.equal(f.banks[18].target,expected);
 }
 const f=fixture();f.localState=0x5c;const supplied={model:[120,80],ball:[300,400]};
 apply(f,7,100,-1,90,0,supplied);assert.equal(f.banks[18].target,20);
 apply(f,9,100,-1,90,0,supplied);assert.equal(f.banks[17].target,170);
});

test('a selected-bank failure leaves percentage and earlier banks changed but does not touch later banks',()=>{
 const f=fixture(),failure=Error('bank22 target');for(const bank of f.banks)bank.setTarget(77);
 f.banks[22].setTarget=()=>{throw failure;};
 assert.throws(()=>apply(f,84,50,2500,90,0),error=>error===failure);
 assert.equal(f.percentages[84],50);assert.equal(f.banks[21].target,-4);assert.equal(f.banks[22].target,77);
 assert.equal(f.banks[22].maxSpeed,25);assert.equal(f.banks[23].target,77);assert.equal(f.banks[23].maxSpeed,10);
});

test('base operation has no remap/CatOut/age/RNG gates and does not demand scale metadata for unrelated effects',()=>{
 const f=fixture();f.model=null;
 for(const name of ['random','resolveSprite','being','age'])Object.defineProperty(f.sprite,name,{get(){assert.fail(`direct base operation accessed ${name}`);}});
 apply(f,27,41,1000,90,0);assert.equal(f.banks[40].target,41);assert.equal(f.percentages[27],41);
 assert.throws(()=>apply(f,87,50,1000,90,0),/base|effect/i);
 assert.throws(()=>apply(f,-1,50,1000,90,0),/base|effect/i);
});

test('existing expiry uses raw negative request/clamp order and preserves actual Cat bounds and timer removal',()=>{
 const f=fixture(),cat=states.createOddballzCat(),writes=[];cat.sm.state=0x15;cat.field9273=-1;
 cat.being={sprite:f.sprite,model:f.model};cat.scaleBounds={ball:[300,400],model:[120,200]};
 cat.timedEmotions[0]=7;cat.timedEmotions[1]=20;
 const percentages=new Proxy(Array(179).fill(55),{set(array,key,value){writes.push([Number(key),value]);array[key]=value;return true;}});
 states.expireOddballzBaseEmotion({cat,shapePercentages:percentages,random:{next(){assert.fail('no age RNG for effect7');}}},7);
 assert.deepEqual(writes,[[7,-100],[7,0]]);assert.equal(f.banks[18].target,20);assert.equal(cat.timedEmotions[0],-1);
});
