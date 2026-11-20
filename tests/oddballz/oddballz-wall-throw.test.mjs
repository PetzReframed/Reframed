//10e0:6a8f..6d04: native wall-release setup with real 50-ball prediction.
//Synthetic SCP actions exercise exact dependencies; no public input or original assets.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createOddballzCat,stepOddballzPostDangling} from '../../web/oddballz/states.js';
import {createOddballzCreature,publishOddballzCreatureRect,oddballzCreatureBallPoint} from '../../web/oddballz/creature.js';
import {createOddballzBallz} from '../../web/oddballz/ballz.js';
import {emptyOddballzLnzModel} from '../../web/oddballz/lnz.js';
import {createOddballzScriptFudgers} from '../../web/oddballz/fudger.js';
import * as scripts from '../../web/oddballz/script.js';
const OP=scripts.ODDBALLZ_OPCODES;
function fixture(side=1){
 let calls=0,answers=[];const random={next(){calls++;return answers.length?answers.shift():100;}},stage={width:640,height:480},model=emptyOddballzLnzModel();
 const animation=new Uint8Array(323),view=new DataView(animation.buffer);view.setUint32(0,323,true);view.setUint16(4,11,true);
 const header={balls:50,frames:3,sizes:new Int16Array(50).fill(20),animations:[0,1,2].map(first=>({first,count:1})),offsets:Uint32Array.of(7,7,7)};
 const pool=[],append=words=>{const offset=pool.length;pool.push(words.length+3,OP.startPos,...words,OP.endPos);return offset;};
 //The preceding exhausted script queues alignScripts: its first frame0 is
 //alignment-only, the second ends this update, leaving exactly frames1/2.
 const normal=append([0,1,2]),wall=append([OP.alignBallToPtGo,0,0,1,2,OP.alignBallToPtStop]);
 const library={states:134,start:1,any:0,actions:Array.from({length:0x408},()=>({count:1,start:2,end:2,glue:0,transition:0,offset:normal})),pool:Int16Array.from(pool)};
 library.actions[530].offset=wall;library.actions[5]={count:1,start:2,end:133,glue:0,transition:1,offset:normal};
 const c=createOddballzCreature({model,ballz:createOddballzBallz(header,model),header,animations:()=>animation,library,random,stage,frame:0,scene:null});
 const banks=c.sprite.fudgers=createOddballzScriptFudgers();for(const bank of banks)bank.stop();
 c.state[9]=side*64;c.body.endOfUpdate(-1);
 const point=oddballzCreatureBallPoint(c,49),dx=(side>0?65:575)-point.x,dy=120-point.y;
 publishOddballzCreatureRect(c,{left:c.rect.left+dx,top:c.rect.top+dy,right:c.rect.right+dx,bottom:c.rect.bottom+dy});
 const physicalPointer={x:Int16Array.from(side>0?[20,50,80]:[80,50,20]),y:new Int16Array(3)};
 c.body.throwMotion=scripts.createOddballzThrowMotion(c.sprite,physicalPointer);c.sprite.planned=c.sprite.current=2;c.sprite.trace=[];
 //The extra native step consumes this real translation override. Its new
 //published Y, rather than the entry snapshot, must define the wall target.
 const stack=c.sprite.levels[0];stack.words.set([OP.setFudgerNow,13,11,0]);stack.pos=0;stack.top=4;
 banks[12].setDrift(9);banks[13].setDrift(9);c.sprite.swing={middle:{x:900,y:900}};
 const cat=createOddballzCat();Object.assign(cat,{being:c,baseSize:{width:40,height:40},sliders:new Int16Array(15).fill(50),inEgg:0,out:1});cat.gs.state=5;cat.sm.state=0x24;
 const w={cat,stage,physicalPointer,random,retail:true,afterScript(){c.pose=c.poseOf(c.state);c.updates++;}};
 const published=[],end=c.body.endOfUpdate;c.body.endOfUpdate=function(...a){const result=end.apply(this,a);published.push({...c.middle});return result;};
 calls=0;return{w,c,banks,published,calls:()=>calls,setRandom(...a){answers=a;calls=0;},plays:()=>c.sprite.trace.filter(e=>e[0]==='play').map(e=>e[1])};
}
const enter=f=>stepOddballzPostDangling(f.w,1);
for(const side of [1,-1])test(`wall release predicts actual ball49 and reaches the ${side>0?'left':'right'} target over two real updates`,()=>{
 const f=fixture(side);f.setRandom(50);enter(f);
 assert.deepEqual(f.plays(),[530,308,5]);assert.equal(f.calls(),1,'ordinary transition choice still runs after wall actions');
 assert.equal(f.c.sprite.swing,0);assert.equal(f.c.updates,1,'the additional native interpreter call is not a second state adapter update');
 assert.equal(f.c.sprite.updates,4,'extra release step, current step, and two predictive steps');
 assert.deepEqual(f.published[0],{x:side>0?65:575,y:131});
 assert.deepEqual(f.c.sprite.alignBall,{set:0,ball:49,x:side>0?4:636,y:171});
 assert.equal(f.c.sprite.alignGoal,1);assert.equal(f.c.sprite.spatialAlignment.frames,2);
 assert.equal(f.c.sprite.trace.some(e=>e[0]==='verb'&&e[1]==='throwMe0'),false);
 assert.equal(f.c.sprite.trace.some(e=>e[0]==='layer play'),false,'transition draw50 replaces wall emotion=true with false');
 assert.deepEqual(f.c.sprite.trace.filter(e=>e[0]==='verb'&&e[1]==='alignFudgeBallToPtSetup2').map(e=>e.slice(2)),[[0,side*64],[1,0],[2,0]]);
 scripts.stepOddballzScript(f.c.sprite,f.c.body);scripts.stepOddballzScript(f.c.sprite,f.c.body);
 assert.deepEqual(oddballzCreatureBallPoint(f.c,49),{x:side>0?4:636,y:171});assert.equal(f.c.sprite.alignGoal,0);
 assert.deepEqual([f.banks[12].mode,f.banks[13].mode],[0,0],'wall path never starts throw deceleration');
});
test('wall choice consumes the high-roll chance before rejecting its nonwall action',()=>{
 const f=fixture();f.banks[1].value=15;f.setRandom(74,50);enter(f);
 assert.deepEqual(f.plays(),[530,308,5]);assert.equal(f.calls(),2);assert.equal(f.plays().includes(529),false);
});
test('the wall entry still falls through low-energy selection and preserves the wall emotion request',()=>{
 const f=fixture();f.w.cat.sliders[0]=9;f.setRandom(19,0,100);enter(f);
 assert.deepEqual(f.plays(),[530,308,538]);assert.equal(f.calls(),3);
 assert.ok(f.c.sprite.trace.some(e=>e[0]==='layer play'),'real +414 queues its layered action');
 assert.equal(f.c.sprite.alignBall.ball,49);assert.equal(f.c.sprite.alignGoal,1);
});
test('wall setup failure retains the native reset/extra-step prefix without inventing an action fallback',()=>{
 const f=fixture();f.c.sprite.library.actions[530]=undefined;f.setRandom(50);
 assert.throws(()=>enter(f),/no action 530/i);assert.equal(f.calls(),0);assert.equal(f.c.sprite.swing,0);
 assert.deepEqual(f.published,[{x:65,y:131}]);assert.equal(f.c.sprite.updates,1);assert.equal(f.c.updates,0);
 const stack=f.c.sprite.levels[f.c.sprite.level],unread=[...stack.words.subarray(stack.pos,stack.top)];
 assert.deepEqual(unread.slice(-13),[OP.alignFudgeBallToPtSetup,0,64,OP.alignFudgeBallToPtSetup,1,0,OP.alignFudgeBallToPtSetup,2,0,OP.alignBallToPtSetup,49,4,171]);
 assert.deepEqual(f.plays(),[]);assert.equal(scripts.isOddballzScriptPredicting(),false);
});