import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {createOddballzBrain,readOddballzSpeciesBrain} from '../../web/oddballz/brain.js';
import {processOddballzCatEvents} from '../../web/oddballz/cat-events.js';
import {createOddballzStateMachine} from '../../web/oddballz/states.js';
import {createOddballzScriptFudgers} from '../../web/oddballz/fudger.js';
import {createOddballzScriptSprite,ODDBALLZ_OPCODES as OP} from '../../web/oddballz/script.js';

function fixture(event,global,draw=100){
 const used=[],random={next(){used.push(draw);return draw;}};
 const sprite=createOddballzScriptSprite({next:()=>0}),body={defaultGlue:2,ballCount:4};
 const cat={being:{sprite,body},baseSize:{width:10,height:10},middle:{x:80,y:70},
  targetType:16,field93e5:0,sm:{state:21},gs:{state:global,next:global},
  sliders:Array.from({length:15},()=>({value:0})),events:Int16Array.of(event,-1,-1,-1,-1,-1,-1,-1,-1,-1)};
 const brain={pendingCount:0,chooseEvent:id=>[0,id,181,100,-1,10]};
 return {cat,brain,random,used,stage:{width:200,height:150},resolveSprite(id){assert.equal(id,8);return cat;}};
}

test('window events clear the current script and reset the Grub reaction before entering state 20',()=>{
 for(const event of [1,7,8,20]){
  const w=fixture(event,5),{cat}=w,stack=cat.being.sprite.levels[0];
  cat.field917f=1;cat.field973d=15;
  cat.being.scriptBounds={left:41,top:58,right:97,bottom:90};
  stack.words.set([31,OP.actionDone,32]);stack.top=3;
  const entering=Error('embedded global transition');
  Object.defineProperty(cat.gs,'next',{get:()=>5,set(value){assert.equal(value,20);throw entering;}});
  assert.throws(()=>processOddballzCatEvents(w),error=>error===entering);
  assert.deepEqual(Array.from(stack.words.subarray(0,stack.top)),[OP.disableFudgeAim,0,OP.glueScriptsBall,2]);
  assert.deepEqual([cat.field917f,cat.baseSize,cat.field973d],[0,{width:56,height:32},0]);
  assert.deepEqual(w.used,[]);
 }
});

