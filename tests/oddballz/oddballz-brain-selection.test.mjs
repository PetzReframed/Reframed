//1120:0063/1138, 1120:1d5a and inherited1098:03db.
import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {processOddballzCatEvents,selectOddballzCatEvent} from '../../web/oddballz/cat-events.js';
import {rewardOddballzFoodTrick,selectOddballzFoodTarget,selectOddballzIdleFeeding} from '../../web/oddballz/food-targets.js';
import {stepOddballzExplore,stepOddballzIdle,stepOddballzPassTheTime,stepOddballzPreExplore} from '../../web/oddballz/idle.js';
import {createOddballzSprite} from '../../web/oddballz/egg.js';
import {createOddballzScriptFudgers} from '../../web/oddballz/fudger.js';
import {stepOddballzExploreSite} from '../../web/oddballz/explore-site.js';
import {stepOddballzLocomotion} from '../../web/oddballz/locomotion.js';
import {createOddballzScriptSprite} from '../../web/oddballz/script.js';
const put=(bytes,word,value)=>new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength).setInt16(word*2,value,true);
const get=(bytes,word)=>new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength).getInt16(word*2,true);
function tables(){
 const result={events:new Uint8Array(198*20),responses:new Uint8Array(179*4),groups:new Uint8Array(25*24)};
 for(let i=0;i<198;i++)for(const at of [1,4,7])put(result.events,i*10+at,-1);
 return result;
}
function row(data,event,words){words.forEach((value,i)=>put(data.events,event*10+i,value));}

function catEvent(data,event,priority,id){
 row(data,event,[priority,id,10,100,-1,0,100,-1,0,100]);
 put(data.responses,id*2+1,-1);
}
test('Cat event selection scores every occupied slot including later ties and preserves new admissions',async()=>{
 const data=tables();
 catEvent(data,19,30,8);catEvent(data,64,100,154);catEvent(data,65,100,155);
 const cat={events:Int16Array.of(19,-1,64,-1,65,-1,19,-1,-1,-1)};
 let calls=0;
 const brain=await create(data,{next(){
  if(calls++===0){assert.ok(cat.events.every(x=>x===-1));cat.events[0]=20;}
  return 0;
 }});
 const packet=selectOddballzCatEvent(cat,brain);
 assert.deepEqual(Array.from(packet),[16,64,154,100,-1,100,undefined]);
 assert.equal(calls,8);
 assert.deepEqual(brain.history.map(h=>h[1]),[19,65,64,19]);
 assert.deepEqual(Array.from(cat.events),[20,-1,-1,-1,-1,-1,-1,-1,-1,-1]);
});

test('empty queue snapshot preserves toy cleanup and events posted by the pending check',()=>{
 for(const pending of [0,1]){
  const cat={events:new Int16Array(10).fill(-1),eventToys:[{}]},packet=[0,-2,37];
  const brain={get pendingCount(){
   assert.equal(cat.eventToys,null);cat.events[9]=19;return pending;
  },chooseEvent(){assert.fail('later event must wait');},takePending(){return packet;}};
  assert.equal(selectOddballzCatEvent(cat,brain),pending?packet:null);
  assert.equal(cat.events[9],19);assert.equal(packet[0],pending?5:0);
 }
});

test('a pending Brain group drains the ordinary ray queue before the global egg-state guard',async()=>{
 const data=tables();catEvent(data,64,100,154);
 [154,80,7,-1,-1,-1].forEach((value,i)=>put(data.groups,i,value));
 const random=rng(),brain=await create(data,random);
 assert.equal(brain.recordEvent(7,-1),1);
 const cat={events:Int16Array.of(64,-1,-1,-1,-1,-1,-1,-1,-1,-1),gs:{state:28,next:28},sm:{state:84}};
 processOddballzCatEvents({cat,brain,random});
 assert.equal(brain.pendingCount,0);assert.ok(cat.events.every(v=>v===-1));
 assert.equal(random.calls,0);assert.equal(brain.history[0][1],-1);
});

test('a queued ray scores before the global egg guard and consumes its source roll before base dispatch outside it',async()=>{
 for(const global of [28,5]){
  const data=tables();catEvent(data,65,100,155);
  const random=rng(global===28?[0,0]:[0,0,3]),brain=await create(data,random);
  // The local inEgg receiver declines all base responses except 101.
  const cat={events:Int16Array.of(65,-1,-1,-1,-1,-1,-1,-1,-1,-1),gs:{state:global,next:global},sm:{state:84},active:0};
  processOddballzCatEvents({cat,brain,random});
  assert.equal(brain.history[0][2],155);assert.equal(random.calls,global===28?2:3);
 }
});

test('zero-priority event 173 updates Brain history without winning, and a queued special response observes the local egg gate',async()=>{
 const data=tables();
 row(data,173,[0,103,10,100,-1,0,100,-1,0,100]);
 row(data,84,[99,220,10,100,-1,0,100,-1,0,100]);
 const random=rng([0,0,0,0]),brain=await create(data,random);
 const cat={events:new Int16Array(10).fill(-1),gs:{state:28,next:28},sm:{state:84}};
 cat.events[0]=173;
 assert.equal(selectOddballzCatEvent(cat,brain),null);
 cat.events[0]=84;
 processOddballzCatEvents({cat,brain,random});
 assert.deepEqual(brain.history.slice(0,2).map(h=>h[2]),[220,103]);
 assert.equal(random.calls,4);
});
function rng(values=[]){let at=0;return {next(){assert.ok(at<values.length,'unexpected RNG call');return values[at++];},get calls(){return at;}};}
const create=async(data=tables(),random=rng())=>(await import('../../web/oddballz/brain.js')).createOddballzBrain(data,random);
const packet=(event,response,strength=-1,secondaryResponse=-1,priority=-1)=>[0,event,response,strength,secondaryResponse,priority,undefined];
const words=record=>Array.from(record); //Preserve unknown native stack padding.

