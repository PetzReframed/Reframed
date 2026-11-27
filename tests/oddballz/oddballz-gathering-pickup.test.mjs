import test from 'node:test';
import assert from 'node:assert/strict';
import {createOddballzCat} from '../../web/oddballz/states.js';
import {createOddballzSprite} from '../../web/oddballz/egg.js';
import {createOddballzScriptSprite,ODDBALLZ_OPCODES as OP,pushOddballzScript} from '../../web/oddballz/script.js';
import {predictOddballzGatheringToy,stepOddballzGatheringPickup} from '../../web/oddballz/gathering-pickup.js';
import {oddballzTransformerCarryTarget,stepOddballzTransformerGathering} from '../../web/oddballz/gathering.js';
import {stepOddballzGatheringReturn} from '../../web/oddballz/gathering-return.js';

function fixture(mode=31){
 const cat=createOddballzCat(),sprite=createOddballzScriptSprite({next:()=>0});
 const body={state:new Int16Array(0x5cc),ballCount:67,defaultGlue:0,frameFlags:()=>0,endOfUpdate(){},
  alignedFrames:[],alignedFrame(frame){this.alignedFrames.push(frame);}};
 const row={count:1,offset:0,start:sprite.any,end:sprite.any,glue:0};
 sprite.library={actions:Array(939).fill(row),pool:[5,OP.startPos,20,21,OP.endPos]};sprite.trace=[];
 cat.being={sprite,body,model:{swatType:1}};cat.gs.state=mode;cat.sm.state=70;
 cat.field9503=cat.targetType=20;cat.field94ff=54;cat.field9501=82;
 const owners=new Map([1,3,4,20].map(type=>[type,createOddballzSprite(type)]));
 const toy=owners.get(20),changes=[];
 toy.middle={x:120,y:83};
 const w={cat,retail:true,resolveSprite:type=>owners.get(type),afterScript(){},random:{next:assert.fail}};
 const step=(enter=false,leave=false)=>stepOddballzGatheringPickup(w,enter,leave,
  id=>changes.push(['local',id]),id=>changes.push(['global',id]));
 return {w,cat,sprite,body,toy,changes,step,plays:()=>sprite.trace.filter(row=>row[0]==='play').map(row=>row[1])};
}

test('Gathering pickup aligns ball 7 above a stationary toy and queues both pickup actions',()=>{
 const f=fixture();f.toy.field7e67=1;
 f.step(true);
 assert.equal(f.toy.field7e67,0);assert.equal(f.cat.field94df,0);
 assert.deepEqual(f.plays(),[404,703]);
 assert.deepEqual(f.sprite.alignBall,{set:1,ball:7,x:120,y:63});
});

test('GS42 gathers the loose Transformer, carries it to the first Grub and releases it on the return cue',()=>{
 const f=fixture(42),{cat,w,changes}=f;
 const owners=Array.from({length:26},(_,type)=>createOddballzSprite(type));
 w.resolveSprite=id=>owners[id];
 for(const owner of owners)owner.holder=owners[1];
 const gun=owners[16];gun.holder=null;owners[9].holder=owners[3];owners[10].holder=null;
 gun.field7e67=1;
 const local=id=>changes.push(['local',id]),global=id=>changes.push(['global',id]);
 stepOddballzTransformerGathering(w,1,0,local,global);
 assert.deepEqual([cat.targetType,cat.field94b5,cat.field9503,cat.field94f9,gun.field7e67],[16,16,16,0,0]);
 assert.deepEqual(changes.splice(0),[['local',24]]);
 cat.field94df=0;pushOddballzScript(f.sprite,[OP.cueCode,2,30,31],f.body);
 for(let i=0;i<4&&!changes.length;i++)f.step();
 assert.deepEqual(changes.splice(0),[['local',24]]);
 assert.deepEqual([cat.attachedType,cat.attachedBall,cat.targetType,cat.field94b5,cat.field94f9],[16,7,10,10,70]);
 cat.sm.next=24;f.step(false,true);assert.equal(cat.attachedType,16);
 cat.sm.state=71;w.random={next:()=>50};
 pushOddballzScript(f.sprite,[OP.cueCode,2,30,31],f.body);
 for(let i=0;i<4&&!changes.length;i++)stepOddballzGatheringReturn(w,0,0,local,global);
 assert.deepEqual(f.body.alignedFrames,[30]);
 assert.equal(cat.attachedType,0);assert.equal(gun.field5f,0);assert.deepEqual(changes,[['global',5]]);
});

