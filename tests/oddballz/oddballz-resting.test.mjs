import test from 'node:test';
import assert from 'node:assert/strict';
import {createOddballzCat,setOddballzGlobal,tickOddballzCat} from '../../web/oddballz/states.js';
import {createOddballzCatSliderBank} from '../../web/oddballz/cat-sliders.js';
import {createOddballzSlider} from '../../web/oddballz/slider.js';
import {createOddballzScriptFudgers} from '../../web/oddballz/fudger.js';
import {createOddballzScriptSprite} from '../../web/oddballz/script.js';

function fixture(draws){
 const cat=createOddballzCat(),sprite=createOddballzScriptSprite({next:()=>0});
 const row={start:sprite.any,end:sprite.any,count:1,offset:0};
 sprite.library={actions:Array(420).fill(row),pool:[4,30000,0,30064,6,30000,10,11,12,30064]};
 // After an actionDone, alignment consumes the first frame of its successor.
 // Keep observable frames in the short rest and wakeup actions after alignment.
 for(const action of [0xb4,0xb5])sprite.library.actions[action]={...row,offset:4};
 sprite.fudgers=createOddballzScriptFudgers();cat.sliders=createOddballzCatSliderBank(()=>0);
 cat.rect={left:40,top:40,right:60,bottom:60};cat.middle={x:50,y:50};
 cat.being={sprite,scriptBounds:cat.rect,body:{state:new Int16Array(0x5cc),ballCount:67,defaultGlue:0,endOfUpdate(){},alignedFrame(){}}};
 const food=Array.from({length:3},()=>({sliders:[null,createOddballzSlider(()=>0)]}));
 food.forEach(owner=>owner.sliders[1].setValue(75));
 const w={cat,stage:{width:100,height:100},retail:true,shell:{leftDouble:[0],left:[0],right:[0]},debugWord:0,
  random:{next(){assert.ok(draws.length,'unexpected state RNG draw');return draws.shift();}},
  resolveSprite(type){return type===8?cat:food[type-9];},cursorGo(){},afterScript(){}};
 return {w,cat,sprite,food,tick:()=>tickOddballzCat(w)};
}

test('retained petting enters sleep, subtracts from each Grub and wakes into idle',()=>{
 const draws=[49,0],{w,cat,sprite,food,tick}=fixture(draws);
 cat.field9455=1;setOddballzGlobal(w,8);
 assert.deepEqual([cat.gs.state,cat.sm.state,sprite.history[0],cat.field93e7],[8,30,0xd5,1]);
 assert.deepEqual([cat.field9737,cat.field9739,cat.field973b,cat.field973d],[15,15,15,0]);
 assert.deepEqual(food.map(owner=>owner.sliders[1].value),[25,25,25]);
 tick();assert.deepEqual([cat.sm.state,sprite.history[0]],[31,0xb5]);
 for(let i=0;i<4&&cat.gs.state===8;i++)tick();
 assert.equal(cat.gs.state,5);assert.equal(cat.field9455,1);
 assert.deepEqual(sprite.fudgers.slice(6,10).map(bank=>bank.target),[20,20,0,0]);assert.deepEqual(draws,[]);
});

test('resting without retained contact proceeds from tired through short rest and updates its own slider',()=>{
 const draws=[0,100,0],{w,cat,sprite,tick}=fixture(draws);
 setOddballzGlobal(w,8);assert.deepEqual([cat.sm.state,sprite.history[0]],[28,0xb3]);
 tick();assert.deepEqual([cat.sm.state,sprite.history[0],cat.field93e7],[29,0xb4,1]);
 cat.field93e7=101;const before=cat.sliders[1].value;
 tick();assert.deepEqual([cat.field93e7,cat.sliders[1].value],[0,before+1]);
 for(let i=0;i<5&&draws.length===2;i++)tick();
 assert.deepEqual([cat.sm.state,sprite.history[0],draws.length],[29,0xb4,1]);
 for(let i=0;i<5&&cat.sm.state===29;i++)tick();
 assert.deepEqual([cat.sm.state,sprite.history[0]],[31,0xb5]);assert.deepEqual(draws,[]);
});

test('resting sleep repeats the alternate action after 25 ticks without disturbing the Grubs',()=>{
 const draws=[50,99,9],{w,cat,sprite,food,tick}=fixture(draws);
 cat.field9455=1;setOddballzGlobal(w,8);cat.field93e7=25;cat.sliders[1].setValue(8);
 tick();assert.deepEqual([cat.sm.state,sprite.history[0],cat.field93e7],[30,0x199,26]);
 assert.deepEqual(food.map(owner=>owner.sliders[1].value),[75,75,75]);assert.deepEqual(draws,[]);
});

test('resting redirects nonretail entry and an offstage sleeper to idle before playing any action',()=>{
 for(const retail of [false,true]){
  const {w,cat,sprite,food}=fixture([]);w.retail=retail;
  cat.field9455=1;cat.middle.x=-1;
  setOddballzGlobal(w,8);
  assert.deepEqual([cat.gs.state,cat.sm.state,sprite.updates],[5,21,0]);
  assert.deepEqual(food.map(owner=>owner.sliders[1].value),[75,75,75]);
  assert.deepEqual(sprite.fudgers.slice(6,10).map(bank=>bank.target),[20,20,0,0]);
 }
});
