import test from 'node:test';
import assert from 'node:assert/strict';
import {createOddballzSprite} from '../../web/oddballz/egg.js';
import {stepOddballzEatingObject} from '../../web/oddballz/eating-object.js';
import {stepOddballzEatingTarget} from '../../web/oddballz/attacking.js';
import {createOddballzGatheringMemory} from '../../web/oddballz/gathering.js';
import {createOddballzScriptSprite,ODDBALLZ_OPCODES as OP,pushOddballzScript} from '../../web/oddballz/script.js';

function fixture(type=18){
 const sprite=createOddballzScriptSprite({next:()=>0});
 const body={state:new Int16Array(0x5cc),endOfUpdate(){},frameFlags:()=>0,defaultGlue:0};
 sprite.library={actions:Array(646).fill({offset:0,count:1,start:sprite.any,end:sprite.any}),pool:Int16Array.of(3,100,OP.endPos)};
 const cat={...createOddballzGatheringMemory(),gs:{state:32},being:{sprite,body},field94b5:type,targetType:type,field9503:type};
 const owners=Array.from({length:27},(_,id)=>createOddballzSprite(id)),changes=[],draws=[];
 const w={cat,retail:true,afterScript(){},resolveSprite:id=>owners[id],event:id=>changes.push(['event',id]),
  brain:{recordEvent:(id,context)=>changes.push(['record',id,context])},
  random:{next(){assert.ok(draws.length,'unexpected draw');return draws.shift();}}};
 const step=(enter=0,leave=0)=>stepOddballzEatingObject(w,enter,leave,
  id=>changes.push(['local',id]),id=>changes.push(['global',id]));
 return {cat,w,sprite,body,owners,changes,draws,step};
}

test('EatingObject rejects a moved alignment or a held alignment before drawing, and starter exits to idle',()=>{
 const f=fixture(),owner=f.owners[18];f.cat.field94f1=10;owner.field7e67=1;
 f.step(1);assert.equal(owner.field7e67,0);
 owner.held=1;f.step(1);
 f.w.retail=false;owner.field7e67=1;f.step(1);
 assert.deepEqual(f.changes,[['global',3],['global',3],['global',5]]);
 assert.deepEqual([owner.field7e67,f.sprite.updates,f.cat.field94f1],[1,0,10]);
});

test('EatingObject queues the authored action variation on entry and advances the VM once',()=>{
 for(const first of [89,90]){
  const f=fixture();f.draws.push(first);f.cat.field94f1=99;f.sprite.trace=[];
  f.step(1);
  assert.deepEqual(f.sprite.trace.filter(([op])=>op==='play').map(([,id])=>id),first===89?[441,645,152]:[441,152]);
  assert.deepEqual([f.cat.field94f1,f.sprite.updates],[0,1]);
 }
});

test('EatingObject script cues swallow a loose toy or empty the tube before recording the event',()=>{
 for(const [type,event] of [[18,83],[24,52]]){
  const f=fixture(type),target=f.owners[type];target.shown=1;target.field7f73=35;target.field7f75=0;
  target.holder=null;f.cat.attachedType=type;
  f.w.event=id=>{
   assert.equal(target.shown,0);
   if(type===24)assert.deepEqual([target.field7f73,target.field7f75,target.holder],[0,1,null]);
   else assert.equal(target.holder,f.owners[8]);
   f.changes.push(['event',id]);
  };
  f.draws.push(20,20,20);
  pushOddballzScript(f.sprite,[OP.cueCode,0,OP.cueCode,4,31,32],f.body);f.step();
  assert.equal(f.cat.attachedType,0);assert.deepEqual(f.changes,[['event',event],['record',event,-1]]);
 }
});

for(const [type,title] of [[19,'Atomic Ball swallow cues leave the ball with its current carrier or stomach owner'],
 [18,'Gravitron swallow cues leave the magnet with its current carrier or stomach owner']])test(title,()=>{
 for(const swallowed of [false,true]){
  const f=fixture(type),ball=f.owners[type],current={attachedType:swallowed?0:type,attachedSprite:swallowed?null:ball};
  f.cat.attachedType=0;f.w.units=[{cat:current},f.w];
  ball.holder=swallowed?current:null;ball.field5f=Number(!swallowed);ball.shown=Number(!swallowed);
  const before=[ball.holder,ball.field5f,ball.shown];
  const attack=(enter=false)=>stepOddballzEatingTarget(f.w,enter,false,id=>f.changes.push(['global',id]));
  f.step(true);attack(true);
  assert.deepEqual(f.changes.splice(0),[['global',5],['global',5]]);
  // Test the swallow cues independently of entry in case a previous action already queued them.
  pushOddballzScript(f.sprite,[OP.cueCode,0,OP.cueCode,4,31],f.body);f.step();
  f.sprite.cues=1;attack();
  assert.deepEqual(f.changes,[['global',5],['global',5]]);
  assert.deepEqual([ball.holder,ball.field5f,ball.shown],before);
  assert.equal(f.cat.attachedType,0);
 }
});

for(const [type,event,title] of [[19,106,'each Cat swallows its attached Atomic Ball copy before a new lookup could choose the other ball'],
 [18,83,'each Cat swallows its attached Gravitron copy before a new lookup could choose the other magnet']])test(title,()=>{
 const first=fixture(type),second=fixture(type),units=[first.w,second.w];
 const firstBall=first.owners[type],secondBall=second.owners[type];
 for(const [f,ball,other] of [[first,firstBall,secondBall],[second,secondBall,firstBall]]){
  f.cat.attachedType=type;f.cat.attachedSprite=ball;ball.field5f=1;f.w.units=units;
  f.w.resolveSprite=id=>id===8?f.cat:id===type?(f.cat.attachedSprite??other):f.owners[id];
 }
 for(const f of [first,second]){
  f.draws.push(20,20,20);
  pushOddballzScript(f.sprite,[OP.cueCode,0,OP.cueCode,4,31,32],f.body);f.step();
  assert.equal(f.cat.attachedType,0);
  assert.deepEqual(f.changes,[['event',event],['record',event,-1]]);
 }
 assert.deepEqual([firstBall.holder===first.cat,secondBall.holder===second.cat,firstBall.shown,secondBall.shown],[true,true,0,0]);
});

test('EatingObject completion records the GS32 selection in its first free slot and GS3 resumes navigation',()=>{
 for(const full of [false,true]){
  const f=fixture();f.cat.field9505.fill(full?16:0);f.cat.field9505[0]=17;f.cat.field9503=21;
  f.step();assert.deepEqual(f.changes,[['local',69]]);
  assert.deepEqual([...f.cat.field9505.slice(0,3)],full?[17,16,16]:[17,21,0]);
  assert.equal(f.cat.field95e9[1],full?0:1);
 }
 const f=fixture();f.cat.gs.state=3;f.draws.push(2,25,25);f.step();
 assert.deepEqual(f.cat.approach,{target:5,action:147,repeats:3,mode:1});assert.deepEqual(f.changes,[['global',7]]);
});
