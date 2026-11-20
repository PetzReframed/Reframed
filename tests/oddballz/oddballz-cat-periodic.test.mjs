import test from 'node:test';
import assert from 'node:assert/strict';
import {updateOddballzPeriodicCat} from '../../web/oddballz/cat-periodic.js';
import {createOddballzCat} from '../../web/oddballz/states.js';
import {createOddballzCatSliderBank} from '../../web/oddballz/cat-sliders.js';
import {initializeOddballzCatSchedules} from '../../web/oddballz/cat-calendar.js';
import {emptyOddballzLnzModel} from '../../web/oddballz/lnz.js';

function stage(){
 const cat=createOddballzCat(),snow={field7fc5:3},light={field7f73:1},lookups=[];
 Object.assign(cat,{field9199:129,field920f:84,field920d:-1,field9455:1,
  sliders:createOddballzCatSliderBank(()=>0),being:{model:emptyOddballzLnzModel()}});
 initializeOddballzCatSchedules(cat);
 const w={cat,retail:true,debugWord:0,resolveSprite(id){
  lookups.push(id);
  if(id===29)return snow;
  assert.equal(id,26);return light;
 }};
 return {cat,w,snow,lookups};
}

test('positive periodic ticks maintain Snow at multiples of 84 before decrementing',()=>{
 const {cat,w,snow,lookups}=stage();
 updateOddballzPeriodicCat(w);
 assert.deepEqual([cat.field920f,snow.field7fc5,cat.field9455],[83,2,1]);
 assert.deepEqual(lookups,[29,29]);lookups.length=0;
 updateOddballzPeriodicCat(w);
 assert.equal(cat.field920f,82);assert.deepEqual(lookups,[]);
 cat.field920f=84;snow.field7fc5=0;updateOddballzPeriodicCat(w);
 assert.deepEqual(lookups,[29]);assert.equal(snow.field7fc5,0);
});

test('a due retail tick reads both play predicates and clears contact after reinforcement',()=>{
 const {cat,w,snow,lookups}=stage();cat.field920f=0;
 const values=cat.sliders;
 for(const index of [0,2,3])values[index].setValue(40);
 values[9].setValue(5);values[11].setValue(30);
 const reads=[];
 cat.sliders=new Proxy(values,{get(bank,key){reads.push(Number(key));return bank[key];}});
 updateOddballzPeriodicCat(w);
 assert.deepEqual(reads.slice(0,5),[11,1,11,1,9]);
 assert.deepEqual([values[0].value,values[2].value,values[3].value],[55,55,55]);
 assert.deepEqual([cat.field920f,cat.field9455,snow.field7fc5],[280,0,2]);
 assert.deepEqual(lookups,[29,29,26]);
});
