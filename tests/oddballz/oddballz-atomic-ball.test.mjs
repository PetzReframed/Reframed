import test from 'node:test';
import assert from 'node:assert/strict';
import {createOddballzSprite,createOddballzFilmstripPlayer,moveOddballzSprite} from '../../web/oddballz/egg.js';
import {tickOddballzAtomicBall} from '../../web/oddballz/atomic-ball.js';
import {pointOddballzPhysicalToy} from '../../web/oddballz/grub-jar.js';
import {stepOddballzSwatting} from '../../web/oddballz/playing.js';
import {createOddballzScriptSprite,ODDBALLZ_OPCODES as OP,pushOddballzScript} from '../../web/oddballz/script.js';
import {createOddballzScriptFudgers} from '../../web/oddballz/fudger.js';
import {createOddballzShelfSound,loadOddballzShelfWaves} from '../../web/oddballz/shelf-sound.js';
import {createOddballzSoundOwner} from '../../web/oddballz/sound-queue.js';
import {stockSharedWaveBundle} from './oddballz-stock-wave-fixture.mjs';
import {existsSync} from 'node:fs';
import {createHash} from 'node:crypto';

function scene(draws=[]){
 const stage={width:800,height:600},owners=Array.from({length:31},(_,id)=>createOddballzSprite(id));
 for(const owner of owners)owner.holder=owners[1];
 const ball=owners[19],cat=owners[8],sounds=[],events=[],scales=[],quarks=[];
 const frames=['GrabbedA','DroppedA','PlayLoopB'].map(name=>({name,flags:4,left:0,top:0,right:10,bottom:10}));
 Object.assign(ball,{holder:null,friction:1,spread:2.0943951023931935,field7f73:0,player:createOddballzFilmstripPlayer({frames}),
  // +1c4 (1130:1ffb) stops the device before it empties the queue: oddballz-toy-sound-stop.test.mjs follows the stops.
  sound:{requestDefaults:{field3a:0,field3c:0,field40:100,field44:100},stop(){},clear:()=>sounds.push('clear'),
   admit:r=>sounds.push(['play',r.id,r.loop]),enqueueIndexed:r=>sounds.push(['queue',r.id,r.loop])}});
 moveOddballzSprite(ball,100,100,stage);
 const state=new Int16Array(32),fudgers=[];
 for(const bank of [17,18])fudgers[bank]={setNow:v=>scales.push([bank,v])};
 Object.assign(cat,{sm:{state:21},scaleBounds:{ball:[100,155],model:[90,150]},being:{state,sprite:{fudgers},model:{ballScale:130,scale:100}}});
 owners[28].activate=(_w,variant)=>quarks.push(variant);
 const w={stage,cat,shell:{rightDouble:[0],x:[0,0],y:[0,0],atomicValence:1},resolveSprite:id=>owners[id],
  random:{next:()=>draws.shift()??assert.fail('unexpected random draw')},event:id=>events.push(id),
  brain:{recordEvent:(id,detail)=>events.push([id,detail])},cursor:(id,mode)=>events.push(['cursor',id,mode])};
 return {w,ball,cat,state,sounds,scales,events,quarks,tick:()=>tickOddballzAtomicBall(ball,w)};
}

test('Atomic Ball Valence accelerates at the cap and applies drag above it after inherited motion',()=>{
 for(const [valence,start,speed,friction] of [[1,2,2.5,1],[1,2.5,2.5,.95],[3,8,8.5,1],[3,8.5,8.5,.95],[3,.5,.5,1]]){
  const {w,ball,tick}=scene([100]);w.shell.atomicValence=valence;ball.speed=start;tick();
  assert.deepEqual([ball.speed,ball.friction,ball.player.current],[speed,friction,2]);
  assert.deepEqual(ball.clampRect,{left:ball.rect.left-8,top:ball.rect.top-8,right:ball.rect.right+8,bottom:ball.rect.bottom+8});
 }
});

test('Atomic Ball held over the Cat grows the two bounded scales and sounds once at the new multiple of 25',()=>{
 const draws=[2],{ball,cat,state,sounds,scales,tick}=scene(draws);
 ball.held=ball.was.held=1;cat.rect={left:99,top:99,right:101,bottom:101};
 state[0x15]=154;state[7]=100;tick();
 assert.deepEqual(scales,[[17,25],[18,1]]);assert.deepEqual(sounds,[['play',55,0]]);assert.deepEqual(draws,[]);
 state[0x15]=155;tick();assert.deepEqual(scales.slice(-2),[[17,25],[18,1]]);assert.equal(sounds.length,1);
});

