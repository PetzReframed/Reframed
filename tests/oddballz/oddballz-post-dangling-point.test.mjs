//10e0:6852 reads Sprite+30/+34 (1080:02d6/02ec), the published+69 point.
//Real one-ball body; synthetic wall actions select setup but do not request prediction.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createOddballzCat,stepOddballzPostDangling} from '../../web/oddballz/states.js';
import {createOddballzCreature,publishOddballzCreatureRect} from '../../web/oddballz/creature.js';
import {createOddballzBallz} from '../../web/oddballz/ballz.js';
import {emptyOddballzLnzModel} from '../../web/oddballz/lnz.js';
import {createOddballzScriptFudgers} from '../../web/oddballz/fudger.js';
import {createOddballzThrowMotion,ODDBALLZ_OPCODES as OP} from '../../web/oddballz/script.js';
function fixture(){
 let calls=0,answers=[];const random={next(){calls++;return answers.length?answers.shift():100;}},stage={width:640,height:480},model=emptyOddballzLnzModel();
 const animation=new Uint8Array(29),v=new DataView(animation.buffer);v.setUint32(0,29,true);v.setUint16(4,11,true);
 const header={balls:1,frames:1,sizes:Int16Array.of(20),animations:[{first:0,count:1}],offsets:Uint32Array.of(7)};
 const library={states:134,start:1,any:0,actions:Array.from({length:0x408},()=>({count:1,start:2,end:2,glue:0,transition:0,offset:0})),pool:Int16Array.of(6,OP.startPos,0,0,0,OP.endPos)};
 library.actions[5]={count:1,start:2,end:133,glue:0,transition:1,offset:0};
 const c=createOddballzCreature({model,ballz:createOddballzBallz(header,model),header,animations:()=>animation,library,random,stage,frame:0,scene:null});
 c.sprite.fudgers=createOddballzScriptFudgers();c.sprite.planned=c.sprite.current=2;c.sprite.trace=[];
 publishOddballzCreatureRect(c,{left:100,top:100,right:140,bottom:140});
 const physicalPointer={x:Int16Array.of(100,92,88),y:Int16Array.of(110,114,122)};
 c.body.throwMotion=createOddballzThrowMotion(c.sprite,physicalPointer);
 const cat=createOddballzCat();Object.assign(cat,{being:c,baseSize:{width:40,height:40},sliders:new Int16Array(15).fill(50),inEgg:0,out:1});cat.gs.state=5;cat.sm.state=0x24;
 const w={cat,stage,physicalPointer,random,retail:true,afterScript(){c.pose=c.poseOf(c.state);c.updates++;}};
 calls=0;return{w,c,banks:c.sprite.fudgers,calls:()=>calls,setRandom(...a){answers=a;calls=0;},plays:()=>c.sprite.trace.filter(e=>e[0]==='play').map(e=>e[1])};
}
const step=f=>stepOddballzPostDangling(f.w,1);

test('high-drop choice uses the real published point even after working rectangle moves near the floor',()=>{
 const f=fixture();f.c.rect.top=400;f.c.rect.bottom=440;f.banks[1].value=15;f.setRandom(74,2,100);
 step(f);assert.equal(f.plays()[0],529);assert.equal(f.calls(),3);assert.equal(f.c.updates,1);
});

test('native rectangle publication changes the same drop to the near-floor branch',()=>{
 const f=fixture();publishOddballzCreatureRect(f.c,{left:100,top:400,right:140,bottom:440});f.banks[1].value=15;f.setRandom(50);
 step(f);assert.deepEqual(f.plays(),[5]);assert.equal(f.calls(),1);
});

test('wall detection reads the published point before later body publication changes its working rectangle',()=>{
 const f=fixture();publishOddballzCreatureRect(f.c,{left:45,top:100,right:85,bottom:140});
 f.c.rect.left=400;f.c.rect.right=440;f.c.state[9]=64;f.w.physicalPointer.x.set([20,50,80]);f.w.physicalPointer.y.fill(0);
 step(f);assert.deepEqual(f.plays(),[530,308,5]);assert.equal(f.calls(),1);assert.equal(f.c.updates,1);
 assert.equal(f.c.sprite.alignBall.ball,49);assert.equal(f.c.sprite.alignBall.x,4);
 assert.equal(f.c.sprite.alignGoal,0,'the synthetic action lacks Go; this test proves the stored-point branch gate only');
});

test('missing or incomplete published point fails before entry controller writes, scripts and RNG',()=>{
 for(const point of [undefined,{x:120}]){
  const f=fixture();f.c.middle=point;f.banks[0].setDrift(3);f.banks[0].enableAim();
  assert.throws(()=>step(f),/published point.*not ported/i);assert.equal(f.banks[0].drift,3);assert.equal(f.banks[0].aimDisabled,false);
  assert.deepEqual(f.plays(),[]);assert.equal(f.calls(),0);assert.equal(f.c.updates,0);
 }
});