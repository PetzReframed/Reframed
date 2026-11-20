import test from 'node:test';
import assert from 'node:assert/strict';
import {reactToOddballzFoodTarget} from '../../web/oddballz/food-targets.js';
import {createOddballzScriptSprite,ODDBALLZ_OPCODES as OP,pushOddballzScript} from '../../web/oddballz/script.js';

function fixture(distance,roll=49){
 const sprite=createOddballzScriptSprite({next:()=>0}),body={ballCount:67,defaultGlue:0};
 pushOddballzScript(sprite,[OP.actionDone],body);
 // The emotion layer is occupied; ordinary emotions 6 and 39 leave it alone.
 sprite.layers[0].words[0]=7;sprite.layers[0].top=1;
 const cat={sm:{state:24},gs:{state:8},middle:{x:0,y:0},targetType:5,field917f:0,field9225:9,field93e5:0,
  baseSize:{width:120,height:70},sliders:Array.from({length:15},()=>({value:0})),being:{sprite,body,model:{extraSounds:0}}};
 cat.sliders[0].value=60;
 const food={field7f71:7,middle:{x:distance,y:0}},globals=[];
 let draws=0;
 const w={cat,retail:true,random:{next(){draws++;return roll;}},resolveSprite(type){assert.equal(type,9);return food;}};
 function react(){
  reactToOddballzFoodTarget(w,9,next=>{
   assert.equal(cat.targetType,9);
   assert.equal(cat.field917f,0);
   assert.ok(sprite.levels[0].top>1,'the Cat clears its script before entering the reaction');
   globals.push(next);
  });
 }
 return {cat,food,w,globals,react,get draws(){return draws;}};
}

test('poison flavor bypasses trait rolls and sets the food latch after entering global 15',()=>{
 const f=fixture(400);f.food.field7f71=9;f.react();
 assert.deepEqual(f.globals,[15]);assert.equal(f.draws,1);assert.equal(f.cat.field917f,1);
});

test('ordinary food distance accepts 199 and includes 200 in the distant no-reaction branch',()=>{
 for(const [distance,next] of [[199,1],[200,0],[65536+199,1]]){
  const f=fixture(distance);f.react();assert.deepEqual(f.globals,next?[next]:[]);
  assert.equal(f.cat.field917f,Number(Boolean(next)));assert.equal(f.cat.targetType,next?9:5);
 }
});

test('sleep and size gates run after trait sampling, while retail curiosity can choose global 10',()=>{
 const sleeping=fixture(99);sleeping.cat.sm.state=30;sleeping.react();
 assert.deepEqual(sleeping.globals,[]);assert.ok(sleeping.draws>4);
 const small=fixture(200);small.cat.baseSize.width=99;small.react();assert.deepEqual(small.globals,[17]);
 for(const retail of [true,false]){
  const f=fixture(200,21);f.cat.sliders[5].value=60;f.w.retail=retail;f.react();
  assert.deepEqual(f.globals,[retail?10:1]);
 }
});

test('distant food enters global 9 before global 15 when slider 0 is below ten',()=>{
 for(const [value,retail,next,mode] of [[5,true,9,5],[5,false,9,1],[20,true,15,undefined]]){
  const f=fixture(200);f.w.retail=retail;f.cat.sliders[0].value=value;f.react();
  assert.deepEqual(f.globals,[next]);assert.equal(f.cat.field94c7,mode);
 }
});