test('held Atomic Ball growth plays each original WAV through the toy sound table',{
 skip:!existsSync(new URL('../../resources/oddballz/sounds/retail/sounds/STRETCH2.wav',import.meta.url))
},async()=>{
 const stems=['STRETCH2','STRETCH1','GROW2','MUTATE11'];
 const {bundle,hashes}=stockSharedWaveBundle(stems.slice(0,2),stems.slice(2));
 const resources=await loadOddballzShelfWaves(bundle);
 for(const [choice,stem] of stems.entries()){
  const heard=[],{w,ball,cat,state,scales,tick}=scene([choice]);
  const audio=createOddballzShelfSound(resources,{running:true,playWave(bytes){if(bytes)heard.push(createHash('sha256').update(bytes).digest('hex'));return 1;}},
   w.random,()=>500);
  w.shell.active=true;audio.bindShell(w.shell);
  ball.sound=createOddballzSoundOwner(audio.soundContext.shared,{...audio.soundContext,random:w.random});
  ball.sound.setup(resources.table,'');
  ball.held=ball.was.held=1;cat.rect={left:99,top:99,right:101,bottom:101};
  state[0x15]=154;state[7]=100;tick();
  assert.deepEqual(scales,[[17,25],[18,1]]);
  assert.deepEqual(heard,[hashes.get(stem)],stem);
  state[0x15]=155;tick();assert.equal(heard.length,1);
 }
});

test('Atomic Ball fast release queues the two rolling cues and tail then records the throw',()=>{
 const {ball,sounds,events,tick}=scene([100]);ball.was.held=1;ball.speed=60;tick();
 assert.deepEqual(sounds,['clear',['queue',80,10],['queue',78,10],['queue',76,0]]);
 assert.deepEqual(events,[['cursor',0,0],103]);
});

test('Atomic Ball swat cue applies the Cat impulse and the next toy tick starts the rolling sounds',()=>{
 const draws=[0,74,100],{w,cat,ball,sounds,quarks,events,tick}=scene(draws);
 const sprite=createOddballzScriptSprite({next:()=>0}),state=new Int16Array(0x5cc);
 sprite.fudgers=createOddballzScriptFudgers();
 const body={state,ballCount:67,defaultGlue:0,endOfUpdate(){}};
 Object.assign(cat.being,{sprite,body,state,rect:{left:100,top:100},ballz:{balls:67,added:0},
  poseOf:()=>({positions:new Int16Array(67*3),bounds:{left:0,top:0}})});
 cat.being.model.swatType=0;cat.targetType=19;cat.field9497=0;state[9]=-64;
 w.afterScript=()=>{};w.shell.left=[0,0];
 pushOddballzScript(sprite,[OP.cueCode,5,0,1],body);
 stepOddballzSwatting(w,0,0,id=>events.push(['local',id]),assert.fail);
 assert.deepEqual([ball.speed,ball.angle,ball.field7e39,cat.field94bb,events],[100,0,1,1,[['local',24]]]);
 pointOddballzPhysicalToy(ball,w);tick();
 assert.deepEqual([ball.field7e39,ball.field7e47,ball.middle,ball.friction],[0,1,{x:200,y:100},.95]);
 assert.deepEqual(sounds,['clear',['queue',80,10],['queue',78,10],['queue',76,0]]);
 assert.deepEqual(quarks,[]);assert.deepEqual(draws,[]);
});

test('the Atomic Ball completes its orbit around an eligible creature past a nearer excluded one',()=>{
 for(const reason of ['state 68','held','at the centre']){
  const {w,cat,ball,quarks,events,tick}=scene([99]);
  cat.holder=reason==='held'?w.resolveSprite(1):null;
  cat.sm.state=reason==='state 68'?68:21;
  moveOddballzSprite(cat,reason==='at the centre'?102:103,100,w.stage);
  const other=createOddballzSprite(8),received=[];
  other.sm={state:21};moveOddballzSprite(other,120,110,w.stage);
  w.units=[w,{cat:other,event:id=>received.push(id),brain:{recordEvent:(id,detail)=>received.push([id,detail])}}];
  ball.speed=2;ball.field7f73=200;tick();
  assert.deepEqual(quarks,[1],reason);assert.equal(ball.field7f73,0);
  assert.deepEqual(events,[]);assert.deepEqual(received,[107,[107,-1]]);
 }
});

test('Atomic Ball sustained orbit emits a directional Quark and records the original event pair',()=>{
 const {w,cat,ball,quarks,sounds,events,tick}=scene([99]);cat.holder=null;
 moveOddballzSprite(cat,102,101,w.stage);
 ball.speed=2;ball.field7f73=200;tick();
 assert.deepEqual(quarks,[1]);assert.equal(ball.field7f73,0);
 assert.equal(ball.angle,.08726646259971639);
 assert.deepEqual(sounds,['clear',['play',77,3],['play',79,3]]);assert.deepEqual(events,[107,[107,-1]]);
});