const jesterTable=new URL('../../resources/oddballz/eggs/JESTER/odd/text/JE.sdb',import.meta.url);
const zottTable=new URL('../../resources/oddballz/eggs/ZOTT/odx/text/AN.rdb',import.meta.url);
const lipsTable=new URL('../../resources/oddballz/eggs/LIPS/odx/text/LP.rdb',import.meta.url);
const skorchTable=new URL('../../resources/oddballz/eggs/SKORCH/odx/text/PF.rdb',import.meta.url);
const quadTable=new URL('../../resources/oddballz/eggs/QUADRPUS/odx/text/QP.rdb',import.meta.url);
for(const [title,file,event,choice,source,id,destination,words,target=source] of [
 ['stock Zott Transformer event 63 can clear the prior script and return to idle through response 204',zottTable,63,0,16,204,5,[OP.disableFudgeAim,0,OP.glueScriptsBall,2]],
 ['stock Lips light event 161 finishes the interrupted action before resting through response 212',lipsTable,161,30,26,212,8,[31,OP.actionDone,OP.disableFudgeAim,0,OP.alignScripts]],
 ['stock Skorch Fire event 140 finishes the interrupted action before snubbing through response 187',skorchTable,140,50,22,187,10,[31,OP.actionDone,OP.disableFudgeAim,0,OP.alignScripts]],
 ['stock Quadrapus hunger response 202 preserves the Cat event source but directs feeding at the Slime Tube',quadTable,165,0,8,202,3,[31,OP.actionDone,OP.disableFudgeAim,0,OP.alignScripts],24],
])test(title,{skip:!existsSync(file)},()=>{
 const bytes=readFileSync(new URL('../../resources/oddballz/program/native/brain-defaults.bin',import.meta.url));
 const banks=readOddballzSpeciesBrain(readFileSync(file),{events:bytes.subarray(0,3960),responses:bytes.subarray(3960,4676),groups:bytes.subarray(4676)});
 const w=fixture(event,15),{cat}=w,sprite=cat.being.sprite,stack=sprite.levels[0],picks=[choice,0];
 w.brain=createOddballzBrain(banks,{next:()=>picks.shift()});
 Object.assign(cat,{field9273:-1,responsePacket:[],emotionCooldown:0});
 cat.being.scriptBounds={left:-4,top:-7,right:8,bottom:10};
 stack.words.set([31,OP.actionDone,32]);stack.top=3;
 cat.gs=Object.assign(createOddballzStateMachine(),{state:15,next:15});
 const entry=Error('reached the selected global state');
 Object.defineProperty(cat.gs,'next',{get:()=>15,set(value){assert.equal(value,destination);throw entry;}});
 assert.throws(()=>processOddballzCatEvents(w),error=>error===entry);
 assert.deepEqual(cat.responsePacket.slice(0,3),[source,event,id]);assert.equal(cat.field94b3,target);
 assert.deepEqual(Array.from(stack.words.subarray(0,stack.top)),words);assert.deepEqual(picks,[]);
});
test('Slime Food shelf pickup and distant drop preserve a tube approach or choose feeding, play or inspection',()=>{
 for(const [event,local,full,draw,next] of [[45,25,false,0,0],[48,21,false,100,3],[45,21,true,0,15],[48,21,true,100,11]]){
  const w=fixture(event,5,draw),{cat}=w;
  cat.field94b5=24;cat.sm.state=local;cat.field94f1=4;cat.sliders[4].value=full?100:20;
  cat.being.scriptBounds={left:0,top:0,right:30,bottom:40};
  if(!next){processOddballzCatEvents(w);assert.deepEqual(w.used,[]);continue;}
  cat.gs=Object.assign(createOddballzStateMachine(),{state:5,next:5});
  const entered=Error('selected Slime Food activity');
  Object.defineProperty(cat.gs,'next',{get(){return 5;},set(value){assert.equal(value,next);throw entered;}});
  assert.throws(()=>processOddballzCatEvents(w),error=>error===entered);
  assert.equal(cat.field94f1,next===3?5:4);
  if(next===11){assert.equal(cat.field94c1,24);assert.equal(cat.field94c5,5);}
  else assert.equal(cat.targetType,24);
 }
});
test('Slime Food response 194 clears the action before entering feeding with the event source',()=>{
 const w=fixture(45,5),{cat}=w,stack=cat.being.sprite.levels[0];
 w.brain.chooseEvent=id=>[0,id,194,80,-1,80];
 Object.assign(cat,{field9273:-1,responsePacket:[],emotionCooldown:0});
 cat.being.scriptBounds={left:0,top:0,right:30,bottom:40};
 stack.words.set([31,OP.actionDone,32]);stack.top=3;
 cat.gs=Object.assign(createOddballzStateMachine(),{state:5,next:5});
 const entry=Error('feeding received the tube');
 Object.defineProperty(cat.gs,'next',{get(){return 5;},set(value){
  assert.equal(value,3);assert.equal(cat.field94b3,24);
  assert.deepEqual(Array.from(stack.words.subarray(0,stack.top)),[31,OP.actionDone,OP.disableFudgeAim,0,OP.alignScripts]);
  throw entry;
 }});
 assert.throws(()=>processOddballzCatEvents(w),error=>error===entry);
 assert.deepEqual(cat.responsePacket.slice(0,3),[24,45,194]);assert.equal(cat.learningPacket,undefined);
});
test('stopping the Pop Box only interrupts local 79 when its current response is the song',()=>{
 for(const [local,reason,stops] of [[21,250,false],[79,251,false],[79,250,true]]){
  const w=fixture(118,26),{cat}=w,sprite=cat.being.sprite,stack=sprite.levels[0];
  cat.sm.state=local;cat.field9273=reason;cat.being.scriptBounds={left:0,top:0,right:20,bottom:20};
  stack.words.set([31,OP.actionDone,32]);stack.top=3;
  if(stops){
   cat.gs=Object.assign(createOddballzStateMachine(),{state:26,next:26});
   const transition=Error('idle entry after the interrupted action is finished');
   Object.defineProperty(cat.gs,'next',{get(){return 26;},set(next){assert.equal(next,5);throw transition;}});
   assert.throws(()=>processOddballzCatEvents(w),error=>error===transition);
   assert.deepEqual(Array.from(stack.words.subarray(0,stack.top)),[31,OP.actionDone,OP.disableFudgeAim,0,OP.alignScripts]);
  }else{
   processOddballzCatEvents(w);assert.equal(stack.top,3);assert.equal(cat.gs.state,26);
  }
 }
});
test('camera event 9 samples the onstage awake retail Cat and queues its pose at the slider threshold',()=>{
 for(const [local,retail,x,draw,posed] of [[30,true,80,40,false],[21,false,80,40,false],[21,true,-1,40,false],[21,true,80,50,false],[21,true,80,49,true]]){
  const w=fixture(9,5,draw),{cat}=w,{sprite,body}=cat.being;
  // The native earlier local30 gate uses half of slider0 before event dispatch.
  cat.sm.state=local;cat.sliders[0].value=100;cat.sliders[1].value=50;w.retail=retail;cat.middle.x=x;
  const row={start:sprite.any,end:sprite.any,count:1,offset:0,glue:0};
  sprite.library={actions:{983:row},pool:[5,OP.startPos,15,16,OP.endPos]};sprite.trace=[];
  body.state=new Int16Array(0x5cc);
  cat.gs=Object.assign(createOddballzStateMachine(),{state:5,next:5});
  if(posed){
   // A full stage also exercises idle dispatch below. Here only the action
   // and its ordering relative to the state transition are needed.
   const entered=Error('left old state after queueing pose');
   Object.defineProperty(cat.gs,'leaving',{set(value){if(value)throw entered;}});
   assert.throws(()=>processOddballzCatEvents(w),error=>error===entered);
  }else processOddballzCatEvents(w);
  assert.deepEqual(sprite.trace.filter(([op])=>op==='play').map(([,id])=>id),posed?[983]:[]);
  assert.equal(w.used.length,local===30||retail&&x===80?1:0);
 }
});
test('Fire events 140 and 142 check fear and stage position before targeting the launcher',()=>{
 for(const [event,fear,x,noticed] of [[140,49,80,false],[142,80,-1,false],[140,50,80,true],[142,80,80,true]]){
  const w=fixture(event,5),{cat}=w;
  cat.sliders[7].value=fear;cat.middle.x=x;cat.being.body.state=new Int16Array(0x5cc);
  cat.being.sprite.fudgers=createOddballzScriptFudgers();
  const look=Error('read actual Fire owner'),reads=[];
  w.resolveSprite=type=>{reads.push(type);if(type===8)return cat;if(type===22)throw look;assert.fail('unexpected type '+type);};
  if(noticed)assert.throws(()=>processOddballzCatEvents(w),error=>error===look);
  else processOddballzCatEvents(w);
  assert.deepEqual(reads,fear<50?[]:noticed?[8,22]:[8]);
  assert.equal(cat.targetType,noticed?22:16);
  assert.deepEqual(w.used,[]);
 }
});
for(const [name,event,response,type,global] of [
 ['Pop Box pickup response 197 clears the interruptible script and enters chase on its source',109,197,20,16],
 ['Lollipop response 196 interrupts the script and enters attack on its source',93,196,25,1],
])test(name,()=>{
 const w=fixture(event,5),{cat}=w,sprite=cat.being.sprite,stack=sprite.levels[0];
 w.retail=true;
 w.brain.chooseEvent=id=>[0,id,response,-1,-1,80];
 Object.assign(cat,{field9273:-1,responsePacket:[],emotionCooldown:0});
 Object.defineProperty(cat,'field94b3',{get(){return this.targetType;},set(type){this.targetType=type;}});
 cat.gs=Object.assign(createOddballzStateMachine(),{state:5,next:5});
 cat.being.scriptBounds={left:0,top:0,right:30,bottom:40};
 stack.words.set([31,OP.actionDone,32]);stack.top=3;
 const entry=Error('activity reads the source toy');
 w.resolveSprite=id=>{assert.equal(id,type);throw entry;};
 assert.throws(()=>processOddballzCatEvents(w),error=>error===entry);
 assert.equal(cat.gs.state,global);assert.equal(cat.targetType,type);
 assert.deepEqual(cat.responsePacket.slice(0,6),[type,event,response,-1,-1,80]);
 assert.deepEqual(cat.learningPacket.slice(0,6),cat.responsePacket.slice(0,6));
 assert.deepEqual(Array.from(stack.words.subarray(0,stack.top)),[OP.disableFudgeAim,0,OP.glueScriptsBall,2]);
});
for(const [event,response,source] of [[123,198,21],[162,226,26],[161,227,26],[163,228,26]])
test((response===198?'Robo Pogo response 198':'LightSwitch response '+response)+' adjusts both sliders before entering play with the source toy',()=>{
 const w=fixture(event,5),{cat}=w,changes=[];
 w.brain.chooseEvent=id=>[0,id,response,-1,-1,80];w.retail=true;
 Object.assign(cat,{field9273:-1,responsePacket:[],emotionCooldown:0});
 Object.defineProperty(cat,'field94b3',{get(){return this.targetType;},set(type){changes.push(['target',type]);this.targetType=type;}});
 cat.sliders[11].add=n=>changes.push(['mood',n]);cat.sliders[7].subtract=n=>changes.push(['fear',n]);
 cat.gs=Object.assign(createOddballzStateMachine(),{state:5,next:5});
 cat.being.scriptBounds={left:0,top:0,right:30,bottom:40};
 const stack=cat.being.sprite.levels[0];stack.words.set([31,OP.actionDone,32]);stack.top=3;
 const entry=Error('playing reads the source holder');
 w.resolveSprite=type=>{assert.equal(type,source);throw entry;};
 assert.throws(()=>processOddballzCatEvents(w),error=>error===entry);
 const writes=[['mood',10],['fear',10],['target',source]];
 if(response!==198)writes.unshift(['target',26]);
 assert.deepEqual(changes,writes);
 assert.deepEqual([cat.gs.state,cat.targetType],[15,source]);
 assert.deepEqual(Array.from(stack.words.subarray(0,stack.top)),[31,OP.actionDone,OP.disableFudgeAim,0,OP.alignScripts]);
});
test('Walret Robo Pogo response 183 raises low fear to 70 or adds ten before fleeing',()=>{
 for(const [start,result] of [[49,70],[50,60]]){
  const w=fixture(137,5),{cat}=w;
  w.brain.chooseEvent=id=>[0,id,183,-1,-1,75];w.retail=true;
  Object.assign(cat,{field9273:-1,responsePacket:[],emotionCooldown:0});
  Object.defineProperty(cat,'field94b3',{get(){return this.targetType;},set(type){this.targetType=type;}});
  cat.sliders[7]={value:start,setValue(n){this.value=n;},add(n){this.value+=n;}};
  cat.gs=Object.assign(createOddballzStateMachine(),{state:5,next:5});
  cat.being.scriptBounds={left:0,top:0,right:30,bottom:40};
  const entry=Error('the fear handler reads the authored ceiling preference');
  cat.being.model={get jumpToCeiling(){throw entry;}};
  const stack=cat.being.sprite.levels[0];stack.words.set([31,OP.actionDone,32]);stack.top=3;
  assert.throws(()=>processOddballzCatEvents(w),error=>error===entry);
  assert.deepEqual([cat.gs.state,cat.targetType,cat.sliders[7].value],[17,21,result]);
 }
});
test('Jester’s stock Pop Box song response 251 raises mood, lowers fear and clears the script before singing',
 {skip:!existsSync(jesterTable)&&'Original Jester table unavailable'},()=>{
 const words=readFileSync(jesterTable,'latin1').split(/\r?\n/).find(line=>/^\s*117\s/.test(line)).trim().split(/\s+/).map(Number);
 assert.deepEqual(words,[117,80,250,50,100,251,50,100,-1,0,100]);
 const events=new Uint8Array(3960),view=new DataView(events.buffer);
 words.slice(1).forEach((v,i)=>view.setInt16(20*117+2*i,v,true));
 const w=fixture(117,5),{cat}=w,draws=[50,0],order=[];
 w.brain=createOddballzBrain({events,responses:new Uint8Array(716),groups:new Uint8Array(600)}, {next:()=>draws.shift()});
 Object.assign(cat,{field9273:-1,responsePacket:[],emotionCooldown:0});
 const sprite=cat.being.sprite,stack=sprite.levels[0];
 stack.words.set([31,OP.actionDone,32]);stack.top=3;
 cat.sliders[11].add=n=>order.push(['mood',n]);
 cat.sliders[7].subtract=n=>order.push(['fear',n]);
 cat.gs=Object.assign(createOddballzStateMachine(),{state:5,next:5});
 cat.being.scriptBounds={left:0,top:0,right:30,bottom:40};
 const entry=Error('observe singing entry at its native tip');
 w.resolveSprite=type=>{assert.equal(type,30);return{field7f73:1,showTip(id){assert.equal(id,9100);throw entry;}};};
 assert.throws(()=>processOddballzCatEvents(w),error=>error===entry);
 assert.deepEqual(order,[['mood',20],['fear',20]]);
 assert.deepEqual(Array.from(stack.words.subarray(0,stack.top)),[31,OP.actionDone,OP.disableFudgeAim,0,OP.alignScripts]);
 assert.deepEqual(cat.responsePacket.slice(0,6),[20,117,251,-1,-1,80]);
 assert.deepEqual(cat.learningPacket.slice(0,6),cat.responsePacket.slice(0,6));
 assert.equal(cat.gs.state,29);
 assert.equal(cat.field94b3,20);
});

