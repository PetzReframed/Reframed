import test from 'node:test';
import assert from 'node:assert/strict';
import {updateOddballzPeriodicCat,updateOddballzPeriodicLayer} from '../../web/oddballz/cat-periodic.js';
import {createOddballzCat} from '../../web/oddballz/states.js';
import {createOddballzCatSliderBank} from '../../web/oddballz/cat-sliders.js';
import {initializeOddballzCatSchedules} from '../../web/oddballz/cat-calendar.js';
import {emptyOddballzLnzModel} from '../../web/oddballz/lnz.js';
import {createOddballzScriptSprite,ODDBALLZ_OPCODES as op,playOddballzLayeredAction} from '../../web/oddballz/script.js';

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

function layerStage({draws,global=5,local=21,fullness=50,headTilt=0,retail=true}){
 const used=[],sprite=createOddballzScriptSprite({next:()=>0});
 sprite.library={actions:Array(702).fill({offset:0,count:1}),pool:[4,op.startPos,12,op.endPos]};
 sprite.random={next(){assert.ok(draws.length,'an unexpected shared random draw');const value=draws.shift();used.push(value);return value;}};
 const body={state:new Int16Array(0x5cc)};
 body.state[0x18]=headTilt;
 const cat={field946b:0,gs:{state:global},sm:{state:local},sliders:{4:{value:fullness}},being:{sprite,body}};
 return {w:{cat,random:sprite.random,retail},cat,sprite,body,used};
}

test('the periodic Cat layer timer schedules retail overlays and counts down without another draw',()=>{
 for(let selection=0;selection<4;selection++){
  const {w,cat,sprite,used}=layerStage({draws:[24,selection,199]});
  updateOddballzPeriodicLayer(w);
  assert.deepEqual([cat.field946b,sprite.layerAction[2],sprite.layerRepeat[2],sprite.layerFirst[2],sprite.tableIndex],
   [259,667+selection,1,12,1]);
  assert.deepEqual(used,[24,selection,199]);
  updateOddballzPeriodicLayer(w);
  assert.equal(cat.field946b,258);
  assert.deepEqual(used,[24,selection,199]);
 }
});

test('the periodic Cat layer timer preserves an unread overlay and rearms',()=>{
 const {w,cat,sprite,body,used}=layerStage({draws:[17],local:35,fullness:100});
 playOddballzLayeredAction(sprite,701,0,2,2,body);
 const layer=sprite.layers[2];
 updateOddballzPeriodicLayer(w);
 assert.deepEqual([cat.field946b,sprite.layerAction[2],sprite.layerRepeat[2],layer.pos,sprite.tableIndex],[77,701,2,0,0]);
 assert.deepEqual(used,[17]);
});

test('the periodic Cat layer timer applies fullness, pose and Starter Kit gates in native order',()=>{
 for(const [settings,draws,action] of [
  [{local:30,fullness:99},[9,6],701],
  [{fullness:99},[25,9,6],701],
  [{fullness:98},[25,6],-1],
  [{global:7},[25,6],415],
  [{global:9},[25,6],415],
  [{global:13},[25,6],415],
  [{local:14},[25,6],415],
  [{local:35},[25,6],415],
  [{local:35,headTilt:1},[25,6],-1],
  [{local:35,fullness:99,retail:false},[24,9,6],415],
 ]){
  const {w,cat,sprite,used}=layerStage({...settings,draws:[...draws]});
  updateOddballzPeriodicLayer(w);
  assert.deepEqual([sprite.layerAction[2],cat.field946b],[action,66],JSON.stringify(settings));
  assert.deepEqual(used,draws);
 }
});