function foodPoll(){
 const owners=new Map(),reads=[],actions=[];
 for(let type=8;type<=13;type++)owners.set(type,{field5b:1,held:0,middle:{x:80,y:50},sm:{state:1},behavior:{state:1}});
 const cat={gs:{state:5},sm:{state:99},field917f:1,field921d:0,targetType:10,baseSize:{width:20,height:20}};
 const w={cat,retail:true,stage:{width:160,height:100},resolveSprite(id){reads.push(id);return owners.get(id);}};
 return {cat,w,reads,owners,actions,poll:()=>selectOddballzFoodTarget(w,next=>actions.push([next,cat.targetType,cat.field917f]))};
}
test('idle feeding applies fullness, poison flavor and empty tube gates before drawing its sole global candidate',()=>{
 for(const [fasting,fullness,flavor,quantity,draws,reads,state] of [
  [1,17,5,100,[],0,0],
  [0,17,5,100,[63],2,3],
  [0,17,7,100,[50],1,0],
  [0,17,7,0,[49,10],2,0],
  [0,17,7,0,[49,9,68],2,3],
  [0,18,5,100,[99,99,25],0,0],
  [0,18,5,100,[99,99,24,68],2,3],
  [0,80,5,100,[99,99],0,0],
 ]){
  const sliders=Array.from({length:15},()=>({value:50}));sliders[4].value=fullness;
  const cat={sliders,field93e5:fasting,field9225:7,field94ed:8,targetType:9,gs:{state:5},sm:{state:21}};
  const lookups=[],targetAtDraw=[];
  const w={cat,resolveSprite(type){lookups.push(type);return {field7f71:flavor,field7f73:quantity};},
   random:{next(){targetAtDraw.push(cat.targetType);assert.ok(draws.length);return draws.shift();}}};
  assert.equal(selectOddballzIdleFeeding(w),state);
  assert.deepEqual(lookups,Array(reads).fill(24));assert.deepEqual(draws,[]);
  assert.deepEqual([cat.targetType,cat.field94ed],state?[24,0]:[9,8]);
  assert.equal(targetAtDraw.filter(type=>type===24).length,state?1:0);
 }
});

function idleFixture(draws){
 const cat={middle:{x:100,y:100},baseSize:{width:20,height:20},holder:null,
  field93e5:1,field9637:0,field9639:0,gs:{state:5},sm:{state:21},sliders:Array.from({length:15},()=>({value:50}))};
 const owners=new Map(Array.from({length:37},(_,i)=>[i+1,{type:i+1,holder:null}]));
 owners.set(8,cat);
 const reads=[],w={cat,retail:true,stage:{width:320,height:240},shell:{navigationRect:{left:0,top:0,right:0,bottom:0}},
  resolveSprite(type){reads.push(type);return owners.get(type);},random:{next(){assert.ok(draws.length,'unexpected idle draw');return draws.shift();}}};
 const changes=[],step=()=>stepOddballzIdle(w,true,false,id=>changes.push(['local',id]),id=>changes.push(['global',id]));
 return {w,cat,owners,reads,changes,step};
}

test('idle entry response bypasses the queue and retail hunger draws exactly one elected global',()=>{
 const bypass=idleFixture([]);bypass.cat.field9273=204;bypass.step();
 assert.deepEqual(bypass.changes,[['local',15]]);assert.deepEqual(bypass.reads,[]);
 assert.deepEqual([bypass.cat.field9737,bypass.cat.field9739,bypass.cat.field973b],[15,15,15]);
 const draws=[...Array(13).fill(100),79],f=idleFixture(draws);
 f.cat.field93e5=0;f.cat.sliders[4].value=0;f.cat.field9225=7;
 Object.assign(f.owners.get(24),{field7f71:1,field7f73:100});f.step();
 assert.deepEqual([f.changes,draws,f.reads,f.cat.targetType,f.cat.field94ed],[[['global',3]],[],[8,24,24],24,0]);
});

test('idle retail queue preserves every duplicate local and global candidate and the complete holder scan',()=>{
 const candidates=[['global',33],['global',33],['global',33],['local',14],['local',21],['local',15],
  ['global',8],['global',29],['global',19],['local',15],['local',15],['global',12],['global',36],['global',13],
  ['global',31],['global',32],['global',37],['global',42],['global',12],['global',24],['global',37]];
 for(const [index,expected] of candidates.entries()){
  const draws=[100,100,0,100,100,0,100,100,0,100,100,100,100,99,79,49,25,index];
  const f=idleFixture(draws);f.w.shell.navigationRect.right=1;
  f.owners.get(15).holder=f.cat;f.owners.get(18).holder=f.cat;f.step();
  assert.deepEqual(f.changes,[expected]);assert.deepEqual(draws,[]);
  assert.deepEqual(f.reads,[8,18,...Array.from({length:37},(_,i)=>[i+1,8]).flat()]);
  assert.deepEqual([f.cat.field94b7,f.cat.field94ed,f.cat.targetType],[0,0,5]);
 }
});

