import test from 'node:test';
import assert from 'node:assert/strict';
import {createOddballzSprite,moveOddballzSprite,updateOddballzSprite} from '../../web/oddballz/egg.js';
import {affectOddballzMagnetCat} from '../../web/oddballz/magnet-cat.js';
import {createOddballzWorld} from '../../web/oddballz/world.js';
import {createOddballzCat,tickOddballzCat} from '../../web/oddballz/states.js';
import {enterOddballzSwallowedMagnet,tickOddballzSwallowedMagnetField} from '../../web/oddballz/swallowed-magnet.js';

test('the Gravitron shrinks both live scales and emits one original cue upon crossing a multiple of 25',()=>{
 const state=new Int16Array(32),scales=[],cues=[],tips=[],draws=[];
 const model={ballScale:130,scale:100},fudgers=[];
 for(const bank of [17,18])fudgers[bank]={setNow:value=>scales.push([bank,value])};
 const w={cat:{being:{state,model,sprite:{fudgers}},scaleBounds:{ball:[105,160],model:[90,150]},sm:{state:24}},
  shell:{},resolveSprite:type=>{assert.equal(type,30);return {showTip:id=>tips.push(id)};},
  random:{next(){draws.push(3);return 3;}}};
 const magnet={sound:{requestDefaults:{field3a:0,field3c:0,field40:100,field44:100},admit:r=>cues.push(r.id)}};
 state[0x15]=106;state[7]=100;
 affectOddballzMagnetCat(w,magnet);
 assert.deepEqual(scales,[[17,-25],[18,-1]]);assert.deepEqual(cues,[89]);assert.deepEqual(tips,[0x239c]);
 state[0x15]=105;state[7]=90;
 affectOddballzMagnetCat(w,magnet);
 assert.deepEqual(scales.slice(-2),[[17,-25],[18,-10]]);assert.equal(draws.length,1);assert.equal(tips.length,1);
});

test('the Gravitron reads bounded global profile values before the first egg is selected',()=>{
 const stage={width:320,height:240},shelf={named:()=>({left:0,top:0,right:16,bottom:16,width:16,height:16})};
 const settings=rows=>{
  const {shell}=createOddballzWorld({shelf,eggs:[],creatureProfiles:{toyOptions:new Map(rows)}},stage,{next:()=>1});
  return [shell.magnetRange,shell.magnetIntensity,shell.magnetCriticalMass,shell.magnetOnlyWhenHeld];
 };
 assert.deepEqual(settings([]),[350,2,4,false]);
 assert.deepEqual(settings([[102,278],[103,3],[104,9],[105,1]]),[278,3,9,true]);
 assert.deepEqual(settings([[102,501],[103,0xffff],[104,65536],[105,-1]]),[500,1,1,false]);
});

