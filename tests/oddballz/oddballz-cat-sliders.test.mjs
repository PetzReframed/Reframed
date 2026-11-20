//Cat07fa/1a22 slider portion and28a9's ordered15 updates. No world, file,
//calendar, audio or pointer owner is fabricated by these tiny fixtures.
import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyOddballzLnzModel} from '../../web/oddballz/lnz.js';
import * as reinforcement from '../../web/oddballz/cat-reinforcement.js';
import {createOddballzCat} from '../../web/oddballz/states.js';
const api=()=>import('../../web/oddballz/cat-sliders.js');
const context=(overrides={})=>({random:{next:()=>0},date:[17,11,126],tray:-1,slot:-1,retail:true,
 readProfileInt:()=>assert.fail('unexpected profile read'),writeProfileInt:()=>assert.fail('unexpected profile write'),
 onInvalidProfileSlot:()=>assert.fail('unexpected invalid-slot diagnostic'),...overrides});
const noClock=()=>assert.fail('unexpected clock read');
const values=bank=>bank.map(s=>s.value);

test('Cat startup hunger consumes the away flag once and separates the closed Shelf from the open Shelf',async()=>{
 const {createOddballzCatSliderBank,applyOddballzStartupHunger}=await api();
 function scenario(open,retail,rolls){
  const sliders=createOddballzCatSliderBank(noClock);
  sliders.forEach((slider,id)=>{slider.configure(1,id);slider.setValue(10+id);});
  const cat={sliders,awayOverTwoDays:1},shelf={field7f73:open};
  const random={next(){assert.ok(rolls.length,'unexpected startup draw');return rolls.shift();}};
  const run=()=>applyOddballzStartupHunger(cat,()=>shelf,retail,random);
  return {cat,sliders,run};
 }
 const closed=scenario(0,true,[]);
 assert.equal(closed.run(),3);
 assert.deepEqual(values(closed.sliders).slice(0,10),[100,11,100,100,5,15,16,17,18,0]);
 assert.equal(closed.cat.awayOverTwoDays,0);
 assert.equal(closed.run(),28);
 for(const [retail,rolls] of [[false,[]],[true,[79]]]){
  const opened=scenario(1,retail,rolls);
  assert.equal(opened.run(),28);
  assert.equal(opened.cat.awayOverTwoDays,0);
  assert.deepEqual(values(opened.sliders).slice(0,10),[10,50,12,13,14,15,0,17,0,19]);
  assert.deepEqual(rolls,[]);
  assert.equal(opened.run(),28);
 }
 const rolls=[80,17],rare=scenario(1,true,rolls);
 rare.sliders[0].setValue(73);rare.sliders[6].setCenter(5);
 assert.equal(rare.run(),28);
 assert.deepEqual([rare.sliders[1].value,rare.sliders[6].value,rare.sliders[8].value],[73,5,0]);
 assert.deepEqual(rolls,[]);
});

test('Cat bank constructor creates15 independent raw sliders without clock or setup effects',async()=>{
 const {createOddballzCatSliderBank:create}=await api(),a=create(noClock),b=create(noClock);
 assert.equal(a.length,15);assert.equal(new Set(a).size,15);
 for(let i=0;i<15;i++){
  assert.notEqual(a[i],b[i]);assert.deepEqual([a[i].value,a[i].previous,a[i].mode,a[i].rate,a[i].deadline,a[i].phase],[50,50,0,0,0,0]);
  assert.equal(a[i].id,undefined);assert.equal(a[i].period,undefined);assert.equal(a[i].center,undefined);
 }
 a[2].setValue(9);assert.equal(a[3].value,50);assert.equal(b[2].value,50);
});

test('fresh Cat setup uses12 live jitter draws and retains hidden age before date increment',async()=>{
 const {createOddballzCatSliderBank:create,initializeOddballzCatSliderBank:init}=await api(),bank=create(noClock),model=emptyOddballzLnzModel();let draws=0;
 const result=init(bank,model,context({random:{next(){draws++;return 0;}}}));
 assert.equal(draws,12);assert.deepEqual(result,{dateChanged:1,awayOverTwoDays:1,lastAge:56});
 assert.deepEqual(values(bank),[65,100,65,65,50,65,65,65,65,50,65,65,0,0,56]);
 assert.deepEqual(bank.map(s=>s.mode),Array(15).fill(1));assert.deepEqual(bank.map(s=>s.id),Array.from({length:15},(_,i)=>i));
 for(let i=0;i<12;i++)assert.deepEqual([bank[i].center,bank[i].rate],[65,10]);
});