test('idle single-candidate rest and command three draw once; latched magnet redirects immediately',()=>{
 for(const [kind,tail,state] of [['rest',[27],8],['command',[4,27],3],['magnet',[99],33]]){
  const draws=[...Array(13).fill(100),...tail],f=idleFixture(draws);
  if(kind==='rest')f.cat.sliders[1].value=17;
  if(kind==='command'){
   f.cat.field93e5=0;f.cat.sliders[4].value=100;
   draws.splice(13,0,100,100);
  }
  if(kind==='magnet'){f.cat.field9637=1;f.cat.field9639=1;f.owners.get(18).holder=f.cat;}
  f.step();assert.deepEqual(f.changes,[['global',state]]);assert.deepEqual(draws,[]);
  if(kind==='command')assert.deepEqual([f.cat.targetType,f.cat.field94ed],[24,3]);
  if(kind==='magnet')assert.deepEqual([f.cat.field9637,f.cat.field9639],[0,0]);
 }
});

test('idle debug and demo tables retain their distinct global and local weights',()=>{
 for(const [debug,expected] of [[0,[['global',13],['global',13],['global',29],['local',14]]],
  [1,[['global',21],['global',21],['global',21],['global',7],['global',29],['local',21],['local',15],['global',37]]]]){
  for(const [index,row] of expected.entries()){
   const draws=[100,100,0,100,100,0,100,100,0,100,100,100,100,index],f=idleFixture(draws);
   f.w.debugWord=debug;f.w.retail=false;f.w.shell.field2da=1;f.step();
   assert.deepEqual(f.changes,[row]);assert.deepEqual(draws,[]);assert.deepEqual(f.reads,debug?[8,8]:[8]);
  }
 }
});

function preExploreFixture(draws){
 const {w,cat,owners,changes}=idleFixture(draws);
 const sprite=createOddballzScriptSprite({next:()=>0});
 sprite.random=w.random;
 cat.being={sprite,body:{state:new Int16Array(0x5cc),endOfUpdate(){}},model:{swatType:0}};
 w.afterScript=()=>{};
 owners.get(1).rect={left:80,right:200,top:40,bottom:160};owners.set(6,createOddballzSprite(6));
 const step=(enter,leave)=>stepOddballzPreExplore(w,enter,leave,id=>changes.push(['local',id]),id=>changes.push(['global',id]));
 return {w,cat,owners,changes,sprite,step};
}

test('passing time performs an idle action then selects a new object, or chases toy 15',()=>{
 for(const [aggressive,draws] of [[false,[100,100,9]],[true,[100,100,100,49]]]){
  const {w,cat,sprite,changes}=exploreSiteFixture(draws);
  cat.rect={left:90,top:90,right:110,bottom:110};
  if(aggressive)cat.sliders[7].value=0;
  const tick=(enter=false,leave=false)=>stepOddballzPassTheTime(w,enter,leave,
   id=>changes.push(['local',id]),id=>changes.push(['global',id]));
  tick(true);
  assert.equal(cat.field93a3,0);
  tick();assert.equal(draws.length,0);
  if(aggressive){
   assert.deepEqual(changes,[['global',1]]);
   assert.deepEqual([cat.targetType,cat.field94b5],[15,15]);
  }else{
   assert.equal(sprite.history[0],941);
   assert.equal(cat.field93a3,1);
   draws.push(49);
   for(let i=0;i<4&&!changes.length;i++)tick();
   assert.deepEqual(changes,[['local',14]]);
  }
  sprite.reverseTrack=1;tick(false,true);assert.equal(sprite.reverseTrack,0);
 }
});

test('preExplore chooses stage edges, vertical wrap, Shelf sides and the desktop rectangle only after the script finishes',()=>{
 for(const [rolls,desktop,expected] of [
  [[0],false,[1,20,100]],[[1],false,[2,300,100]],[[2],false,[5,100,20]],
  [[3,49],false,[6,60,290]],[[4,50],false,[7,220,290]],
  [[1,79,49],true,[10,30,280]],[[2,79,50],true,[11,120,280]],[[0,80],true,[1,20,100]],
 ]){
  const draws=[99,...rolls],{w,cat,sprite,step,changes}=preExploreFixture(draws);
  if(desktop)w.shell.navigationRect={left:50,top:30,right:100,bottom:40};
  const stack=sprite.levels[0];stack.words.set([4,5]);stack.top=2;
  step(true,false);step(false,true);assert.deepEqual(changes,[]);assert.deepEqual(draws,rolls);
  step(false,false);assert.deepEqual([cat.field94b7,cat.field93a5,cat.field93a7],expected);
  assert.deepEqual([cat.field94b5,changes,draws],[0,[['local',24]],[]]);
 }
});

test('preExplore response 204 moves the real Utility before local 16 and respects strict edge boundaries',()=>{
 for(const [x,mode,targetX] of [[1,1,0],[40,5,40],[280,5,280],[319,2,320]]){
  const draws=[0,12],{cat,owners,step,changes}=preExploreFixture(draws);cat.field9273=204;cat.middle.x=x;
  step(true,false);
  assert.deepEqual([cat.field94b7,cat.field94b5,owners.get(6).middle,changes,draws],
   [mode,6,{x:targetX,y:-62},[['local',16]],[]]);
 }
});

test('preExplore returns to idle for a blocked Shelf or a type-one swat model in debug mode',()=>{
 for(const debug of [0,1]){
  const draws=debug?[99]:[99,1],{w,cat,owners,step,changes}=preExploreFixture(draws);
  w.debugWord=debug;cat.being.model.swatType=1;owners.get(1).rect.top=20;
  step(true,false);assert.deepEqual([changes,draws],[[['global',5]],[]]);
 }
});