test('a winning Lollipop pickup or regrab can enter suckling while an unanswered offer stays in the current state',()=>{
 for(const event of [88,90]){
  const w=fixture(event,11),{cat}=w;
  cat.field94f1=32767;cat.gs=Object.assign(createOddballzStateMachine(),{state:11,next:11});
  cat.being.scriptBounds={left:10,top:10,right:30,bottom:30};w.retail=true;
  const stop=Error('observe raised Lollipop at real suckling entry'),toy={set z(depth){assert.equal(depth,5000);throw stop;}};
  w.resolveSprite=id=>{assert.equal(id,25);return toy;};
  assert.throws(()=>processOddballzCatEvents(w),error=>error===stop);
  assert.deepEqual([cat.gs.state,cat.targetType,cat.field94b5,cat.field94f1],[4,25,25,-32768]);
  const unanswered=fixture(event,11);unanswered.brain.chooseEvent=id=>[0,id,-1,100,-1,0];
  unanswered.cat.field94f1=4;processOddballzCatEvents(unanswered);
  assert.equal(unanswered.cat.field94f1,4);assert.deepEqual(unanswered.used,[]);
 }
});

test('a mature Cat declines the selected Lollipop before the second predicate and keeps its current inspection target',()=>{
 const w=fixture(90,11),{cat}=w;
 cat.sliders[0].value=50;cat.sliders[14].value=50;cat.targetType=25;cat.field94f1=2;
 processOddballzCatEvents(w);
 assert.deepEqual([cat.field94f1,cat.gs.state,cat.targetType],[3,11,25]);assert.deepEqual(w.used,[100]);
});