test('selected same-date setup consumes jitter before saved values and writes dates after age',async()=>{
 const {createOddballzCatSliderBank:create,initializeOddballzCatSliderBank:init}=await api(),bank=create(noClock),events=[];
 const ctx=context({tray:2,slot:3,random:{next(){events.push(['rand']);return 0;}},
  readProfileInt(id,fallback,tray,slot){events.push(['read',id,fallback,tray,slot]);return id>=55?[17,11,126][id-55]:id===20?2:20+id-6;},
  writeProfileInt(...args){events.push(['write',...args]);}});
 const result=init(bank,emptyOddballzLnzModel(),ctx);
 assert.deepEqual(result,{dateChanged:0,awayOverTwoDays:0,lastAge:2});
 assert.deepEqual(values(bank),[20,100,22,23,50,25,26,27,28,50,30,31,0,0,2]);
 assert.deepEqual(events,[...[55,56,57].map(id=>['read',id,0,2,3]),
  ...Array.from({length:12},(_,i)=>[['rand'],['read',i+6,65,2,3]]).flat(),['read',20,0,2,3],
  ['write',55,17,2,3],['write',56,11,2,3],['write',57,126,2,3]]);
});

test('changed date skips saved ordinary values but reads age and clamps its positive increment',async()=>{
 const {createOddballzCatSliderBank:create,initializeOddballzCatSliderBank:init}=await api(),bank=create(noClock),reads=[],writes=[];
 const result=init(bank,emptyOddballzLnzModel(),context({tray:0,slot:0,
  readProfileInt(id,fallback){reads.push([id,fallback]);return id>=55?[16,11,126][id-55]:98;},writeProfileInt(...args){writes.push(args);}}));
 assert.deepEqual(reads,[[55,0],[56,0],[57,0],[20,0]]);assert.equal(writes.length,3);
 assert.deepEqual(result,{dateChanged:1,awayOverTwoDays:0,lastAge:100});assert.equal(bank[0].value,65);
});

test('mode3/4 rows use period and shape without jitter while nonpositive spreads skip RNG',async()=>{
 const {createOddballzCatSliderBank:create,initializeOddballzCatSliderBank:init}=await api(),model=emptyOddballzLnzModel(),events=[];let bank;
 bank=create(()=>{events.push(['clock',bank[0].mode,bank[0].period,bank[0].shape,bank[0].value,bank[0].phase]);return 7;});
 model.defaultFactors[0].set([50,999,2,3,50]);model.defaultFactors[1].set([70,999,2,4,25]);
 model.defaultFactors[2].set([40,-3,8,2,9]);model.defaultFactors[3].set([41,0,9,1,9]);
 init(bank,model,context({random:{next(){events.push(['rand']);return 0;}}}));
 assert.deepEqual(events,[['clock',3,2,50,50,0],...Array.from({length:8},()=>['rand'])]);
 assert.deepEqual([bank[0].value,bank[0].phase,bank[0].center,bank[0].rate],[50,-7,undefined,0]);
 assert.deepEqual([bank[1].value,bank[1].period,bank[1].shape,bank[1].phase],[100,2,25,0]);
 assert.deepEqual([bank[2].value,bank[2].center,bank[2].rate,bank[3].value],[43,43,8,41]);
});

test('reload preserves every bank identity and historical fields not overwritten by setters',async()=>{
 const {createOddballzCatSliderBank:create,initializeOddballzCatSliderBank:init}=await api(),bank=create(noClock),original=[...bank],model=emptyOddballzLnzModel();
 init(bank,model,context());for(const s of bank){s.phase=123;s.deadline=456;s.previous=7;s.period=89;s.shape=23;}
 model.defaultFactors[0].set([70,0,8,1,4]);model.locomoteTypes=[-1,101];
 const result=init(bank,model,context({retail:false}));
 assert.equal(result.lastAge,62);assert.equal(bank[0].value,70);assert.equal(bank[6].value,0);
 assert.deepEqual([bank[12].value,bank[13].value],[0,100]);
 for(let i=0;i<15;i++){assert.equal(bank[i],original[i]);assert.deepEqual([bank[i].phase,bank[i].deadline,bank[i].previous,bank[i].period,bank[i].shape],[123,456,7,89,23]);}
});