test('GS42 pickup checks Grubs before loose toys and excludes toys in the Funnel',()=>{
 const owners=Array.from({length:26},(_,type)=>createOddballzSprite(type)),w={resolveSprite:id=>owners[id]};
 for(const owner of owners)owner.holder=owners[3];
 for(const type of [22,19,18])owners[type].holder=null;
 assert.equal(oddballzTransformerCarryTarget(w),22);
 owners[22].holder=owners[4];assert.equal(oddballzTransformerCarryTarget(w),19);
 owners[10].holder=owners[4];assert.equal(oddballzTransformerCarryTarget(w),10);
 owners[9].holder=null;assert.equal(oddballzTransformerCarryTarget(w),9);
});
test('Gathering pickup attaches the toy on cue two and preserves it across fling or walking',()=>{
 const f=fixture();f.cat.field94df=0;
 pushOddballzScript(f.sprite,[OP.cueCode,2,30,31],f.body);f.step();
 assert.deepEqual([f.cat.attachedType,f.cat.attachedBall,f.cat.trackAttachment],[20,7,1]);
 for(const next of [74,24]){f.cat.sm.next=next;f.step(false,true);assert.equal(f.cat.attachedType,20);}
 f.toy.held=1;f.step(false,true);assert.equal(f.cat.attachedType,0);
});

test('a Fetch pickup follows the ridden Seismo-Ball until that copy is free',()=>{
 for(const occupied of [true,false]){
  const f=fixture(30),ball=createOddballzSprite(17),resolve=f.w.resolveSprite;
  f.w.resolveSprite=type=>type===17?ball:resolve(type);
  f.w.units=[f.w,{cat:{ridingToy:occupied?ball:createOddballzSprite(17)}}];
  f.cat.field9503=f.cat.targetType=17;f.cat.field94df=0;
  pushOddballzScript(f.sprite,[OP.cueCode,2,30,31],f.body);
  for(let i=0;i<4&&!f.changes.length;i++)f.step();
  assert.deepEqual(f.changes,[['local',24]]);
  assert.deepEqual([f.cat.targetType,f.cat.attachedType,ball.field5f],occupied?[17,0,0]:[5,17,1]);
 }
});

for(const [type,title] of [[19,'a Fetch pickup retries an occupied Atomic Ball and carries a separate copy'],
 [18,'a Fetch pickup retries an occupied Gravitron and carries a separate copy']])test(title,()=>{
 for(const occupied of [true,false]){
  const f=fixture(30),ball=createOddballzSprite(type),resolve=f.w.resolveSprite;
  f.w.resolveSprite=id=>id===type?ball:resolve(id);
  f.w.units=[f.w,{cat:{attachedType:type,attachedSprite:occupied?ball:createOddballzSprite(type)}}];
  f.cat.field9503=f.cat.targetType=type;f.cat.field94df=0;
  pushOddballzScript(f.sprite,[OP.cueCode,2,30,31],f.body);
  for(let i=0;i<4&&!f.changes.length;i++)f.step();
  assert.deepEqual(f.changes,[['local',24]]);
  assert.deepEqual([f.cat.targetType,f.cat.attachedSprite===ball],occupied?[type,false]:[5,true]);
 }
});
test('Gathering pickup uses the GS31 fling or the GS24 and GS32 recorded meeting point on script completion',()=>{
 for(const gs of [24,31,32]){
  const f=fixture(gs);f.step();
  assert.deepEqual(f.changes,[['local',gs===31?74:24]]);
  assert.deepEqual(f.plays(),gs===31?[]:[938]);
  if(gs!==31)assert.deepEqual([f.cat.targetType,f.cat.field94b5,f.cat.field93a5,f.cat.field93a7,f.cat.field94f9],[0,0,54,82,70]);
 }
});
test('Gathering pickup retries walking when the moving target leaves pounce reach',()=>{
 const f=fixture();f.cat.field94df=1;f.cat.targetType=0;
 f.cat.rect={left:0,top:0,right:20,bottom:20};
 f.cat.being.poseOf=()=>({positions:new Int16Array(3*67),bounds:{left:0,top:0}});
 f.toy.rect={left:80,top:0,right:90,bottom:20};
 pushOddballzScript(f.sprite,[OP.cueCode,2,30,31],f.body);f.step();
 assert.equal(f.cat.targetType,20);assert.equal(f.cat.attachedType,0);
 assert.deepEqual(f.changes,[['local',24]]);
});

