import test from 'node:test';
import assert from 'node:assert/strict';
import {processOddballzCatEvents} from '../../web/oddballz/cat-events.js';
import {createOddballzCat} from '../../web/oddballz/states.js';
import {createOddballzSprite} from '../../web/oddballz/egg.js';
import {createOddballzCatSliderBank} from '../../web/oddballz/cat-sliders.js';
import {createOddballzScriptFudgers} from '../../web/oddballz/fudger.js';
import {stepOddballzLazyWatch} from '../../web/oddballz/resting.js';
import {createOddballzScriptSprite,ODDBALLZ_OPCODES as OP,pushOddballzScript} from '../../web/oddballz/script.js';

test('Modvark Dropper response 216 finishes the interrupted prefix and watches the picked up toy',()=>{
 for(const [word,mode,action] of [[0,1,147],[6,2,12],[7,3,16],[8,4,565],[9,5,140],[0xfffe,1,147]]){
  const cat=createOddballzCat(),sprite=createOddballzScriptSprite({next:()=>99}),dropper=createOddballzSprite(23);
  const body={state:new Int16Array(0x5cc),endOfUpdate(){},alignedFrame(){},lookPoint:()=>cat.middle,
   frameFlags:()=>0,ballCount:67,defaultGlue:0};
  const row={start:sprite.any,end:sprite.any,count:1,offset:0};
  sprite.fudgers=createOddballzScriptFudgers();
  cat.sliders=createOddballzCatSliderBank(()=>0);
  sprite.library={actions:Array(566).fill(row),pool:[4,30000,0,30064]};
  cat.being={sprite,body,model:{extraSounds:0},scriptBounds:cat.rect};
  cat.ageTicks=0;cat.sliders[14].configure(1,14);cat.sliders[14].setValue(1);
  cat.inEgg=0;cat.field9273=-1;cat.events[0]=151;
  pushOddballzScript(sprite,[11,12,OP.actionDone,97],body);
  const draws=[word,10],w={cat,retail:true,afterScript(){},resolveSprite:id=>{assert.equal(id,23);return dropper;},
   random:{next(){
    assert.ok(draws.length);
    if(draws.length===2){
     const stack=sprite.levels[0],prefix=Array.from(stack.words.slice(stack.pos,stack.top));
     assert.deepEqual(prefix,[11,12,OP.actionDone,OP.disableFudgeAim,0,OP.alignScripts]);
    }
    return draws.shift();
   }},brain:{pendingCount:0,chooseEvent:id=>[0,id,216,-1,-1,80,0]}};
  processOddballzCatEvents(w);
  assert.deepEqual([cat.gs.state,cat.sm.state,cat.targetType,cat.field94c7],[9,32,23,mode]);
  assert.equal(body.state[0],11,'local 32 starts by stepping the retained frames');
  for(let tick=0;tick<3&&draws.length;tick++)
   stepOddballzLazyWatch(w,0,0,()=>assert.fail('unexpected exit from watch'));
  assert.deepEqual([cat.field9273,sprite.history[0],draws],[216,action,[]]);
  assert.equal(sprite.lookSprite,dropper);
 }
});