test('exploration local 16 honors response 204 outside the turn range and clears the Utility look before local 17',()=>{
 const draws=[0,12],{w,cat,sprite,owners,step,changes}=preExploreFixture(draws);
 cat.field9273=204;cat.middle.x=1;
 step(true,false);assert.deepEqual(changes,[['local',16]]);
 const {body}=cat.being,point=owners.get(6);
 sprite.fudgers=createOddballzScriptFudgers();body.state[9]=-120;body.lookPoint=()=>point.middle;
 const looks=[];w.afterScript=()=>looks.push(sprite.lookSprite);
 stepOddballzExplore(w,true,false,id=>changes.push(['local',id]),assert.fail);
 assert.deepEqual(looks,[point]);assert.equal(sprite.lookSprite,0);assert.equal(cat.field93a9,64);
 assert.deepEqual([changes,point.middle,draws],[[['local',16],['local',17]],{x:0,y:-62},[]]);
});

test('exploration local 16 accepts inclusive yaw bounds and selects wall or Shelf continuation by mode',()=>{
 for(const [mode,yaw,heading,state] of [[1,14,64,17],[2,-114,-64,17],[5,25,0,17],[6,-14,-64,20],[7,114,64,20],[10,-114,-64,20],[11,14,64,20]]){
  const {w,cat,sprite,owners,changes}=preExploreFixture([]);
  Object.assign(cat,{field94b7:mode,field94b5:6,field93a5:79,field93a7:23});
  sprite.fudgers=createOddballzScriptFudgers();cat.being.body.state[9]=yaw;
  const local=id=>changes.push(id);
  stepOddballzExplore(w,false,true,local,assert.fail);assert.equal(sprite.updates,0);
  stepOddballzExplore(w,false,false,local,assert.fail);
  assert.deepEqual([changes,cat.field93a9,owners.get(6).middle],[[state],heading,{x:79,y:23}]);
 }
});

function exploreSiteFixture(draws){
 const f=preExploreFixture(draws),{cat,sprite}=f,{body}=cat.being;
 sprite.library={actions:Array(1030).fill({start:sprite.any,end:sprite.any,count:1,offset:0}),pool:[4,30000,0,30064]};
 sprite.fudgers=createOddballzScriptFudgers();body.alignedFrame=()=>{};body.defaultGlue=0;body.ballCount=67;
 const projected=[];body.predictionPoint=ball=>{projected.push(ball);return cat.middle;};
 Object.assign(cat,{targetType:5,field94b5:6,field94b7:1,field93a9:64});
 return {...f,projected,run(state,enter){stepOddballzExploreSite(f.w,state,enter,false,
  id=>f.changes.push(['local',id]),id=>f.changes.push(['global',id]));}};
}

test('wall exploration consumes response 204 and completes the climb through locals 17, 18 and 19 into navigation',()=>{
 const draws=[30,99,99,99,99,0,99,99,99,99,2,99,99];
 const {cat,owners,sprite,changes,projected,run}=exploreSiteFixture(draws);
 cat.field9273=204;cat.middle.y=40;owners.get(6).middle={x:0,y:-10};
 for(const state of [17,18,19]){
  const before=changes.length;
  for(let tick=0;tick<8&&changes.length===before;tick++)run(state,tick===0);
  assert.equal(changes.length,before+1);
  if(state===17){assert.equal(cat.field9273,-1);assert.equal(sprite.history[0],496);}
  if(state===18)assert.deepEqual([cat.field93a5,cat.field93a7,cat.field94cb],[30,0,470]);
 }
 assert.deepEqual([changes,projected,draws],[[['local',18],['local',19],['global',7]],[22],[]]);
 assert.deepEqual(cat.approach,{target:5,action:147,repeats:3,mode:3});
});

test('idle walking confirms two contacts and moves the Utility to the wall, Shelf or desktop before local 16',()=>{
 for(const [mode,expected] of [[1,[0,-57]],[2,[320,-57]],[5,[92,-57]],[6,[140,40]],[7,[140,40]],[10,[30,12]],[11,[180,12]]]){
  const draws=[99,19,99,19];if(mode<=5)draws.push(7);
  const {w,cat,owners,changes}=exploreSiteFixture(draws),{body}=cat.being;
  Object.assign(cat,{field94b7:mode,field93a5:92,field94a1:0,field94b1:0,field94b9:0,field93e7:0,
   rect:{left:90,top:90,right:110,bottom:110}});
  const target=owners.get(6);
  Object.assign(target.rect,{left:250,top:80,right:250,bottom:80});Object.assign(target.middle,{x:250,y:80});
  Object.assign(body,{resolveSprite:w.resolveSprite,aimAtTarget(){},targetRectangle(){return cat.rect;}});
  w.shell.navigationRect={left:10,top:12,right:200,bottom:170};
  const tick=()=>stepOddballzLocomotion(w,false,false,id=>changes.push(id),assert.fail);
  tick();assert.equal(cat.field94b9,1);assert.deepEqual(changes,[]);
  tick();assert.deepEqual([cat.field94b9,changes,draws],[0,[16],[]]);
  assert.deepEqual([target.middle.x,target.middle.y],expected);
 }
});