test('Fetch pickup keeps the toy on ball 7 and walks back to the live hand',()=>{
 const f=fixture(30);f.cat.field94df=0;
 f.cat.field93a5=71;f.cat.field93a7=81;
 pushOddballzScript(f.sprite,[OP.cueCode,2,30,31],f.body);
 for(let i=0;i<4&&!f.changes.length;i++)f.step();
 assert.deepEqual(f.changes,[['local',24]]);
 assert.deepEqual([f.cat.targetType,f.cat.field94b5,f.cat.field94bb,f.cat.field94f9],[5,5,1,70]);
 assert.deepEqual([f.cat.field93a5,f.cat.field93a7,f.plays()],[71,81,[]]);
 f.cat.sm.next=24;f.step(false,true);
 assert.deepEqual([f.cat.field9503,f.cat.attachedType,f.cat.attachedBall],[20,20,7]);
});
test('Gathering pounce uses ten recorded positions and the ten-step physical prediction',()=>{
 const f=fixture();f.toy.speed=2;
 f.toy.places=Array.from({length:10},(_,i)=>({x:100+2*i,y:30}));
 assert.deepEqual(predictOddballzGatheringToy(f.toy,10),{x:80,y:30});
 f.step(true);assert.deepEqual([f.cat.field94df,f.cat.field93a5,f.cat.field93a7],[1,80,30]);
 assert.deepEqual(f.plays(),[791]);
 // Only the oldest segment changes. Its speed difference has weight 1/8
 // before the final average of eight; after ten steps it shifts the endpoint.
 f.toy.places[9].x+=8;
 assert.deepEqual(predictOddballzGatheringToy(f.toy,10),{x:86,y:30});
});
test('Gathering prediction retains the turn between recorded headings across the angle boundary',()=>{
 const toy=createOddballzSprite(20);
 toy.places=Array.from({length:10},(_,i)=>i===0?{x:100,y:100}:{x:101,y:99+i});
 // Heading 0 follows pi/2, so each future step turns -pi/16.
 assert.deepEqual(predictOddballzGatheringToy(toy,8),{x:95,y:105});
 toy.places=Array.from({length:10},(_,i)=>({x:100-i,y:i===0?100:102-i}));
 // The newest heading is +3pi/4 and the previous one -3pi/4. The
 // original adds 3pi/16 per step without reducing the raw difference.
 assert.deepEqual(predictOddballzGatheringToy(toy,1),{x:101,y:99});
});

test('Gathering held and moved targets use the original global-specific redirect before attachment',()=>{
 for(const mode of [24,31,32])for(const changed of ['held','moved']){
  const f=fixture(mode),rolls=[];
  f.cat.sliders=Array.from({length:2},()=>({value:70}));
  f.w.random={next(){rolls.push(69);return 69;}};
  if(changed==='held'){f.toy.holder=f.w.resolveSprite(4);f.step(true);}
  else{
   f.cat.field94df=0;f.toy.field7e67=1;
   pushOddballzScript(f.sprite,[OP.cueCode,2,30,31],f.body);f.step();
  }
  assert.equal(f.toy.field7e67,0);assert.equal(f.cat.attachedType,0);
  assert.deepEqual(f.changes,[['local',mode===31?24:69]]);
  assert.deepEqual(rolls,mode===31?[69]:[]);
 }
});
