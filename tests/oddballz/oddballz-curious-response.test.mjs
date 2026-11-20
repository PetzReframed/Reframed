import test from 'node:test';
import assert from 'node:assert/strict';
import {processOddballzCatEvents} from '../../web/oddballz/cat-events.js';
import {createOddballzCat} from '../../web/oddballz/states.js';
import {createOddballzSprite} from '../../web/oddballz/egg.js';
import {createOddballzScriptSprite,ODDBALLZ_OPCODES as OP,pushOddballzScript} from '../../web/oddballz/script.js';

for(const [response,activity] of [[221,31],[222,32],[223,24]])test('stationary hand response '+response+' enters its original collection activity',()=>{
 const cat=createOddballzCat(),sprite=createOddballzScriptSprite({next:()=>0});
 const body={state:new Int16Array(0x5cc),endOfUpdate(){},frameFlags:()=>0};
 cat.being={sprite,body,scriptBounds:cat.rect};cat.inEgg=0;cat.field9273=-1;cat.events[0]=21;
 cat.sliders=Array.from({length:15},()=>({value:30}));cat.field9505[0]=17;
 pushOddballzScript(sprite,[11,12,OP.actionDone,97],body);
 const draws=activity===24?[10,80]:[];
 const w={cat,stage:{width:320,height:240},afterScript(){},random:{next(){assert.ok(draws.length);return draws.shift();}},
  brain:{pendingCount:0,chooseEvent:id=>[0,id,response,-1,-1,75,0]}};
 processOddballzCatEvents(w);
 assert.deepEqual([cat.gs.state,cat.sm.state,cat.targetType,cat.field9273,cat.field9505[0],cat.emotionCooldown],[activity,69,5,response,0,112]);
 assert.deepEqual([cat.field94fd,body.state[0],draws.length],[activity===24?6:0,11,0]);
 const stack=sprite.levels[0];assert.ok(!stack.words.slice(stack.pos,stack.top).includes(97));
});

test('Walret Lollipop response 209 finishes the interrupted script prefix and enters Curious about the event source',()=>{
 const cat=createOddballzCat(),sprite=createOddballzScriptSprite({next:()=>0}),toy=createOddballzSprite(25);
 const body={state:new Int16Array(0x5cc),endOfUpdate(){},frameFlags:()=>0};
 cat.being={sprite,body,scriptBounds:cat.rect};cat.inEgg=0;cat.field9273=-1;cat.events[0]=88;
 toy.field7e67=1;
 pushOddballzScript(sprite,[11,12,OP.actionDone,97],body);
 const draws=[99,0,1],w={cat,random:{next(){assert.ok(draws.length);return draws.shift();}},afterScript(){},
  resolveSprite:type=>{assert.equal(type,25);return toy;},
  brain:{pendingCount:0,chooseEvent:id=>[0,id,209,-1,-1,80,0]}};
 processOddballzCatEvents(w);
 assert.deepEqual([cat.gs.state,cat.sm.state,cat.field9273,cat.emotionCooldown],[36,76,209,112]);
 assert.deepEqual([cat.targetType,cat.field9503,toy.field7e67,body.state[0]],[25,25,0,11]);
 assert.deepEqual(draws,[]);
 const stack=sprite.levels[0];
 assert.ok(!Array.from(stack.words.slice(stack.pos,stack.top)).includes(97),'mode zero discards the continuation past actionDone');
});