test('a toy event checks both Cat predicates before an ineligible global or an unchanged target declines it',()=>{
 const blocked=fixture(56,6);processOddballzCatEvents(blocked);
 assert.equal(blocked.used.length,5);assert.equal(blocked.cat.targetType,16);
 const duplicate=fixture(59,5);processOddballzCatEvents(duplicate);
 assert.equal(duplicate.used.length,6);assert.equal(duplicate.cat.gs.state,5);
 assert.equal(duplicate.cat.being.sprite.levels[0].top,0);
});

test('the alternate toy approach sends each physical target to attack on the 80 boundary',()=>{
 for(const [event,type] of [[59,16],[67,17],[77,18],[99,19],[109,20],[121,21]]){
  const w=fixture(event,5),{cat}=w;
  const draws=[0,0,0,0,0,80];
  w.random.next=()=>{assert.ok(draws.length);return draws.shift();};
  cat.being.scriptBounds={left:0,top:0,right:20,bottom:30};
  cat.gs=Object.assign(createOddballzStateMachine(),{state:5,next:5});
  const entry=Error('targeted attack entry');
  Object.defineProperty(cat.gs,'next',{get(){return 5;},set(next){
   assert.deepEqual([next,cat.targetType],[1,type]);throw entry;
  }});
  assert.throws(()=>processOddballzCatEvents(w),error=>error===entry);
  assert.deepEqual(draws,[]);
 }
});
test('each shelf toy event selects its original physical target before the Cat clears the script',()=>{
 for(const [id,type] of [[56,16],[59,16],[67,17],[70,17],[75,17],[77,18],[80,18],[99,19],[102,19],[108,19],
  [109,20],[112,20],[120,20],[121,21],[124,21],[134,21]]){
  const w=fixture(id,5,0);
  const error=Error('script receiver'),sprite=w.cat.being.sprite;
  Object.defineProperty(sprite,'loopDepth',{set(){throw error;}});
  assert.throws(()=>processOddballzCatEvents(w),e=>e===error);
  assert.equal(w.cat.targetType,type);assert.equal(w.cat.gs.state,5);
 }
});