test('date day-plus-two wraps as signed WORD and does not use calendar elapsed days',async()=>{
 const {createOddballzCatSliderBank:create,initializeOddballzCatSliderBank:init}=await api();
 for(const [date,saved,away]of [[[0,1,126],[32767,1,126],1],[[-32768,1,126],[32767,1,126],0],[[1,2,126],[31,1,126],0]]){
  const bank=create(noClock),result=init(bank,emptyOddballzLnzModel(),context({date,tray:0,slot:0,
   readProfileInt:id=>id>=55?saved[id-55]:0,writeProfileInt(){}}));
  assert.deepEqual(result,{dateChanged:1,awayOverTwoDays:away,lastAge:0});
 }
});

test('caller minus-one gates and helper nonnegative gates stay distinct for mixed slots',async()=>{
 const {createOddballzCatSliderBank:create,initializeOddballzCatSliderBank:init}=await api();
 for(const [tray,slot,age,diagnostics]of [[-1,0,50,0],[0,-1,50,0],[-2,0,0,3],[0,-2,0,3]]){
  let count=0;const bank=create(noClock),result=init(bank,emptyOddballzLnzModel(),context({date:[0,0,0],tray,slot,onInvalidProfileSlot(){count++;}}));
  assert.deepEqual(result,{dateChanged:0,awayOverTwoDays:0,lastAge:age});assert.equal(count,diagnostics);
  assert.equal(bank[0].value,65);
 }
});

test('invalid-slot diagnostic failure preserves the already applied age and preceding setup',async()=>{
 const {createOddballzCatSliderBank:create,initializeOddballzCatSliderBank:init}=await api(),bank=create(noClock),failure=Error('native diagnostic boundary');
 assert.throws(()=>init(bank,emptyOddballzLnzModel(),context({date:[0,0,0],tray:-2,slot:0,onInvalidProfileSlot(){throw failure;}})),error=>error===failure);
 assert.equal(bank[14].value,0);assert.equal(bank[1].value,65,'final forced100 has not run');assert.equal(bank[12].mode,1);
});

test('ordered Cat updates use all15 real mode2 controllers with two native clock reads apiece',async()=>{
 const {createOddballzCatSliderBank:create,updateOddballzCatSliderBank:update}=await api(),seen=[];let bank;
 bank=create(()=>{seen.push(values(bank));return 1;});for(let i=0;i<15;i++){bank[i].configure(2,i);bank[i].setCenter(60);bank[i].setRate(1);}
 update(bank);assert.equal(seen.length,30);
 for(let i=0;i<15;i++){
  assert.deepEqual(seen[2*i],Array.from({length:15},(_,j)=>j<i?51:50));
  assert.deepEqual(seen[2*i+1],Array.from({length:15},(_,j)=>j<=i?51:50));
 }
 assert.deepEqual(values(bank),Array(15).fill(51));assert.deepEqual(bank.map(s=>s.deadline),Array(15).fill(61));
});

test('ordered Cat update failure keeps earlier updates and never advances later owners',async()=>{
 const {createOddballzCatSliderBank:create,updateOddballzCatSliderBank:update}=await api();let calls=0;
 const failure=Error('clock failure'),bank=create(()=>{if(++calls===5)throw failure;return 1;});
 for(let i=0;i<15;i++){bank[i].configure(2,i);bank[i].setCenter(60);bank[i].setRate(1);}
 assert.throws(()=>update(bank),error=>error===failure);assert.equal(calls,5);
 assert.deepEqual(values(bank),[51,51,...Array(13).fill(50)]);
});

