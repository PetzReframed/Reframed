import test from 'node:test';
import assert from 'node:assert/strict';
import {createOddballzCat,setOddballzGlobal} from '../../web/oddballz/states.js';
import {createOddballzScriptSprite,ODDBALLZ_OPCODES as OP} from '../../web/oddballz/script.js';
import {createOddballzScriptFudgers} from '../../web/oddballz/fudger.js';
import {stepOddballzSprayReaction} from '../../web/oddballz/sprayed.js';

function fixture(){
 const cat=createOddballzCat(),sprite=createOddballzScriptSprite({next:()=>0}),frames=Array(12).fill(31);
 const body={defaultGlue:0,ballCount:67,state:new Int16Array(0x5cc),lookPoint:()=>({x:50,y:50}),alignedFrame(){},endOfUpdate(){}};
 sprite.library={actions:Array(900).fill({count:1,start:24,end:24,offset:0,glue:0}),
  pool:[3+frames.length,OP.startPos,...frames,OP.endPos]};
 sprite.current=sprite.planned=24;sprite.any=0;sprite.fudgers=createOddballzScriptFudgers();sprite.trace=[];
 cat.being={sprite,body,model:{extraFuzz:new Int16Array(350).fill(22),extraSounds:0},scriptBounds:{left:0,top:0,right:20,bottom:20}};
 cat.targetType=17;cat.field9273=215;
 const events=[],snow={field7fc5:0},ball={middle:{x:50,y:50}};
 const w={cat,retail:true,afterScript(){},resolveSprite:id=>id===29?snow:ball,
  random:{next:()=>0},event:id=>events.push(id),brain:{recordEvent:(id,v)=>events.push([id,v])}};
 return {cat,sprite,model:cat.being.model,w,events,snow,ball};
}

test('stock Ball response 215 enters sprayed, tracks the Seismo-Ball and finishes with the Cursor approach',()=>{
 const {cat,sprite,model,w,ball}=fixture(),draws=[1,50,2];
 w.random.next=()=>{assert.ok(draws.length);return draws.shift();};
 setOddballzGlobal(w,18);
 assert.deepEqual([cat.gs.state,cat.sm.state,cat.targetType,cat.field93e7],[18,61,17,1]);
 assert.equal(sprite.lookSprite,ball);assert.equal(sprite.history[0],264);
 assert.ok(sprite.trace.some(([kind,layer,id])=>kind==='layer play'&&layer===0&&id===0x2e3));
 const globals=[],fuzz=[model.extraFuzz[0]];
 for(let tick=0;tick<18&&!globals.length;tick++){
  stepOddballzSprayReaction(w,0,0,n=>globals.push(n));
  fuzz.push(model.extraFuzz[0]);assert.equal(model.extraFuzz[66],model.extraFuzz[0]);
 }
 assert.deepEqual(fuzz.slice(0,10),[0,3,6,10,9,7,5,4,2,0]);
 assert.equal(model.extraFuzz[67],22);assert.deepEqual(globals,[7]);
 assert.deepEqual(cat.approach,{target:5,action:147,repeats:3,mode:1});
 assert.deepEqual(draws,[]);
});

test('spray reaction clears precisely the original 67 balls and retires repeated Snow impacts on leave',()=>{
 for(const [response,hits,cooldown] of [[214,1,42],[214,2,0],[215,2,42]]){
  const {cat,w,model,events,snow}=fixture();
  snow.field7fc5=hits;cat.field9273=response;cat.emotionCooldown=42;
  stepOddballzSprayReaction(w,0,1,assert.fail);
  assert.ok(model.extraFuzz.slice(0,67).every(n=>n===0));assert.equal(model.extraFuzz[67],22);
  assert.deepEqual([snow.field7fc5,cat.emotionCooldown],[hits===1?1:0,cooldown]);
  assert.deepEqual(events,hits===1?[]:[149,[149,-1]]);
 }
});