test('a declined toy approach preserves the physical target and an accepted inspection records its previous state',()=>{
 const w=fixture(67,5),{cat}=w;
 cat.targetType=9;w.resolveSprite=id=>id===8?cat:{type:9,sm:{state:3}};
 processOddballzCatEvents(w);assert.equal(cat.field94c3,undefined);
 cat.events[0]=67;cat.targetType=16;
 const boundary=Error('capture next global geometry');
 Object.defineProperty(cat.being,'scriptBounds',{get(){throw boundary;}});
 assert.throws(()=>processOddballzCatEvents(w),e=>e===boundary);
 assert.deepEqual([cat.field94c3,cat.field94c1,cat.field94c5,cat.targetType],[17,17,5,16]);
 const stack=cat.being.sprite.levels[0];
 assert.deepEqual(Array.from(stack.words.slice(0,stack.top)),[OP.disableFudgeAim,0,OP.glueScriptsBall,2]);
});

test('the two stock Ball drop responses store a learnable event and adjust their original sliders before global entry',()=>{
 for(const id of [189,215]){
  const w=fixture(70,9),{cat}=w,changes=[];
  Object.assign(cat,{field9273:-1,responsePacket:[],emotionCooldown:0});
  w.brain.chooseEvent=event=>[0,event,id,-1,-1,100];
  cat.sliders[11].setValue=n=>changes.push(['set',11,n]);
  cat.sliders[7].subtract=n=>changes.push(['subtract',7,n]);
  const entry=Error('next global captures Cat geometry');
  Object.defineProperty(cat.being,'scriptBounds',{get(){throw entry;}});
  assert.throws(()=>processOddballzCatEvents(w),e=>e===entry);
  assert.deepEqual(cat.responsePacket.slice(0,6),[17,70,id,-1,-1,100]);
  assert.deepEqual(cat.learningPacket.slice(0,6),cat.responsePacket.slice(0,6));
  assert.deepEqual([cat.emotionCooldown,cat.learningCooldown,cat.field94b3],[112,280,17]);
  assert.deepEqual(changes,id===189?[['set',11,60]]:[['set',11,80],['subtract',7,25]]);
  assert.equal(cat.being.sprite.levels[0].top>0,id===189);
 }
});