test('attacking the cursor and playing with the cursor use their own walking rectangles and arrivals',()=>{
 for(const [globalState,live,arrival] of [[1,0,2],[1,1,1],[15,1,54]]){
  const draws=[99,99],{w,cat,sprite,owners,changes}=exploreSiteFixture(draws),{body}=cat.being;
  Object.assign(cat,{field94a1:0,field94b1:live,field94b5:5,field94b9:0,field93e7:0,
   rect:{left:90,top:90,right:110,bottom:110}});
  cat.gs.state=globalState;
  if(globalState===15){
   sprite.current=169;sprite.states=170;sprite.transitions=new Int16Array(sprite.states*sprite.states);
  }
  const cursor=createOddballzSprite(5);cursor.middle={x:100,y:100};owners.set(5,cursor);
  const boxes=[];sprite.targetSprite=cursor;
  Object.assign(body,{resolveSprite:w.resolveSprite,aimAtTarget(){},targetRectangle(width,height,divisor){
   boxes.push([width,height,divisor]);return cat.rect;
  }});
  const tick=()=>stepOddballzLocomotion(w,false,false,id=>changes.push(id),assert.fail);
  tick();assert.equal(cat.field94b9,1);assert.deepEqual(changes,[]);
  tick();assert.deepEqual(boxes.at(-1),globalState===1?[40,40,4]:[30,30,3]);
  assert.deepEqual([cat.field94b9,changes,draws],[0,[arrival],[]]);
  assert.equal(cat.field94a1,0);
 }
});

test('attacking a loose Grub Jar uses its own walking rectangle and arrives at the Jar interaction',()=>{
 const draws=[99,99],{w,cat,sprite,owners,changes}=exploreSiteFixture(draws),{body}=cat.being;
 Object.assign(cat,{targetType:15,field94a1:0,field94b1:0,field94b5:15,field94b9:0,field93e7:0,
  rect:{left:90,top:90,right:110,bottom:110}});
 cat.gs.state=1;
 const jar=createOddballzSprite(15);jar.middle={x:100,y:100};owners.set(15,jar);
 const boxes=[];sprite.targetSprite=jar;
 Object.assign(body,{resolveSprite:w.resolveSprite,aimAtTarget(){},targetRectangle(width,height,divisor){
  boxes.push([width,height,divisor]);return cat.rect;
 }});
 const tick=()=>stepOddballzLocomotion(w,false,false,id=>changes.push(id),assert.fail);
 tick();assert.deepEqual([cat.field94b9,changes],[1,[]]);
 tick();assert.deepEqual(boxes.at(-1),[20,20,3]);
 assert.deepEqual([cat.field94b9,changes,draws],[0,[13],[]]);
});

test('Shelf exploration aligns ball 49 and checks the idle action count again before each repetition',()=>{
 const draws=[99,99,0,0,0,0,2],{cat,sprite,changes,projected,run}=exploreSiteFixture(draws);
 cat.field94b7=6;
 run(20,true);
 assert.deepEqual([cat.field93a5,cat.field93a7,...sprite.history.slice(0,5)],[90,85,333,549,549,549,289]);
 for(let tick=0;tick<20&&!changes.length;tick++)run(20,false);
 assert.deepEqual([projected,changes,draws],[[49],[['global',7]],[]]);
 assert.deepEqual(cat.approach,{target:5,action:147,repeats:3,mode:1});
});

test('Shelf exploration follows a moved panel only after attachment and abandons a moving desktop target',()=>{
 for(const [mode,cue,expected] of [[6,false,'move'],[6,true,'exit'],[10,false,'exit']]){
  const draws=expected==='exit'?[2]:[],{w,cat,owners,sprite,changes,run}=exploreSiteFixture(draws);
  Object.assign(cat,{field94b7:mode,field93a3:1,field94d7:80,field94d9:40,field94db:200,field94dd:160,
   rect:{left:70,top:70,right:130,bottom:130}});
  const r={left:88,top:35,right:208,bottom:155};
  owners.get(1).rect=r;w.shell.navigationRect=r;
  const stack=sprite.levels[0],words=cue?[30008,1,4,5]:[4,5];stack.words.set(words);stack.top=words.length;
  run(20,false);
  if(expected==='move'){
   assert.deepEqual(cat.being.publishedRect,{left:78,top:65,right:138,bottom:125});
   assert.deepEqual([cat.field94d7,cat.field94d9,cat.field94db,cat.field94dd,changes],[88,35,208,155,[]]);
  }else assert.deepEqual(changes,[['global',7]]);
  assert.deepEqual(draws,[]);
 }
});

test('food target poll reads both eyes before resetting the latch and never examines a Grub on that branch',()=>{
 const {cat,owners,actions,reads,poll}=foodPoll();
 owners.get(12).sm.state=6;owners.get(12).behavior.state=2;
 owners.get(13).sm.state=3;owners.get(13).behavior.state=3;cat.field9273=92;
 assert.equal(poll(),0);assert.deepEqual(reads,[12,13]);assert.equal(cat.field917f,0);
 cat.field9273=-1;assert.equal(poll(),0);assert.deepEqual(actions,[[27,10,0]]);
});
test('food target poll snapshots all three Grubs and gives the active preferred Grub precedence over held targets',()=>{
 const {cat,owners,actions,reads,poll}=foodPoll();
 for(const id of [9,10]){owners.get(id).sm.state=6;owners.get(id).behavior.state=2;}
 owners.get(11).sm.state=2;owners.get(9).held=1;cat.field921d=3;
 assert.equal(poll(),0);assert.deepEqual(reads,[12,13,9,10,11]);assert.deepEqual(actions,[[14,11,1]]);
});
test('food target poll checks the first candidate bounds before finding the first held Grub, and preserves the local 99 exception',()=>{
 const {cat,w,owners,actions,reads,poll}=foodPoll();
 owners.get(9).sm.state=2;owners.get(9).middle.x=161;
 owners.get(10).held=1;cat.field921d=2;cat.field917f=0;
 assert.equal(poll(),0);assert.deepEqual(reads,[12,13,9,10,11,9]);
 owners.get(9).middle.x=160;reads.length=0;
 assert.equal(poll(),0);assert.deepEqual(actions,[[41,10,0]]);assert.deepEqual(reads,[12,13,9,10,11,9,9,9,10,10,8]);
 w.retail=false;assert.equal(poll(),0);assert.deepEqual(actions.at(-1),[15,10,0]);
 owners.get(10).held=0;
 assert.equal(poll(),9);cat.sm.state=24;assert.equal(poll(),0);
 cat.sm.state=99;cat.field917f=1;assert.equal(poll(),0);
});

