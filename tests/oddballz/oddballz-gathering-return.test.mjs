import test from 'node:test';
import assert from 'node:assert/strict';
import {createOddballzGatheringMemory} from '../../web/oddballz/gathering.js';
import {stepOddballzGatheringFling,stepOddballzGatheringReturn} from '../../web/oddballz/gathering-return.js';
import {createOddballzSprite} from '../../web/oddballz/egg.js';
import {createOddballzScriptFudgers} from '../../web/oddballz/fudger.js';
import {createOddballzScriptSprite,ODDBALLZ_OPCODES as OP} from '../../web/oddballz/script.js';

function fixture(state,cues){
 const sprite=createOddballzScriptSprite({next:()=>0}),body={state:new Int16Array(0x5cc),frameFlags:()=>0,endOfUpdate(){},alignedFrame(){}};
 sprite.fudgers=createOddballzScriptFudgers();
 const words=cues.flatMap(cue=>[OP.cueCode,cue]);
 sprite.library={actions:Array(780).fill({offset:0,count:1,start:sprite.any,end:sprite.any}),
  pool:[words.length+4,OP.startPos,...words,110,OP.endPos]};
 const toy=createOddballzSprite(17);toy.middle={x:60,y:90};toy.field5f=1;
 const cat={...createOddballzGatheringMemory(),gs:{state},being:{sprite,body},field9503:17,attachedType:17,attachedBall:7};
 const w={cat,resolveSprite:id=>{assert.equal(id,17);return toy;},afterScript(){},retail:true,random:{next:assert.fail}};
 const changes=[],local=id=>changes.push(['local',id]),global=id=>changes.push(['global',id]);
 return {w,cat,sprite,toy,changes,step:(handler,enter=0)=>handler(w,enter,0,local,global)};
}

test('Gathering return releases on cue 2, stores its published point, and queues action 362 before deciding again',()=>{
 const f=fixture(24,[2]);f.cat.field9505[0]=20;
 f.step(stepOddballzGatheringReturn,1);
 assert.equal(f.cat.attachedType,0);assert.equal(f.toy.field5f,0);assert.equal(f.sprite.history[0],703);
 for(let i=0;i<3&&!f.changes.length;i++)f.step(stepOddballzGatheringReturn);
 assert.deepEqual(f.changes,[['local',69]]);assert.equal(f.cat.field9503,0);
 assert.deepEqual([...f.cat.field9505.slice(0,2)],[20,17]);assert.deepEqual([...f.cat.field9551.slice(2,4)],[60,90]);
 assert.equal(f.cat.field95e9[1],0);assert.equal(f.sprite.history[0],362);
});

test('MakeAMess flings its attachment once on cues 4 through 6 and records the visited toy on completion',()=>{
 for(const [cues,direction] of [[[4,5,6],[1,0]],[[5],[-1,0]],[[6],[0,1]]]){
  const f=fixture(31,cues);f.step(stepOddballzGatheringFling,1);
  assert.equal(f.cat.attachedType,0);assert.equal(f.toy.field5f,0);assert.equal(f.sprite.history[0],779);
  assert.ok(f.toy.speed>=99&&f.toy.speed<=100);
  assert.deepEqual([Math.round(Math.cos(f.toy.angle))||0,Math.round(Math.sin(f.toy.angle))||0],direction);
  for(let i=0;i<3&&!f.changes.length;i++)f.step(stepOddballzGatheringFling);
  assert.deepEqual(f.changes,[['local',69]]);assert.equal(f.cat.field9505[0],17);assert.equal(f.cat.field95e9[0],1);
 }
 const f=fixture(31,[]);f.cat.attachedType=0;f.step(stepOddballzGatheringFling,1);
 assert.deepEqual(f.changes,[['global',5]]);assert.equal(f.sprite.updates,0);
});

test('the Atomic Ball fling pushes the carried copy after detaching it',()=>{
 const f=fixture(31,[4]),carried=createOddballzSprite(19),other=createOddballzSprite(19);
 f.cat.attachedType=19;f.cat.attachedSprite=carried;carried.field5f=1;
 f.w.resolveSprite=type=>{assert.equal(type,19);return f.cat.attachedSprite??other;};
 f.step(stepOddballzGatheringFling,1);
 assert.deepEqual([f.cat.attachedType,carried.field5f,other.speed],[0,0,0]);
 assert.ok(carried.speed>=99&&carried.speed<=100);
});