test('a resting Cat can decline both Ball drop gates before storing any response',()=>{
 const w=fixture(70,8,100),{cat}=w;
 cat.sm.state=30;cat.sliders[0].value=50;
 w.brain.chooseEvent=event=>[0,event,189,-1,-1,100];
 processOddballzCatEvents(w);
 assert.deepEqual(w.used,[100,100]);
 assert.equal(cat.responsePacket,undefined);assert.equal(cat.targetType,16);
});

test('Robo Pogo hit 139 uses the slider center and reinforces only a held toy before GS18',()=>{
 for(const [held,center] of [[0,50],[0,49],[1,50]]){
  const w=fixture(139,9),{cat}=w,updates=[];
  Object.assign(cat,{field9273:-1,responsePacket:[],emotionCooldown:0,field9295:-1,
   field9737:5,field9739:5,field973b:5,field973d:5});
  cat.sliders.forEach((s,i)=>{s.center=center;s.value=100-center;s.add=v=>updates.push([i,v]);});
  const pogo={held,field5b:1};w.resolveSprite=id=>{assert.equal(id,21);return pogo;};
  w.brain.chooseEvent=event=>[0,event,214,100,-1,100,0];
  const entry=Error('GS18 entry reads script geometry');
  Object.defineProperty(cat.being,'scriptBounds',{get(){throw entry;}});
  assert.throws(()=>processOddballzCatEvents(w),error=>error===entry);
  assert.deepEqual(cat.responsePacket.slice(0,3),[21,139,214]);assert.equal(cat.field94b3,21);
  assert.deepEqual(updates.filter(([i])=>i===7).map(([,v])=>v),held?[15,25]:center===50?[25]:[]);
  assert.equal(updates.some(([i,v])=>i===1&&v===-15),!!held);assert.equal(cat.learningPacket,undefined);
 }
});