test('holding a swallowed Gravitron pulls loose playpen toys toward the creature',()=>{
 const cat=createOddballzCat(),magnet=createOddballzSprite(18),state=new Int16Array(32),trace=[];
 const stage={width:600,height:300},shell={leftDouble:[0],left:[0],right:[0],magnetRange:16,magnetIntensity:0,magnetOnlyWhenHeld:true};
 state[0x15]=256;
 cat.rect={left:100,top:90,right:140,bottom:130};
 cat.being={state,ballz:{balls:3,added:0,sizes:[0,0,20]},model:{sizeDiffs:[0,0,0]},
  poseOf:()=>({positions:new Int16Array(9),bounds:{left:0,top:0}})};
 magnet.sound={requestDefaults:{field3a:0,field3c:0,field40:100,field44:100},
  admit:request=>trace.push(['play',request.id]),enqueueIndexed:request=>trace.push(['queue',request.id]),
  clear:()=>trace.push(['clear']),stop:()=>trace.push(['stop'])};
 moveOddballzSprite(magnet,300,190,stage);
 const owners=new Map([[18,magnet]]),random={next:()=>assert.fail('unexpected random draw')};
 const toy=(type,x,y,coefficient,holder=null)=>{
  const owner=createOddballzSprite(type);
  owner.field7f45=coefficient;owner.holder=holder;
  moveOddballzSprite(owner,x,y,stage);owners.set(type,owner);
  return owner;
 };
 const parked=toy(16,120,90,.5,{}),ball=toy(17,180,90,.5),molecule=toy(19,120,90,-.5);
 const near=toy(21,110,90,.5),lollipop=toy(25,500,90,.5),switchToy=toy(26,120,90,.5);
 const world={cat,magnet,stage,shell,random,grabWait:0,cursorGo(){},resolveSprite:type=>owners.get(type)??null};
 tickOddballzCat(world);
 assert.equal(ball.push.active,0);
 assert.deepEqual(trace,[]);

 magnet.holder=cat;magnet.shown=0;
 tickOddballzCat(world);
 assert.deepEqual(ball.push,{active:1,speed:10,angle:-3.14159265358979});
 assert.deepEqual(molecule.push,{active:1,speed:-40,angle:-3.14159265358979});
 assert.deepEqual(near.push,{active:1,speed:0,angle:0});
 assert.deepEqual([parked,lollipop,switchToy].map(owner=>owner.push.active),[0,0,0]);
 updateOddballzSprite(ball,shell,stage,random);
 assert.deepEqual(ball.middle,{x:170,y:90});
 assert.deepEqual(trace,[['play',70],['clear'],['queue',71]]);
 assert.deepEqual([cat.field9729,cat.field972b],[1,30]);

 for(const owner of [ball,molecule,near])owner.holder=parked.holder;
 for(let i=0;i<15;i++)tickOddballzCat(world);
 ball.holder=null;tickOddballzCat(world);ball.holder=parked.holder;
 assert.deepEqual([cat.field9729,cat.field972b],[1,15]);
 for(let i=0;i<14;i++)tickOddballzCat(world);
 assert.deepEqual([cat.field9729,cat.field972b],[1,1]);
 assert.equal(trace.filter(([op])=>op==='queue').length,31);
 tickOddballzCat(world);
 assert.deepEqual([cat.field9729,cat.field972b],[0,0]);
 assert.deepEqual(trace.slice(-2),[['stop'],['clear']]);

 const calls=[],pose=cat.being.poseOf;
 cat.being.poseOf=()=>{calls.push('field pose');return pose();};
 cat.active=1;cat.field93ab=0;cat.cursorDirections=new Int16Array(20);
 owners.set(5,{middle:{x:180,y:90}});
 world.foodOwners=[9,10,11,12,13].map(type=>{
  const food=createOddballzSprite(type);
  food.sm={get state(){if(type===12)calls.push('food poll');return 1;}};
  owners.set(type,food);return food;
 });
 world.processCatEvents=()=>calls.push('Brain');
 world.cursorGo=base=>{assert.equal(base,0);calls.push('resting hand');};
 ball.holder=null;
 tickOddballzCat(world);
 assert.deepEqual(calls,['Brain','field pose','resting hand','food poll']);
});

test('a compact hatchling with a swallowed Gravitron attracts the real ball and leaves its loose eye alone',()=>{
 const cat=createOddballzCat(),state=new Int16Array(32),magnet=createOddballzSprite(18);
 state[0x15]=256;
 cat.rect={left:100,top:90,right:140,bottom:130};
 cat.being={state,ballz:{balls:3,added:0,sizes:[0,0,20]},model:{sizeDiffs:[0,0,0]},
  poseOf:()=>({positions:new Int16Array(9),bounds:{left:0,top:0}})};
 const eye=createOddballzSprite(12),ball=createOddballzSprite(17),sounds=[];
 eye.middle={x:105,y:90};ball.middle={x:180,y:90};ball.field7f45=.5;
 magnet.holder=cat;magnet.sound={requestDefaults:{field3a:0,field3c:0,field40:100,field44:100},
  admit:r=>sounds.push(r.id),clear(){},enqueueIndexed:r=>sounds.push(r.id)};
 const draws=[20,0],w={legacyCreatureStage:true,retail:true,cat,magnet,shell:{},
  resolveSprite:type=>type===17?ball:eye,random:{next:()=>draws.shift()??assert.fail('unexpected draw')}};
 tickOddballzSwallowedMagnetField(w);
 assert.deepEqual([ball.push.speed,eye.push.active,sounds],[10,0,[70,71]]);
 const choices=[];
 enterOddballzSwallowedMagnet(w,assert.fail,id=>choices.push(id));
 assert.deepEqual([cat.field963b,cat.field963d,cat.magneticToyPoints[0],choices,draws],[0,1,{x:180,y:90},[5],[]]);
});

