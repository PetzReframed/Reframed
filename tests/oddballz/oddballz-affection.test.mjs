import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createOddballzBrain,readOddballzSpeciesBrain} from '../../web/oddballz/brain.js';
import {processOddballzCatEvents} from '../../web/oddballz/cat-events.js';
import {createOddballzCat} from '../../web/oddballz/states.js';
import {createOddballzCatSliderBank} from '../../web/oddballz/cat-sliders.js';
import {stepOddballzAffectionate,finishOddballzAffectionWalk,stepOddballzCursorLick} from '../../web/oddballz/affection.js';
import {createOddballzScriptSprite,ODDBALLZ_OPCODES as OP,pushOddballzScript} from '../../web/oddballz/script.js';
import {createOddballzScriptFudgers} from '../../web/oddballz/fudger.js';

function scene(draws=[]){
 const sprite=createOddballzScriptSprite({next:()=>0});
 sprite.trace=[];sprite.fudgers=createOddballzScriptFudgers();sprite.current=sprite.planned=24;sprite.any=0;
 sprite.library={actions:Array(590).fill({count:1,start:24,end:24,offset:0,glue:0}),pool:[4,OP.startPos,31,OP.endPos]};
 const body={state:new Int16Array(0x5cc),ballCount:67,defaultGlue:0,alignedFrame(){},endOfUpdate(){},lookPoint:()=>({x:320,y:240})};
 const positions=new Int16Array(24);positions[21]=30;positions[22]=40;
 const cat={being:{sprite,body,state:body.state,ballz:{balls:8,added:0},poseOf:()=>({positions,bounds:{left:10,top:20}})},
  rect:{left:300,top:220},gs:{state:13},sliders:Array.from({length:15},()=>({value:50})),field94b5:5};
 const cursor={type:5,middle:{x:320,y:240}},steps=[];
 const w={cat,retail:true,random:{next(){assert.ok(draws.length,'unexpected draw');return draws.shift();}},
  resolveSprite(type){assert.equal(type,5);return cursor;},afterScript(){steps.push('frame');}};
 const local=n=>steps.push(['local',n]),global=n=>steps.push(['global',n]);
 return {w,cat,cursor,sprite,body,local,global,steps};
}

test('affectionate entry sets both cursor targets and tests mood only on the first twenty rolls',()=>{
 for(const [draw,mood,expected] of [[19,75,['local',24]],[19,76,['global',14]],[20,100,['local',24]]]){
  const {w,cat,sprite,steps,local,global}=scene([draw]);
  cat.sliders[11].value=mood;
  stepOddballzAffectionate(w,1,0,local,global);
  assert.deepEqual([cat.field9739,cat.targetType,cat.field94b5],[15,5,5]);assert.deepEqual(steps,[expected]);
  sprite.targetSprite={type:6};sprite.lookSprite={type:5};
  stepOddballzAffectionate(w,0,0,local,global);stepOddballzAffectionate(w,0,1,local,global);
  assert.equal(sprite.lookSprite,0);assert.equal(sprite.targetSprite.type,6);
 }
});

test('Walret authored response 213 lowers fear and retains the interrupted frame while turning to the hand',()=>{
 const defaults=readFileSync(new URL('../../resources/oddballz/program/native/brain-defaults.bin',import.meta.url));
 const rdb=readFileSync(new URL('../../resources/oddballz/eggs/WALRET/odx/text/WA.rdb',import.meta.url));
 const tables=readOddballzSpeciesBrain(rdb,{events:defaults.subarray(0,3960),responses:defaults.subarray(3960,4676),groups:defaults.subarray(4676)});
 // WA event 169 weights 221/181/213 at 10/200/20. Select the third interval.
 const draws=[211,0],brain=createOddballzBrain(tables,{next:()=>draws.shift()});
 const {w,sprite,body,cursor}=scene([99,0,99]),cat=createOddballzCat();
 cat.being=w.cat.being;cat.middle={x:100,y:100};
 cat.being.scriptBounds={left:-12,top:-14,right:8,bottom:6};
 cat.sliders=createOddballzCatSliderBank(()=>0);cat.sliders[7].setValue(60);
 cat.inEgg=0;cat.field9273=-1;cat.events[0]=169;
 Object.assign(w,{cat,brain,stage:{width:400,height:300},resolveSprite:type=>type===8?cat:cursor});
 pushOddballzScript(sprite,[11,12,OP.actionDone,97],body);
 processOddballzCatEvents(w);
 assert.deepEqual([brain.history[0][1],brain.history[0][2],draws],[169,213,[]]);
 assert.deepEqual(cat.responsePacket,[8,169,213,-1,-1,50,112]);
 assert.deepEqual([cat.baseSize,cat.sliders[7].value,cat.gs.state,cat.sm.state],[{width:20,height:20},35,13,24]);
 assert.deepEqual([cat.targetType,cat.field94b5,body.state[0]],[5,5,11]);
 const stack=sprite.levels[0];assert.ok(!stack.words.slice(stack.pos,stack.top).includes(97));
});

test('affectionate walking snapshots ball 7 before testing the twenty-pixel cursor contact',()=>{
 for(const distance of [20,21]){
  const {w,cat,cursor,steps,local,global}=scene(distance===21?[0]:[]);
  cursor.middle.x+=distance;
  const pose=cat.being.poseOf;cat.being.poseOf=()=>{cat.rect.left=999;return pose();};
  finishOddballzAffectionWalk(w,false,local,global);
  if(distance===20){
   assert.deepEqual(steps,[['local',26]]);
   assert.deepEqual([cat.field94d3,cat.field94d5,cat.field93a9],[340,240,129]);
  }else{
   assert.deepEqual(steps,[['global',7]]);assert.equal(cat.approach.target,5);
   assert.equal(cat.being.sprite.history[0],314);
  }
 }
});

test('cursor lick follows the hand at five pixels and switches navigation to type seven at six',()=>{
 for(const distance of [5,6]){
  const draws=distance===5?[0,79]:[0,2,49];
  const {w,cat,cursor,sprite,steps,global}=scene(draws);cat.field94d3=320;cat.field94d5=240;cat.field93a3=0;
  cursor.middle.x+=distance;
  stepOddballzCursorLick(w,0,0,global);
  if(distance===5){assert.deepEqual(steps,['frame','frame']);assert.equal(sprite.history[0],219);}
  else{assert.deepEqual(steps,['frame',['global',7]]);assert.equal(cat.approach.target,7);assert.equal(sprite.history[0],314);}
  assert.deepEqual(draws,[]);
 }
});

test('cursor lick opens with action 305 according to slider seven and keeps tracking the live cursor',()=>{
 for(const [slider,draws,actions] of [[50,[],[305,219]],[49,[49],[305,219]],[49,[50],[219]]]){
  const {w,cat,cursor,sprite,steps,global}=scene(draws);
  cat.sliders[7].value=slider;cat.field94d3=cursor.middle.x;cat.field94d5=cursor.middle.y;
  stepOddballzCursorLick(w,1,0,global);
  assert.deepEqual(sprite.trace.filter(row=>row[0]==='play').map(row=>row[1]),actions);
  assert.equal(sprite.lookSprite,cursor);assert.deepEqual(steps,['frame']);assert.deepEqual(draws,[]);
 }
});
