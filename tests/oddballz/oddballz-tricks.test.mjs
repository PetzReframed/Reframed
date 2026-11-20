import test from 'node:test';
import assert from 'node:assert/strict';
import {createOddballzScriptSprite,ODDBALLZ_OPCODES as OP,pushOddballzScript} from '../../web/oddballz/script.js';
import {createOddballzScriptFudgers} from '../../web/oddballz/fudger.js';
import {createOddballzBrain} from '../../web/oddballz/brain.js';
import {stepOddballzTrick} from '../../web/oddballz/tricks.js';
import {groupedCatPredicate} from '../../web/oddballz/states.js';

test('food response predicate 22 reads only liveliness and uses a strict threshold',()=>{
 for(const [value,expected] of [[9,1],[10,0]]){
  const w={cat:{sliders:[{value}]}};
  assert.equal(groupedCatPredicate(w,22),expected);
 }
});

test('Grub predicates 17, 18, 20 and 21 run the shared decision and consume its draws on each query',()=>{
 // 10b8:05a8..0928 evaluates every slot in this switch arm before returning
 // the requested slot. A split pair of traits can satisfy both 17 and 18.
 for(const [lively,trait2,trait3,trait5,fear,expected,draws] of [
  [49,49,49,49,49,[1,0,0,0],3],
  [49,49,50,50,49,[1,1,0,1],3],
  [49,50,50,49,49,[0,1,0,0],2],
  [50,49,50,50,49,[0,0,0,1],3],
  [50,50,50,50,50,[0,0,1,1],2],
 ]){
  const sliders=Array.from({length:15},()=>({value:0}));
  for(const [index,value] of [[0,lively],[2,trait2],[3,trait3],[5,trait5],[7,fear]])sliders[index].value=value;
  let calls=0;
  const w={cat:{sliders,gs:{state:5},sm:{state:21},field93e5:0},random:{next(){calls++;return 100;}}};
  for(const [i,selector] of [17,18,20,21].entries()){
   const before=calls;
   assert.equal(groupedCatPredicate(w,selector),expected[i]);
   assert.equal(calls-before,draws);
  }
 }
});

function fixture(type=9){
 const sprite=createOddballzScriptSprite({next:()=>0});
 sprite.fudgers=createOddballzScriptFudgers();sprite.trace=[];sprite.table.fill(1);sprite.tableIndex=0;
 const row={count:2,start:1,end:1,glue:0,offset:0};
 sprite.library={actions:Array(1000).fill(row),pool:[4,OP.startPos,31,OP.endPos,4,OP.startPos,32,OP.endPos]};
 sprite.any=0;sprite.planned=sprite.current=1;
 const body={state:new Int16Array(0x5cc),ballCount:67,defaultGlue:0,stage:{width:640,height:480},
  lookPoint:()=>({x:0,y:0}),endOfUpdate(){}};
 const event=25+5*(type-9),response=252+3*(type-9),model={field7881:0,learningRate:5};
 const cat={targetType:type,field9225:11,field9273:response,field921f:5,responsePacket:[type,event,response],
  middle:{x:20,y:30},being:{sprite,body,model}};
 const food={field7f71:7,middle:{x:320,y:30}},log=[],rolls=[];
 const events=new Uint8Array(3960),rowView=new DataView(events.buffer,event*20,20);
 rowView.setInt16(2,response,true);rowView.setInt16(4,30,true);
 const w={cat,random:{next(){assert.ok(rolls.length);return rolls.shift();}},
  brain:createOddballzBrain({events,responses:new Uint8Array(716),groups:new Uint8Array(600)},{next:assert.fail}),
  afterScript(){log.push('published');},resolveSprite(id){log.push(['resolve',id]);return id===30?{showTip(n){log.push(['tip',n]);}}:food;}};
 const hooks={ageResistance:()=>50,changeGlobal:n=>log.push(['global',n]),changeLocal:n=>log.push(['local',n]),
  resetControllers:banks=>{assert.equal(banks,sprite.fudgers);log.push('reset');},
  positionClass:(_,n)=>{assert.equal(n,8);log.push('position');return 1;},
  queueEvent:(_,id)=>log.push(['event',id])};
 return {cat,body,model,sprite,w,hooks,food,log,rolls,step:(enter=0,leave=0)=>stepOddballzTrick(w,enter,leave,hooks),
  weight:()=>new DataView(w.brain.events.buffer).getInt16(event*20+4,true)};
}

test('a matching Grub queues action 935 with the age variant and exits the trick before stepping',()=>{
 for(const [roll,variant] of [[49,0],[50,1]]){
  const f=fixture();f.cat.field9225=f.food.field7f71;f.rolls.push(roll);f.step(1);
  assert.deepEqual(f.log,[['resolve',9],['resolve',9],['global',5]]);
  assert.ok(f.sprite.trace.some(([verb,id,v])=>verb==='play'&&id===935&&v===variant));
  assert.equal(f.sprite.updates,0);assert.equal(f.sprite.lookSprite,f.food);
 }
});
test('local 99 plays the selected trick and shows the retail Grub training hint before the first script step',()=>{
 const f=fixture();f.step(1);
 assert.deepEqual(f.log,[['resolve',9],['resolve',9],['resolve',30],['tip',9063],'published']);
 assert.equal(f.body.state[0],32);assert.ok(f.sprite.trace.some(([verb,id])=>verb==='play'&&id===913));
});
test('local 99 handles eye and look cues in order and clears the model flag before resetting controllers on leave',()=>{
 const f=fixture();
 f.rolls.push(74);pushOddballzScript(f.sprite,[OP.cueCode,17,OP.cueCode,16,OP.cueCode,0,1,2],f.body);
 f.body.state[9]=33;f.step();
 assert.equal(f.model.field7881,1);assert.equal(f.sprite.fudgers[3].target,-33);
 f.hooks.resetControllers=()=>assert.equal(f.model.field7881,0);f.step(0,1);
 assert.equal(f.sprite.updates,1);assert.deepEqual(f.rolls,[]);
});
test('an unrewarded trick weakens the live response then repeats the Grub event at 300 pixels or starts local 24',()=>{
 for(const [type,dx,position] of [[9,300,1],[10,300,1],[11,300,1],[9,301,1],[10,300,3]]){
  const f=fixture(type);f.food.middle.x=f.cat.middle.x+dx;
  f.hooks.positionClass=()=>{assert.equal(f.weight(),25);f.log.push('position');return position;};
  f.step();
  assert.equal(f.weight(),25);
  if(dx<=300&&position===1)assert.deepEqual(f.log,['published',['resolve',type],'position',['event',25+5*(type-9)]]);
  else{
   assert.deepEqual([f.cat.field94b5,f.cat.field94bb],[type,1]);
   assert.deepEqual(f.log.at(-1),['local',24]);assert.equal(f.log.includes('position'),dx<=300);
  }
 }
});