test('food poll rewards the active trick packet after release while local 99 still owns the script',async()=>{
 const data=tables();
 row(data,25,[99,252,30,80,253,30,81,254,30,82]);
 const brain=await create(data),sprite=createOddballzScriptSprite({next:()=>0});
 const sightings=[],target={field5b:1,held:1},tips={showTip(id){sightings.push(id);}};
 const cat={sm:{state:99},targetType:9,sliders:[],responsePacket:packet(25,253),learningPacket:packet(25,252),
  being:{sprite,body:{ballCount:67,defaultGlue:4},model:{learningRate:5}}};
 cat.sliders[11]={add(delta){sightings.push(delta);}};
 const owners=new Map([[9,target],[30,tips]]),w={cat,brain,resolveSprite:id=>owners.get(id)};
 rewardOddballzFoodTrick(w);
 target.held=0;cat.sm.state=24;rewardOddballzFoodTrick(w);
 assert.deepEqual(sightings,[]);assert.equal(sprite.levels[0].top,0);assert.equal(get(brain.events,255),30);
 cat.sm.state=99;rewardOddballzFoodTrick(w);
 assert.deepEqual(sightings,[9049,5]);assert.ok(sprite.levels[0].top>0);
 assert.deepEqual([get(brain.events,252),get(brain.events,255),get(brain.events,258)],[30,35,30]);
});

test('hatch response scans nine live signed weights in order with a strict threshold of 69',async()=>{
 const random=rng(),brain=await create(tables(),random);
 const slots=[25,30,35].flatMap(event=>[1,4,7].map(offset=>event*10+offset));
 for(const [i,at] of slots.entries()){put(brain.events,at,252+i);put(brain.events,at+1,69);}
 put(brain.events,24*10+2,32767);
 assert.equal(brain.selectHatchResponse(),-1);
 for(const [i,at] of slots.entries()){
  put(brain.events,at+1,70);assert.equal(brain.selectHatchResponse(),252+i);
  put(brain.events,at+1,-32768);
 }
 for(const at of slots)put(brain.events,at+1,95);
 assert.equal(brain.selectHatchResponse(),252);
 put(brain.events,slots[4]+1,96);put(brain.events,slots[8]+1,96);
 assert.equal(brain.selectHatchResponse(),256,'the later tie preserves the first winning slot');
 put(brain.events,slots[8]+1,97);put(brain.events,slots[8],-3);
 assert.equal(brain.selectHatchResponse(),-3,'the original returns the signed ID stored beside the strongest weight');
 assert.equal(random.calls,0);
});

const stockDefaults=new URL('../../resources/oddballz/program/native/brain-defaults.bin',import.meta.url);
test('hatch reinforcement raises a retail Walret trick above the recall threshold after eight rewards',{skip:!existsSync(stockDefaults)&&'Original Brain defaults unavailable'},async()=>{
 const bytes=readFileSync(stockDefaults),random=rng();
 const brain=await create({events:bytes.subarray(0,3960),responses:bytes.subarray(3960,4676),groups:bytes.subarray(4676)},random);
 const walret=readFileSync(new URL('../../resources/oddballz/eggs/WALRET/odd/lnz/WA.lnz',import.meta.url),'latin1');
 const rate=Number(/\[Learning Rate\]\s+(-?\d+)/i.exec(walret)[1]);assert.equal(rate,5);
 const packet=[9,25,252,-1,-1,99];
 for(let i=0;i<7;i++)brain.reinforceResponse(packet,rate);
 assert.equal(get(brain.events,252),65);assert.equal(brain.selectHatchResponse(),-1);
 brain.reinforceResponse(packet,rate);
 assert.equal(get(brain.events,252),70);assert.equal(brain.selectHatchResponse(),252);
 assert.equal(random.calls,0);
});
test('hatch reinforcement checks duplicate response IDs independently with signed addition and a ceiling of 100',async()=>{
 const data=tables(),random=rng();
 row(data,35,[99,260,99,80,259,81,82,260,32767,83]);
 const brain=await create(data,random);
 brain.reinforceResponse([11,35,260],5);
 assert.deepEqual(Array.from({length:10},(_,i)=>get(brain.events,350+i)),[99,260,100,80,259,81,82,260,-32764,83]);
 assert.equal(random.calls,0);
});
test('failed trick learning rerolls each depleted Grub response in slot order',async()=>{
 for(const event of [25,30,35]){
  const data=tables(),random=rng([19,16]);
  row(data,event,[99,260,5,80,260,7,81,260,2,82]);
  const brain=await create(data,random);
  brain.weakenResponse(packet(event,260),5,17);
  assert.deepEqual(Array.from({length:10},(_,i)=>get(brain.events,event*10+i)),[99,254,10,80,260,2,81,268,10,82]);
  assert.equal(random.calls,2);
 }
});
test('failed trick learning floors ordinary reductions at six and preserves unrelated slots',async()=>{
 const data=tables(),random=rng();
 row(data,24,[99,260,5,80,260,8,81,258,2,82]);
 const brain=await create(data,random);
 brain.weakenResponse(packet(24,260),17,0);
 assert.deepEqual(Array.from({length:10},(_,i)=>get(brain.events,240+i)),[99,260,5,80,260,6,81,258,2,82]);
 assert.equal(random.calls,0);
});
test('failed trick learning writes the doubled signed rate and draws before a zero trick divisor faults',async()=>{
 const data=tables(),random=rng([9]);
 row(data,25,[99,252,32767,80,252,10,81,252,2,82]);
 const brain=await create(data,random);
 assert.throws(()=>brain.weakenResponse(packet(25,252),-1,0),/trick count/i);
 assert.deepEqual(Array.from({length:10},(_,i)=>get(brain.events,250+i)),[99,252,-2,80,252,10,81,252,2,82]);
 assert.equal(random.calls,1);
});
test('stock retail hatch response has no learned favourite across the three Grub rows',{skip:!existsSync(stockDefaults)&&'Original Brain defaults unavailable'},async()=>{
 const bytes=readFileSync(stockDefaults);
 const brain=await create({events:bytes.subarray(0,3960),responses:bytes.subarray(3960,4676),groups:bytes.subarray(4676)});
 for(const event of [25,30,35])assert.deepEqual([2,5,8].map(offset=>get(brain.events,event*10+offset)),[30,30,30]);
 assert.equal(brain.selectHatchResponse(),-1);
});

