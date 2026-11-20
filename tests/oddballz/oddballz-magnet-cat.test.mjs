import test from 'node:test';
import assert from 'node:assert/strict';
import {affectOddballzMagnetCat} from '../../web/oddballz/magnet-cat.js';
import {createOddballzWorld} from '../../web/oddballz/world.js';
import {createOddballzCat} from '../../web/oddballz/states.js';
import {enterOddballzSwallowedMagnet} from '../../web/oddballz/swallowed-magnet.js';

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