test('Cat update keeps the native15-owner bound when a clock callback appends an owner',async()=>{
 const {createOddballzCatSliderBank:create,updateOddballzCatSliderBank:update}=await api();let calls=0,bank;
 const extra=create(()=>{assert.fail('appended owner must remain untouched');})[0];
 extra.configure(2,15);extra.setCenter(60);extra.setRate(1);
 bank=create(()=>{if(++calls===1)bank.push(extra);return 1;});
 for(let i=0;i<15;i++){bank[i].configure(2,i);bank[i].setCenter(60);bank[i].setRate(1);}
 update(bank);assert.equal(calls,30);assert.equal(bank.length,16);assert.equal(bank[15],extra);
 assert.deepEqual(values(bank),[...Array(15).fill(51),50]);
 assert.deepEqual([extra.previous,extra.deadline],[50,0]);
});
test('periodic Cat reinforcement applies the native inverse modes directly to sliders zero, two and three',async()=>{
 const {createOddballzCatSliderBank}=await api();
 for(const [mode,expected] of [[3,[100,16,65]],[4,[80,0,35]]]){
  const cat=createOddballzCat();cat.sliders=createOddballzCatSliderBank(noClock);
  cat.learningCooldown=20;cat.field9295=11;
  [95,1,50].forEach((v,i)=>cat.sliders[[0,2,3][i]].setValue(v));
  const writes=[];
  for(const id of [0,2,3]){
   const slider=cat.sliders[id],add=slider.add;
   slider.add=function(amount){writes.push([id,amount]);add.call(this,amount);};
  }
  reinforcement.reinforceOddballzCat(cat,mode);
  assert.deepEqual(writes,[0,2,3].map(id=>[id,mode===3?15:-15]));
  assert.deepEqual([0,2,3].map(id=>cat.sliders[id].value),expected);
  assert.deepEqual([cat.sliders[5].value,cat.sliders[7].value,cat.sliders[11].value,cat.field9295],[50,50,50,11]);
 }
});

test('bite reinforcement mode 5 applies fifteen toward each trait side without consuming a learned response',async()=>{
 const {createOddballzCatSliderBank}=await api(),cat=createOddballzCat(),order=[];
 cat.sliders=createOddballzCatSliderBank(noClock);cat.learningCooldown=20;cat.field9295=11;
 for(const [id,center] of [[0,49],[2,50],[3,51]]){
  const slider=cat.sliders[id],add=slider.add;
  slider.setCenter(center);
  slider.add=function(amount){order.push([id,amount]);add.call(this,amount);};
 }
 reinforcement.reinforceOddballzCat(cat,5);
 assert.deepEqual(order,[[0,-15],[2,15],[3,15]]);
 assert.deepEqual([0,2,3,5,7,11].map(i=>cat.sliders[i].value),[35,65,65,50,50,50]);
 assert.equal(cat.field9295,11);
});

test('negative reinforcement penalizes the active learned response once and adjusts all seven sliders in order',async()=>{
 const {createOddballzCatSliderBank}=await api();
 const cat=createOddballzCat(),events=[];
 cat.sliders=createOddballzCatSliderBank(noClock);
 cat.being={model:{learningRate:8}};cat.field921f=30;
 cat.learningPacket=[17,74,92,0,0,0,280];
 Object.assign(cat,{field9737:1,field9739:2,field973b:3,field973d:4});
 for(const [id,center] of [[0,49],[2,50],[3,51],[5,40],[1,50],[7,50],[11,50]]){
  const slider=cat.sliders[id],add=slider.add;slider.setCenter(center);
  slider.add=function(value){events.push([id,value]);add.call(this,value);};
 }
 const world={resolveSprite(type){assert.equal(type,30);return {showTip:id=>events.push(['tip',id])};},
  brain:{weakenResponse(packet,rate,tricks){events.push(['weaken',...packet.slice(0,3),rate,tricks]);}}};
 reinforcement.reinforceOddballzCat(cat,2,world);
 const sliders=[[0,1],[2,-2],[3,-3],[5,4],[7,15],[11,-15]];
 assert.deepEqual(events,[[1,-15],['tip',9060],['weaken',17,74,92,8,30],...sliders]);
 assert.equal(cat.field9295,-1);
 events.length=0;reinforcement.reinforceOddballzCat(cat,2,world);
 assert.deepEqual(events,[[1,-15],...sliders]);
});

test('periodic Cat reinforcement selects the original slider nine and four boundaries',async()=>{
 const {createOddballzCatSliderBank}=await api();
 for(const [nine,four,expected] of [[9,0,65],[10,100,50],[75,100,50],[76,49,50],[76,50,35]]){
  const cat=createOddballzCat();cat.sliders=createOddballzCatSliderBank(noClock);
  cat.sliders[9].setValue(nine);cat.sliders[4].setValue(four);
  const reads=[];
  for(const i of [4,9])Object.defineProperty(cat.sliders[i],'value',{get(){reads.push(i);return i===4?four:nine;}});
  reinforcement.applyOddballzPeriodicReinforcement(cat);
  assert.deepEqual(reads,nine<10?[9]:nine<=75?[9,9]:[9,9,4]);
  assert.deepEqual([0,2,3].map(id=>cat.sliders[id].value),Array(3).fill(expected));
 }
});