test('brain reset owns independent tables and writes only native history words',async()=>{
 const data=tables();row(data,4,[7,11,2,91,-1,0,92,-1,0,93]);put(data.responses,22,8);data.groups[9]=71;
 const brain=await create(data),other=await create(data);
 assert.notEqual(brain.events,data.events);assert.notEqual(brain.events,other.events);
 assert.deepEqual(brain.events,data.events);assert.deepEqual(brain.responses,data.responses);assert.deepEqual(brain.groups,data.groups);
 assert.equal(brain.entries.length,302);assert.deepEqual(brain.entries[0],{id:-1});
 assert.deepEqual(words(brain.history[0]),[undefined,-1,-1,undefined,undefined,undefined,undefined]);
 assert.deepEqual(brain.recent,Array.from({length:5},()=>[-1,-1]));
 brain.history[0][3]=29;brain.events[0]=88;brain.responses[0]=66;brain.groups[9]=22;brain.pendingCount=3;
 brain.lastSelected=31;brain.forced=9;brain.threshold=17;data.events[0]=99;
 brain.reset();assert.equal(brain.events[0],0);assert.equal(brain.responses[0],0);assert.equal(brain.groups[9],71);
 assert.deepEqual(words(brain.history[0]),[undefined,-1,-1,29,undefined,undefined,undefined]);
 assert.deepEqual([brain.pendingCount,brain.lastSelected,brain.forced,brain.threshold],[0,31,9,17]);
 assert.equal(other.events[0],0);
});

test('weighted choices use two live RNG draws, strict cumulative boundary and attenuation/recovery',async()=>{
 const random=rng([0,32767,0,0]),brain=await create(tables(),random);
 assert.equal(brain.choose([[10,1],[20,1]]),20);
 assert.deepEqual(brain.entries.slice(0,2),[{id:10,strength:32767},{id:20,strength:16384}]);
 assert.equal(brain.choose([[10,1],[20,1]]),10);
 assert.deepEqual(brain.entries.slice(0,2),[{id:10,strength:16384},{id:20,strength:32767}]);assert.equal(random.calls,4);
});

test('forced choice returns before registering that ID, later pairs or consuming RNG',async()=>{
 const brain=await create();brain.forced=20;
 assert.equal(brain.choose([[10,4],[20,0],[30,100]]),20);
 assert.deepEqual(brain.entries.slice(0,3),[{id:10,strength:32767},{id:-1},{id:-1}]);
 assert.deepEqual([brain.forced,brain.lastSelected],[-1,20]);
});

test('negative IDs terminate, zero/negative totals retain registration without RNG or last-selection change',async()=>{
 const brain=await create();brain.lastSelected=44;
 assert.equal(brain.choose([[3,0],[4,-1],[-2,100],[5,100]]),-1);
 assert.deepEqual(brain.entries.slice(0,3),[{id:3,strength:32767},{id:4,strength:32767},{id:-1}]);
 assert.equal(brain.lastSelected,44);
});

test('below-threshold strengths use base weights and duplicate IDs attenuate once per pair',async()=>{
 const brain=await create(tables(),rng([0,0,0,1]));
 assert.equal(brain.choose([[5,1],[5,1]]),5);assert.equal(brain.entries[0].strength,1);
 assert.equal(brain.choose([[5,1],[6,0]]),5);assert.equal(brain.entries[0].strength,0);
 assert.equal(brain.entries[1].strength,32767);
});

test('weighted totals use signed DWORD overflow before choosing the base-weight fallback',async()=>{
 const brain=await create(tables(),rng([0,32767]));
 assert.equal(brain.choose([[1,32767],[2,32767],[3,32767]]),2);
 assert.equal(brain.entries[1].strength,16384);
});

test('second RNG failure preserves registrations but not attenuation or selection',async()=>{
 const failure=Error('second RNG');let calls=0;
 const brain=await create(tables(),{next(){if(++calls===2)throw failure;return 7;}});brain.lastSelected=42;
 assert.throws(()=>brain.choose([[8,1],[9,1]]),error=>error===failure);
 assert.equal(calls,2);assert.equal(brain.lastSelected,42);
 assert.deepEqual(brain.entries.slice(0,2),[{id:8,strength:32767},{id:9,strength:32767}]);
});