test('swallowed Gravitron selection retains far positions and consumes only the eligible stock rolls',()=>{
 const cat=createOddballzCat(),state=new Int16Array(32),positions=new Int16Array(9);
 state[0x15]=256;
 cat.being={state,model:{sizeDiffs:[0,0,0]},ballz:{balls:3,added:0,sizes:[0,0,20]},
  poseOf:()=>({positions,bounds:{left:0,top:0}})};
 cat.rect={left:0,top:0,right:20,bottom:20};cat.sliders=Array.from({length:6},()=>({value:100}));
 const shelf={},crate={},actors=new Map([[1,shelf],[3,crate]]);
 for(const [type,x] of [[16,19],[17,20],[20,21],[21,22],[24,0],[25,0]])actors.set(type,{middle:{x,y:0},holder:null});
 actors.get(25).holder=crate;
 const choices=[],steps=[],w={retail:true,cat,resolveSprite:id=>actors.get(id),random:{next:()=>steps.shift()??assert.fail('unexpected random draw')}};
 const run=()=>enterOddballzSwallowedMagnet(w,id=>choices.push(['local',id]),id=>choices.push(['global',id]));
 steps.push(20,2);run(); // local 87, local 89, local 88, global 5.
 assert.deepEqual(choices,[['local',88]]);assert.equal(steps.length,0);
 assert.equal(cat.field963b,1);assert.equal(cat.field963d,3);
 assert.deepEqual(cat.magneticToyPoints.slice(0,4),[{x:20,y:0},{x:21,y:0},{x:22,y:0},{x:-1,y:-1}]);
 for(const id of [16,17,20,21,24])actors.get(id).holder=shelf;
 steps.push(20,0);run();
 assert.deepEqual(choices.at(-1),['global',5]);assert.equal(steps.length,0);
 assert.equal(cat.field9637,1);assert.equal(cat.field963d,0);assert.equal(cat.magneticToyPoints[2].x,22);
 w.retail=false;run();assert.deepEqual(choices.at(-1),['global',5]);
});

test('swallowed Gravitron snapshots the Cat rectangle and rereads each distant toy point after the fractional reach comparison',()=>{
 const cat=createOddballzCat(),state=new Int16Array(32);
 state[0x15]=256;cat.field963b=cat.field963d=5;cat.field94f9=87;
 cat.rect={left:0,top:0,right:40,bottom:40};cat.sliders=Array.from({length:6},()=>({value:100}));
 cat.being={state,ballz:{balls:3,added:0,sizes:[0,0,21]},model:{sizeDiffs:[0,0,0]},
  poseOf(){
   assert.deepEqual([cat.field963b,cat.field963d],[0,0]);
   cat.rect.left=200;return {positions:new Int16Array(9),bounds:{left:0,top:0}};
  }};
 const shelf={};let reads=0,tubeChecks=0;
 const near={holder:null,middle:{x:20,y:0}},far={holder:null,get middle(){
  reads++;return reads===1?{x:20,y:5}:{x:31,y:-7};
 }};
 const draws=[20,0],choices=[];
 const w={retail:true,cat,random:{next:()=>draws.shift()??assert.fail('unexpected draw')},resolveSprite(type){
  if(type===1)return shelf;
  if(type===16)return near;
  if(type===17)return far;
  if(type===24)tubeChecks++;
  return {holder:shelf};
 }};
 enterOddballzSwallowedMagnet(w,id=>choices.push(id),assert.fail);
 assert.deepEqual([cat.field963b,cat.field963d,reads,tubeChecks],[1,1,2,2]);
 assert.deepEqual(cat.magneticToyPoints[0],{x:31,y:-7});
 assert.deepEqual(choices,[89]);assert.deepEqual(draws,[]);
});