test('selection rereads strength after RNG and retains prior choice if no cumulative interval matches',async()=>{
 let brain;const random={next(){for(const entry of brain.entries)if(entry.id>=0)entry.strength=0;return 0;}};
 brain=await create(tables(),random);brain.lastSelected=44;
 assert.equal(brain.choose([[8,1],[9,1]]),44);
 assert.deepEqual(brain.entries.slice(0,2),[{id:8,strength:16383},{id:9,strength:16383}]);
});

test('strength updates narrow subtraction and recovery comparison to signed WORDs',async()=>{
 let brain;brain=await create(tables(),{next(){brain.entries[1].strength=0;return 0;}});
 brain.attenuation=-32768;brain.recovery=-1;
 assert.equal(brain.choose([[8,1],[9,0]]),8);
 //094f:32767-(-32768) wraps to-1;0998:32767-(-1) wraps before CMP.
 assert.deepEqual(brain.entries.slice(0,2),[{id:8,strength:-1},{id:9,strength:32767}]);
});

test('event choice indexes the row directly and records history before priority/strength/secondary response',async()=>{
 const data=tables();row(data,12,[99,7,10,31,8,1,32,-1,0,33]);put(data.responses,7*2+1,123);
 const brain=await create(data,rng([0,0]));
 assert.deepEqual(words(brain.chooseEvent(12)),packet(12,7,31,123,99));
 assert.deepEqual(words(brain.history[0]),packet(12,7));
 assert.equal(brain.history[1][1],-1);assert.equal(brain.history[0][6],undefined);
});

test('duplicate event response IDs overwrite the strength in native row order',async()=>{
 const data=tables();row(data,3,[22,5,1,100,5,1,200,5,1,300]);put(data.responses,11,-321);
 const brain=await create(data,rng([0,0]));
 assert.deepEqual(words(brain.chooseEvent(3)),packet(3,5,300,-321,22));
 assert.equal(brain.entries[0].strength,0);
});

test('history shifts four independent packets only after a nonnegative initial choice',async()=>{
 const data=tables();for(let i=0;i<5;i++)row(data,i,[i,10+i,1,40+i,-1,0,0,-1,0,0]);
 const brain=await create(data,rng(Array(10).fill(0)));
 for(let i=0;i<5;i++){const out=brain.chooseEvent(i);out[1]=98;}
 assert.deepEqual(brain.history.map(record=>record[1]),[4,3,2,1]);assert.notEqual(brain.history[0],brain.history[1]);
 const before=brain.history.map(words);assert.deepEqual(words(brain.chooseEvent(9)),packet(9,-1));assert.deepEqual(brain.history.map(words),before);
});

for(const [special,selected]of [[179,96],[180,174]])test(`special response ${special} uses its exact second candidate list and keeps unresolved history`,async()=>{
 const data=tables();row(data,17,[81,special,1,700,-1,0,0,-1,0,0]);
 //Excluded ID96 in180 would incorrectly win if the179 candidate set were reused.
 put(data.responses,96*2,100);put(data.responses,174*2,1);put(data.responses,selected*2+1,55);
 const brain=await create(data,rng([0,0,0,0]));
 assert.deepEqual(words(brain.chooseEvent(17)),packet(17,selected,-1,55,81));
 assert.deepEqual(words(brain.history[0]),packet(17,special));
});

test('failed special reselection still reads the adjacent final event WORD for response minus one',async()=>{
 const data=tables();row(data,2,[6,179,1,44,-1,0,55,-1,0,66]);put(data.events,198*10-1,-765);
 const brain=await create(data,rng([0,0]));
 assert.deepEqual(words(brain.chooseEvent(2)),packet(2,-1,66,-765,6));assert.deepEqual(words(brain.history[0]),packet(2,179));
});

test('special reselection failure leaves the already-shifted initial history',async()=>{
 const data=tables();row(data,1,[5,180,1,44,-1,0,0,-1,0,0]);put(data.responses,0,1);
 const failure=Error('special RNG');let calls=0;
 const brain=await create(data,{next(){if(++calls===3)throw failure;return 0;}});
 assert.throws(()=>brain.chooseEvent(1),error=>error===failure);
 assert.deepEqual(words(brain.history[0]),packet(1,180));assert.equal(brain.lastSelected,180);
 assert.equal(brain.entries[0].strength,16384);
});

test('metadata is read after live RNG but candidate weights were captured before it',async()=>{
 const data=tables();row(data,4,[3,7,1,11,-1,0,0,-1,0,0]);let brain;
 brain=await create(data,{next(){put(brain.events,4*10,91);put(brain.events,4*10+3,88);put(brain.responses,15,77);return 0;}});
 assert.deepEqual(words(brain.chooseEvent(4)),packet(4,7,88,77,91));
});

test('constructor and selection reject unsupported buffer/owner boundaries without borrowed writes',async()=>{
 const {createOddballzBrain}=await import('../../web/oddballz/brain.js'),data=tables(),before=data.events.slice();
 assert.throws(()=>createOddballzBrain({...data,groups:new Uint8Array(2)},rng()),/groups/);
 assert.throws(()=>createOddballzBrain(data,{}),/random/);
 const brain=createOddballzBrain(data,rng());assert.throws(()=>brain.chooseEvent(198),/event/i);assert.throws(()=>brain.chooseEvent(-1),/event/i);
 assert.deepEqual(data.events,before);
});
